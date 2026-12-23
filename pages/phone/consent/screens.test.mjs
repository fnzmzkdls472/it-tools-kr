// 가게와 손님이 누르는 대로 눌러 본다. 그리기와 보내기, 모양은 브라우저에서 따로 본다
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { replace } from '../core/ui.js';
import { frozen, newForm, sealed } from './model.js';
import { addForm, store } from './state.js';

vi.mock('../core/pdf.js', () => ({ print: plan => Promise.resolve({ pngs: plan({}).map(() => new Blob(['png'])), pdf: new Blob(['pdf']) }) }));
const sent = vi.hoisted(() => ({ files: [] }));
vi.mock('../core/send.js', async real => ({
  ...await real(),
  send: (files) => {
    sent.files = files;
    return Promise.resolve('sent');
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
  await new Promise(resolve => setTimeout(resolve, 15));
  if (coming > 0 && times > 0) {
    await settle(times - 1);
  }
}
const plain = el => el.textContent.replaceAll('\u00A0', ' ');
const app = () => document.querySelector('#app');
const text = () => plain(app());
const title = () => plain(app().querySelector('.bar h1') ?? app().querySelector('h1') ?? app().querySelector('h2'));
const said = () => document.querySelector('.toast p') && plain(document.querySelector('.toast p'));
const seen = el => !el.closest('[hidden]') && !el.disabled;
const wrong = () => [...document.querySelectorAll('.wrong')].filter(seen).map(el => plain([...el.children].filter(kid => kid.matches('.hint')).pop())).filter(Boolean).join(' / ');
// 단추의 글이나 그 앞부분으로 찾아 누른다. 꾹 누르는 단추는 자판으로 누른 것처럼 된다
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
// 물음 하나에 답한다
async function answer(...pairs) {
  for (const [words, way] of pairs) {
    const quiz = [...document.querySelectorAll('.quiz')].filter(seen).find(el => plain(el).includes(words));
    [...quiz.querySelectorAll('.pair label')].find(el => plain(el) === way).querySelector('input').click();
    await settle();
  }
}
function put(input, value) {
  input.focus();
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.blur();
}
const box = label => [...document.querySelectorAll('.field')].filter(seen).find(el => plain(el).startsWith(label) && el.querySelector('input:not([type=radio]):not([type=checkbox]), textarea')).querySelector('input, textarea');
const type = (...pairs) => pairs.forEach(([label, value]) => put(box(label), value));
const rows = () => [...app().querySelectorAll('.items .entry b')].map(plain);
const list = () => [...app().querySelectorAll('h2')].find(el => plain(el).startsWith('받은 동의서'))?.nextElementSibling;
const got = () => (list() ? [...list().querySelectorAll('.entry')].map(plain) : []);
async function goBack() {
  history.back();
  await settle();
}
const held = () => document.documentElement.classList.contains('held'); // 손님 손에 있어서 쪽의 다른 것을 가린 때
const at = time => vi.setSystemTime(new Date(time));

// 서명판에 한 획을 긋는다. jsdom 은 자리를 재지 않으므로 크기를 정해 준다
function draw(points) {
  const board = document.querySelector('.board svg');
  board.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 200 });
  board.setPointerCapture = () => {};
  const send = (name, [x, y]) => board.dispatchEvent(Object.assign(new Event(name, { cancelable: true }), { pointerId: 1, clientX: x, clientY: y }));
  send('pointerdown', points[0]);
  points.slice(1).forEach(point => send('pointermove', point));
  send('pointerup', points[points.length - 1]);
}
const NAME = [[40, 40], [120, 60], [100, 150], [220, 160]];

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('requestAnimationFrame', run => run());
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  HTMLCanvasElement.prototype.getContext = () => fakeCanvas(); // 글자 너비를 재는 데 쓴다
  document.body.innerHTML = '<button data-start>바로 시작하기</button><button data-kind="hotel">이 동의서로 시작하기</button><div id="app"></div><div class="about"></div>';
  history.replaceState(null, '', '/phone/consent-form');
  at('2027-01-07T14:20:00');
  await import('./app.js');
});
afterAll(() => vi.useRealTimers());

const SHOP = { shop: '보기 애견미용', tel: '02-123-4567', about: '', foot: true };
// 자료를 비우고 kinds 의 동의서를 만들어 둔 다음 첫 화면을 연다
async function open(...kinds) {
  store.setDraft('guest', null);
  store.change(data => Object.assign(data, SHOP, { forms: [], sheets: {}, docs: [] }));
  const ids = kinds.map(addForm);
  replace('home');
  await settle();
  return ids;
}
beforeEach(async () => {
  at('2027-01-07T14:20:00');
  Object.keys(store.drafts).forEach(name => store.setDraft(name, null));
  document.querySelector('.toast')?.remove();
  sent.files = [];
  await open();
});
// 받은 동의서 하나를 바로 넣는다
function receive(kind, name, day, change = {}) {
  store.change((data) => {
    const form = data.forms.find(one => one.kind === kind) ?? newForm(kind);
    const sheet = frozen(form, data);
    const fill = Object.fromEntries(sheet.fill.map(({ id, how }, i) => [id, i ? { phone: '010-0000-0000', day }[how] ?? '' : name]));
    const key = Object.keys(data.sheets).find(id => data.sheets[id].id === form.id) ?? `s${Object.keys(data.sheets).length}`;
    data.sheets[key] ??= sheet;
    data.docs.push({ ...sealed(sheet, { fill, ask: {}, agree: {}, info: {}, guard: {} }, { sheet: key, day, time: '10:00', sign: { w: 300, h: 200, ink: 'oBoBgBgB' } }), ...change });
  });
}

describe('우리 동의서 만들기', () => {
  it('업종을 고르면 문장이 채워져 나오고, 줄마다 고치고 더하고 지우고 옮긴다', async () => {
    expect(title()).toBe('어떤 동의서가 필요하세요?');
    await tap('애견 미용');
    expect([title(), rows().length, rows()[0]]).toEqual(['애견 미용 동의서', 8 + 4 + 4 + 5 + 1, '보호자 이름']);
    await tap('견종');
    expect([title(), text().includes('손님이 적는 칸 8개 가운데 4번째')]).toEqual(['손님이 적는 칸 고치기', true]);
    await tap('위로');
    expect(text()).toContain('8개 가운데 3번째');
    type(['칸의 이름', ' ']);
    await tap('저장');
    expect(wrong()).toBe('칸의 이름을 적으세요.');
    type(['칸의 이름', '견종(종류)']);
    await tap('저장');
    expect([title(), said(), rows().slice(1, 4)]).toEqual(['애견 미용 동의서', '고쳤습니다.', ['전화번호', '견종(종류)', '반려견 이름']]);
    await tap('되돌리기');
    expect(rows()[2]).toBe('견종');
    await tap('견종', '지우기');
    expect([said(), rows().length]).toEqual(['지웠습니다.', 21]);
    await tap('되돌리기');
    expect(rows().length).toBe(22);
  });

  it('더하는 줄은 저장해야 들어간다. 고르는 칸은 고를 것이 둘은 있어야 한다', async () => {
    const [id] = await open('own');
    replace('item', { form: id, part: 'fill' });
    await settle();
    await tap('하나 고르기');
    type(['칸의 이름', '어디서 알고 오셨나요'], ['고를 것', '블로그']);
    await tap('저장');
    expect(wrong()).toBe('고를 것을 두 가지 넘게 적으세요.');
    type(['고를 것', '블로그\n인스타그램, 소개\n\n블로그']);
    await tap('저장');
    const { fill } = store.data.forms[0];
    expect(fill[fill.length - 1]).toMatchObject({ name: '어디서 알고 오셨나요', how: 'pick', options: ['블로그', '인스타그램', '소개'], must: false });
  });

  it('통하지 않는 말을 적으면 바로 알려 주지만 막지는 않는다', async () => {
    const [id] = await open('own');
    replace('item', { form: id, part: 'agree' });
    await settle();
    type(['문장', '사고가 나도 책임지지 않습니다.']);
    expect(text()).toContain('약관의 규제에 관한 법률 제7조');
    await tap('저장');
    expect(store.data.forms[0].agree.length).toBe(2);
  });

  it('개인정보 동의는 무엇에 쓸 것인지 고르면 채워져 나온다', async () => {
    const [id] = await open('own');
    replace('sorts', { form: id });
    await settle();
    await tap('새 소식과 할인 문자', '저장');
    expect(store.data.forms[0].info.map(({ sort }) => sort)).toEqual(['base', 'ad']);
  });

  it('제목과 보관 기간을 고치고, 동의서를 통째로 지우고 되돌린다', async () => {
    await open('own', 'pet');
    await tap('동의서고치기', '제목과 서명, 보관 기간');
    type(['제목', ' ']);
    await tap('저장');
    expect(wrong()).toBe('제목을 적으세요.');
    type(['제목', '상담 동의서']);
    await tap('보호자', '3년', '저장');
    expect(store.data.forms[0]).toMatchObject({ title: '상담 동의서', guard: 'must', keep: 36 });
    expect(text()).toContain('서명한 날부터 3년 동안 보관합니다. 보호자가 서명합니다');
    await tap('이 동의서 지우기');
    expect([said(), store.data.forms.length]).toEqual(['지웠습니다. 이미 받은 동의서는 그대로 있습니다.', 1]);
    await tap('되돌리기');
    expect(store.data.forms.length).toBe(2);
  });

  it('쪽에 있는 단추를 누르면 그 업종의 동의서가 열린다. 두 번 눌러도 하나만 생긴다', async () => {
    const button = document.querySelector('[data-kind]');
    button.click();
    await settle();
    expect(title()).toBe('애견 호텔 계약서와 동의서');
    button.click();
    await settle();
    expect(store.data.forms.map(({ kind }) => kind)).toEqual(['hotel']);
  });
});

describe('손님에게 받기', () => {
  // 필요한 것을 다 적는다
  async function fill() {
    const hint = () => plain(box('전화번호').closest('.field').querySelector('.hint'));
    type(['전화번호', '0100000000']);
    expect(hint()).toContain('모두 11개입니다');
    type(['보호자 이름', '김보기'], ['전화번호', '01000000000'], ['반려견 이름', '콩이']);
    expect(hint()).toBe(''); // 고치면 없어진다
    await answer(['지금 아프거나', '아니요'], ['피부에', '예'], ['심장', '아니요'], ['가위나', '아니요']);
    type(['어디인지', '왼쪽 귀']);
    await answer(['건강과 성격을', '네, 확인했습니다'], ['알아 두실 것을', '네, 확인했습니다'], ['입마개', '동의합니다'], ['동물병원', '동의합니다'], ['인스타그램', '동의하지 않습니다'], ['개인정보 수집', '동의합니다']);
  }

  it('빠뜨리면 알려 주고, 다 적고 서명하면 가게가 꾹 눌러 받아 본다', async () => {
    await open('pet');
    await tap('손님에게 건네기');
    expect([title(), text().startsWith('보기 애견미용'), held()]).toEqual(['애견 미용 동의서', true, true]);
    await tap('다 적었습니다. 서명하기');
    expect(text()).toContain('아직 적지 않은 곳이 13군데 있습니다.');
    expect(document.activeElement).toBe(box('보호자 이름'));
    await fill();
    expect(box('전화번호').value).toBe('010-0000-0000');
    await tap('다 적었습니다. 서명하기');
    expect([title(), text().includes('위의 내용을 모두 읽었고'), text().includes('김보기')]).toEqual(['서명', true, true]);
    const save = [...document.querySelectorAll('button')].find(el => plain(el) === '서명 넣기');
    expect(save.disabled).toBe(true);
    draw([[50, 50], [52, 53]]);
    await tap('서명 넣기');
    expect(text()).toContain('너무 작게 쓰셨습니다.');
    draw(NAME);
    await tap('서명 넣기');
    expect([title(), store.data.docs.length]).toEqual(['서명을 받았습니다', 1]);
    expect(text()).not.toContain('왼쪽 귀'); // 손님 손에 있는 동안은 아무것도 보이지 않는다
    await tap('직원은 여기를 꾹 누르세요');
    expect(title()).toBe('김보기, 콩이애견 미용 동의서');
    expect(text()).toContain('살펴볼 것피부에 상처나 혹, 피부병이 있나요?왼쪽 귀');
    expect(text()).toContain('동의하지 않은 것미용한 모습을 찍어');
    expect(held()).toBe(false);
    await tap('PDF로 보내기');
    expect(sent.files.map(({ name }) => name)).toEqual(['애견 미용 동의서 김보기, 콩이 2027년 1월 7일.pdf']);
    await goBack();
    expect(got()).toEqual(['김보기, 콩이1월 7일 (목)애견 미용 동의서, \'예\' 1개, 동의 안 함 1개']);
    expect(store.drafts.guest).toBeUndefined();
  });

  it('적는 동안 뒤로 가도 가게의 기록은 보이지 않고, 이어서 적을 수 있다', async () => {
    await open('pet');
    receive('pet', '이보기', '2027-01-05');
    await tap('손님에게 건네기');
    type(['보호자 이름', '김보기']);
    await goBack();
    expect([title(), text().includes('이보기')]).toEqual(['적던 동의서가 있습니다', false]);
    await tap('이어서 적기');
    expect(box('보호자 이름').value).toBe('김보기');
    await tap('그만하려면 직원이 여기를 꾹 누르세요');
    expect(text()).toContain('적다 만 동의서가 있습니다. 애견 미용 동의서, 김보기');
    expect(got().length).toBe(1);
    await tap('지우기');
    expect([text().includes('적다 만'), store.drafts.guest]).toEqual([false, undefined]);
  });

  it('창을 닫았다 열어도 손님이 적던 화면 그대로다', async () => {
    await open('pet');
    receive('pet', '이보기', '2027-01-05');
    await tap('손님에게 건네기');
    type(['보호자 이름', '김보기']);
    replace('home');
    await settle();
    expect([title(), text().includes('이보기')]).toEqual(['적던 동의서가 있습니다', false]);
    await tap('그만하려면 직원이 여기를 꾹 누르세요');
    expect(text()).toContain('적다 만 동의서가 있습니다.');
  });

  it('동의서가 여럿이면 고르고, 그 화면은 뒤로 가기에 남지 않는다', async () => {
    await open('pet', 'info');
    await tap('손님에게 건네기');
    expect(title()).toBe('어느 동의서를 받을까요?');
    await tap('개인정보 수집·이용 동의서');
    expect(title()).toBe('개인정보 수집·이용 동의서');
    await tap('그만하려면 직원이 여기를 꾹 누르세요');
    expect(title()).toBe('동의서');
  });

  it('미성년자라고 하면 보호자를 적는 칸이 나온다. 건강 정보를 거절하면 답을 비워도 된다', async () => {
    await open('class');
    await tap('손님에게 건네기');
    expect(text().includes('보호자가 읽고 서명해 주세요.') && !document.querySelector('.guest > div[hidden]')).toBe(false);
    await answer(['만 19세가', '네']);
    type(['보호자 이름', '김보기'], ['어떤 사이', '어머니'], ['보호자 전화번호', '01000000000'], ['참가하는 분', '김아이'], ['전화번호', '01000000000']);
    put(document.querySelector('input[type=date]'), '2027-01-16');
    await answer(['안전 안내를', '네, 확인했습니다'], ['몸 상태를', '네, 확인했습니다'], ['체험하는 모습을', '동의합니다'], ['개인정보 수집', '동의합니다']);
    await tap('다 적었습니다. 서명하기');
    expect(text()).toContain('아직 적지 않은 곳이 3군데 있습니다.');
    await answer(['건강 정보', '동의하지 않습니다']);
    await tap('다 적었습니다. 서명하기');
    expect(text()).toContain('보호자 김보기 (어머니)');
    draw(NAME);
    await tap('서명 넣기', '직원은 여기를 꾹 누르세요');
    expect(store.data.docs[0]).toMatchObject({ ask: {}, guard: { name: '김보기', tie: '어머니', tel: '010-0000-0000' }, day: '2027-01-07', time: '14:20' });
    expect(text()).not.toContain('모두 \'아니요\'라고 하셨습니다'); // 묻지 않은 것이나 같다
  });

  it('다시 받으면 이름과 전화번호가 채워져 있다', async () => {
    await open('pet');
    receive('pet', '김보기', '2026-12-25');
    await tap('손님에게 건네기', '그만하려면 직원이 여기를 꾹 누르세요', '지우기', '김보기', '이 손님에게 다시 받기');
    expect([box('보호자 이름').value, box('전화번호').value, box('반려견 이름').value]).toEqual(['김보기', '010-0000-0000', '']);
  });
});

describe('받은 동의서', () => {
  it('여섯 장부터 찾는 칸이 나오고, 이름과 번호로 찾는다', async () => {
    await open('pet');
    ['가보기', '나보기', '다보기', '라보기', '마보기'].forEach((name, i) => receive('pet', name, `2027-01-0${i + 1}`));
    replace('home');
    await settle();
    expect([got().length, document.querySelector('input[type=search]')]).toEqual([5, null]);
    receive('pet', '바보기', '2025-12-31');
    replace('home');
    await settle();
    expect([got()[0].startsWith('마보기1월 5일 (화)'), got()[5].startsWith('바보기2025년 12월 31일')]).toEqual([true, true]);
    const find = (words) => {
      put(document.querySelector('input[type=search]'), words);
      return got().length || plain(list()).includes('찾는 동의서가 없습니다.');
    };
    expect(['다보기', '0000', '하보기', ''].map(find)).toEqual([1, 6, true, 6]);
  });

  it('보관 기간이 지나면 알려 주고, 한 번에 지우고 되돌린다', async () => {
    await open('pet', 'photo');
    receive('pet', '가보기', '2026-01-05');
    receive('pet', '나보기', '2026-01-08');
    receive('photo', '다보기', '2026-06-01');
    replace('home');
    await settle();
    expect(text()).toContain('보관 기간이 지난 동의서가 1장 있습니다.');
    expect(text()).not.toContain('올려 둔 사진');
    at('2027-06-02T10:00:00');
    const { fill } = store.data.sheets[store.data.docs[2].sheet];
    store.change(({ docs }) => (docs[2].fill[fill.find(({ name }) => name === '쓰는 기간').id] = '1년'));
    replace('home');
    await settle();
    expect(text()).toContain('보관 기간이 지난 동의서가 3장 있습니다.');
    expect(text()).toContain('올려 둔 사진과 영상이 있으면 먼저 내리세요.');
    await tap('3장 지우기');
    expect([store.data.docs.length, Object.keys(store.data.sheets).length, said()]).toEqual([0, 0, '보관 기간이 지난 동의서 3장을 지웠습니다.']);
    await tap('되돌리기');
    expect([store.data.docs.length, Object.keys(store.data.sheets).length]).toEqual([3, 2]);
  });

  it('문장과 가게 이름을 고쳐도 받은 것은 그대로다', async () => {
    const [id] = await open('own');
    receive('own', '김보기', '2027-01-05');
    store.change((data) => {
      data.shop = '새 이름';
      data.forms = data.forms.map(form => ({ ...form, title: '새 제목' }));
    });
    expect(store.data.forms[0].id).toBe(id);
    replace('sheet', { id: store.data.docs[0].id });
    await settle();
    expect(title()).toBe('김보기동의서');
    expect(store.data.sheets[store.data.docs[0].sheet]).toMatchObject({ title: '동의서', shop: '보기 애견미용' });
  });

  it('메모는 잠깐 멈추면 저장되고, 지운 것은 되돌린다', async () => {
    await open('own');
    receive('own', '김보기', '2027-01-05');
    replace('home');
    await settle();
    await tap('김보기');
    type(['가게 메모', '오후에 전화']);
    await new Promise(resolve => setTimeout(resolve, 350));
    expect(store.data.docs[0].memo).toBe('오후에 전화');
    type(['가게 메모', '곧 지움']);
    await tap('이 동의서 지우기');
    expect([title(), said(), store.data.docs.length]).toEqual(['동의서', '김보기, 1월 5일에 받은 동의서를 지웠습니다.', 0]);
    await new Promise(resolve => setTimeout(resolve, 350)); // 지운 뒤에 메모를 저장하려고 해도 탈이 없다
    await tap('되돌리기');
    expect(store.data.docs.length).toBe(1);
  });

  it('자리가 얼마 남지 않으면 먼저 보관하게 하고, 그다음에 오래된 것을 지우게 한다', async () => {
    await open('own');
    store.change((data) => {
      const sheet = frozen(data.forms[0], data);
      const one = sealed(sheet, { fill: {}, ask: {}, agree: {}, info: {}, guard: {} }, { sheet: 's', day: '2027-01-05', time: '10:00', sign: { w: 300, h: 200, ink: 'oB'.repeat(2600) } });
      data.sheets = { s: sheet };
      data.docs = Array.from({ length: 401 }, (_, i) => ({ ...one, id: `d${i}`, day: i < 200 ? '2027-01-04' : '2027-01-05' }));
    });
    replace('home');
    await settle();
    expect(text()).toContain('자리가 얼마 남지 않았습니다. 먼저 파일로 보관하세요.');
    store.setFiled('2027-01-07');
    replace('home');
    await settle();
    await tap('오래된 200장 지우기');
    expect([said(), store.data.docs.length, store.data.docs.every(({ day }) => day === '2027-01-05')]).toEqual(['오래된 동의서 200장을 지웠습니다.', 201, true]);
    expect(text()).not.toContain('자리가 얼마 남지 않았습니다.');
  });

  it('스무 장까지 보이고 나머지는 눌러서 본다', async () => {
    await open('own');
    Array.from({ length: 23 }, (_, i) => receive('own', `손님${i}`, '2027-01-05'));
    replace('home');
    await settle();
    expect(got().length).toBe(20);
    await tap('3장 더 보기');
    expect(got().length).toBe(23);
  });
});

describe('빈 종이', () => {
  it('손으로 적을 종이를 보낸다', async () => {
    await open('pet');
    await tap('애견 미용 동의서', '빈 종이로 뽑기', 'A4 PDF로 보내기');
    expect([title(), sent.files.map(({ name }) => name)]).toEqual(['빈 종이애견 미용 동의서', ['애견 미용 동의서 빈 양식.pdf']]);
  });
});
