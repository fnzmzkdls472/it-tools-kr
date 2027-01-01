// @vitest-environment node
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { CALCS } from './calcs.mjs';
import { BUSINESS, ON_SALE } from './config.mjs';
import { FILES } from './files.mjs';
import { guide } from './guide.mjs';
import { GUIDES } from './guides.mjs';
import { home } from './home.mjs';
import { PHONES } from './phones.mjs';

const { document } = new JSDOM(home()).window;
const hrefs = selector => [...document.querySelectorAll(selector)].map(a => a.getAttribute('href'));

describe('첫 화면', () => {
  it('휴대폰 서류는 묶음마다 이름이 있고, 적힌 순서대로 번호가 이어진다', () => {
    expect(PHONES.every(f => f.part)).toBe(true);
    const parts = PHONES.map(f => f.part);
    expect(parts.filter((part, i) => part !== parts[i - 1])).toEqual([...new Set(parts)]); // 같은 묶음끼리 붙어 있다
    expect([...document.querySelectorAll('#phone .part')].map(x => x.textContent)).toEqual([...new Set(parts)]);
    expect(hrefs('#phone .row')).toEqual(PHONES.map(f => f.path));
    let before = 0;
    for (const list of document.querySelectorAll('#phone .rows')) {
      expect(list.getAttribute('style')).toBe(`counter-reset:n ${before}`);
      before += list.children.length;
    }
  });

  it('엑셀과 안내 글도 빠짐없이 이어진다. 접어 둔 것도 쪽 안에 있다', () => {
    expect(hrefs('#files .row')).toEqual(FILES.map(f => f.path));
    expect(hrefs('#guide a')).toEqual(GUIDES.map(g => `/guide/${g.slug}`));
    expect(document.querySelector('#guide summary').textContent).toBe(`나머지 ${GUIDES.length - 8}개 보기`);
  });

  it('파는 엑셀은 모두 값과 함께 나온다', () => {
    expect(hrefs('#sell a')).toEqual(ON_SALE.map(item => item.path));
    expect([...document.querySelectorAll('#sell strong')].map(x => x.textContent)).toEqual(ON_SALE.map(item => `${item.price.toLocaleString('ko-KR')}원`));
  });

  it('좁은 화면의 머리 메뉴에는 계산기가 남고, 바로 가기는 모두 있는 쪽이다', () => {
    const menu = hrefs('.top nav a');
    expect(menu.at(BUSINESS ? -2 : -1)).toBe('/#calc'); // 넷이면 마지막 것이 좁은 화면에서 빠진다(style.css)
    const all = [...PHONES, ...FILES, ...CALCS].map(f => f.path).concat(GUIDES.map(g => `/guide/${g.slug}`));
    expect(hrefs('.quick a').filter(to => !all.includes(to))).toEqual([]);
    expect(hrefs('#calc .links a').slice(0, CALCS.length)).toEqual(CALCS.map(f => f.path));
  });

  it('스레드, 인스타, 유튜브에서 온 손님에게만 맨 위에 급여 도구 셋을 편다', () => {
    const shown = (referrer, search = '', userAgent = 'Mozilla/5.0') => {
      const w = new JSDOM(home(), { url: `https://too-liz.com/${search}`, referrer, userAgent, runScripts: 'outside-only' }).window;
      w.eval(w.document.querySelector('.came + script').textContent);
      return !w.document.querySelector('.came').hidden;
    };
    for (const from of ['https://l.threads.com/', 'https://www.threads.net/', 'https://l.instagram.com/', 'https://m.youtube.com/', 'android-app://com.instagram.barcelona/']) {
      expect([from, shown(from)]).toEqual([from, true]);
    }
    for (const from of ['', 'https://www.google.com/', 'https://search.naver.com/', 'https://too-liz.com/guide', 'https://notthreads.com/', 'https://threads.com.example.org/']) {
      expect([from, shown(from || undefined)]).toEqual([from, false]);
    }
    expect(shown(undefined, '?utm_source=ig')).toBe(true);
    const first = document.querySelector('.hero .came');
    expect(first.compareDocumentPosition(document.querySelector('h1')) & 4).toBe(4);
    expect(hrefs('.came a')).toEqual(['/calc/part-time-pay', '/phone/payroll', '/excel/staff-pay']);
  });
});

describe('긴 안내 글', () => {
  it('차례의 줄마다 가는 곳이 하나씩 있고, 앞의 도구 단추는 있는 쪽으로 간다', () => {
    const all = [...PHONES, ...FILES, ...CALCS].map(f => f.path);
    for (const g of GUIDES) {
      const d = new JSDOM(guide(g)).window.document;
      const to = [...d.querySelectorAll('.parts a')].map(a => a.getAttribute('href').slice(1));
      expect(to.length > 0).toBe(g.blocks.length >= 6);
      expect(to.filter(id => d.querySelectorAll(`[id="${id}"]`).length !== 1)).toEqual([]);
      expect(!g.early || all.includes(g.early[0])).toBe(true);
    }
  });
});
