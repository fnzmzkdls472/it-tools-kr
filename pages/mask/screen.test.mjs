// @vitest-environment node
// 손님이 여는 쪽(/excel/mask) 그대로를 띄우고, 파일을 고르고, 눌러서 가린 파일을 받는다. 작업자(worker)가 없는 브라우저와 같다
import { File } from 'node:buffer';
import { JSDOM, VirtualConsole } from 'jsdom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { make, open } from '../check/make.mjs';
import { excelMask } from '../excel-mask.mjs';
import { read } from './try.mjs';

const settle = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
let html, page;

function load({ answers } = {}) {
  const console = new VirtualConsole();
  const [noise, asked, saved] = [[], [], []];
  ['warn', 'error', 'jsdomError'].forEach(kind => console.on(kind, message => noise.push(String(message))));
  const { window } = new JSDOM(html, {
    url: 'https://too-liz.com/excel/mask',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: console,
    beforeParse(w) {
      Object.assign(w, { Response, TextDecoder, TextEncoder, Blob, File });
      w.URL.createObjectURL = (file) => {
        file.name && saved.push(file); // 이름이 없는 것은 작업자에게 줄 스크립트나 그림이다
        return '#file';
      };
      w.URL.revokeObjectURL = () => {};
      w.fetch = async (path) => {
        asked.push(path);
        return answers ? new Response(answers) : Promise.reject(new TypeError('끊김'));
      };
    },
  });
  const { document } = window;
  const all = (selector, from = document) => [...from.querySelectorAll(selector)];
  const input = document.getElementById('file');
  const result = document.getElementById('result');
  const wait = async () => {
    for (let n = 0; document.getElementById('drop').classList.contains('busy') && n < 400; n++) {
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
    wait,
    said: () => document.getElementById('said').textContent,
    title: () => result.querySelector('h2').textContent,
    // 줄마다 [이름, 켜졌는지, 보기]
    rows: (from = result) => all('.x-rows>li', from).map(li => [li.querySelector('b').textContent, li.querySelector('input').checked, all('.x-seen>span', li).map(x => x.textContent.replace('→', ' → '))]),
    async pick(name, bytes) {
      Object.defineProperty(input, 'files', { configurable: true, value: [Object.assign(new Blob([bytes]), { name })] });
      input.dispatchEvent(new window.Event('change', { bubbles: true }));
      await wait();
    },
    async press(words, from = document) {
      const found = all('button, a, label', from).find(x => x.textContent.startsWith(words));
      expect(found, words).toBeTruthy();
      found.click();
      await settle(5);
      return found;
    },
    async done() {
      for (let n = 0; !page.title().includes('만들었습니다') && n < 400; n++) {
        await settle(5);
      }
      return page.title();
    },
  };
  return page;
}
async function choose(name, bytes, options) {
  const p = load(options);
  await p.pick(name, bytes);
  return p;
}

beforeAll(async () => {
  html = await excelMask();
});
afterEach(() => {
  expect(page.noise).toEqual([]);
  page.window.close();
});

const SAMPLE = open('mask-sample.xlsx');

describe('파일을 고르면', () => {
  it('찾은 것을 모두 켠 채로, 무엇이 무엇으로 바뀌는지 보여 준다', async () => {
    const p = await choose('고객 명단.xlsx', SAMPLE);
    expect(p.title()).toBe('이것을 바꿉니다');
    expect(p.said()).toBe('고객 명단.xlsx를 다 읽었습니다. 무엇을 가릴지는 아래에서 고르세요.');
    const rows = p.rows(p.result.querySelector('.x-rows'));
    expect(rows.map(([name, on]) => [name, on])).toEqual([['이름', true], ['전화번호', true], ['주소', true], ['생년월일', true], ['글 속에 섞인 번호와 메일', true]]);
    expect(rows[0][2]).toEqual(['홍길동 → 김가나', '김예시 → 이다라']);
    expect(rows[1][2][0]).toBe('010-1234-5678 → 010-0000-0001');
    expect(p.result.textContent).toContain('숨긴 시트 1장(지난해)도 함께 바꿉니다.');
    expect(p.result.textContent).not.toMatch(/undefined|NaN|\[object/);
    expect(p.asked).toEqual([]); // 아무 데도 묻지 않았다
  });

  it('별표를 고르면 보기도 별표로 바뀐다', async () => {
    const p = await choose('고객 명단.xlsx', SAMPLE);
    await p.press('별표로 가리기');
    expect(p.rows()[0][2]).toEqual(['홍길동 → 홍*동', '김예시 → 김*시']);
    await p.press('지어낸 것으로 바꾸기');
    expect(p.rows()[0][2][0]).toBe('홍길동 → 김가나');
  });

  it('만들면 이름에 가림이 붙은 파일을 받고, 보여 준 그대로 바뀌어 있다', async () => {
    const p = await choose('고객 명단.xlsx', SAMPLE);
    await p.press('가린 파일 만들기');
    expect(await p.done()).toBe('가린 파일을 만들었습니다');
    await p.press('내려받기');
    expect(p.saved.map(x => [x.name, x.type])).toEqual([['고객 명단 가림.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']]);
    const { value } = await read(new Uint8Array(await p.saved[0].arrayBuffer()));
    expect([value('B5'), value('C5')]).toEqual(['김가나', '010-0000-0001']);
    expect(p.result.textContent).toContain('내려받았습니다.');
    expect(p.result.querySelector('.fixit a').getAttribute('href')).toBe('/custom/excel#ask');
    await p.press('다시 고르기');
    expect(p.title()).toBe('이것을 바꿉니다');
  });

  it('주민등록번호처럼 보이는 것이 남았으면 어디에 남았는지 말한다. 다 가렸으면 말하지 않는다', async () => {
    const rows = ['김보기', '이하늘', '박구름', '최나무'].map((name, i) => [i + 1, `${name} 900101123456${i} 반장`, name]); // 끝자리가 맞지 않는 번호다
    const p = await choose('명단.xlsx', make({ 명단: { rows: [['연번', '인적사항', '성명'], ...rows] } }));
    await p.press('가린 파일 만들기');
    expect(await p.done()).toBe('가린 파일을 만들었습니다');
    expect(p.all('.x-warn', p.result).map(x => x.textContent)).toEqual(['주민등록번호처럼 보이는 숫자가 4칸에 남아 있습니다(명단 B2, 명단 B3, 명단 B4 등). 번호가 맞으면 ‘다시 고르기’에서 그 열을 켜거나, 엑셀에서 열어 직접 지워 주세요.']);
    await p.press('다시 고르기');
    p.result.querySelector('details input').click();
    await p.press('가린 파일 만들기');
    await p.done();
    expect(p.all('.x-warn', p.result)).toEqual([]);
  });

  it('시트 이름이 길어도 어느 칸에 남았는지는 줄이지 않는다', async () => {
    const p = await choose('명단.xlsx', make({ '2026년 상반기 현장 일용직 노무비 지급 명단': { rows: [['연번', '인적사항', '성명'], [1, '김보기 9001011234567 반장', '김보기']] } }));
    await p.press('가린 파일 만들기');
    await p.done();
    expect(p.result.querySelector('.x-warn').textContent).toMatch(/1칸에 남아 있습니다\(2026년 상반기 현장 .*… B2\)/);
  });

  it('더 가릴 말을 적어 넣고, 켜고 끈다', async () => {
    const p = await choose('장부.xlsx', make({ 장부: { rows: [['날짜', '내용'], ['12/1', '두리네 외상 3만 원'], ['12/2', '홍길동님 회비']] } }));
    expect(p.all('.x-chips button', p.result).map(x => [x.textContent, x.getAttribute('aria-pressed')])).toEqual([['홍길동', 'true']]);
    const input = p.result.querySelector('.x-add input');
    input.value = '두';
    await p.press('넣기', p.result);
    expect(p.result.querySelector('.x-say').textContent).toBe('두 글자가 넘는 말만 가릴 수 있습니다.');
    input.value = '두리네';
    input.dispatchEvent(new p.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(p.all('.x-chips button', p.result).map(x => x.textContent)).toEqual(['홍길동', '두리네']);
    await p.press('홍길동', p.result);
    await p.press('가린 파일 만들기');
    await p.done();
    await p.press('내려받기');
    const { value } = await read(new Uint8Array(await p.saved[0].arrayBuffer()));
    expect([value('B2').endsWith(' 외상 3만 원'), value('B2').startsWith('두리네'), value('B3')]).toEqual([true, false, '홍길동님 회비']);
  });

  it('모두 끄면 만들지 않고 까닭을 말한다', async () => {
    const p = await choose('명단.xlsx', make({ 명단: { rows: [['이름'], ['홍길동'], ['김예시'], ['이견본']] } }));
    p.result.querySelector('.x-rows input').click();
    const button = p.all('button', p.result).find(x => x.textContent === '가린 파일 만들기');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    button.click();
    await settle(10);
    expect([p.title(), p.result.querySelector('.x-end .x-say').textContent]).toEqual(['이것을 바꿉니다', '바꿀 것을 하나 넘게 켜거나, 가릴 말을 적어 주세요.']);
  });

  it('이미 가린 파일이면 그렇다고 말한다', async () => {
    const p = await choose('명단.xlsx', make({ 명단: { rows: [['이름', '전화'], ['김가나', '010-0000-0001'], ['이다라', '010-0000-0002']] } }));
    expect(p.title()).toBe('가릴 것을 골라 주세요');
    expect(p.result.textContent).toContain('이름, 전화번호는 이미 가려져 있어서 그대로 둡니다.');
  });

  it('파일에 적힌 태그는 글자로만 보인다', async () => {
    const bad = '<img src=x onerror="document.title=1">';
    const p = await choose(`${bad}.xlsx`, make({ [bad.slice(0, 20)]: { rows: [['이름', bad.slice(0, 24)], [bad, bad], ['홍길동', '가'], ['김예시', '나']] } }));
    expect(p.result.textContent).toContain('<img src=x');
    expect(p.result.querySelectorAll('img, script')).toHaveLength(0);
  });

  it('매크로나 다른 파일이 들어 있으면 못 본다고 말한다', async () => {
    const p = await choose('장부.xlsm', make({ 명단: { rows: [['이름'], ['홍길동'], ['김예시']] } }, { more: [['xl/vbaProject.bin', 'x'], ['xl/embeddings/oleObject1.bin', 'x']] }));
    expect(p.all('.x-warn', p.result).map(x => x.textContent.split(' ')[0])).toEqual(['매크로(VBA)가', '파일']);
  });
});

describe('읽지 못하는 파일', () => {
  it.each([
    ['명단.csv', '이름,전화\n홍길동,010', '글자만 든 파일(CSV)입니다'],
    ['명세서.pdf', '%PDF-1.7'.padEnd(500, ' '), 'PDF 파일입니다'],
    ['사진.xlsx', 'x'.repeat(500), '엑셀 파일이 아니거나 깨진 파일입니다'],
  ])('%s', async (name, bytes, words) => {
    const p = await choose(name, bytes);
    expect(p.said()).toContain(words);
    expect([p.document.getElementById('said').classList.contains('bad'), p.result.hidden]).toEqual([true, true]);
  });
});

describe('본보기', () => {
  it('파일이 없어도 눌러 볼 수 있다', async () => {
    const p = load({ answers: SAMPLE });
    await p.press('파일이 없으면 본보기로');
    await p.wait();
    expect(p.asked).toHaveLength(1);
    expect(p.asked[0]).toMatch(/^\/s\/files\/mask-sample\.xlsx\?v=/);
    expect(p.title()).toBe('이것을 바꿉니다');
  });

  it('인터넷이 끊겨 있으면 그렇다고 말한다', async () => {
    const p = load();
    await p.press('파일이 없으면 본보기로');
    await p.wait();
    expect(p.said()).toContain('인터넷이 되는지 보고');
  });
});

describe('쪽에 적은 말', () => {
  it('파일이 어디로도 안 간다는 말이 고르는 칸 안에 있고, 스크립트가 다른 곳에 묻지 않는다', () => {
    const p = load();
    expect(p.document.querySelector('#drop').textContent).toContain('파일은 어디로도 올라가지 않습니다.');
    const script = p.all('script:not([type])').map(x => x.textContent).join('\n');
    expect(script).toContain('new Worker(');
    expect(script).not.toMatch(/XMLHttpRequest|sendBeacon|WebSocket|importScripts/);
    expect(script.match(/\bfetch\(/g)).toHaveLength(1); // 본보기를 받는 것 하나뿐이다
  });

  it('검색에 보일 묻고 답하기가 쪽의 것과 같다', () => {
    const p = load();
    const ld = p.all('script[type="application/ld+json"]').map(x => JSON.parse(x.textContent)).flat();
    const asked = ld.find(x => x['@type'] === 'FAQPage').mainEntity;
    expect(asked.map(x => x.name)).toEqual(p.all('.faq summary').map(x => x.textContent.trim()));
    asked.forEach(x => expect(x.acceptedAnswer.text).not.toMatch(/&\w+;/));
  });
});
