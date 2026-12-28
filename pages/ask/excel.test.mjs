// @vitest-environment node
// 엑셀을 골라 보내는 길을 쪽 그대로 띄워서 본다: 손님이 신청 칸에서 가려 보내는 것과, 운영자가 받은 것을 가려 넘기는 것.
// 서버는 흉내만 낸다. 보낸 것(sent)에 손님 이름이 남지 않는지가 요점이다
import { File } from 'node:buffer';
import { JSDOM, VirtualConsole } from 'jsdom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { make } from '../check/make.mjs';
import { customExcel } from '../custom-excel.mjs';
import { inside } from '../mask/try.mjs';
import { askPage, deskPage } from './ask.mjs';

const settle = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const LIST = make({ 명단: { rows: [['이름', '전화번호'], ['홍길동', '010-1234-5678'], ['김예시', '010-2345-6789'], ['이견본', '010-3456-7890']] } });
const PLAIN = make({ 표: { rows: [['품목', '수량'], ['연필', 3], ['지우개', 5]] } });
let page;

// answer(method, path, body) → Response 나 값. 보낸 것은 sent 에 [방법, 주소, 머리글, 내용] 으로 쌓인다
function open(html, url, answer) {
  const console = new VirtualConsole();
  const [noise, sent, saved] = [[], [], []];
  ['warn', 'error', 'jsdomError'].forEach(kind => console.on(kind, message => noise.push(String(message))));
  const { window } = new JSDOM(html, {
    url: `https://too-liz.com${url}`,
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: console,
    beforeParse(w) {
      Object.assign(w, { Response, TextDecoder, TextEncoder, Blob, File, matchMedia: () => ({ matches: false }), scrollTo: () => {} });
      w.Element.prototype.scrollIntoView = () => {};
      w.URL.createObjectURL = (file) => {
        file.name && saved.push(file);
        return '#file';
      };
      w.URL.revokeObjectURL = () => {};
      w.fetch = async (path, { method, body, headers }) => {
        sent.push([method, path.replace('/api/ask', ''), headers, typeof body === 'string' ? JSON.parse(body) : body]);
        const made = await answer(...sent.at(-1).slice(0, 2), sent.at(-1)[3]);
        return made instanceof Response ? made : new Response(JSON.stringify(made));
      };
    },
  });
  const { document } = window;
  const all = (selector, from = document) => [...from.querySelectorAll(selector)];
  page = {
    window,
    document,
    noise,
    sent,
    saved,
    all,
    text: selector => document.querySelector(selector)?.textContent,
    async until(ok, words) {
      for (let n = 0; !ok() && n < 400; n++) {
        await settle(5);
      }
      expect(ok(), words).toBeTruthy();
    },
    async press(words, from = document) {
      const found = all('button, a, label', from).find(x => x.textContent.trim() === words);
      expect(found, words).toBeTruthy();
      found.click();
      await settle(5);
      return found;
    },
    async pick(name, bytes, type = TYPE) {
      const input = document.querySelector('.pick-files input[type=file]');
      Object.defineProperty(input, 'files', { configurable: true, value: [new File([bytes], name, { type })] });
      input.dispatchEvent(new window.Event('change', { bubbles: true }));
      await settle(5);
    },
  };
  return page;
}
afterEach(() => {
  expect(page.noise).toEqual([]);
  page.window.close();
});
const bytesOf = async blob => new Uint8Array(await blob.arrayBuffer());

describe('신청 칸', () => {
  let html;
  beforeAll(async () => {
    html = await customExcel();
  }, 60000);
  const load = () => open(html, '/custom/excel', (method, path) => method === 'POST' ? { number: '1224-ABCD', at: Date.now() } : { path });
  function fill(p) {
    p.document.querySelector('[data-way=phone]').value = '010-0000-0000';
    p.document.querySelector('[name=agree]').click();
  }
  const told = p => p.text('.picked .x-told');

  it('손님 명단이 든 엑셀은 고르자마자 알리고, 그냥 보내려 하면 한 번 멈춘다', async () => {
    const p = load();
    await p.pick('손님 명단.xlsx', LIST);
    await p.until(() => told(p), '알림');
    expect(told(p)).toBe('이름, 전화번호가 든 파일입니다. 가리기를 눌러 주세요.');
    fill(p);
    await p.press('보내기');
    expect(p.text('[data-box=files] .why')).toBe('가리지 않은 엑셀이 있습니다. 가리기를 눌러 주세요. 손님 것이 아니면 보내기를 한 번 더 누르세요.');
    expect(p.sent).toEqual([]);
  });

  it('가리면 지어낸 것으로 바뀐 파일만 간다', async () => {
    const p = load();
    await p.pick('홍길동 외 손님 명단.xlsx', LIST);
    await p.until(() => told(p), '알림');
    await p.press('가리기');
    await p.until(() => p.document.querySelector('.mask .x-rows'), '고르는 창');
    expect(p.document.documentElement.classList.contains('masking')).toBe(true);
    await p.press('이대로 바꾸기');
    await p.until(() => !p.document.querySelector('.mask'), '닫힘');
    expect(p.text('.picked .name')).toMatch(/^김가나 외 손님 명단 가림\.xlsx가렸습니다$/);
    fill(p);
    await p.press('보내기');
    await p.until(() => p.document.querySelector('.askform.done'), '다 보냄');
    expect(p.sent.map(([method]) => method)).toEqual(['PUT', 'POST']);
    const [[, , headers, blob], [, , , body]] = p.sent;
    expect(decodeURIComponent(headers['x-name'])).toBe('김가나 외 손님 명단 가림.xlsx');
    expect(inside(await bytesOf(blob))).not.toMatch(/홍길동|김예시|이견본|010-[1-9]/);
    expect(JSON.stringify(body)).not.toMatch(/홍길동/);
    expect(body.files).toEqual([{ tag: expect.any(String), name: '김가나 외 손님 명단 가림.xlsx', type: TYPE, size: blob.size }]);
  });

  it('주민등록번호처럼 보이는 것이 남으면 한 번 멈추고, 한 번 더 누르면 그대로 바꾼다', async () => {
    const p = load();
    await p.pick('명단.xlsx', make({ 명단: { rows: [['연번', '인적사항', '성명'], ...['김보기', '이하늘', '박구름'].map((name, i) => [i + 1, `${name} 900101123456${i} 반장`, name])] } })); // 끝자리가 맞지 않는 번호다
    await p.until(() => told(p), '알림');
    await p.press('가리기');
    await p.until(() => p.document.querySelector('.mask .x-rows'), '고르는 창');
    await p.press('이대로 바꾸기');
    await p.until(() => p.text('.mask .x-acts .x-say').startsWith('주민'), '남았다는 말');
    expect(p.text('.mask .x-acts .x-say')).toBe('주민등록번호처럼 보이는 숫자가 3칸에 남아 있습니다(명단 B2, 명단 B3, 명단 B4). 번호가 맞으면 위에서 그 열을 켜 주세요. 번호가 아니면 한 번 더 누르세요.');
    await p.press('이대로 바꾸기');
    await p.until(() => !p.document.querySelector('.mask'), '닫힘');
    expect(p.text('.picked .name')).toBe('명단 가림.xlsx가렸습니다');
  });

  it('손님 것이 아니면 한 번 더 눌러 그대로 보낸다', async () => {
    const p = load();
    await p.pick('직원.xlsx', LIST);
    await p.until(() => told(p), '알림');
    fill(p);
    await p.press('보내기');
    await p.press('보내기');
    await p.until(() => p.document.querySelector('.askform.done'), '다 보냄');
    expect(inside(await bytesOf(p.sent[0][3]))).toContain('홍길동');
  });

  it('아직 다 살피지 못했으면 기다려 달라고 하고, 다시 누르면 보낸다', async () => {
    const p = load();
    fill(p);
    await p.pick('표.xlsx', PLAIN);
    await p.press('보내기');
    await p.until(() => p.sent.length === 2 || p.text('[data-box=files] .why'), '멈추거나 보냄');
    if (!p.sent.length) { // 느린 컴퓨터에서는 멈춘 것을 보게 된다
      expect(p.text('[data-box=files] .why')).toMatch(/^엑셀에 이름이나 번호가 있는지 아직/);
      await p.press('보내기');
    }
    await p.until(() => p.document.querySelector('.askform.done'), '다 보냄');
  });

  it('이름이 없는 엑셀은 아무 말 없이 보내고, 옛 엑셀은 어떻게 할지 알린다', async () => {
    const p = load();
    await p.pick('표.xlsx', PLAIN);
    await settle(150);
    expect(p.document.querySelector('.picked .x-told')).toBeNull();
    await p.pick('옛것.xls', 'x'.repeat(100), 'application/vnd.ms-excel');
    expect(told(p)).toContain('.xlsx로 저장해 다시 골라 주세요');
    expect(p.all('.picked li').map(li => p.all('button', li).map(x => x.textContent))).toEqual([['가리기', '빼기'], ['빼기']]);
  });
});

describe('신청 열기', () => {
  const door = 'd'.repeat(43);
  const [tag, other] = ['gaaaaaaaaaaa', 'gbbbbbbbbbbb'];
  let html, ask;
  beforeAll(async () => {
    html = await deskPage();
  }, 60000);
  function load(files, given) {
    ask = { number: '1224-ABCD', at: Date.now(), want: 'excel', contact: { by: 'phone', to: '010-0000-0000' }, key: 'k'.repeat(43), agreed: '2026-12-23', says: [{ at: Date.now(), by: 'guest', say: '', files }], left: files.map(f => f.tag), hidden: [], open: null };
    return open(html, `/desk#${door}`, (method, path) => method === 'GET' ? path ? given instanceof Promise ? given : new Response(given[path.slice(3)]) : ask : method === 'POST' ? { at: Date.now() } : {});
  }
  const list = { tag, name: '홍길동 외 명단.xlsx', type: TYPE, size: LIST.length };

  it('가리지 않은 명단이 있으면 넘기지 않고 멈추고, 가리면 넘긴다', async () => {
    const p = load([list], { [tag]: LIST });
    await p.until(() => p.text('.x-told'), '알림');
    expect(p.text('.x-told')).toBe('이름, 전화번호가 든 파일입니다. 가리기를 눌러 주세요.');
    await p.press('다 봤습니다');
    expect(p.all('.todo .said').at(-1).textContent).toBe('아직 가리지 않은 엑셀이 있습니다: 홍길동 외 명단.xlsx. 위에서 가리기를 눌러 주세요. 손님 것이 아니면 한 번 더 누르세요.');
    expect(p.sent.filter(([method]) => method !== 'GET')).toEqual([]);

    await p.press('가리기');
    await p.until(() => p.document.querySelector('.mask .x-rows'), '고르는 창');
    await p.press('이대로 바꾸기');
    await p.until(() => p.text('.sent-file .said'), '바꿈');
    await p.until(() => p.text('.sent-file .said').startsWith('가린 파일로'), '바꿈');
    expect(p.text('.sent-file .said')).toBe('가린 파일로 바꿨습니다. 먼저 것은 없어졌습니다.');
    expect(p.text('.sent-file .by')).toBe('김가나 외 명단 가림.xlsx가렸습니다');
    expect(p.all('.todo .said').at(-1).textContent).toBe('');
    const [, path, headers, blob] = p.sent.find(([method]) => method === 'PUT');
    expect([path, decodeURIComponent(headers['x-name']), headers['x-door']]).toEqual([`/f/${tag}`, '김가나 외 명단 가림.xlsx', door]);
    expect(inside(await bytesOf(blob))).not.toMatch(/홍길동|010-[1-9]/);

    await p.press('다 봤습니다');
    await p.until(() => p.sent.some(([method, to]) => method === 'POST' && to === '/open'), '넘김');
    expect(p.sent.at(-1)[3]).toEqual({ seen: [tag], hidden: [tag] });
  });

  it('손님 것이 아니면 한 번 더 눌러 넘기고, 이름이 없는 엑셀은 멈추지 않는다', async () => {
    const p = load([list, { tag: other, name: '표.xlsx', type: TYPE, size: PLAIN.length }], { [tag]: LIST, [other]: PLAIN });
    await p.until(() => p.text('.x-told'), '알림');
    await settle(100);
    await p.press('다 봤습니다');
    expect(p.all('.todo .said').at(-1).textContent).not.toContain('표.xlsx');
    await p.press('다 봤습니다');
    await p.until(() => p.sent.some(([method]) => method === 'POST'), '넘김');
    expect(p.sent.at(-1)[3]).toEqual({ seen: [tag, other], hidden: [] });
  });

  it('파일을 받기 전에 누르면 기다려 달라고 한다', async () => {
    let give;
    const slow = new Promise((resolve) => {
      give = resolve;
    });
    const p = load([list], slow);
    await p.until(() => p.document.querySelector('.todo button'), '화면');
    await p.press('다 봤습니다');
    expect(p.all('.todo .said').at(-1).textContent).toMatch(/^엑셀에 이름이나 번호가 있는지 아직/);
    give(new Response(LIST));
    await p.until(() => p.text('.x-told'), '알림');
  });
});

describe('모양', () => {
  it('안내 글의 모양(.says, .steps, .list)을 신청 화면이 물려받지 않는다', async () => {
    const [ask, desk] = await Promise.all([askPage(), deskPage()]);
    [ask, desk].forEach((html) => {
      const script = html.slice(html.lastIndexOf('<script>'));
      expect(script).not.toMatch(/"(?:ol|ul|div)\.(?:says|steps|list|rows|pick)["`.]/);
    });
    page = { noise: [], window: { close: () => {} } };
  });
});
