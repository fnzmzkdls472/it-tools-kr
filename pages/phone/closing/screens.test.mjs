// 마감하는 사람이 누르는 대로 눌러 본다. 그리기와 보내기, 모양은 브라우저에서 따로 본다
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { replace } from '../core/ui.js';
import { example } from './example.js';
import { MANY, empty } from './model.js';
import { store } from './state.js';

vi.mock('../core/pdf.js', () => ({ print: plan => Promise.resolve({ pngs: plan({}).map(() => new Blob(['png'])), pdf: new Blob(['pdf']) }) }));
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
  copy: (text) => {
    sent.copied = text;
    return Promise.resolve(true);
  },
}));

// 뒤로 가기는 조금 뒤에 된다. 컴퓨터가 바쁘면 더 늦으므로, 뒤로 가기를 불렀으면 그것이 올 때까지(길어도 2초) 기다린다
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
const plain = el => el.textContent.replaceAll('\u00A0', ' ');
const text = () => plain(document.querySelector('#app'));
const title = () => (document.querySelector('.bar h1') ? plain(document.querySelector('.bar h1')) : '마감 목록');
const said = () => document.querySelector('.toast p')?.textContent;
const wrong = () => [...document.querySelectorAll('.wrong .hint, .wrongs')].map(el => el.textContent).filter(Boolean).join(' / ');
const seen = el => !el.closest('[hidden]') && !el.disabled;
// 단추의 글이나 그 앞부분으로 찾아 누른다. 고르는 칸은 화면에서처럼 위에 덮인 투명한 칸을 누른다
async function tap(...many) {
  for (const words of many) {
    const all = [...document.querySelectorAll('button, .choice label')].filter(seen);
    const found = all.find(el => plain(el) === words) ?? all.find(el => plain(el).startsWith(words));
    if (!found) {
      throw new Error(`단추가 없습니다: ${words}\n${all.map(plain).join(' | ')}`);
    }
    (found.querySelector('input') ?? found).click();
    await settle();
  }
}
const row = label => [...document.querySelectorAll('.field')].find(el => el.querySelector('label') && plain(el.querySelector('label')).startsWith(label));
const box = label => row(label).querySelector('input, textarea');
function put(input, value) {
  input.focus();
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.blur();
}
const type = (label, value) => put(box(label), value);
const count = (...list) => list.forEach(([won, n]) => type(won, n));
const moves = () => [...document.querySelectorAll('.move')];
const chips = nth => plain([...document.querySelectorAll('.known')][nth]);
const total = name => plain([...document.querySelectorAll('.total')].find(el => plain(el).startsWith(name)).querySelector('dd'));
const pile = () => [...document.querySelectorAll('.pile li')].map(plain);
const lines = () => [...document.querySelectorAll('.shut')].map(el => el.getAttribute('aria-label'));
const days = () => store.data.days;
async function goBack() {
  history.back();
  await settle();
}
const at = time => vi.setSystemTime(new Date(time));

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('requestAnimationFrame', run => run());
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  HTMLCanvasElement.prototype.getContext = () => fakeCanvas(); // 글자 너비를 재는 데 쓴다
  document.body.innerHTML = '<button data-start>바로 시작하기</button><div id="app"></div><div class="about"></div>';
  history.replaceState(null, '', '/phone/closing-report');
  at('2027-01-08T22:10:00');
  await import('./app.js');
});
afterAll(() => vi.useRealTimers());

beforeEach(async () => {
  at('2027-01-08T22:10:00');
  Object.keys(store.drafts).forEach(name => store.setDraft(name, null));
  document.querySelector('.toast')?.remove();
  Object.assign(sent, { files: [], copied: '' });
  await open();
});
// 자료를 비우고 change 로 채운 다음 첫 화면을 연다
async function open(change) {
  store.change((data) => {
    Object.assign(data, empty());
    change?.(data);
  });
  replace('home');
  await settle();
}
// 예시 카페. 오늘(8일) 마감은 아직 적지 않았다
function cafe(change) {
  return open((data) => {
    Object.assign(data, structuredClone(example));
    data.days.pop();
    change?.(data);
  });
}

describe('마감 적기', () => {
  it('처음 온 사람이 세고 맞추고 뺄 돈을 보고 저장하면, 정산표가 나온다', async () => {
    document.querySelector('[data-start]').click();
    await settle();
    expect([title(), total('금고에 있는 돈'), text().includes('위에서 금고의 돈을 세면 맞는지 나옵니다.')]).toEqual(['마감 적기', '', true]);
    type('마감한 사람', '김하늘');
    count(['5만원', '3'], ['1만원', '24'], ['5천원', '9'], ['1천원', '52'], ['500원', '23'], ['100원', '47'], ['50원', '4'], ['10원', '10']);
    expect(total('금고에 있는 돈')).toBe('503,500');
    expect(text()).toContain('두 가지를 모두 적으면 맞는지 나옵니다.');
    type('처음 있던 돈', '200000');
    type('현금으로 판 돈', '318500');
    expect(text()).toContain('있어야 할 돈518,500금고에 있는 돈503,50015,000원 모자람맞지 않을 때 볼 것');
    await tap('＋ 꺼내 쓴 돈');
    put(moves()[0].querySelectorAll('input')[0], '우유');
    put(moves()[0].querySelectorAll('input')[1], '15000');
    expect(text()).toContain('있어야 할 돈503,500금고에 있는 돈503,500딱 맞습니다');
    expect(text()).not.toContain('맞지 않을 때 볼 것');
    expect(total('매출 합계')).toBe('318,500'); // 현금은 위에서 적은 것이 저절로 들어간다
    type('카드', '1,184,000');
    type('계좌이체', '46000');
    expect(total('매출 합계')).toBe('1,548,500');
    type('남길 돈', '20만');
    expect([total('뺄 돈'), pile()]).toEqual(['303,500원', ['5만원 3장', '1만원 15장', '1천원 3장', '500원 1개']]);
    await tap('지폐만 빼기');
    expect([total('뺄 돈'), text().includes('딱 맞게 뺄 수 없어서 금고에 200,500원이 남습니다.')]).toEqual(['303,000원', true]);
    type('메모', '원두가 두 봉지 남았습니다');
    await tap('저장하고 그림 보기');
    expect(days()).toEqual([{
      id: expect.any(String),
      day: '2027-01-08',
      at: '22:10',
      wrote: Date.now(),
      who: '김하늘',
      counts: { 50000: 3, 10000: 24, 5000: 9, 1000: 52, 500: 23, 100: 47, 50: 4, 10: 10 },
      check: 0,
      start: 200000,
      cash: 318500,
      moves: [{ what: '우유', money: 15000, put: false }],
      sales: [{ way: '카드', money: 1184000 }, { way: '계좌이체', money: 46000 }],
      left: 200000,
      notes: true,
      memo: '원두가 두 봉지 남았습니다',
    }]);
    expect([title(), said(), location.pathname]).toEqual(['1월 8일 금요일마감 정산표', '1월 8일 금요일 마감을 적었습니다.', '/phone/closing-report/sheet']);
    await goBack(); // 적던 화면이 아니라 목록으로 간다
    expect([lines(), location.pathname]).toEqual([['1월 8일 금요일, 매출 1,548,500원, 김하늘, 맞음'], '/phone/closing-report']);
    await tap('되돌리기');
    expect([days(), text().includes('예시입니다. 눌러 보세요')]).toEqual([[], true]);
  });

  it('다음 날에는 지난번에 남긴 돈과 늘 하는 사람, 쓰는 칸이 저절로 나온다', async () => {
    at('2027-01-07T22:04:00');
    await tap('바로 시작하기');
    type('마감한 사람', '김하늘');
    count(['1만원', '35'], ['1천원', '6']);
    type('처음 있던 돈', '200000');
    type('현금으로 판 돈', '156000');
    await tap('＋ 배달앱');
    type('배달앱', '133000');
    type('남길 돈', '200000');
    await tap('저장하고 그림 보기');
    at('2027-01-08T22:10:00');
    await goBack();
    await tap('＋ 마감 적기');
    expect(['마감한 사람', '처음 있던 돈', '현금으로 판 돈', '남길 돈', '배달앱'].map(name => box(name).value)).toEqual(['김하늘', '200,000', '', '200,000', '']);
    expect(plain(row('처음 있던 돈'))).toContain('지난 마감(1월 7일)에 남긴 돈입니다.');
    type('처음 있던 돈', '210000');
    expect(plain(row('처음 있던 돈'))).toContain('가게를 열 때 금고에 있던 거스름돈입니다.');
  });

  it('새벽에 적으면 어제의 마감이고, 날을 바꾸면 그 앞의 마감에서 다시 채운다', async () => {
    await cafe((data) => {
      data.days[5].left = 150000; // 7일에 15만 원을 남겼다
    });
    at('2027-01-09T00:40:00');
    await tap('＋ 마감 적기');
    expect([box('마감한 날').value, box('처음 있던 돈').value]).toEqual(['2027-01-08', '150,000']);
    put(box('마감한 날'), '2027-01-07');
    expect(text()).toContain('이날 마감이 1번 더 있습니다.');
    put(box('마감한 날'), '2027-01-06');
    expect(box('처음 있던 돈').value).toBe('200,000');
    type('처음 있던 돈', '180000'); // 손으로 고친 것은 날을 바꿔도 그대로다
    put(box('마감한 날'), '2027-01-08');
    expect(box('처음 있던 돈').value).toBe('180,000');
  });

  it('여러 사람이 마감하면 이름을 눌러 넣는다', async () => {
    await cafe();
    await tap('＋ 마감 적기');
    expect([box('마감한 사람').value, chips(0)]).toEqual(['', '이민지김하늘박서준']);
    await tap('이민지');
    expect([box('마감한 사람').value, chips(0)]).toEqual(['이민지', '김하늘박서준']);
  });

  it('잘못 적은 것을 위에서부터 하나씩 짚어 준다', async () => {
    await tap('바로 시작하기', '저장하고 그림 보기');
    expect(wrong()).toBe('센 돈이나 매출을 하나는 적으세요.');
    type('1천원', '많이');
    await tap('저장하고 그림 보기');
    expect(wrong()).toBe('몇 장인지 숫자로 적으세요. 없으면 비워 두세요.');
    type('1천원', '');
    type('100원', '3.5');
    await tap('저장하고 그림 보기');
    expect(wrong()).toBe('몇 개인지 숫자로 적으세요. 없으면 비워 두세요.');
    type('100원', '3');
    type('현금으로 판 돈', '-500');
    await tap('저장하고 그림 보기');
    expect(wrong()).toBe('금액을 숫자로 적으세요. 없으면 비워 두세요.');
    type('현금으로 판 돈', '');
    await tap('＋ 꺼내 쓴 돈');
    put(moves()[0].querySelector('input'), '우유');
    await tap('저장하고 그림 보기');
    expect([wrong(), document.activeElement.getAttribute('aria-label')]).toEqual(['금액을 숫자로 적으세요.', '꺼내 쓴 돈: 금액']);
    await tap('빼기');
    type('카드', '모름');
    await tap('저장하고 그림 보기');
    expect(wrong()).toBe('금액을 숫자로 적으세요. 없으면 비워 두세요.');
    expect(days()).toEqual([]);
    type('카드', '');
    await tap('저장하고 그림 보기');
    expect(days()).toMatchObject([{ counts: { 100: 3 }, start: null, cash: null, moves: [], sales: [], left: null }]);
    expect(title()).toBe('1월 8일 금요일마감 정산표');
  });

  it('금액 없이 비워 둔 꺼내 쓴 돈 줄은 없던 것으로 한다', async () => {
    await tap('바로 시작하기', '＋ 꺼내 쓴 돈', '＋ 넣은 돈');
    put(moves()[1].querySelectorAll('input')[1], '50000');
    type('카드', '1000');
    await tap('저장하고 그림 보기');
    expect(days()[0].moves).toEqual([{ what: '', money: 50000, put: true }]);
  });

  it('수표는 눌러야 칸이 나오고, 적어 둔 마감을 고칠 때는 바로 나온다', async () => {
    await tap('바로 시작하기');
    expect(seen(row('수표'))).toBe(false);
    await tap('＋ 수표도 있음');
    type('수표', '100000');
    count(['1만원', '30']);
    expect(total('금고에 있는 돈')).toBe('400,000');
    type('남길 돈', '150000');
    expect(pile()).toEqual(['수표 100,000원', '1만원 15장']);
    await tap('저장하고 그림 보기', '고치기');
    expect([title(), seen(row('수표')), box('수표').value]).toEqual(['마감 고치기', true, '100,000']);
  });

  it('뺄 것이 없으면 까닭을 말한다', async () => {
    await tap('바로 시작하기');
    type('남길 돈', '200000');
    expect(text()).toContain('위에서 금고의 돈을 세면 뺄 돈이 나옵니다.');
    count(['1만원', '15']);
    expect(text()).toContain('금고에 150,000원이 있어서 뺄 돈이 없습니다.');
    count(['1만원', ''], ['5만원', '5']);
    type('남길 돈', '230000');
    expect(text()).toContain('이 돈을 남기고 뺄 수 있는 것이 없습니다.');
  });

  it('결제 방법을 직접 적어 넣으면 다음에도 나오고, 너무 많으면 알려 준다', async () => {
    await tap('바로 시작하기', '＋ 직접 적기');
    const input = box('이름');
    input.value = ' 지역  화폐 ';
    await tap('넣기');
    expect([store.data.ways, document.activeElement === box('지역 화폐')]).toEqual([['카드', '계좌이체', '지역 화폐'], true]);
    type('지역 화폐', '5000');
    expect(total('매출 합계')).toBe('5,000');
    store.change(data => (data.ways = Array.from({ length: MANY.ways }, (_, i) => `방법${i}`)));
    await tap('＋ 배달앱');
    expect([said(), store.data.ways.length]).toEqual(['결제 방법은 12가지까지 넣습니다. \'가게 이름과 결제 방법\'에서 쓰지 않는 것을 빼세요.', MANY.ways]);
  });

  it('적다가 떠나도 이어서 적는다', async () => {
    await tap('바로 시작하기');
    count(['5만원', '2'], ['1만원', '7']);
    await tap('＋ 꺼내 쓴 돈');
    put(moves()[0].querySelector('input'), '우유');
    await goBack();
    expect(said()).toBe('저장하지 않았습니다. 적던 것은 남겨 두었습니다.');
    await tap('바로 시작하기');
    expect(text()).toContain('적다 만 것입니다. 비우기');
    expect([box('5만원').value, box('1만원').value, moves()[0].querySelector('input').value, total('금고에 있는 돈')]).toEqual(['2', '7', '우유', '170,000']);
    await tap('비우기');
    expect([box('5만원').value, moves().length]).toEqual(['', 0]);
    await goBack();
    expect([store.drafts, said()]).toEqual([{}, undefined]);
  });

  it('열어만 보고 떠나면 아무 말도 하지 않는다', async () => {
    await cafe(data => (data.ways = ['배달앱', '카드'])); // 쓰는 칸의 차례를 바꾼 뒤에 전의 마감을 열어도 그렇다
    await tap('＋ 마감 적기');
    await goBack();
    await tap('7목', '고치기');
    await goBack();
    expect([store.drafts, said()]).toEqual([{}, undefined]);
  });
});

describe('마감 정산표', () => {
  it('고치면 다시 보내라고 하고, 되돌릴 수 있다', async () => {
    await cafe();
    await tap('7목', '고치기');
    type('현금으로 판 돈', '157000');
    expect(text()).toContain('1,000원 모자람');
    await tap('저장');
    expect([title(), said(), days()[5].cash, days()[5].at]).toEqual(['1월 7일 목요일마감 정산표', '고쳤습니다. 그림을 다시 보내세요.', 157000, '22:10']);
    await tap('되돌리기');
    expect(days()).toEqual(example.days.slice(0, -1));
  });

  it('그림으로 보내고, 저장하고, 글로 복사한다', async () => {
    await cafe();
    await tap('7목', '그림으로 보내기');
    expect(sent.files.map(({ name, type }) => [name, type])).toEqual([['보기카페 마감 1월 7일.png', 'image/png']]);
    sent.files = [];
    await tap('휴대폰에 저장');
    expect(sent.files).toHaveLength(1);
    await tap('글로 복사하기');
    expect(sent.copied).toContain('[보기카페] 1월 7일 목요일 마감 (박서준)\n매출 986,500원\n- 현금 156,000');
  });

  it('지우면 목록으로 가고, 되돌릴 수 있다', async () => {
    await cafe();
    await tap('6수', '이 마감 지우기');
    expect([title(), said(), lines().length]).toEqual(['마감 목록', '1월 6일 수요일 마감을 지웠습니다.', 5]);
    await tap('되돌리기');
    expect(days()).toEqual(example.days.slice(0, -1));
  });

  it('다른 창에서 지운 마감을 저장하면 다시 살리지 않는다', async () => {
    await cafe();
    await tap('7목', '고치기');
    store.change(data => data.days.pop());
    type('현금으로 판 돈', '1000');
    await tap('저장');
    expect([days().length, title()]).toEqual([5, '지워진 내용입니다']);
  });
});

describe('목록과 한 달 모음', () => {
  it('새것부터 보이고, 모자란 돈과 남은 돈을 말한다', async () => {
    await cafe();
    expect(text()).toContain('2027년 1월마감 6번›매출 합계6,438,500원모자란 돈 1,000원남은 돈 500원');
    expect(lines().slice(0, 4)).toEqual([
      '1월 7일 목요일, 매출 986,500원, 박서준, 맞음',
      '1월 6일 수요일, 매출 806,500원, 김하늘, 1,000원 모자람',
      '1월 5일 화요일, 매출 880,000원, 이민지, 맞음',
      '1월 4일 월요일, 매출 803,000원, 박서준, 500원 남음',
    ]);
    await tap('‹');
    expect(text()).toContain('2026년 12월마감 없음›이달에 적은 마감이 없습니다.');
    await tap('›');
    expect(lines()).toHaveLength(6);
  });

  it('하루에 두 번 마감했으면 시각도 보인다', async () => {
    await cafe(data => data.days.push({ ...data.days[5], id: 'day', at: '15:00', wrote: 6.5 }));
    expect(text()).toContain('7목매출 986,500원박서준 22:10맞음7목매출 986,500원박서준 15:00맞음');
  });

  it('한 달을 A4 로 보내고, 옆 달로 넘어간다', async () => {
    await cafe(data => data.days.unshift({ ...data.days[0], id: 'dec', day: '2026-12-30' }));
    await tap('1월 모음표 만들기', 'A4 PDF로 보내기');
    expect(sent.files.map(({ name, type }) => [name, type])).toEqual([['보기카페 마감 모음 2027년 1월.pdf', 'application/pdf']]);
    await tap('12월 모음');
    expect(title()).toBe('2026년 12월마감 모음');
    await tap('1월 모음');
    expect(title()).toBe('2027년 1월마감 모음');
    await goBack();
    expect(title()).toBe('마감 목록');
  });

  it('보던 달은 다른 화면에 다녀와도 그대로다', async () => {
    await cafe(data => data.days.unshift({ ...data.days[0], id: 'dec', day: '2026-12-30' }));
    await tap('‹', '30수');
    await goBack();
    expect(text()).toContain('2026년 12월마감 1번');
    await tap('›');
  });
});

describe('가게 이름과 결제 방법', () => {
  it('적는 대로 저장되고, 뺀 칸은 전에 적은 마감에 그대로 있다', async () => {
    await cafe();
    await tap('가게 이름과 결제 방법');
    type('가게 이름', '새카페');
    document.querySelector('.drop[aria-label="배달앱 빼기"]').click();
    expect([store.data.shop, store.data.ways, said()]).toEqual(['새카페', ['카드', '계좌이체'], '배달앱 칸을 뺐습니다. 전에 적은 마감에는 그대로 있습니다.']);
    await goBack();
    await tap('7목', '고치기');
    expect(box('배달앱').value).toBe('133,000');
    await goBack();
    await goBack();
    await tap('＋ 마감 적기');
    expect(row('배달앱')).toBeUndefined();
  });

  it('작은 글씨를 뺄 수 있고, 뺀 칸은 되돌릴 수 있다', async () => {
    await cafe();
    await tap('가게 이름과 결제 방법', '빼기');
    expect(store.data.foot).toBe(false);
    document.querySelector('.drop[aria-label="카드 빼기"]').click();
    await tap('되돌리기');
    expect(store.data.ways).toEqual(['카드', '계좌이체', '배달앱']);
  });
});
