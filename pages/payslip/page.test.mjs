// @vitest-environment node
// 손님이 여는 쪽(/excel/payslips)을 그대로 띄우고, 급여대장을 넣고, 눌러서 받는다. 작업자(worker)가 없는 브라우저와 같다
import { Buffer, File } from 'node:buffer';
import { JSDOM, VirtualConsole } from 'jsdom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { HANDED } from '../ask/rules.js';
import { make, open } from '../check/make.mjs';
import { openZip } from '../check/zip.js';
import { excelPayslips } from '../excel-payslip.mjs';
import { fakeCanvas } from '../phone/core/fake-canvas.mjs';

const KEY = 'too-liz.payslip';
const settle = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
const plain = text => text.replaceAll('\u00A0', ' ').replace(/\s+/g, ' ').trim();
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

function load({ touch = false, share, kept, agent } = {}) {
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

beforeAll(async () => {
  html = await excelPayslips();
});
afterEach(() => {
  expect(page.noise).toEqual([]);
  expect(page.result.textContent).not.toMatch(/undefined|NaN|\[object|\bfalse\b|\btrue\b|\bnull\b/);
  const { localStorage, sessionStorage, document } = page.window;
  expect([Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter(x => x !== KEY), document.cookie]).toEqual([[], '']);
  expect(Array.from({ length: sessionStorage.length }, (_, i) => sessionStorage.key(i))).toEqual(page.handed ? [HANDED] : []);
  page.window.close();
});

const HEAD = ['성명', '기본급', '연장수당', '식대', '지급합계', '국민연금', '공제합계', '실지급액'];
const line = (name, base, over) => [name, base, over, 200000, base + over + 200000, 133000, 133000, base + over + 67000];
const PEOPLE = [line('김보기', 2800000, 160000), line('이하늘', 2500000, 90000), line('박구름', 2400000, 0)];
const TITLE = ['별빛상사 2026년 12월 급여대장', '', '', '지급일: 2026-12-31'];
const book = (rows, name = '12월') => make({ [name]: { rows } });
const LEDGER = book([TITLE, HEAD, ...PEOPLE]);
const count = bytes => (Buffer.from(bytes).toString('latin1').match(/\/Type\/Page\//g) ?? []).length;

describe('본보기', () => {
  it('읽고, 보고, 한 분 것과 모두의 것을 받는다. 남기는 것은 없다', async () => {
    const p = load();
    await p.sample();
    expect(p.title()).toBe('12월 급여대장에서 6명을 읽었습니다');
    expect(p.text()).toContain('대장의 ‘합계’에 적힌 실지급액 15,475,290원과 같습니다.');
    expect(p.text()).not.toContain('비어 있는 것');
    await p.show('김보기 님의 2026년 12월 임금명세서');
    expect(p.drawn()).toContain('이름과 금액은 모두 예시입니다.');
    const one = await p.take('keep');
    expect([one.name, one.type, count(one.bytes)]).toEqual(['2026년 12월 임금명세서 김보기.pdf', 'application/pdf', 1]);
    await p.press('next');
    await p.show('이하늘 님의');
    await p.press('who5');
    expect(p.text()).toContain('만들 분 5명');
    const zip = await p.take('each');
    expect([zip.name, zip.type]).toEqual(['2026년 12월 임금명세서 5명.zip', 'application/zip']);
    const names = Array.from(openZip(zip.bytes).keys());
    expect(names).toHaveLength(5);
    expect(names).toContain('2026년 12월 임금명세서 이하늘.pdf');
    const join = await p.take('join');
    expect([join.name, count(join.bytes)]).toEqual(['2026년 12월 임금명세서 5명 인쇄용(직원에게 보내지 마세요).pdf', 5]);
    await p.press('two');
    expect(count((await p.take('join')).bytes)).toBe(3);
    expect([p.kept(), p.asked.length]).toEqual([null, 1]);
  }, 40000);
});

describe('손님의 급여대장', () => {
  it('빈 것을 채우면 명세서가 완성된다. 남는 것은 회사 이름과 고른 것뿐이고, 밖으로 나가는 것은 없다', async () => {
    const p = load();
    await p.pick('급여.xlsx', LEDGER);
    expect(p.title()).toBe('12월 급여대장에서 3명을 읽었습니다');
    await p.show('김보기 님의');
    expect(p.text()).toContain('비어 있는 것: 연장수당 계산방법');
    await p.type('by|연장수당', '1.5');
    await p.type('연장수당|0|n', '8');
    expect(p.text()).toContain('아직 비어 있는 것이 있습니다: 연장수당 계산방법'); // 이하늘 님 것이 남았다
    await p.type('연장수당|1|n', '4.5');
    expect(p.text()).not.toContain('비어 있는 것');
    await p.until(() => p.drawn().includes('8시간 × 13,333원 × 1.5'));
    await p.type('firm', '별빛상사 본점');
    await p.type('note', '궁금한 것은 사무실로 물어보세요');
    await p.until(() => p.drawn().includes('궁금한 것은 사무실로 물어보세요'));
    expect(JSON.parse(p.kept())).toEqual({ firm: '별빛상사 본점', kinds: {}, items: { 연장수당: { how: 'hours', by: 1.5 } } });
    expect(p.asked).toEqual([]);
    const out = new p.window.Event('beforeunload', { cancelable: true });
    p.window.dispatchEvent(out);
    expect(out.defaultPrevented).toBe(true); // 적은 시간이 사라지기 전에 묻는다
    await p.press('clear');
    expect([p.result.hidden, p.said()]).toEqual([true, expect.any(String)]);
  }, 20000);
  it('다음 달에는 고른 것을 그대로 쓰고, 지우면 처음으로 돌아간다', async () => {
    const p = load({ kept: JSON.stringify({ firm: '별빛상사 본점', kinds: {}, items: { 연장수당: { how: 'text', text: '회사 규정에 따름' } } }) });
    await p.pick('급여.xlsx', LEDGER);
    await p.show('김보기 님의');
    expect([p.by('firm').value, p.text().includes('비어 있는 것')]).toEqual(['별빛상사 본점', false]);
    await p.press('forget');
    expect([p.kept(), p.by('firm').value, p.text().includes('비어 있는 것: 연장수당 계산방법')]).toEqual([null, '별빛상사', true]);
  });
  it('제목 없는 돈은 이름을 적기 전에는 만들지 않는다', async () => {
    const p = load();
    await p.pick('급여.xlsx', book([TITLE, ['성명', '기본급', '', '지급합계', '국민연금', '실지급액'], ['김보기', 2800000, 80000, 2880000, 133000, 2747000], ['이하늘', 2500000, 50000, 2550000, 118750, 2431250]]));
    expect(p.text()).toContain('김보기 80,000원, 이하늘 50,000원이 지급 항목에 들어 있는데 무슨 돈인지 적혀 있지 않습니다.');
    expect(['keep', 'each', 'join'].map(p.by)).toEqual([undefined, undefined, undefined]);
    const box = p.document.querySelector('.w-name input');
    box.value = '위험수당';
    p.document.querySelector('.w-name button').click();
    await settle();
    expect([p.text().includes('먼저 알려 주세요'), Boolean(p.by('keep')), Boolean(p.by('chip위험수당'))]).toEqual([false, true, true]);
    expect(p.kept()).not.toMatch(/김보기|이하늘|80000|80,000/);
  });
  it('숫자가 맞지 않는 사람은 빼 두고, 원하면 더한 값으로 만든다', async () => {
    const p = load();
    await p.pick('급여.xlsx', book([TITLE, HEAD, PEOPLE[0], ['이하늘', 2500000, 0, 200000, 2750000, 133000, 133000, 2617000]]));
    expect(p.text()).toContain('만들 분 1명');
    await p.press('see1');
    await p.show('이하늘 님의');
    expect(p.text()).toContain('지급 항목을 더하면 2,700,000원인데 대장의 지급액 계는 2,750,000원입니다.');
    expect(p.by('keep')).toBeUndefined();
    await p.press('force');
    expect(p.text()).toContain('만들 분 2명');
    await p.show('이하늘 님의 2026년 12월 임금명세서. 지급액 계 2,700,000원, 공제액 계 133,000원, 실지급액 2,567,000원');
  });
  it('이름이 같은 분은 구별할 말을 적어야 만든다', async () => {
    const p = load();
    await p.pick('급여.xlsx', book([TITLE, HEAD, line('송아리', 2800000, 0), PEOPLE[2], line('송아리', 1200000, 0)]));
    expect(p.text()).toContain('만들 분 1명');
    await p.type('mark0', '평일');
    await p.type('mark2', '주말');
    expect(p.text()).toContain('만들 분 3명');
    expect(Array.from(openZip((await p.take('each')).bytes).keys())).toEqual(['2026년 12월 임금명세서 송아리 평일.pdf', '2026년 12월 임금명세서 박구름.pdf', '2026년 12월 임금명세서 송아리 주말.pdf']);
  }, 20000);
  it('천 원 단위로 적은 대장으로는 만들지 않는다. 적어 두지 않았으면 물어본다', async () => {
    const p = load();
    const rows = [['성명', '기본급', '국민연금', '실지급액'], ['김보기', 2800, 133, 2667], ['이하늘', 2500, 119, 2381]];
    await p.pick('급여.xlsx', book([['2026년 12월 급여대장', '', '(단위: 천원)'], ...rows]));
    expect([p.title(), p.said()]).toEqual(['금액이 천 원 단위로 적혀 있습니다', '이 대장으로는 명세서를 만들 수 없습니다. 아래를 보아 주세요.']);
    expect(['keep', 'each', 'join', 'exact', 'cols'].map(p.by)).toEqual(Array(5).fill(undefined));
    await p.pick('급여.xlsx', book([TITLE, ...rows]));
    expect(p.title()).toBe('금액이 원 단위가 맞나요?');
    expect(p.text()).toContain('김보기 님의 한 달 급여가 2,667원으로 적혀 있습니다.');
    await p.press('exact');
    expect([p.title(), Boolean(p.by('keep'))]).toEqual(['12월 급여대장에서 2명을 읽었습니다', true]);
    await p.pick('급여.xlsx', LEDGER);
    expect(p.title()).toBe('12월 급여대장에서 3명을 읽었습니다');
  });
  it('주민등록번호는 태어난 날로만 나온다', async () => {
    const p = load();
    await p.pick('급여.xlsx', book([TITLE, ['성명', '주민등록번호', '계좌번호', '기본급', '국민연금', '실지급액'], ['김보기', '900101-1234567', '000-000-000000', 2800000, 133000, 2667000]]));
    await p.show('김보기 님의');
    expect(p.drawn()).toContain('생년월일 1990-01-01');
    await p.press('cols');
    const seen = `${p.drawn()} ${p.text()} ${p.kept()}`;
    expect(seen).not.toMatch(/1234567|900101|000-000-000000/);
  });
});

describe('급여대장이 아니거나 못 여는 것', () => {
  it('그림 파일, 다른 엑셀, 빈 파일', async () => {
    const p = load();
    await p.pick('사진.jpg', new Uint8Array([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 1]));
    expect(p.said()).toContain('사진은 읽지 못합니다');
    await p.pick('거래명세서.xlsx', open('monthly-statement-sample.xlsx'));
    expect(p.title()).toBe('급여대장을 알아보지 못했습니다');
    await p.pick('빈 것.xlsx', book([[]]));
    expect(p.said() + p.text()).toMatch(/적힌 것이 없는 파일|알아보지 못했습니다/);
  });
  it('엑셀에서 복사한 표를 붙여 넣는다', async () => {
    const p = load();
    p.document.getElementById('paste').click();
    await settle();
    const box = p.document.querySelector('#result textarea');
    box.value = [HEAD, ...PEOPLE].map(x => x.map(y => typeof y === 'number' ? y.toLocaleString('ko-KR') : y).join('\t')).join('\n');
    p.document.querySelector('.w-paste button').click();
    await p.until(() => p.title().includes('읽었습니다'));
    expect(p.title()).toContain('3명을 읽었습니다');
    expect(p.text()).toContain('비어 있는 것: 몇 월분, 지급일, 연장수당 계산방법');
  });
});

describe('휴대폰', () => {
  it('공유창이 있으면 한 분 것만 보내고, 보낸 분을 표시한다', async () => {
    const p = load({ touch: true, share: true });
    await p.pick('급여.xlsx', LEDGER);
    await p.show('김보기 님의');
    await p.press('send');
    await p.until(() => p.shared.length === 1 && p.text().includes('(보냄)'));
    expect([p.shared[0].name, p.shared[0].type]).toEqual(['2026년 12월 임금명세서 김보기.pdf', 'application/pdf']);
    expect(plain(p.by('next').textContent)).toBe('다음: 이하늘 님');
  });
  it('다달이 하는 일이면 신청 칸으로 넘긴다. 넘기는 글에는 개수만 있다', async () => {
    const p = load();
    await p.pick('급여.xlsx', LEDGER);
    const link = p.all('a[href*="/custom"], a[href*="/ask"]', p.result).pop();
    link.addEventListener('click', event => event.preventDefault());
    link.click();
    await settle();
    p.handed = true;
    const text = p.window.sessionStorage.getItem(HANDED);
    expect(text).toContain('직원 3명, 지급 항목 3가지, 공제 항목 1가지');
    expect(text).not.toMatch(/김보기|이하늘|별빛|\d{3},\d{3}/);
  });
});
