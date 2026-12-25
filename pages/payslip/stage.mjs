// /excel/payslips 를 그대로 띄우고 누르는 시험의 도우미. 작업자(worker)가 없는 브라우저와 같다
import { Buffer, File } from 'node:buffer';
import { JSDOM, VirtualConsole } from 'jsdom';
import { expect, vi } from 'vitest';
import { HANDED } from '../ask/rules.js';
import { make, open } from '../check/make.mjs';
import { excelPayslips } from '../excel-payslip.mjs';
import { fakeCanvas } from '../phone/core/fake-canvas.mjs';

vi.setConfig({ testTimeout: 20000 }); // 쪽을 통째로 띄우는 시험이라, 컴퓨터가 바쁘면 다섯 초를 넘는다

export const KEY = 'too-liz.payslip';
export const settle = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
export const plain = text => text.replaceAll('\u00A0', ' ').replace(/\s+/g, ' ').trim();
let html;
let page;

// 그리는 시늉만 하는 캔버스. 그린 글은 모아 둔다
function canvas(w, drawn) {
  w.HTMLCanvasElement.prototype.getContext = () => {
    const ctx = fakeCanvas();
    return new Proxy({ ...ctx, fillText: (str, ...x) => str && drawn.push(str) && ctx.fillText(str, ...x), getImageData: () => ({ data: new Uint8ClampedArray(4) }) }, { get: (all, key) => (key in all ? all[key] : () => {}), set: (all, key, value) => Reflect.set(all, key, value) });
  };
  w.HTMLCanvasElement.prototype.toDataURL = type => `data:${type};base64,AAAA`;
}

export function load({ touch = false, share, kept, agent } = {}) {
  const console = new VirtualConsole();
  const [noise, saved, asked, drawn, shared] = [[], [], [], [], []];
  ['warn', 'error', 'jsdomError'].forEach(kind => console.on(kind, message => noise.push(String(message))));
  const { window } = new JSDOM(html, {
    url: 'https://too-liz.com/excel/payslips',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: console,
    beforeParse(w) {
      Object.assign(w, { Response, TextDecoder, TextEncoder, Blob, File });
      kept && w.localStorage.setItem(KEY, kept);
      w.matchMedia = () => ({ matches: touch, addEventListener() {} });
      w.scrollBy = w.scrollTo = () => {};
      w.Element.prototype.scrollIntoView = () => {};
      canvas(w, drawn);
      agent && Object.defineProperty(w.navigator, 'userAgent', { value: agent });
      share && Object.assign(w.navigator, { canShare: () => true, share: async ({ files }) => shared.push(...files) });
      w.URL.createObjectURL = (file) => {
        file.name && !file.type.startsWith('image/') && saved.push(file); // 그림은 화면에 보일 때도 만든다
        return '#file';
      };
      w.URL.revokeObjectURL = () => {};
      w.fetch = async (address) => {
        asked.push(address);
        return new Response(open(/files\/([\w.-]+)/.exec(address)[1]));
      };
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
  const image = () => document.querySelector('.w-paper:not(.w-old) img');
  page = {
    window,
    document,
    noise,
    asked,
    saved,
    shared,
    all,
    result,
    until,
    by,
    said: () => plain(said.textContent),
    title: () => plain(result.querySelector('h2').textContent),
    text: () => plain(result.textContent),
    keys: () => all('[data-key]', result).map(x => x.dataset.key),
    alt: () => plain(image()?.alt ?? ''),
    kept: () => window.localStorage.getItem(KEY),
    drawn: () => plain(drawn.join(' ')),
    async show(name) { // 그림이 다 그려질 때까지
      await until(() => page.alt().startsWith(name));
    },
    async pick(name, bytes) {
      Object.defineProperty(input, 'files', { configurable: true, value: [Object.assign(new Blob([bytes]), { name })] });
      input.dispatchEvent(new window.Event('change', { bubbles: true }));
      await until(() => !drop.classList.contains('busy') && (!result.hidden || said.classList.contains('bad')));
    },
    async sample() {
      document.getElementById('try').click();
      await until(() => !result.hidden);
    },
    async press(key) {
      expect(by(key), `${key} (${page.keys().join(' ')})`).toBeTruthy();
      by(key).click();
      await settle();
    },
    async type(key, text, kind = 'change') {
      const box = by(key);
      box.value = text;
      ['input', kind].forEach(x => box.dispatchEvent(new window.Event(x, { bubbles: true })));
      await settle(280);
    },
    async take(key) {
      const count = saved.length;
      await page.press(key);
      await until(() => saved.length > count);
      const file = saved[saved.length - 1];
      return { name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) };
    },
  };
  return page;
}

// 시험마다 앞뒤로 부른다. 남은 것이 없는지, 이상한 말이 나오지 않았는지 본다
export async function before() {
  html = await excelPayslips();
}
export function after() {
  expect(page.noise).toEqual([]);
  expect(page.result.textContent).not.toMatch(/undefined|NaN|\[object|\bfalse\b|\btrue\b|\bnull\b/);
  const { localStorage, sessionStorage, document } = page.window;
  expect([Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter(x => x !== KEY), document.cookie]).toEqual([[], '']);
  expect(Array.from({ length: sessionStorage.length }, (_, i) => sessionStorage.key(i))).toEqual(page.handed ? [HANDED] : []);
  page.window.close();
}

export const HEAD = ['성명', '기본급', '연장수당', '식대', '지급합계', '국민연금', '공제합계', '실지급액'];
export const line = (name, base, over) => [name, base, over, 200000, base + over + 200000, 133000, 133000, base + over + 67000];
export const PEOPLE = [line('김보기', 2800000, 160000), line('이하늘', 2500000, 90000), line('박구름', 2400000, 0)];
export const TITLE = ['별빛상사 2026년 12월 급여대장', '', '', '지급일: 2026-12-31'];
export const book = (rows, name = '12월') => make({ [name]: { rows } });
export const LEDGER = book([TITLE, HEAD, ...PEOPLE]);
export const count = bytes => (Buffer.from(bytes).toString('latin1').match(/\/Type\/Page\//g) ?? []).length;
