// 사장님과 알바가 누르는 대로 눌러 본다. 그리기와 보내기, 모양은 브라우저에서 따로 본다
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { replace } from '../core/ui.js';
import { examples } from './example.js';
import { KINDS, MANY, TRADES, empty } from './model.js';
import { store, tidy } from './state.js';

const printed = vi.hoisted(() => ({ pages: 0 }));
vi.mock('../core/pdf.js', () => ({
  print: (plan) => {
    const { length } = plan({});
    printed.pages = length;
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
  copy: (text) => {
    sent.copied = text;
    return Promise.resolve(true);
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
const at = time => vi.setSystemTime(new Date(`2027-01-${time}`));
const plain = text => text.replaceAll('\u00A0', ' ');
const app = () => document.querySelector('#app');
const text = () => plain(app().textContent);
const title = () => plain(document.querySelector('.bar h1')?.textContent ?? '첫 화면');
const toast = () => plain(document.querySelector('.toast')?.textContent ?? '');
const wrong = () => [...document.querySelectorAll('.wrong .hint, .wrongs, .dock .minus')].map(el => plain(el.textContent)).filter(Boolean).join(' / ');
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
const input = label => [...document.querySelectorAll('.field')].filter(seen).find(row => row.querySelector('label, .label')?.textContent.startsWith(label)).querySelector('input, textarea');
const type = (label, value) => put(input(label), value);
async function goBack() {
  history.back();
  await settle();
}
const points = () => [...document.querySelectorAll('.point')];
const point = name => points().find(row => row.querySelector('.spot p').textContent.startsWith(name));
// ○, × 를 누르거나 숫자를 적는다
const mark = (name, sign) => point(name).querySelector({ '○': '.o', '×': '.x' }[sign]).click();
const degree = (name, value) => put(point(name).querySelector('.degree input'), value);
const all = sign => points().forEach(row => row.querySelector(sign === '○' ? '.o' : '.x').click());
const things = () => [...document.querySelectorAll('.thing')];
const names = () => things().map(row => row.querySelector('textarea').value);
const cards = () => [...document.querySelectorAll('.card')].map(card => plain(card.textContent));
const [lists, runs] = [() => store.data.lists, () => store.data.runs];
const last = many => many[many.length - 1];

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('requestAnimationFrame', run => run());
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  HTMLCanvasElement.prototype.getContext = () => fakeCanvas();
  document.body.innerHTML = '<button data-start>바로 시작하기</button><div id="app"></div><div class="about"><a href="/custom">맞춤 제작</a></div>';
  history.replaceState(null, '', '/phone/checklist');
  at('05T09:10:00');
  await import('./app.js');
});
afterAll(() => vi.useRealTimers());

async function open(data = {}) {
  store.change(now => Object.assign(now, empty(), structuredClone(data)), 0);
  replace('home');
  await settle();
}
beforeEach(async () => {
  at('05T09:10:00');
  Object.keys(store.drafts).forEach(name => store.setDraft(name, null));
  document.querySelector('.toast')?.remove();
  Object.assign(sent, { files: [], copied: '' });
  await open();
});
// 종류를 골라 점검표를 만든다
async function make(kind, shop = '보기식당') {
  await tap(lists().length ? '＋ 점검표 하나 더 만들기' : '점검표 만들기', kind);
  shop && !store.data.shop && type('가게 이름', shop);
  await tap('점검표 만들기');
}

describe('점검표 만들기', () => {
  it('처음 온 사람은 예시를 보고, 종류를 골라 만들면 목록에 나온다', async () => {
    expect(text()).toContain('예시입니다. 눌러 보세요');
    await tap(...Object.values(examples).map(([name]) => name));
    document.querySelector('[data-start]').click();
    await settle();
    expect(title()).toBe('점검표 만들기');
    Object.values(KINDS).forEach(({ pick }) => expect(has(pick)).toBe(true));
    await tap('화장실 청소');
    expect(names()).toEqual(KINDS.toilet.items);
    type('장소나 기계', ' 1층  손님 화장실 ');
    type('가게 이름', '보기식당');
    await tap('점검표 만들기');
    expect(title()).toBe('첫 화면');
    expect(cards()).toEqual(['화장실 청소 점검표1층 손님 화장실오늘은 아직 점검하지 않았습니다점검하기']);
    expect(lists()[0]).toMatchObject({ name: '화장실 청소 점검표', place: '1층 손님 화장실', lead: '', often: 'many', look: 'lines' });
    expect(store.data.shop).toBe('보기식당');
    expect(document.documentElement.classList.contains('used')).toBe(true);
    await tap('되돌리기');
    expect(lists()).toEqual([]);
    expect(title()).toBe('첫 화면');
  });

  it('점검할 것을 빼고, 더하고, 옮기고, 이름을 고친다', async () => {
    await tap('점검표 만들기', '화장실 청소', '3번 빼기', '3번을 위로', '＋ 점검할 것 넣기');
    put(last(things()).querySelector('textarea'), '  방향제  ');
    put(things()[0].querySelector('textarea'), '변기');
    await tap('＋ 점검할 것 넣기'); // 빈 줄은 빠진다
    await tap('점검표 만들기');
    expect(lists()[0].items.map(({ id, name }) => `${id} ${name}`)).toEqual(['1 변기', '4 쓰레기통', '2 세면대와 거울', '5 화장지', '6 비누와 손 닦는 종이', '7 냄새와 환기', '8 방향제']);
  });

  it('이름이나 점검할 것이 없으면 만들지 않는다. 온도의 범위가 틀려도 알려 준다', async () => {
    await tap('점검표 만들기', '빈 점검표에 직접 적기', '점검표 만들기');
    expect(wrong()).toBe('점검표 이름을 적으세요.');
    type('점검표 이름', '창고 점검표');
    await tap('점검표 만들기');
    expect(wrong()).toBe('점검할 것을 하나는 넣으세요.');
    await tap('＋ 점검할 것 넣기', '점검표 만들기');
    expect(wrong()).toBe('점검할 것을 하나는 적으세요.');
    await tap('＋ 온도나 숫자로 적는 것 넣기');
    const row = () => last(things());
    put(row().querySelector('textarea'), '와인 냉장고');
    const [low, high] = [() => row().querySelectorAll('.degree input')[0], () => row().querySelectorAll('.degree input')[1]];
    put(low(), '열');
    await tap('점검표 만들기');
    expect(wrong()).toBe('2번의 범위를 숫자로 적으세요.');
    put(low(), '20');
    put(high(), '12');
    await tap('점검표 만들기');
    expect(wrong()).toBe('2번의 범위를 다시 보세요. 낮은 값이 높은 값보다 큽니다.');
    put(low(), '8');
    expect(row().querySelector('summary').textContent).toBe('8~12℃');
    await tap('점검표 만들기');
    expect(lists()[0].items).toEqual([{ id: '2', name: '와인 냉장고', unit: '℃', low: 8, high: 12, since: '', gone: false }]);
  });

  it('흔한 온도를 눌러 넣고, 단위를 바꾸면 온도가 아닌 숫자도 적는다', async () => {
    await tap('점검표 만들기', '빈 점검표에 직접 적기');
    type('점검표 이름', '기계실');
    await tap('＋ 온도나 숫자로 적는 것 넣기', '냉동 -18℃ 이하');
    put(things()[0].querySelector('textarea'), '냉동고');
    expect(things()[0].querySelector('summary').textContent).toBe('-18℃ 이하');
    await tap('＋ 온도나 숫자로 적는 것 넣기');
    put(things()[1].querySelector('textarea'), '물 압력');
    put(things()[1].querySelector('.ends > input'), 'bar');
    expect([...things()[1].querySelectorAll('.degree .sign')].every(el => el.hidden)).toBe(true); // 온도가 아니면 '영하' 가 없다
    await tap('점검표 만들기');
    expect(lists()[0].items.map(({ unit, low, high }) => [unit, low, high])).toEqual([['℃', null, -18], ['bar', null, null]]);
  });

  it(`한 점검표에 ${MANY.items}가지까지 적는다`, async () => {
    await tap('점검표 만들기', '빈 점검표에 직접 적기');
    for (let i = 0; i < MANY.items; i++) {
      await tap('＋ 점검할 것 넣기');
      put(last(things()).querySelector('textarea'), `것 ${i}`);
    }
    await tap('＋ 점검할 것 넣기');
    expect(things().length).toBe(MANY.items);
    expect(wrong()).toContain(`${MANY.items}가지까지`);
  });

  it('적다 나가면 남아 있고, 처음 것으로 되돌릴 수 있다', async () => {
    await tap('점검표 만들기', '화장실 청소', '1번 빼기');
    await goBack();
    expect(toast()).toContain('적던 것은 남겨 두었습니다');
    await tap('화장실 청소');
    expect(names().length).toBe(6);
    await tap('처음 것으로');
    expect(names().length).toBe(7);
    expect(has('처음 것으로')).toBe(false);
  });
});

describe('점검하기', () => {
  it('하나씩 누르고, 이상이 있으면 어떻게 했는지 적고, 결과를 글로 복사한다', async () => {
    await make('화장실 청소');
    await tap('점검하기', '다 봤습니다');
    expect(wrong()).toBe('하나씩 보고 ○ 나 × 를 누르세요.');
    all('○');
    mark('바닥 물기', '×');
    expect(point('바닥 물기').querySelector('.why').hidden).toBe(false);
    expect(point('화장지').querySelector('.why').hidden).toBe(true);
    expect(text()).toContain('7개 가운데 7개를 봤습니다, 이상 1개');
    await tap('다 봤습니다');
    expect(wrong()).toBe('점검한 사람을 적으세요.');
    type('점검한 사람', '이하늘');
    await tap('다 봤습니다');
    expect(wrong()).toBe('어떻게 했는지 적지 않은 것이 1개 있습니다.');
    await tap('바로 고쳤습니다', '다 봤습니다');
    expect(title()).toBe('화장실 청소 점검표1월 5일 화요일');
    expect(text()).toContain('이상 1개09:10, 이하늘');
    expect(runs()).toEqual([{ id: expect.any(String), list: lists()[0].id, day: '2027-01-05', at: '09:10', who: '이하늘', marks: { 1: 'o', 2: 'o', 3: 'x', 4: 'o', 5: 'o', 6: 'o', 7: 'o' }, says: { 3: '바로 고쳤습니다' }, memo: '', wrote: '2027-01-05' }]);
    await tap('알리는 글 복사하기');
    expect(sent.copied).toBe('[보기식당] 화장실 청소 점검표\n1월 5일 화요일 09:10, 이하늘\n7개를 모두 보았습니다. 이상 있는 것:\n× 바닥 물기: 바로 고쳤습니다');
    await goBack();
    expect(cards()[0]).toContain('오늘 1번, 마지막 09:10 이하늘, 이상 1개');
    at('05T14:00:00');
    await tap('점검하기');
    expect(input('점검한 사람').value).toBe('이하늘'); // 한 사람만 하던 것이면 이름이 들어 있다
  });

  it('안 본 것이 있으면 한 번 알리고, 그래도 누르면 빈칸으로 저장한다', async () => {
    await make('화장실 청소');
    await tap('점검하기');
    mark('변기', '○');
    type('점검한 사람', '이하늘');
    await tap('다 봤습니다');
    expect(wrong()).toBe('안 본 것이 6개 있습니다.');
    expect(document.querySelectorAll('.point.yet').length).toBe(6);
    await tap('빈칸으로 두고 저장'); // 너무 빨리 두 번 누른 것은 넘긴다
    expect(runs()).toEqual([]);
    at('05T09:10:02');
    await tap('빈칸으로 두고 저장');
    expect(runs()[0].marks).toEqual({ 1: 'o' });
    expect(text()).toContain('이상 없음, 안 본 것 6개');
  });

  it('알린 다음에 하나를 더 누르면 처음부터 다시 센다', async () => {
    await make('화장실 청소');
    await tap('점검하기');
    mark('변기', '○');
    type('점검한 사람', '이하늘');
    await tap('다 봤습니다');
    at('05T09:10:05');
    mark('세면대', '○');
    expect(point('세면대').matches('.yet')).toBe(false);
    expect(has('빈칸으로 두고 저장')).toBe(false);
    await tap('다 봤습니다');
    expect(runs()).toEqual([]);
    expect(wrong()).toBe('안 본 것이 5개 있습니다.');
    at('05T09:10:10');
    type('점검한 사람', '이하늘과 박바다');
    await tap('다 봤습니다');
    expect(runs()).toEqual([]);
  });

  it('온도는 숫자로 적고, 냉동고는 영하로 읽고, 벗어나면 이상이다', async () => {
    await make('냉장고 온도');
    await tap('점검하기');
    degree('냉장고 1', '4');
    degree('냉장고 2', '12.5');
    degree('냉동고', '19,5');
    type('점검한 사람', '김보기');
    await tap('다 봤습니다');
    expect(wrong()).toBe('냉동고: 숫자로 적으세요. 예: 3.5');
    degree('냉동고', '-19.5'); // 자판에 빼기가 있는 휴대폰
    expect(text()).toContain('3개 가운데 3개를 봤습니다, 이상 1개');
    await new Promise(resolve => setTimeout(resolve, 700)); // 숫자를 다 적을 때까지 기다렸다가 묻는다
    type('어떻게 했나', '문을 닫음');
    await tap('다 봤습니다');
    expect(runs()[0]).toMatchObject({ marks: { 1: 4, 2: 12.5, 3: -19.5 }, says: { 2: '문을 닫음' } });
  });

  it('영하 단추로 냉장고의 영하도 적는다', async () => {
    await make('냉장고 온도');
    await tap('점검하기');
    const sign = point('냉장고 1').querySelector('.sign');
    expect(sign.getAttribute('aria-pressed')).toBe('false');
    sign.click();
    degree('냉장고 1', '2');
    expect(text()).toContain('이상 1개');
    expect(point('냉동고').querySelector('.sign').getAttribute('aria-pressed')).toBe('true');
  });

  it('하루 한 번이면 오늘 것을 다시 보고 고친다. 고치기 전의 것으로 되돌릴 수 있다', async () => {
    await make('냉장고 온도');
    await tap('점검하기');
    ['냉장고 1', '냉장고 2'].forEach(name => degree(name, '4'));
    degree('냉동고', '20');
    type('점검한 사람', '김보기');
    await tap('다 봤습니다');
    await goBack();
    expect(has('점검하기')).toBe(false);
    at('07T09:00:00');
    replace('home');
    await settle();
    expect(has('점검하기')).toBe(true);
    await tap('냉장고·냉동고 온도 점검표', '5○', '고치기');
    degree('냉장고 2', '5');
    type('남길 말', '문고무를 닦음');
    await tap('저장');
    expect(runs()[0]).toMatchObject({ day: '2027-01-05', at: '09:10', marks: { 1: 4, 2: 5, 3: -20 }, memo: '문고무를 닦음', wrote: '2027-01-07' });
    expect(text()).toContain('1월 7일에 적거나 고침');
    await tap('되돌리기');
    expect(runs()[0]).toMatchObject({ marks: { 1: 4, 2: 4, 3: -20 }, memo: '', wrote: '2027-01-05' });
  });

  it('달력에서 지난날을 누르면 그날 것으로 적고, 시각은 비워 둔다', async () => {
    await make('매장 오픈');
    await tap('매장 오픈 체크리스트', '1월 4일 월요일, 점검하지 않음');
    expect(title()).toBe('매장 오픈 체크리스트1월 4일 월요일');
    all('○');
    type('점검한 사람', '김보기');
    await tap('다 봤습니다');
    expect(runs()[0]).toMatchObject({ day: '2027-01-04', at: '', wrote: '2027-01-05' });
    await goBack();
    expect(has('4○')).toBe(true);
    expect([...document.querySelectorAll('.cal button')].filter(el => el.disabled).length).toBe(26); // 아직 오지 않은 날
  });

  it('밤 12시를 넘겨 닫으면 전날 것으로 적는다', async () => {
    await make('매장 마감');
    at('06T01:20:00');
    replace('home');
    await settle();
    expect(cards()[0]).toContain('1월 5일 것은 아직 점검하지 않았습니다');
    await tap('점검하기');
    expect(title()).toBe('매장 마감 체크리스트1월 5일 화요일');
    all('○');
    type('점검한 사람', '김보기');
    await tap('다 봤습니다');
    expect(runs()[0]).toMatchObject({ day: '2027-01-05', at: '01:20', wrote: '2027-01-05' });
    expect(text()).not.toContain('적거나 고침');
  });

  it('가끔 하는 점검은 날짜를 고르고, 오지 않은 날은 안 된다', async () => {
    await make('소화기와 비상구');
    await tap('점검하기');
    all('○');
    type('점검한 사람', '김보기');
    type('날짜', '2027-01-09');
    await tap('다 봤습니다');
    expect(wrong()).toBe('아직 오지 않은 날입니다.');
    type('날짜', '2027-01-02');
    await tap('다 봤습니다');
    expect(runs()[0]).toMatchObject({ day: '2027-01-02', at: '' });
    await goBack();
    expect(cards()[0]).toContain('1월 2일 김보기, 이상 없음');
  });

  it('점검하다 나가면 그날 안에는 이어서 하고, 일주일이 지나면 치운다', async () => {
    await make('화장실 청소');
    await tap('점검하기');
    mark('변기', '○');
    await goBack();
    await tap('이어서 점검하기');
    expect(text()).toContain('7개 가운데 1개를 봤습니다');
    await goBack();
    at('06T09:00:00');
    replace('home');
    await settle();
    expect(has('이어서 점검하기')).toBe(false); // 어제 하다 만 것이 오늘 것에 섞이지 않는다
    tidy('2027-01-12');
    expect(Object.keys(store.drafts).length).toBe(1);
    tidy('2027-01-13');
    expect(Object.keys(store.drafts)).toEqual([]);
  });

  it('지운 점검과 점검표는 되돌릴 수 있다', async () => {
    await make('화장실 청소');
    await tap('점검하기');
    all('○');
    type('점검한 사람', '이하늘');
    await tap('다 봤습니다', '이 점검 지우기');
    expect(runs()).toEqual([]);
    await tap('되돌리기');
    expect(runs().length).toBe(1);
    await tap('화장실 청소 점검표', '이 점검표 지우기');
    expect([lists().length, runs().length]).toEqual([0, 0]);
    await tap('되돌리기');
    expect([lists().length, runs().length]).toEqual([1, 1]);
  });
});

describe('점검할 것 고치기', () => {
  it('뺀 것과 더한 것 때문에 지난 점검이 달라지지 않는다', async () => {
    await make('냉장고 온도');
    await tap('점검하기');
    ['냉장고 1', '냉장고 2'].forEach(name => degree(name, '4'));
    degree('냉동고', '20');
    type('점검한 사람', '김보기');
    await tap('다 봤습니다');
    await goBack();
    at('07T09:00:00');
    await tap('냉장고·냉동고 온도 점검표', '점검할 것 고치기', '2번 빼기', '＋ 점검할 것 넣기');
    put(last(things()).querySelector('textarea'), '문고무');
    await tap('저장');
    expect(title()).toBe('냉장고·냉동고 온도 점검표');
    expect(has('5○')).toBe(true);
    expect(lists()[0].items.map(({ id, name, since, gone }) => [id, name, since, gone])).toEqual([['1', '냉장고 1', '', false], ['3', '냉동고', '', false], ['4', '문고무', '2027-01-07', false], ['2', '냉장고 2', '', true]]);
    await tap('점검하기');
    expect(points().map(row => row.querySelector('.spot p').textContent)).toEqual(['냉장고 10~10℃', '냉동고-18℃ 이하', '문고무']);
  });

  it('하루 여러 번으로 바꾸면 표 모양을 고르는 칸이 없어지고 한 줄씩 놓는다', async () => {
    await make('냉장고 온도');
    await tap('냉장고·냉동고 온도 점검표', '점검할 것 고치기', '하루 여러 번');
    expect(has('달력처럼')).toBe(false);
    await tap('저장');
    expect(lists()[0]).toMatchObject({ often: 'many', look: 'lines' });
  });
});

describe('종이로 뽑기', () => {
  it('한 달 표를 PDF로 보낸다. 그림이 나오는 화면만 주소가 다르다', async () => {
    const [, one] = examples.fridge;
    await open({ shop: one.shop, lists: [one.list], runs: one.runs });
    await tap('냉장고·냉동고 온도 점검표', '1월 표 보기');
    expect(location.pathname).toBe('/phone/checklist/sheet');
    expect(text()).toContain(`${one.runs.length}번 점검`);
    await tap('PDF로 보내기');
    expect(sent.files.map(({ name }) => name)).toEqual(['보기식당 냉장고·냉동고 온도 점검표 2027-01.pdf']);
    await tap('앞의 달');
    expect(text()).toContain('2026년 12월에는 점검한 것이 없습니다.');
    await tap('빈 표로 뽑기');
    expect(title()).toBe('냉장고·냉동고 온도 점검표빈 표');
    expect(printed.pages).toBe(1);
  });

  it('저장하지 않고 빈 표만 뽑고, 마음에 들면 휴대폰에 저장한다', async () => {
    await tap('종이에 뽑을 빈 표 만들기', '커피 자판기, 무인카페');
    expect(text()).toContain('식품위생법 시행규칙 별표 17');
    type('장소나 기계', '1번 기계');
    type('가게 이름', '보기무인카페');
    await tap('빈 표 보기');
    expect(lists()).toEqual([]);
    await tap('열두 달');
    expect(printed.pages).toBe(12);
    await tap('휴대폰에 저장');
    expect(sent.files.map(({ name }) => name)).toEqual(['자동판매기 점검표 1번 기계 빈 표 2027-01부터 12달.pdf']);
    await tap('비우기');
    expect([printed.pages, has('열두 달')]).toEqual([1, false]);
    await goBack();
    expect(input('장소나 기계').value).toBe('1번 기계'); // 돌아가면 적던 것이 그대로 있다
    await tap('빈 표 보기', '종이 대신 휴대폰에서 점검하기');
    expect(title()).toBe('첫 화면');
    expect(lists()).toMatchObject([{ name: '자동판매기 점검표', place: '1번 기계', look: 'lines' }]);
    expect([store.data.shop, Object.keys(store.drafts)]).toEqual(['보기무인카페', []]);
  });

  it('가끔 하는 것의 빈 표는 한 해가 한 장이다', async () => {
    await tap('종이에 뽑을 빈 표 만들기', '소화기와 비상구', '빈 표 보기');
    expect(text()).toContain('2027년');
    expect(has('열두 달')).toBe(false);
    expect(printed.pages).toBe(1);
  });

  it('지난달 것을 지우고 되돌린다', async () => {
    const [, one] = examples.fridge;
    await open({ shop: one.shop, lists: [one.list], runs: one.runs });
    vi.setSystemTime(new Date('2027-02-03T09:00:00'));
    replace('home');
    await settle();
    await tap('냉장고·냉동고 온도 점검표', '앞의 달', '1월 표 보기', '2027년 1월 점검 지우기', `점검 ${one.runs.length}번 지우기`);
    expect(runs()).toEqual([]);
    await tap('되돌리기');
    expect(runs().length).toBe(one.runs.length);
  });
});

describe('업종에 맞춘 것', () => {
  it('업종을 바꾸면 점검할 것과 이름이 그 업종 것으로 바뀐다', async () => {
    await tap('점검표 만들기', '매장 마감');
    const any = names();
    expect(any).toEqual(KINDS.close.items);
    await tap('음식점');
    expect([names(), input('점검표 이름').value]).toEqual([TRADES.close.food[1], '음식점 마감 체크리스트']);
    await tap('아무 가게나');
    expect([names(), input('점검표 이름').value]).toEqual([any, '매장 마감 체크리스트']);
    await tap('미용실·네일숍');
    await tap('점검표 만들기');
    expect(lists().map(({ name, items }) => [name, items.length])).toEqual([['미용실·네일숍 마감 체크리스트', TRADES.close.hair[1].length]]);
  });

  it('업종이 없는 종류에는 고르는 칸이 없다', async () => {
    await tap('점검표 만들기', '화장실 청소');
    expect(has('아무 가게나')).toBe(false);
  });
});

describe('나머지 화면', () => {
  it('가게 이름은 적는 대로 저장되고, 보관한 글로 다시 불러온다', async () => {
    await make('화장실 청소');
    await tap('가게 이름');
    type('가게 이름', '새보기식당');
    await tap('빼기');
    expect([store.data.shop, store.data.foot]).toEqual(['새보기식당', false]);
    await goBack();
    await tap('적은 것 보관하기', '적은 것 복사하기');
    const kept = sent.copied;
    expect(kept).toContain('too-liz.com 휴대폰 점검표');
    await open();
    await tap('전에 쓰던 자료 불러오기');
    put(document.querySelector('textarea'), kept);
    await settle();
    expect([title(), store.data.shop, lists().length]).toEqual(['첫 화면', '새보기식당', 1]);
    expect(toast()).toContain('점검표 1개를 불러왔습니다.');
  });

  it('없는 점검표나 점검을 열면 처음으로 가는 길을 준다', async () => {
    for (const [name, params] of [['past', { id: 'x' }], ['check', { list: 'x' }], ['seen', { id: 'x' }], ['edit', { id: 'x' }], ['paper', {}]]) {
      replace(name, params);
      await settle();
      expect(text()).toMatch(/없습니다|지워졌/);
    }
  });

  it('안내 글에서 종류를 붙여 열면 그 점검표를 만드는 화면이 나온다', async () => {
    vi.resetModules();
    document.body.innerHTML = '<button data-start>바로 시작하기</button><div id="app"></div><div class="about"></div>';
    history.replaceState(null, '', '/phone/checklist#vending');
    await import('./app.js');
    await settle();
    expect(title()).toBe('커피 자판기, 무인카페');
    expect(names()).toEqual(KINDS.vending.items);
  });

  it.each([['#open-cafe', '카페 오픈 체크리스트', TRADES.open.cafe[1]], ['#unmanned-study', '스터디카페 점검표', TRADES.unmanned.study[1]], ['#open-constructor', '매장 오픈 체크리스트', KINDS.open.items]])('안내 글에서 업종까지 붙여 열어도 된다: %s', async (hash, name, items) => {
    vi.resetModules();
    document.body.innerHTML = '<button data-start>바로 시작하기</button><div id="app"></div><div class="about"></div>';
    history.replaceState(null, '', `/phone/checklist${hash}`);
    await import('./app.js');
    await settle();
    expect([input('점검표 이름').value, names()]).toEqual([name, items]);
  });
});
