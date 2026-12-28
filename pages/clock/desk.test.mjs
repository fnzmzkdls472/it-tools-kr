// 고친 것을 얹고, 더할 날을 고르고, 다시 볼 날을 찾는다. 이름은 모두 지어낸 것이다
import { describe, expect, it } from 'vitest';
import { moveDay } from '../phone/core/day.js';
import { edited, guessRest, inOrder, monthsOf, reckon, shiftOf, spanOf } from './desk.js';
import { book, count, day, person, rules } from './people.mjs';

const days = (from, n, times, more) => Array.from({ length: n }, (_, i) => day(moveDay(from, i), times, more));

describe('적은 시각을 그날의 분으로', () => {
  it('퇴근이 출근보다 이르면 다음 날이다', () => {
    expect([shiftOf('09:00', '18:04'), shiftOf('16:00', '02:10'), shiftOf('09:00', ''), shiftOf('', '18:00'), shiftOf('', '')]).toEqual([{ in: 540, out: 1084 }, { in: 960, out: 1570 }, { in: 540, out: null }, { in: null, out: 1080 }, { in: null, out: null }]);
  });
  it('고치지 않은 시각은 하루가 넘는 근무나 자정 뒤의 출근도 그대로 둔다', () => {
    const [long, late] = [{ in: 540, out: 1980 }, { in: 1500, out: 1980 }];
    expect([shiftOf('09:00', '09:00', long), shiftOf('01:00', '09:00', late)]).toEqual([long, late]);
    expect(shiftOf('01:00', '10:00', late)).toEqual({ in: 1500, out: 2040 });
    expect(shiftOf('00:30', '09:00', late)).toEqual({ in: 1470, out: 1980 });
  });
});

describe('고친 하루', () => {
  const before = day('2026-12-02', '09:00-', { break: 30, one: true });
  it('적은 것만 바꾸고, 고쳤다고 표시한다', () => {
    expect(edited(before, undefined)).toBe(before);
    expect(edited(before, { shifts: [{ in: 540, out: 1080 }] })).toMatchObject({ shifts: [{ in: 540, out: 1080 }], one: false, break: 30, marks: ['edited'] });
    expect(edited(before, { break: 0 })).toMatchObject({ break: 0, mine: true, marks: ['edited'] });
    expect(edited(before, { holiday: false })).toMatchObject({ holiday: false, marks: ['edited'] });
    expect(edited(before, { sure: true })).toMatchObject({ sure: true, marks: [] });
    expect(edited(before, { skip: false, night: undefined })).toMatchObject({ marks: [] });
  });
  it('기록에 없던 날도 더하고, 세지 않기로 한 날은 뺀다', () => {
    const { people: [x] } = count([person('김보기', days('2026-12-01', 3, '09:00-18:00'))], {}, { edits: { 김보기: { '2026-12-05': { shifts: [{ in: 540, out: 720 }] }, '2026-12-01': { skip: true } } } });
    expect([x.sum.came, x.sum.worked, x.days.map(y => y.date)]).toEqual([3, 1260, ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05']]);
  });
});

describe('어느 날부터 어느 날까지', () => {
  const span = (people, pick) => {
    const all = book(people);
    return Object.values(spanOf(all, monthsOf(all.people), pick));
  };
  it('한 달치이거나 달을 걸친 급여 기간이면 모두, 앞뒤 달이 조금 섞였으면 많은 달', () => {
    expect(span([person('김보기', days('2026-12-01', 31, '09:00-18:00'))])).toEqual(['2026-12-01', '2026-12-31']);
    expect(span([person('김보기', days('2026-11-21', 30, '09:00-18:00'))])).toEqual(['2026-11-21', '2026-12-20']);
    expect(span([person('김보기', days('2026-11-30', 32, '09:00-18:00'))])).toEqual(['2026-12-01', '2026-12-31']);
    expect(span([person('김보기', [...days('2026-11-30', 1, '09:00-18:00'), ...days('2026-12-01', 20, '09:00-18:00')])])).toEqual(['2026-12-01', '2026-12-31']);
    expect(span([person('김보기', days('2026-10-01', 80, '09:00-18:00'))], 'all')).toEqual(['2026-10-01', '2026-12-19']);
    expect(span([person('김보기', days('2026-10-01', 80, '09:00-18:00'))], '2026-11')).toEqual(['2026-11-01', '2026-11-31']);
    expect(span([person('김보기', days('2026-10-01', 80, '09:00-18:00'))], { from: '2026-10-05', until: '2026-10-09' })).toEqual(['2026-10-05', '2026-10-09']);
  });
  it('더하지 않는 날도 한 주를 세는 데는 쓴다', () => {
    const { people: [x] } = count([person('김보기', [...days('2026-11-30', 6, '09:00-17:00'), ...days('2026-12-07', 15, '09:00-10:00')])]);
    expect([x.sum.came, x.sum.over40, x.shown[0].date]).toEqual([20, 480, '2026-12-01']);
  });
  it('첫 주의 앞날이 기록에 없으면 알린다', () => {
    expect(count([person('김보기', days('2026-12-01', 5, '09:00-18:00'))]).before).toEqual({ from: '2026-11-30', until: '2026-11-30' });
    expect(count([person('김보기', days('2026-12-07', 5, '09:00-18:00'))]).before).toBeNull();
    expect(count([person('김보기', days('2026-12-01', 5, '09:00-18:00'))], { start: 2 }).before).toBeNull();
  });
});

describe('다시 볼 날', () => {
  const what = (list, edits) => count([person('김보기', list)], {}, { edits }).troubles.map(x => [x.date.slice(8), x.what]);
  it('시각이 모자란 날, 앞 근무와 겹치는 날, 아주 긴 날', () => {
    expect(what([day('2026-12-01', '09:00-'), day('2026-12-02', '-18:00'), day('2026-12-03', '20:00-33:00'), day('2026-12-04', '08:00-17:00'), day('2026-12-05', '09:00-26:00')])).toEqual([['01', 'noout'], ['02', 'noin'], ['04', 'cross'], ['05', 'long']]);
  });
  it('맞다고 한 날은 다시 묻지 않고, 늘 길게 일하는 분은 묻지 않는다', () => {
    expect(what([day('2026-12-05', '09:00-26:00')], { 김보기: { '2026-12-05': { sure: true } } })).toEqual([]);
    expect(what(['01', '03', '05', '07'].map(x => day(`2026-12-${x}`, '09:00-33:00')))).toEqual([]);
  });
});

it('이름이 같으면 사번이나 부서를 붙이고, 찍힌 차례로 나온 이름은 사번 차례로 놓는다', () => {
  const list = [['김보기', '12', '주방'], ['이하늘', '3', '홀'], ['김보기', '101', '홀']].map(([name, id, dept]) => person(name, days('2026-12-01', 2, '09:00-18:00'), { key: id, id, dept }));
  expect(count(list).people.map(x => x.label)).toEqual(['김보기 12', '이하늘', '김보기 101']);
  const punched = reckon({ book: book(list, { tables: [{ id: 't', kind: 'punch', used: true }] }), rules: rules() });
  expect(punched.people.map(x => x.label)).toEqual(['이하늘', '김보기 12', '김보기 101']);
});

describe('파일이 셈해 둔 근무시간', () => {
  const told = (n, more) => Array.from({ length: n }, (_, i) => day(moveDay('2026-12-01', i), i % 3 ? '09:00-18:00' : '09:00-13:20', { told: i % 3 ? 480 : 230, ...more }));
  it('어떤 규칙으로 쉬는 시간을 뺐는지 맞춰 본다', () => {
    expect(guessRest(book([person('김보기', told(20))]), rules())).toEqual({ some: { rest: 'stay', steps: [[240, 30], [480, 60]] }, fit: 20, all: 20 });
    expect(guessRest(book([person('김보기', days('2026-12-01', 9, '09:00-18:00', { told: 495 }))]), rules()).some).toEqual({ rest: 'each', each: 45 });
    expect(guessRest(book([person('김보기', days('2026-12-01', 9, '09:00-18:00', { told: 540 }))]), rules()).some).toEqual({ rest: 'none' });
    expect(guessRest(book([person('김보기', [...days('2026-12-01', 6, '09:00-18:00', { told: 480 }), ...days('2026-12-07', 6, '12:20-18:00', { told: 300 })])]), rules()).some).toEqual({ rest: 'clock', at: [[720, 780]] });
  });
  it('닷새가 안 되거나 열에 아홉이 맞지 않으면 짐작하지 않는다', () => {
    expect(guessRest(book([person('김보기', told(4))]), rules())).toBeNull();
    expect(guessRest(book([person('김보기', told(20).map((x, i) => ({ ...x, told: 300 + i * 7 })))]), rules())).toBeNull();
  });
  it('다른 날을 모아 준다. 1분은 봐준다', () => {
    const { told: all, differ } = count([person('김보기', [day('2026-12-01', '09:00-18:00', { told: 540 }), day('2026-12-02', '09:00-18:00', { told: 539 }), day('2026-12-03', '09:00-18:00', { told: 480 }), day('2026-12-04', '09:00-', { told: 480 })])]);
    expect([all, differ.map(x => [x.date, x.told, x.worked])]).toEqual([3, [['2026-12-03', 480, 540]]]);
  });
});

it('급여대장의 이름 차례대로 세우고, 못 찾은 이름은 빈 줄로 둔다', () => {
  const { people } = count(['김보기', '이하늘', '박구름'].map(name => person(name, days('2026-12-01', 1, '09:00-18:00'))));
  const { lines, left, lost } = inOrder(people, '이 하늘\t주방\r\n\r\n최나무\r\n김보기\r\n\r\n');
  expect(lines.map(x => [x.name, x.person?.name ?? ''])).toEqual([['이 하늘', '이하늘'], ['', ''], ['최나무', ''], ['김보기', '김보기']]);
  expect([left.map(x => x.name), lost.map(x => x.name)]).toEqual([['박구름'], ['최나무']]);
});
