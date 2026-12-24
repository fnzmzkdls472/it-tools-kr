// @vitest-environment node
// 검사 결과가 이어 주는 안내 글과 그 글에 적힌 식, 그림을 본다
import { Buffer } from 'node:buffer';
import { existsSync, readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { excelCheck } from '../excel-check.mjs';
import { guide, guidePath } from '../guide.mjs';
import { GUIDES } from '../guides.mjs';
import { parse, show } from './formula.js';
import { since } from './names.js';
import { READ, READ_WHY, WHY } from './words.js';

const SLUGS = ['excel-total-is-wrong', 'excel-error-meanings', 'vlookup-na-error', 'excel-circular-reference', 'excel-file-slow-or-large', 'excel-break-links'];
const docs = new Map(GUIDES.filter(g => [...SLUGS, 'vat-one-won-difference'].includes(g.slug)).map(g => [guidePath(g), new JSDOM(guide(g)).window.document]));
const written = code => code.textContent.replace(/[\u00A0]/g, ' ');

describe('검사 결과에서 안내 글로 가는 길', () => {
  it.each([...Object.entries(READ), ...Object.entries(READ_WHY)])('%s', (_, { href, text }) => {
    const [path, id] = href.split('#');
    expect(text.length).toBeGreaterThan(5);
    expect(docs.has(path)).toBe(true);
    id && expect(docs.get(path).getElementById(id)?.tagName).toBe('H2');
  });

  it('오류의 까닭 이름이 맞다', () => {
    expect(Object.keys(READ_WHY).filter(why => !WHY[why])).toEqual([]);
  });

  it('검사 쪽의 여섯 가지가 여섯 글로 이어진다', async () => {
    const { document } = new JSDOM(await excelCheck()).window;
    expect([...document.querySelectorAll('.finds a')].map(a => a.getAttribute('href'))).toEqual(SLUGS.map(slug => `/guide/${slug}`));
    expect(GUIDES.map(g => g.slug)).toEqual(expect.arrayContaining(SLUGS));
  });
});

describe.each(SLUGS)('안내 글 %s', (slug) => {
  const page = docs.get(`/guide/${slug}`);

  it('검사 도구로 가는 단추가 위와 아래에 있다', () => {
    expect(page.querySelectorAll('a.btn[href="/excel/check"]').length).toBeGreaterThan(1);
  });

  it('쪽 안에서 옮겨 가는 곳이 모두 있다', () => {
    [...page.querySelectorAll('main a[href^="#"]')].forEach(a => expect(page.getElementById(a.getAttribute('href').slice(1)), a.getAttribute('href')).toBeTruthy());
  });

  it('적힌 식은 모두 식으로 읽히고, 엑셀에 있는 함수만 쓴다', () => {
    const list = [...page.querySelectorAll('code')].map(written).filter(x => x.startsWith('='));
    slug === 'excel-break-links' || expect(list.length).toBeGreaterThan(1);
    list.forEach((text) => {
      const one = parse(text.slice(1), 100, 30);
      expect(show(one, 100, 30)).toBe(text);
      const [open, shut] = [text.replace(/"[^"]*"/g, '').split('(').length, text.replace(/"[^"]*"/g, '').split(')').length];
      expect([text, open]).toEqual([text, shut]);
      one.parts.filter(x => x.kind === 'call').forEach(x => expect([x.name, since(x.name) !== undefined]).toEqual([x.name, x.name !== 'SUMM'])); // SUMM 은 잘못 적은 이름의 예다
    });
  });

  it('그림이 있고, 적은 크기와 비율이 같다', () => {
    const img = page.querySelector('.probe img');
    const file = new URL(`../assets/img/${/\/(xl-found-\w+\.webp)/.exec(img.getAttribute('src'))[1]}`, import.meta.url);
    expect(existsSync(file)).toBe(true);
    const bytes = readFileSync(file);
    const at = bytes.indexOf(Buffer.from('VP8L')) + 9; // 손실 없는 webp 는 너비와 높이가 14비트씩 이어져 있다
    const bits = bytes.readUInt32LE(at);
    const [width, height] = [(bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1];
    expect([width / Number(img.getAttribute('width')), height / Number(img.getAttribute('height'))]).toEqual([2, 2]);
    expect(img.getAttribute('alt').length).toBeGreaterThan(20);
  });

  it('찾아보지 않은 것을 아는 것처럼 적지 않는다', () => {
    expect(page.querySelector('main').textContent).not.toMatch(/가장 (?:흔|많)|대부분의 사장|십중팔구|100%/);
  });
});
