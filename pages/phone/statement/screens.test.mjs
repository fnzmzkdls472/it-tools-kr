// 사장님이 누르는 대로 눌러 본다. 그리기와 보내기, 모양은 브라우저에서 따로 본다
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { replace } from '../core/ui.js';
import { newCustomer } from './model.js';
import { store } from './state.js';

vi.mock('../core/pdf.js', () => ({ print: () => Promise.resolve({ pngs: [], pdf: new Blob([]) }) }));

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
const text = () => document.querySelector('#app').textContent;
const title = () => document.querySelector('.bar h1')?.textContent ?? '목록';
const said = () => document.querySelector('.toast p')?.textContent;
const wrong = () => document.querySelector('.wrong .hint')?.textContent;
// 단추의 글이나 그 앞부분으로 찾아 누른다. 고르는 칸은 화면에서처럼 위에 덮인 투명한 칸을 누른다
async function tap(words) {
  const all = [...document.querySelectorAll('button, .choice label')];
  const found = all.find(el => el.textContent === words) ?? all.find(el => el.textContent.startsWith(words));
  (found.querySelector('input') ?? found).click();
  await settle();
}
const box = label => [...document.querySelectorAll('.field')].find(row => row.querySelector('label')?.textContent.startsWith(label)).querySelector('input, textarea');
function type(label, value) {
  const input = box(label);
  input.focus();
  for (let i = 0; i <= value.length; i++) { // 한 글자씩 적는다
    input.value = value.slice(0, i);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
}
async function goBack() {
  history.back();
  await settle();
}

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-22T10:00:00'));
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  document.body.innerHTML = '<button data-start>바로 시작하기</button><div id="app"></div>';
  await import('./app.js');
});
afterAll(() => vi.useRealTimers());

// 거래처 하나와 어제 납품 두 줄이 있는 채로, 그 거래처를 연다
async function shop() {
  const customer = newCustomer('바다횟집');
  const row = (id, item, price) => ({ id, who: customer.id, day: '2026-12-21', item, spec: '', qty: 2, price, free: true, memo: '' });
  store.change((data) => {
    data.customers = [customer];
    data.rows = [row('1', '대파', 2500), row('2', '양파', 18000)];
  });
  replace('customer', { who: customer.id });
  return customer.id;
}

beforeEach(() => {
  store.change((data) => {
    data.customers = [];
    data.rows = [];
  });
  Object.keys(store.drafts).forEach(name => store.setDraft(name, null));
  document.querySelector('.toast')?.remove();
  replace('home');
});

it('처음 온 사람이 거래처 이름을 적고 첫 납품을 적는다. 과세인지 고르지 않으면 저장하지 않는다', async () => {
  document.querySelector('[data-start]').click();
  await tap('다음');
  expect(wrong()).toBe('거래처 이름을 적으세요. 예: 가나카페');
  type('거래처', '바다횟집');
  await tap('다음');
  expect(title()).toBe('바다횟집 납품 적기');
  type('품목', '대파');
  type('수량', '3');
  type('단가', '2,500원');
  await tap('저장');
  expect([wrong(), store.data.rows.length]).toEqual(['과세인지 면세인지 고르세요.', 0]);
  await tap('면세');
  await tap('저장');
  expect([title(), said()]).toEqual(['바다횟집', '바다횟집에 대파 적었습니다.']);
  expect(store.data.rows).toMatchObject([{ day: '2026-12-22', item: '대파', qty: 3, price: 2500, free: true }]);
  await tap('되돌리기');
  expect(store.data.rows).toHaveLength(0);
  await goBack();
  expect(title()).toBe('목록');
});

it('지난달을 보다가 적어도 날짜는 오늘이고, 이어 적다가 품목을 안 적었으면 끝낸다', async () => {
  await shop();
  document.querySelector('[aria-label="한 달 전"]').click();
  expect(text()).toContain('2026년 11월');
  await tap('납품 적기');
  expect([box('날짜').value, text().includes('11월 것을 적으려면 날짜를 바꾸세요.')]).toEqual(['2026-12-22', true]);
  await tap('대파'); // 전에 쓴 품목을 누르면 나머지가 채워진다
  type('수량', '1');
  await tap('저장하고 하나 더');
  expect([title(), box('품목').value, text().includes('이날 적은 것이 1줄 있습니다. 합계 2,500원')]).toEqual(['바다횟집 납품 적기', '', true]);
  await tap('과세');
  await tap('끝내기');
  expect([title(), said(), text().includes('적다 만 것')]).toEqual(['바다횟집', '바다횟집에 모두 1줄 적었습니다.', false]);
  expect(text()).toContain('2026년 12월');
});

it('이어 적다가 되돌린 줄은 모두 몇 줄인지에 세지 않는다', async () => {
  await shop();
  await tap('납품 적기');
  await tap('대파');
  type('수량', '1');
  await tap('저장하고 하나 더');
  await tap('되돌리기');
  expect([store.data.rows.length, document.querySelector('[type=submit]').textContent]).toEqual([2, '저장']);
  await tap('대파');
  type('수량', '1');
  await tap('저장하고 하나 더');
  await tap('끝내기');
  expect([store.data.rows.length, said()]).toEqual([3, '바다횟집에 모두 1줄 적었습니다.']);
});

it('적다가 떠나도 남아 있고, 거래처 화면에서 이어 적는다', async () => {
  await shop();
  await tap('납품 적기');
  type('품목', '콜드브루');
  type('수량', '12');
  await goBack();
  expect(said()).toBe('저장하지 않았습니다. 적던 것은 남겨 두었습니다.');
  await tap('적다 만 것: 납품 콜드브루 12');
  expect([box('품목').value, box('수량').value]).toEqual(['콜드브루', '12']);
  await tap('비우기');
  expect(box('품목').value).toBe('');
  await goBack();
  expect(text()).not.toContain('적다 만 것');
});

it('있던 값을 그대로 다시 적은 것은 적다 만 것이 아니다', async () => {
  await shop();
  await tap('양파');
  type('단가', '18000'); // 18,000 이라고 적혀 있던 칸이다
  await goBack();
  expect([said(), text().includes('적다 만 것')]).toEqual([undefined, false]);
});

it('다른 거래처에 잘못 적은 줄을 옮긴다. 거래처만 바꾸고 떠나도 남아 있다', async () => {
  const who = await shop();
  const other = newCustomer('정든식당');
  store.change(data => data.customers.push(other));
  await tap('대파');
  const select = document.querySelector('.screen select');
  select.value = other.id;
  ['input', 'change'].forEach(name => select.dispatchEvent(new Event(name, { bubbles: true })));
  await goBack();
  expect([said(), store.data.rows[0].who]).toEqual(['저장하지 않았습니다. 적던 것은 남겨 두었습니다.', who]);
  await tap('적다 만 것: 고치기: 대파');
  expect(document.querySelector('.screen select').value).toBe(other.id);
  await tap('저장');
  expect([said(), store.data.rows[0].who]).toEqual(['정든식당에 대파 옮겨 적었습니다.', other.id]);
});

it('지난번과 똑같이 적을 때 단가를 고칠 수 있고, 오늘 이미 적은 품목은 비어 있다', async () => {
  const who = await shop();
  store.change(data => data.rows.push({ ...data.rows[0], id: '3', day: '2026-12-22' }));
  replace('customer', { who });
  await tap('지난번과 똑같이');
  const boxes = [...document.querySelectorAll('.again .field~.field input')];
  expect(boxes.map(input => input.value)).toEqual(['', '2,500', '2', '18,000']);
  expect(text()).toContain('오늘 이미 적은 것은 비워 두었습니다.');
  boxes[3].value = '19000';
  boxes[3].dispatchEvent(new Event('input', { bubbles: true }));
  await tap('저장');
  expect(store.data.rows.slice(3)).toMatchObject([{ day: '2026-12-22', item: '양파', qty: 2, price: 19000 }]);
});

it('처음 못 받은 돈은 18만원이라고 적어도 되고, 못 읽는 글이면 앞의 값으로 두고 알린다', async () => {
  await shop();
  await tap('전에 못 받은 돈이 있나요?');
  type('처음 못 받은 돈', '18만원');
  await goBack();
  expect([store.data.customers[0].first, said()]).toEqual([180000, undefined]);
  await tap('거래처 정보');
  type('처음 못 받은 돈', '18만원쯤');
  await goBack();
  expect([store.data.customers[0].first, said().startsWith('처음 못 받은 돈은 저장하지 않았습니다.')]).toEqual([180000, true]);
});

it('이번 달 납품이 없으면 열흘 동안만 지난달 명세서를 만들고, 그 뒤에는 이번 달 것을 만든다', async () => {
  const who = await shop();
  store.change(data => data.rows.forEach(row => (row.day = '2026-11-20')));
  const makes = () => [...document.querySelectorAll('button')].map(el => el.textContent).filter(words => words.includes('명세서 만들기'));
  vi.setSystemTime(new Date('2026-12-10T10:00:00'));
  replace('customer', { who });
  expect(makes()).toEqual(['11월 명세서 만들기']);
  vi.setSystemTime(new Date('2026-12-31T10:00:00'));
  replace('customer', { who });
  expect(makes()).toEqual(['명세서 만들기']);
  vi.setSystemTime(new Date('2026-12-22T10:00:00'));
});

it('거래처를 지우면 몇 줄이 함께 지워졌는지 알리고, 나중에도 되살릴 수 있다', async () => {
  await shop();
  await tap('거래처 정보');
  await tap('이 거래처 지우기');
  expect([said(), store.data.rows.length]).toEqual(['바다횟집 지웠습니다. 적은 것 2줄도 함께 지웠습니다.', 0]);
  await tap('닫기');
  replace('keep');
  await tap('바다횟집 되살리기');
  expect([store.data.customers.length, store.data.rows.length, text().includes('바다횟집 되살리기')]).toEqual([1, 2, false]);
});

it('적는 사이에 다른 창에서 거래처를 지웠으면 저장하지 않고 알린다', async () => {
  await shop();
  await tap('받은 돈 적기');
  type('받은 돈', '5000');
  store.change((data) => {
    data.customers = [];
    data.rows = [];
  });
  await tap('저장');
  expect([title(), store.data.rows.length]).toEqual(['지워진 내용입니다', 0]);
});
