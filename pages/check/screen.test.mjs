// @vitest-environment node
// 손님이 여는 쪽 그대로를 띄우고, 파일을 고르고 누른다. 작업자(worker)가 없는 브라우저와 같다(작업자는 run.test.mjs 에서 본다)
import { JSDOM, VirtualConsole } from 'jsdom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { excelCheck } from '../excel-check.mjs';
import { make, open, times } from './make.mjs';

const settle = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
let html, page;

function load({ answers } = {}) {
  const console = new VirtualConsole();
  const [noise, clipboard, asked] = [[], [], []];
  ['warn', 'error', 'jsdomError'].forEach(kind => console.on(kind, message => noise.push(String(message))));
  const { window } = new JSDOM(html, {
    url: 'https://too-liz.com/excel/check',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: console,
    beforeParse(w) {
      Object.assign(w, { Response, TextDecoder, TextEncoder, Blob });
      w.navigator.clipboard = { writeText: async text => clipboard.push(text) };
      w.fetch = async (path) => {
        asked.push(path);
        return answers ? new Response(answers) : Promise.reject(new TypeError('끊김'));
      };
    },
  });
  const { document } = window;
  const all = (selector, from = document) => [...from.querySelectorAll(selector)];
  const input = document.getElementById('file');
  const busy = () => document.getElementById('drop').classList.contains('busy');
  const wait = async () => {
    for (let n = 0; busy() && n < 400; n++) {
      await settle(5);
    }
    expect(busy()).toBe(false);
  };
  page = {
    window,
    document,
    noise,
    clipboard,
    asked,
    all,
    input,
    wait,
    said: () => document.getElementById('said').textContent,
    result: document.getElementById('result'),
    cards: () => all('.hit', document.getElementById('result')),
    // 파일을 고른다
    pick(name, bytes) {
      Object.defineProperty(input, 'files', { configurable: true, value: [Object.assign(new Blob([bytes]), { name })] });
      input.dispatchEvent(new window.Event('change', { bubbles: true }));
    },
    async press(words, from = document) {
      const found = all('button, a', from).find(x => x.textContent.startsWith(words));
      expect(found, words).toBeTruthy();
      found.click();
      await settle(5);
      return found;
    },
  };
  return page;
}
async function choose(name, bytes, options) {
  const p = load(options);
  p.pick(name, bytes);
  await p.wait();
  return p;
}

beforeAll(async () => {
  html = await excelCheck();
});
afterEach(() => {
  expect(page.noise).toEqual([]);
  page.window.close();
});

describe('파일을 고르면', () => {
  it('꼭 볼 것부터 보이고, 카드마다 까닭, 칸, 바꿀 식, 고치는 법, 더 읽을 글이 차례로 있다', async () => {
    const p = await choose('매출 장부.xlsx', open('check-sample.xlsx'));
    expect(p.result.hidden).toBe(false);
    expect(p.result.querySelector('h2').textContent).toBe('꼭 볼 곳이 5가지 있습니다');
    expect(p.result.querySelector('.name').textContent).toBe('매출 장부.xlsx');
    expect(p.all('.group h3', p.result).slice(0, 2).map(x => x.textContent)).toEqual(['꼭 보세요5가지', '확인해 보세요1가지']);
    const [card] = p.cards();
    expect([...card.children].map(x => x.tagName + (x.className && `.${x.className}`))).toEqual(['H4', 'P', 'P', 'DIV.spots', 'DIV.cures', 'P.read']);
    expect([...card.querySelector('.cures').children].map(x => x.tagName + (x.className && `.${x.className}`))).toEqual(['H5', 'DIV.swap', 'UL']);
    expect(card.querySelector('.new mark').textContent).toBe('TRIM(');
    const link = card.querySelector('.read a');
    expect([link.getAttribute('href'), link.target]).toEqual(['/guide/vlookup-na-error#space', '_blank']);
    expect(p.asked).toEqual([]); // 아무 데도 묻지 않았다
    expect(p.result.textContent).not.toMatch(/undefined|NaN|\[object/);
  });

  it('주소와 식을 눌러 복사한다', async () => {
    const p = await choose('매출 장부.xlsx', open('check-sample.xlsx'));
    const card = p.cards().find(x => x.querySelector('h4').textContent.startsWith('합계 범위'));
    await p.press('\'12월 매출\'!F46', card);
    await p.press('바꿀 식 복사', card);
    expect(p.clipboard).toEqual(['\'12월 매출\'!F46', '=SUM(F4:F45)']);
    expect(p.document.querySelector('.flash').textContent).toContain('F46 칸을 고르고');
    await p.press('찾은 것 글로 복사');
    const letter = p.clipboard[2];
    expect(letter.split('\n')[0]).toBe('매출 장부.xlsx 엑셀 파일 검사');
    p.cards().forEach(x => expect(letter).toContain(`- ${x.querySelector('h4').textContent}`));
    expect(letter).toContain('F46 칸에 넣을 식: =SUM(F4:F45)');
    expect(letter.trim().endsWith('too-liz.com/excel/check')).toBe(true);
  });

  it('다섯 곳까지만 먼저 보이고 나머지는 눌러서 편다', async () => {
    const p = await choose('표.xlsx', make({ 표: { rows: [['금액'], ...times(9, r => [`${r}000원`]), [{ f: 'SUM(A2:A10)', v: 0 }]] } }));
    const rows = p.all('.spots li', p.cards()[0]);
    expect(rows.map(x => x.hidden)).toEqual([...times(5, () => false), ...times(4, () => true)]);
    await p.press('나머지 4곳 보기');
    expect(rows.some(x => x.hidden)).toBe(false);
    expect(p.document.activeElement).toBe(rows[5].querySelector('button'));
  });

  it('파일에 적힌 태그는 글자로만 보인다', async () => {
    const bad = '<img src=x onerror="document.title=1">';
    const p = await choose(`${bad}.xlsx`, make({ [bad.slice(0, 20)]: { rows: [['이름'], [bad, 2, { f: 'A2*B2', e: '#VALUE!' }]] } }));
    expect(p.cards()).toHaveLength(1);
    expect(p.cards()[0].textContent).toContain('<img src=x');
    expect(p.result.querySelectorAll('img, script')).toHaveLength(0);
  });

  it('틀린 곳이 없으면 없다고 하고, 여기서 알 수 없는 것도 말한다', async () => {
    const p = await choose('표.xlsx', make({ 표: { rows: [[1, 2, { f: 'A1+B1', v: 3 }]] } }));
    expect(p.result.querySelector('h2').textContent).toBe('틀린 곳을 찾지 못했습니다');
    expect(p.result.textContent).toContain('여기서 알 수 없습니다');
    expect(p.all('button', p.result).map(x => x.textContent)).toEqual(['다른 파일 보기']);
  });

  it('같은 파일을 고쳐서 다시 골라도 되게 고른 것을 비운다', async () => {
    const p = load();
    let emptied = 0;
    Object.defineProperty(p.input, 'value', {
      configurable: true,
      get: () => '',
      set: (x) => {
        emptied += x === '' ? 1 : 0;
      },
    });
    p.pick('표.xlsx', make({ 표: { rows: [[1]] } }));
    await p.wait();
    expect(emptied).toBe(1);
  });

  it('그만두기를 누르면 결과가 나오지 않는다', async () => {
    const p = load();
    p.pick('표.xlsx', open('check-sample.xlsx'));
    await p.press('그만두기');
    await settle(80);
    expect([p.result.hidden, p.said()]).toEqual([true, '']);
    p.pick('표.xlsx', open('check-sample.xlsx')); // 그만둔 뒤에 다시 고르면 된다
    await p.wait();
    expect(p.result.hidden).toBe(false);
  });
});

describe('읽지 못하는 파일', () => {
  it.each([
    ['명세서.pdf', '%PDF-1.7'.padEnd(500, ' '), 'PDF 파일입니다'],
    ['은행 내역.xls', '<html><body><table></table></body></html>'.padEnd(500, ' '), '속은 웹 화면인 파일입니다'],
    ['자료.csv', '가,나\n1,2', '글자만 든 파일(CSV)입니다'],
    ['빈 파일.xlsx', '', '비어 있는 파일입니다'],
    ['사진.xlsx', 'x'.repeat(500), '엑셀 파일이 아니거나 깨진 파일입니다'],
  ])('%s', async (name, bytes, words) => {
    const p = await choose(name, bytes);
    expect(p.said()).toContain(words);
    expect(p.document.getElementById('said').classList.contains('bad')).toBe(true);
    expect(p.result.hidden).toBe(true);
  });
});

describe('본보기', () => {
  it('파일이 없어도 눌러 볼 수 있다', async () => {
    const p = load({ answers: open('check-sample.xlsx') });
    await p.press('파일이 없으면 본보기로');
    await p.wait();
    expect(p.asked).toHaveLength(1);
    expect(p.asked[0]).toMatch(/^\/s\/files\/check-sample\.xlsx\?v=/);
    expect(p.cards()).toHaveLength(6);
  });

  it('인터넷이 끊겨 있으면 그렇다고 말한다', async () => {
    const p = load();
    await p.press('파일이 없으면 본보기로');
    await p.wait();
    expect(p.said()).toContain('인터넷이 되는지 보고');
  });
});

describe('고쳐 달라고 하기', () => {
  it('찾은 것의 이름만 신청 칸으로 넘긴다. 파일에 적힌 내용은 넘기지 않는다', async () => {
    const p = await choose('매출 장부.xlsx', open('check-sample.xlsx'));
    p.document.addEventListener('click', event => event.preventDefault());
    const link = await p.press('이 파일 고쳐 달라고 하기');
    expect(link.getAttribute('href')).toBe('/custom/excel#ask');
    const text = p.window.sessionStorage.getItem('too-liz.say');
    expect(text.split('\n').slice(0, 3)).toEqual(['엑셀 파일 검사에서 이런 것이 나왔습니다.', '- #N/A 띄어쓰기가 달라서 못 찾습니다', '- 합계 범위에 들지 않은 줄이 있습니다']);
    expect(text).toContain('이 파일을 고쳐 주세요.');
    expect(text).not.toMatch(/한빛|매출 장부|F46/);
  });
  it('본보기에서 찾은 것은 넘기지 않는다', async () => {
    const p = load({ answers: open('check-sample.xlsx') });
    await p.press('파일이 없으면 본보기로');
    await p.wait();
    p.document.addEventListener('click', event => event.preventDefault());
    await p.press('이 파일 고쳐 달라고 하기');
    expect(p.window.sessionStorage.getItem('too-liz.say')).toBeNull();
  });
});
