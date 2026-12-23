// 현장 반장과 가게 주인이 누르는 대로 눌러 본다. 그리기와 보내기, 모양은 브라우저에서 따로 본다
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { replace } from '../core/ui.js';
import { crew, diner, sheet as kitchen } from './example.js';
import { GRADES, TRADES, empty } from './model.js';
import { srcOf } from './photos.js';
import { store, tidy } from './state.js';

vi.mock('../core/pdf.js', () => ({ print: plan => Promise.resolve({ pngs: plan({}).map(() => new Blob(['png'])), pdf: new Blob(['pdf']) }) }));
vi.mock('../form/photo.js', () => ({
  shrink: file => Promise.resolve(`data:image/jpeg,${file.name}`),
  loadImage: src => (src ? Promise.resolve({ src, width: 4, height: 3 }) : Promise.reject(new Error('없음'))),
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
const said = () => plain(document.querySelector('.toast p')?.textContent ?? '');
const wrong = () => [...document.querySelectorAll('.wrong .hint, .wrongs')].map(el => el.textContent).filter(Boolean).join(' / ');
const seen = el => !el.closest('[hidden]') && !el.disabled;
// 단추의 글이나 그 앞부분으로 찾아 누른다
const buttons = () => [...document.querySelectorAll('button, .choice label, summary')].filter(seen);
async function tap(...many) {
  for (const words of many) {
    const all = buttons();
    const found = all.find(el => plain(el.textContent) === words) ?? all.find(el => plain(el.textContent).startsWith(words));
    if (!found) {
      throw new Error(`단추가 없습니다: ${words}\n${all.map(el => el.textContent).join(' | ')}`);
    }
    (found.querySelector('input') ?? found).click();
    await settle();
  }
}
const has = words => buttons().some(el => plain(el.textContent).startsWith(words));
const input = label => [...document.querySelectorAll('.field')].filter(seen).find(row => row.querySelector('label, .label')?.textContent.startsWith(label)).querySelector('input, textarea');
function type(label, value) {
  const el = input(label);
  el.focus();
  el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.blur();
}
async function goBack() {
  history.back();
  await settle();
}
// 고르는 줄: 눌려 있는지
const pressed = () => [...document.querySelectorAll('.toggles [aria-pressed=true] b')].map(el => plain(el.textContent));
const risks = () => [...document.querySelectorAll('.risk')].map(row => [...row.querySelectorAll('textarea')].map(({ value }) => value));
const crowd = () => [...document.querySelectorAll('.crowd button')].map(el => plain(el.textContent)).join(' ');
const board = (points = [[40, 40], [120, 60], [100, 150], [220, 160]]) => {
  const pad = document.querySelector('.board svg');
  pad.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 200 });
  pad.setPointerCapture = () => {};
  const put = (name, [x, y]) => pad.dispatchEvent(Object.assign(new Event(name, { cancelable: true }), { pointerId: 1, clientX: x, clientY: y }));
  put('pointerdown', points[0]);
  points.slice(1).forEach(point => put('pointermove', point));
  put('pointerup', points[points.length - 1]);
};
async function sign(...names) {
  for (const name of names) {
    await tap(name);
    board();
    await tap('서명 넣기');
  }
}
const [meets, sheets] = [() => store.data.meets, () => store.data.sheets];
const last = list => list[list.length - 1];
const signed = meet => meet.people.filter(({ ink }) => ink).map(({ name }) => name).join(' ');

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('requestAnimationFrame', run => run());
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  HTMLCanvasElement.prototype.getContext = () => fakeCanvas();
  document.body.innerHTML = '<button data-start>바로 시작하기</button><div id="app" data-main="meet"></div><div class="about"><a href="/custom">맞춤 제작</a></div>';
  history.replaceState(null, '', '/phone/tbm-log');
  at('05T07:30:00');
  await import('./app.js');
});
afterAll(() => vi.useRealTimers());

// 어느 쪽에서 열었는지(meet, risk)와 적어 둔 것으로 첫 화면을 연다
async function open(main = 'meet', data = {}) {
  app().dataset.main = main;
  store.change(now => Object.assign(now, empty(), structuredClone(data)), 0);
  replace('home');
  await settle();
}
beforeEach(async () => {
  at('05T07:30:00');
  Object.keys(store.drafts).forEach(name => store.setDraft(name, null));
  document.querySelector('.toast')?.remove();
  Object.assign(sent, { files: [], copied: '' });
  await open();
});
// 회의 하나를 적는다
async function hold({ work = '천장 석고보드 붙이기', risk = '이동식 사다리에서 떨어짐', names = '김보기, 이하늘, 박바다', end = '서명 없이 끝내기', until = '05T07:41:00' } = {}) {
  await tap(meets().length ? '＋ 회의 하나 더 하기' : '바로 시작하기');
  type('오늘 할 일', work);
  await tap(risk);
  type('사람 더하기', names);
  at(until);
  await tap(end);
}

describe('작업 전 안전회의', () => {
  it('빠진 것을 차례로 알리고, 시작과 끝의 시각이 저절로 들어간다', async () => {
    expect(text()).toContain('예시입니다. 눌러 보세요');
    document.querySelector('[data-start]').click();
    await settle();
    await tap('회의 끝내고 서명받기');
    expect(wrong()).toBe('오늘 무슨 일을 하는지 적으세요.');
    type('오늘 할 일', '천장 석고보드 붙이기');
    await tap('회의 끝내고 서명받기');
    expect(wrong()).toBe('조심할 것을 하나는 적거나 아래에서 고르세요.');
    await tap('이동식 사다리에서 떨어짐', '회의 끝내고 서명받기');
    expect(wrong()).toBe('모인 사람을 한 명은 적으세요.');
    type('사람 더하기', '김보기, 이하늘'); // ＋ 를 누르지 않아도 들어간다
    at('05T07:41:00');
    await tap('회의 끝내고 서명받기');
    expect(title()).toBe('서명받기1월 5일 화요일');
    const [meet] = meets();
    expect([meet.day, meet.from, meet.to, meet.work, meet.wrote]).toEqual(['2027-01-05', '07:30', '07:41', '천장 석고보드 붙이기', '2027-01-05']);
    expect(meet.risks).toEqual([{ what: '이동식 사다리에서 떨어짐', how: expect.stringContaining('다른 사람이 잡아 주기') }]);
    expect(meet.people).toEqual([{ name: '김보기', here: true, ink: null }, { name: '이하늘', here: true, ink: null }]);
  });

  it('예시를 눌러 넣고 빼며, 직접 적은 것과 함께 열 가지까지 들어간다', async () => {
    await tap('바로 시작하기', '이동식 사다리에서 떨어짐', '전기가 흐르는 선을 만지다 감전됨');
    expect(risks().map(([what]) => what)).toEqual(['이동식 사다리에서 떨어짐', '전기가 흐르는 선을 만지다 감전됨']);
    expect(pressed()).toEqual(['이동식 사다리에서 떨어짐', '전기가 흐르는 선을 만지다 감전됨']);
    await tap('이동식 사다리에서 떨어짐');
    expect(risks().length).toBe(1);
    await tap('＋ 직접 적기');
    const [what, how] = last([...document.querySelectorAll('.risk')]).querySelectorAll('textarea');
    how.value = '띠를 붙임';
    how.dispatchEvent(new Event('input', { bubbles: true }));
    type('오늘 할 일', '문틀 달기');
    await tap('회의 끝내고 서명받기');
    expect(wrong()).toBe('무엇을 조심할지 적으세요.');
    what.value = '문틀에 부딪힘';
    what.dispatchEvent(new Event('input', { bubbles: true }));
    for (let i = 0; i < 8; i++) {
      await tap('＋ 직접 적기');
    }
    await tap('＋ 직접 적기');
    expect(wrong()).toBe('한 번에 10가지까지 적습니다.');
    document.querySelector('.risk button').click();
    expect(risks()[0]).toEqual(['문틀에 부딪힘', '띠를 붙임']);
  });

  it('이름을 쉼표로 적고, 못 온 사람을 누르고, 명단에서 뺀다', async () => {
    await tap('바로 시작하기');
    type('사람 더하기', ' 김보기, 이하늘 ,박바다,김보기');
    await tap('＋');
    expect(crowd()).toBe('김보기왔음 이하늘왔음 박바다왔음');
    type('사람 더하기', '이하늘');
    input('사람 더하기').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(text()).toContain('이미 있는 이름은 넣지 않았습니다.');
    await tap('박바다');
    expect(crowd()).toBe('김보기왔음 이하늘왔음 박바다빠짐');
    expect(text()).toContain('3명 가운데 2명이 왔습니다. 못 온 사람을 누르세요.');
    await tap('명단에서 빼기', '김보기', '다 뺐습니다');
    expect(crowd()).toBe('이하늘왔음 박바다빠짐');
  });

  it('차례로 서명하고, 너무 작은 서명은 다시 쓰게 하고, 남은 사람은 나중에 받는다', async () => {
    await hold({ end: '회의 끝내고 서명받기' });
    await tap('김보기');
    expect(text()).toContain('김보기1월 5일 화요일 작업 전 안전회의에서 오늘 할 일과 조심할 것을 들었습니다.');
    board([[100, 100], [103, 101]]);
    await tap('서명 넣기');
    expect(text()).toContain('너무 작게 쓰셨습니다.');
    board();
    await tap('서명 넣기');
    await sign('이하늘');
    expect(text()).toContain('3명 가운데 2명이 서명했습니다.');
    expect([...document.querySelectorAll('.names .signed')].length).toBe(2);
    await tap('나중에 받기');
    expect([title(), location.pathname]).toEqual(['1월 5일 화요일작업 전 안전회의', '/phone/tbm-log/sheet']);
    expect(text()).toContain('1명이 아직 서명하지 않았습니다.');
    await tap('서명받기');
    await sign('박바다');
    expect(text()).toContain('온 사람이 모두 서명했습니다.');
    await tap('일지 보기');
    expect(title()).toBe('1월 5일 화요일작업 전 안전회의');
    expect(signed(meets()[0])).toBe('김보기 이하늘 박바다');
    expect(has('서명받기')).toBe(false);
    await goBack(); // 서명하던 화면이 아니라 목록으로 돌아간다
    expect(title()).toBe('첫 화면');
    expect(text()).toContain('서명 다 받음');
  });

  it('서명한 다음 내용을 고치면 고친 날이 남고, 서명은 온 사람 것만 남는다', async () => {
    await hold({ end: '회의 끝내고 서명받기' });
    await sign('김보기', '이하늘');
    await tap('나중에 받기', '고치기', '저장');
    expect(meets()[0].fixed).toBe(''); // 고친 것이 없다
    at('06T09:00:00');
    await tap('고치기');
    type('나온 의견', '사다리를 바꿨습니다.');
    await tap('이하늘', '저장');
    expect(meets()[0]).toMatchObject({ fixed: '2027-01-06', talk: '사다리를 바꿨습니다.', day: '2027-01-05', from: '07:30', to: '07:41' });
    expect(signed(meets()[0])).toBe('김보기');
    await tap('되돌리기');
    expect(signed(meets()[0])).toBe('김보기 이하늘');
    expect(meets()[0].fixed).toBe('');
  });

  it('이튿날에는 사람과 장소가 들어 있고, 어제 서명은 옮겨지지 않는다', async () => {
    await hold({ end: '회의 끝내고 서명받기' });
    await sign('김보기', '이하늘', '박바다');
    await tap('일지 보기', '고치기');
    type('장소', '2층');
    type('진행한 사람', '김보기 반장');
    await tap('저장');
    await goBack();
    at('06T07:32:00');
    document.dispatchEvent(new Event('visibilitychange'));
    await tap('오늘 회의 시작하기');
    expect([input('장소').value, input('진행한 사람').value, input('오늘 할 일').value]).toEqual(['2층', '김보기 반장', '']);
    expect(crowd()).toBe('김보기왔음 이하늘왔음 박바다왔음');
    await tap('천장 석고보드 붙이기'); // 전에 한 일을 누르면 그때 조심한 것도 들어간다
    expect(risks().map(([what]) => what)).toEqual(['이동식 사다리에서 떨어짐']);
    at('06T07:40:00');
    await tap('서명 없이 끝내기');
    expect(meets().length).toBe(2);
    expect(last(meets())).toMatchObject({ day: '2027-01-06', from: '07:32', to: '07:40', fixed: '' });
    expect(signed(last(meets()))).toBe('');
  });

  it('지난 회의를 나중에 적을 때는 끝난 시각도 고르게 하고, 오지 않은 날과 이상한 시각은 받지 않는다', async () => {
    await tap('바로 시작하기');
    type('오늘 할 일', '배관');
    await tap('이동식 사다리에서 떨어짐');
    type('사람 더하기', '김보기');
    type('날짜', '2027-01-07');
    await tap('서명 없이 끝내기');
    expect(wrong()).toContain('아직 오지 않은 날입니다.');
    type('날짜', '2027-01-04');
    await tap('서명 없이 끝내기');
    expect(wrong()).toContain('끝난 시각을 고르세요.');
    type('끝', '07:10');
    await tap('서명 없이 끝내기');
    expect(wrong()).toContain('시작보다 이르거나, 세 시간이 넘었습니다.');
    type('시작', '07:00');
    await tap('서명 없이 끝내기');
    expect(meets()[0]).toMatchObject({ day: '2027-01-04', from: '07:00', to: '07:10' });
  });

  it('적다 만 것은 남아 있고, 날이 바뀌었으면 오늘 회의로 이어 적는다', async () => {
    await hold();
    await goBack();
    await tap('＋ 회의 하나 더 하기');
    type('오늘 할 일', '오후 작업');
    await goBack();
    expect(has('적던 회의 이어 적기')).toBe(true);
    at('06T07:50:00');
    document.dispatchEvent(new Event('visibilitychange'));
    await tap('적던 회의 이어 적기');
    expect(input('오늘 할 일').value).toBe('오후 작업');
    expect([input('날짜').value, input('시작').value]).toEqual(['2027-01-06', '07:50']);
    await tap('비우기');
    expect(input('오늘 할 일').value).toBe('');
  });

  it('못 온 사람에게 보낼 글과, 너무 짧은 회의와 빈칸을 알려 준다', async () => {
    await tap('바로 시작하기');
    type('오늘 할 일', '배관');
    await tap('이동식 사다리에서 떨어짐');
    type('사람 더하기', '김보기, 이하늘');
    await tap('＋', '이하늘', '서명 없이 끝내기');
    expect(text()).toContain('회의한 시간이 0분으로 적혔습니다. 맞나요?');
    expect(text()).toContain('적지 않은 것이 있습니다: 장소, 진행한 사람.');
    expect(text()).toContain('사업장 이름이 없습니다.');
    expect(text()).toContain('이하늘에게 보낼 글입니다.');
    await tap('글로 복사하기');
    expect(sent.copied).toContain('이동식 사다리에서 떨어짐');
    expect(sent.copied).toContain('배관');
  });

  it('사진은 이 휴대폰에만 두고, 쓰이지 않게 되면 치운다', async () => {
    await tap('바로 시작하기', '나온 의견과 사진');
    const [, album] = document.querySelectorAll('.photo-box input');
    Object.defineProperty(album, 'files', { configurable: true, value: [{ name: '하나' }, { name: '둘' }] });
    album.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    await settle();
    type('오늘 할 일', '배관');
    await tap('이동식 사다리에서 떨어짐');
    type('사람 더하기', '김보기');
    await tap('서명 없이 끝내기');
    const [{ photos }] = meets();
    expect(photos.length).toBe(2);
    expect(store.text()).not.toContain('data:image');
    expect(await srcOf(photos[0])).toContain('data:image/jpeg');
    await tidy();
    expect(await srcOf(photos[0])).toBeTruthy(); // 쓰이는 동안은 남는다
    await tap('이 회의 지우기');
    await tidy();
    expect(await srcOf(photos[0])).toBeTruthy(); // 되돌릴 수 있게 하루는 둔다
    at('07T10:00:00');
    await tidy();
    expect(await srcOf(photos[0])).toBe('');
  });
});

describe('모으기', () => {
  it('목록은 달마다 나오고, 한 달 기록과 사람마다 모인 시간을 낸다', async () => {
    at('08T10:00:00');
    await open('meet', { ...crew, meets: [...crew.meets, { ...crew.meets[0], id: 'old', day: '2026-12-30' }] });
    expect(text()).toContain('2027년 1월5번 모여 57분');
    expect([...document.querySelectorAll('.meeting .at')].map(el => el.textContent)).toEqual(['8금', '7목', '6수', '5화', '4월']);
    document.querySelector('[aria-label="한 달 전"]').click();
    await settle();
    expect(text()).toContain('2026년 12월1번 모여 11분');
    document.querySelector('[aria-label="한 달 뒤"]').click();
    await tap('한 달 모으기', '일지까지 모두');
    expect(text()).toContain('서명과 사진이 있는 일지 5개를 뒤에 붙입니다.');
    expect(has('그림으로 보내기')).toBe(false); // 여러 쪽은 PDF 로만 보낸다
    await goBack();
    await tap('사람마다 모인 시간');
    expect(text()).toContain('2027년 상반기 (1월~6월)');
    document.querySelector('[aria-label="앞의 반기"]').click();
    await settle();
    expect(text()).toContain('2026년 하반기 (7월~12월)');
  });

  it('지난달 회의는 한꺼번에 지우고 되돌릴 수 있다', async () => {
    at('28T10:00:00');
    vi.setSystemTime(new Date('2027-02-03T10:00:00'));
    await open('meet', crew);
    document.dispatchEvent(new Event('visibilitychange'));
    document.querySelector('[aria-label="한 달 전"]').click();
    await tap('한 달 모으기', '이 달의 회의 지우기', '1월 회의 5번 지우기');
    expect(meets().length).toBe(0);
    await tap('되돌리기');
    expect(meets().map(({ day }) => day)).toEqual(crew.meets.map(({ day }) => day));
  });
});

describe('위험성평가표', () => {
  it('예시를 여러 업종에서 골라 표를 만들고, 상·중·하를 바로 누른다', async () => {
    await open('risk');
    expect(text()).toContain('예시입니다. 작은 식당의 주방을 평가한 표입니다.');
    await tap('바로 시작하기');
    expect(document.querySelector('.dock .btn').disabled).toBe(true);
    await tap('물이나 기름이 묻은 바닥에 미끄러져 넘어짐', '칼이나 슬라이서 날에 손을 베임', '카페와 매장', '깨진 유리에 손을 베임');
    expect(text()).toContain('3개 골랐습니다. 여러 업종에서 함께 고를 수 있습니다.');
    await goBack();
    await tap('바로 시작하기', '3개로 표 만들기'); // 고르던 것이 남아 있다
    const [made] = sheets();
    expect(made).toMatchObject({ title: '음식점 주방', kind: 'first', day: '2027-01-05' });
    expect(made.items.map(({ risk, grade }) => [risk, grade])).toEqual([['물이나 기름이 묻은 바닥에 미끄러져 넘어짐', ''], ['칼이나 슬라이서 날에 손을 베임', ''], ['깨진 유리에 손을 베임', '']]);
    expect(text()).toContain('위험마다 상, 중, 하를 누르세요.');
    expect(text()).toContain('위험성을 정하지 않은 것이 3개 있습니다.');
    const grades = i => document.querySelectorAll('.danger')[i].querySelectorAll('.grades button');
    grades(0)[0].click();
    grades(1)[1].click();
    grades(2)[2].click();
    expect(sheets()[0].items.map(({ grade }) => grade)).toEqual(['high', 'mid', 'low']);
    expect(text()).toContain('위험 3개, 고칠 것 2개');
    expect(text()).toContain('\'상\'이나 \'중\'인데 줄일 대책이 없는 것이 2개 있습니다.');
    expect(store.data.site.trade).toBe('cafe');
    await tap('예시에서 고르기');
    expect(text()).not.toContain('깨진 유리에 손을 베임'); // 이미 넣은 것은 다시 나오지 않는다
  });

  it('대책과 날짜를 적고, 끝내면 고친 뒤 위험성을 정한다', async () => {
    await open('risk', { site: diner, sheets: [{ ...kitchen, items: [{ ...kitchen.items[2], plan: '', who: '', due: '' }] }] });
    await tap('주방', '1. 끓는 기름이나 국물이 튀거나 쏟아져 뎀');
    const choices = () => [...document.querySelectorAll('.choice')].filter(seen);
    expect(choices().length).toBe(1); // 끝낸 날을 적기 전에는 고친 뒤를 묻지 않는다
    await tap('30일 뒤');
    type('맡은 사람', ' 김보기 ');
    type('줄일 대책', '수레로  옮기기');
    await tap('저장');
    expect(sheets()[0].items[0]).toMatchObject({ plan: '수레로 옮기기', who: '김보기', due: '2027-02-04', done: '', after: '' });
    expect(text()).toContain('김보기, 2월 4일까지');
    await tap('1. 끓는', '오늘 끝냈습니다');
    expect(choices().length).toBe(2);
    last(choices()).querySelectorAll('input')[2].click();
    await tap('저장');
    expect(sheets()[0].items[0]).toMatchObject({ done: '2027-01-05', after: 'low' });
    expect(text()).toContain('위험 1개, 고칠 것 없음');
    await tap('1. 끓는', '이 위험 지우기');
    expect(sheets()[0].items).toEqual([]);
    await tap('되돌리기');
    expect(sheets()[0].items.length).toBe(1);
  });

  it('날이 지난 것은 빨갛게 나오고, 예시의 막는 방법은 눌러서 덧붙인다', async () => {
    at('20T10:00:00');
    await open('risk', { site: diner, sheets: [kitchen] });
    expect(text()).toContain('날이 지난 것 1개');
    await tap('주방');
    expect([...document.querySelectorAll('.entry small.minus')].map(el => plain(el.textContent))).toEqual(['김보기, 1월 12일까지']);
    await tap('＋ 직접 적기', '저장');
    expect(wrong()).toBe('무엇 때문에 어떻게 다치는지 적으세요.');
    type('위험 요인', '물이나 기름이 묻은 바닥에 미끄러져 넘어짐');
    await tap('미끄럼 방지 신발 신기');
    expect(input('지금 하는 조치').value).toBe('미끄럼 방지 신발 신기');
    expect(has('미끄럼 방지 신발 신기')).toBe(false); // 이미 넣은 방법은 다시 나오지 않는다
  });

  it('표의 정보를 적는 대로 저장하고, 빠진 것이 없으면 남은 일이 사라진다', async () => {
    await open('risk', { site: { ...diner, lead: '김보기' }, sheets: [{ ...kitchen, lead: '', with: '', told: '', ways: [] }] });
    await tap('주방');
    const left = () => [...document.querySelectorAll('.todo li')].map(el => plain(el.querySelector('p').textContent));
    expect(left()).toEqual(['담당자를 적으세요.', '함께한 직원의 이름을 적으세요. 위험성평가는 그 일을 하는 직원과 함께 합니다.', '직원에게 알린 날을 적으세요. 결과는 직원에게 알립니다.']);
    document.querySelector('.todo button').click();
    await settle();
    type('담당자', '김보기 대표');
    type('함께한 직원', '이하늘');
    await tap('오늘 알렸습니다', '게시', '정기평가');
    expect(sheets()[0]).toMatchObject({ lead: '김보기 대표', with: '이하늘', told: '2027-01-05', ways: ['wall'], kind: 'year' });
    await goBack();
    expect(left()).toEqual([]);
    await tap('A4로 보기');
    expect(location.pathname).toBe('/phone/tbm-log/sheet');
    expect(text()).not.toContain('아직 빠진 것이 있습니다.');
    await tap('글로 복사하기');
    expect(sent.copied).toContain('위험성평가 결과를 알립니다');
    expect(sent.copied).toContain('일하다 다른 위험을 보면 바로 알려 주세요.');
  });

  it('한 해 뒤에 이어받으면 고친 것은 지금 하는 조치가 되고, 위험성은 새로 정한다', async () => {
    vi.setSystemTime(new Date('2028-01-04T10:00:00'));
    await open('risk', { site: diner, sheets: [kitchen] });
    await tap('주방', '다시 평가하기');
    expect(sheets().length).toBe(2);
    const next = last(sheets());
    expect(next).toMatchObject({ kind: 'year', day: '2028-01-04', told: '', ways: [] });
    expect(next.items.map(({ grade, plan, done }) => [grade, plan, done].join('')).slice(0, 2)).toEqual(['', '']);
    expect(next.items[0].now).toContain('미끄럼 방지 매트 깔기');
    expect(sheets()[0]).toEqual(kitchen); // 지난 표는 그대로다
    await tap('되돌리기');
    expect(sheets().length).toBe(1);
  });

  it('오늘 만든 표에는 다시 평가하기가 없고, 지운 표는 있던 자리로 돌아온다', async () => {
    await open('risk', { site: diner, sheets: [{ ...kitchen, id: 'a', title: '하나' }, { ...kitchen, id: 'b', title: '둘' }, { ...kitchen, id: 'c', title: '셋' }] });
    await tap('둘');
    expect(text()).not.toContain('다시 평가하기');
    await tap('이 표 지우기');
    expect(sheets().map(one => one.id)).toEqual(['a', 'c']);
    await tap('되돌리기');
    expect(sheets().map(one => one.id)).toEqual(['a', 'b', 'c']);
  });

  it('평가표의 위험을 회의에서 먼저 고르고, 줄일 대책까지 알린다', async () => {
    await open('risk', { site: diner, sheets: [kitchen] });
    await tap('오늘 회의 시작하기');
    const [group] = document.querySelectorAll('select optgroup');
    expect([group.label, group.querySelector('option').textContent]).toEqual(['우리 위험성평가표', '주방']);
    await tap('끓는 기름이나 국물이 튀거나 쏟아져 뎀');
    expect(risks()[0][1]).toContain('기름은 식은 다음에 갈기');
    expect(document.querySelectorAll('select optgroup')[1].children.length).toBe(TRADES.length);
  });
});

describe('사업장 정보', () => {
  it('상·중·하의 뜻을 고치면 표와 화면에 나오고, 처음 뜻으로 돌릴 수 있다', async () => {
    await open('risk', { site: diner, sheets: [kitchen] });
    await tap('사업장 정보');
    type('사업장', '새 이름');
    type('맡은 사람', '박바다');
    type('상', '크게 다침. 바로 멈춤');
    expect(store.data.site).toMatchObject({ name: '새 이름', lead: '박바다', grades: { high: '크게 다침. 바로 멈춤', mid: '', low: '' } });
    await tap('빼기');
    expect(store.data.site.foot).toBe(false);
    await goBack();
    await tap('주방');
    expect(text()).toContain('크게 다침. 바로 멈춤');
    expect(text()).toContain(plain(GRADES.mid[1]));
    await tap('상, 중, 하는 이렇게 나눕니다', '뜻 고치기', '처음 뜻으로');
    expect(store.data.site.grades).toBe(null);
    expect(input('상').value).toBe(GRADES.high[1]);
  });

  it('두 쪽이 같은 자료를 보이고, 먼저 보이는 것만 다르다', async () => {
    at('08T10:00:00');
    await open('meet', { ...crew, sheets: [kitchen] });
    const order = () => [text().indexOf('천장과 벽 칠하기'), text().indexOf('위험 5개')];
    expect(order()[0]).toBeLessThan(order()[1]);
    expect(has('＋ 회의 하나 더 하기')).toBe(true);
    await open('risk', { ...crew, sheets: [kitchen] });
    expect(order()[0]).toBeGreaterThan(order()[1]);
    expect(has('＋ 위험성평가표 만들기')).toBe(true);
    expect(has('쓰던 양식 그대로 만들기')).toBe(true);
  });
});
