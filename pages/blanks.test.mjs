// @vitest-environment node
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { COUNT, GROUPS, blanks } from './blanks.mjs';
import { FILES } from './files.mjs';
import { guide } from './guide.mjs';
import { GUIDES } from './guides.mjs';
import { home } from './home.mjs';
import { PAPERS, putName } from './papers.mjs';
import { neededBy } from './phone/papers/model.js';
import { PHONES } from './phones.mjs';

const at = path => new URL(`./${path}`, import.meta.url);
const OWN = JSON.parse(readFileSync(at('papers-own.json'), 'utf-8'));
const keys = Object.keys(PAPERS);
const html = blanks({ script: '', css: '' });
const { document } = new JSDOM(html).window;
const cards = [...document.querySelectorAll('[data-paper]')];

describe('빈 양식 모음', () => {
  it('양식이 모두 한 번씩 나오고, 묶음의 이름은 양식의 이름과 겹치지 않는다', () => {
    expect(GROUPS.flatMap(([, , list]) => list).sort()).toEqual([...keys].sort());
    expect(cards.map(card => card.dataset.paper)).toEqual(GROUPS.flatMap(([, , list]) => list));
    expect(GROUPS.filter(([id]) => keys.includes(id))).toEqual([]);
    expect(GROUPS.every(([id, title]) => document.getElementById(id).textContent === title)).toBe(true);
    expect(COUNT).toBe(keys.length);
    expect(document.querySelector('h1').textContent).toContain(`${COUNT}가지`);
  });

  it('카드마다 이름과 설명, 그림, 쓰는 법이 있다. 자바스크립트가 없어도 빈 양식이 열린다', () => {
    const names = cards.map(card => card.querySelector('b').textContent);
    expect(new Set(names).size).toBe(COUNT);
    expect(names.filter(name => /빈 양식|^$/.test(name))).toEqual([]);
    for (const card of cards) {
      const { file, big, note, how, title, tool, custom } = card.dataset;
      expect(existsSync(at(`assets/files/${file}`)), file).toBe(true);
      expect(card.getAttribute('href').startsWith(`/s/files/${file}?v=`)).toBe(true);
      expect([big, card.querySelector('img').getAttribute('src')].map(src => src.replace(/\?.*/, ''))).toEqual(['', '-s'].map(tag => `/s/img/blank/${file.replace('-blank.pdf', tag)}.webp`));
      expect([note, title].every(Boolean), file).toBe(true);
      expect(GUIDES.some(g => how === `/guide/${g.slug}` && [g.paper].flat().includes(card.dataset.paper)), file).toBe(true);
      expect(!tool || PHONES.some(f => f.path === tool.replace(/#.*/, '')), file).toBe(true);
      expect([undefined, '/custom', '/custom/sign']).toContain(custom);
    }
  });

  it('이름을 찍을 자리는 지금 있는 PDF 를 보고 잰 것이다. 양식을 새로 만들었으면 scripts/blank-forms.mjs 를 --own 으로 한 번 더 돌린다', () => {
    expect(Object.keys(OWN).sort()).toEqual(keys.map(key => PAPERS[key].file).sort());
    for (const [file, { of }] of Object.entries(OWN)) {
      expect(createHash('md5').update(readFileSync(at(`assets/files/${file}`))).digest('hex').slice(0, 8), file).toBe(of);
    }
  });

  it('자리는 모두 종이 안에 있고, 첫 쪽만 보아도 적을 것이 다 나온다', () => {
    for (const [file, { pages, places }] of Object.entries(OWN)) {
      const flat = /\/MediaBox \[0 0 84[12]/.test(readFileSync(at(`assets/files/${file}`), 'latin1'));
      const [wide, tall] = flat ? [297, 210] : [210, 297];
      for (const { page, x, y, w, h, size } of places) {
        expect(page < pages && x > 0 && y > 0 && x + w < wide && y + h < tall, file).toBe(true);
        expect(w >= 25 && h >= size && size >= 2.5, file).toBe(true);
      }
      expect(neededBy(places.filter(({ page }) => page === 0)), file).toEqual(neededBy(places));
    }
  });

  it('다른 쪽에서 오는 링크가 모두 있는 양식이나 묶음을 가리킨다', () => {
    const pages = [home(), ...GUIDES.map(g => guide(g))];
    const asked = pages.flatMap(page => [...page.matchAll(/href="\/forms#([^"]*)"/g)]).map(([, id]) => id);
    const ids = GROUPS.map(([id]) => id);
    expect(asked.filter(id => !keys.includes(id) && !ids.includes(id))).toEqual([]);
    // 이름을 찍을 수 있는 양식은 그 안내 글에서 바로 이어진다
    expect(keys.filter(key => putName(key) && !asked.includes(key))).toEqual([]);
    expect(keys.filter(key => !putName(key))).toEqual(['till', 'diary']);
    expect(putName('academy')).toBe('학원 이름 넣기');
    expect(putName('laundry', '넣어서 받기')).toBe('가게 이름 넣어서 받기');
    expect(FILES.flatMap(f => f.papers ?? []).filter(key => !keys.includes(key))).toEqual([]);
  });

  it('양식의 주소로 바로 오면 목록을 가리고, 묶음의 주소면 가리지 않는다', () => {
    const early = html.match(/<script>(try\{var s=history\.state[\s\S]*?)<\/script>/)[1];
    const hidden = (hash, state) => {
      const page = new JSDOM('<html><head></head><body></body></html>', { url: `https://too-liz.com/forms${hash}`, runScripts: 'outside-only' }).window;
      page.history.replaceState(state, '');
      page.eval(early);
      return page.document.documentElement.classList.contains('inner');
    };
    expect(hidden('', null)).toBe(false);
    expect(hidden('#claims', null)).toBe(false);
    expect(hidden('#laundry', null)).toBe(true);
    expect(hidden('#laundry', { screen: 'list', depth: 0 })).toBe(false);
    expect(hidden('#laundry', { screen: 'make', params: { key: 'laundry' }, depth: 1 })).toBe(true);
  });
});
