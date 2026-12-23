// 근무표의 셈. 주를 나누는 법, 시간, 옮겨 적기, 시간을 고쳐도 지난 것은 그대로인지
import { describe, expect, it } from 'vitest';
import { clean, clearWeek, copyWeek, editShift, empty, hoursText, lastWeek, markOf, minutes, monthDays, newColor, ownCell, put, read, setFirst, timeText, total, week, weekName, weekOf } from './model.js';

const FROM = '2026-12-28';
function cafe() {
  return {
    ...empty(),
    people: [{ id: 'm', name: '민지', gone: false }, { id: 'j', name: '준호', gone: false }],
    shifts: [
      { id: 'a', name: '오픈', from: '09:00', to: '15:00', rest: 30, color: 0, old: '' },
      { id: 'b', name: '마감', from: '15:00', to: '21:00', rest: 0, color: 1, old: '' },
    ],
    days: { '2026-12-28': { m: 'a', j: 'b' }, '2026-12-29': { m: 'off', j: '17:00-21:30/30' }, '2027-01-01': { m: 'a' } },
  };
}

it('한 주는 월요일이나 일요일에 시작하고, 해가 바뀌어도 이어진다', () => {
  expect(['2026-12-28', '2026-12-30', '2027-01-03', '2027-01-04'].map(day => weekOf(day, 1))).toEqual([FROM, FROM, FROM, '2027-01-04']);
  expect(['2026-12-26', '2026-12-27', '2027-01-02'].map(day => weekOf(day, 0))).toEqual(['2026-12-20', '2026-12-27', '2026-12-27']);
  expect([weekName(FROM), weekName('2027-01-04')]).toEqual(['12월 28일~1월 3일', '1월 4일~10일']);
  expect([monthDays('2027-02'), monthDays('2026-12')]).toEqual([['2027-02-01', '2027-02-28'], ['2026-12-01', '2026-12-31']]);
});

it('일하는 시간은 쉬는 시간을 빼고, 날을 넘기는 근무도 바르게 센다', () => {
  const of = (from, to, rest) => minutes({ from, to, rest });
  expect([of('09:00', '15:00', 30), of('22:00', '07:00', 60), of('18:00', '00:00'), of('', ''), of('09:00', '10:00', 90)]).toEqual([330, 480, 360, 0, 0]);
  expect([330, 480, 45, 0].map(hoursText)).toEqual(['5시간 30분', '8시간', '45분', '0시간']);
  const text = (from, to) => timeText({ from, to });
  expect([text('09:00', '15:00'), text('09:30', '15:00'), text('18:00', '00:00'), text('22:00', '07:00'), text('00:00', '08:00'), text('17:30', '00:00'), text('', '')])
    .toEqual(['9~15시', '9:30~15:00', '18~24시', '22~7시', '0~8시', '17:30~24:00', '']);
});

it('칸에 적힌 값을 푼다', () => {
  const data = cafe();
  expect(read(data, 'a')).toMatchObject({ name: '오픈', from: '09:00' });
  expect(read(data, 'off')).toEqual({ off: true, name: '휴무' });
  expect(read(data, ownCell({ from: '10:00', to: '14:30', rest: 30 }))).toEqual({ name: '', from: '10:00', to: '14:30', rest: 30 });
  expect([ownCell({ from: '10:00', to: '14:30', rest: 0 }), read(data, ''), read(data, 'zz')]).toEqual(['10:00-14:30', null, null]);
});

it('한 주의 표: 사람마다 시간과 날, 근무마다 날마다 몇 명', () => {
  const { rows, shifts, own, some } = week(cafe(), FROM);
  expect(rows.map(({ person, minutes, count }) => [person.name, minutes, count])).toEqual([['민지', 660, 2], ['준호', 600, 2]]);
  expect(shifts.map(({ name, counts }) => [name, counts.join('')])).toEqual([['오픈', '1000100'], ['마감', '1000000']]);
  expect([own, some, week(cafe(), '2027-01-04').some]).toEqual([true, true, false]);
});

it('그만둔 사람은 적은 것이 있는 주에만 나오고, 시간 합계에도 그 달에만 나온다', () => {
  const data = cafe();
  data.people[1].gone = true;
  const names = from => week(data, from).rows.map(({ person }) => person.name);
  expect([names(FROM), names('2027-01-04')]).toEqual([['민지', '준호'], ['민지']]);
  const sums = month => total(data, ...monthDays(month)).map(({ person, minutes, count }) => [person.name, minutes, count]);
  expect([sums('2026-12'), sums('2027-01')]).toEqual([[['민지', 330, 1], ['준호', 600, 2]], [['민지', 330, 1]]]);
});

it('시간을 적지 않은 근무는 날수에만 넣고, 몇 번인지 따로 센다', () => {
  const data = cafe();
  Object.assign(data.shifts[0], { from: '', to: '', rest: 0 });
  expect(total(data, ...monthDays('2026-12'))[0]).toMatchObject({ minutes: 0, count: 1, blank: 1 });
});

describe('근무 시간을 고치면', () => {
  const later = { name: '오픈', from: '10:00', to: '16:00', rest: 30 };
  it('지난주는 옛 시간 그대로이고, 이번 주부터 바뀐다', () => {
    const data = cafe();
    data.days['2027-01-04'] = { m: 'a' };
    const mark = markOf(data, FROM);
    const before = total(data, ...monthDays('2026-12'));
    editShift(data, 'a', { ...later, to: '18:00' }, '2027-01-04');
    expect(total(data, ...monthDays('2026-12'))).toEqual(before);
    expect(markOf(data, FROM)).toBe(mark);
    expect([read(data, data.days[FROM].m).to, read(data, data.days['2027-01-04'].m).to]).toEqual(['15:00', '18:00']);
    // 지난주에 같은 이름이 두 줄로 나오지 않고, 차례도 그대로다
    expect(week(data, FROM).shifts.map(({ name, to }) => [name, to])).toEqual([['오픈', '15:00'], ['마감', '21:00']]);
    expect(week(data, '2027-01-04').shifts.map(({ name, to }) => [name, to])).toEqual([['오픈', '18:00'], ['마감', '21:00']]);
  });
  it('이름만 고치면 지난주도 새 이름으로 나온다', () => {
    const data = cafe();
    editShift(data, 'a', { name: '아침', from: '09:00', to: '15:00', rest: 30 }, '2027-01-04');
    expect([data.shifts.length, week(data, FROM).shifts[0].name]).toEqual([2, '아침']);
  });
  it('지난 근무표를 가져올 때는 고친 시간으로 들어온다', () => {
    const data = cafe();
    editShift(data, 'a', later, '2027-01-04');
    copyWeek(data, FROM, '2027-01-04');
    expect(read(data, data.days['2027-01-04'].m)).toMatchObject({ id: 'a', from: '10:00' });
  });
});

it('앞의 주를 가져오면 휴무와 그날만 다른 시간도 오고, 지운 근무와 그만둔 사람은 빠진다', () => {
  const data = cafe();
  data.shifts[1].old = 'x';
  data.people.push({ id: 's', name: '서연', gone: true });
  data.days['2026-12-30'] = { s: 'a' };
  expect([lastWeek(data, '2027-01-11'), lastWeek(data, FROM)]).toEqual([FROM, '']);
  copyWeek(data, FROM, '2027-01-11');
  expect(data.days['2027-01-11']).toEqual({ m: 'a' });
  expect(data.days['2027-01-12']).toEqual({ m: 'off', j: '17:00-21:30/30' });
  expect([data.days['2027-01-13'], data.days['2027-01-15']]).toEqual([undefined, { m: 'a' }]);
});

it('칸을 비우면 빈 날이 남지 않는다', () => {
  const data = cafe();
  put(data, '2027-01-01', 'm', '');
  put(data, '2026-12-29', 'm', '');
  expect([data.days['2027-01-01'], data.days['2026-12-29']]).toEqual([undefined, { j: '17:00-21:30/30' }]);
});

it('보낸 뒤에 칸이나 이름이나 알릴 말을 고치면 달라진 것을 안다', () => {
  const data = cafe();
  const mark = markOf(data, FROM);
  const same = (change) => {
    const next = structuredClone(data);
    change(next);
    return markOf(next, FROM) === mark;
  };
  expect(same(next => (next.shop = '새 이름'))).toBe(true);
  expect(same(next => put(next, '2026-12-31', 'm', 'b'))).toBe(false);
  expect(same(next => (next.people[0].name = '민지2'))).toBe(false);
  expect(same(next => (next.notes[FROM] = '알림'))).toBe(false);
});

it('한 주의 시작을 바꾸면 알릴 말도 그 날이 든 주로 간다', () => {
  const data = cafe();
  data.notes[FROM] = '1월 1일은 쉽니다';
  setFirst(data, 0);
  expect([data.first, data.notes]).toEqual([0, { '2026-12-27': '1월 1일은 쉽니다' }]);
});

it('새 근무에는 쓰지 않는 색을 준다', () => {
  const data = cafe();
  expect(newColor(data)).toBe(2);
  data.shifts[0].old = 'x';
  expect(newColor(data)).toBe(0);
});

it('비운 주는 알릴 말과 보낸 기록도 지우고, 뺀 사람은 적힌 곳이 없으면 다음에 열 때 이름까지 지운다', () => {
  const data = { ...cafe(), notes: { [FROM]: '알림', '2027-01-04': '다음 주' }, sent: { [FROM]: { day: FROM, saved: false, mark: 'm' } } };
  data.people[1].gone = true;
  data.shifts[1].old = 'x';
  expect(clean(structuredClone(data))).toMatchObject({ people: [{ id: 'm' }, { id: 'j', gone: true }], shifts: [{ id: 'a' }, { id: 'b', old: 'x' }] });
  clearWeek(data, FROM);
  expect(clean(structuredClone(data))).toMatchObject({ people: [{ id: 'm' }], shifts: [{ id: 'a' }], days: {}, notes: { '2027-01-04': '다음 주' }, sent: {} });
  expect(JSON.stringify(clean(structuredClone(data)))).not.toContain('준호');
});

it('망가진 자료는 읽을 수 있는 것만 남긴다', () => {
  const data = cafe();
  expect(clean(structuredClone({ ...data, notes: { [FROM]: '알림' }, sent: { [FROM]: { day: '2026-12-28', saved: false, mark: 'm' } } }))).toEqual({ ...data, notes: { [FROM]: '알림' }, sent: { [FROM]: { day: '2026-12-28', saved: false, mark: 'm' } } });
  expect(clean({})).toEqual(empty());
  const odd = clean({
    shop: 3,
    first: 5,
    people: [null, { id: 1 }, { id: 'm', name: '가'.repeat(30) }, { id: 'n' }],
    shifts: [{ id: 'a', name: '오픈', from: '25:00', to: '15:00', rest: -3, color: 99 }],
    days: { '2026-13-01': { m: 'a' }, '2026-12-28': { m: 'a', q: 'a', n: 'zz' }, '2026-12-29': { m: '10:00-99:00' }, '2026-12-30': 'x' },
    notes: { '2026-12-28': 7 },
    sent: { '2026-12-28': {} },
  });
  expect(odd).toMatchObject({ shop: '', first: 1, people: [{ id: 'm', name: '가'.repeat(10) }, { id: 'n', name: '이름 없음' }], shifts: [{ from: '', to: '', rest: 0, color: 0, old: '' }], days: { '2026-12-28': { m: 'a' } }, notes: {}, sent: {} });
  expect(Object.keys(odd.days)).toEqual(['2026-12-28']);
});
