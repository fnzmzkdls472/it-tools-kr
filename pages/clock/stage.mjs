// /excel/work-hours 를 그대로 띄우고 누르는 시험의 도우미. 작업자(worker)가 없는 브라우저와 같다
import { File } from 'node:buffer';
import { JSDOM, VirtualConsole } from 'jsdom';
import { expect, vi } from 'vitest';
import { HANDED } from '../ask/rules.js';
import { make, open } from '../check/make.mjs';
import { excelHours } from '../excel-hours.mjs';
import { RULES } from './count.js';
import { HAND } from './hand.js';

vi.setConfig({ testTimeout: 20000 }); // 쪽을 통째로 띄우는 시험이라, 컴퓨터가 바쁘면 다섯 초를 넘는다

export const settle = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
export const plain = text => text.replaceAll('\u00A0', ' ').replace(/\s+/g, ' ').trim();
const KEY = 'too-liz.clock';
let html;
let page;

export function load({ touch = false, share, clipboard = true, kept } = {}) {
  const console = new VirtualConsole();
  const [noise, saved, asked, shared, copied] = [[], [], [], [], []];
  ['warn', 'error', 'jsdomError'].forEach(kind => console.on(kind, message => noise.push(String(message))));
  const { window } = new JSDOM(html, {
    url: 'https://too-liz.com/excel/work-hours',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: console,
    beforeParse(w) {
      Object.assign(w, { Response, TextDecoder, TextEncoder, Blob, File });
      w.matchMedia = () => ({ matches: touch, addEventListener() {} });
      w.scrollBy = w.scrollTo = () => {};
      kept && w.localStorage.setItem('too-liz.clock', JSON.stringify(kept));
      w.Element.prototype.scrollIntoView = () => {};
      share && Object.assign(w.navigator, { canShare: () => true, share: async ({ files }) => shared.push(...files) });
      Object.defineProperty(w.navigator, 'clipboard', {
        value: {
          writeText: async (text) => {
            if (!clipboard) {
              throw new Error('no');
            }
            copied.push(text);
          },
        },
      });
      w.document.execCommand = () => false;
      w.URL.createObjectURL = (file) => {
        saved.push(file);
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
  page = {
    window,
    document,
    noise,
    asked,
    saved,
    shared,
    copied,
    all,
    result,
    until,
    by,
    said: () => plain(said.textContent),
    title: () => plain(result.querySelector('h2').textContent),
    text: () => plain(result.textContent),
    keys: () => all('[data-key]', result).map(x => x.dataset.key),
    // 사람마다 [이름, 나온 날, 일한 시간, 연장, 밤, …]
    people: () => all('.n-line', result).map(x => [plain(x.querySelector('.n-name').textContent), ...all('.n-num', x).map(y => plain(Array.from(y.childNodes).filter(z => z.nodeName !== 'SMALL').map(z => z.textContent).join('')))]),
    // 확인할 곳 [이름, [날짜, 무엇]…]
    troubles: () => all('.n-who', result).map(x => [plain(x.querySelector('h4').firstChild.textContent), ...all('.n-what', x).map(y => `${plain(y.querySelector('b').textContent)} ${plain(y.querySelector('span').textContent)}`)]),
    async pick(...list) { // [이름, 내용]을 몇 개든
      Object.defineProperty(input, 'files', { configurable: true, value: list.map(([name, bytes]) => Object.assign(new Blob([bytes]), { name })) });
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
    async choose(key, value) {
      const box = by(key);
      expect(box, `${key} (${page.keys().join(' ')})`).toBeTruthy();
      box.value = value;
      box.dispatchEvent(new window.Event('change', { bubbles: true }));
      await settle();
    },
    // 칸마다 적고 그 칸이 든 양식을 보낸다
    async write(values) {
      Object.entries(values).forEach(([key, value]) => {
        expect(by(key), key).toBeTruthy();
        by(key).value = value;
      });
      by(Object.keys(values)[0]).closest('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
      await settle();
    },
    async paste(text) {
      by('pasted') || document.getElementById('paste').click();
      await settle();
      by('pasted').value = text;
      result.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
      await settle();
    },
    async take() {
      const count = saved.length;
      await page.press('make');
      await until(() => saved.length > count);
      const file = saved[saved.length - 1];
      return { name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) };
    },
  };
  return page;
}

// 시험마다 앞뒤로 부른다. 브라우저에 남은 것이 없는지, 이상한 말이나 가리지 않은 번호가 나오지 않았는지 본다
export async function before() {
  html = await excelHours();
}
export function after() {
  expect(page.noise).toEqual([]);
  expect(page.result.textContent).not.toMatch(/undefined|NaN|\[object|\bfalse\b|\btrue\b|\bnull\b/);
  const { localStorage, sessionStorage, document } = page.window;
  // 남는 것은 규칙뿐이다. 이름과 시각이 섞이지 않는다
  const left = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
  expect(left.filter(x => x !== KEY)).toEqual([]);
  left.length && expect(Object.keys(JSON.parse(localStorage.getItem(KEY))).sort()).toEqual(Object.keys(RULES).sort());
  expect(document.cookie).toBe('');
  expect(Array.from({ length: sessionStorage.length }, (_, i) => sessionStorage.key(i))).toEqual(page.handed ? [HANDED] : page.paid ? [HAND] : []);
  page.window.close();
}

export const book = (rows, more = {}, name = '출퇴근') => make({ [name]: { rows, ...more } });
