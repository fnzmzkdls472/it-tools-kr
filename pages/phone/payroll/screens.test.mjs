// 사장님이 누르는 대로 눌러 본다. 그림과 모양은 브라우저에서 따로 본다
import { Blob, File } from 'node:buffer';
import { TextDecoder, TextEncoder } from 'node:util';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { sheets } from '../core/read-xlsx.mjs';
import { go, refresh, replace, setShared } from '../core/ui.js';
import { HAND, paperOf } from '../../clock/hand.js';
import { bring } from './come.js';
import { clock } from './clock.js';
import { unlockFrom } from './gate.js';
import { empty, newPerson, newTerms } from './model.js';
import { plan } from './plan.js';
import { store } from './state.js';

vi.stubGlobal('TextDecoder', TextDecoder);
vi.stubGlobal('TextEncoder', TextEncoder);
const KEY = 'A'.repeat(43);
const sent = vi.hoisted(() => ({ result: 'sent', files: [], copied: '', keys: [], online: true, share: true }));
vi.mock('../core/send.js', async real => ({
  ...await real(),
  canShare: () => sent.share,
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
vi.mock('../../shelf/seal.js', async real => ({
  ...await real(),
  infoOf: (key) => {
    sent.keys.push(key);
    const name = { A: '직원알바급여_2027.xlsx', C: '재고장_2027.xlsx' }[key[0]];
    return sent.online && name ? Promise.resolve({ files: [{ name }] }) : Promise.reject(Object.assign(new Error('x'), { code: sent.online ? 'gone' : 'offline' }));
  },
}));
// 그리는 일은 하지 않고 몇 쪽인지만 센다
vi.mock('../core/pdf.js', async () => {
  const { Blob } = await import('node:buffer');
  return {
    print: (plan, onPage) => {
      const pages = plan({ measure: (text, size) => String(text).length * size * 0.3, fit: text => ({ size: 9, lines: [text] }) });
      onPage?.(new Blob(['png']), pages.length, pages.length);
      return Promise.resolve({ pngs: pages.map(() => new Blob(['png'])), pdf: new Blob([`${pages.length}쪽`]), each: () => pages.map((_, i) => new Blob([`${i + 1}번째`])) });
    },
  };
});

let coming = 0;
for (const name of ['back', 'go']) {
  const real = history[name].bind(history);
  history[name] = (...steps) => {
    coming++;
    real(...steps);
  };
}
addEventListener('popstate', () => (coming = 0));
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function settle(times = 100) {
  await wait(20);
  if (coming > 0 && times > 0) {
    await settle(times - 1);
  }
}
const app = () => document.querySelector('#app');
const clear = text => text.replaceAll('\u00A0', ' ');
const text = () => clear(app().textContent);
const title = () => clear(document.querySelector('.bar h1')?.textContent ?? '목록').replace(/\s+/g, ' ');
const said = () => clear(document.querySelector('.toast p')?.textContent ?? '');
const seen = el => !el.closest('[hidden]') && !el.disabled;
const words = el => clear(el.textContent);
const buttons = () => [...document.querySelectorAll('button, a.btn, .choice label, .pane label, label.yes, .p-week label, summary')].filter(seen);
// 단추의 글이나 그 앞부분으로 찾아 누른다
async function tap(...many) {
  for (const one of many) {
    const all = buttons();
    const found = all.find(el => words(el) === one) ?? all.find(el => el.getAttribute('aria-label') === one) ?? all.find(el => words(el).startsWith(one)) ?? all.find(el => words(el).includes(one));
    if (!found) {
      throw new Error(`단추가 없습니다: ${one}\n${all.map(words).join(' | ')}`);
    }
    found.tagName === 'SUMMARY' ? (found.parentElement.open = !found.parentElement.open) : (found.querySelector('input') ?? found).click();
    await settle();
  }
}
const box = label => [...document.querySelectorAll('#app .field:not(.choice)')].filter(seen).find(row => clear(row.querySelector('label')?.textContent ?? '').startsWith(label))?.querySelector('input, textarea, select') ?? document.querySelector(`#app [aria-label="${label}"]`);
function put(input, value) {
  input.focus();
  input.value = value;
  input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  input.blur();
}
const type = (label, value) => put(box(label), value);
async function goBack() {
  history.back();
  await settle();
}
const net = () => clear(document.querySelector('.total dd')?.textContent ?? '');
const lines = () => [...document.querySelectorAll('.block.list > .line')].map(x => [clear(x.querySelector('.mine').textContent), clear(x.querySelector('.sums').textContent), ...[...x.querySelectorAll('small')].map(words)]);
const day = date => document.querySelector(`.cal button[aria-label^="${date}"]`);
const people = () => store.data.people;
const entry = (id, when = '2027-01') => store.data.months[when]?.who[id];
const hours = (...list) => list.map(x => x * 60);
const one = (name, terms = {}, more = {}) => newPerson({ id: name, name, terms: [{ ...newTerms('2027-01'), hours: hours(0, 5, 0, 5, 0, 5, 0), ...terms }], ...more });

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-02-03T10:00:00'));
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('Blob', Blob);
  vi.stubGlobal('File', File);
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  HTMLCanvasElement.prototype.getContext = () => ({ measureText: () => ({ width: 10 }) });
  document.body.innerHTML = '<button data-start>바로 시작하기</button><div id="app"></div><div class="about"><a href="/excel/staff-pay" data-price="25,000원">급여 엑셀</a><a href="/custom">값과 순서 보기</a></div>';
  history.replaceState(null, '', '/phone/payroll');
  await import('./app.js');
});
afterAll(() => vi.useRealTimers());
// 저장된 것을 바꾸고 첫 화면으로. 오늘은 2027년 2월 3일이라 지난달 급여가 먼저 나온다
async function start(list = [], more = {}) {
  Object.assign(sent, { result: 'sent', files: [], copied: '', keys: [], online: true, share: true });
  setShared({ month: '', on: '' });
  store.change(now => Object.assign(now, empty(), { people: list }, more), 0);
  replace('home');
  await settle();
}
beforeEach(() => start());

describe('직원 적기', () => {
  it('이름과 시급과 요일만 적으면 달력과 실수령액이 나오고, 뒤로 가면 목록이다', async () => {
    await tap('바로 시작하기');
    expect(title()).toBe('직원 적기');
    expect(box('시급').value).toBe('10,700'); // 그달의 최저시급
    await tap('다음: 달력 보기');
    expect(text()).toContain('이름을 적으세요.');
    type('이름', ' 정바다 ');
    await tap('화', '목', '토');
    expect(text()).toContain('하루에 몇 시간인지 적으세요.');
    type('하루 시간', '5');
    expect(text()).toContain('한 주 15시간입니다.');
    await tap('다음: 달력 보기');
    expect([title(), net()]).toEqual(['정바다 2월 급여', '686,640원']);
    await tap('한 달 전');
    expect(text()).toContain('1월에는 다니지 않은 것으로 되어 있습니다.');
    await tap('1월에도 다녔습니다');
    expect(net()).toBe('771,380원');
    expect(people()[0].terms.map(x => x.from)).toEqual(['2027-01', '2027-02']);
    await goBack();
    expect([title(), lines()]).toEqual(['목록', [['정바다', '771,380', '13일, 65시간']]]);
    expect(people()[0]).toMatchObject({ name: '정바다', first: '', last: '' });
  });

  it('아무것도 적지 않고 나오면 남는 것이 없다', async () => {
    await tap('직원 적기');
    expect(people()).toHaveLength(1);
    await goBack();
    expect([people(), title()]).toEqual([[], '목록']);
    await start([one('정바다')]);
    await tap('＋ 직원 적기');
    expect(people()).toHaveLength(2);
    await goBack();
    expect(people().map(x => x.name)).toEqual(['정바다']);
  });

  it('한 달 60시간이 안 되면 고용보험과 세금만 떼는 것으로 골라 둔다. 직접 고른 뒤에는 바꾸지 않는다', async () => {
    await tap('직원 적기');
    type('이름', '박구름');
    await tap('토', '일');
    type('하루 시간', '6');
    expect(people()[0].terms[0]).toMatchObject({ cut: 'job', hours: hours(0, 0, 0, 0, 0, 6, 6) });
    await tap('4대보험과 세금');
    type('하루 시간', '5');
    expect(people()[0].terms[0]).toMatchObject({ cut: 'all', hours: hours(0, 0, 0, 0, 0, 5, 5) });
  });

  it('만 60세가 넘은 분과 65세가 넘어서 새로 온 분을 고르면 떼는 보험이 바뀐다', async () => {
    const [OLD, NEW] = ['만 60세가 넘었습니다', '65세가 넘어서 새로 왔습니다'];
    const guide = () => document.querySelector('#app a[href="/guide/insurance-over-60"]');
    await start([one('정바다', { from: '2026-12' })]);
    await tap('정바다', '약속 고치기', '식대, 가족 수, 신고한 급여');
    expect(buttons().map(words)).toContain('국민연금에 들지 않았습니다');
    expect([buttons().map(words).includes(NEW), guide()]).toEqual([false, null]);
    await tap(OLD);
    expect(people()[0].terms.map(x => [x.from, x.age])).toEqual([['2026-12', 0], ['2027-01', 60]]); // 지난달은 그대로다
    expect(text()).toContain('국민연금을 떼지 않습니다. 60세가 되는 달까지는 떼고, 그다음 달부터입니다. 나이마다 떼는 보험');
    expect(buttons().map(words)).not.toContain('국민연금에 들지 않았습니다'); // 이미 빠졌다
    await tap(NEW);
    expect(people()[0].terms[1].age).toBe(65);
    expect(text()).toContain('국민연금과 고용보험료를 떼지 않습니다. 고용보험료는 사장님만 0.25%를 냅니다.');
    await tap('고용보험과 세금');
    expect(text()).toContain('고용보험료를 떼지 않습니다. 고용보험료는 사장님만');
    await tap(NEW);
    expect([people()[0].terms[1].age, text().includes('고용보험료는 그대로 뗍니다.')]).toEqual([60, true]);
    await tap('프리랜서');
    expect([buttons().map(words).includes(OLD), guide()?.closest('[hidden]') !== null]).toEqual([false, true]);
    await tap('4대보험과 세금', NEW, OLD); // 60세를 끄면 둘 다 꺼진다
    expect(people()[0].terms.map(x => [x.from, x.age])).toEqual([['2026-12', 0]]);
    expect([buttons().map(words).includes(NEW), guide()]).toEqual([false, null]);
    await tap(OLD);
    expect([...document.querySelectorAll('label.yes')].filter(seen).filter(x => x.querySelector('input').checked).map(words)).toEqual([OLD]);
    expect(buttons().find(x => words(x) === '이분을 지우기').className).toBe('btn line del'); // 흰 바탕에 빨간 글
    await tap('달력으로');
    expect(net()).toBe('813,180원'); // 856,000 - 30,080 - 4,180 - 8,560
    expect(text()).toContain('화·목·토 5시간, 4대보험과 세금, 60세 넘음');
    expect(text()).toContain('사장님이 낼 보험료 44,960원');
  });

  it('요일마다 다른 시간을 적고, 도로 끄면 하루 시간 하나로 돌아온다', async () => {
    await tap('직원 적기');
    await tap('월', '화');
    type('하루 시간', '8');
    await tap('요일마다 시간이 다릅니다');
    type('화요일 시간', '4:30');
    type('토요일 시간', '6');
    expect(people()[0].terms[0].hours).toEqual([480, 270, 0, 0, 0, 360, 0]);
    type('월요일 시간', '');
    expect(people()[0].terms[0].hours).toEqual([0, 270, 0, 0, 0, 360, 0]);
    type('화요일 시간', '네 시간');
    expect(text()).toContain('시간만 적으세요. 예: 4.5 또는 4:30');
    expect(people()[0].terms[0].hours).toEqual([0, 270, 0, 0, 0, 360, 0]);
    type('화요일 시간', '4');
    await tap('요일마다 시간이 다릅니다');
    expect(people()[0].terms[0].hours).toEqual([0, 480, 0, 0, 0, 480, 0]);
  });

  it('급여 방식을 오가도 앞에 적은 금액이 남아 있다', async () => {
    await tap('직원 적기');
    type('시급', '11000');
    await tap('월급');
    expect(people()[0].terms[0]).toMatchObject({ way: 'month', pay: 0 });
    type('월급', '250만');
    expect(people()[0].terms[0].pay).toBe(2500000);
    type('월급', '2.5원');
    expect(text()).toContain('금액만 적으세요.');
    expect(people()[0].terms[0].pay).toBe(2500000);
    await tap('시급');
    expect(people()[0].terms[0]).toMatchObject({ way: 'hour', pay: 11000 });
    await tap('금액 직접');
    expect(buttons().map(words)).not.toContain('월'); // 요일은 묻지 않는다
  });
});

describe('약속 고치기', () => {
  const list = () => [one('정바다', { from: '2026-12', pay: 10320 })];
  it('이달부터 올리면 지난달은 그대로고, 전부터 잘못 적었으면 모두 고친다', async () => {
    await start(list());
    await tap('정바다', '약속 고치기');
    type('시급', '11000');
    expect(people()[0].terms.map(x => [x.from, x.pay])).toEqual([['2026-12', 10320], ['2027-01', 11000]]);
    await tap('전부터 잘못 적음');
    expect(people()[0].terms.map(x => [x.from, x.pay])).toEqual([['2026-12', 11000]]);
    await tap('1월부터 바뀜');
    type('시급', '10320');
    expect(people()[0].terms.map(x => [x.from, x.pay])).toEqual([['2026-12', 10320]]); // 바뀐 것이 없으면 적지 않는다
    await tap('달력으로');
    expect(title()).toBe('정바다 1월 급여');
  });

  it('처음 나온 날을 잘못 골랐다가 고쳐도 남는 것이 없다. 그 뒤에 시급을 고쳐도 앞의 달이 사라지지 않는다', async () => {
    await start([one('정바다', { from: '2027-02' })]);
    await tap('정바다', '약속 고치기');
    type('처음 나온 날', '2026-12-07');
    expect(people()[0].terms.map(x => x.from)).toEqual(['2026-12', '2027-02']);
    type('처음 나온 날', '2027-01-11');
    expect(people()[0]).toMatchObject({ first: '2027-01-11', terms: [{ from: '2027-01' }, { from: '2027-02' }] });
    type('시급', '11000');
    expect(people()[0].terms.map(x => [x.from, x.pay])).toEqual([['2027-01', 11000], ['2027-02', 11000]]);
    await tap('처음 나온 날 지우기');
    expect(people()[0].first).toBe('');
  });

  it('그만둔 분은 다음 달부터 목록에 없고, 따로 모아 보여 준다', async () => {
    await start(list());
    await tap('정바다', '약속 고치기');
    type('마지막 날', '2027-01-20');
    await goBack();
    expect(text()).toContain('떼기 전');
    await goBack();
    expect(lines()[0][2]).toBe('8일, 40시간');
    await tap('한 달 뒤');
    expect(text()).toContain('2월에 다닌 분이 없습니다.');
    await tap('2월에 없는 분 1명', '정바다');
    expect(text()).toContain('2월에는 다니지 않은 것으로');
    await tap('2월에도 다녔습니다');
    expect([people()[0].last, day('2월 4일').textContent]).toEqual(['', '45']);
  });

  it('지우면 달마다 적은 것도 함께 지우고, 되돌리면 모두 돌아온다', async () => {
    await start([...list(), one('이하늘')], { months: { '2027-01': { payday: '', who: { 정바다: { night: 60 }, 이하늘: { night: 30 } } } } });
    await tap('정바다', '약속 고치기', '이분을 지우기');
    expect([title(), people().map(x => x.name), store.data.months['2027-01'].who]).toEqual(['목록', ['이하늘'], { 이하늘: { night: 30 } }]);
    expect(said()).toBe('정바다 님을 지웠습니다.');
    await tap('되돌리기');
    expect([people().map(x => x.name), entry('정바다')]).toEqual([['정바다', '이하늘'], { night: 60 }]);
  });

  it('최저임금보다 적은 분들을 한꺼번에 올리고, 되돌릴 수 있다', async () => {
    await start([...list(), one('이하늘', { from: '2026-12', way: 'month', pay: 2156880, hours: hours(8, 8, 8, 8, 8, 0, 0) }), one('최나무', { from: '2026-12', way: 'sum', pay: 0 })]);
    expect(text()).toContain('정바다, 이하늘의 급여가 최저임금보다 적습니다.');
    expect(lines()[0]).toContain('최저임금보다 적습니다');
    await tap('1월부터 최저임금으로 올리기');
    expect(people().map(x => x.terms.map(y => [y.from, y.pay]))).toEqual([[['2026-12', 10320], ['2027-01', 10700]], [['2026-12', 2156880], ['2027-01', 2236300]], [['2026-12', 0]]]);
    expect(text()).not.toContain('최저임금보다 적습니다');
    await tap('되돌리기');
    expect(people()[0].terms).toHaveLength(1);
  });
});

describe('한 분의 달력', () => {
  it('결근한 날을 누르면 그만큼 줄고, 정한 대로로 돌리면 돌아온다', async () => {
    await start([one('정바다')]);
    await tap('정바다');
    day('1월 12일').click();
    await tap('결근');
    expect([net(), people()[0].marks]).toEqual(['686,640원', { '2027-01-12': { kind: 'gone' } }]);
    expect(text()).toContain('1월 급여가 85,600원 줄었습니다.');
    await tap('정한 대로');
    expect([net(), people()[0].marks]).toEqual(['771,380원', {}]);
  });

  it('달을 걸치는 주에 고친 날은 다음 달 화면에도 그대로 있다', async () => {
    await start([one('정바다', { from: '2026-12' })]);
    setShared({ month: '2026-12', on: '2027-02-03' });
    await tap('정바다');
    day('12월 31일').click();
    await tap('결근', '한 달 뒤');
    expect(day('12월 31일').textContent).toBe('31결근');
    expect(net()).not.toBe('771,380원');
  });

  it('더 줄 돈과 뺄 돈을 적는다. 잘못 적은 금액은 알리고 세지 않는다', async () => {
    await start([one('정바다')]);
    await tap('정바다', '＋ 더 줄 돈');
    type('더 줄 돈: 무엇', '명절 떡값');
    type('더 줄 돈: 금액', '5만');
    expect([entry('정바다'), box('더 줄 돈: 금액').value, net()]).toEqual([{ more: [{ what: '명절 떡값', won: 50000 }] }, '50,000', '820,880원']);
    type('더 줄 돈: 금액', '100000000');
    expect(text()).toContain('금액만 적으세요. 예: 50,000');
    expect(entry('정바다').more).toEqual([{ what: '명절 떡값', won: 0 }]);
    type('더 줄 돈: 금액', '5만');
    await tap('＋ 뺄 돈');
    expect(box('더 줄 돈: 금액').value).toBe('50,000');
    type('뺄 돈: 금액', '100,000');
    expect([entry('정바다').less, net()]).toEqual([[{ what: '', won: 100000 }], '720,880원']);
    await tap('더 줄 돈 명절 떡값 빼기');
    expect([entry('정바다'), net()]).toEqual([{ less: [{ what: '', won: 100000 }] }, '671,380원']);
    await goBack();
    expect(lines()).toEqual([['정바다', '671,380', '13일, 65시간']]);
  });

  it('고지서 금액으로 고치고, 비우면 셈한 금액으로 돌아간다', async () => {
    await start([one('정바다')]);
    await tap('정바다', '고지서 금액으로 고치기');
    expect([...document.querySelectorAll('.p-fold .field label')].filter(seen).map(words)).toEqual(['국민연금', '건강보험', '장기요양', '고용보험', '소득세', '지방\u200B소득세']);
    expect(box('건강보험').placeholder).toBe('30,080');
    type('건강보험', '31000');
    expect([entry('정바다'), net()]).toEqual([{ fix: { health: 31000 } }, '770,460원']);
    type('건강보험', '');
    expect([entry('정바다'), net()]).toEqual([undefined, '771,380원']);
  });

  it('밤에 일한 시간은 5명 이상일 때만 묻는다', async () => {
    await start([one('정바다')]);
    await tap('정바다');
    expect(seen(box('밤에 일한 시간') ?? document.createElement('i')) && box('밤에 일한 시간') !== null).toBe(false);
    await start([one('정바다')], { rules: [{ from: '2026-12', five: true, split: 6 }] });
    await tap('정바다');
    type('밤에 일한 시간', '2');
    expect([entry('정바다'), net()]).toEqual([{ night: 120 }, '781,980원']);
    type('밤에 일한 시간', '100');
    expect(text()).toContain('이달에 일한 65시간보다 많아서 그만큼만 셉니다.');
  });

  it('금액을 직접 적는 분은 달력 대신 금액 칸이 나온다', async () => {
    await start([one('최나무', { way: 'sum', pay: 0, cut: 'free' })]);
    expect(lines()).toEqual([['최나무', '0', '1월 급여를 아직 적지 않았습니다']]);
    await tap('최나무');
    expect(document.querySelector('.cal')).toBe(null);
    type('이달 급여', '1200000');
    expect([entry('최나무'), net()]).toEqual([{ sum: 1200000 }, '1,173,600원']);
    expect(buttons().map(words)).toContain('지급내역서 보기');
  });
});

describe('명세서', () => {
  it('보내면 보냈다고 적고 다음 분으로 이어 준다. 마지막 분까지 보내면 끝났다고 한다', async () => {
    await start([one('정바다'), one('이하늘')], { shop: '보기카페' });
    await tap('정바다', '임금명세서 보기');
    expect([title(), location.pathname]).toEqual(['정바다 1월 임금명세서', '/phone/payroll/sheet']);
    await tap('PDF로 보내기');
    expect(sent.files.map(x => x.name)).toEqual(['2027년 1월 임금명세서 정바다.pdf']);
    expect(entry('정바다')).toEqual({ sent: { at: '2027-02-03', won: 771380 } });
    await tap('다음 분: 이하늘');
    expect(title()).toBe('이하늘 1월 임금명세서');
    await tap('휴대폰에 저장');
    expect(entry('이하늘')).toEqual({ sent: { at: '2027-02-03', won: 771380, saved: true } });
    expect(text()).toContain('명세서를 모두 보냈거나 저장했습니다.');
    await goBack();
    expect([title(), location.pathname]).toEqual(['이하늘 1월 급여', '/phone/payroll']);
    await goBack();
    expect(lines().map(x => x[3])).toEqual(['2월 3일에 명세서 보냄', '2월 3일에 명세서 저장함']);
  });

  it('보내기를 그만두면 보냈다고 적지 않는다', async () => {
    await start([one('정바다')], { shop: '보기카페' });
    sent.result = 'closed';
    await tap('정바다', '임금명세서 보기', 'PDF로 보내기');
    expect(entry('정바다')).toBeUndefined();
  });

  it('보낸 뒤에 금액이 달라지면 목록과 달력과 명세서에서 알린다', async () => {
    await start([one('정바다')], { months: { '2027-01': { payday: '', who: { 정바다: { sent: { at: '2027-02-02', won: 700000 } } } } } });
    expect(lines()[0]).toContain('명세서에는 700,000원이었습니다');
    await tap('정바다');
    expect(text()).toContain('2월 2일에 명세서 보냄. 그 뒤에 금액이 달라졌습니다(그때 700,000원). 다시 보내세요.');
    await tap('임금명세서 보기');
    expect(text()).toContain('다시 보내세요.');
    await tap('글로 복사하기');
    expect(sent.copied).toContain('2027년 1월 임금명세서\n정바다 님');
    expect(sent.copied).toContain('771,380원');
  });

  it('급여가 없는 달에는 만들지 않는다', async () => {
    await start([one('정바다', { hours: hours(0, 0, 0, 0, 0, 0, 0) })]);
    expect(lines()[0][2]).toBe('일한 날을 아직 적지 않았습니다');
    await tap('정바다', '임금명세서 보기');
    expect(text()).toContain('1월에 적은 급여가 없습니다.');
  });

  it('여러 분을 한 파일로 만들고 모두 준 것으로 표시한다', async () => {
    await start([one('정바다'), one('이하늘'), one('최나무', { way: 'sum', pay: 0 })], { shop: '보기카페' });
    await tap('명세서 모두 한 파일로');
    expect(text()).toContain('2명의 명세서를 2쪽에 담았습니다.'); // 급여를 적지 않은 분은 뺀다
    await tap('한 장에 두 분');
    expect(text()).toContain('2명의 명세서를 1쪽에 담았습니다.');
    await tap('한 파일로 보내기');
    expect(sent.files.map(x => x.name)).toEqual(['2027년 1월 임금명세서 2명 인쇄용(직원에게 보내지 마세요).pdf']);
    await tap('2명 모두 준 것으로 표시하기');
    expect([title(), said()]).toEqual(['목록', '2명에게 명세서를 준 것으로 표시했습니다.']);
    expect(['정바다', '이하늘', '최나무'].map(x => Boolean(entry(x)?.sent))).toEqual([true, true, false]);
    await tap('되돌리기');
    expect(entry('정바다')).toBeUndefined();
  });
});

describe('이체할 돈', () => {
  const list = () => [one('정바다', {}, { bank: '가나은행 000-0000-0000 정바다' }), one('이하늘')];
  it('계좌와 금액을 하나씩 복사하고, 보낸 분은 목록에서 빠진다', async () => {
    await start(list());
    await tap('이체할 돈 2명');
    expect([title(), net()]).toEqual(['1월 이체할 돈', '1,542,760원']);
    await tap('정바다 님의 계좌 복사');
    expect([sent.copied, said()]).toEqual(['가나은행 000-0000-0000 정바다', '정바다 님의 계좌를 복사했습니다.']);
    await tap('정바다 님의 금액 복사');
    expect(sent.copied).toBe('771380'); // 은행 앱에 그대로 붙여 넣는다
    await tap('목록을 글로 복사하기');
    expect(sent.copied).toBe('2027년 1월 급여 이체 목록\n정바다 771,380원 가나은행 000-0000-0000 정바다\n이하늘 771,380원\n합계 1,542,760원');
    await tap('정바다 님에게 보냄');
    expect([net(), entry('정바다')]).toEqual(['771,380원', { paid: { at: '2027-02-03', won: 771380 } }]);
    await tap('되돌리기');
    expect(entry('정바다')).toBeUndefined();
    await tap('2명 모두 보낸 것으로 적기');
    expect(text()).toContain('모두 보냈습니다.');
    await tap('이하늘 님에게 안 보낸 것으로');
    expect([net(), entry('이하늘')]).toEqual(['771,380원', undefined]);
    await goBack();
    expect(buttons().map(words)).toContain('이체할 돈 1명');
  });

  it('보낸 뒤에 급여가 늘면 더 보낼 돈만, 줄면 더 보냈다고 알린다', async () => {
    await start(list(), { months: { '2027-01': { payday: '', who: { 정바다: { paid: { at: '2027-02-02', won: 700000 } }, 이하늘: { paid: { at: '2027-02-02', won: 800000 } } } } } });
    expect(lines().map(x => x[x.length - 1])).toEqual(['더 보낼 돈 71,380원', '28,620원을 더 보냈습니다']);
    await tap('이체할 돈 1명');
    expect(net()).toBe('71,380원');
    expect(text()).toContain('1월 급여 771,380원에서 이미 보낸 700,000원을 뺀 돈입니다.');
    expect(text()).toContain('그 뒤에 급여가 줄어서 28,620원을 더 보낸 것이 됩니다.');
    await tap('정바다 님에게 보냄');
    expect(entry('정바다').paid.won).toBe(771380);
  });

  it('계좌를 적지 않은 분은 바로 적으러 간다', async () => {
    await start(list());
    await tap('이체할 돈 2명', '이하늘 님의 계좌 적기');
    type('은행과 계좌', '다라은행 111');
    await goBack();
    expect([title(), text().includes('다라은행 111')]).toEqual(['1월 이체할 돈', true]);
  });
});

describe('가게와 급여대장', () => {
  it('5명 이상인지는 고른 달부터 바뀌고, 급여 주는 날은 그달만 다르게 할 수 있다', async () => {
    await start([one('정바다', { from: '2026-12' })]);
    await tap('골라 두기');
    type('가게 이름', '보기카페');
    await tap('5명 이상');
    expect(store.data).toMatchObject({ shop: '보기카페', rules: [{ from: '2026-12', five: false }, { from: '2027-01', five: true }] });
    await tap('전부터 잘못 적음');
    expect(store.data.rules).toEqual([{ from: '2026-12', five: true, split: 6 }]);
    expect(text()).toContain('1월 급여는 2027년 2월 10일에 줍니다.');
    await tap('같은 달');
    type('며칠', '31');
    expect(text()).toContain('1월 급여는 2027년 1월 31일에 줍니다.');
    type('1월만', '2027-02-05');
    expect(text()).toContain('1월 급여는 2027년 2월 5일에 줍니다.');
    await goBack();
    expect(text()).toContain('급여 주는 날 2월 5일');
    expect(text()).not.toContain('골라 두기');
  });

  it('급여대장을 엑셀과 PDF로 보낸다', async () => {
    await start([one('정바다'), one('이하늘', { way: 'month', pay: 2400000, hours: hours(8, 8, 8, 8, 8, 0, 0), meal: 150000 })], { shop: '보기카페' });
    await tap('급여대장', '엑셀 파일로 보내기');
    expect(sent.files.map(x => x.name)).toEqual(['2027년 1월 급여대장 보기카페.xlsx']);
    const [{ name, cells }] = await sheets(sent.files[0]);
    expect([name, cells.A6, cells.A7, cells.A8]).toEqual(['2027년 1월 급여대장', '정바다', '이하늘', '합계 2명']);
    await tap('PDF로 보내기');
    expect(sent.files.map(x => x.name)).toEqual(['2027년 1월 급여대장 보기카페.pdf']);
  });
});

describe('세 명부터', () => {
  const two = () => [one('정바다'), one('이하늘')];
  it('두 명까지는 그냥 적고, 세 명부터는 산 주소를 묻는다. 맞는 주소면 열리고 열쇠는 남기지 않는다', async () => {
    await start([one('정바다')]);
    await tap('＋ 직원 적기');
    expect(title()).toBe('직원 적기');
    await start(two());
    await tap('＋ 직원 적기');
    expect(title()).toBe('세 명부터 쓰려면');
    expect(text()).toContain('저희가 파는 급여 엑셀(25,000원, 한 번만 결제)을 산 분이 씁니다.');
    expect(document.querySelector('#app a.btn').getAttribute('href')).toBe('/excel/staff-pay');
    type('받은 주소', '모르겠어요');
    await tap('확인하기');
    expect([text().includes('처음부터 끝까지 붙여 넣으세요.'), sent.keys]).toEqual([true, []]);
    type('받은 주소', `https://too-liz.com/get/${'B'.repeat(43)}`);
    await tap('확인하기');
    expect(text()).toContain('이 주소로 산 것을 찾지 못했습니다.');
    sent.online = false;
    type('받은 주소', `https://too-liz.com/get/${KEY}`);
    await tap('확인하기');
    expect(text()).toContain('인터넷이 되는지 보고 다시 눌러 주세요.');
    expect(store.data.open).toBe('');
    sent.online = true;
    type('받은 주소', `주소는 https://too-liz.com/get/${KEY} 입니다`);
    await tap('확인하기');
    expect([title(), store.data.open, said()]).toEqual(['목록', '2027-02-03', '급여 엑셀을 산 것을 확인했습니다. 이제 한 달에 20명까지 적을 수 있습니다.']);
    expect(sent.keys.pop()).toBe(KEY);
    expect(JSON.stringify({ ...localStorage })).not.toContain(KEY);
    await tap('＋ 직원 적기');
    expect([title(), people().length]).toEqual(['직원 적기', 3]);
  });

  it('다른 파일을 산 주소로는 열리지 않는다', async () => {
    await start(two());
    await tap('＋ 직원 적기');
    type('받은 주소', `https://too-liz.com/get/${'C'.repeat(43)}`);
    await tap('확인하기');
    expect([text().includes('급여 엑셀을 산 주소가 아닙니다.'), store.data.open]).toEqual([true, '']);
  });

  it('받은 주소의 화면에서 눌러 오면 바로 열린다', async () => {
    await unlockFrom(KEY);
    expect([store.data.open, said()]).toEqual(['2027-02-03', '급여 엑셀을 산 것을 확인했습니다. 이제 한 달에 20명까지 적을 수 있습니다.']);
    await start();
    await unlockFrom('B'.repeat(43));
    expect([store.data.open, said().startsWith('이 주소로 산 것을 찾지 못했습니다.')]).toEqual(['', true]);
  });

  it('그만둔 분은 세지 않는다', async () => {
    await start([one('정바다'), one('이하늘', {}, { last: '2027-01-15' })]);
    await tap('한 달 뒤', '＋ 직원 적기');
    expect(title()).toBe('직원 적기');
  });

  it('급여 엑셀을 팔지 않을 때는 모두 무료다', async () => {
    const link = document.querySelector('.about a[data-price]');
    link.removeAttribute('data-price');
    await start(two());
    await tap('＋ 직원 적기');
    expect(title()).toBe('직원 적기');
    link.dataset.price = '25,000원';
  });

  it('한 달에 스무 명까지다', async () => {
    await start(Array.from({ length: 20 }, (_, i) => one(`직원${i}`)), { open: '2027-01-02' });
    await tap('＋ 직원 적기');
    expect([title(), said(), people().length]).toEqual(['목록', '한 달에 20명까지 적을 수 있습니다.', 20]);
  });
});

describe('알바 급여 계산기에서 넘어온 분', () => {
  const made = (more = {}, terms = {}, rest = {}) => sessionStorage.setItem('too-liz.wage-hand', JSON.stringify({
    month: '2027-01',
    person: { name: '정바다', first: '', last: '', marks: { '2027-01-12': { kind: 'gone' } }, gives: {}, terms: [{ from: '2027-01', way: 'hour', pay: 10700, hours: hours(0, 5, 0, 5, 0, 5, 0), packed: false, cut: 'all', off: [], told: 0, family: 1, kids: 0, meal: 0, ...terms }], ...more },
    entry: { night: 0, more: [], less: [{ what: '미리 준 돈', won: 10000 }] },
    shop: '보기카페',
    rule: { five: false, split: 6 },
    payday: '',
    early: false,
    ...rest,
  }));
  const come = async () => {
    bring();
    await settle();
  };

  it('그분을 적고 달력을 연다. 가게 이름도 함께 온다', async () => {
    made();
    await come();
    expect([title(), net(), said()]).toEqual(['정바다 1월 급여', '676,640원', '정바다 님의 1월 급여를 옮겼습니다. 이제 이 휴대폰에 남습니다.']);
    expect([store.data.shop, sessionStorage.getItem('too-liz.wage-hand')]).toEqual(['보기카페', null]);
    await goBack();
    expect(lines()).toEqual([['정바다', '676,640', '12일, 60시간']]);
    await come(); // 넘어온 것이 더 없으면 아무 일도 없다
    expect([title(), people().length]).toEqual(['목록', 1]);
  });

  it('이름을 적지 않았으면 이름부터 묻는다. 두 번 눌러도 한 분이다', async () => {
    made({ name: '' });
    await come();
    expect([title(), said(), box('이름').value]).toEqual(['직원 적기', '계산기에 적은 것을 옮겼습니다. 이름을 적어 두세요.', '']);
    await goBack();
    made({ name: '' });
    await come();
    expect(people()).toHaveLength(1);
    await goBack();
    made({ name: '' }, { pay: 12000 });
    await come();
    expect(people()).toHaveLength(2);
  });

  it('이름이 같은 분은 그달의 것만 바꾸고, 되돌릴 수 있다', async () => {
    const before = one('정바다', { from: '2026-12', pay: 10320 }, { bank: '가나은행 000', marks: { '2026-12-31': { kind: 'gone' }, '2027-01-05': { kind: 'gone' } } });
    await start([before, one('이하늘')], { shop: '우리가게' });
    made({}, { pay: 11000 });
    await come();
    expect(people()).toHaveLength(2);
    expect(people()[0]).toMatchObject({ bank: '가나은행 000', marks: { '2026-12-31': { kind: 'gone' }, '2027-01-12': { kind: 'gone' } }, terms: [{ from: '2026-12', pay: 10320 }, { from: '2027-01', pay: 11000 }] });
    expect([people()[0].marks['2027-01-05'], store.data.shop, said()]).toEqual([undefined, '우리가게', '정바다 님의 1월 급여를 계산기에 적은 것으로 바꿨습니다.']);
    await tap('되돌리기');
    expect(people()[0]).toEqual(before);
  });

  it('세 명째면 산 주소를 묻고, 열리면 이어서 옮긴다', async () => {
    await start([one('이하늘'), one('최나무')]);
    made();
    await come();
    expect([title(), people().length]).toEqual(['세 명부터 쓰려면', 2]);
    type('받은 주소', `https://too-liz.com/get/${KEY}`);
    await tap('확인하기');
    expect([title(), people().length, said()]).toEqual(['정바다 1월 급여', 3, '급여 엑셀을 산 것을 확인했습니다. 이제 한 달에 20명까지 적을 수 있습니다. 정바다 님의 1월 급여를 옮겼습니다. 이제 이 휴대폰에 남습니다.']);
    await goBack();
    expect(title()).toBe('목록');
  });

  it('가게에 골라 둔 직원 수가 계산기와 다르면 알린다', async () => {
    await start([one('이하늘')], { shop: '우리가게', rules: [{ from: '2026-12', five: true, split: 6 }] });
    made();
    await come();
    expect(said()).toBe('정바다 님의 1월 급여를 옮겼습니다. 이제 이 휴대폰에 남습니다. 가게에 골라 둔 \'5명 이상\'으로 계산합니다.');
  });

  it('깨진 것이나 쓸 수 없는 달은 버린다', async () => {
    for (const bad of ['{', 'null', '{}', '{"month":"2030-01","person":{"name":"가","terms":[{}]}}', '{"month":"2027-01","person":{"name":"","terms":[]}}', '{"month":"__proto__","person":{"name":"가","terms":[{}]}}']) {
      sessionStorage.setItem('too-liz.wage-hand', bad);
      await come();
      expect([title(), people()], bad).toEqual(['목록', []]);
    }
    sessionStorage.clear();
  });
});

describe('근무표에서 시간 가져오기', () => {
  const PLAN = 'too-liz.schedule';
  // 1월에 걸친 다섯 주. 이하늘은 월수금, 정바다는 화목토에 5시간씩이다
  const weeks = ['2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25'];
  const HABIT = { 이하늘: 'a - a - a - -', 정바다: '- a - a - a -', 박구름: 'a a - - - - -', 최나무: '- - a a - - -' };
  function paper(names = ['이하늘', '정바다'], change = () => {}) {
    const days = {};
    weeks.forEach(week => names.forEach((name, i) => (HABIT[name] ?? HABIT.이하늘).split(' ').forEach((cell, k) => {
      const day = new Date(Date.parse(`${week}T00:00:00Z`) + k * 864e5).toISOString().slice(0, 10);
      cell !== '-' && ((days[day] ??= {})[`s${i}`] = cell);
    })));
    const data = { shop: '보기카페', first: 1, people: names.map((name, i) => ({ id: `s${i}`, name })), shifts: [{ id: 'a', name: '오픈', from: '09:00', to: '14:00' }, { id: 'x', name: '대타' }], days };
    change(data);
    return data;
  }
  const write = (...args) => localStorage.setItem(PLAN, JSON.stringify({ v: 1, data: paper(...args) }));
  const blocks = () => [...document.querySelectorAll('.p-plan')].filter(x => x.querySelector('.p-who'));
  const block = name => blocks().find(x => words(x.querySelector('.p-who')).startsWith(name));
  const pick = name => block(name).querySelector('select');
  const small = () => words(buttons().find(x => words(x).startsWith('근무표에서 시간 가져오기'))).replace('근무표에서 시간 가져오기', '');
  const act = () => words(document.querySelector('.dock .btn'));
  async function choose(name, value) {
    const select = pick(name);
    select.value = [...select.options].find(x => clear(x.textContent) === value).value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
  }
  beforeEach(() => localStorage.removeItem(PLAN));

  it('근무표를 쓰던 분은 첫 화면에서 바로 시작한다. 시급만 고치면 목록에 실수령액이 나온다', async () => {
    write();
    await start();
    await tap('근무표에 적은 시간으로 시작하기');
    expect([title(), blocks().map(x => words(x.querySelector('.p-who'))), act()]).toEqual(['근무표에서 시간 가져오기', ['이하늘13일, 65시간', '정바다13일, 65시간'], '2명의 시간 가져오기']);
    expect(words(block('이하늘'))).toContain('실수령액 771,380원');
    expect(words(block('이하늘'))).toContain('이렇게 적습니다: 월·수·금 5시간, 4대보험과 세금 떼기.');
    const wage = block('이하늘').querySelector('input[type=text]');
    expect(wage.value).toBe('10,700');
    put(wage, '');
    await tap('2명의 시간');
    expect([title(), words(block('이하늘'))]).toEqual(['근무표에서 시간 가져오기', expect.stringContaining('시급을 적으세요.')]);
    put(wage, '9000');
    expect(words(block('이하늘'))).toContain('최저시급은 10,700원입니다');
    put(wage, '12,000');
    expect(words(block('이하늘'))).toContain('실수령액 865,080원');
    await tap('2명의 시간');
    expect([title(), said(), lines()]).toEqual(['목록', '2명의 1월 근무를 근무표에서 가져왔습니다.', [['이하늘', '865,080', '13일, 65시간'], ['정바다', '771,380', '13일, 65시간']]]);
    expect(small()).toBe('근무표와 같습니다');
    await tap('되돌리기');
    expect(people()).toEqual([]);
  });

  it('근무표를 고치면 목록에서 알리고, 다시 가져와도 달력에서 고친 날은 그대로 둔다', async () => {
    write();
    await start([one('정바다')]);
    expect(small()).toBe('근무표에만 있는 분 1명');
    await tap('근무표에서 시간 가져오기', '2명의 시간'.replace('2', '1'));
    expect(people().map(x => [x.name, x.plan, Object.keys(x.marks)])).toEqual([['정바다', 's1', []], ['이하늘', 's0', []]]);

    await tap('정바다');
    day('1월 5일').click();
    await tap('결근');
    await goBack();
    write(['이하늘', '정바다'], ({ days }) => {
      delete days['2027-01-07'].s1; // 목요일을 쉬고 금요일에 나왔다
      days['2027-01-08'].s1 = '10:00-13:00';
    });
    await start(people());
    expect(small()).toBe('시간이 다른 분 1명');
    await tap('근무표에서 시간 가져오기');
    expect(words(block('이하늘'))).toContain('근무표와 같습니다.');
    const said1 = words(block('정바다'));
    for (const part of ['달력에서 2일이 바뀝니다.', '직접 고친 날은 그대로 둡니다: 1월 5일 결근.', '→']) {
      expect(said1).toContain(part);
    }
    await tap('직접 고친 것도 근무표대로 바꾸기');
    expect(words(block('정바다'))).toContain('달력에서 3일이 바뀝니다.');
    await tap('직접 고친 것도 근무표대로 바꾸기', '1명의 시간');
    expect(people()[0].marks).toEqual({ '2027-01-05': { kind: 'gone' }, '2027-01-07': { kind: 'off', plan: true }, '2027-01-08': { kind: 'work', minutes: 180, plan: true } });

    // 옮긴 날을 손으로 정한 대로 돌려놓으면 다음에도 그대로다
    await tap('정바다');
    day('1월 7일').click();
    expect(words(document.querySelector('.pane'))).toContain('근무표에 없음');
    await tap('정한 대로');
    await goBack();
    expect(people()[0].marks['2027-01-07']).toBe(undefined);
    expect(small()).toBe('근무표와 같습니다');
    await tap('근무표에서 시간 가져오기');
    expect([words(block('정바다')).includes('1월 5일 결근, 7일 정한 대로.'), act()]).toEqual([true, '목록으로']);
    await tap('목록으로');
    expect([title(), people()[0].marks['2027-01-07']]).toEqual(['목록', undefined]);
  });

  it('이름이 달라 누구인지 모르면 묻는다. 가져오지 않기로 한 분은 다음에 묻지 않는다', async () => {
    write(['이하늘', '구름이', '사장']);
    await start([one('이하늘'), one('박구름')], { open: '2027-01-02' });
    await tap('근무표에서 시간 가져오기');
    expect([act(), [...pick('구름이').options].map(x => clear(x.textContent))]).toEqual(['1명의 시간 가져오기', ['누구인지 고르세요', '새로 적기 (시급)', '새로 적기 (월급)', '박구름', '가져오지 않기']]);
    await tap('1명의 시간');
    expect([title(), words(block('구름이')).includes('누구인지 고르세요.')]).toEqual(['근무표에서 시간 가져오기', true]);
    await choose('구름이', '박구름');
    expect([...pick('사장').options].map(x => clear(x.textContent))).toEqual(['새로 적기 (시급)', '새로 적기 (월급)', '가져오지 않기']); // 이제 남은 분이 없어서 새로 적는 것으로 골라 둔다
    await choose('사장', '가져오지 않기');
    await tap('2명의 시간');
    expect([people().map(x => [x.name, x.plan]), store.data.aside]).toEqual([[['이하늘', 's0'], ['박구름', 's1']], ['s2']]);
    expect(small()).toBe('근무표와 같습니다');
    await tap('근무표에서 시간 가져오기');
    expect([act(), pick('사장').value, words(block('사장')).includes('급여대장에 넣지 않습니다.')]).toEqual(['목록으로', 'not', true]);
  });

  it('무료로는 두 분까지 넣고, 산 주소를 넣고 돌아오면 고르던 것이 남아 있다', async () => {
    write(['이하늘', '정바다', '박구름']);
    await start();
    await tap('근무표에 적은 시간으로 시작하기');
    expect([act(), pick('박구름').value, words(block('박구름')).includes('한 달에 2명까지 적을 수 있어서 넣지 않습니다.')]).toEqual(['2명의 시간 가져오기', 'not', true]);
    expect(text()).toContain('무료로는 한 달에 두 명까지라 1명은 넣지 않습니다.');
    put(block('이하늘').querySelector('input[type=text]'), '11000');
    await choose('박구름', '새로 적기 (시급)'); // 고른 분이 먼저다
    expect([act(), pick('정바다').value]).toEqual(['2명의 시간 가져오기', 'not']);
    await choose('정바다', '새로 적기 (시급)');
    expect(act()).toBe('2명의 시간 가져오기');
    await choose('이하늘', '새로 적기 (시급)');
    await tap('3명의 시간');
    expect(title()).toBe('세 명부터 쓰려면');
    type('받은 주소', `https://too-liz.com/get/${KEY}`);
    await tap('확인하기');
    expect([title(), act(), block('이하늘').querySelector('input[type=text]').value]).toEqual(['근무표에서 시간 가져오기', '3명의 시간 가져오기', '11,000']);
    await tap('3명의 시간');
    expect(lines().map(([name]) => name)).toEqual(['이하늘', '정바다', '박구름']);
  });

  it('근무표에 아무도 적지 않은 주와, 근무가 하나도 없는 분을 알린다', async () => {
    write(['이하늘', '정바다', '최나무'], ({ days }) => {
      Object.keys(days).filter(key => key > '2027-01-24').forEach(key => delete days[key]);
      Object.values(days).forEach(cells => delete cells.s2);
    });
    await start([one('이하늘', { hours: hours(5, 0, 5, 0, 5, 0, 0) }), one('최나무')], { open: '2027-01-02' });
    await tap('근무표에서 시간 가져오기');
    expect(words(block('이하늘'))).toContain('10일, 50시간');
    expect(words(block('이하늘'))).toContain('근무표와 같습니다.');
    expect(text()).toContain('근무표에 아무도 적지 않은 주는 가져오지 않습니다: 1월 25일~31일.');
    expect(text()).toContain('근무표에 1월 근무가 하나도 없는 분: 최나무.');
    const before = words(block('정바다'));
    await tap('똑같이 나왔음');
    expect([before.includes('실수령액 580,710원'), words(block('정바다')).includes('실수령액 771,380원')]).toEqual([true, true]);
    await tap('안 나왔음', '1명의 시간');
    expect(lines()[2]).toEqual(['정바다', '580,710', '10일, 50시간']);
  });

  it('달 중간에 처음 나온 분, 시간을 적지 않은 근무, 이미 보낸 명세서를 알린다', async () => {
    write(['이하늘', '정바다'], ({ days }) => {
      Object.keys(days).filter(key => key < '2027-01-11').forEach(key => delete days[key].s1);
      days['2027-01-05'] = { s0: 'x' };
    });
    await start([one('이하늘', { hours: hours(5, 0, 5, 0, 5, 0, 0) })], { months: { '2027-01': { payday: '', who: { 이하늘: { sent: { at: '2027-02-01', won: 771380 } } } } } });
    await tap('근무표에서 시간 가져오기');
    expect(words(block('이하늘'))).toContain('근무표에 시간이 없어서 넣지 못한 날: 1월 5일. 가져온 다음 달력에서 적으세요.');
    expect([words(block('정바다')).includes('1월 12일에 처음 나온 분입니다'), block('정바다').querySelector('input[type=checkbox]').checked]).toEqual([true, true]);
    await tap('1명의 시간');
    expect(people()[1].first).toBe('2027-01-12');

    write(['이하늘', '정바다'], ({ days }) => (days['2027-01-06'] = { s0: '09:00-12:00' }));
    await start(people(), { months: store.data.months });
    await tap('근무표에서 시간 가져오기');
    expect(words(block('이하늘'))).toContain('이미 보낸 명세서와 금액이 달라집니다.');
    expect(words(block('정바다'))).toContain('다니지 않은 때라 넣지 않은 날: 1월 2일, 5일, 7일, 9일.');
  });

  it('근무표가 없으면 다른 곳에서 보관한 것을 붙여 넣는다. 다른 글은 받지 않는다', async () => {
    await start([one('이하늘', { hours: hours(5, 0, 5, 0, 5, 0, 0) })]);
    expect(small()).toBe('휴대폰 근무표에 적은 근무를 달력에 넣습니다');
    await tap('근무표에서 시간 가져오기');
    expect([text().includes('이 브라우저에 적은 휴대폰 근무표가 없습니다.'), document.querySelector('#app a.btn').getAttribute('href')]).toEqual([true, '/phone/staff-schedule']);
    type('복사한 글', store.text()); // 급여대장을 보관한 글이다
    await settle();
    expect(text()).toContain('휴대폰 근무표에서 보관한 것이 아닙니다.');
    type('복사한 글', `근무표를 보관한 글입니다.\n${JSON.stringify({ app: PLAN, v: 1, saved: '2027-01-31', data: paper() })}`);
    await settle();
    expect([blocks().length, text().includes('가져온 근무표에 적은 분 2명'), localStorage.getItem(PLAN)]).toEqual([2, true, null]); // 쓰고 나서 남기지 않는다
    await tap('1명의 시간');
    expect(lines().map(([name]) => name)).toEqual(['이하늘', '정바다']);
    await tap('근무표에서 시간 가져오기');
    expect(text()).toContain('이 브라우저에 적은 휴대폰 근무표가 없습니다.');
  });

  it('휴대폰 근무표에서 넘어오면 그달이 열린다', async () => {
    write();
    await start();
    plan.from('plan-2027-01');
    await settle();
    expect([title(), words(document.querySelector('.month b')), act()]).toEqual(['근무표에서 시간 가져오기', '2027년 1월', '2명의 시간 가져오기']);
    await tap('한 달 뒤');
    expect(text()).toContain('근무표에 2월 근무가 없습니다.');
    await tap('1월 근무 보기');
    expect(blocks().length).toBe(2);
    await goBack();
    plan.from('plan-2026-11');
    await settle();
    expect([words(document.querySelector('.month b')), said()]).toEqual(['2026년 12월', '급여대장은 2026년 12월부터 2027년 12월까지 적습니다.']);
    await goBack();
    for (const text of ['', 'calc', 'plan-', 'plan-2027-1', 'plan-2027-01-05']) {
      plan.from(text);
      await settle();
      expect(title()).toBe('목록');
    }
  });
});

// 1월의 출퇴근 기록. { 이름: [요일마다 분, { 며칠: 그날 }] }. 세는 쪽(pages/clock/hand.js)이 적는 모양 그대로다
describe('출퇴근 기록에서 시간 가져오기', () => {
  const MWF = [300, '', 300, '', 300, '', ''];
  const record = (people, { from = 1, until = 31, rest = true } = {}) => JSON.stringify({
    app: HAND,
    v: 1,
    from: `2027-01-${String(from).padStart(2, '0')}`,
    until: `2027-01-${until}`,
    rest,
    people: Object.entries(people).map(([name, [week, change = {}]]) => [`c:${name}`, name, Array.from({ length: until - from + 1 }, (_, i) => change[from + i] ?? week[(from + i + 3) % 7]).join()]), // 1월 1일은 금요일
  });
  const write = (...args) => sessionStorage.setItem(HAND, record(...args));
  const blocks = () => [...document.querySelectorAll('.p-plan')].filter(x => x.querySelector('.p-who'));
  const block = name => blocks().find(x => words(x.querySelector('.p-who')).startsWith(name));
  const pick = (name, n = 0) => block(name).querySelectorAll('select')[n];
  const act = () => words(document.querySelector('.dock button'));
  const small = () => words([...document.querySelectorAll('.link')].find(x => words(x).startsWith('출퇴근 기록에서')).querySelector('small'));
  const mwf = { hours: hours(5, 0, 5, 0, 5, 0, 0) };
  async function choose(name, label, n = 0) {
    const select = pick(name, n);
    put(select, [...select.options].find(x => words(x) === label).value);
    await settle();
  }
  beforeEach(async () => {
    sessionStorage.clear();
    localStorage.removeItem('too-liz.schedule');
    await start();
  });
  afterAll(() => sessionStorage.clear());

  it('센 시간으로 빈 급여대장을 시작한다. 시급만 고치면 된다', async () => {
    write({ 이하늘: [MWF, { 6: '330', 8: '' }], 박구름: [['', 240, '', 240, '', '', '']] });
    clock.from('hours-2027-01');
    await settle();
    expect([title(), words(document.querySelector('.month b')), act()]).toEqual(['출퇴근 기록에서 시간 가져오기', '2027년 1월', '2명의 시간 가져오기']);
    expect(text()).toContain('기록에 있는 분 2명');
    expect(words(block('이하늘'))).toContain('12일, 60시간 30분');
    expect(words(block('이하늘'))).toContain('이렇게 적습니다: 월·수·금 5시간,');
    expect([words(block('이하늘')).includes('1월 8일. 늘 나오던 요일인데 기록이 없습니다.'), pick('이하늘', 1).value]).toEqual([true, 'off']);
    put(block('이하늘').querySelector('input[type=text]'), '11000');
    await tap('2명의 시간');
    expect([said(), lines().map(x => [x[0], x[2]])]).toEqual(['2명의 1월 시간을 출퇴근 기록에서 가져왔습니다.', [['이하늘', '12일, 60시간 30분'], ['박구름', '8일, 32시간']]]);
    expect(small()).toBe('기록과 같습니다');
    // 11,000원 x (60.5시간 + 한 주 3시간씩 다섯 주) = 830,500원. 떼는 돈은 나오는 시간으로 정한다
    expect(people()[0].terms[0]).toMatchObject({ pay: 11000, hours: hours(5, 0, 5, 0, 5, 0, 0) });
    await tap('되돌리기');
    expect(people()).toEqual([]);
  });

  it('기록이 없는 날을 결근으로 고르면 그 주의 주휴수당이 빠진다', async () => {
    write({ 이하늘: [MWF, { 11: '' }] });
    await start([one('이하늘', mwf)]);
    const before = net();
    expect(small()).toBe('시간이 다른 분 1명');
    await tap('출퇴근 기록에서 시간 가져오기');
    expect([...pick('이하늘', 1).options].map(words)).toEqual(['쉬기로 한 날', '결근', '돈 주고 쉰 날', '나왔는데 안 찍음']);
    const won = () => words(block('이하늘').querySelector('.p-net b'));
    const off = won();
    await choose('이하늘', '결근', 1);
    const gone = won();
    await choose('이하늘', '돈 주고 쉰 날', 1);
    const paid = won();
    await choose('이하늘', '나왔는데 안 찍음', 1);
    expect([gone < off, off < paid, words(block('이하늘')).includes('기록과 같습니다.')]).toEqual([true, true, true]);
    await choose('이하늘', '결근', 1);
    expect(document.activeElement).toBe(pick('이하늘', 1)); // 다시 그려도 누르던 칸에 남는다
    await tap('1명의 시간', '이하늘');
    expect([net() < before, day('1월 11일').getAttribute('aria-label')]).toEqual([true, expect.stringContaining('결근')]);
    await day('1월 11일').click();
    await settle();
    expect(words(document.querySelector('.pane'))).toContain('결근');
  });

  it('몇 분 다르게 찍힌 날은 찍힌 대로 넣고, 고르면 정한 대로 넣는다', async () => {
    write({ 이하늘: [MWF, { 4: '308', 6: '304', 8: '296', 11: '330' }] });
    await start([one('이하늘', mwf)]);
    await tap('출퇴근 기록에서 시간 가져오기');
    expect(text()).toContain('정한 시간과 10분 안쪽으로 다르게 찍힌 날이 모두 3일입니다. 찍힌 시간을 그대로 급여에 넣습니다.');
    expect(words(block('이하늘'))).toContain('달력에서 4일이 바뀝니다.');
    await tap('정한 대로');
    expect(text()).toContain('일한 시간은 몇 분이라도 급여에 넣어야 합니다.');
    expect(words(block('이하늘'))).toContain('달력에서 1일이 바뀝니다.');
    expect(words(block('이하늘'))).toContain('정한 시간과 10분 안쪽으로 달라 정한 대로 적은 날: 1월 4일, 6일, 8일.');
    expect(document.activeElement.checked).toBe(true);
    await tap('1명의 시간');
    expect(lines()[0][2]).toBe('13일, 65시간 30분');
    await tap('출퇴근 기록에서 시간 가져오기');
    expect([act(), document.querySelector('[data-ask=even] :checked').closest('label').textContent.includes('정한 대로')]).toEqual(['목록으로', true]); // 고른 것이 남아 있다
    await tap('찍힌 대로', '1명의 시간');
    expect(lines()[0][2]).toBe('13일, 65시간 38분');
  });

  it('안 찍힌 날, 반차, 끊긴 기록, 기록에 없는 분을 알린다', async () => {
    write({ 이하늘: [MWF, { 4: '?', 5: '?', 6: '150h', 20: '', 22: '', 25: '', 27: '', 29: '' }], 구름이: [MWF] }, { rest: false });
    await start([one('이하늘', mwf), one('박구름', mwf), one('최나무', mwf)]);
    await tap('출퇴근 기록에서 시간 가져오기');
    const all = words(block('이하늘'));
    expect(text()).toContain('쉬는 시간을 빼지 않은 시간입니다.');
    expect(all).toContain('출근이나 퇴근이 안 찍혀 정한 대로 둔 날: 1월 4일.');
    expect(all).toContain('출근이나 퇴근이 안 찍혀 넣지 못한 날: 1월 5일. 가져온 다음 달력에서 적으세요.');
    expect(all).toContain('반차라고 적힌 날은 일한 시간만 넣습니다: 1월 6일.');
    expect(all).not.toContain('뒤로는 나온 기록이 없습니다.'); // 18일부터 31일까지는 두 주가 안 된다
    expect(text()).not.toContain('기록에 없는 분');
    await tap('1명의 시간');
    expect(block('구름이').querySelector('.say, [role=alert], .wrong')?.textContent ?? words(block('구름이'))).toContain('누구인지 고르세요.');
    await choose('구름이', '박구름');
    expect(text()).toContain('기록에 없는 분: 최나무. 급여대장에는 정한 대로 나온 것으로 되어 있습니다.');
    await tap('2명의 시간'); // 정한 대로 나온 분도 날마다의 시간을 적어 둔다
    expect([people().map(x => x.clock), lines()[0][2]]).toEqual([['c:이하늘', 'c:구름이', ''], '8일, 37시간 30분']);
  });

  it('두 주 넘게 기록이 끊긴 분은 그만두었는지 묻고, 나온 날이 밖이면 알린다', async () => {
    write({ 이하늘: [MWF, Object.fromEntries([18, 20, 22, 25, 27, 29].map(n => [n, '']))], 박구름: [MWF] });
    await start([one('이하늘', mwf), one('박구름', mwf, { first: '2027-01-11' })]);
    await tap('출퇴근 기록에서 시간 가져오기');
    expect(words(block('이하늘'))).toContain('1월 15일 뒤로는 나온 기록이 없습니다. 그만두었으면 가져온 다음 마지막 날을 적으세요.');
    expect(words(block('박구름'))).toContain('다니지 않은 때라 넣지 않은 날: 1월 1일, 4일, 6일, 8일.');
  });

  it('달의 일부만 있는 기록이면 그 밖의 날을 알리고, 새로 적는 분은 어떻게 볼지 묻는다', async () => {
    write({ 이하늘: [MWF], 박구름: [MWF] }, { from: 4, until: 17 });
    await start([one('이하늘', mwf)]);
    await tap('출퇴근 기록에서 시간 가져오기');
    expect(text()).toContain('기록에 들어 있지 않은 날은 가져오지 않습니다: 1월 1일~3일, 1월 18일~31일. 적혀 있던 분들은 이때 그대로 둡니다.');
    expect(words(block('박구름'))).toContain('6일, 30시간');
    const before = words(block('박구름').querySelector('.p-net b'));
    await tap('똑같이 나왔음');
    expect(words(block('박구름').querySelector('.p-net b')) > before).toBe(true);
    await tap('안 나왔음', '2명의 시간');
    expect(lines().map(x => x[2])).toEqual(['13일, 65시간', '6일, 30시간']);
  });

  it('직접 고친 날은 그대로 두고, 근무표로는 기록에서 가져온 날을 바꾸지 않는다', async () => {
    write({ 이하늘: [MWF, { 6: '330' }] });
    await start([one('이하늘', mwf, { marks: { '2027-01-06': { kind: 'work', minutes: 360 }, '2027-01-11': { kind: 'gone' } } })]);
    await tap('출퇴근 기록에서 시간 가져오기');
    expect(words(block('이하늘'))).toContain('직접 고친 날은 그대로 둡니다: 1월 6일 6시간, 11일 결근.');
    await tap('직접 고친 것도 기록대로 바꾸기', '1명의 시간');
    expect(lines()[0][2]).toBe('13일, 65시간 30분');

    const cells = Object.fromEntries([4, 5, 6, 11, 13].map(n => [`2027-01-${String(n).padStart(2, '0')}`, { s0: 'x' }]));
    localStorage.setItem('too-liz.schedule', JSON.stringify({ v: 1, data: { shop: '', first: 1, hours: true, foot: true, people: [{ id: 's0', name: '이하늘' }], shifts: [{ id: 'x', name: '오픈', from: '09:00', to: '13:00', rest: 0 }], days: cells, notes: {}, sent: {} }, changes: 1, filed: '' }));
    replace('home');
    await settle();
    expect(words([...document.querySelectorAll('.link')].find(x => words(x).startsWith('근무표에서')).querySelector('small'))).toBe('출퇴근 기록에서 가져온 시간을 씁니다');
    await tap('근무표에서 시간 가져오기');
    expect(words(block('이하늘'))).toContain('달력은 그대로입니다.');
    expect(words(block('이하늘'))).toContain('출퇴근 기록에서 가져온 14일은 그대로 둡니다. 짜 둔 시간보다 찍힌 시간이 맞습니다.');
    await tap('출퇴근 기록과 직접 고친 것도 근무표대로 바꾸기', '1명의 시간');
    expect(lines()[0][2]).toBe('12일, 55시간');
  });

  it('5명 이상이면 밤에 일한 시간도 넣는다', async () => {
    write({ 이하늘: [MWF, { 6: '330n90', 8: '300n60' }] });
    await start([one('이하늘', mwf)], { rules: [{ from: '2026-12', five: true, split: 6 }] });
    await tap('출퇴근 기록에서 시간 가져오기');
    expect(words(block('이하늘'))).toContain('밤 10시부터 아침 6시까지 일한 2시간 30분도 적습니다.');
    await tap('1명의 시간', '이하늘');
    expect(entry('이하늘')).toMatchObject({ night: 150, planned: 150 });
  });

  it('기록이 없으면 세는 곳으로 안내하고, 다른 기기에서 복사한 글을 받는다. 다시 들어와도 남아 있다', async () => {
    await start([one('이하늘', mwf)]);
    expect(small()).toBe('지문인식기나 앱에서 받은 파일에서 세어 넣습니다');
    await tap('출퇴근 기록에서 시간 가져오기');
    expect([document.querySelector('#app a.btn').getAttribute('href'), document.querySelector('#app input[type=file]')]).toEqual(['/excel/work-hours', null]);
    type('복사한 글', '이것은 출퇴근 기록에서 센 시간을 복사한 글이 아니라서 받지 않아야 합니다. 다른 글입니다.');
    await settle();
    expect(text()).toContain('출퇴근 기록에서 센 시간이 아닙니다.');
    type('복사한 글', paperOf({ text: record({ 이하늘: [MWF, { 6: '330' }] }) }));
    await settle();
    expect([blocks().length, act()]).toEqual([1, '1명의 시간 가져오기']);
    await goBack();
    expect(small()).toBe('시간이 다른 분 1명');
    await tap('출퇴근 기록에서 시간 가져오기', '1명의 시간');
    expect(lines()[0][2]).toBe('13일, 65시간 30분');
    await tap('한 달 뒤');
    expect(small()).toBe('출퇴근 기록에 2월 것이 없습니다');
  });

  it('처음 온 분의 첫 화면에도 센 시간으로 시작하는 단추가 있다', async () => {
    expect(text()).not.toContain('출퇴근 기록에서 센 시간으로 시작하기');
    write({ 이하늘: [MWF] });
    replace('home');
    await settle();
    await tap('출퇴근 기록에서 센 시간으로 시작하기');
    expect([title(), act()]).toEqual(['출퇴근 기록에서 시간 가져오기', '1명의 시간 가져오기']);
  });

  it('월급을 받는 분은 기록을 넣어도 월급이 그대로이고, 정한 시간보다 더 일한 몫만 붙는다', async () => {
    write({ 이하늘: [[480, 480, 480, 480, 480, '', ''], { 6: '540' }], 박구름: [[480, 480, 480, 480, 480, '', '']] });
    const full = { way: 'month', pay: 2500000, hours: hours(8, 8, 8, 8, 8, 0, 0) };
    await start([one('이하늘', full), one('박구름', full)]);
    const before = lines();
    await tap('출퇴근 기록에서 시간 가져오기');
    expect(words(block('박구름'))).toContain('기록과 같습니다.');
    await tap('2명의 시간');
    expect(lines()[1][1]).toBe(before[1][1]);
    expect(lines()[0][1] > before[0][1]).toBe(true);
  });

  it('빈 급여대장에서도 다른 기기에서 센 기록을 붙여 넣을 수 있다', async () => {
    replace('home');
    await settle();
    expect(text()).toContain('출퇴근 기록에서 시간 가져오기지문인식기나 앱에서 받은 파일에서 세어 넣습니다');
    expect(text()).toContain('근무표에서 시간 가져오기휴대폰 근무표에 적은 근무를 달력에 넣습니다');
    await tap('출퇴근 기록에서 시간 가져오기');
    put(document.querySelector('textarea'), paperOf({ text: record({ 이하늘: [MWF] }) }));
    await settle();
    expect([title(), act()]).toEqual(['출퇴근 기록에서 시간 가져오기', '1명의 시간 가져오기']);
    await tap('1명의 시간');
    expect(lines().map(x => [x[0], x[2]])).toEqual([['이하늘', '13일, 65시간']]);
  });

  it('새로 적는 분의 첫 주는 무엇으로 보았는지 알린다. 하루만 빠졌으면 처음 나온 분인지 고르게만 한다', async () => {
    write({ 이하늘: [[480, 480, 480, 480, 480, '', ''], { 1: '', 4: '' }], 박구름: [[480, 480, 480, 480, 480, '', '']] });
    clock.from('hours-2027-01');
    await settle();
    const told = '첫 주의 12월 28일~31일은 기록에 없어서, 새로 적는 분은 정한 요일에 나온 것으로 봅니다.';
    expect([text().includes(told), words(block('이하늘')).includes('1월 5일에 처음 나온 분입니다'), block('이하늘').querySelector('input[type=checkbox]').checked]).toEqual([true, true, false]);
    expect(block('박구름').querySelector('input[type=checkbox]')).toBe(null);
    block('이하늘').querySelector('input[type=checkbox]').click();
    await settle();
    expect(block('이하늘').querySelector('input[type=checkbox]').checked).toBe(true);
    await tap('2명의 시간');
    expect(people().map(x => [x.name, x.first, Object.keys(x.marks).filter(key => key < '2027').length])).toEqual([['이하늘', '2027-01-05', 0], ['박구름', '', 0]]);
    await tap('출퇴근 기록에서 시간 가져오기');
    expect([act(), text().includes(told)]).toEqual(['목록으로', false]); // 다시 열면 적혀 있는 분들이다
  });

  it('월급을 받는 분으로 새로 적는다. 월급은 적어 두지 않으니 적어야 넘어간다', async () => {
    write({ 이하늘: [[480, 480, 480, 480, 480, '', ''], { 1: '', 6: '540' }] });
    replace('home');
    await settle();
    await tap('출퇴근 기록에서 센 시간으로 시작하기');
    const money = () => block('이하늘').querySelector('input[type=text]');
    put(money(), '12000');
    await choose('이하늘', '새로 적기 (월급)');
    expect([money().value, money().placeholder, money().closest('.field').querySelector('label').textContent, words(block('이하늘')).includes('최저시급')]).toEqual(['', '예: 2,500,000', '월급', false]);
    await tap('1명의 시간');
    expect([title(), words(money().closest('.field')).includes('월급을 적으세요.')]).toEqual(['출퇴근 기록에서 시간 가져오기', true]);
    put(money(), '2500000');
    expect(words(block('이하늘'))).toContain('이렇게 적습니다: 월~금 8시간, 4대보험과 세금 떼기.');
    expect(words(block('이하늘'))).toContain('1월 1일. 늘 나오던 요일인데 기록이 없습니다.');
    await choose('이하늘', '결근', 1); // 다시 그려도 적은 월급은 그대로다
    expect(money().value).toBe('2,500,000');
    await tap('1명의 시간');
    expect(people()[0].terms[0]).toMatchObject({ way: 'month', pay: 2500000, hours: hours(8, 8, 8, 8, 8, 0, 0) });
    await tap('출퇴근 기록에서 시간 가져오기');
    expect([act(), words(block('이하늘')).includes('기록과 같습니다.')]).toEqual(['목록으로', true]);
  });

  it('기록에서 가져온 날은 고친 날로 보이지 않고, 나오기로 하지 않은 날은 빈칸이다', async () => {
    write({ 이하늘: [MWF, { 6: '330' }] });
    await start([one('이하늘', mwf)]);
    await tap('출퇴근 기록에서 시간 가져오기', '1명의 시간', '이하늘');
    expect([day('1월 4일'), day('1월 5일'), day('1월 6일')].map(x => x.classList.contains('fixed'))).toEqual([false, false, false]);
    expect(words(day('1월 5일')).replace(/\D/g, '')).toBe('5');
    day('1월 6일').click();
    await settle();
    expect(words(document.querySelector('.pane'))).toContain('일한 시간');
    expect(document.querySelector('.pane :checked').closest('label').textContent).toContain('일한 시간');
  });
});

describe('신고할 때 적을 것', () => {
  const pay = { months: { '2027-01': { payday: '', who: { 이하늘: { sum: 3000000 }, 최나무: { sum: 500000 } } } } };
  const shop = () => [one('이하늘', { way: 'sum' }), one('정바다', {}, { first: '2027-01-25' }), one('최나무', { way: 'sum', cut: 'free' })];
  // 화면에 나온 신고들: 날짜마다 [이름, 무엇에 대한 것, 낼 돈]. 접어 둔 것은 빼고 센다
  const jobs = (root = '#app > * > .block.list, #app > .block.list') => [...document.querySelectorAll(root)].flatMap(list => [...list.children]).map(el => (el.matches('.p-when')
    ? words(el.querySelector('span'))
    : [words(el.querySelector('b')), words(el.querySelector('.mine')), words(el.querySelector('.sums') ?? el.querySelector('.none') ?? document.createElement('i'))]));
  const rows = () => [...document.querySelectorAll('.p-part, .p-num')].map(el => (el.matches('.p-part') ? words(el) : [words(el.querySelector('span')), words(el.querySelector('b'))]));
  const open = async (more = {}, list = shop()) => {
    await start(list, { ...pay, ...more });
    await tap('신고할 때 적을 것');
  };

  it('내는 날이 빠른 것부터 나온다. 목록의 단추에는 다음에 할 것이 적혀 있다', async () => {
    await start(shop(), pay);
    expect(words(buttons().find(x => words(x).startsWith('신고할 때 적을 것')))).toContain('2월 10일까지 4대보험');
    await tap('신고할 때 적을 것');
    expect(title()).toBe('신고할 때 적을 것');
    expect(jobs()).toEqual([
      '2월 10일 수요일까지',
      ['4대보험 취득 신고', '정바다, 1월 25일에 처음 나옴', ''],
      '3월 10일 수요일까지',
      ['원천세 신고', '1월 급여 3명', '84,350원'],
      ['지방소득세 신고', '1월 급여 3명', '8,430원'],
      '3월 31일 수요일까지',
      ['간이지급명세서 (근로소득)', '1월 급여 2명', ''],
      ['간이지급명세서 (사업소득)', '1월 급여 1명', ''],
    ]);
    expect(buttons().map(words)).toContain('아직 금액이 바뀔 수 있는 것 2'); // 정바다의 2월 급여
    await start();
    expect(text()).not.toContain('신고할 때 적을 것');
  });

  it('신고마다 적는 법을 적은 안내 글로 이어진다', async () => {
    const guides = async (...taps) => {
      await open();
      await tap(...taps);
      return [...document.querySelectorAll('#app a[href^="/guide/"]')].map(x => [words(x), x.getAttribute('href')]);
    };
    expect(await guides('원천세 신고')).toEqual([['적는 법 자세히 보기', '/guide/withholding-tax-return']]);
    expect(await guides('지방소득세 신고')).toEqual([['적는 법 자세히 보기', '/guide/withholding-tax-return#local']]);
    expect(await guides('간이지급명세서 (근로소득)')).toEqual([['적는 법 자세히 보기', '/guide/monthly-wage-statement']]);
    expect(await guides('간이지급명세서 (사업소득)')).toEqual([['적는 법 자세히 보기', '/guide/monthly-wage-statement#what']]);
    expect(await guides('4대보험 취득 신고')).toEqual([]); // 아직 쓴 글이 없다
  });

  it('나이로 빠지는 보험은 취득 신고에서도 빼고 까닭을 적는다', async () => {
    const say = async (age) => {
      await open({}, [one('정바다', { age }, { first: '2027-01-25' })]);
      await tap('4대보험 취득 신고');
      return [rows().find(([name]) => name === '드는 보험')[1], ...['만 60세가 넘은 분이라 국민연금은 뺐습니다.', '65세가 넘어서 새로 온 분도 고용보험 신고는 합니다. 실업급여만 빠집니다.'].map(x => text().includes(x))];
    };
    expect(await say(0)).toEqual(['국민연금, 건강보험, 고용보험, 산재보험', false, false]);
    expect(await say(60)).toEqual(['건강보험, 고용보험, 산재보험', true, false]);
    expect(await say(65)).toEqual(['건강보험, 고용보험, 산재보험', true, true]);
    expect(document.querySelector('#app a[href="/guide/insurance-over-60"]').textContent).toBe('나이마다 드는 보험');
  });

  it('원천세: 신고서에 적을 차례대로 나오고, 누르면 숫자만 복사된다', async () => {
    await open();
    await tap('원천세 신고');
    expect(rows()).toEqual([
      ['귀속연월', '2027년 1월 (일한 달)'],
      ['지급연월', '2027년 2월 (준 달)'],
      '근로소득, 간이세액 (A01)',
      ['인원', '2명'],
      ['총지급액', '3,192,600원'], // 3,000,000 + 15시간과 주휴 3시간
      ['소득세', '74,350원'],
      '사업소득, 매월징수 (A25)',
      ['인원', '1명'],
      ['총지급액', '500,000원'],
      ['소득세', '10,000원'],
    ]);
    expect(net()).toBe('84,350원');
    await tap('총지급액 3,192,600원 복사');
    expect([sent.copied, said()]).toEqual(['3192600', '3,192,600원을 복사했습니다.']);
    await tap('모두 글로 복사하기');
    expect(sent.copied.split('\n').slice(0, 6)).toEqual(['원천세 신고 (홈택스, 3월 10일까지)', '귀속연월: 2027년 1월 (일한 달)', '지급연월: 2027년 2월 (준 달)', '[근로소득, 간이세액 (A01)]', '인원: 2명', '총지급액: 3,192,600원']);
    expect(document.querySelector('#app a.btn').href).toBe('https://hometax.go.kr/');
    await goBack();
    await tap('지방소득세 신고');
    expect(rows().slice(2)).toEqual(['근로소득', ['인원', '2명'], ['과세표준 (소득세)', '74,350원'], ['지방소득세', '7,430원'], '사업소득', ['인원', '1명'], ['과세표준 (소득세)', '10,000원'], ['지방소득세', '1,000원']]);
    expect(net()).toBe('8,430원');
  });

  it('신고한 것으로 적으면 목록으로 돌아가고, 되돌릴 수 있다', async () => {
    await open();
    await tap('원천세 신고', '신고했음');
    expect([title(), said()]).toEqual(['신고할 때 적을 것', '원천세 신고, 오늘 한 것으로 적었습니다.']);
    expect(store.data.reported).toEqual({ 'tax:2027-01': { at: '2027-02-03', won: 3692600, tax: 84350 } });
    expect(jobs()).not.toContainEqual(['원천세 신고', '1월 급여 3명', '84,350원']);
    expect(jobs('.p-fold .block.list')).toContainEqual(['원천세 신고', '1월 급여 3명', '84,350원']);
    await tap('되돌리기');
    expect([store.data.reported, jobs().flat().includes('원천세 신고')]).toEqual([{}, true]);
    await tap('원천세 신고', '신고했음', '신고한 것 1', '원천세 신고홈택스1월'); // 2월 것은 아직 금액이 바뀔 수 있는 것에 있다
    expect(text()).toContain('2월 3일에 신고한 것으로 적었습니다.');
    await tap('안 한 것으로');
    expect([store.data.reported, buttons().map(words).includes('신고했음')]).toEqual([{}, true]);
  });

  it('신고한 뒤에 급여를 고치면 알린다', async () => {
    await open({ reported: { 'tax:2027-01': { at: '2027-02-03', won: 3592600, tax: 82350 }, 'slip:2027-02': { at: '2027-02-03', won: 3192600, tax: 0 } } });
    expect(text()).toContain('신고한 뒤에 급여를 고쳐서 금액이 달라졌습니다.');
    expect(jobs().slice(0, 2)).toEqual(['3월 10일 수요일까지', ['원천세 신고', '1월 급여 3명', '84,350원']]);
    await tap('원천세 신고');
    expect(text()).toContain('2월 3일에 신고한 것으로 적은 뒤에 금액이 바뀌었습니다. 그때는 총지급액 3,592,600원, 소득세 82,350원이었습니다.');
    await goBack();
    await goBack();
    expect(text()).toContain('신고한 뒤에 금액이 바뀐 것이 있습니다');
    await tap('신고할 때 적을 것', '원천세 신고', '바뀐 금액으로 신고했음');
    expect(store.data.reported['tax:2027-01']).toEqual({ at: '2027-02-03', won: 3692600, tax: 84350 });
    expect(text()).not.toContain('금액이 달라졌습니다');
  });

  it('반년마다 내는 것으로 고르면 여섯 달을 묶는다', async () => {
    await open();
    await tap('원천세를 반년마다 냅니다');
    expect([store.data.half, jobs().flat().includes('원천세 신고')]).toEqual([true, false]);
    expect(said()).toBe('반년치를 묶어 1월 10일과 7월 10일에 내는 것으로 바꿨습니다.');
    await tap('아직 금액이 바뀔 수 있는 것', '원천세 신고');
    expect(rows().slice(0, 2)).toEqual([['귀속연월', '2027년 1월 (반년의 첫 달)'], ['지급연월', '2027년 6월 (반년의 마지막 달)']]);
    expect(text()).toContain('아직 반년이 끝나지 않았습니다.');
    expect(buttons().map(words)).not.toContain('신고했음');
    await goBack();
    await tap('원천세를 반년마다 냅니다');
    expect([store.data.half, jobs().flat().includes('원천세 신고')]).toEqual([false, true]);
  });

  it('간이지급명세서는 한 분씩 나온다', async () => {
    await open();
    await tap('간이지급명세서 (근로소득)');
    expect(rows()).toEqual([
      ['지급연월', '2027년 2월'],
      ['사람 수', '2명'],
      ['급여 합계', '3,192,600원'],
      '이하늘',
      ['근무기간', '1월 1일 ~ 1월 31일'],
      ['급여 등', '3,000,000원'],
      '정바다',
      ['근무기간', '1월 25일 ~ 1월 31일'],
      ['급여 등', '192,600원'],
    ]);
    await goBack();
    await tap('간이지급명세서 (사업소득)');
    expect(rows().slice(2)).toEqual([['귀속연월', '2027년 1월 (일한 달)'], ['지급액', '500,000원'], ['세율', '2%'], ['소득세', '10,000원'], ['지방소득세', '1,000원']]);
  });

  it('4대보험: 처음 나온 날과 마지막 날로 나온다. 급여를 적지 않았으면 그렇게 적는다', async () => {
    await open({}, [...shop(), one('박구름', { way: 'sum' }, { first: '2027-01-04' }), one('강새봄', { cut: 'job' }, { last: '2027-01-31' })]);
    await tap('정바다, 1월 25일');
    expect(rows()).toEqual(['정바다', ['자격취득일', '2027년 1월 25일'], ['월 소득액', '836,893원'], ['1주 소정근로시간', '15시간'], ['드는 보험', '국민연금, 건강보험, 고용보험, 산재보험']]);
    expect(text()).toContain('고용보험과 산재보험은 월 보수(2026년까지는 월평균보수)라고 부릅니다.');
    await tap('자격취득일');
    expect(sent.copied).toBe('20270125');
    await goBack();
    await tap('박구름, 1월 4일');
    expect(rows()).toEqual(['박구름', ['자격취득일', '2027년 1월 4일'], ['월 소득액', '급여를 적으면 나옵니다'], ['드는 보험', '국민연금, 건강보험, 고용보험, 산재보험']]);
    expect(text()).toContain('내는 날이 지났습니다. 아직 내지 않았으면 지금 내세요.');
    await goBack();
    await tap('강새봄, 1월 31일');
    expect(rows()).toEqual(['강새봄', ['자격상실일', '2027년 2월 1일'], ['2027년 보수총액', '856,000원'], ['근무개월수', '1개월'], ['들었던 보험', '고용보험, 산재보험']]);
    expect(text()).toContain('2027년부터 고용보험과 산재보험에는 보수총액이 아니라 월 보수를 적도록 법이 바뀌었습니다.');
  });

  it('날짜가 오래 지난 것은 한 번에 신고한 것으로 적는다', async () => {
    vi.setSystemTime(new Date('2027-06-03T10:00:00'));
    await open({}, [one('이하늘', { way: 'sum' })]);
    expect(text()).toContain('지금 신고할 것이 없습니다.');
    await tap('날짜가 오래 지난 것 3', '간이지급명세서');
    expect(text()).toContain('2027년 8월 2일까지 내면 가산세가 붙지 않습니다');
    await goBack();
    await tap('모두 신고한 것으로 적기');
    expect([Object.keys(store.data.reported), said()]).toEqual([['tax:2027-01', 'local:2027-01', 'slip:2027-02'], '3가지를 신고한 것으로 적었습니다.']);
    vi.setSystemTime(new Date('2027-02-03T10:00:00'));
  });

  it('없어진 신고의 주소를 열면 그렇다고 알린다', async () => {
    await open();
    await tap('원천세 신고');
    store.change(now => (now.payday = { next: true, day: 10 }) && (now.people = []), 0);
    refresh();
    await settle();
    expect(document.querySelector('.p-num')).toBe(null);
    expect(title()).not.toBe('원천세 신고');
  });
});

describe('그만둘 때 할 일', () => {
  const FULL = hours(8, 8, 8, 8, 8, 0, 0);
  // 퇴직금 9,038,108원, 통장으로 보내면 세금 96,910원과 9,690원 (leaving.test.mjs 와 같은 분)
  const sky = (more = {}, terms = {}) => one('이하늘', { from: '2026-12', way: 'month', pay: 2500000, meal: 200000, hours: FULL, ...terms }, { first: '2024-03-04', last: '2027-01-31', bank: '가나은행 1-1 이하늘', ...more });
  const saved = () => people()[0].quit;
  // 숨긴 것은 빼고 본다
  const look = () => {
    const now = app().cloneNode(true);
    now.querySelectorAll('[hidden]').forEach(x => x.remove());
    return clear(now.textContent);
  };
  const pay = () => clear([...document.querySelectorAll('.total dd')].filter(seen).map(words).join());
  const board = name => buttons().map(words).find(x => x.startsWith(`${name} 그만둘 때 할 일`));
  const jobs = () => [...document.querySelectorAll('h2 + .more button')].map(x => [words(x.querySelector('b')), words(x.querySelector('small'))]);
  const open = async (person = sky(), more = {}) => {
    await start([person], more);
    await tap(`${person.name} 그만둘 때 할 일`);
  };
  const on = day => vi.setSystemTime(new Date(`${day}T10:00:00`));
  afterEach(() => on('2027-02-03'));

  it('마지막 날을 적은 분에게 나온다. 목록에는 한 달 앞부터 보인다', async () => {
    await start([sky(), one('정바다', {}, { last: '2027-03-07' }), one('강새봄', {}, { last: '2027-03-06' }), one('박구름')]);
    expect(board('이하늘')).toBe('이하늘 그만둘 때 할 일퇴직금 9,038,108원, 마지막 급여. 2월 14일까지 보냅니다. 연말정산을 아직 넣지 않았습니다');
    expect([board('정바다'), board('강새봄'), board('박구름')]).toEqual([undefined, '강새봄 그만둘 때 할 일퇴직금, 마지막 급여. 3월 20일까지 보냅니다. 연말정산을 아직 넣지 않았습니다', undefined]);
    await tap('이하늘 그만둘 때 할 일');
    expect([title(), pay()]).toEqual(['이하늘 그만둘 때 할 일', '9,038,108원']);
    expect(look()).toContain('2027년 2월 14일까지 보냅니다');
    await start([sky()]);
    await tap('이하늘월급');
    expect(look()).toContain('1월 31일까지 나옵니다.');
    await tap('퇴직금과 그만둘 때 할 일');
    expect(title()).toBe('이하늘 그만둘 때 할 일');
    await tap('고치기');
    await tap('마지막 날 지우기');
    expect(buttons().map(words)).not.toContain('퇴직금과 그만둘 때 할 일');
    type('마지막 날', '2027-02-10');
    await tap('퇴직금과 그만둘 때 할 일');
    expect(look()).toContain('2027년 2월 24일까지 보냅니다');
    expect(look()).toContain('아직 마지막 날이 지나지 않았습니다. 금액이 더 바뀔 수 있습니다.');
  });

  it('300만 원이 넘으면 IRP 계좌로 보내는 것을 골라 둔다. 보냄을 누르면 남기고, 되돌릴 수 있다', async () => {
    await open();
    expect(look()).toContain('세금을 떼지 않고 그대로 보냅니다.');
    expect(buttons().map(words)).not.toContain('계좌 복사');
    type('IRP 계좌', ' 다라증권 7-7 ');
    expect(saved()).toEqual({ bank: '다라증권 7-7' });
    await tap('계좌 복사');
    expect([sent.copied, said()]).toEqual(['다라증권 7-7', '계좌를 복사했습니다.']);
    await tap('금액 복사');
    expect([sent.copied, said()]).toEqual(['9038108', '9,038,108원을 복사했습니다.']);
    box('IRP 계좌').focus(); // 아이폰에서는 단추를 눌러도 커서가 적던 칸에 남는다
    await tap('보냄');
    expect(saved().sent).toEqual({ at: '2027-02-03', won: 9038108, irp: true, tax: 0, local: 0 });
    expect(said()).toBe('퇴직금을 보낸 것으로 적었습니다.');
    expect(look()).toContain('2월 3일에 IRP 계좌로 보냄');
    expect(document.activeElement.matches('input')).toBe(false); // 자판이 올라오지 않는다
    expect(look()).toContain('3월 31일까지 퇴직소득 원천징수영수증을 직원에게 줍니다. 은행이나 증권사에도 지급명세서를 바로 보냅니다');
    await tap('되돌리기');
    expect([saved(), buttons().map(words).includes('보냄')]).toEqual([{ bank: '다라증권 7-7' }, true]);
  });

  it('통장으로 보내면 세금을 떼고, 원천세 신고에 퇴직소득이 함께 나온다', async () => {
    await open();
    await tap('보통 통장');
    expect(look()).toContain('300만 원이 넘는 퇴직금은 55세가 지나서 그만두는 분처럼 정해진 때에만 통장으로 보냅니다. 소득세 96,910원과 지방소득세 9,690원을 떼고 보냅니다.');
    expect(words(document.querySelector('.p-who'))).toBe('보낼 돈8,931,508원');
    await tap('금액 복사');
    expect(sent.copied).toBe('8931508');
    await tap('계좌 복사');
    expect(sent.copied).toBe('가나은행 1-1 이하늘');
    expect(jobs().map(x => x[0])).toEqual(['연말정산', '1월 급여', '4대보험 상실 신고']);
    await tap('보냄');
    expect(saved()).toEqual({ to: 'bank', sent: { at: '2027-02-03', won: 9038108, irp: false, tax: 96910, local: 9690 } });
    expect(look()).toContain('2월 3일에 통장으로 보냄, 뗀 세금 106,600원');
    expect(jobs()[3]).toEqual(['원천세 신고', '3월 10일 수요일까지. 퇴직소득 (A22)에 적을 숫자가 나옵니다']);
    await tap('원천세 신고');
    expect(title()).toBe('원천세 신고');
    expect(look()).toContain('귀속연월2027년 1월 (일한 달)지급연월2027년 2월 (준 달)근로소득, 간이세액 (A01)');
    expect(look()).toContain('퇴직소득, 그 외 (A22)인원1명복사총지급액9,038,108원복사소득세96,910원복사낼 소득세132,510원');
    await goBack();
    await goBack();
    await tap('신고할 때 적을 것');
    expect(look()).toContain('1월 급여 1명, 이하늘 퇴직금');
  });

  it('급여와 다른 달에 보낸 퇴직금은 원천세 신고가 따로 나온다', async () => {
    await open(sky({ quit: { sent: { at: '2027-01-31', won: 9038108, irp: true, tax: 0, local: 0 } } }));
    await tap('원천세 신고');
    expect(look()).toContain('원천세 신고2월 10일 수요일까지, 홈택스귀속연월2027년 1월 (그만둔 달)지급연월2027년 1월 (준 달)퇴직소득, 그 외 (A22)인원1명복사총지급액9,038,108원복사소득세0원복사낼 소득세0원');
  });

  it('보낸 뒤에는 날과 금액과 곳을 고친다. 세금도 다시 계산한다', async () => {
    await open(sky({ quit: { sent: { at: '2027-02-03', won: 9038108, irp: true, tax: 0, local: 0 } } }));
    expect(look()).not.toContain('이자');
    type('보낸 날', '2027-02-20');
    expect(look()).toContain('14일이 지나서 보냈으면 2월 15일부터 보낸 날까지 연 20% 이자도 줍니다(근로기준법 제37조).');
    type('보낸 퇴직금', '900만');
    expect(look()).toContain('지금 계산한 퇴직금은 9,038,108원입니다. 38,108원이 모자랍니다.');
    await tap('보통 통장');
    expect(saved().sent).toMatchObject({ at: '2027-02-20', won: 9000000, irp: false });
    expect(saved().sent.tax).toBeGreaterThan(90000);
    type('보낸 퇴직금', '9100000');
    expect(look()).toContain('61,892원을 더 보냈습니다.');
    await tap('안 보낸 것으로');
    expect([saved().sent, buttons().map(words).includes('보냄')]).toEqual([null, true]);
  });

  it('보낼 날이 지났으면 알린다. 다 보내면 목록에서 빠진다', async () => {
    on('2027-02-15');
    await start([sky()]);
    expect(board('이하늘')).toBe('이하늘 그만둘 때 할 일퇴직금 9,038,108원, 마지막 급여. 2월 14일이 지났습니다. 연말정산을 아직 넣지 않았습니다');
    await tap('이하늘 그만둘 때 할 일');
    expect([...document.querySelectorAll('#app .notice')].filter(seen).map(words).join()).toBe('보낼 날이 지났습니다. 지금 보내세요. 2월 15일부터 연 20% 이자가 붙습니다(근로기준법 제37조).');
    await tap('보냄');
    await goBack();
    expect(board('이하늘')).toBe('이하늘 그만둘 때 할 일마지막 급여. 2월 14일이 지났습니다. 연말정산을 아직 넣지 않았습니다');
    const paid = { months: { '2027-01': { payday: '', who: { 이하늘: { paid: { at: '2027-02-10', won: 99999999 } } } } } };
    const sent = { at: '2027-02-10', won: 1, irp: true, tax: 0, local: 0 };
    await start([sky({ quit: { sent } })], paid);
    expect(board('이하늘')).toBe('이하늘 그만둘 때 할 일연말정산을 아직 넣지 않았습니다');
    await start([sky({ quit: { sent, settle: true } })], paid);
    expect(board('이하늘')).toBe(undefined);
    on('2027-04-02'); // 두 달이 지났다
    await start([sky()]);
    expect(board('이하늘')).toBe(undefined);
  });

  it('모르는 것은 그 자리에서 묻는다: 처음 나온 날, 한 주 시간', async () => {
    await open(sky({ first: '' }));
    expect([pay(), look().includes('처음 나온 날을 고르면 퇴직금이 나옵니다.')]).toEqual(['', true]);
    type('처음 나온 날', '2024-03-04');
    expect([pay(), people()[0].first, box('처음 나온 날') !== null]).toEqual(['9,038,108원', '2024-03-04', true]); // 고친 다음에도 칸이 사라지지 않는다
    const loose = one('강새봄', { hours: hours(0, 0, 0, 0, 0, 0, 0) }, { first: '2025-01-01', last: '2027-01-31', marks: { '2027-01-05': { kind: 'work', minutes: 1240 } } });
    await open(loose);
    expect(look()).toContain('급여대장에 적은 시간으로는 한 주 평균 4시간 45분입니다.');
    type('한 주 시간', '스물');
    expect(look()).toContain('시간만 적으세요. 예: 18.5');
    type('한 주 시간', '20');
    expect([saved().week, pay()]).toEqual([1200, '2,677,053원']); // 42,800 × 30 × 761 ÷ 365
    type('한 주 시간', '14');
    expect([pay(), look().includes('한 주에 15시간보다 적게 일하기로 해서')]).toEqual(['', true]);
  });

  it('퇴직금이 없거나 셈하지 못하는 분은 까닭이 나오고, 따로 준 금액을 적을 수 있다', async () => {
    const words = { 이르다: ['2026-06-01', {}, '1년이 안 되어서 법으로 정한 퇴직금이 없습니다. 2027년 5월 31일까지 일하면 생깁니다.'], 합계: ['2024-01-01', { way: 'sum' }, '급여를 금액으로 직접 적는 분은 퇴직금 계산기에서'], 자유: ['2024-01-01', { cut: 'free' }, '프리랜서로 적은 분이라 계산하지 않았습니다.'], 급여: ['2024-01-01', { pay: 0 }, '시급이나 월급을 먼저 적으세요.'] };
    for (const [name, [first, terms, said]] of Object.entries(words)) {
      await start([sky({ name, first }, terms)]);
      await tap(name);
      await tap('퇴직금과 그만둘 때 할 일');
      expect([name, pay(), look().includes(said), buttons().some(x => x.textContent === '보낸 금액 적기')]).toEqual([name, '', true, true]);
    }
    await open(sky({ first: '2024-01-01' }, { way: 'sum' }));
    await tap('보낸 금액 적기');
    expect([saved().sent, look().includes('보낸 금액을 적으세요')]).toEqual([{ at: '2027-02-03', won: 0, irp: false, tax: 0, local: 0 }, true]);
    type('보낸 퇴직금', '10000000');
    expect(saved().sent).toMatchObject({ won: 10000000, irp: false });
    expect(saved().sent.tax).toBeGreaterThan(0);
    expect([pay(), jobs().map(x => x[0]).includes('원천세 신고')]).toEqual(['10,000,000원', true]);
  });

  it('상여금, 연차수당, 급여대장에 없는 급여, 더 준 돈을 넣는다', async () => {
    await open(sky(), { months: { '2027-01': { payday: '', who: { 이하늘: { more: [{ what: '배달 수당', won: 6000000 }, { what: '설 선물', won: 50000 }] } } } } });
    expect(look()).toContain('11월 급여는 급여대장에 없어서 정한 대로 주었다고 보았습니다.');
    expect(look()).toContain('1월 배달 수당 6,000,000원, 1월 설 선물 50,000원은 넣지 않았습니다.');
    await tap('상여금, 연차수당', '1월 배달 수당');
    expect(saved().also).toEqual(['2027-01|배달 수당|6000000']);
    expect(pay()).toBe('13,402,978원'); // (2,700,000 × 3 + 6,000,000) ÷ 92 × 30 × 1,064 ÷ 365
    expect(look()).toContain('1월 설 선물 50,000원은 넣지 않았습니다.');
    await tap('1월 배달 수당');
    expect([saved().also, pay()]).toEqual([[], '9,038,108원']);
    type('11월 급여', '');
    type('11월 급여', '2,900,000');
    expect(saved().paid).toEqual({ '2026-11-01': 2900000 });
    expect(look()).not.toContain('정한 대로 주었다고 보았습니다.');
    type('11월 급여', '');
    expect(saved().paid).toEqual({});
    type('지난 1년 상여금', '240만');
    type('지난 1년 연차수당', '600000');
    expect(pay()).toBe('9,707,597원');
    await tap('실적에 따라 달라지는 상여금입니다');
    expect([saved().loose, pay()]).toEqual([true, '9,038,108원']);
    expect(buttons().map(words)).not.toContain('2012년까지 직원이 5명이 안 됐습니다'); // 2013년 뒤에 들어온 분
  });

  it('직원과 세무사에게 보낼 글을 복사한다', async () => {
    await open();
    await tap('직원에게 보낼 글');
    expect(sent.copied).toContain('9,038,108원');
    expect(sent.copied).toContain('IRP');
    await tap('세무사에게 보낼 글');
    expect(sent.copied.split('\n')).toEqual([
      '이하늘 퇴직금',
      '처음 나온 날: 2024년 3월 4일',
      '마지막으로 일한 날: 2027년 1월 31일',
      '퇴직금: 9,038,108원',
      '보낼 날: 2027년 2월 14일까지',
      '보낼 곳: IRP 계좌, 세금을 떼지 않음',
      '',
      '마지막 석 달 급여 (세금을 떼기 전)',
      '11월: 2,700,000원',
      '12월: 2,700,000원',
      '1월: 2,700,000원',
    ]);
    await tap('보통 통장', '보냄', '세무사에게 보낼 글');
    expect(sent.copied.split('\n').slice(4, 6)).toEqual(['보낸 날: 2027년 2월 3일', '보낸 곳: 통장, 소득세 96,910원, 지방소득세 9,690원']);
    await tap('직원에게 보낼 글');
    expect(sent.copied).toContain('보낸 금액: 8,931,508원, 2027년 2월 3일에 통장으로 보냄');
  });

  it('함께 할 일: 마지막 급여는 14일 안에, 5명 이상이면 연차도. 누르면 그 화면이 열린다', async () => {
    await open(sky({ last: '2027-01-20' }), { rules: [{ from: '2026-12', five: true, split: 6 }] });
    expect(jobs()).toEqual([
      ['연말정산', '돌려줄 세금 12,300원. 아직 넣지 않았습니다'],
      ['1월 급여', expect.stringMatching(/^[\d,]+원\. 급여 주는 날은 2월 10일이지만 2월 3일 수요일까지 보냅니다$/)],
      ['남은 연차를 돈으로 주기', '못 쓴 연차도 2월 3일 수요일까지 줍니다. 연차 계산기에서 금액을 봅니다'],
      ['4대보험 상실 신고', '2월 4일 목요일까지'],
    ]);
    await tap('1월 급여');
    expect(title()).toBe('이하늘 1월 급여');
    await goBack();
    await tap('4대보험 상실 신고');
    expect(title()).toBe('4대보험 상실 신고');
    await goBack();
    expect(title()).toBe('이하늘 그만둘 때 할 일');
  });

  it('마지막 날이 없는 분의 주소를 열면 그렇다고 알린다', async () => {
    for (const steps of [[], ['연말정산']]) {
      await open();
      await tap(...steps);
      store.change(now => (now.people = now.people.map(x => ({ ...x, last: '' }))), 0);
      refresh();
      await settle();
      expect(document.querySelector('.total')).toBe(null);
      expect(title()).not.toContain('이하늘');
    }
  });

  describe('그만두는 달의 연말정산', () => {
    const LAW = '직원이 공제신고서를 내지 않으면 본인 공제와 표준세액공제만 넣습니다(소득세법 제137조).';
    const again = async (person, more) => {
      await open(person, more);
      await tap('연말정산');
    };
    // 6월까지 다닌 분. 돌려줄 세금은 181,600원과 18,160원(model.test.mjs)
    const june = (more = {}, terms = {}) => sky({ last: '2027-06-30', ...more }, terms);
    const steps = () => [...document.querySelectorAll('.p-sums tr')].map(x => [...x.querySelectorAll('td')].map(words));

    it('한 번 누르면 마지막 급여에 들어가고, 실수령액과 명세서와 원천세 신고가 함께 바뀐다', async () => {
      await open();
      expect(jobs()[0]).toEqual(['연말정산', '돌려줄 세금 39,160원. 아직 넣지 않았습니다']);
      await tap('연말정산');
      expect([title(), pay()]).toEqual(['이하늘 그만두는 달의 연말정산', '39,160원']);
      expect(look()).toContain('돌려줄 세금39,160원소득세 35,600원지방소득세 3,560원');
      expect(look()).toContain('2027년 소득세가 0원이라 뗀 세금을 모두 돌려줍니다.');
      expect(look()).toContain('지난해 급여의 연말정산은 이것과 따로 2월 말일까지 합니다.');
      expect(look()).not.toContain(LAW);
      expect(jobs()).toEqual([['1월 급여', '실수령액 2,408,480원']]);
      await tap('1월 급여에 넣기');
      expect([saved(), said()]).toEqual([{ settle: true }, '1월 급여에 넣었습니다.']);
      expect(look()).toContain('1월 급여에 넣었습니다. 실수령액은 2,447,640원입니다. 빼기');
      expect(jobs()).toEqual([['1월 급여', '실수령액 2,447,640원'], ['원천세 신고', '3월 10일 수요일까지. 중도퇴사 (A02)에 적을 숫자가 나옵니다']]);
      await tap('원천세 신고');
      expect(look()).toContain('근로소득, 간이세액 (A01)인원1명복사총지급액2,700,000원복사소득세35,600원복사근로소득, 중도퇴사 (A02)인원1명복사총지급액2,700,000원복사소득세-35,600원복사낼 소득세0원');
      expect(look()).toContain('중도퇴사는 그만둔 분(이하늘)의 연말정산입니다. 총지급액은 그해 1월분부터 준 급여를 식대까지 모두 더한 것입니다. 소득세는 돌려준 세금이라 앞에 빼기 표시를 붙입니다.');
      expect(document.querySelector('a[href^="/guide/"]').getAttribute('href')).toBe('/guide/withholding-tax-return#leaver');
      await goBack();
      await tap('1월 급여');
      expect([title(), net()]).toEqual(['이하늘 1월 급여', '2,447,640원']);
      expect(look()).toContain('연말정산으로 돌려줄 세금 39,160원을 넣었습니다. 연말정산 보기');
      await tap('연말정산 보기', '빼기');
      expect([saved().settle, said(), pay()]).toEqual([false, '1월 급여에서 연말정산을 뺐습니다.', '39,160원']);
      await tap('되돌리기');
      expect([saved().settle, look().includes('2,447,640원')]).toEqual([true, true]);
      await goBack();
      await goBack();
      await goBack();
      expect(jobs()[0]).toEqual(['연말정산', '1월 급여에 넣음. 돌려줄 세금 39,160원']);
    });

    it('마지막 급여를 주는 화면마다 아직 넣지 않았다고 알리고, 넣으면 사라진다', async () => {
      const tip = '마지막 급여를 줄 때는 연말정산도 합니다. 돌려줄 세금이 39,160원입니다. 보고 넣기';
      const seenIn = async (...way) => {
        await start([sky(), one('정바다')]);
        await tap(...way);
        const found = look().includes(tip);
        await tap('이하늘 님의 연말정산 보고 넣기');
        return [found, title()];
      };
      for (const way of [['이하늘월급'], ['이하늘월급', '명세서 보기'], ['이체할 돈']]) {
        expect([way, ...await seenIn(...way)]).toEqual([way, true, '이하늘 그만두는 달의 연말정산']);
        await tap('1월 급여에 넣기');
        await goBack();
        expect([way, look().includes('마지막 급여를 줄 때는')]).toEqual([way, false]);
      }
      await start([sky({}, { cut: 'free' })]);
      await tap('이체할 돈');
      expect(look()).not.toContain('연말정산');
    });

    it('셈한 차례와 달마다 준 급여를 보여 준다. 달을 누르면 그달을 고칠 수 있고, 고치면 따라 바뀐다', async () => {
      on('2027-07-05');
      await again(june());
      expect([pay(), look().includes(LAW), look().includes('2월 말일까지')]).toEqual(['199,760원', true, false]);
      expect(steps()).toEqual([
        ['2027년 급여1월부터 6월까지 준 것. 식대처럼 세금이 안 붙는 돈은 뺐습니다', '15,000,000원'],
        ['근로소득공제소득세법 제47조', '-7,500,000원'],
        ['본인 공제몇 달만 다녔어도 그대로 뺍니다', '-1,500,000원'],
        ['세금을 매길 돈과세표준', '6,000,000원'],
        ['세율을 곱한 세금과세표준의 6%', '360,000원'],
        ['근로소득세액공제소득세법 제59조', '-198,000원'],
        ['표준세액공제13만 원까지', '-130,000원'],
        ['2027년 소득세결정세액', '32,000원'],
        ['그동안 뗀 소득세', '-213,600원'],
        ['돌려줄 소득세', '181,600원'],
        ['2027년 지방소득세소득세의 10%', '3,200원'],
        ['그동안 뗀 지방소득세', '-21,360원'],
        ['돌려줄 지방소득세', '18,160원'],
      ]);
      const months = () => [...document.querySelectorAll('.p-fold .list .line')].map(x => [words(x.querySelector('b')), words(x.querySelector('small')), words(x.querySelector('.sums'))]);
      expect(months()).toHaveLength(6);
      expect(months()[2]).toEqual(['3월', '소득세 35,600원, 지방소득세 3,560원', '2,700,000원']);
      await tap('6월 급여에 넣기', '3월소득세');
      expect(title()).toBe('이하늘 3월 급여');
      store.change(now => (now.months = { '2027-03': { payday: '', who: { 이하늘: { fix: { tax: 0, local: 0 } } } } }), 0);
      await goBack();
      expect([pay(), months()[2][1], look().includes('6월 급여에 넣었습니다.')]).toEqual(['160,600원', '소득세 0원, 지방소득세 0원', true]);
    });

    it('급여대장에 없는 달이 있으면 처음 나온 날을 고르거나, 준 급여와 뗀 세금을 적는다', async () => {
      on('2027-07-05');
      const tree = more => june({ name: '최나무', first: '', last: '2027-06-10', ...more }, { from: '2027-04', pay: 3000000, meal: 0 });
      await again(tree());
      expect([pay(), look().includes('6월 급여에 넣기'), look().includes('직원에게 보낼 글')]).toEqual(['', false, false]);
      expect(look()).toContain('2027년 급여가 급여대장에 모두 있지 않습니다. 2027년에 처음 나온 분이면 처음 나온 날을 고르세요. 전부터 다닌 분이면 1월부터 3월까지 준 급여와 뗀 세금을 적으세요.');
      type('1월부터 3월까지 준 급여', '900만');
      expect([pay(), look().includes('1월부터 3월까지 뗀 소득세를 적지 않아서 0원으로 계산했습니다.')]).toEqual(['103,110원', true]);
      type('거기서 뗀 소득세', '223050');
      expect([saved().before, pay(), box('거기서 뗀 지방소득세').placeholder]).toEqual([{ won: 9000000, tax: 223050 }, '348,460원', '22,300']);
      expect(look()).not.toContain('적지 않아서');
      await tap('6월 급여에 넣기');
      expect(look()).toContain('6월 급여에 넣었습니다.');
      type('1월부터 3월까지 준 급여', '');
      expect([saved().before, pay(), look().includes('6월 급여에 넣었습니다.')]).toEqual([{ tax: 223050 }, '', false]);
      await again(tree());
      type('처음 나온 날', '2027-01-04');
      expect([people()[0].first, people()[0].terms[0].from, pay()]).toEqual(['2027-01-04', '2027-01', '327,070원']);
      expect(box('1월부터 3월까지 준 급여')).toBe(null); // 이제 급여대장이 세니 적을 것이 없다
      expect(box('처음 나온 날') !== null).toBe(true);
    });

    it('홈택스나 세무사가 계산한 금액을 적으면 그 금액이 들어간다. 되돌릴 수 있다', async () => {
      on('2027-07-05');
      await again(june());
      await tap('홈택스나 세무사가 계산한 금액이 있으면');
      type('소득세', '30,000');
      expect([saved().settle, pay()]).toEqual([{ tax: -30000, local: -3000 }, '33,000원']);
      expect(look()).toContain('6월 급여에 넣었습니다. 실수령액은 2,441,480원입니다.');
      expect(look()).toContain('적은 금액을 넣었습니다. 급여대장이 계산하면 돌려줄 세금이 199,760원입니다.');
      expect([look().includes(LAW), look().includes('급여대장은 이렇게 계산했습니다')]).toEqual([false, true]);
      type('지방\u200B소득세', '2990');
      expect(saved().settle).toEqual({ tax: -30000, local: -2990 });
      await tap('더 뗄 세금');
      expect([saved().settle, look().includes('더 뗄 세금32,990원소득세 30,000원지방소득세 2,990원'), look().includes('더 뗀 세금은 원천세를 낼 때 함께 냅니다.')]).toEqual([{ tax: 30000, local: 2990 }, true, true]);
      await tap('돌려줄 세금');
      type('소득세', '300000');
      expect(look()).toContain('그동안 뗀 소득세는 213,600원입니다. 돌려줄 소득세가 그보다 많으니 금액을 다시 보세요.');
      await tap('급여대장이 계산한 금액으로 되돌리기');
      expect([saved().settle, pay(), said()]).toEqual([true, '199,760원', '급여대장이 계산한 금액으로 바꿨습니다.']);
      expect(buttons().map(words)).not.toContain('급여대장이 계산한 금액으로 되돌리기');
      await tap('홈택스나 세무사가 계산한 금액이 있으면');
      type('소득세', '5000');
      type('소득세', '');
      expect([saved().settle, look().includes('6월 급여에 넣기')]).toEqual([false, true]); // 지우면 넣지 않은 것이 된다
    });

    it('돌려주거나 더 뗄 세금이 없어도 신고에는 0원으로 넣는다', async () => {
      await again(sky({}, { pay: 1000000 })); // 월급이 적어서 뗀 세금이 없다
      expect([pay(), look().includes('돌려주거나 더 뗄 세금은 없지만, 연말정산을 한 것은 원천세 신고에 적습니다.'), look().includes('모두 돌려줍니다')]).toEqual(['0원', true, false]);
      await tap('원천세 신고에 넣기');
      expect([saved().settle, said()]).toEqual([true, '원천세 신고에 0원으로 넣었습니다.']);
      await tap('원천세 신고');
      expect(look()).toContain('근로소득, 중도퇴사 (A02)인원1명복사총지급액1,200,000원복사소득세0원복사');
      await goBack();
      await tap('1월 급여');
      expect(look()).toContain('연말정산을 했습니다. 돌려주거나 더 뗄 세금은 없습니다.');
    });

    it('이미 이체했거나 명세서를 보냈으면 얼마를 더 보낼지 알린다', async () => {
      const done = won => ({ months: { '2027-01': { payday: '', who: { 이하늘: { paid: { at: '2027-02-02', won }, sent: { at: '2027-02-02', won } } } } } });
      await again(sky({ quit: { settle: true } }), done(2408480));
      expect(look()).toContain('1월 급여는 2월 2일에 2,408,480원을 이체한 것으로 적혀 있습니다. 39,160원을 더 보내세요.');
      expect(look()).toContain('명세서를 보낸 뒤에 금액이 달라졌습니다(그때 2,408,480원). 다시 보내세요.');
      expect(look()).toContain('직원에게는 3월 31일까지 근로소득 원천징수영수증을 줍니다(소득세법 제143조).');
      await again(sky({ quit: { settle: true } }), done(2447640));
      expect([look().includes('더 보내세요'), look().includes('다시 보내세요')]).toEqual([false, false]);
    });

    it('계산하지 않는 분은 까닭이 나온다', async () => {
      const why = async (terms, more) => {
        await start([sky(more, terms)]);
        await tap('이하늘');
        store.change(now => (now.people[0] = { ...now.people[0], quit: { settle: true } }), 0);
        go('settle', { id: '이하늘' });
        await settle();
        return [pay(), words(document.querySelector('.p-none')), look().includes('보낼 글'), look().includes('홈택스나 세무사가')];
      };
      expect(await why({ cut: 'free' })).toEqual(['', '프리랜서로 적은 분은 연말정산을 하지 않습니다. 본인이 다음 해 5월에 종합소득세를 신고합니다.', false, false]);
      expect(await why({ cut: 'none' })).toEqual(['', '아무것도 떼지 않는 것으로 고른 분이라 계산하지 않았습니다. 일용직은 연말정산을 하지 않습니다.', false, false]);
      expect(await why({ way: 'sum' })).toEqual(['', '2027년에 준 급여가 없습니다. 급여를 먼저 적으세요.', false, true]);
    });

    it('직원과 세무사에게 보낼 글을 복사한다', async () => {
      on('2027-07-05');
      await again(june());
      await tap('직원에게 보낼 글');
      expect(sent.copied.split('\n')).toEqual([
        '이하늘 님, 2027년 세금을 다시 계산했습니다(그만두는 달의 연말정산).',
        '',
        '2027년 급여: 15,000,000원 (식대처럼 세금이 안 붙는 돈은 뺌)',
        '2027년 소득세: 32,000원',
        '그동안 뗀 소득세: 213,600원',
        '돌려드리는 세금: 199,760원 (소득세 181,600원, 지방소득세 18,160원)',
        '',
        '6월 급여에 더해 드립니다.',
        '본인 공제와 표준세액공제만 넣은 금액입니다. 가족, 보험료, 의료비, 카드값 같은 공제는 2028년 5월에 종합소득세를 신고하면서 받으실 수 있습니다.',
        '2027년에 다른 곳에 취직하시면 근로소득 원천징수영수증을 그곳에 내세요.',
      ]);
      await tap('세무사에게 보낼 글');
      const lines = sent.copied.split('\n');
      expect(lines.slice(0, 7)).toEqual(['이하늘 중도퇴사 연말정산', '처음 나온 날: 2024년 3월 4일', '마지막으로 일한 날: 2027년 6월 30일', '돌려줄 소득세: 181,600원', '돌려줄 지방소득세: 18,160원', '2027년 소득세(결정세액): 32,000원. 본인 공제와 표준세액공제만 넣은 금액입니다.', '']);
      expect([lines[7], lines.length, lines[13]]).toEqual(['1월: 급여 2,700,000원 (비과세 200,000원), 소득세 35,600원, 지방소득세 3,560원', 14, '모두: 급여 16,200,000원, 소득세 213,600원, 지방소득세 21,360원']);
      await tap('홈택스나 세무사가 계산한 금액이 있으면', '더 뗄 세금');
      type('소득세', '4000');
      await tap('직원에게 보낼 글');
      expect(sent.copied.split('\n').slice(2, 5)).toEqual(['더 떼는 세금: 4,400원 (소득세 4,000원, 지방소득세 400원)', '', '6월 급여에서 뺍니다.']);
      await tap('세무사에게 보낼 글');
      expect(sent.copied).toContain('홈택스나 세무사가 계산한 금액을 적은 것입니다.');
    });

    it('돌려준 세금이 남으면 다음 신고로 넘기거나, 환급을 신청하는 것으로 고른다', async () => {
      on('2027-07-05');
      const summer = one('한여름', { from: '2026-12', way: 'month', pay: 2500000, hours: FULL }, { first: '2024-03-04' });
      await start([june({ quit: { settle: true } }), summer]);
      const report = async (name) => {
        go('report', { key: name });
        await settle();
      };
      await report('tax:2027-06');
      expect(look()).toContain('환급세액 조정일반환급 (15)110,400원복사당월 조정환급세액계 (19)0원복사차월이월 환급세액 (20)110,400원복사낼 소득세0원');
      expect(look()).toContain('돌려준 세금이 낼 세금보다 많아서 110,400원이 남았습니다. 다음 달에 신고할 때 전월 미환급세액 칸에 적고 그때 낼 세금에서 뺍니다.');
      await report('tax:2027-07');
      expect(look()).toContain('환급세액 조정전월 미환급세액 (12)110,400원복사당월 조정환급세액계 (19)35,600원복사차월이월 환급세액 (20)74,800원복사');
      await report('tax:2027-06');
      await tap('남은 돈을 돌려받겠다고 신청합니다');
      expect([store.data.asked, look().includes('환급신청액 (21)110,400원'), look().includes('\'환급신청\'도 고르고')]).toEqual([{ 'tax:2027-06': true }, true, true]);
      await report('tax:2027-07');
      expect(look()).toContain('전월 미환급세액 (12)110,400원복사기환급 신청세액 (13)110,400원복사당월 조정환급세액계 (19)0원복사차월이월 환급세액 (20)0원복사낼 소득세35,600원');
      await report('tax:2027-06');
      await tap('남은 돈을 돌려받겠다고 신청합니다');
      expect(store.data.asked).toEqual({});
      await report('local:2027-06');
      expect(look()).toContain('근로소득인원2명복사과세표준 (소득세)71,200원복사지방소득세7,120원복사돌려준 지방소득세이번에 돌려준 금액18,160원복사이번에 빼는 금액 (가감세액)7,120원복사다음으로 넘어가는 금액11,040원복사낼 지방소득세0원');
      expect(look()).toContain('돌려준 세금은 신고서의 가감세액(조정액) 칸에 적어서 뺍니다.');
      await report('local:2027-07');
      expect(look()).toContain('돌려준 지방소득세지난번에 남은 금액11,040원복사이번에 빼는 금액 (가감세액)3,560원복사다음으로 넘어가는 금액7,480원복사낼 지방소득세0원');
    });

    it('아직 넣지 않은 분이 있으면 원천세 신고에서 알리고, 이름을 누르면 그 화면이 열린다', async () => {
      await start([sky()]);
      await tap('신고할 때 적을 것', '원천세 신고홈택스1월');
      expect(look()).toContain('그만둔 분은 마지막 급여를 줄 때 연말정산도 합니다. 아직 넣지 않았습니다: 이하늘. 넣으면 중도퇴사 (A02)에 적을 숫자가 나옵니다.');
      await tap('이하늘');
      expect(title()).toBe('이하늘 그만두는 달의 연말정산');
      await tap('1월 급여에 넣기');
      await goBack();
      expect(look()).not.toContain('아직 넣지 않았습니다');
      await goBack();
      expect(look()).toContain('1월 급여 1명, 이하늘 연말정산');
    });

    it('신고한 뒤에 넣으면 금액이 바뀌었다고 알린다. 그때 남았던 환급세액도 그렇게 적는다', async () => {
      const summer = one('한여름', { from: '2026-12', way: 'month', pay: 2500000, hours: FULL }, { first: '2024-03-04' });
      on('2027-07-05');
      await start([june({ quit: { settle: { tax: -200000, local: -20000 } } }), summer], { reported: { 'tax:2027-06': { at: '2027-07-05', won: 21400000, tax: -110400 } } });
      await tap('신고할 때 적을 것', '원천세 신고');
      expect(look()).toContain('그때는 총지급액 21,400,000원, 남은 환급세액 110,400원이었습니다.');
    });
  });
});

it('보관하려고 복사한 글을 다시 넣으면 그대로 돌아온다', async () => {
  await start([one('정바다', {}, { bank: '가나은행 000' })], { shop: '보기카페', months: { '2027-01': { payday: '', who: { 정바다: { sent: { at: '2027-02-02', won: 1 } } } } } });
  const before = JSON.stringify(store.data);
  sent.share = false;
  await tap('적은 것 보관하기', '적은 것 복사하기');
  const kept = sent.copied;
  expect(kept).toContain('too-liz.com/phone/payroll');
  await start([one('다른분')]);
  await tap('적은 것 보관하기');
  type('복사한 글', kept);
  await settle();
  const act = buttons().find(x => /불러오기|바꾸기|넣기/.test(words(x)) && x.className.includes('btn'));
  act && act.click();
  await settle();
  expect(JSON.stringify(store.data)).toBe(before);
});

describe('2월에 하는 지난해 연말정산', () => {
  const sky = one('이하늘', { from: '2026-12', way: 'month', pay: 2500000, meal: 200000, hours: hours(8, 8, 8, 8, 8, 0, 0) }, { first: '2024-03-04' });
  const look = () => clear([...document.querySelectorAll('#app p, #app dl, #app .p-num, #app h2, #app small')].filter(x => !x.closest('[hidden]')).map(words).join(' '));
  const yearly = () => entry('이하늘', '2027-02')?.yearly;
  const total = () => clear([...document.querySelectorAll('.total dd')].filter(seen).map(words).join());
  afterAll(() => vi.setSystemTime(new Date('2027-02-03T10:00:00')));

  it('계산한 금액을 적어 2월 급여에 넣으면 실수령액과 원천세 신고가 바뀐다', async () => {
    vi.setSystemTime(new Date('2027-03-02T10:00:00'));
    await start([sky, one('새사람', {}, { first: '2027-01-05' })]);
    expect(buttons().map(words)).toContain('지난해 연말정산1명 가운데 1명을 아직 넣지 않았습니다');
    await tap('이하늘');
    expect(title()).toBe('이하늘 2월 급여');
    const before = net();
    await tap('지난해 연말정산 넣기');
    expect([title(), look().includes('2026년에 준 급여를 적으세요.')]).toEqual(['이하늘 지난해 연말정산', true]);
    await tap('계산한 금액 적기');
    type('2026년에 준 급여', '30,000,000');
    type('세금이 안 붙는 돈', '2,400,000');
    expect(look()).toContain('돌려주거나 더 뗄 소득세를 적으세요.');
    type('소득세', '150,000');
    expect(total()).toBe('165,000원');
    await tap('2월 급여에 넣기');
    expect([yearly(), said()]).toEqual([{ on: true, own: true, won: 30000000, free: 2400000, tax: -150000 }, '2월 급여에 넣었습니다.']);
    await tap('원천세 신고');
    expect(look()).toContain('귀속연월2027년 2월 (연말정산을 한 달) 지급연월2027년 2월 (연말정산을 한 달)');
    expect(clear(app().textContent)).toContain('근로소득, 연말정산 (A04)인원1명복사총지급액32,400,000원복사소득세-150,000원');
    expect(look()).toContain('2월분 급여를 3월에 주어도 연말정산은 2월 말일에 한 것으로 봅니다(소득세법 제134조).');
    await goBack();
    await goBack();
    const won = text => Number(text.replace(/\D/g, ''));
    expect(won(net()) - won(before)).toBe(165000);
    expect(look()).toContain('지난해 연말정산으로 돌려줄 세금 165,000원을 넣었습니다.');
    await tap('지난해 연말정산 보기', '빼기');
    expect(yearly().on).toBeUndefined();
    await tap('되돌리기');
    expect(yearly().on).toBe(true);
  });

  it('공제신고서를 내지 않은 분은 여기서 계산하고, 보낼 글을 복사한다', async () => {
    vi.setSystemTime(new Date('2027-03-02T10:00:00'));
    await start([sky]);
    await tap('지난해 연말정산', '이하늘');
    type('2026년에 준 급여', '30,000,000');
    type('2026년에 뗀 소득세', '1,000,000');
    const pay = total();
    expect(pay).toMatch(/^[\d,]+원$/);
    expect(look()).toContain('본인 공제와 표준세액공제만 넣은 금액입니다(소득세법 제137조).');
    await tap('직원에게 보낼 글');
    expect(sent.copied).toContain('이하늘 님, 2026년 세금을 다시 계산했습니다(지난해 연말정산).');
    expect(sent.copied).toContain(`돌려드리는 세금: ${pay}`);
    await tap('2월 급여에 넣기');
    await goBack();
    expect(look()).toContain('돌려줄 세금');
    await goBack();
    expect(buttons().map(words).some(x => x.startsWith('지난해 연말정산1명 모두 2월 급여에 넣었습니다'))).toBe(true);
  });

  it('아직 넣지 않은 분은 2월 급여의 원천세 신고에서도 알린다', async () => {
    vi.setSystemTime(new Date('2027-03-12T10:00:00'));
    await start([sky]);
    go('report', { key: 'tax:2027-02' });
    await settle();
    expect(look()).toContain('지난해에도 다닌 분은 2월분 급여를 줄 때 연말정산을 합니다. 아직 넣지 않았습니다: 이하늘.');
    await tap('이하늘');
    expect(title()).toBe('이하늘 지난해 연말정산');
  });

  it('할 일이 없는 분의 화면은 까닭만 나온다', async () => {
    vi.setSystemTime(new Date('2027-03-02T10:00:00'));
    await start([one('새사람', {}, { first: '2027-01-05' })]);
    go('yearend', { id: '새사람' });
    await settle();
    expect(look()).toContain('지난해에도 다닌 분만 합니다.');
    expect(buttons().map(words).join()).not.toContain('넣기');
  });
});
