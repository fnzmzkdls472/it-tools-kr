// @vitest-environment node
// 손님이 여는 두 쪽(/excel/orders, /excel/tracking)을 그대로 띄우고, 파일을 넣고, 눌러서 받는다. 작업자(worker)가 없는 브라우저와 같다
import { File } from 'node:buffer';
import { JSDOM, VirtualConsole } from 'jsdom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { HANDED } from '../ask/rules.js';
import { make, open } from '../check/make.mjs';
import { LINKED_PRICE } from '../config.mjs';
import { ORDERS, TRACKING, excelOrders, excelTracking } from '../excel-ship.mjs';
import { won } from '../lib.mjs';
import { read } from '../mask/try.mjs';
import { openOle } from '../office/ole.js';
import { xls } from '../office/xls-write.js';
import { readXls } from '../office/xls.js';

vi.setConfig({ testTimeout: 20000 }); // 여러 시험이 함께 돌면 느리다

const settle = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
const plain = text => text.replaceAll('\u00A0', ' ').replace(/\s+/g, ' ').trim();
const KEY = 'too-liz.ship';
const pages = {};
let page;

function load(path, { offline = false, stored } = {}) {
  const console = new VirtualConsole();
  const [noise, saved] = [[], []];
  ['warn', 'error', 'jsdomError'].forEach(kind => console.on(kind, message => noise.push(String(message))));
  const { window } = new JSDOM(pages[path], {
    url: `https://too-liz.com${path}`,
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: console,
    beforeParse(w) {
      Object.assign(w, { Response, TextDecoder, TextEncoder, Blob, File });
      w.matchMedia = () => ({ matches: false, addEventListener() {} });
      w.URL.createObjectURL = (file) => {
        file.name && saved.push(file); // 이름이 없는 것은 작업자에게 줄 스크립트다
        return '#file';
      };
      w.URL.revokeObjectURL = () => {};
      w.fetch = async address => offline ? Promise.reject(new TypeError('끊김')) : new Response(open(/files\/([\w.-]+)/.exec(address)[1]));
      stored && w.localStorage.setItem(KEY, stored);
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
    saved,
    all,
    result,
    until,
    by,
    said: () => plain(said.textContent),
    title: () => plain(result.querySelector('h2').textContent),
    text: () => plain(result.textContent),
    kept: () => window.localStorage.getItem(KEY),
    async pick(...files) {
      Object.defineProperty(input, 'files', { configurable: true, value: files.map(([name, bytes]) => Object.assign(new Blob([bytes]), { name })) });
      input.dispatchEvent(new window.Event('change', { bubbles: true }));
      await until(() => !drop.classList.contains('busy'));
    },
    async sample() {
      document.getElementById('try').click();
      await until(() => said.textContent && !drop.classList.contains('busy') && !/읽고/.test(said.textContent));
    },
    async press(key) {
      expect(by(key), key).toBeTruthy();
      by(key).click();
      await settle();
    },
    async type(key, text, kind = 'change') {
      const box = by(key);
      box.value = text;
      ['input', kind].forEach(x => box.dispatchEvent(new window.Event(x, { bubbles: true })));
      await settle();
    },
    // 받는 단추를 누르고, 새로 받은 파일을 연다
    async take(key) {
      const count = saved.length;
      await page.press(key);
      await until(() => saved.length > count);
      const file = saved[saved.length - 1];
      return { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) };
    },
  };
  return page;
}

beforeAll(async () => {
  [pages[ORDERS], pages[TRACKING]] = await Promise.all([excelOrders(), excelTracking()]);
});
afterEach(() => {
  expect(page.noise).toEqual([]);
  expect(page.result.textContent).not.toMatch(/undefined|NaN|\[object/);
  page.window.close();
});

const HEAD = ['주문번호', '받는 분', '연락처', '주소', '상품명', '수량'];
const HONG = ['20261224001', '홍길동', '010-0000-1111', '서울특별시 중구 세종대로 110', '감귤 5kg', 1];
const LEE = ['20261224002', '이두리', '010-0000-2222', '부산 연제구 중앙대로 1001', '배 3kg', 2];
const SHOP = make({ 주문: { rows: [HEAD, HONG, LEE] } });
const BLANK = make({ 접수: { rows: [['보내는분성명', '받는분성명', '받는분전화번호', '받는분주소', '품목명', '박스크기', '박스수량']] } });

const SLOW = 40000; // 비밀번호를 10만 번 섞어 보는 일이 이 틀 안에서는 느리다

describe('주문 파일을 택배사 양식으로(/excel/orders)', () => {
  it('본보기: 묶고, 살펴볼 것을 알려 주고, 채운 파일을 준다. 본보기로 한 것은 남기지 않는다', async () => {
    const p = load(ORDERS);
    await p.sample();
    expect(p.said()).toBe('파일 3개를 읽었습니다. 아래에 적었습니다.');
    expect(p.title()).toBe('8건을 택배사 양식으로 옮겼습니다');
    expect(p.text()).toContain('주문은 10줄이고, 같은 분에게 가는 것을 한 줄로 묶었습니다.');
    expect(p.all('.s-doubts li', p.result).map(x => plain(x.textContent).split(/[(,]/)[0])).toHaveLength(4);
    expect(p.text()).toContain('정다섯(010-0000-555)');

    const { name, bytes } = await p.take('get');
    expect(name).toMatch(/^택배 .+ 8건\.xlsx$/);
    const { value, book } = await read(bytes);
    expect(book.sheets).toHaveLength(1);
    const heads = Array.from({ length: 20 }, (_, i) => value(`${String.fromCharCode(65 + i)}1`));
    const at = word => String.fromCharCode(65 + heads.findIndex(x => x?.includes(word)));
    expect([value(`${at('보내는분성명')}2`), value(`${at('받는분성명')}2`), value(`${at('받는분성명')}9`), value(`${at('받는분성명')}10`)]).toEqual(['귤밭상회', expect.any(String), expect.any(String), undefined]);
    expect([p.kept(), p.text()]).toEqual([null, expect.stringContaining('본보기로 해 보시는 동안에는 아무것도 남기지 않습니다.')]);
  }, SLOW);

  it('빈 양식이면 늘 같은 칸을 한 번 묻고, 다음에 오면 주문 파일만 넣어도 된다', async () => {
    const p = load(ORDERS);
    await p.pick(['주문.xlsx', SHOP], ['양식.xlsx', BLANK]);
    expect(p.title()).toBe('2건을 택배사 양식으로 옮겼습니다');
    await p.type('fixed0', '귤나라');
    await p.type('fixed5', '극소');
    const { value } = await read((await p.take('get')).bytes);
    expect(['A2', 'B2', 'C2', 'D2', 'E2', 'F2', 'G2', 'B3'].map(x => value(x))).toEqual(['귤나라', '홍길동', '010-0000-1111', HONG[3], '감귤 5kg - 1개', '극소', 1, '이두리']);
    const kept = p.kept();
    expect(kept).toContain('귤나라');
    expect(kept).not.toMatch(/홍길동|이두리|0000-1111|세종대로/);
    p.window.close();

    const again = load(ORDERS, { stored: kept });
    await again.pick(['내일 주문.xlsx', SHOP]);
    expect(again.title()).toBe('2건을 택배사 양식으로 옮겼습니다');
    expect((await read((await again.take('get')).bytes)).value('A3')).toBe('귤나라');
    await again.press('forget');
    expect([again.kept(), again.text()]).toEqual([null, expect.stringContaining('이 브라우저에 남긴 것을 지웠습니다.')]);
  });

  it('잠긴 파일은 비밀번호를 묻고, 틀리면 다시 묻는다', async () => {
    const p = load(ORDERS);
    await p.pick(['주문.xlsx', open('orders-smart.xlsx')]);
    expect([p.title(), p.said()]).toEqual(['비밀번호를 적어 주세요', '비밀번호가 걸린 파일이 있습니다. 아래에 비밀번호를 적어 주세요.']);
    const word = () => p.all('.s-lock input', p.result)[0];
    const enter = async (text) => {
      word().value = text;
      word().form.dispatchEvent(new p.window.Event('submit', { bubbles: true, cancelable: true }));
      await settle(30);
    };
    await enter('9999');
    await p.until(() => p.text().includes('비밀번호가 맞지 않습니다. 다시 적어 주세요.'));
    await enter('1234');
    await p.until(() => !word());
    expect(p.title()).toBe('주문 6줄을 읽었습니다'); // 아직 양식이 없다
    await p.press('basic');
    expect(p.title()).toMatch(/^\d건을 표 하나로 옮겼습니다$/);
    expect(p.kept() ?? '').not.toContain('1234');
  }, SLOW);

  it('못 읽는 파일이면 까닭을 말하고, 다른 파일은 그대로 쓴다', async () => {
    const p = load(ORDERS);
    await p.pick(['주문.xlsx', SHOP], ['사진.png', Uint8Array.from([0x89, 0x50, 0x4E, 0x47, 13, 10, 26, 10, 0, 0, 0, 13])]);
    expect(p.said()).toMatch(/^사진\.png: /);
    expect(p.title()).toBe('주문 2줄을 읽었습니다');
    expect(p.all('.s-files .s-bad', p.result)).toHaveLength(1);
  });

  it('맡기는 글에는 개수만 적힌다', async () => {
    const p = load(ORDERS);
    await p.pick(['주문.xlsx', SHOP]);
    const link = p.all('.fixit a', p.result)[0];
    expect(p.all('.fixit', p.result)[0].textContent).toContain(`${won(LINKED_PRICE)}원부터`);
    link.addEventListener('click', event => event.preventDefault());
    link.click();
    await settle(5);
    expect(p.window.sessionStorage.getItem(HANDED)).toContain('쇼핑몰 주문 파일 1개(xlsx), 주문 2줄, 택배 2건');
  });

  it('본보기를 보다가 맡기는 단추를 눌러도 본보기의 개수를 넘기지 않는다', async () => {
    const p = load(ORDERS);
    await p.sample();
    const link = p.all('.fixit a', p.result)[0];
    link.addEventListener('click', event => event.preventDefault());
    link.click();
    await settle(5);
    expect(p.window.sessionStorage.getItem(HANDED)).toBeNull();
  });

  it('본보기를 못 받으면 그렇다고 말한다', async () => {
    const p = load(ORDERS, { offline: true });
    await p.sample();
    expect(p.said()).toBe('본보기를 받지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요.');
  });
});

describe('송장번호 붙이기(/excel/tracking)', () => {
  it('본보기: 여덟 줄에 붙이고, 한 분을 물어보고, 받은 파일과 일괄발송 파일을 준다', async () => {
    const p = load(TRACKING);
    await p.sample();
    expect(p.title()).toBe('주문 10줄 가운데 8줄에 송장번호를 붙였습니다');
    const [ask] = p.all('.s-ask', p.result);
    expect(plain(ask.textContent)).toContain('정다섯');
    ask.querySelector('.s-pick').click();
    await settle();
    expect([p.title(), p.all('.s-ask', p.result)]).toEqual(['주문 10줄 가운데 9줄에 송장번호를 붙였습니다', []]);
    expect(p.text()).toContain('번호가 없는 주문 1줄');
    expect(p.text()).toContain('넣으신 주문에 없는 송장 1개');

    const [smart, coupang] = p.all('.s-files [data-key^=fill]', p.result).map(x => x.dataset.key.slice(4));
    await p.press(`upload${smart}`);
    expect([p.text(), p.saved]).toEqual([expect.stringContaining('택배사 이름을 먼저 적어 주세요.'), []]);
    await p.type('courier', 'CJ대한통운');
    const upload = await p.take(`upload${smart}`);
    expect(upload.name).toMatch(/^일괄발송 .+줄\.xls$/);
    const [{ name, rows }] = readXls(openOle(upload.bytes)).sheets;
    expect([name, rows[0]]).toEqual(['발송처리', ['상품주문번호', '배송방법', '택배사', '송장번호']]);
    expect(rows.slice(1).every(x => /^\d{16}$/.test(x[0]) && x[2] === 'CJ대한통운' && /^\d{12}$/.test(x[3]))).toBe(true);
    const filled = await p.take(`fill${coupang}`);
    expect(filled.name).toBe('쿠팡 주문 (송장).xlsx');
    expect((await read(filled.bytes)).book.sheets.length).toBeGreaterThan(0);
  }, SLOW);

  it('맞는 주문이 없으면 그렇다고 말하고, 그 파일을 양식으로 쓰게 해 준다', async () => {
    const p = load(TRACKING);
    const old = xls([{ name: '접수', rows: [['운송장번호', '받는분성명', '받는분전화번호', '받는분주소', '품목명'], ['568012340001', '박셋', '010-9999-0003', '대구 중구 동성로 1', '귤'], ['568012340002', '최넷', '010-9999-0004', '대전 유성구 대덕대로 2', '귤']] }]);
    await p.pick(['주문.xlsx', SHOP], ['지난주.xls', old]);
    expect(p.title()).toBe('아직 붙인 송장번호가 없습니다');
    expect(p.text()).toContain('넣으신 주문과 맞는 것이 하나도 없습니다.');
    await p.press('asform');
    expect(p.title()).toBe('2건을 택배사 양식으로 옮겼습니다');
    const { name, bytes } = await p.take('get');
    expect(name).toMatch(/2건\.xls$/);
    expect(readXls(openOle(bytes)).sheets[0].rows[1].slice(1, 3)).toEqual(['홍길동', '010-0000-1111']);
  });

  it('번호가 둘이고 누구 것인지 모르면 비워 두고, 고르면 적는다', async () => {
    const p = load(TRACKING);
    const file = make({ 결과: { rows: [['운송장번호', '수하인명', '수하인주소', '상품명', '집하일자'], ['568012340001', '홍길동', '서울 중구 태평로1가', '귤', '2026-12-23'], ['568012340002', '홍길동', '서울 중구 태평로1가', '귤', '2026-12-24']] } });
    await p.pick(['주문.xlsx', make({ 주문: { rows: [HEAD, [...HONG.slice(0, 3), '서울 중구 세종대로 110 (태평로1가)', ...HONG.slice(4)], LEE] } })], ['결과.xlsx', file]);
    expect(p.title()).toBe('아직 붙인 송장번호가 없습니다');
    expect(p.text()).toContain('송장이 둘 이상인 분이 있습니다 (1분)');
    expect(p.text()).toContain('이름이 같은 다른 분의 것일 수도 있으면 고르실 때까지 비워 둡니다.');
    const [select] = p.all('.s-choose select', p.result);
    expect(Array.from(select.options, x => x.textContent)).toEqual(['번호 고르기', '568012340001 · 2026-12-23, 귤, 서울 중구 태평로1가', '568012340002 · 2026-12-24, 귤, 서울 중구 태평로1가']);
    await p.type(select.dataset.key, '568012340002');
    expect(p.title()).toBe('주문 2줄 가운데 1줄에 송장번호를 붙였습니다');
    const { value } = await read((await p.take(p.all('[data-key^=fill]', p.result)[0].dataset.key)).bytes);
    expect([value('G1'), value('G2'), value('G3')]).toEqual(['송장번호', '568012340002', undefined]);
    const [again] = p.all('.s-choose select', p.result);
    expect([again.value, again.options[0].textContent]).toEqual(['568012340002', '비워 두기']);
    await p.type(again.dataset.key, ''); // 잘못 골랐으면 도로 비울 수 있다
    expect(p.title()).toBe('아직 붙인 송장번호가 없습니다');
  });
});
