// 사장님이 누르는 대로 눌러 본다. 그리기와 보내기, 모양은 브라우저에서 따로 본다
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { replace } from '../core/ui.js';
import { planOf } from '../payroll/roster.js';
import { FROM, example } from './example.js';
import { empty } from './model.js';
import { setWeek, store } from './state.js';

vi.mock('../core/pdf.js', () => ({ print: () => Promise.resolve({ pngs: [new Blob(['png'])], pdf: new Blob(['pdf']) }) }));
const sent = vi.hoisted(() => ({ result: 'sent', files: [] }));
vi.mock('../core/send.js', async real => ({
  ...await real(),
  send: (files) => {
    sent.files = files;
    return Promise.resolve(sent.result);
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
const text = () => app().textContent;
const title = () => document.querySelector('.bar h1')?.textContent ?? '근무표';
const said = () => document.querySelector('.toast p')?.textContent;
const wrong = () => [...document.querySelectorAll('.wrong .hint')].map(el => el.textContent).join(' / ');
const seen = el => !el.closest('[hidden]');
// 단추의 글이나 그 앞부분으로 찾아 누른다. 고르는 칸은 화면에서처럼 위에 덮인 투명한 칸을 누른다
async function tap(...many) {
  for (const words of many) {
    const all = [...document.querySelectorAll('button, .choice label')].filter(seen);
    const found = all.find(el => el.textContent === words) ?? all.find(el => el.textContent.startsWith(words));
    if (!found) {
      throw new Error(`단추가 없습니다: ${words}\n${all.map(el => el.textContent).join(' | ')}`);
    }
    (found.querySelector('input') ?? found).click();
    await settle();
  }
}
const box = (label, nth = 0) => [...document.querySelectorAll('.field')].filter(row => row.querySelector('label')?.textContent.startsWith(label))[nth].querySelector('input, textarea');
function type(label, value, nth) {
  const input = box(label, nth);
  input.focus();
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
async function goBack() {
  history.back();
  await settle();
}
const cells = name => [...[...document.querySelectorAll('.week tbody tr')].find(tr => tr.querySelector('th').textContent === name).querySelectorAll('td')].map(td => td.textContent);
const cell = (name, day) => document.querySelector(`.cellet[aria-label^="${name}, ${day}"]`);
// 아래에 나온 단추(오픈, 마감, 휴무, 비우기)를 누른다
async function press(...many) {
  for (const name of many) {
    [...document.querySelectorAll('.pad:not([hidden]) .key')].find(key => key.querySelector('b').textContent === name).click();
    await settle();
  }
}
const chosen = () => document.querySelector('.cellet.on')?.getAttribute('aria-label') ?? '';
const start = () => replace('home');

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-28T10:00:00'));
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  HTMLCanvasElement.prototype.getContext = () => fakeCanvas(); // 글자 너비를 재는 데 쓴다
  document.body.innerHTML = '<button data-start>바로 시작하기</button><div id="app"></div><div class="about"></div>';
  history.replaceState(null, '', '/phone/staff-schedule');
  await import('./app.js');
});
afterAll(() => vi.useRealTimers());

beforeEach(() => {
  store.change(data => Object.assign(data, empty()));
  Object.keys(store.drafts).forEach(name => store.setDraft(name, null));
  document.querySelector('.toast')?.remove();
  sent.result = 'sent';
  setWeek(FROM);
  start();
});
// 예시 카페의 자료를 넣고 근무표를 연다
function cafe(change = () => {}) {
  store.change((data) => {
    Object.assign(data, structuredClone(example));
    change(data);
  });
  start();
  document.querySelector('.pad:not([hidden]) .where button')?.click(); // 앞의 시험에서 고른 칸을 놓는다
}

it('처음 온 사람이 이름과 시간을 정하고 칸을 채운다', async () => {
  document.querySelector('[data-start]').click();
  await tap('다음');
  expect(wrong()).toBe('이름을 적으세요. 예: 민지');
  type('이름', '민지\n 준호 ,민지');
  await tap('다음');
  expect([title(), store.data.people.map(({ name }) => name)]).toEqual(['근무 시간', ['민지', '준호']]);
  type('시작', '09:00');
  await tap('근무표 만들기');
  expect([wrong(), store.data.shifts.length]).toEqual(['끝나는 시각을 고르세요.', 0]);
  type('끝', '15:00');
  await tap('근무표 만들기');
  expect([title(), chosen()]).toEqual(['근무표', '민지, 12월 28일 월요일, 비어 있음']);
  await press('오픈', '휴무', '비우기', '마감');
  expect(cells('민지')).toEqual(['오픈', '휴무', '', '마감', '', '', '']);
  expect(chosen()).toBe('민지, 1월 1일 금요일, 비어 있음');
  expect(text()).toContain('민지 2일6시간');
});

it('이름을 적다가 떠나도 이어서 적고, 시간까지 정하다 떠나도 이어진다', async () => {
  await tap('바로 시작하기');
  type('이름', '민지');
  await goBack();
  await tap('바로 시작하기');
  expect(box('이름').value).toBe('민지');
  await tap('다음', '＋ 근무 하나 더');
  type('근무 이름', '야간', 2);
  start();
  await tap('바로 시작하기');
  expect([title(), box('근무 이름', 2).value]).toEqual(['근무 시간', '야간']);
});

it('비워 둔 근무는 넣지 않고, 이름이 같으면 알려 준다', async () => {
  store.change(data => data.people.push({ id: 'm', name: '민지', gone: false }));
  replace('times');
  type('근무 이름', '오픈', 1);
  await tap('근무표 만들기');
  expect(wrong()).toContain('이름이 같은 근무가 있습니다.');
  type('근무 이름', '', 1);
  await tap('다음 주', '근무표 만들기');
  expect(store.data.shifts.map(({ name }) => name)).toEqual(['오픈']);
  expect(text()).toContain('1월 4일~10일다음 주');
});

it('줄 끝에서는 다음 사람으로 가고, 마지막 칸이면 단추를 닫고 보내기를 보여 준다', async () => {
  cafe();
  cell('서연', '1월 3일').click();
  expect(document.querySelector('.where').textContent).toBe('서연 1월 3일(일)닫기');
  await press('마감');
  expect(chosen()).toBe('하늘, 12월 28일 월요일, 비어 있음');
  cell('하늘', '1월 3일').click();
  await press('비우기');
  expect([chosen(), document.querySelector('.pad').hidden]).toEqual(['', true]);
  await tap('근무표 보내기');
  expect(title()).toBe('근무표 보내기');
});

it('고른 칸을 다시 누르거나 닫기를 누르면 놓는다', async () => {
  cafe();
  cell('민지', '12월 28일').click();
  cell('민지', '12월 28일').click();
  expect(chosen()).toBe('');
  cell('민지', '12월 28일').click();
  await tap('닫기');
  expect([chosen(), store.data.days[FROM][0]]).toEqual(['', 'a']);
});

it('그날만 다른 시간을 적으면 표에 시간이 나오고 다음 칸으로 간다', async () => {
  cafe();
  cell('준호', '1월 2일').click();
  await tap('다른 시간');
  expect(document.querySelector('.bar').textContent).toMatch(/준호\s?1월\s2일\(토\)$/);
  await tap('저장');
  expect(wrong()).toBe('시작하는 시각을 고르세요.');
  type('시작', '10:00');
  type('끝', '14:30');
  type('쉬는 시간', '300');
  await tap('저장');
  expect(wrong()).toBe('쉬는 시간이 일하는 시간보다 깁니다.');
  type('쉬는 시간', '30');
  await tap('저장');
  expect(store.data.days['2027-01-02'][1]).toBe('10:00-14:30/30');
  expect([cell('준호', '1월 2일').textContent, chosen()]).toEqual(['10:00~14:30', '준호, 1월 3일 일요일, 비어 있음']);
  cell('준호', '1월 2일').click();
  await tap('다른 시간');
  expect([box('시작').value, box('쉬는 시간').value]).toEqual(['10:00', '30']); // 적은 것을 이어서 고친다
});

it('아무도 없는 근무는 빨간 0 으로 보인다', () => {
  cafe(data => delete data.days['2027-01-02'][3]);
  const row = [...document.querySelectorAll('tfoot tr')].find(tr => tr.textContent.startsWith('마감'));
  expect([...row.querySelectorAll('td')].map(td => td.textContent)).toEqual(['1', '1', '1', '1', '1', '0', '2']);
  expect(row.querySelectorAll('.minus')).toHaveLength(1);
});

it('다음 주로 가면 지난주를 그대로 가져올 수 있고, 되돌릴 수 있다', async () => {
  cafe();
  document.querySelector('[aria-label="한 주 뒤"]').click();
  expect([cells('민지').join(''), text().includes('앞의 근무표를 가져와서')]).toEqual(['', true]);
  await tap('12월 28일~1월 3일 그대로 가져오기');
  expect(cells('민지')).toEqual(['오픈', '오픈', '휴무', '오픈', '오픈', '', '마감']);
  expect(document.querySelector('.notice.tip:not([hidden])')).toBeNull();
  await tap('되돌리기');
  expect([cells('민지').join(''), Object.keys(store.data.days).length]).toEqual(['', 7]);
  document.querySelector('[aria-label="한 주 전"]').click();
  expect(cells('민지')[0]).toBe('오픈');
});

it('가져오는 대신 바로 채우면 가져오기가 사라지고, 모두 비우면 다시 나온다', async () => {
  cafe();
  document.querySelector('[aria-label="한 주 뒤"]').click();
  const tip = () => document.querySelector('.notice.tip').hidden;
  cell('민지', '1월 4일').click();
  await press('오픈');
  expect(tip()).toBe(true);
  await tap('닫기', '이 주 모두 비우기');
  expect([tip(), said()]).toEqual([false, '1월 4일~10일 근무표를 비웠습니다.']);
  await tap('되돌리기');
  expect(cells('민지')[0]).toBe('오픈');
});

it('사람을 빼면 이번 주에 적은 것은 남고 다음 주에는 나오지 않는다. 되돌릴 수 있다', async () => {
  cafe();
  await tap('준호');
  await tap('근무표에서 빼기');
  expect(said()).toBe('준호: 근무표에서 뺐습니다. 지난 근무표에는 그대로 있습니다.');
  expect(cells('준호')[0]).toBe('마감');
  document.querySelector('[aria-label="한 주 뒤"]').click();
  expect(document.querySelector('.week tbody').textContent).toBe('민지서연하늘');
  await tap('되돌리기');
  expect(document.querySelector('.week tbody').textContent).toBe('민지준호서연하늘');
});

it('그만둔 사람을 같은 이름으로 다시 더하면 지난 것이 이어진다', async () => {
  cafe(data => (data.people[1].gone = true));
  await tap('＋ 사람 더하기');
  type('이름', '민지');
  await tap('더하기');
  expect(wrong()).toContain('이미 있는 이름입니다: 민지');
  type('이름', '준호, 지우');
  await tap('더하기');
  expect(store.data.people.map(({ id, name, gone }) => [id.length > 1, name, gone])).toEqual([[false, '민지', false], [false, '준호', false], [false, '서연', false], [false, '하늘', false], [true, '지우', false]]);
});

it('차례를 바꾸고 이름을 고친다', async () => {
  cafe();
  await tap('서연', '위로');
  expect([store.data.people.map(({ name }) => name).join(' '), text().includes('4명 가운데 2번째 줄')]).toEqual(['민지 서연 준호 하늘', true]);
  type('이름', '민지');
  await tap('저장');
  expect(wrong()).toContain('이미 있는 이름입니다.');
  type('이름', '서윤');
  await tap('저장');
  expect([title(), cells('서윤')[0]]).toEqual(['근무표', '휴무']);
});

it('근무 시간을 고치면 이번 주부터 바뀌고, 지난주 시간은 그대로다', async () => {
  cafe();
  vi.setSystemTime(new Date('2027-01-05T10:00:00'));
  setWeek('2027-01-04');
  start();
  await tap('12월 28일~1월 3일 그대로 가져오기', '근무 시간', '오픈');
  type('끝', '16:00');
  await tap('저장');
  expect(text()).toContain('오픈9~16시, 쉬는 시간 30분');
  await goBack();
  const hours = () => [...document.querySelectorAll('.four dt')].findIndex(dt => dt.textContent.startsWith('민지'));
  const sum = () => document.querySelectorAll('.four dd')[hours()].textContent;
  expect(sum()).toBe('31시간 30분');
  document.querySelector('[aria-label="한 주 전"]').click();
  expect(sum()).toBe('27시간 30분');
  expect([...document.querySelectorAll('tfoot th')].map(th => th.textContent)).toEqual(['오픈', '마감']);
  vi.setSystemTime(new Date('2026-12-28T10:00:00'));
});

it('근무를 빼도 넣은 칸은 남고, 마지막 하나는 뺄 수 없다', async () => {
  cafe();
  await tap('근무 시간', '마감', '이 근무 빼기');
  expect([title(), said()]).toEqual(['근무 시간', '마감: 뺐습니다. 이미 넣은 칸에는 그대로 있습니다.']);
  await tap('오픈');
  expect(text()).not.toContain('이 근무 빼기');
  await goBack();
  await goBack();
  expect(cells('준호')[0]).toBe('마감');
  cell('준호', '12월 28일').click();
  expect([...document.querySelectorAll('.key b')].map(b => b.textContent)).toEqual(['오픈', '휴무', '비우기', '다른 시간']);
});

it('보내면 보낸 날이 남고, 그 뒤에 고치면 다시 보내라고 한다', async () => {
  cafe();
  await tap('근무표 보내기');
  type('알릴 말', '1월 1일은 쉽니다');
  await new Promise(resolve => setTimeout(resolve, 700));
  await tap('그림으로 보내기');
  expect([sent.files.map(({ name }) => name), text().includes('보낸 곳에 근무표가 들어갔는지 확인하세요.')]).toEqual([['가나카페 근무표 12월 28일~1월 3일.png'], true]);
  await tap('A4 PDF로 보내기');
  expect(sent.files[0].name).toBe('가나카페 근무표 12월 28일~1월 3일.pdf');
  await goBack();
  expect(store.data.notes[FROM]).toBe('1월 1일은 쉽니다');
  expect(document.querySelector('.dock').textContent).toContain('12월 28일에 보냈습니다.');
  cell('하늘', '12월 28일').click();
  await press('오픈');
  await tap('닫기');
  expect(document.querySelector('.dock').textContent).toContain('12월 28일에 보낸 뒤로 바뀐 곳이 있습니다. 다시 보내세요.');
});

it('공유창을 그냥 닫으면 보낸 것으로 치지 않는다', async () => {
  cafe();
  sent.result = 'closed';
  await tap('근무표 보내기');
  await tap('그림으로 보내기');
  expect(store.data.sent).toEqual({});
});

it('주 시간은 시간을 정한 근무가 있고 사람마다 한 줄일 때만 고른다', async () => {
  cafe();
  await tap('근무표 보내기');
  const row = () => [...document.querySelectorAll('.choice')].find(el => el.textContent.startsWith('주 시간'));
  expect(row().hidden).toBe(false);
  await tap('근무마다 한 줄');
  expect(row().hidden).toBe(true);
  await tap('사람마다 한 줄');
  cafe(data => data.shifts.forEach(shift => Object.assign(shift, { from: '', to: '' })) || delete data.days['2027-01-01'][3]);
  await tap('근무표 보내기');
  expect(row().hidden).toBe(true);
});

it('한 달 시간을 모아 보고 글로 복사한다', async () => {
  cafe();
  const copied = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: copied }, configurable: true });
  await tap('한 달 시간');
  expect(text()).toContain('민지 3일16시간 30분');
  expect(document.querySelector('#app a.btn').getAttribute('href')).toBe('/phone/payroll#plan-2026-12');
  await tap('글로 복사하기');
  expect(copied).toHaveBeenCalledWith('가나카페 12월 근무 시간\n민지: 3일, 16시간 30분\n준호: 3일, 16시간 30분\n서연: 2일, 11시간');
  document.querySelector('[aria-label="한 달 뒤"]').click();
  await settle();
  expect(text()).toContain('2027년 1월');
  expect(text()).toContain('하늘 3일15시간');
  await goBack();
  expect(title()).toBe('근무표'); // 달을 옮겨도 뒤로 가기는 한 번이다
});

it('아이폰의 홈 화면에서 연 근무표는 급여대장에 붙여 넣을 글도 준다', async () => {
  cafe();
  const copied = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: copied }, configurable: true });
  await tap('한 달 시간');
  expect(text()).not.toContain('급여대장에 넣을 근무표 복사하기');
  await goBack();
  Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
  Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', configurable: true });
  await tap('한 달 시간', '급여대장에 넣을 근무표 복사하기');
  expect(planOf(copied.mock.calls[0][0]).people.map(({ name }) => name)).toEqual(store.data.people.map(({ name }) => name));
  delete navigator.standalone;
  delete navigator.userAgent;
});

it('한 주의 시작을 일요일로 바꾸면 표가 일요일부터 나온다', async () => {
  cafe();
  await tap('가게 이름과 모양', '일요일');
  type('가게 이름', '다라빵집');
  await goBack();
  expect([...document.querySelectorAll('.week thead b')].map(b => b.textContent).join('')).toBe('일월화수목금토');
  expect([text().includes('12월 27일~1월 2일'), store.data.shop]).toEqual([true, '다라빵집']);
});

it('파일로 보관한 것을 다른 휴대폰에서 불러온다', async () => {
  cafe();
  const kept = store.text();
  store.change(data => Object.assign(data, empty()));
  start();
  await tap('전에 쓰던 자료 불러오기');
  expect(title()).toBe('전에 쓰던 자료 불러오기');
  type('복사한 글', kept);
  await settle();
  expect(said()).toBe('직원 4명, 근무표 1장을 불러왔습니다. 12월 28일 10시 00분에 보관한 것입니다.');
  expect([title(), cells('민지')[0]]).toEqual(['근무표', '오픈']);
});
