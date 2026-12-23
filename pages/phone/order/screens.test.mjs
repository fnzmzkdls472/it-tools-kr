// 사장님이 누르는 대로 눌러 본다. 그리기와 보내기, 모양은 브라우저에서 따로 본다
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { replace } from '../core/ui.js';
import { example } from './example.js';
import { empty } from './model.js';
import { store } from './state.js';

vi.mock('../core/pdf.js', () => ({ print: plan => Promise.resolve({ pngs: plan({}).map(() => new Blob(['png'])), pdf: new Blob(['pdf']) }) }));
const sent = vi.hoisted(() => ({ result: 'sent', files: [], copied: '' }));
vi.mock('../core/send.js', async real => ({
  ...await real(),
  send: (files) => {
    sent.files = files;
    return Promise.resolve(sent.result);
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
const app = () => document.querySelector('#app');
const text = () => app().textContent.replaceAll('\u00A0', ' ');
const title = () => document.querySelector('.bar h1')?.textContent ?? '주문 목록';
const said = () => document.querySelector('.toast p')?.textContent;
const wrong = () => [...document.querySelectorAll('.wrong .hint, .wrongs')].map(el => el.textContent).filter(Boolean).join(' / ');
const seen = el => !el.closest('[hidden]') && !el.disabled;
// 단추의 글이나 그 앞부분으로 찾아 누른다. 고르는 칸은 화면에서처럼 위에 덮인 투명한 칸을 누른다
async function tap(...many) {
  for (const words of many) {
    const all = [...document.querySelectorAll('button, a.btn, .choice label')].filter(seen);
    const found = all.find(el => el.textContent.replaceAll('\u00A0', ' ') === words) ?? all.find(el => el.textContent.replaceAll('\u00A0', ' ').startsWith(words));
    if (!found) {
      throw new Error(`단추가 없습니다: ${words}\n${all.map(el => el.textContent).join(' | ')}`);
    }
    (found.querySelector('input') ?? found).click();
    await settle();
  }
}
const box = label => [...document.querySelectorAll('.field')].find(row => row.querySelector('label')?.textContent.startsWith(label)).querySelector('input, textarea');
function put(input, value) {
  input.focus();
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.blur();
}
const type = (label, value) => put(box(label), value);
const items = () => [...document.querySelectorAll('.item')];
function writeItem(nth, name, qty, unit, price) {
  const [a, b, c] = items()[nth].querySelectorAll('input');
  name !== undefined && put(a, name);
  qty !== undefined && put(b, qty);
  if (unit !== undefined) {
    const select = items()[nth].querySelector('select');
    select.value = unit;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }
  price !== undefined && put(c, price);
}
const day = name => [...document.querySelectorAll('.cal button')].find(el => el.getAttribute('aria-label').startsWith(name));
async function pick(name) {
  day(name).click();
  await settle();
}
async function goBack() {
  history.back();
  await settle();
}
const chips = nth => [...document.querySelectorAll('.known')][nth].textContent.replaceAll('\u00A0', ' ');
const lines = () => [...document.querySelectorAll('.order')].map(el => el.getAttribute('aria-label').replaceAll('\u00A0', ' '));
const orders = () => store.data.orders;

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-25T10:00:00'));
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  HTMLCanvasElement.prototype.getContext = () => fakeCanvas(); // 글자 너비를 재는 데 쓴다
  document.body.innerHTML = '<button data-start>바로 시작하기</button><div id="app"></div><div class="about"></div>';
  history.replaceState(null, '', '/phone/order-form');
  await import('./app.js');
});
afterAll(() => vi.useRealTimers());

beforeEach(async () => {
  store.change(data => Object.assign(data, empty()));
  Object.keys(store.drafts).forEach(name => store.setDraft(name, null));
  document.querySelector('.toast')?.remove();
  Object.assign(sent, { result: 'sent', files: [], copied: '' });
  await shop();
});
// 예시 떡집의 자료를 넣고 목록을 연다
async function shop(change = () => {}) {
  store.change((data) => {
    change(data);
  });
  replace('home');
  await settle();
}
function bakery(change) {
  return shop((data) => {
    Object.assign(data, structuredClone(example));
    change?.(data);
  });
}

describe('주문 적기', () => {
  it('처음 온 사람이 하나를 적으면 저장되고, 그 주문이 나온다', async () => {
    document.querySelector('[data-start]').click();
    await settle();
    expect([title(), items().length, day('1월 24일').disabled, day('1월 25일').disabled]).toEqual(['주문 적기', 1, true, false]);
    await pick('2월 5일');
    expect(text()).toContain('찾는 날2월 5일 (금) 11일 뒤');
    writeItem(0, '백설기', '1', '말', '80000');
    await tap('＋ 품목 더하기');
    writeItem(1, ' 꿀떡 ', '2', '되', '16,000');
    expect(items().map(el => el.querySelector('.times').textContent)).toEqual(['', '2되 × 16,000 = 32,000원']);
    type('손님 이름', '박서준');
    type('전화번호', '01000000002');
    type('받은 돈', '30000');
    type('부탁한 말', '낱개로 싸 주세요');
    expect(text()).toContain('합계112,000남은 돈82,000');
    await tap('저장');
    expect(orders()).toEqual([{
      id: expect.any(String),
      day: '2027-02-05',
      time: '',
      send: false,
      place: '',
      name: '박서준',
      phone: '010-0000-0002',
      items: [{ name: '백설기', qty: 1, unit: '말', price: 80000 }, { name: '꿀떡', qty: 2, unit: '되', price: 16000 }],
      fee: 0,
      got: 30000,
      memo: '낱개로 싸 주세요',
      given: '',
      told: '',
      wrote: '2027-01-25',
    }]);
    expect([title(), said()]).toEqual(['박서준주문', '2월 5일 금요일 주문을 적었습니다.']);
    expect(text()).toContain('2월 5일 금요일11일 뒤전화010-0000-0002부탁한 말낱개로 싸 주세요백설기 1말80,000꿀떡 2되32,000합계112,000받은 돈30,000남은 돈82,000');
    await tap('되돌리기');
    expect(orders()).toEqual([]);
  });

  it('빠진 것을 하나씩 짚어 준다', async () => {
    await tap('바로 시작하기', '저장');
    expect(wrong()).toBe('찾는 날을 고르세요.');
    await pick('1월 25일');
    expect(wrong()).toBe('');
    await tap('저장');
    expect(wrong()).toBe('품목을 하나는 적으세요.');
    writeItem(0, undefined, undefined, undefined, '1000');
    await tap('저장');
    expect(wrong()).toBe('품목 이름을 적으세요.');
    writeItem(0, '꿀떡', '0');
    await tap('저장');
    expect(wrong()).toBe('꿀떡: 수량을 숫자로 적으세요. 예: 3 또는 0.5');
    writeItem(0, '꿀떡', '2', undefined, '비쌈');
    await tap('저장');
    expect(wrong()).toBe('꿀떡: 값을 숫자로 적으세요. 아직 모르면 비워 두세요.');
    writeItem(0, '꿀떡', '99999', undefined, '99999');
    await tap('저장');
    expect(wrong()).toBe('꿀떡: 숫자가 너무 큽니다. 다시 보세요.');
    writeItem(0, '꿀떡', '2', undefined, '');
    await tap('저장');
    expect(wrong()).toBe('손님 이름이나 전화번호를 적으세요.');
    type('전화번호', '010-1234-567');
    expect(text()).toContain('010 번호는 숫자가 모두 11개입니다. 다시 보세요.');
    type('받은 돈', '조금');
    await tap('저장');
    expect(wrong()).toBe('숫자로 적으세요. 없으면 비워 두세요.');
    expect(orders()).toEqual([]);
    type('받은 돈', '');
    await tap('저장');
    expect(orders()).toMatchObject([{ day: '2027-01-25', phone: '010-1234-567', items: [{ name: '꿀떡', qty: 2, unit: '개', price: null }], got: 0 }]);
    expect(text()).not.toMatch(/합계|남은 돈/);
  });

  it('배달을 고르면 배달할 곳과 배달비가 나오고, 찾아가심으로 되돌리면 넣지 않는다', async () => {
    await tap('바로 시작하기');
    expect([box('배달할 곳'), box('배달비')].map(seen)).toEqual([false, false]);
    await pick('1월 26일');
    writeItem(0, '꽃바구니', '1', '개', '70000');
    type('손님 이름', '이하늘');
    await tap('배달');
    expect([box('배달할 곳'), box('배달비')].map(seen)).toEqual([true, true]);
    type('배달할 곳', '보기로 12, 받는 분 김민지');
    type('배달비', '5000');
    await tap('75,000원 다 받음', '저장');
    expect(orders()[0]).toMatchObject({ send: true, place: '보기로 12, 받는 분 김민지', fee: 5000, got: 75000 });
    expect(text()).toContain('배달보기로 12, 받는 분 김민지꽃바구니 1개70,000배달비5,000합계75,000받은 돈75,000남은 돈없음');
    await tap('고치기', '찾아가심', '저장');
    expect(orders()[0]).toMatchObject({ send: false, place: '', fee: 0, got: 75000 });
    expect(text()).toContain('더 받은 돈5,000');
  });

  it('전에 판 품목은 눌러서 넣고, 다시 누르면 하나씩 더해진다', async () => {
    await bakery();
    await tap('＋ 주문 적기');
    expect(items()).toHaveLength(0);
    expect(chips(0)).toBe('전에 판 품목입니다. 누를 때마다 하나씩 더해집니다.떡국떡 kg 7,000인절미 되 15,000꿀떡 되 16,000백설기 말 80,000');
    await tap('꿀떡', '꿀떡', '백설기', '꿀떡');
    expect(items().map(el => [...el.querySelectorAll('input, select')].map(({ value }) => value))).toEqual([['꿀떡', '3', '되', '16,000'], ['백설기', '1', '말', '80,000']]);
    // 이름을 적는 동안에는 맞는 것만 보이고, 누르면 그 줄이 채워진다
    await tap('＋ 품목 더하기');
    put(items()[2].querySelector('input'), '떡국');
    expect(chips(0)).toBe('전에 판 품목입니다. 누르면 채워집니다.떡국떡 kg 7,000');
    await tap('떡국떡');
    expect([...items()[2].querySelectorAll('input, select')].map(({ value }) => value)).toEqual(['떡국떡', '1', 'kg', '7,000']);
    items()[0].querySelector('button[aria-label="꿀떡 빼기"]').click();
    expect(items()).toHaveLength(2);
    const [less, more] = items()[1].querySelectorAll('.qty button');
    more.click();
    more.click();
    less.click();
    less.click();
    less.click(); // 1 아래로는 내려가지 않는다
    expect(items()[1].querySelector('.qty input').value).toBe('1');
  });

  it('이름을 끝까지 적었어도 누르면 단위와 값이 채워진다', async () => {
    await bakery();
    await tap('＋ 주문 적기', '＋ 품목 더하기');
    const row = nth => [...items()[nth].querySelectorAll('input, select')].map(({ value }) => value);
    writeItem(0, '꿀떡', '3', '개');
    expect(chips(0)).toBe('전에 판 품목입니다. 누르면 채워집니다.꿀떡 되 16,000');
    await tap('꿀떡');
    expect(row(0)).toEqual(['꿀떡', '3', '되', '16,000']);
    // 이름만 적고 값으로 넘어갔으면, 하나 더하지 않고 그 줄을 채운다. 그다음부터 하나씩 더한다
    await tap('＋ 품목 더하기');
    writeItem(1, '백설기', '2', '말', '');
    await tap('백설기');
    expect(row(1)).toEqual(['백설기', '2', '말', '80,000']);
    await tap('백설기');
    expect([items().length, row(1)]).toEqual([2, ['백설기', '3', '말', '80,000']]);
    // 적던 줄을 뺐으면, 누른 것은 새 줄에 들어간다
    await tap('＋ 품목 더하기');
    put(items()[2].querySelector('input'), '떡국');
    items()[2].querySelector('.drop').click();
    await tap('떡국떡');
    expect([items().length, row(2)]).toEqual([3, ['떡국떡', '1', 'kg', '7,000']]);
  });

  it('적다 만 사이에 날이 지났으면 날을 다시 고르게 하고, 먼 날은 달력을 그날에서 연다', async () => {
    await tap('바로 시작하기');
    await pick('1월 26일');
    type('손님 이름', '김민지');
    await goBack();
    vi.setSystemTime(new Date('2027-01-27T10:00:00'));
    await tap('바로 시작하기');
    expect([box('손님 이름').value, text().includes('날짜 고르기')]).toEqual(['김민지', true]);
    vi.setSystemTime(new Date('2027-01-25T10:00:00'));
    await tap('비우기');
    await bakery(data => (data.orders[0].day = '2027-04-01'));
    await tap('오전8:30김민지', '고치기', '4월 1일');
    expect([day('4월 1일').getAttribute('aria-pressed'), text().includes('2월~4월')]).toEqual(['true', true]);
  });

  it('없는 단위는 직접 적고, 다음부터 고를 수 있다', async () => {
    await tap('바로 시작하기');
    await pick('1월 25일');
    writeItem(0, '송편', '3', '');
    const unit = items()[0].querySelector('input[aria-label="단위"]');
    put(unit, '근');
    type('손님 이름', '김');
    await tap('저장');
    expect(orders()[0].items).toEqual([{ name: '송편', qty: 3, unit: '근', price: null }]);
    await tap('똑같이 새로 적기');
    expect([...items()[0].querySelectorAll('option')].slice(0, 2).map(el => el.textContent)).toEqual(['근', '개']);
  });

  it('전에 온 손님은 눌러서 채우고, 지난번과 똑같이 넣을 수 있다', async () => {
    await bakery();
    await tap('＋ 주문 적기');
    type('손님 이름', '김');
    expect(chips(1)).toBe('전에 온 손님입니다. 누르면 채워집니다.김민지 010-0000-0001');
    type('손님 이름', '');
    type('전화번호', '0003');
    await tap('가나유치원');
    expect([box('손님 이름').value, box('전화번호').value, box('배달할 곳').value]).toEqual(['가나유치원', '031-000-0003', '후문 급식실']);
    expect(text()).toContain('2월 5일에는 꿀떡 3되, 떡국떡 10kg 주문하셨습니다. 똑같이 넣기');
    await tap('똑같이 넣기');
    expect(items().map(el => el.querySelector('input').value)).toEqual(['꿀떡', '떡국떡']);
    await pick('2월 6일');
    await tap('저장');
    expect(orders()[4]).toMatchObject({ day: '2027-02-06', name: '가나유치원', send: false, place: '', got: 0, given: '', told: '' });
  });

  it('적다가 떠나도 이어서 적는다', async () => {
    await tap('바로 시작하기');
    await pick('1월 27일');
    writeItem(0, '꿀떡', '2', '되', '16000');
    type('손님 이름', '김민지');
    await goBack();
    expect(said()).toBe('저장하지 않았습니다. 적던 것은 남겨 두었습니다.');
    await tap('바로 시작하기');
    expect(text()).toContain('적다 만 것입니다. 비우기');
    expect([box('손님 이름').value, items()[0].querySelector('input').value, text().includes('1월 27일 (수) 모레')]).toEqual(['김민지', '꿀떡', true]);
    await tap('비우기');
    expect([box('손님 이름').value, items()[0].querySelector('input').value, text().includes('날짜 고르기')]).toEqual(['', '', true]);
    await goBack();
    expect(store.drafts).toEqual({});
  });
});

describe('목록', () => {
  it('날마다 모으고 그날 만들 것을 보인다', async () => {
    vi.setSystemTime(new Date('2027-02-05T06:00:00'));
    await bakery((data) => {
      data.orders[0].given = '2027-02-05';
      data.orders.push({ ...data.orders[1], id: 'e', day: '2027-02-03', name: '늦은 분' }, { ...data.orders[1], id: 'f', day: '2027-02-06', name: '내일 분' });
    });
    expect(text()).toContain('날이 지난 주문 아직 드리지 않았습니다2월3일늦은 분백설기 1말남은 돈50,000');
    expect(text()).toContain('오늘 2월 5일 금요일4건만들 것: 꿀떡 3되, 떡국떡 14kg, 백설기 1말, 인절미 2되');
    expect(text()).toContain('내일 2월 6일 토요일1건');
    expect(lines()).toEqual([
      '늦은 분, 2월 3일 수요일 오전 10시, 백설기 1말, 남은 돈 50,000원',
      '김민지, 드림, 2월 5일 금요일 오전 8시 30분, 꿀떡 2되, 인절미 1되, 남은 돈 27,000원',
      '박서준, 2월 5일 금요일 오전 10시, 백설기 1말, 남은 돈 50,000원',
      '가나유치원, 배달, 2월 5일 금요일 오전 11시, 꿀떡 3되, 떡국떡 10kg, 다 받음',
      '이하늘, 2월 5일 금요일 오후 3시 30분, 떡국떡 4kg, 인절미 2되, 남은 돈 58,000원',
      '내일 분, 2월 6일 토요일 오전 10시, 백설기 1말, 남은 돈 50,000원',
    ]);
    vi.setSystemTime(new Date('2027-01-25T10:00:00'));
  });

  it('하루를 열어 만들 것과 남은 돈을 보고 주문표를 뽑는다', async () => {
    await bakery();
    await tap('11일 뒤');
    expect(title()).toBe('2월 5일 금요일11일 뒤');
    expect(text()).toContain('만들 것꿀떡 2건5되떡국떡 2건14kg백설기1말인절미 2건3되주문 4건');
    expect(text()).toContain('남은 돈은 모두 135,000원입니다.');
    await tap('이날 주문표 뽑기', 'A4 PDF로 보내기');
    expect(sent.files.map(({ name, type }) => [name, type])).toEqual([['보기떡집 주문표 2월 5일.pdf', 'application/pdf']]);
    await tap('그림으로 보내기');
    expect(sent.files[0].name).toBe('보기떡집 주문표 2월 5일.png');
    await goBack();
    await tap('이날 주문 더하기');
    expect(text()).toContain('찾는 날2월 5일 (금) 11일 뒤이날 주문이 4건 더 있습니다.');
  });

  it('날이 지난 주문을 한 번에 드린 것으로 하고, 돈이 남은 것은 따로 모은다', async () => {
    vi.setSystemTime(new Date('2027-02-06T06:00:00'));
    await bakery();
    await tap('모두 드리기만 함');
    expect([said(), orders().map(({ given }) => given)]).toEqual(['4건을 드린 것으로 했습니다.', Array(4).fill('2027-02-05')]);
    expect(lines()).toEqual([]);
    await tap('드렸지만 돈이 남은 주문3건, 모두 135,000원');
    expect(lines().map(line => line.split(',')[0])).toEqual(['김민지', '박서준', '이하늘']);
    expect(text()).toContain('주문 3건135,000원');
    await goBack();
    await tap('되돌리기');
    expect(orders()).toEqual(example.orders);
    await tap('모두 드리고 돈도 받음');
    expect(orders().map(({ given, got }) => [given, got])).toEqual([['2027-02-05', 47000], ['2027-02-05', 80000], ['2027-02-05', 123000], ['2027-02-05', 58000]]);
    expect(text()).not.toContain('돈이 남은 주문');
    vi.setSystemTime(new Date('2027-01-25T10:00:00'));
  });

  it('주문이 아주 많으면 먼 날은 몇 건인지만 보이고, 주문표는 A4 그림 여러 장이 된다', async () => {
    const day = d => Array.from({ length: 90 }, (_, i) => ({ ...example.orders[i % 4], id: `${d}-${i}`, day: `2027-02-0${d}` }));
    await bakery(data => (data.orders = [...day(5), ...day(3), ...day(4)]));
    expect(lines()).toHaveLength(90);
    expect(text()).toMatch(/9일 뒤 2월 3일 수요일90건.*10일 뒤 2월 4일 목요일90건만들 것: [^건]*11일 뒤 2월 5일 금요일90건만들 것/);
    await tap('11일 뒤');
    expect(lines()).toHaveLength(90);
    await tap('이날 주문표 뽑기', '그림으로 보내기');
    expect(sent.files.length).toBeGreaterThan(4);
    expect(sent.files[1].name).toBe('보기떡집 주문표 2월 5일 2쪽.png');
  });

  it('달력에서 달을 넘기고, 이름으로 찾는다', async () => {
    await bakery();
    await tap('달력과 지난 주문');
    expect(text()).toContain('2027년 1월');
    expect(text()).toContain('주문 없음');
    await tap('›');
    expect(day('2월 5일').getAttribute('aria-label')).toBe('2월 5일 금요일, 주문 4건');
    expect(text()).toContain('주문 4건308,000원');
    type('찾기', '유치원');
    expect(lines()).toHaveLength(1);
    await tap('2월5일가나유치원');
    await goBack();
    expect([box('찾기').value, lines().length, text().includes('2027년 2월')]).toEqual(['유치원', 1, true]);
    type('찾기', '없는 분');
    expect(text()).toContain('찾는 주문이 없습니다.');
    type('찾기', '');
    await pick('2월 6일');
    expect(text()).toContain('이날 주문이 없습니다.');
  });

  it('1년이 넘은 주문은 한꺼번에 지울 수 있다', async () => {
    await bakery(data => data.orders.push({ ...data.orders[0], id: 'old', day: '2026-01-24' }, { ...data.orders[0], id: 'year', day: '2026-01-25' }));
    await tap('달력과 지난 주문', '1년 넘은 주문 지우기');
    expect([orders().length, said()]).toEqual([5, '1건을 지웠습니다.']);
    await tap('되돌리기');
    expect(orders()).toHaveLength(6);
  });
});

describe('주문 하나', () => {
  it('값을 적지 않은 품목이 있으면 다 받았다고 하지 않는다', async () => {
    await bakery((data) => {
      data.orders = [{ ...data.orders[1], name: '', got: 80000, items: [...data.orders[1].items, { name: '초', qty: 3, unit: '개', price: null }] }];
    });
    expect(lines()).toEqual(['010-0000-0002, 2월 5일 금요일 오전 10시, 백설기 1말, 초 3개, 값 빠짐']);
    await tap('오전10시010');
    expect(text()).toContain('값을 적지 않은 품목은 합계에 없습니다.');
    expect(document.querySelector('a[href^="tel:"]').getAttribute('href')).toBe('tel:01000000002'); // 이름이 없어도 눌러서 전화한다
  });

  it('남은 돈을 받고 드린 것으로 하고, 되돌린다', async () => {
    await bakery();
    await tap('오전10시박서준', '남은 돈 50,000원 받고 드렸습니다');
    expect(orders()[1]).toMatchObject({ got: 80000, given: '2027-01-25' });
    expect(text()).toContain('1월 25일에 드렸습니다. 아직 안 드린 것으로 하기');
    await tap('되돌리기');
    expect(orders()[1]).toMatchObject({ got: 30000, given: '' });
    await tap('드리기만 함');
    expect([orders()[1].given, said()]).toEqual(['2027-01-25', '드렸습니다. 남은 돈은 50,000원입니다.']);
    await tap('남은 돈 50,000원 받음');
    expect(orders()[1].got).toBe(80000);
    await tap('아직 안 드린 것으로 하기', '드렸습니다');
    expect(orders()[1].given).toBe('2027-01-25');
  });

  it('배달은 배달한 말로 적는다', async () => {
    await bakery();
    await tap('오전11시가나유치원', '배달했습니다');
    expect([said(), text().includes('1월 25일에 배달했습니다.')]).toEqual(['배달했습니다.', true]);
  });

  it('확인 그림을 보내면 보낸 날이 남고, 고치면 다시 보내라고 한다', async () => {
    await bakery();
    await tap('오전10시박서준', '확인 그림 보내기', '그림으로 보내기');
    expect(sent.files.map(({ name, type }) => [name, type])).toEqual([['보기떡집 주문 확인 박서준 2월 5일.png', 'image/png']]);
    expect(orders()[1].told).toBe('2027-01-25');
    await goBack();
    expect(text()).toContain('1월 25일에 보냈습니다. 안 보낸 것으로 하기');
    await tap('고치기', '저장'); // 고친 것이 없으면 그대로다
    expect([orders()[1].told, said()]).toEqual(['2027-01-25', '고쳤습니다.']);
    await tap('고치기');
    type('부탁한 말', '초도 넣어 주세요');
    await tap('저장');
    expect([orders()[1].told, said(), title()]).toEqual(['', '고쳤습니다. 손님에게 확인을 다시 보내세요.', '박서준주문']);
  });

  it('보내기를 닫으면 보낸 것으로 하지 않는다', async () => {
    sent.result = 'closed';
    await bakery();
    await tap('오전10시박서준', '확인 그림 보내기', '그림으로 보내기');
    expect(orders()[1].told).toBe('');
  });

  it('문자와 글로 보낸다', async () => {
    await bakery();
    await tap('오전10시박서준');
    const link = document.querySelector('a[href^="sms:"]');
    expect(link.getAttribute('href')).toMatch(/^sms:01000000002\?&body=/);
    expect(decodeURIComponent(link.getAttribute('href'))).toContain('[보기떡집] 주문 확인\n박서준 님\n찾으실 때: 2월 5일 금요일 오전 10시');
    link.addEventListener('click', event => event.preventDefault());
    link.click();
    expect(orders()[1].told).toBe('2027-01-25');
    await tap('확인 그림 보내기', '글로 복사하기');
    expect(sent.copied).toContain('남은 돈 50,000원');
  });

  it('유선 번호이거나 번호가 없으면 문자 단추가 없다', async () => {
    await bakery();
    await tap('오전11시가나유치원');
    expect(document.querySelector('a[href^="sms:"]')).toBeNull();
    expect(document.querySelector('a[href^="tel:"]').getAttribute('href')).toBe('tel:0310000003');
  });

  it('지우고 되돌린다', async () => {
    await bakery();
    await tap('오전10시박서준', '이 주문 지우기');
    expect([orders().map(({ id }) => id).join(''), said(), title()]).toEqual(['acd', '박서준 주문을 지웠습니다.', '주문 목록']);
    await tap('되돌리기');
    expect(orders().map(({ id }) => id).join('')).toBe('abcd');
  });
});

it('가게 정보는 적는 대로 저장된다', async () => {
  await bakery();
  await tap('가게 정보');
  type('전화', '0311234567');
  type('입금 계좌', '보기은행 000-0000');
  type('늘 넣을 말', '이 그림을 보여 주세요');
  await tap('빼기');
  expect(store.data.shop).toEqual({ name: '보기떡집', phone: '031-123-4567', account: '보기은행 000-0000', words: '이 그림을 보여 주세요', foot: false });
});

it('보관한 글을 다시 불러온다', async () => {
  await bakery();
  const kept = store.text();
  store.change(data => Object.assign(data, empty()));
  store.load(kept);
  expect(store.data).toEqual(example);
});
