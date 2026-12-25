// @vitest-environment node
// 손님이 여는 쪽(/excel/deposits)을 그대로 띄우고, 파일을 넣고, 눌러서 받는다. 작업자(worker)가 없는 브라우저와 같다
import { File } from 'node:buffer';
import { JSDOM, VirtualConsole } from 'jsdom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { HANDED } from '../ask/rules.js';
import { make, open } from '../check/make.mjs';
import { MERGED_PRICE } from '../config.mjs';
import { excelDeposits } from '../excel-deposit.mjs';
import { won } from '../lib.mjs';
import { inside, read } from '../mask/try.mjs';
import { bankRows } from './crowd.mjs';

const settle = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
const plain = text => text.replaceAll('\u00A0', ' ').replace(/\s+/g, ' ').trim();
const PATH = '/excel/deposits';
let html;
let page;

function load({ offline = false, touch = false } = {}) {
  const console = new VirtualConsole();
  const [noise, saved, asked] = [[], [], []];
  ['warn', 'error', 'jsdomError'].forEach(kind => console.on(kind, message => noise.push(String(message))));
  const { window } = new JSDOM(html, {
    url: `https://too-liz.com${PATH}`,
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: console,
    beforeParse(w) {
      Object.assign(w, { Response, TextDecoder, TextEncoder, Blob, File });
      w.matchMedia = () => ({ matches: touch, addEventListener() {} });
      w.scrollBy = () => {};
      w.Element.prototype.scrollIntoView = () => {};
      w.URL.createObjectURL = (file) => {
        file.name && saved.push(file); // 이름이 없는 것은 작업자에게 줄 스크립트다
        return '#file';
      };
      w.URL.revokeObjectURL = () => {};
      w.fetch = async (address) => {
        asked.push(address);
        return offline ? Promise.reject(new TypeError('끊김')) : new Response(open(/files\/([\w.-]+)/.exec(address)[1]));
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
    all,
    result,
    until,
    by,
    said: () => plain(said.textContent),
    title: () => plain(result.querySelector('h2').textContent),
    text: () => plain(result.textContent),
    keys: () => all('[data-key]', result).map(x => x.dataset.key),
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
      expect(by(key), `${key} (${page.keys().join(' ')})`).toBeTruthy();
      by(key).click();
      await settle();
    },
    // 손가락으로 톡. 코드로 누른 것과 달리 자리와 횟수(detail)가 있다
    async tap(key, x = 100, y = 200) {
      by(key).dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: y }));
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
  html = await excelDeposits();
});
afterEach(() => {
  const { localStorage, sessionStorage, document } = page.window;
  expect(page.noise).toEqual([]);
  expect(page.result.textContent).not.toMatch(/undefined|NaN|\[object|\bfalse\b|\btrue\b|\bnull\b/);
  expect([localStorage.length, document.cookie]).toEqual([0, '']); // 아무것도 남기지 않는다
  expect(Array.from({ length: sessionStorage.length }, (_, i) => sessionStorage.key(i))).toEqual(page.handed ? [HANDED] : []);
  page.window.close();
});

const DEC = [['2026-12-01', '김보기', 50000], ['2026-12-02', '이하늘 12월', 50000], ['2026-12-03', '박구름', 30000], ['2026-12-04', '정어른', 70000], ['2026-12-05', '남모름', 33000]];
const RANGE = { from: '2026-12-01', until: '2026-12-24' };
const BANK = make({ 거래내역: { rows: bankRows(DEC, RANGE) } });
const LIST = make({ 회원: { rows: [['이름', '회비', '전화', '비고'], ['김보기', 50000, '010-0000-0001', ''], ['이하늘', 50000, '010-0000-0002', ''], ['박구름', 50000, '010-0000-0003', ''], ['정바다', 70000, '010-0000-0004', ''], ['최나무', 70000, '010-0000-0005', ''], ['한솔이', 50000, '', '카드']] } });

describe('본보기', () => {
  it('묻는 것에 답하면 숫자가 바뀌고, 결과를 엑셀로 받는다', async () => {
    const p = load();
    await p.sample();
    expect(p.asked).toHaveLength(2);
    expect(p.title()).toBe('23명 가운데 15명의 입금을 찾았습니다');
    const pairs = p.keys().filter(x => /^ask.*\d\+\d+$/.test(x));
    expect(pairs.length).toBeGreaterThan(0);
    await p.press(pairs[0]);
    expect(p.title()).toBe('23명 가운데 17명의 입금을 찾았습니다');
    await p.press('undo');
    expect(p.title()).toBe('23명 가운데 15명의 입금을 찾았습니다');
    const { name, bytes } = await p.take('get');
    expect(name).toBe('입금 확인 2026년 12월.xlsx');
    const { book, value } = await read(bytes);
    expect([book.sheets.map(x => x.name), value('B1'), value('A24'), value('A25')]).toEqual([['입금 확인', '모르는 입금', '들어온 돈 모두'], '이름', 23, undefined]);
  }, 30000);
});

describe('내 파일', () => {
  it('통장만 넣으면 명단을 달라고 하고, 적어 넣어도 된다', async () => {
    const p = load();
    await p.pick(['거래내역.xlsx', BANK]);
    expect(p.title()).toBe('이제 명단을 넣어 주세요');
    await p.type('typedlist', '회비 5만원\n김보기\n이하늘\n박구름', 'input');
    expect(p.text()).toContain('3줄을 읽었습니다. 이름으로 읽지 않은 줄: ‘회비 5만원’');
    await p.press('uselist');
    expect(p.title()).toBe('3명 모두 들어온 돈이 있고, 그 가운데 1명은 덜 들어왔습니다');
    expect(p.text()).toContain('덜 들어온 분 (1명)');
    expect(p.text()).toContain('이름으로 읽지 않은 줄: ‘회비 5만원’');
  }, 30000);
  it('이름으로 읽지 않은 줄이 많으면 셋만 보이고, 누르면 모두 보인다', async () => {
    const p = load();
    await p.pick(['거래내역.xlsx', BANK]);
    await p.type('typedlist', '12월 회비 안내\n회비: 50,000원\n마감: 12월 10일\n문의: 총무 정모아\n1. 김보기\n2. 이하늘\n3. 박구름', 'input');
    await p.press('uselist');
    expect(p.text()).toContain('‘마감: 12월 10일’, 그 밖에 1줄');
    await p.press(p.keys().find(x => x.startsWith('rest')));
    expect(p.text()).toContain('‘마감: 12월 10일’, ‘문의: 총무 정모아’');
  }, 30000);
  it('찾은 분, 덜 들어온 분, 못 찾은 분, 통장에 없어도 되는 분으로 나눈다', async () => {
    const p = load();
    await p.pick(['거래내역.xlsx', BANK], ['명단.xlsx', LIST]);
    expect(p.title()).toBe('5명 가운데 3명의 입금을 찾았습니다');
    expect(p.all('h3', p.result).map(x => plain(x.textContent))).toEqual(expect.arrayContaining(['누구의 것인지 보아 주세요 (2건)', '덜 들어온 분 (1명)', '아직 찾지 못한 분 (2명)', '통장에 없어도 되는 분 (1명)']));
    expect(p.text()).not.toMatch(/미납|안 냈/);
    // 정어른이 보낸 돈은 정바다의 것이다
    const key = p.keys().find(x => /^ask정어른\d+$/.test(x));
    await p.press(key);
    expect(p.title()).toBe('5명 가운데 4명의 입금을 찾았습니다');
    await p.press('ask남모름none');
    expect(p.text()).not.toContain('누구의 것인지 보아 주세요');
    await p.press('undoall');
    expect(p.title()).toBe('5명 가운데 3명의 입금을 찾았습니다');
  }, 30000);
  it('달을 바꾸고 함께 볼 수 있다', async () => {
    const p = load();
    const two = make({ 거래내역: { rows: bankRows([['2026-11-01', '김보기', 50000], ['2026-11-02', '이하늘', 50000], ...DEC], { from: '2026-11-01', until: '2026-12-24' }) } });
    await p.pick(['거래내역.xlsx', two], ['명단.xlsx', LIST]);
    expect(p.title()).toBe('5명 가운데 3명의 입금을 찾았습니다');
    await p.press('month2026-11');
    expect(p.by('month2026-11').getAttribute('aria-pressed')).toBe('true');
    const { name, bytes } = await p.take('get');
    const { book } = await read(bytes);
    expect([name, book.sheets.map(x => x.name)]).toEqual([expect.stringMatching(/^입금 확인 .+\.xlsx$/), expect.arrayContaining(['달마다'])]);
  }, 30000);
  it('석 달이 넘으면 모두 함께 고를 수 있고, 다시 누르면 마지막 달로 돌아간다', async () => {
    const p = load();
    const year = make({ 거래내역: { rows: bankRows([['2026-09-01', '김보기', 50000], ['2026-10-01', '김보기', 50000], ['2026-11-02', '이하늘', 50000], ...DEC], { from: '2026-09-01', until: '2026-12-24' }) } });
    await p.pick(['거래내역.xlsx', year], ['명단.xlsx', LIST]);
    const chosen = () => p.keys().filter(x => x.startsWith('month20') && p.by(x).getAttribute('aria-pressed') === 'true');
    expect(chosen()).toEqual(['month2026-12']);
    await p.press('monthall');
    expect(chosen()).toHaveLength(4);
    await p.press('monthall');
    expect(chosen()).toEqual(['month2026-12']);
  }, 30000);
  it('금액이 없는 명단이면 낼 돈을 한 번에 적는다', async () => {
    const p = load();
    await p.pick(['거래내역.xlsx', BANK], ['이름만.xlsx', make({ 회원: { rows: [['이름'], ['김보기'], ['이하늘'], ['박구름']] } })]);
    expect(p.text()).toContain('받을 금액이 적히지 않은 분이 3명 있습니다.');
    await p.type('due', '50000');
    p.by('due').form.dispatchEvent(new p.window.Event('submit', { bubbles: true, cancelable: true }));
    expect(p.text()).toContain('금액이 없는 분은 50,000원으로 보았습니다.');
    expect(p.text()).toContain('덜 들어온 분 (1명)');
  }, 30000);
  it('낼 돈에 말을 붙여 적어도 읽고, 읽지 못하면 지우지 않고 말해 준다', async () => {
    const p = load();
    await p.pick(['거래내역.xlsx', BANK], ['이름만.xlsx', make({ 회원: { rows: [['이름'], ['김보기'], ['이하늘'], ['박구름']] } })]);
    const apply = async (text) => {
      p.by('due').tagName === 'BUTTON' && await p.press('due'); // 이미 적었으면 '금액 바꾸기'
      await p.type('due', text);
      p.by('due').form.dispatchEvent(new p.window.Event('submit', { bubbles: true, cancelable: true }));
      await settle();
    };
    await apply('잘 모름');
    expect(p.text()).toContain('금액을 읽지 못했습니다. 50,000처럼 숫자로 적어 주세요.');
    expect(p.by('due').value).toBe('잘 모름');
    for (const text of ['5만원씩', '월 3만원', '₩50,000', '30.000', '5만']) {
      await apply(text);
      expect(p.text(), text).toContain(`금액이 없는 분은 ${/5/.test(text) ? '50,000' : '30,000'}원으로 보았습니다.`);
    }
    await p.press('due');
    expect(p.text()).toContain('받을 금액이 적히지 않은 분이 3명 있습니다.');
  }, 30000);
  it('더해서 본 칸은 이름을 함께 적고, 한 칸으로 바꿨다가 되돌릴 수 있다', async () => {
    const p = load();
    await p.pick(['거래내역.xlsx', BANK], ['명단.xlsx', make({ 원생: { rows: [['이름', '수강료', '교재비'], ['김보기', 40000, 10000], ['이하늘', 35000, 15000], ['박구름', 25000, 5000]] } })]);
    expect(p.title()).toBe('3명 모두의 입금을 찾았습니다');
    await p.press(p.keys().filter(x => x.startsWith('open')).pop());
    const key = p.keys().find(x => /^field\d+due$/.test(x));
    const now = () => plain(p.by(key).selectedOptions[0].textContent);
    expect(now()).toBe('수강료 + 교재비');
    expect(plain(p.by(key).closest('tr').textContent)).toContain('50,000');
    await p.type(key, '1');
    expect(now()).toMatch(/수강료$/);
    expect(p.text()).toMatch(/더 들어온 분/);
    await p.type(key, '+');
    expect(now()).toBe('수강료 + 교재비');
    expect(p.title()).toBe('3명 모두의 입금을 찾았습니다');
  }, 30000);
  it('다섯 번 넘게 나누어 들어온 날은 더 있다고 적는다', async () => {
    const p = load();
    const parts = ['02', '04', '06', '08', '10'].map(d => [`2026-12-${d}`, '김보기', 10000]);
    await p.pick(['거래내역.xlsx', make({ 거래내역: { rows: bankRows([...parts, ['2026-12-11', '이하늘', 50000]], RANGE) } })], ['명단.xlsx', LIST]);
    expect(plain(p.by('found').textContent)).toMatch(/12월 2일.*12월 8일 …/);
  }, 30000);
  it('받은 파일은 가로 한 장 너비로 인쇄된다', async () => {
    const p = load();
    await p.pick(['거래내역.xlsx', BANK], ['명단.xlsx', LIST]);
    const { bytes } = await p.take('get');
    const { book } = await read(bytes);
    const times = text => inside(bytes).split(text).length - 1;
    expect([times('<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>'), times('<pageSetUpPr fitToPage="1"/>')]).toEqual([book.sheets.length, book.sheets.length]);
  }, 30000);
  it('읽지 못하는 파일은 까닭을 말하고, 뺄 수 있다', async () => {
    const p = load();
    await p.pick(['사진.xlsx', new Uint8Array([1, 2, 3, 4])]);
    expect(p.text()).toMatch(/사진\.xlsx/);
    await p.press(p.keys().find(x => x.startsWith('out')));
    expect(plain(p.result.textContent)).toBe('');
  }, 30000);
  it('다달이 하는 분은 개수만 적힌 글을 가지고 신청 칸으로 간다', async () => {
    const p = load();
    await p.pick(['거래내역.xlsx', BANK], ['명단.xlsx', LIST]);
    const link = p.all('a', p.result).find(x => /custom/.test(x.getAttribute('href')));
    expect(link).toBeTruthy();
    expect(p.text().replace(/\s/g, '')).toContain(won(MERGED_PRICE).replace(/\s/g, ''));
    link.addEventListener('click', event => event.preventDefault());
    link.click();
    await settle();
    p.handed = true;
    expect(p.window.sessionStorage.getItem(HANDED)).toContain('명단 6줄');
    expect(p.window.sessionStorage.getItem(HANDED)).not.toMatch(/김보기|정어른|50,?000|010/);
  }, 30000);
  it('본보기를 보다가 맡기는 단추를 눌러도 본보기의 개수를 넘기지 않는다', async () => {
    const p = load();
    await p.sample();
    const link = p.all('a', p.result).find(x => /custom/.test(x.getAttribute('href')));
    link.addEventListener('click', event => event.preventDefault());
    link.click();
    await settle();
    expect(p.window.sessionStorage.getItem(HANDED)).toBeNull();
  }, 30000);
  it('인터넷이 끊겨 본보기를 못 받아도 내 파일은 된다', async () => {
    const p = load({ offline: true });
    await p.sample();
    expect(p.said()).toMatch(/본보기|인터넷/);
    await p.pick(['거래내역.xlsx', BANK], ['명단.xlsx', LIST]);
    expect(p.title()).toBe('5명 가운데 3명의 입금을 찾았습니다');
  }, 30000);
});

describe('버릇대로 누르기', () => {
  it('두 번 톡톡 눌러도 다음 물음까지 답하지 않는다', async () => {
    const p = load();
    await p.pick(['거래내역.xlsx', BANK], ['명단.xlsx', LIST]);
    const asks = () => p.keys().filter(x => /^ask.*none$/.test(x));
    expect(asks()).toEqual(['ask정어른none', 'ask남모름none']);
    await p.tap('ask정어른none');
    await p.tap('ask남모름none'); // 다시 그린 자리에 올라온 다음 물음을 0.5초 안에 또 눌렀다
    expect(asks()).toEqual(['ask남모름none']);
    await settle(520);
    await p.tap('ask남모름none');
    expect(asks()).toEqual([]);
  }, 30000);
  it('되돌리면 방금 고른 것만 되돌아온다', async () => {
    const p = load();
    await p.pick(['거래내역.xlsx', BANK], ['명단.xlsx', LIST]);
    await p.press(p.keys().find(x => /^ask정어른\d+$/.test(x)));
    await p.press('ask남모름none');
    await p.press('undo');
    expect(p.keys().filter(x => /^ask.*none$/.test(x))).toEqual(['ask남모름none']);
    expect(p.title()).toBe('5명 가운데 4명의 입금을 찾았습니다');
  }, 30000);
});

describe('파일을 바꾸고 빼기', () => {
  const rows = (...people) => make({ 회원: { rows: [['이름', '회비'], ...people] } });
  const five = [['김보기', 50000], ['이하늘', 50000], ['박구름', 50000], ['정바다', 70000], ['최나무', 70000]];
  it('이름이 같은 명단을 다시 넣으면 바꾸고, 바꾸었다고 알리고, 고른 답은 남는다', async () => {
    const p = load();
    await p.pick(['거래내역.xlsx', BANK], ['명단.xlsx', rows(...five)]);
    await p.press(p.keys().find(x => /^ask정어른\d+$/.test(x)));
    expect(p.title()).toBe('5명 가운데 4명의 입금을 찾았습니다');
    await p.pick(['명단.xlsx', rows(['새사람', 10000], ...five)]);
    expect(p.title()).toBe('6명 가운데 4명의 입금을 찾았습니다');
    expect(p.text()).toContain('이름이 같은 앞의 파일은 빼고 이것으로 바꾸었습니다.');
    expect(p.keys().filter(x => x.startsWith('role'))).toHaveLength(2);
  }, 30000);
  it('통장을 고쳐서 같은 이름으로 다시 넣으면 고친 것으로 바꾼다', async () => {
    const p = load();
    await p.pick(['거래내역.xlsx', BANK], ['명단.xlsx', rows(...five)]);
    expect(p.title()).toBe('5명 가운데 3명의 입금을 찾았습니다');
    await p.pick(['거래내역.xlsx', make({ 거래내역: { rows: bankRows([...DEC.slice(0, 3), ['2026-12-04', '정바다', 70000], DEC[4]], RANGE) } })]);
    expect(p.title()).toBe('5명 가운데 4명의 입금을 찾았습니다');
    expect(p.text()).toContain('이름이 같은 앞의 파일은 빼고 이것으로 바꾸었습니다.');
    expect(p.keys().filter(x => x.startsWith('role'))).toHaveLength(2);
  }, 30000);
  it('이름이 같은 두 명단을 한꺼번에 넣으면 둘 다 읽는다', async () => {
    const p = load();
    await p.pick(['거래내역.xlsx', BANK], ['명단.xlsx', rows(...five.slice(0, 2))], ['명단.xlsx', rows(...five.slice(2))]);
    expect(p.title()).toBe('5명 가운데 3명의 입금을 찾았습니다');
  }, 30000);
  it('12월 통장을 빼면 남은 통장의 달을 본다', async () => {
    const p = load();
    const nov = make({ 거래내역: { rows: bankRows([['2026-11-01', '김보기', 50000], ['2026-11-02', '이하늘', 50000]], { from: '2026-11-01', until: '2026-11-30' }) } });
    await p.pick(['12월.xlsx', BANK], ['11월.xlsx', nov], ['명단.xlsx', rows(...five)]);
    expect(p.title()).toBe('5명 가운데 3명의 입금을 찾았습니다');
    await p.press(p.keys().find(x => x.startsWith('out')));
    expect(p.title()).toBe('5명 가운데 2명의 입금을 찾았습니다');
    expect(p.text()).toContain('11월 30일까지');
  }, 30000);
  it('고른 칸은 자리가 밀린 새 파일에서도 같은 제목을 따라간다', async () => {
    const p = load();
    const book = (heads, ...lines) => make({ 회원: { rows: [heads, ...lines] } });
    await p.pick(['거래내역.xlsx', BANK], ['명단.xlsx', book(['이름', '회비', '새 회비'], ['김보기', 40000, 50000], ['이하늘', 40000, 50000], ['박구름', 40000, 30000])]);
    const due = p.keys().find(x => /^field\d+due$/.test(x)) ?? p.keys().find(x => x.startsWith('open'));
    if (!due.startsWith('field')) {
      await p.press(p.keys().filter(x => x.startsWith('open')).pop());
    }
    await p.type(p.keys().find(x => /^field\d+due$/.test(x)), '2');
    expect(p.title()).toBe('3명 모두의 입금을 찾았습니다');
    await p.pick(['명단.xlsx', book(['번호', '이름', '회비', '새 회비'], [1, '김보기', 40000, 50000], [2, '이하늘', 40000, 50000], [3, '박구름', 40000, 30000])]);
    expect(p.title()).toBe('3명 모두의 입금을 찾았습니다');
  }, 30000);
});

describe('카카오톡에서 복사한 글', () => {
  it('산 분과 수량을 세고, 한 상자 값을 곱해 맞춘다', async () => {
    const p = load();
    await p.pick(['거래내역.xlsx', make({ 거래내역: { rows: bankRows([['2026-12-02', '김보기', 24000], ['2026-12-03', '이하늘', 24000]], RANGE) } })]);
    await p.type('typedlist', '[정모아] [오후 8:12] 귤 1박스 12,000원\n[김보기] [오후 8:13] 2박스요\n[이하늘] [오후 8:14] 3박스 부탁드려요', 'input');
    await p.press('uselist');
    expect(p.title()).toBe('2명 모두 들어온 돈이 있고, 그 가운데 1명은 덜 들어왔습니다');
    expect(p.text()).toContain('12,000원 모자랍니다');
  }, 30000);
  it('이름을 찾지 못한 글은 까닭을 말하고 그대로 둔다', async () => {
    const p = load();
    await p.pick(['거래내역.xlsx', BANK]);
    await p.type('typedlist', '12월 10일까지 입금 부탁드립니다', 'input');
    await p.press('uselist');
    expect(p.by('typedlist').value).toBe('12월 10일까지 입금 부탁드립니다');
    expect(p.title()).toBe('이제 명단을 넣어 주세요');
  }, 30000);
});
