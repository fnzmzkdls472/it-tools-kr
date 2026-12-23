// 손님에게 건네고 받는 동안을 누르는 대로 눌러 본다. 그리기와 모양은 브라우저에서 따로 본다
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { replace } from '../core/ui.js';
import { signed } from '../forms/example-sign.js';
import { read } from './check.js';
import { openKeep } from './keep.js';
import { change, held, now } from './state.js';
import { tiny } from './tiny.mjs';

vi.mock('./paint.js', () => ({
  paint: (form, values, { onPage }) => Promise.resolve().then(() => {
    onPage(new Blob(['png']));
    return { pngs: [new Blob(['png'])], pdf: new Blob(['pdf']) };
  }),
}));

const def = tiny([], [{ text: '{이름} {값:#원}', at: [10, 10, 100, 10] }], {
  name: '회원가입서',
  list: ['{날}', '{이름}', '{값:#원}'],
  me: [{ name: '상호', type: 'text', must: true }],
  ask: [
    { title: '회원권', fields: [{ name: '날', type: 'date', start: 'today' }, { name: '값', type: 'money', must: true }] },
    { title: '회원', guest: true, say: ['모두 {값:#원}입니다.'], fields: [{ name: '이름', type: 'text', must: true }, { name: '나이', type: 'pick', options: ['어른', '아이'], must: true }, { name: '메모', type: 'text' }] },
    { title: '서명', guest: true, fields: [{ name: '회원 서명', type: 'sign', must: true, say: '{이름} 님이 가입합니다.' }, { name: '보호자 서명', type: 'sign', must: true, when: { 나이: '아이' } }] },
  ],
  example: { '상호': '보기상회', '값': 1000, '이름': '이보기', '나이': '어른', '회원 서명': signed('2027-01-02T10:40') },
});

// 뒤로 가기는 조금 뒤에 된다. 불렀으면 그것이 올 때까지(길어도 2초) 기다린다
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
  await new Promise(resolve => setTimeout(resolve, 15));
  if (coming > 0 && times > 0) {
    await settle(times - 1);
  }
}
const app = () => document.querySelector('#app');
const text = () => app().textContent.replaceAll('\u00A0', ' ');
const title = () => app().querySelector('h1').textContent;
const seen = el => !el.closest('[hidden]') && !el.disabled;
const buttons = () => [...app().querySelectorAll('button, .choice label')].filter(seen).map(el => el.textContent);
const locked = () => document.documentElement.classList.contains('held');
async function tap(...many) {
  for (const words of many) {
    const found = [...app().querySelectorAll('button, .choice label')].filter(seen).find(el => el.textContent.startsWith(words));
    if (!found) {
      throw new Error(`단추가 없습니다: ${words}\n${buttons().join(' | ')}`);
    }
    (found.querySelector('input') ?? found).click();
    await settle();
  }
}
const row = label => [...app().querySelectorAll('.field')].filter(seen).find(el => el.querySelector('label, .label').textContent.startsWith(label));
function type(label, value) {
  const input = row(label).querySelector('input:not([type=radio]), textarea');
  input.focus();
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.blur();
}
const wrong = () => [...app().querySelectorAll('.wrong .hint')].map(el => el.textContent).join(' / ');
async function goBack() {
  history.back();
  await settle();
}
async function draw() {
  const board = app().querySelector('.board svg');
  board.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 200 });
  board.setPointerCapture = () => {};
  const send = (name, x, y) => board.dispatchEvent(Object.assign(new Event(name, { cancelable: true }), { pointerId: 1, clientX: x, clientY: y }));
  send('pointerdown', 40, 40);
  send('pointermove', 120, 60);
  send('pointermove', 220, 160);
  send('pointerup', 220, 160);
  await tap('서명 넣기');
}

beforeAll(async () => {
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('requestAnimationFrame', run => run());
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  document.body.innerHTML = '<div id="app"></div>';
  history.replaceState(null, '', '/f/a');
  const { run } = await import('./app.js');
  run({ def, form: read(def), keep: await openKeep('test', { hold: true }), url: '/f/a', closed: false });
});

// 다른 손님의 서류 하나가 이미 있는 채로 첫 화면을 연다
async function open(other = def) {
  Object.assign(now, { def: other, form: read(other), keep: await openKeep('test', { hold: true }) });
  now.keep.set('us', { 상호: '보기상회' });
  now.keep.put({ id: 'old', v: 1, made: 1, at: 1, values: { 값: 5000, 이름: '최다른' } });
  replace('home');
  await settle();
  expect(text()).toContain('최다른');
}
beforeEach(() => open());
// 직원이 적고 손님에게 건넨 데까지
async function given() {
  await tap('새로 쓰기');
  type('값', '30000');
  await tap('손님에게 건네기');
}
const mine = () => [...now.keep.docs.values()].find(({ id }) => id !== 'old');

describe('손님에게 건네기', () => {
  it('직원이 적을 것을 다 적어야 건넨다. 손님은 손님이 적을 것만 본다', async () => {
    await tap('새로 쓰기');
    expect([...app().querySelectorAll('h2')].map(el => el.textContent)).toEqual(expect.arrayContaining(['회원권', '회원 손님이 적는 곳']));
    await tap('손님에게 건네기');
    expect([wrong(), held()]).toEqual(['값을 적으세요.', undefined]);
    type('값', '30000');
    await tap('손님에게 건네기');
    expect([title(), locked(), text().includes('모두 30,000원입니다.'), row('값'), Boolean(row('이름'))]).toEqual(['회원가입서', true, true, undefined, true]);
    expect([text().includes('보기상회'), text().includes('최다른'), row('메모').textContent.includes('안 적어도 됩니다'), row('이름').textContent.includes('안 적어도')]).toEqual([true, false, true, false]);
    expect(text()).not.toContain('서명 받기'); // 서명은 서류를 본 다음에 한다
  });

  it('다 적으면 서류를 보고 서명한다. 직원이 꾹 눌러야 서류가 나온다', async () => {
    await given();
    await tap('다 적었습니다');
    expect(wrong()).toBe('이름을 적으세요.');
    type('이름', '이보기');
    await tap('어른', '다 적었습니다');
    expect([title(), buttons()]).toEqual(['이대로 맞나요?', ['', '회원 서명하기', '고치기', '그만하려면 직원이 여기를 꾹 누르세요']]);
    await tap('회원 서명하기');
    expect(text()).toContain('이보기 님이 가입합니다.');
    await draw();
    expect([title(), locked(), buttons()]).toEqual(['서명을 받았습니다', true, ['직원은 여기를 꾹 누르세요']]);
    await goBack();
    expect([title(), text().includes('이보기')]).toEqual(['서명을 받았습니다', false]);
    await tap('직원은 여기를');
    expect([locked(), held(), text().includes('이보기'), buttons().includes('본떠 쓰기')]).toEqual([false, undefined, true, true]);
    await goBack();
    expect(text()).toContain('서명을 받은 서류입니다'); // 적던 화면
    await goBack();
    expect([text().includes('최다른'), text().includes('이보기')]).toEqual([true, true]);
  });

  it('손님이 뒤로 가도 가게의 기록은 보이지 않는다. 이어서 적으면 적은 것이 그대로 있다', async () => {
    await given();
    type('이름', '이보기');
    await goBack();
    expect([title(), text().includes('최다른'), row('값')]).toEqual(['적던 서류가 있습니다', false, undefined]);
    await goBack();
    expect([title(), text().includes('최다른')]).toEqual(['적던 서류가 있습니다', false]);
    await tap('이어서 적기');
    expect(row('이름').querySelector('input').value).toBe('이보기');
    await tap('어른', '다 적었습니다', '회원 서명하기');
    await draw();
    await tap('직원은 여기를');
    expect([locked(), text().includes('이보기'), buttons().includes('본떠 쓰기')]).toEqual([false, true, true]);
    await goBack();
    expect(text()).toContain('최다른'); // 뒤로 간 데서 이어 적었으므로 목록으로 돌아온다
  });

  it('그만두면 직원이 적던 화면으로 돌아온다', async () => {
    await given();
    await tap('그만하려면');
    expect([locked(), Boolean(row('값')), buttons().includes('손님에게 건네기')]).toEqual([false, true, true]);
    await goBack();
    expect([text().includes('최다른'), held()]).toEqual([true, undefined]);
  });

  it('서명할 곳이 둘이면 하나를 하고 서류로 돌아와 나머지만 한다. 하나를 했으면 고치지 못한다', async () => {
    await given();
    type('이름', '이보기');
    await tap('아이', '다 적었습니다');
    expect(buttons()).toEqual(expect.arrayContaining(['회원 서명하기', '보호자 서명하기', '고치기']));
    await tap('회원 서명하기');
    await draw();
    expect([title(), buttons()]).toEqual(['이대로 맞나요?', ['', '보호자 서명하기', '그만하려면 직원이 여기를 꾹 누르세요']]);
    await goBack();
    expect([title(), row('이름')]).toEqual(['이대로 맞나요?', undefined]);
    await tap('보호자 서명하기');
    await draw();
    expect([title(), Object.keys(mine().values).filter(name => name.endsWith('서명') && mine().values[name])]).toEqual(['서명을 받았습니다', ['회원 서명', '보호자 서명']]);
  });

  it('서명이 없는 양식은 다 적으면 끝난다', async () => {
    const { '회원 서명': _, ...example } = def.example;
    await open({ ...def, ask: def.ask.slice(0, 2), example });
    await given();
    type('이름', '이보기');
    await tap('어른', '다 적었습니다');
    expect(title()).toBe('다 적으셨습니다');
    await tap('직원은 여기를');
    expect([locked(), text().includes('이보기')]).toEqual([false, true]);
  });

  it('우리 정보가 비어 있으면 그것부터 묻고 건넨다', async () => {
    now.keep.set('us', {});
    await given();
    expect([title(), locked()]).toEqual(['우리 정보', false]);
    type('상호', '새상회');
    await tap('다음');
    expect([title(), locked(), text().includes('새상회')]).toEqual(['회원가입서', true, true]);
    await tap('그만하려면');
    expect([locked(), Boolean(row('값'))]).toEqual([false, true]);
  });

  it('다른 창에서 그 서류를 지웠으면 풀린다', async () => {
    await given();
    now.keep.remove(mine().id);
    replace('home');
    await settle();
    expect([locked(), held(), text().includes('최다른')]).toEqual([false, undefined, true]);
  });

  it('받은 다음에는 앞으로 가기로 손님 화면에 다시 들어가지 못한다', async () => {
    await given();
    await tap('그만하려면');
    history.forward();
    await settle();
    await settle();
    expect([Boolean(row('값')), buttons().includes('손님에게 건네기')]).toEqual([true, true]);
  });

  it('건넨 다음에 다른 창에서 값이 바뀌면 손님이 읽는 글도 바뀐다', async () => {
    await given();
    change(mine().id, values => ({ ...values, 값: 40000 }));
    replace('guest', { id: mine().id });
    expect(text()).toContain('모두 40,000원입니다.');
  });
});
