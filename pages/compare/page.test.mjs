// @vitest-environment node
// 손님이 여는 쪽(/excel/compare)을 그대로 띄우고, 파일을 넣고, 눌러서 받는다. 작업자(worker)가 없는 브라우저와 같다
import { File } from 'node:buffer';
import { JSDOM, VirtualConsole } from 'jsdom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { make, open } from '../check/make.mjs';
import { excelCompare } from '../excel-compare.mjs';
import { read } from '../mask/try.mjs';

const settle = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
const plain = text => text.replaceAll('\u00A0', ' ').replace(/\s+/g, ' ').trim();
let html;
let page;

function load({ offline = false } = {}) {
  const console = new VirtualConsole();
  const [noise, saved] = [[], []];
  ['warn', 'error', 'jsdomError'].forEach(kind => console.on(kind, message => noise.push(String(message))));
  const { window } = new JSDOM(html, {
    url: 'https://too-liz.com/excel/compare',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: console,
    beforeParse(w) {
      Object.assign(w, { Response, TextDecoder, TextEncoder, Blob, File });
      w.matchMedia = () => ({ matches: false, addEventListener() {} });
      w.Element.prototype.scrollIntoView = () => {};
      w.URL.createObjectURL = (file) => {
        file.name && saved.push(file); // 이름이 없는 것은 작업자에게 줄 스크립트다
        return '#file';
      };
      w.URL.revokeObjectURL = () => {};
      w.fetch = async address => (offline ? Promise.reject(new TypeError('끊김')) : new Response(open(/files\/([\w.-]+)/.exec(address)[1])));
    },
  });
  const { document } = window;
  const all = (selector, from = document) => Array.from(from.querySelectorAll(selector));
  const [drop, input, result, said] = ['drop', 'file', 'result', 'said'].map(id => document.getElementById(id));
  const until = async (ok) => {
    for (let n = 0; !ok() && n < 800; n++) {
      await settle(5);
    }
    expect(ok(), String(ok)).toBeTruthy();
  };
  const by = key => all('[data-key]', result).find(x => x.dataset.key === key);
  page = {
    window,
    noise,
    result,
    by,
    until,
    said: () => plain(said.textContent),
    title: () => plain(result.querySelector('h2').textContent),
    text: () => plain(result.textContent),
    items: () => all('.c-list>li', result).map(x => plain(x.textContent)),
    keys: () => all('[data-key]', result).map(x => x.dataset.key),
    // [이름, 든 것, 고친 때]
    async pick(...files) {
      Object.defineProperty(input, 'files', { configurable: true, value: files.map(([name, bytes, when = 0]) => Object.assign(new Blob([bytes]), { name, lastModified: when })) });
      input.dispatchEvent(new window.Event('change', { bubbles: true }));
      await until(() => !drop.classList.contains('busy'));
    },
    async sample() {
      document.getElementById('try').click();
      await until(() => said.textContent && !drop.classList.contains('busy') && !/읽고/.test(said.textContent));
    },
    async press(key) {
      expect(by(key), `${key} (${page.keys().join(' ')})`).toBeTruthy();
      by(key).click();
      await settle();
    },
    async type(key, text) {
      const box = by(key);
      box.value = text;
      ['input', 'change'].forEach(x => box.dispatchEvent(new window.Event(x, { bubbles: true })));
      await settle();
    },
    async take() {
      const count = saved.length;
      await page.press('get');
      await until(() => saved.length > count);
      const file = saved[saved.length - 1];
      return { name: file.name, ...await read(new Uint8Array(await file.arrayBuffer())) };
    },
  };
  return page;
}

beforeAll(async () => {
  html = await excelCompare();
});
afterEach(() => {
  const { localStorage, sessionStorage, document } = page.window;
  expect(page.noise).toEqual([]);
  expect(page.result.textContent).not.toMatch(/undefined|NaN|\[object|\bfalse\b|\btrue\b|\bnull\b/);
  expect([localStorage.length, sessionStorage.length, document.cookie]).toEqual([0, 0, '']); // 아무것도 남기지 않는다
  page.window.close();
});

const table = (rows, sheet = '명단') => make({ [sheet]: { rows } });
const HEAD = ['번호', '이름', '회비'];
const OLD = table([HEAD, ['A1', '김보기', 50000], ['A2', '이하늘', 50000], ['A3', '박구름', 30000]]);
const NEW = table([HEAD, ['A3', '박구름', 40000], ['A1', '김보기', 50000], ['A4', '정바다', 50000]]);

describe('본보기', () => {
  it('순서를 섞은 표에서 달라진 것만 찾고, 엑셀로 받는다', async () => {
    const p = load();
    await p.sample();
    expect(p.title()).toBe('달라진 줄 4개, 새로 생긴 줄 2개, 빠진 줄 1개');
    expect(p.text()).toContain('‘품번’ 칸의 글이 같은 줄끼리 짝지어 견주었습니다.');
    expect(p.text()).toContain('적은 모양만 다른 칸이 1개 있습니다.');
    expect(p.text()).toContain('단가: 5,500 → 5,900 (+400)');
    expect(p.items()[1]).toMatch(/^K-002 머그컵/);
    const { name, book, value } = await p.take();
    expect(name).toMatch(/^달라진 곳 .+\.xlsx$/);
    expect(book.sheets.map(x => x.name)).toEqual(['정리', '달라진 칸', '새로 생긴 줄', '빠진 줄']);
    expect([value('B2'), value('C2'), value('B6'), value('B7'), value('B8')]).toEqual(['지난달 상품 목록.xlsx', '이번 달 상품 목록.xlsx', 10, 4, 5]);
  }, 30000);
  it('본보기를 못 받으면 말해 주고, 내 파일은 된다', async () => {
    const p = load({ offline: true });
    await p.sample();
    expect(p.said()).toContain('본보기를 받지 못했습니다.');
    await p.pick(['전.xlsx', OLD, 1], ['후.xlsx', NEW, 2]);
    expect(p.title()).toBe('달라진 줄 1개, 새로 생긴 줄 1개, 빠진 줄 1개');
  }, 30000);
});

describe('내 파일', () => {
  it('고친 때가 이른 것을 먼저 것으로 두고, 바꿀 수 있다', async () => {
    const p = load();
    await p.pick(['후.xlsx', NEW, 2], ['전.xlsx', OLD, 1]);
    expect(p.items()).toEqual([expect.stringMatching(/A3.*회비: 30,000 → 40,000 \(\+10,000\)/), expect.stringMatching(/A4/), expect.stringMatching(/A2/)]);
    await p.press('swap');
    expect(p.items()).toEqual([expect.stringMatching(/A3.*회비: 40,000 → 30,000 \(-10,000\)/), expect.stringMatching(/A2/), expect.stringMatching(/A4/)]);
  }, 30000);
  it('하나씩 넣어도 된다', async () => {
    const p = load();
    await p.pick(['전.xlsx', OLD, 1]);
    expect(p.title()).toBe('견줄 파일이 하나 더 있어야 합니다');
    await p.pick(['후.xlsx', NEW, 2]);
    expect(p.title()).toBe('달라진 줄 1개, 새로 생긴 줄 1개, 빠진 줄 1개');
    await p.press(p.keys().find(x => x.startsWith('out')));
    expect(p.title()).toBe('견줄 파일이 하나 더 있어야 합니다');
    await p.press('clear');
    expect(p.result.hidden).toBe(true);
  }, 30000);
  it('시트가 둘인 파일은 하나만 넣어도 견준다', async () => {
    const p = load();
    await p.pick(['장부.xlsx', make({ '11월': { rows: [HEAD, ['A1', '김보기', 1], ['A2', '이하늘', 2]] }, '12월': { rows: [HEAD, ['A1', '김보기', 1], ['A2', '이하늘', 5]] } })]);
    expect(p.title()).toBe('달라진 줄 1개');
    expect(plain(p.by('side1').selectedOptions[0].textContent)).toContain('12월');
  }, 30000);
  it('같은 내용이면 같다고 하고 받는 단추는 없다', async () => {
    const p = load();
    await p.pick(['가.xlsx', OLD, 1], ['나.xlsx', OLD, 2]);
    expect(p.title()).toBe('두 표의 내용이 같습니다');
    expect(p.by('get')).toBeUndefined();
  }, 30000);
  it('짝지을 칸과 견주지 않을 칸을 고치면 다시 견준다', async () => {
    const p = load();
    await p.pick(['전.xlsx', OLD, 1], ['후.xlsx', NEW, 2]);
    await p.press('skip2');
    expect(p.title()).toBe('새로 생긴 줄 1개, 빠진 줄 1개');
    expect(p.text()).toContain('‘회비’ 칸은 견주지 않았습니다.');
    await p.press('keys1');
    await p.press('keys0');
    expect(p.text()).toContain('‘이름’ 칸의 글이 같은 줄끼리');
    await p.press('keys1');
    expect(p.text()).toContain('줄 전체가 같은지만 보았습니다');
  }, 30000);
  it('CSV 와 엑셀을 견주고, 함께 있는 칸이 없으면 말해 준다', async () => {
    const p = load();
    const csv = new TextEncoder().encode('번호,이름,회비\nA1,김보기,"50,000"\nA2,이하늘,50000\nA3,박구름,30000\n');
    await p.pick(['전.xlsx', OLD, 1], ['후.csv', csv, 2]);
    expect(p.title()).toBe('두 표의 내용이 같습니다');
    await p.pick(['딴것.xlsx', table([['도시', '날씨'], ['서울', '맑음'], ['부산', '비']]), 3]);
    expect(p.text()).toContain('두 표에 함께 있는 칸이 없습니다.');
  }, 30000);
  it('파일에 든 태그는 글자로만 보인다', async () => {
    const p = load();
    await p.pick(['전.xlsx', OLD, 1], ['후.xlsx', table([HEAD, ['A1', '<img src=x>', 50000], ['A2', '이하늘', 50000], ['A3', '박구름', 30000]]), 2]);
    expect(p.result.querySelector('img')).toBeNull();
    expect(p.text()).toContain('<img src=x>');
  }, 30000);
  it('읽지 못하는 파일은 까닭을 말한다', async () => {
    const p = load();
    await p.pick(['사진.xlsx', new Uint8Array([1, 2, 3, 4])]);
    expect(p.text()).toContain('사진.xlsx');
    expect(p.said()).toContain('사진.xlsx');
  }, 30000);
  it('목록이 길면 서른 개만 펴고, 누르면 더 편다', async () => {
    const p = load();
    const many = n => table([HEAD, ...Array.from({ length: 60 }, (_, i) => [`B${i}`, `손님${i}`, i * 10 + n])]);
    await p.pick(['전.xlsx', many(0), 1], ['후.xlsx', many(1), 2]);
    expect(p.items()).toHaveLength(30);
    await p.press('morechanged');
    expect(p.items()).toHaveLength(60);
  }, 30000);
});
