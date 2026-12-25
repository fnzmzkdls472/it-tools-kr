// @vitest-environment node
// 손님이 여는 두 쪽(/excel/repair, /excel/csv)을 그대로 띄우고, 파일을 고르고, 눌러서 받는다. 작업자(worker)가 없는 브라우저와 같다
import { File } from 'node:buffer';
import { JSDOM, VirtualConsole } from 'jsdom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { HANDED } from '../ask/rules.js';
import { open } from '../check/make.mjs';
import { EXCEL_PRICE, LINKED_PRICE } from '../config.mjs';
import { CSV, GARBLED_NAME, REPAIR, SPOILT, excelCsv, excelRepair } from '../excel-rescue.mjs';
import { won } from '../lib.mjs';
import { read } from '../mask/try.mjs';
import { toKorean } from './letters.js';
import { whole } from './try.mjs';
import { spoiled } from './view.js';

const settle = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
const plain = text => text.replaceAll('\u00A0', ' ');
const pages = {};
let page;

function load(path, { answers } = {}) {
  const console = new VirtualConsole();
  const [noise, asked, saved] = [[], [], []];
  ['warn', 'error', 'jsdomError'].forEach(kind => console.on(kind, message => noise.push(String(message))));
  const { window } = new JSDOM(pages[path], {
    url: `https://too-liz.com${path}`,
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: console,
    beforeParse(w) {
      Object.assign(w, { Response, TextDecoder, TextEncoder, Blob, File });
      w.URL.createObjectURL = (file) => {
        file.name && saved.push(file); // 이름이 없는 것은 작업자에게 줄 스크립트다
        return '#file';
      };
      w.URL.revokeObjectURL = () => {};
      w.fetch = async (address) => {
        asked.push(address);
        return answers ? new Response(answers) : Promise.reject(new TypeError('끊김'));
      };
    },
  });
  const { document } = window;
  const all = (selector, from = document) => [...from.querySelectorAll(selector)];
  const [drop, input, result] = ['drop', 'file', 'result'].map(id => document.getElementById(id));
  const until = async (ok) => {
    for (let n = 0; !ok() && n < 600; n++) {
      await settle(5);
    }
  };
  page = {
    window,
    document,
    noise,
    asked,
    saved,
    all,
    result,
    drop,
    until,
    said: () => document.getElementById('said').textContent,
    title: () => plain(result.querySelector('h2').textContent),
    text: () => plain(result.textContent),
    items: selector => all(`${selector}>li`, result).map(x => plain(x.textContent)),
    choose(name, bytes) {
      Object.defineProperty(input, 'files', { configurable: true, value: [Object.assign(new Blob([bytes]), { name })] });
      input.dispatchEvent(new window.Event('change', { bubbles: true }));
    },
    async pick(name, bytes) {
      page.choose(name, bytes);
      await until(() => !drop.classList.contains('busy'));
    },
    async press(words, from = document) {
      const found = all('button, a, label', from).find(x => x.textContent.startsWith(words));
      expect(found, words).toBeTruthy();
      found.click();
      await settle(5);
      return found;
    },
    // 만드는 단추를 누르고 다 될 때까지 기다린 뒤, 받아서 다시 연다
    async take(words, title) {
      const count = saved.length;
      await page.press(words, result);
      await until(() => page.title() === title);
      expect(page.title()).toBe(title);
      await page.press('내려받기', result);
      await until(() => saved.length > count);
      return saved[saved.length - 1];
    },
    // 맡기는 단추를 누르면 신청 칸에 미리 적힐 글
    async ask(words) {
      const link = all('.fixit a', result).find(x => x.textContent === words);
      link.addEventListener('click', event => event.preventDefault());
      expect(link.getAttribute('href')).toBe('/custom/excel#ask');
      link.click();
      await settle(5);
      return window.sessionStorage.getItem(HANDED);
    },
  };
  return page;
}
const bytesOf = async file => new Uint8Array(await file.arrayBuffer());

beforeAll(async () => {
  [pages[REPAIR], pages[CSV]] = await Promise.all([excelRepair(), excelCsv()]);
});
afterEach(() => {
  expect(page.noise).toEqual([]);
  expect(page.result.textContent).not.toMatch(/undefined|NaN|\[object/);
  page.window.close();
});

describe('안 열리는 엑셀(/excel/repair)', () => {
  it('본보기: 왜 안 열렸는지, 무엇을 살렸고 무엇을 잃었는지 보여 주고, 고친 파일을 준다', async () => {
    const p = load(REPAIR, { answers: open('torn.xlsx') });
    await p.press('파일이 없으면 본보기로 해 보기');
    await p.until(() => !p.drop.classList.contains('busy'));
    expect(p.asked).toEqual([expect.stringMatching(/^\/s\/files\/torn\.xlsx\?v=\w+$/)]);
    expect(p.title()).toBe('시트 4장, 칸 646개를 살렸습니다');
    expect(p.said()).toBe('매출 장부.xlsx를 다 보았습니다. 아래에 적었습니다.');
    expect(p.items('.v-list:not(.v-lost)')[0]).toBe('파일의 끝부분이 없습니다. 내려받거나 복사하다 끊긴 파일이 이렇습니다.');
    expect(p.items('.v-lost')[0]).toBe('‘거래처별 합계’ 시트는 6번째 줄까지만 남았습니다. 그 뒤는 파일에 없습니다.');
    expect(p.items('.v-sheets').map(x => x.split('칸')[0])).toEqual(['매출', '거래처', '품목', '거래처별 합계']);
    expect(p.all('.v-grid thead th', p.result).slice(0, 4).map(x => x.textContent)).toEqual(['', 'A', 'B', 'C']);
    await p.press('거래처별 합계', p.result.querySelector('.v-tabs'));
    expect(p.all('.v-tabs [aria-pressed=true]', p.result).map(x => x.textContent)).toEqual(['거래처별 합계']);
    expect(p.all('.v-grid tbody tr', p.result)).toHaveLength(6);

    const file = await p.take('고친 파일 받기', '고친 파일을 만들었습니다');
    expect([file.name, file.type]).toEqual(['매출 장부 (고침).xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
    const { formula, value } = await read(await bytesOf(file));
    expect([value('B2'), formula('F2')]).toEqual(['가나상회', '=D2*E2']);
    expect(p.text()).toContain('내려받았습니다. 다운로드 폴더에 있습니다.');
    expect(p.text()).toContain('받은 파일을 열어 합계 몇 개를 예전 자료와 견주어 보세요.');
    await p.press('앞 화면으로', p.result);
    expect(p.title()).toBe('시트 4장, 칸 646개를 살렸습니다');
    expect(await p.ask('다시 만들어 달라고 하기')).toBe(null); // 본보기에서 본 것은 신청 칸에 옮기지 않는다

    const bare = await p.take('값만 담은 파일 받기', '값만 담은 파일을 만들었습니다');
    expect(bare.name).toBe('매출 장부 (값만).xlsx');
    expect(p.text()).toContain('계산식 자리에는 마지막에 계산된 값이 들어 있습니다.');
    const now = await read(await bytesOf(bare));
    expect([now.value('F2') > 0, now.formula('F2')]).toEqual([true, undefined]);
  });
  it('손님의 파일이면 살린 수와 잃은 것을 신청 칸에 옮긴다. 시트 이름은 적지 않는다', async () => {
    const p = load(REPAIR);
    await p.pick('매출.xlsx', open('torn.xlsx'));
    expect(await p.ask('다시 만들어 달라고 하기')).toBe('안 열리던 엑셀에서 시트 4장, 칸 646개를 살렸습니다.\n되살리지 못한 것:\n- 시트 1장의 뒷부분\n\n쓰던 모양대로 다시 만들어 주세요.\n');
  });

  it('본보기를 못 받으면 그렇다고 말하고, 파일은 고를 수 있다', async () => {
    const p = load(REPAIR);
    await p.press('파일이 없으면 본보기로 해 보기');
    await p.until(() => p.said().includes('못했습니다'));
    expect(p.said()).toBe('본보기를 받지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요.');
    await p.pick('장부.xlsx', whole({ 장부: { rows: [['가', 1]] } }));
    expect(p.title()).toBe('깨진 곳을 찾지 못했습니다');
  });

  it('깨진 데가 없으면 없다고 하고, 다른 까닭을 알려 준다', async () => {
    const p = load(REPAIR);
    await p.pick('장부.xlsx', whole({ 장부: { rows: [['가', 1], ['나', 2]] } }));
    expect(p.text()).toContain('시트 1장, 칸 4개를 끝까지 읽었습니다. 그런데도 엑셀에서 안 열린다면 파일이 아닌 다른 까닭입니다.');
    expect(p.text()).toContain('차단 해제');
    expect(p.result.querySelector('.fixit a').getAttribute('href')).toBe('/guide/excel-file-does-not-open');
    expect(p.asked).toEqual([]); // 아무 데도 보내지 않는다
    const file = await p.take('다시 묶은 파일 받기', '고친 파일을 만들었습니다');
    expect(file.name).toBe('장부 (고침).xlsx');
  });

  it('이름만 틀렸으면 속은 그대로 두고 이름만 고쳐 준다', async () => {
    const p = load(REPAIR);
    const bytes = whole({ 장부: { rows: [['가', 1]] } });
    await p.pick('장부.xls', bytes);
    expect(p.title()).toBe('이름만 고치면 됩니다');
    expect(p.text()).toContain('속은 .xlsx 인데 이름이 .xls 로 되어 있습니다.');
    const file = await p.take('이름 고쳐서 받기', '이름을 고쳤습니다');
    expect(file.name).toBe('장부.xlsx');
    expect(await bytesOf(file)).toEqual(Uint8Array.from(bytes));
  });

  it('되살릴 것이 없으면 예전 것을 찾을 데를 알려 준다', async () => {
    const p = load(REPAIR);
    await p.pick('장부.xlsx', new Uint8Array(20000));
    expect(p.title()).toBe('크기만 있고 속은 비어 있습니다');
    expect(p.result.querySelector('.fixit a').getAttribute('href')).toBe('/guide/recover-unsaved-excel-file');
    await p.pick('견적서.xlsx', new TextEncoder().encode('%PDF-1.7\n'));
    expect(p.title()).toBe('엑셀 파일이 아니라 PDF 문서입니다');
    expect(p.result.querySelector('.fixit')).toBeNull();
    expect((await p.take('이름 고쳐서 받기', '이름을 고쳤습니다')).name).toBe('견적서.pdf');
  });

  it('읽다가 그만둘 수 있고, 그 뒤에 다른 파일을 고를 수 있다', async () => {
    const p = load(REPAIR);
    p.choose('큰 장부.xlsx', open('quote-sample.xlsx'));
    expect(p.said()).toBe('읽고 있습니다. 그만두기');
    await p.press('그만두기');
    expect([p.said(), p.drop.classList.contains('busy')]).toEqual(['', false]);
    await settle(30);
    await p.pick('장부.xlsx', whole({ 장부: { rows: [['가', 1]] } }));
    expect(p.title()).toBe('깨진 곳을 찾지 못했습니다');
    await settle(300); // 그만둔 파일이 늦게 나타나 화면을 덮지 않는다
    expect(p.result.querySelector('.v-name').textContent).toBe('장부.xlsx');
  });

  it('파일에 적힌 태그는 글자로만 보인다', async () => {
    const bad = '<img src=x onerror="document.title=1">';
    const p = load(REPAIR);
    await p.pick(`${bad}.xlsx`, whole({ [bad.slice(0, 20)]: { rows: [[bad, 1]] } }));
    expect(p.text()).toContain('<img src=x');
    expect(p.result.querySelectorAll('img, script')).toHaveLength(0);
  });
});

describe('한글이 깨진 CSV(/excel/csv)', () => {
  it('본보기: 바로잡은 줄과 엑셀이 바꾸는 칸을 보여 주고, 엑셀 파일을 준다', async () => {
    const p = load(CSV, { answers: open('orders.csv') });
    await p.press('파일이 없으면 본보기로 해 보기');
    await p.until(() => !p.drop.classList.contains('busy'));
    expect(p.title()).toBe('40줄, 11칸짜리 표로 읽었습니다');
    expect(p.text()).toContain('한글을 UTF-8로 적었는데 그렇다는 표시가 없는 파일입니다. 그래서 엑셀에서 바로 열면 한글이 깨집니다.');
    expect(p.items('.v-list')).toEqual([expect.stringMatching(/^쉼표 때문에 칸이 밀린 줄 3개를 바로잡았습니다\(2, 11, 38번째 줄\)\./)]);
    const spoilt = p.all('.v-swap tbody tr', p.result).map(x => [...x.children].map(y => y.textContent));
    expect(spoilt.length).toBeGreaterThan(3);
    spoilt.forEach(([, from, to]) => expect(spoiled(from)).toBe(to));
    const file = await p.take('엑셀 파일로 만들기', '엑셀 파일을 만들었습니다');
    expect(file.name).toBe('주문내역.xlsx');
    const { book } = await read(await bytesOf(file));
    expect(book.sheets[0].lastRow).toBe(41);
    const at = book.sheets[0].value.indexOf('휴대폰');
    expect(at).toBeGreaterThan(0);
    const phones = book.sheets[0].value.filter((_, i) => book.sheets[0].col[i] === at + 1).slice(1);
    phones.forEach(x => expect(x).toMatch(/^010\d{8}$|^010-\d{4}-\d{4}$/));
    expect(await p.ask('엑셀 만들어 달라고 하기')).toBe(null); // 본보기에서 본 것은 신청 칸에 옮기지 않는다
  });
  it('손님의 파일이면 몇 칸인지만 신청 칸에 옮긴다', async () => {
    const p = load(CSV);
    await p.pick('근무.csv', new TextEncoder().encode('날짜,김보기,이하늘\n2026-12-01,9,8\n2026-12-02,9,8\n'));
    await p.take('엑셀 파일로 만들기', '엑셀 파일을 만들었습니다');
    expect(await p.ask('엑셀 만들어 달라고 하기')).toBe('이런 표를 자주 받습니다. 칸이 3개입니다.\n\n이 표를 붙여 넣으면 이렇게 바뀌게 해 주세요.\n- ');
  });

  it('열마다 종류를 바꾸면 표가 바뀌고, 그대로 파일에 들어간다', async () => {
    const p = load(CSV);
    await p.pick('수.csv', new TextEncoder().encode('코드,금액\n0012,1500\n0034,2500\n'));
    const row = n => p.all('.v-grid tbody tr', p.result)[n].textContent;
    const pick = (n, value) => {
      const box = p.all('.v-grid select', p.result)[n];
      box.value = value;
      box.dispatchEvent(new p.window.Event('change', { bubbles: true }));
    };
    expect(p.all('.v-grid select', p.result).map(x => [x.getAttribute('aria-label'), x.value])).toEqual([['코드 칸을 무엇으로 넣을지', 'text'], ['금액 칸을 무엇으로 넣을지', 'number']]);
    expect(row(1)).toBe('200121500');
    pick(0, 'number');
    expect(row(1)).toBe('2121500');
    const { value } = await read(await bytesOf(await p.take('엑셀 파일로 만들기', '엑셀 파일을 만들었습니다')));
    expect([value('A2'), value('B2')]).toEqual([12, 1500]);
    await p.press('앞 화면으로', p.result);
    p.result.querySelector('.v-all input').click();
    expect(p.all('.v-grid select', p.result).every(x => x.disabled)).toBe(true);
    const raw = await read(await bytesOf(await p.take('엑셀 파일로 만들기', '엑셀 파일을 만들었습니다')));
    expect([raw.value('A2'), raw.value('B2')]).toEqual(['0012', '1500']);
  });

  it('한글 방식을 손으로 고르면 다시 읽는다', async () => {
    const p = load(CSV);
    await p.pick('이름.csv', toKorean('이름,수\n홍길동,1\n김예시,2\n').bytes);
    expect(p.text()).toContain('한글을 옛 방식(CP949)으로 적은 파일입니다.');
    const box = p.result.querySelector('.v-letters');
    box.value = 'shift_jis';
    box.dispatchEvent(new p.window.Event('change', { bubbles: true }));
    await p.until(() => p.result.querySelector('.v-letters').value === 'shift_jis' && !p.text().includes('홍길동'));
    expect(p.text()).not.toContain('홍길동');
    const again = p.result.querySelector('.v-letters');
    expect(again.closest('details').open).toBe(true);
    again.value = '';
    again.dispatchEvent(new p.window.Event('change', { bubbles: true }));
    await p.until(() => p.text().includes('홍길동'));
    expect(p.text()).toContain('홍길동');
  });

  it('CSV로도 받는다. 옛 방식에 없는 글자는 몇 자인지 말한다', async () => {
    const p = load(CSV);
    await p.pick('이름.csv', new TextEncoder().encode('이름,수\n홍길동🙂,1\n김예시,2\n'));
    const file = await p.take('CSV로 만들기', 'CSV 파일을 만들었습니다');
    expect([file.name, file.type]).toEqual(['이름 (한글 고침).csv', 'text/csv']);
    expect(Array.from((await bytesOf(file)).subarray(0, 3))).toEqual([0xEF, 0xBB, 0xBF]);
    await p.press('앞 화면으로', p.result);
    const old = await p.take('옛 방식(CP949) CSV로 만들기', '옛 방식 CSV 파일을 만들었습니다');
    expect(old.name).toBe('이름 (옛 방식).csv');
    expect(p.text()).toContain('옛 방식에 없는 글자 1자는 ? 로 적었습니다.');
  });

  it('이름만 .xls 인 웹 화면의 표도 연다. CSV로는 시트가 하나일 때만 만든다', async () => {
    const p = load(CSV);
    await p.pick('주문목록.xls', new TextEncoder().encode('<html><body><table><tr><th>이름</th><th>수</th></tr><tr><td>홍길동</td><td>3</td></tr></table></body></html>'));
    expect(p.title()).toBe('1줄, 2칸짜리 표로 읽었습니다');
    expect((await p.take('엑셀 파일로 만들기', '엑셀 파일을 만들었습니다')).name).toBe('주문목록.xlsx');
    const sheet = name => `<Worksheet ss:Name="${name}"><Table><Row><Cell><Data ss:Type="String">${name}</Data></Cell></Row><Row><Cell><Data ss:Type="Number">1</Data></Cell></Row></Table></Worksheet>`;
    await p.pick('장부.xls', new TextEncoder().encode(`<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${sheet('1월')}${sheet('2월')}</Workbook>`));
    expect(p.all('.v-tabs button', p.result).map(x => x.textContent)).toEqual(['1월', '2월']);
    expect(p.all('button', p.result).some(x => x.textContent.includes('CSV로'))).toBe(false);
  });
});

describe('쪽에 적은 것', () => {
  const said = path => plain(pages[path].replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' '));

  it('엑셀이 바꾸는 표는 도구가 아는 것과 같다', () => {
    page = { noise: [], result: { textContent: '' }, window: { close() {} } };
    SPOILT.forEach(([name, from, to]) => expect(spoiled(from), name).toBe(to));
    expect(GARBLED_NAME).toBe('?띻만??');
    expect(said(CSV)).toContain('?띻만??');
  });

  it('돈 받는 일의 값은 한곳에서 온다', () => {
    page = { noise: [], result: { textContent: '' }, window: { close() {} } };
    expect(said(REPAIR)).toContain(`${won(EXCEL_PRICE)}원부터`);
    expect(said(CSV)).toContain(`${won(LINKED_PRICE)}원부터`);
  });
});
