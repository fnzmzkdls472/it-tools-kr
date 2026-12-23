// 사장님이 누르는 대로 눌러 본다. 그리기와 보내기, 모양은 브라우저에서 따로 본다
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { replace } from '../core/ui.js';
import { INSURED, POINTS, empty } from './model.js';
import { setShop, store, tidy } from './state.js';

vi.mock('../core/pdf.js', () => ({
  print: (plan) => {
    const { length } = plan({});
    return Promise.resolve({ pngs: Array.from({ length }, () => new Blob(['png'])), pdf: new Blob(['pdf']) });
  },
}));
const sent = vi.hoisted(() => ({ files: [], copied: '' }));
vi.mock('../core/send.js', async real => ({
  ...await real(),
  send: (files) => {
    sent.files = files;
    return Promise.resolve('sent');
  },
  save: (files) => {
    sent.files = files;
    return Promise.resolve('saved');
  },
}));

// 뒤로 가기는 조금 뒤에 된다. 뒤로 가기를 불렀으면 그것이 올 때까지(길어도 2초) 기다린다
let coming = 0;
for (const name of ['back', 'go']) {
  const real = history[name].bind(history);
  history[name] = (...steps) => {
    coming++;
    real(...steps);
  };
}
addEventListener('popstate', () => (coming = 0));
async function settle(times = 100) {
  await new Promise(resolve => setTimeout(resolve, 20));
  if (coming > 0 && times > 0) {
    await settle(times - 1);
  }
}
const at = time => vi.setSystemTime(new Date(time));
const plain = text => text.replaceAll('\u00A0', ' ');
const app = () => document.querySelector('#app');
const text = () => plain(app().textContent);
const title = () => plain(document.querySelector('.bar h1')?.textContent ?? '첫 화면');
const toast = () => plain(document.querySelector('.toast')?.textContent ?? '');
const line = () => plain(document.querySelector('.dock [role=status]').textContent);
const wrong = () => [...document.querySelectorAll('.wrong .hint')].map(el => plain(el.textContent)).join(' / ');
const seen = el => !el.closest('[hidden]') && !el.disabled;
const buttons = () => [...document.querySelectorAll('button, .choice label, summary')].filter(seen);
async function tap(...many) {
  for (const words of many) {
    const all = buttons();
    const found = all.find(el => plain(el.textContent) === words) ?? all.find(el => plain(el.textContent).startsWith(words)) ?? all.find(el => el.getAttribute('aria-label') === words);
    if (!found) {
      throw new Error(`단추가 없습니다: ${words}\n${all.map(el => el.textContent).join(' | ')}`);
    }
    (found.querySelector('input') ?? found).click();
    await settle();
  }
}
const has = words => buttons().some(el => plain(el.textContent).startsWith(words));
function put(el, value) {
  el.focus();
  el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.blur();
}
const field = label => [...document.querySelectorAll('.field')].filter(seen).find(row => row.querySelector('label, .label')?.textContent.startsWith(label));
const input = label => field(label).querySelector('input, textarea');
const type = (label, value) => put(input(label), value);
async function goBack() {
  history.back();
  await settle();
}
const rows = () => [...document.querySelectorAll('.point')];
const row = id => rows()[POINTS.findIndex(point => point.id === id)];
const mark = (id, say) => row(id).querySelector({ 양호: '.o', 불량: '.x', 없음: '.n' }[say]).click();
const rest = say => POINTS.filter(({ id }) => !row(id).querySelector('[aria-pressed=true]')).forEach(({ id }) => mark(id, say));
const entries = () => [...document.querySelectorAll('.block .entry')].map(el => plain(el.textContent));
const [sheets, last] = [() => store.data.sheets, () => store.data.sheets[store.data.sheets.length - 1]];
async function sign() {
  const board = document.querySelector('.board svg');
  const draw = (name, x, y) => board.dispatchEvent(Object.assign(new Event(name, { cancelable: true }), { pointerId: 1, clientX: x, clientY: y }));
  draw('pointerdown', 40, 60);
  for (let i = 1; i < 20; i++) {
    draw('pointermove', 40 + i * 9, 60 + (i % 5) * 8);
  }
  draw('pointerup', 211, 60);
  await tap('서명 넣기');
}

// 빈 자료에서 시작한다. shop: 가게 정보를 적어 두고 시작한다
const SHOP = { name: '보기식당', tel: '02-123-4567', addr: '서울시 보기구 보기로 12, 2층', use: '일반음식점', build: '', owner: '김보기', guard: '' };
async function open(change = {}) {
  store.change(now => Object.assign(now, empty(), structuredClone(change)), 0);
  Object.keys(store.drafts).forEach(name => store.setDraft(name, null));
  replace('home');
  await settle();
}
const whole = (day, marks = {}, more = {}) => ({ id: day, day, who: '김보기', marks: { ...Object.fromEntries(POINTS.map(({ id }) => [id, 'o'])), ...marks }, fixes: {}, until: '', shop: { ...SHOP }, ink: null, ...more });
const INK = { w: 200, h: 100, ink: 'abc' };

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  at('2026-12-24T10:00');
  HTMLCanvasElement.prototype.getContext = () => new Proxy(fakeCanvas(), { get: (all, key) => (key in all ? all[key] : () => {}), set: (all, key, value) => Reflect.set(all, key, value) });
  globalThis.URL.createObjectURL = () => 'blob:그림';
  globalThis.URL.revokeObjectURL = () => {};
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('requestAnimationFrame', run => run());
  SVGElement.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 200 });
  SVGElement.prototype.setPointerCapture = () => {};
  history.replaceState(null, '', '/phone/fire-check');
  localStorage.setItem('too-liz.claim', JSON.stringify({ v: 1, data: { shop: { name: '보기세탁소', phone: '02-999-0000', place: '보기구 3층' } } }));
  document.body.innerHTML = '<section class="first"><button data-start>바로 시작하기</button></section><main id="app"></main><section class="about"><a href="/custom">맞춤 제작</a></section>';
  await import('./app.js');
  await settle();
});
afterAll(() => vi.useRealTimers());
beforeEach(() => at('2026-12-24T10:00'));

describe('처음 온 사람', () => {
  it('예시를 보고, 가게 정보부터 적는다. 다른 도구에 적어 둔 것이 들어와 있다', async () => {
    expect(text()).toContain('예시입니다. 눌러 보세요');
    await tap('지하 노래연습장', '점검 시작하기');
    expect(title()).toBe('가게 정보');
    expect(['대상명', '전화번호', '소재지'].map(label => input(label).value)).toEqual(['보기세탁소', '02-999-0000', '보기구 3층']);
    type('대상명', '보기 카페');
    type('전화번호', '01012345678');
    await tap('휴게음식점', '철근콘크리트구조');
    type('대표자', '김보기');
    await tap('다음');
    expect(title()).toBe('세부점검2026년 4분기');
    expect(store.data.shop).toEqual({ name: '보기 카페', tel: '010-1234-5678', addr: '보기구 3층', use: '휴게음식점', build: '철근콘크리트구조', owner: '김보기', guard: '' });
    await goBack();
    expect(title()).toBe('첫 화면');
    expect(text()).toContain('아직 점검하지 않았습니다');
    expect(text()).toContain('12월 31일까지 7일 남았습니다');
  });

  it('쪽 위의 바로 시작하기로도 열린다', async () => {
    await open();
    document.querySelector('[data-start]').click();
    await settle();
    expect(title()).toBe('가게 정보');
  });
});

describe('점검하기', () => {
  it('하나씩 보고 누르고, 불량이면 조치사항을, 보험이면 끝나는 날을 적는다', async () => {
    await open({ shop: SHOP });
    await tap('점검하기');
    expect(rows().length).toBe(25);
    expect(line()).toBe('25개 남았습니다');
    await tap('점검표 만들기');
    expect(line()).toBe('하나씩 보고 양호, 불량, 해당 없음을 누르세요.');

    mark('1a', '양호');
    mark('1b', '불량');
    expect(line()).toBe('23개 남았습니다, 불량 1개');
    expect(row('1b').querySelector('.why').hidden).toBe(false);
    expect(row('1a').querySelector('.why').hidden).toBe(true);
    await tap('새것으로 바꿈');
    expect(row('1b').querySelector('textarea').value).toBe('새것으로 바꿈');
    mark('1a', '양호'); // 한 번 더 누르면 지워진다
    expect(line()).toBe('24개 남았습니다, 불량 1개');

    rest('없음');
    expect(line()).toBe('모두 봤습니다, 불량 1개');
    // 어느 가게에나 있어야 하는 것을 해당 없음으로 두면 알려 준다
    expect(rows().filter(el => el.querySelector('.odd') && !el.querySelector('.odd').hidden).length).toBe(4);
    mark(INSURED, '양호');
    expect(row(INSURED).querySelector('.field:not(.why .field)').hidden).toBe(false);
    put(row(INSURED).querySelector('input[type=date]'), '2027-02-10');
    ['1a', '4b', '9'].forEach(id => mark(id, '양호'));

    expect(input('점검자').value).toBe('김보기'); // 한 사람뿐이면 적혀 있다
    type('점검자', ' ');
    await tap('점검표 만들기');
    expect(wrong()).toBe('점검한 사람을 적으세요.');
    type('점검자', '  이  하늘 ');
    await tap('점검표 만들기');
    expect(title()).toBe('세부점검표2026년 4분기');
    expect(last()).toMatchObject({ day: '2026-12-24', who: '이 하늘', fixes: { '1b': '새것으로 바꿈' }, until: '2027-02-10', shop: SHOP, ink: null });
    expect(Object.keys(last().marks).length).toBe(25);
    expect(store.data.until).toBe('2027-02-10');
    expect(store.drafts).toEqual({});
    await goBack();
    expect(title()).toBe('첫 화면');
    expect(entries()).toEqual(['12월 24일 목요일 점검불량 1개, 서명 안 함']);
    expect(text()).toContain('화재배상책임보험이 2027년 2월 10일에 끝납니다.');
    expect(text()).toContain('다음 점검은 2027년 1분기(1월~3월)입니다.');
    expect(has('점검하기')).toBe(false);
  });

  it('빠진 것이 있으면 알리고, 그래도 만들면 빈칸으로 남는다. 양호로 채우지 않는다', async () => {
    await open({ shop: SHOP });
    await tap('점검하기');
    mark('1a', '양호');
    mark('6', '불량');
    await tap('점검표 만들기');
    expect(line()).toBe('안 본 것이 23개 있습니다. 조치사항을 적지 않은 것이 1개 있습니다.');
    expect(rows().filter(el => el.classList.contains('yet')).length).toBe(24);
    await tap('빈칸으로 두고 만들기'); // 너무 빨리 다시 누른 것
    expect(sheets()).toEqual([]);
    at('2026-12-24T10:00:02');
    await tap('빈칸으로 두고 만들기');
    expect(last()).toMatchObject({ marks: { '1a': 'o', '6': 'x' }, fixes: {} });
    expect(text()).toContain('안 본 것이 23개 있습니다.');
    await tap('마저 점검하기');
    expect(line()).toBe('23개 남았습니다, 불량 1개');
  });

  it('고친 뒤에는 다시 처음부터 알린다', async () => {
    await open({ shop: SHOP });
    await tap('점검하기');
    mark('1a', '양호');
    await tap('점검표 만들기');
    at('2026-12-24T10:00:05');
    mark('1b', '양호');
    expect(line()).toBe('23개 남았습니다');
    await tap('점검표 만들기');
    expect(line()).toBe('안 본 것이 23개 있습니다.');
    expect(sheets()).toEqual([]);
  });

  it('하다가 나가면 남아 있고, 이어서 할 수도 처음부터 할 수도 있다', async () => {
    await open({ shop: SHOP });
    await tap('점검하기');
    mark('1a', '양호');
    mark('1b', '불량');
    await goBack();
    expect(toast()).toContain('적던 것은 남겨 두었습니다');
    await tap('이어서 점검하기');
    expect(line()).toBe('23개 남았습니다, 불량 1개');
    await tap('처음부터');
    expect(line()).toBe('25개 남았습니다');
  });

  it('아직 오지 않은 날로는 만들 수 없다', async () => {
    await open({ shop: SHOP });
    await tap('점검하기');
    rest('양호');
    put(input('점검일자'), '2026-12-25');
    await tap('점검표 만들기');
    expect(wrong()).toBe('아직 오지 않은 날입니다.');
    expect(sheets()).toEqual([]);
  });

  it('이미 끝난 보험은 양호가 아니라고 알린다', async () => {
    await open({ shop: SHOP });
    await tap('점검하기');
    mark(INSURED, '양호');
    put(row(INSURED).querySelector('input[type=date]'), '2026-12-01');
    expect(plain(row(INSURED).textContent)).toContain('이미 지난 날입니다. 계약이 끝났으면 불량입니다.');
  });

  it('다음 분기에는 지난번에 없던 것만 이어받는다', async () => {
    await open({ shop: SHOP, sheets: [whole('2026-12-24', { 7: 'n', 8: 'n' }, { ink: INK })] });
    at('2027-01-04T09:00');
    replace('home');
    await settle();
    expect(text()).toContain('지난 점검표');
    expect(entries()).toEqual(['2026년 4분기모두 양호12월 24일 목요일 점검']);
    await tap('점검하기');
    expect(line()).toBe('23개 남았습니다');
    expect(rows().filter(el => el.querySelector('.same')).length).toBe(2);
    expect(plain(row('14').textContent)).toContain('이 휴대폰에는 2026년 4분기 것이 있습니다.');
  });
});

describe('점검표', () => {
  it('서명하고, 고친 것이 없으면 서명이 남고, 고치면 지워진다', async () => {
    await open({ shop: SHOP, sheets: [whole('2026-12-24', { 6: 'x' }, { fixes: { 6: '치움' } })] });
    await tap('12월 24일 목요일 점검', '서명하기');
    expect(title()).toBe('서명');
    expect(text()).toContain('김보기');
    await sign();
    expect(title()).toBe('세부점검표2026년 4분기');
    expect(last().ink.w).toBeGreaterThan(0);
    expect(has('서명 다시 하기')).toBe(true);

    await tap('고치기', '저장');
    expect(toast()).toContain('고쳤습니다.');
    expect(last().ink).not.toBe(null);

    await tap('고치기');
    type('조치사항', '상자를 창고로 치움');
    await tap('저장');
    expect(toast()).toContain('서명은 다시 하세요');
    expect(last()).toMatchObject({ fixes: { 6: '상자를 창고로 치움' }, ink: null });
    await tap('되돌리기');
    expect(last()).toMatchObject({ fixes: { 6: '치움' } });
    expect(last().ink).not.toBe(null);
  });

  it('1년 동안 보관할 날을 말하고, 지운 것은 되돌릴 수 있다', async () => {
    await open({ shop: SHOP, sheets: [whole('2026-12-24')] });
    await tap('12월 24일 목요일 점검');
    expect(text()).toContain('2027년 12월 24일까지 두세요');
    await tap('이 점검표 지우기');
    expect([title(), sheets().length]).toEqual(['첫 화면', 0]);
    await tap('되돌리기');
    expect(sheets().length).toBe(1);
  });

  it('이번 분기의 서명하지 않은 것에는 고친 가게 정보가 들어가고, 서명한 것은 물어보고 바꾼다', async () => {
    await open({ shop: SHOP, sheets: [whole('2026-08-03', {}, { ink: INK }), whole('2026-12-01', {}, { ink: INK }), whole('2026-12-24')] });
    setShop({ addr: '새 주소' });
    expect(sheets().map(({ shop }) => shop.addr)).toEqual([SHOP.addr, SHOP.addr, '새 주소']);
    await tap('12월 1일 화요일 점검');
    await tap('지금 것으로 바꾸기');
    expect(toast()).toContain('바꿨습니다. 서명은 다시 하세요.');
    expect(sheets()[1]).toMatchObject({ shop: { addr: '새 주소' }, ink: null });
    await goBack();
    // 지난 분기의 것은 그때 그대로 둔다
    await tap('2026년 3분기');
    expect(has('지금 것으로 바꾸기')).toBe(false);
  });

  it('지난 분기에 다 보지 못한 것을 이제 와서 채우라고 하지 않는다', async () => {
    await open({ shop: SHOP, sheets: [{ ...whole('2026-08-03'), marks: { '1a': 'o' } }] });
    await tap('2026년 3분기');
    expect(text()).toContain('안 본 것이 24개 있습니다.');
    expect(has('마저 점검하기')).toBe(false);
  });

  it('보관할 때가 지난 것은 지났다고 알린다', async () => {
    await open({ shop: SHOP, sheets: [whole('2025-12-20')] });
    expect(entries()).toEqual(['2025년 4분기모두 양호, 서명 안 함보관할 1년이 지났습니다.']);
  });

  it('없는 점검표를 열면 빈 화면이 아니라 알려 주는 말이 나온다', async () => {
    await open({ shop: SHOP });
    replace('sheet', { id: '없음' });
    await settle();
    expect(text()).toContain('지워진 내용입니다');
  });
});

describe('빈 양식과 가게 정보, 달력', () => {
  it('빈 양식은 가게 정보를 넣거나 비워서 뽑는다', async () => {
    await open({ shop: SHOP });
    await tap('종이에 적을 빈 양식 뽑기');
    await tap('PDF로 보내기');
    expect(sent.files.map(({ name }) => name)).toEqual(['보기식당 안전시설등 세부점검표 빈 양식.pdf']);
    await tap('비우기', 'PDF로 보내기');
    expect(sent.files.map(({ name }) => name)).toEqual(['안전시설등 세부점검표 빈 양식.pdf']);
  });

  it('가게 정보는 적는 대로 저장되고, 보험이 끝나는 날과 작은 글씨도 여기서 고친다', async () => {
    await open({ shop: SHOP, until: '2027-01-10' });
    await tap('끝나는 날 고치기');
    put(input('보험 만기일'), '2028-01-10');
    await tap('빼기');
    type('소방안전 관리자', '이하늘');
    expect(store.data).toMatchObject({ until: '2028-01-10', foot: false, shop: { guard: '이하늘' } });
    await goBack();
    expect(text()).not.toContain('화재배상책임보험이');
  });

  it('달력에 넣는 주소에 가게 정보가 들어 있지 않다', async () => {
    await open({ shop: SHOP });
    await tap('달력에 알림 넣기');
    const links = [...app().querySelectorAll('a.btn')].map(a => decodeURIComponent(a.href));
    expect(links.length).toBe(2);
    expect(links.join(' ')).not.toMatch(/보기식당|123-4567|보기로|김보기/);
    expect(links.join(' ')).toMatch(/20270310/);
  });

  it('지난 분기에 하다 만 것과 지운 점검표를 고치던 것은 치운다', async () => {
    await open({ shop: SHOP, sheets: [whole('2026-12-24')] });
    ['check 2026-3', 'check 2026-4', 'fix 2026-12-24', 'fix 없음'].forEach(name => store.setDraft(name, { marks: {} }));
    tidy();
    expect(Object.keys(store.drafts)).toEqual(['check 2026-4', 'fix 2026-12-24']);
  });
});
