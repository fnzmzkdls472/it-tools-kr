// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import { pages } from '../../scripts/pages.mjs';
import { BUSINESS, EXCEL_PRICE, LINKED_PRICE, MERGED_PRICE, SITE } from '../config.mjs';
import { BIZ, PLAIN } from '../guide/check-id-numbers-in-excel.mjs';
import january from '../guide/january-2027-changes.mjs';
import { HOLIDAYS } from '../phone/core/holidays.js';
import { picture } from './post.mjs';
import { POSTS } from './words.mjs';

const won = n => `${n.toLocaleString('ko-KR')}원`;
const text = Object.fromEntries(POSTS.map(p => [p.key, p.text]));
const tools = JSON.parse(readFileSync(new URL('../../src/shown-tools.json', import.meta.url), 'utf-8'));
const weekday = (year, month, day) => '일월화수목금토'[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];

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
    for (const p of POSTS.filter(x => x.key !== 'order')) {
      expect(p.text, p.key).toContain('3만 원부터');
      expect(p.text, p.key).toContain('마음에 들 때만 돈을 내시면 됩니다');
    }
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
        expect([line, week]).toEqual([line, weekday(2027, month, d)]);
        week2 && expect([line, week2]).toEqual([line, weekday(2027, month, to)]);
      }
    }
    const real = Object.keys(HOLIDAYS).filter(day => day.startsWith('2027-'));
    expect([...told].sort()).toEqual(real.sort());
  });

  it('새해에 바뀌는 숫자가 안내 글의 숫자와 같고, 요일이 맞다', () => {
    const guide = january.blocks.map(b => b.html).join('').replace(/<[^>]+>/g, '');
    const told = [...text.january.split('■ 아직 정해지지 않은 것')[0].matchAll(/\d[\d,.]*(?:원|%)/g)].map(m => m[0]);
    expect(told.length).toBeGreaterThan(20);
    const own = ['967,000원']; // 이 글에만 있는 숫자
    expect([...new Set(told)].filter(n => !guide.includes(n) && !own.includes(n))).toEqual([]);
    expect(1_000_000 * (1 - 0.033)).toBe(967_000);
    expect(1_000_000 * (1 - 0.022)).toBe(978_000);
    expect(10_700 * 209).toBe(2_236_300);
    expect(10_320 * 209).toBe(2_156_880);
    expect(10_700 * 1.2).toBe(12_840);
    const days = [...`${text.january}`.matchAll(/^(\d+)월 (\d+)일\((.)\)/gm)];
    expect(days.length).toBe(6);
    for (const [line, m, d, week] of days) {
      expect([line, week]).toEqual([line, weekday(m === '12' ? 2026 : 2027, m, d)]);
    }
  });

  it('급여대장 글의 셈이 맞고, 번호 글의 식이 안내 글의 식과 같다', () => {
    expect(text.payroll).toContain('225,000원');
    expect(text.payroll).toContain('10시간 × 15,000원 × 1.5');
    expect(10 * 15_000 * 1.5).toBe(225_000);
    expect(text.numbers.split('\n')).toContain(PLAIN);
    expect(text.numbers.split('\n')).toContain(BIZ);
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
        const path = url.slice(SITE.length) || '/';
        expect(names.has(path) || tools.includes(path), url).toBe(true);
      }
    }
  });
});
