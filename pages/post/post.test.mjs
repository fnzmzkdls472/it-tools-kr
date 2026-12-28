// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import { pages } from '../../scripts/pages.mjs';
import { BUSINESS, EXCEL_PRICE, LINKED_PRICE, MERGED_PRICE, SITE } from '../config.mjs';
import { HOLIDAYS } from '../phone/core/holidays.js';
import { picture } from './post.mjs';
import { POSTS } from './words.mjs';

const won = n => `${n.toLocaleString('ko-KR')}원`;
const text = Object.fromEntries(POSTS.map(p => [p.key, p.text]));

describe('블로그에 올릴 글', () => {
  it('제목은 한눈에 읽히는 길이이고, 이름과 제목이 겹치지 않는다', () => {
    expect(new Set(POSTS.map(p => p.key)).size).toBe(POSTS.length);
    expect(new Set(POSTS.map(p => p.title)).size).toBe(POSTS.length);
    for (const p of POSTS) {
      expect(p.title.length, p.key).toBeGreaterThan(15);
      expect(p.title.length, p.key).toBeLessThan(60);
    }
  });

  it('붙여 넣었을 때 보이면 안 되는 글자가 없고, 주소는 한 줄에 하나만 있다', () => {
    for (const p of POSTS) {
      expect(p.text, p.key).not.toMatch(/[\u00A0\u2060\u200B\uFEFF\t]|undefined|NaN|\[object|\*\*|<[a-z/]/);
      expect(p.text, p.key).not.toMatch(/ $/m);
      for (const line of p.text.split('\n').filter(x => x.includes('https://'))) {
        expect(line, p.key).toMatch(/^https:\/\/too-liz\.com[\w/-]*$/);
      }
      expect(p.text.length, p.key).toBeGreaterThan(900);
    }
  });

  it('전화번호와 사람 이름을 적지 않는다', () => {
    for (const p of POSTS) {
      expect(`${p.title}${p.text}${p.pics.join('')}`, p.key).not.toMatch(/\d{2,4}-\d{3,4}-\d{4}/);
    }
  });

  it('값이 사이트의 값과 같다', () => {
    expect(EXCEL_PRICE).toBe(30000); // 글마다 '3만 원부터' 라고 적었다. 값을 바꾸면 아직 안 올린 글도 고친다
    expect(text.schedule).toContain('3만 원부터');
    expect(text.leave).toContain('3만 원부터');
    for (const price of [EXCEL_PRICE, LINKED_PRICE, MERGED_PRICE]) {
      expect(text.order).toContain(`${won(price)}부터`);
    }
  });

  it('2027년에 쉬는 날이 휴대폰 근무표의 공휴일과 같다', () => {
    const told = new Set();
    for (const line of text.schedule.split('■ 2027년에 쉬는 날')[1].split('\n\n')[1].split('\n')) {
      let month = '';
      for (const [, m, d, week, to, week2] of line.matchAll(/(?:(\d+)월 )?(\d+)일\((.)\)(?:~(\d+)일\((.)\))?/g)) {
        month = m ?? month;
        for (let day = Number(d); day <= Number(to ?? d); day++) {
          told.add(`2027-${month.padStart(2, '0')}-${String(day).padStart(2, '0')}`);
        }
        const name = day => '일월화수목금토'[new Date(Date.UTC(2027, month - 1, day)).getUTCDay()];
        expect([line, week]).toEqual([line, name(d)]);
        week2 && expect([line, week2]).toEqual([line, name(to)]);
      }
    }
    const real = Object.keys(HOLIDAYS).filter(day => day.startsWith('2027-'));
    expect([...told].sort()).toEqual(real.sort());
  });
});

describe.runIf(BUSINESS)('글을 꺼내는 쪽', () => {
  let page, names;
  beforeAll(async () => {
    const list = await pages();
    names = new Set(list.map(([name]) => `/${name.replace(/(?:index)?\.html$/, '')}`));
    page = new JSDOM(list.find(([name]) => name === 'post.html')[1]).window.document;
  }, 60000);

  it('검색에 나오지 않고, 다른 쪽에서 잇지 않는다', async () => {
    expect(page.querySelector('meta[name=robots]').content).toBe('noindex');
    for (const [name, html] of await pages()) {
      name === 'post.html' || expect(html.includes('"/post"') || html.includes('/post#'), name).toBe(false);
    }
  }, 60000);

  it('복사할 글이 적어 둔 글과 한 글자도 다르지 않다', () => {
    for (const p of POSTS) {
      const one = page.getElementById(p.key);
      expect(one.querySelector('h2').textContent).toBe(p.title);
      expect(one.querySelector('.b-words').textContent).toBe(p.text);
      expect(one.dataset.link).toBe(SITE + p.link);
    }
  });

  it('사진이 모두 있고, 글에 적은 주소가 모두 있는 쪽이다', () => {
    for (const p of POSTS) {
      p.pics.forEach((_, i) => {
        const file = new URL(`../assets/${picture(p.key, i)}`, import.meta.url);
        expect(existsSync(file), `${p.key} ${i + 1}`).toBe(true);
        expect(readFileSync(file).length, `${p.key} ${i + 1}`).toBeLessThan(400_000);
      });
      expect(existsSync(new URL(`../assets/${picture(p.key, p.pics.length)}`, import.meta.url))).toBe(false);
      for (const url of [SITE + p.link, ...p.text.match(/https:\/\/\S+/g)]) {
        expect(names.has(url.slice(SITE.length) || '/'), url).toBe(true);
      }
    }
  });
});
