// @vitest-environment node
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { FILES } from './files.mjs';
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
});
