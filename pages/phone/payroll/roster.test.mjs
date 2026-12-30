import { describe, expect, it } from 'vitest';
import { moveDay } from '../core/day.js';
import { clean as cleanPlan, empty as emptyPlan, monthDays, total } from '../schedule/model.js';
import { at, clean, empty, entryOf, isIn, lastDay, newPerson, newTerms, reckon, setEntry } from './model.js';
import { KEY, dutiesOf, monthsOf, nightOf, planOf, sourceOf } from './roster.js';
import { NEW, compare, fit, hire, pair, putAll } from './take.js';

const MONTH = '2027-01'; // 1월 1일은 금요일. 1월에 걸친 주는 12월 28일, 1월 4일, 11일, 18일, 25일에 시작한다
const WEEKS = ['2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25'];
const people = (...names) => names.map(name => ({ id: `p-${name}`, name }));
const shifts = [
  { id: 'open', name: '오픈', from: '09:00', to: '14:00' }, // 5시간
  { id: 'close', name: '마감', from: '18:00', to: '23:30', rest: 30 }, // 5시간, 밤 1시간 반
  { id: 'free', name: '대타' }, // 시간을 적지 않은 근무
];
// 근무표. weeks: { 이름: 주마다의 일곱 칸('open - - close - - -') 이나 한 줄이면 다섯 주에 똑같이 } }
function schedule(cells, more = {}) {
  const days = {};
  for (const [name, rows] of Object.entries(cells)) {
    WEEKS.forEach((week, i) => (Array.isArray(rows) ? rows[i] ?? '' : rows).split(' ').forEach((cell, k) => {
      if (cell && cell !== '-') {
        (days[moveDay(week, k)] ??= {})[`p-${name}`] = cell;
      }
    }));
  }
  return cleanPlan({ ...emptyPlan(), people: people(...Object.keys(cells)), shifts, days, ...more });
}
const hours = (...list) => list.map(x => x * 60);
const one = (name, terms = {}, more = {}) => newPerson({ id: name, name, terms: [{ ...newTerms(MONTH), hours: hours(0, 5, 0, 5, 0, 5, 0), ...terms }], ...more });
const book = (list = [], more = {}) => ({ ...empty(), people: list, ...more });
const look = (data, plan, options) => compare(data, sourceOf(plan), MONTH, options);
// 고른 대로 넣은 자료. 저장했다가 다시 읽은 것과 같은지도 본다
function bring(data, plan, options) {
  const next = structuredClone(data);
  putAll(next, look(next, plan, options), MONTH);
  expect(clean(JSON.parse(JSON.stringify(next)))).toEqual(next);
  return next;
}
const sums = (data, id) => reckon(data, data.people.find(x => x.id === id || x.name === id), MONTH).sums;
const workOf = (data, name) => sums(data, name).work;

describe('근무표 읽기', () => {
  it('저장된 것과 보관한 글을 모두 읽는다', () => {
    const plan = schedule({ 이하늘: 'open - - - - - -' });
    expect(planOf(JSON.stringify({ v: 1, data: plan, changes: 3 }))).toEqual(plan);
    expect(planOf(`\uFEFF고치지 말고 그대로 두세요.\n${JSON.stringify({ app: KEY, v: 1, saved: '2027-01-31', data: plan })}`)).toEqual(plan);
  });

  it('근무표가 아니면 읽지 않는다', () => {
    const other = JSON.stringify({ app: 'too-liz.payroll', v: 1, data: book([one('이하늘')]) });
    for (const text of ['', '안녕하세요', '{', '[]', 'null', '{"data":null}', JSON.stringify({ data: emptyPlan() }), other]) {
      expect(planOf(text)).toBe(null);
    }
  });

  it('근무를 적은 달만 준다. 휴무만 적은 달과 급여대장에 적을 수 없는 달은 뺀다', () => {
    const plan = schedule({ 이하늘: 'open - - - - - -' });
    expect(monthsOf(plan)).toEqual(['2026-12', '2027-01']);
    plan.days = { '2026-11-30': { 'p-이하늘': 'open' }, '2027-02-01': { 'p-이하늘': 'off' }, '2027-03-02': { 'p-이하늘': 'open' }, '2028-01-01': { 'p-이하늘': 'open' } };
    expect(monthsOf(plan)).toEqual(['2027-03']);
  });

  it('밤 10시부터 아침 6시까지에 걸친 시간. 쉬는 시간은 밤이 아닌 때에서 먼저 뺀다', () => {
    const list = [
      ['09:00', '18:00', 60, 0],
      ['18:00', '23:30', 30, 90],
      ['22:00', '06:00', 0, 480],
      ['22:00', '06:00', 60, 420], // 모두 밤이라 쉬는 시간도 밤이다
      ['20:00', '00:00', 0, 120],
      ['21:30', '00:00', 60, 90], // 밤이 아닌 30분을 쉬고, 나머지 30분은 밤에 쉰 것이다
      ['05:00', '10:00', 0, 60],
      ['00:00', '08:00', 60, 360],
      ['23:00', '22:30', 0, 450], // 밤 11시부터 다음 날 밤 10시 반까지면 아침까지 7시간, 밤에 30분
      ['03:00', '03:00', 0, 480], // 같은 시각이면 하루를 돈다
    ];
    for (const [from, to, rest, night] of list) {
      expect([from, to, nightOf({ from, to, rest })]).toEqual([from, to, night]);
    }
  });

  it('아무도 적지 않은 주는 비워 두고, 적은 주의 빈 날은 쉬는 날이다', () => {
    const plan = schedule({ 이하늘: ['', 'open - - - - - -', '', 'off - - - - - -', ''], 박구름: ['', '- open - - - - -'] });
    const { duties, blank } = dutiesOf(plan, MONTH);
    expect(blank).toEqual(['2026-12-28', '2027-01-11', '2027-01-25']);
    expect(duties.map(x => [x.name, x.count, x.sum])).toEqual([['이하늘', 1, 300], ['박구름', 1, 300]]);
    expect([...duties[0].days].map(([day, { minutes }]) => [day.slice(5), minutes]).filter(([, n]) => n)).toEqual([['01-04', 300]]);
    expect([duties[0].days.size, duties[0].days.has('2027-01-11'), duties[0].days.get('2027-01-18').minutes]).toEqual([14, false, 0]);
  });

  it('일요일에 시작하는 근무표는 그 주로 적었는지 본다', () => {
    const plan = schedule({ 이하늘: ['', '- - - - - - open'] }, { first: 0 }); // 1월 10일 일요일 하나. 일요일에 시작하면 10일부터 16일까지가 한 주다
    const { duties: [duty], blank } = dutiesOf(plan, MONTH);
    expect([...duty.days.keys()]).toEqual(['2027-01-10', '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16']);
    expect(blank).toEqual(['2026-12-27', '2027-01-03', '2027-01-17', '2027-01-24', '2027-01-31']);
  });

  it('다른 분들만 있다가 달 중간에 처음 나온 분은 그날을 안다', () => {
    const plan = schedule({ 이하늘: 'open - - - - - -', 박구름: ['', '', '- - open - open - -', '- - open - open - -', '- - open - open - -'] });
    expect(dutiesOf(plan, MONTH).duties.map(x => x.since)).toEqual(['', '2027-01-13']);
    expect(dutiesOf(plan, '2027-02').duties).toEqual([]);
    const alone = schedule({ 박구름: ['', '', '- - open - - - -'] }); // 근무표를 그 주부터 쓰기 시작한 것일 수 있다
    expect(dutiesOf(alone, MONTH).duties.map(x => x.since)).toEqual(['']);
  });

  it('앞에 쉰다고 적어 두었거나 늘 나오는 요일이 하루만 빠졌으면 처음 나온 분인지 고르게만 한다', () => {
    const known = one => dutiesOf(schedule({ 이하늘: 'open open open open open - -', 박구름: one }), MONTH).duties.map(x => [x.since, x.sure])[1];
    const later = Array(3).fill('open open open open open - -');
    expect(known(['', '- - - open open - -', ...later])).toEqual(['2027-01-07', true]);
    expect(known(['', '- - off open open - -', ...later])).toEqual(['2027-01-07', false]); // 6일에 쉰다고 적었다
    expect(known(['- - off - - - -', '- - - open open - -', ...later])).toEqual(['2027-01-07', false]);
    const short = schedule({ 이하늘: ['- - - - - open -', 'open open open open open - -'], 박구름: ['', '- open open open open - -', ...later] }); // 근무표를 2일부터 썼다
    expect(dutiesOf(short, MONTH).duties.map(x => [x.since, x.sure])).toEqual([['', false], ['2027-01-05', false]]);
  });

  it('근무표를 쓰기 시작하기 전의 앞달 날은 모르는 날이다', () => {
    const plan = schedule({ 이하늘: ['- - - - open - -', 'open open open open open - -'] });
    const { duties: [duty], gaps } = dutiesOf(plan, MONTH);
    expect([gaps.slice(0, 5), duty.days.has('2026-12-31'), duty.days.get('2027-01-01')]).toEqual([['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-11'], false, { minutes: 300, night: 0 }]);
    const written = schedule({ 이하늘: ['- - open - open - -', 'open open open open open - -'] }); // 30일부터 썼으면 31일의 빈칸은 쉬는 날이다
    expect(dutiesOf(written, MONTH).gaps.slice(0, 2)).toEqual(['2026-12-28', '2026-12-29']);
  });
});

describe('이름 짝짓기', () => {
  const plan = schedule({ 민수: 'open - - - - - -', 이하늘: 'open - - - - - -' });
  const { duties } = dutiesOf(plan, MONTH);
  const pairs = data => [...pair(data, sourceOf(plan), duties, MONTH).values()];

  it('이름이 같은 분, 성을 빼고 적은 분의 차례로 찾는다', () => {
    expect(pairs(book([one('이 하늘'), one('김민수')]))).toEqual(['김민수', '이 하늘']);
    expect(pairs(book([one('하늘'), one('민수')]))).toEqual(['민수', '하늘']);
    expect(pairs(book())).toEqual(['', '']);
  });

  it('두 분일 수 있으면 짝짓지 않는다', () => {
    expect(pairs(book([one('김민수'), one('박민수')]))).toEqual(['', '']);
    expect(pairs(book([one('김민수'), one('민수')]))).toEqual(['민수', '']); // 똑같은 이름이 먼저다
    expect(pairs(book([one('수')]))).toEqual(['', '']); // 한 글자로는 모른다
    const two = schedule({ 민수: 'open - - - - - -', 김민수: 'open - - - - - -' });
    const both = dutiesOf(two, MONTH).duties;
    expect([...pair(book([one('이민수')]), sourceOf(two), both, MONTH).values()]).toEqual(['이민수', '']); // 김민수는 따로 있다
    expect([...pair(book([one('민수')]), sourceOf(two), both, MONTH).values()]).toEqual(['민수', '']);
  });

  it('이달에 다니는 분이 먼저이고, 전에 짝지은 분은 이름이 달라도 그분이다', () => {
    const left = one('민수', {}, { id: 'old', last: '2026-12-20', terms: [{ ...newTerms('2026-12') }] });
    expect(pairs(book([left, one('민수', {}, { id: 'now' })]))).toEqual(['now', '']);
    expect(pairs(book([left]))).toEqual(['old', '']);
    expect(pairs(book([one('박구름', {}, { plan: 'p-민수' }), one('민수')]))).toEqual(['박구름', '']);
    expect(pairs(book([one('민수', {}, { plan: 'p-이하늘' })]))).toEqual(['', '민수']); // 다른 분과 짝지은 분은 이름이 같아도 뺀다
    expect(pairs(book([one('민수', {}, { plan: 'p-지운 분' })]))).toEqual(['민수', '']); // 근무표에서 지웠다가 새로 적은 이름
  });
});

describe('한 분의 달력 맞추기', () => {
  const at5 = '- open - open - open -'; // 화목토 5시간. 정한 것과 같다
  const duty = plan => dutiesOf(plan, MONTH).duties[0];

  it('정한 대로 나온 달이면 달력에 적을 것이 없다', () => {
    const person = one('이하늘');
    const got = fit(book([person]), person, MONTH, duty(schedule({ 이하늘: at5 })));
    expect(got).toMatchObject({ person: { marks: {} }, changed: 0, moved: false, kept: [], out: [], lacks: [], night: 0 });
  });

  it('더 나온 날, 쉰 날, 시간이 다른 날을 적는다', () => {
    const plan = schedule({ 이하늘: [at5, 'open - - open - open -', at5, '- open - 10:00-13:30/30 - open -', at5] });
    const data = bring(book([one('이하늘')]), plan);
    expect(data.people[0].marks).toEqual({
      '2027-01-04': { kind: 'work', minutes: 300, plan: true },
      '2027-01-05': { kind: 'off', plan: true },
      '2027-01-21': { kind: 'work', minutes: 180, plan: true },
    });
    expect(workOf(data, '이하늘')).toBe(total(plan, ...monthDays(MONTH))[0].minutes);
    expect(sums(data, '이하늘').rests).toEqual([180, 180, 180, 180, 180]); // 하루를 바꾸어 나온 주에도 주휴수당은 그대로다
  });

  it('근무표를 고치고 다시 가져오면 바뀐 날만 달라지고, 도로 맞으면 지운다', () => {
    const first = bring(book([one('이하늘')]), schedule({ 이하늘: [at5, 'open - - open - open -', at5, at5, at5] }));
    const next = look(first, schedule({ 이하늘: [at5, '- - open open - open -', at5, at5, at5] })).rows[0];
    expect([next.changed, next.differs, Object.keys(next.person.marks)]).toEqual([2, true, ['2027-01-05', '2027-01-06']]);
    const back = look(first, schedule({ 이하늘: at5 })).rows[0];
    expect([back.changed, back.person.marks, back.now.net]).toEqual([2, {}, reckon(book([one('이하늘')]), one('이하늘'), MONTH).net]);
    const again = look(first, schedule({ 이하늘: [at5, 'open - - open - open -', at5, at5, at5] })).rows[0];
    expect([again.changed, again.differs]).toEqual([0, false]);
  });

  it('손으로 고친 날은 그대로 두고 알린다. 근무표와 같으면 알리지 않는다', () => {
    const marks = {
      '2027-01-05': { kind: 'gone' }, // 결근
      '2027-01-07': { kind: 'work', minutes: 240 }, // 한 시간 일찍 갔다
      '2027-01-12': { kind: 'work', minutes: 300 }, // 근무표와 같다
      '2027-01-14': { kind: 'paid' },
      '2027-01-19': { kind: 'off' }, // 근무표에도 없다
      '2027-01-20': { kind: 'work', minutes: 120 }, // 근무표에 없는 날 나왔다
    };
    const person = one('이하늘', {}, { marks });
    const plan = schedule({ 이하늘: [at5, at5, '- open - - - open -', '- - - open - open -', at5] });
    const got = fit(book([person]), person, MONTH, duty(plan));
    expect(got.person.marks).toEqual(marks);
    expect(got.kept).toEqual(['05', '07', '14', '20'].map(d => ({ day: `2027-01-${d}`, mark: marks[`2027-01-${d}`] })));
    expect([got.changed, got.moved]).toEqual([0, false]);

    const over = fit(book([person]), person, MONTH, duty(plan), { over: true }); // 손으로 고친 날도 근무표대로
    expect(over.kept).toEqual([]);
    expect(over.person.marks).toEqual({ '2027-01-14': { kind: 'off', plan: true }, '2027-01-19': { kind: 'off' } });
    expect(over.changed).toBe(4); // 12일은 손으로 적은 것이 정한 시간과 같아서 달력에 보이는 것은 그대로다
  });

  it('옮긴 것을 손으로 지워 정한 대로 돌려놓은 날도 그대로 둔다', () => {
    const plan = schedule({ 이하늘: [at5, '- - - open - open -', at5, at5, at5] });
    const person = one('이하늘', {}, { own: { '2027-01-05': true, '2027-01-07': true } });
    const got = fit(book([person]), person, MONTH, duty(plan));
    expect([got.kept, got.person.marks, got.person.own]).toEqual([[{ day: '2027-01-05', mark: undefined }], {}, person.own]);
    const over = fit(book([person]), person, MONTH, duty(plan), { over: true });
    expect([over.person.marks, over.person.own]).toEqual([{ '2027-01-05': { kind: 'off', plan: true } }, {}]);
  });

  it('시간을 적지 않은 근무는 정한 날이면 정한 시간으로, 아니면 못 넣었다고 알린다', () => {
    const plan = schedule({ 이하늘: [at5, 'free free - open - open -', at5, at5, at5] });
    const person = one('이하늘');
    const got = fit(book([person]), person, MONTH, duty(plan));
    expect([got.usual, got.lacks, got.person.marks]).toEqual([['2027-01-05'], ['2027-01-04'], {}]);
    const typed = one('이하늘', {}, { marks: { '2027-01-04': { kind: 'work', minutes: 360 } } }); // 시간을 손으로 적어 두었다
    expect(fit(book([typed]), typed, MONTH, duty(plan))).toMatchObject({ lacks: [], kept: [], person: { marks: typed.marks } });
    expect(fit(book([typed]), typed, MONTH, duty(plan), { over: true })).toMatchObject({ lacks: [], kept: [], person: { marks: typed.marks } }); // 모르는 시간으로는 바꾸지 않는다
  });

  it('처음 나온 날 앞이나 마지막 날 뒤의 근무는 넣지 않고 알린다', () => {
    const person = one('이하늘', {}, { first: '2027-01-07', last: '2027-01-27' });
    const got = fit(book([person]), person, MONTH, duty(schedule({ 이하늘: at5 })));
    expect([got.out, got.person.marks]).toEqual([['2027-01-02', '2027-01-05', '2027-01-28', '2027-01-30'], {}]);
  });

  it('5명 이상인 가게의 빨간 날: 안 나왔으면 유급으로 두고, 나왔으면 일한 것으로 적는다', () => {
    const person = one('이하늘', { hours: hours(0, 0, 0, 0, 5, 0, 0) }); // 금요일마다. 1월 1일은 새해 첫날이다
    const five = book([person], { rules: [{ from: '2026-12', five: true, split: 6 }] });
    const rested = fit(five, person, MONTH, duty(schedule({ 이하늘: ['', '- - - - open - -', '- - - - open - -', '- - - - open - -', '- - - - open - -'], 박구름: 'open - - - - - -' })));
    expect(rested.person.marks).toEqual({});
    const worked = fit(five, person, MONTH, duty(schedule({ 이하늘: '- - - - open - -' })));
    expect(worked.person.marks).toEqual({ '2027-01-01': { kind: 'work', minutes: 300, plan: true } });
    const few = fit(book([person]), person, MONTH, duty(schedule({ 이하늘: ['', '- - - - open - -', '- - - - open - -', '- - - - open - -', '- - - - open - -'], 박구름: 'open - - - - - -' })));
    expect(few.person.marks).toEqual({ '2027-01-01': { kind: 'off', plan: true } }); // 5명 미만이면 유급이 아니다
  });

  it('앞달에 없던 분은 달을 걸친 첫 주의 앞달 날들도 넣어야 그 주의 주휴수당이 맞는다', () => {
    const plan = schedule({ 이하늘: ['open open open - open - -', '', '', '', ''] }); // 12월 28, 29, 30일과 1월 1일에 20시간
    const loose = one('이하늘', { hours: hours(0, 0, 0, 0, 0, 0, 0) });
    const data = bring(book([loose]), plan);
    expect(Object.keys(data.people[0].marks)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2027-01-01']);
    expect([workOf(data, '이하늘'), sums(data, '이하늘').rests]).toEqual([300, [240]]);
    const before = { ...loose, terms: [{ ...loose.terms[0], from: '2026-12' }] }; // 앞달에도 있던 분이면 앞달은 그대로 둔다
    expect(Object.keys(bring(book([before]), plan).people[0].marks)).toEqual(['2027-01-01']);
  });
});

describe('새로 적기', () => {
  const made = (rows, first = '') => {
    const plan = schedule({ 이하늘: rows, 박구름: 'open - - - - - -' });
    return hire(dutiesOf(plan, MONTH).duties[0], MONTH, first);
  };

  it('요일과 시간이 거의 같으면 약속으로 적고, 빨간 날에 쉰 것은 보지 않는다', () => {
    expect(made('- open - open - open -')).toMatchObject({ name: '이하늘', plan: 'p-이하늘', first: '', terms: [{ from: MONTH, way: 'hour', pay: 10700, hours: hours(0, 5, 0, 5, 0, 5, 0), cut: 'all' }] });
    expect(made(['open open open open - - -', ...Array(4).fill('open open open open open - -')]).terms[0].hours).toEqual(hours(5, 5, 5, 5, 5, 0, 0)); // 새해 첫날만 쉬었다
    expect(made(['- open - open - open -', '- open - open - open -', 'open - - open - open -', '- open - open - open -', '- open - open - open -']).terms[0].hours).toEqual(hours(0, 5, 0, 5, 0, 5, 0)); // 하루만 바꾸었다
  });

  it('들쭉날쭉하거나 조금만 적었으면 요일을 정하지 않는다', () => {
    const loose = [0, 0, 0, 0, 0, 0, 0];
    expect(made(['- open - open - - -', 'open - open - - - -', '- - open - open - -', 'open open - - - - -', '- - - open - open -']).terms[0].hours).toEqual(loose);
    expect(made(['', '', '', '', '- open - open - open -'], '2027-01-26').terms[0].hours).toEqual(loose); // 한 주로는 모른다
    expect(made('- free - free - free -').terms[0].hours).toEqual(loose); // 시간을 모른다
  });

  it('아무도 적지 않은 주에는 안 나온 것으로 적는다. 나왔다고 하면 같은 요일에 나온 것으로 센다', () => {
    const plan = schedule({ 이하늘: ['', '- open - open - open -', '', '- open - open - open -', '- open - open - open -'], 박구름: ['', '- - - - - open -', '', 'open - - - - - -', '- - open - - - -'] });
    const { rows, blank } = look(book(), plan);
    expect([blank, rows.map(x => x.gap)]).toEqual([['2026-12-28', '2027-01-11'], [true, false]]); // 박구름은 요일이 일정하지 않아서 어느 쪽이든 같다
    expect(rows[0].person.terms[0].hours).toEqual(hours(0, 5, 0, 5, 0, 5, 0));
    expect(Object.keys(rows[0].person.marks)).toEqual(['2027-01-02', '2027-01-12', '2027-01-14', '2027-01-16']); // 앞달의 모르는 날은 정한 대로 둔다
    expect([rows[0].now.sums.work, rows[0].duty.sum]).toEqual([2700, 2700]);
    expect([rows[0].early, rows[0].now.sums.rests]).toEqual([true, [180, 180, 180, 180]]); // 첫 주에 앞달에는 나왔고 2일만 쉬었다

    const usual = look(book(), plan, { usual: true }).rows;
    expect([usual[0].person.marks, usual[0].now.sums.work, usual[1].now.sums.work]).toEqual([{}, 2700 + 4 * 300, 900]);

    // 근무표를 마저 적고 다시 가져오면 그 주도 맞는다
    const full = schedule({ 이하늘: ['- - - - - open -', '- open - open - open -', '- open - - - open -', '- open - open - open -', '- open - open - open -'] });
    const data = bring(bring(book(), plan), full);
    expect(workOf(data, '이하늘')).toBe(total(full, ...monthDays(MONTH))[0].minutes);
  });

  it('근무표를 1월부터 썼으면 첫 주의 앞달 날은 정한 대로 나온 것으로 보고 주휴수당을 넣는다', () => {
    const week = 'open open open open open - -';
    const closed = schedule({ 이하늘: ['- - - - - - -', week, week, week, week], 박구름: ['- - - - open open -', week, week, week, week] }); // 새해 첫날에 이하늘은 쉬고 박구름은 나왔다
    const { rows, early } = look(book(), closed);
    expect(early).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31']);
    expect(rows.map(x => [x.first, x.early, x.now.late, x.now.sums.rests, x.now.sums.work])).toEqual([['', true, false, Array(5).fill(300), 6000], ['', true, false, Array(5).fill(300), 6600]]);
    const later = schedule({ 이하늘: ['', '- open - open - - -', '- open - open - - -', '- open - open - - -', '- open - open - - -'] }); // 4일부터 썼다. 화요일과 목요일에만 나오는 분에게는 빈 주를 묻지 않는다
    expect(look(book(), later).rows.map(x => [x.gap, x.early, x.now.sums.weeks[0].why, Object.keys(x.person.marks)])).toEqual([[false, true, 'short', []]]);
    const old = look(book([one('이하늘')]), later); // 적혀 있던 분에게는 알릴 것이 없다
    expect([old.rows[0].early, old.rows[0].gap]).toEqual([false, false]);
    expect(look(book(), later, { ways: { 'p-이하늘': 'month' }, pays: { 'p-이하늘': 900000 } }).rows[0]).toMatchObject({ early: false, now: { way: 'month', wage: 900000 } }); // 월급에는 주휴수당이 들어 있다
  });

  it('떼는 돈은 한 달 60시간이 되는지로 골라 둔다', () => {
    expect(made('open - - - - - -').terms[0].cut).toBe('job');
    expect(made(['- open - open - - -', 'open - open - - - -', '- - open - open - -', 'open open - - - - -', '- - - open - open -']).terms[0]).toMatchObject({ hours: hours(0, 0, 0, 0, 0, 0, 0), cut: 'job' });
    expect(made(['- open - open - open -', 'open - open - open - -', '- - open - open open -', 'open open - - open - -', '- open - open - open -']).terms[0]).toMatchObject({ hours: hours(0, 0, 0, 0, 0, 0, 0), cut: 'all' });
  });

  it('달 중간에 처음 나온 분은 그날을 적고, 그날부터의 요일만 본다', () => {
    const plan = schedule({ 이하늘: 'open - - - - - -', 박구름: ['', '', '- - open - open - -', '- - open - open - -', '- - open - open - -'] });
    const [, row] = look(book(), plan).rows;
    expect(row).toMatchObject({ first: '2027-01-13', fresh: true, out: [], person: { first: '2027-01-13', marks: {}, terms: [{ hours: hours(0, 0, 5, 0, 5, 0, 0) }] } });
    expect(row.now.sums.work).toBe(row.duty.sum);
    const [, not] = look(book(), plan, { firsts: { 'p-박구름': false } }).rows; // 전부터 다닌 분이라고 하면
    expect(not).toMatchObject({ first: '', person: { first: '', terms: [{ hours: hours(0, 0, 0, 0, 0, 0, 0) }] } });
    expect(not.now.sums.work).toBe(row.duty.sum);
  });
});

describe('나란히 보고 적기', () => {
  const three = schedule({ 이하늘: '- open - open - open -', 박구름: 'open - open - - - -', 최나무: ['close close - - - - -', '- close - close - - -'] });

  it('빈 급여대장이면 모두 새로 적고, 한 달 시간이 근무표와 같다', () => {
    const ids = {};
    const { rows, blank, idle } = look(book(), three, { ids, pays: { 'p-박구름': 12000 } });
    expect([rows.map(x => [x.to, x.fresh, x.differs]), blank, idle]).toEqual([Array(3).fill([NEW, true, true]), [], []]);
    expect(look(book(), three, { ids }).rows.map(x => x.person.id)).toEqual(rows.map(x => x.person.id)); // 다시 그려도 같은 분이다
    const data = bring(book(), three, { ids, pays: { 'p-박구름': 12000 } });
    expect(data.people.map(x => [x.name, x.terms[0].pay])).toEqual([['이하늘', 10700], ['박구름', 12000], ['최나무', 10700]]);
    for (const { person: { name }, minutes } of total(three, ...monthDays(MONTH))) {
      expect([name, workOf(data, name)]).toEqual([name, minutes]);
    }
    expect(look(data, three).rows.map(x => [x.differs, x.changed])).toEqual(Array(3).fill([false, 0]));
  });

  it('짝이 없는 분이 급여대장에 있으면 묻는다. 고른 짝과 가져오지 않기는 다음에 묻지 않는다', () => {
    const data = book([one('이하늘'), one('김철수'), one('정바다')]);
    expect(look(data, three).rows.map(x => x.to)).toEqual(['이하늘', undefined, undefined]);
    const next = bring(data, three, { picks: { 'p-박구름': '김철수', 'p-최나무': '' } });
    expect([next.people.map(x => [x.name, x.plan]), next.aside]).toEqual([[['이하늘', 'p-이하늘'], ['김철수', 'p-박구름'], ['정바다', '']], ['p-최나무']]);
    expect(look(next, three).rows.map(x => [x.to, x.differs])).toEqual([['이하늘', false], ['김철수', false], ['', undefined]]);
    const other = bring(next, three, { picks: { 'p-최나무': '정바다', 'p-박구름': '' } }); // 마음을 바꾸었다
    expect([other.people.map(x => x.plan), other.aside]).toEqual([['p-이하늘', '', 'p-최나무'], ['p-박구름']]);
  });

  it('두 분을 한 분에게 넣지 않는다', () => {
    const { rows } = look(book([one('이하늘')]), three, { picks: { 'p-박구름': '이하늘', 'p-이하늘': '이하늘' } });
    expect(rows.map(x => x.to)).toEqual(['이하늘', undefined, NEW]);
    expect(look(book([one('이하늘')]), three, { picks: { 'p-박구름': '없는 분' } }).rows[1].to).toBe(undefined);
  });

  it('적을 수 있는 분을 넘으면 뒤의 분들은 가져오지 않는 것으로 둔다. 직접 고르면 고른 대로다', () => {
    const { rows } = look(book(), three, { most: 2 });
    expect(rows.map(x => [x.to, x.full])).toEqual([[NEW, undefined], [NEW, undefined], ['', true]]);
    expect(look(book(), three, { most: 2, picks: { 'p-최나무': NEW } }).rows.map(x => x.to)).toEqual([NEW, '', NEW]);
    expect(bring(book(), three, { most: 2 }).aside).toEqual([]); // 넘쳐서 뺀 분은 다음에 다시 나온다
    const left = one('최나무', {}, { terms: [newTerms('2026-12')], last: '2026-12-31' }); // 이달에는 없는 분이 다시 나왔다
    expect(look(book([one('이하늘'), one('박구름'), left]), three, { most: 2 }).rows.map(x => [x.to, x.full])).toEqual([['이하늘', undefined], ['박구름', undefined], ['', true]]);
    expect(look(book([one('이하늘'), left]), three, { most: 9 }).rows[2]).toMatchObject({ to: '최나무', fresh: true, before: null, person: { last: '' } });
  });

  it('그달에 없던 분은 다닌 것으로 고친다', () => {
    const later = one('이하늘', {}, { terms: [{ ...newTerms('2027-02'), pay: 12000, hours: hours(0, 5, 0, 5, 0, 5, 0) }] });
    const data = bring(book([later]), schedule({ 이하늘: '- open - open - open -' }));
    expect([isIn(data.people[0], MONTH), data.people[0].terms.map(x => [x.from, x.pay])]).toEqual([true, [['2027-01', 12000], ['2027-02', 12000]]]);
  });

  it('금액을 직접 적는 분에게는 넣을 것이 없다. 짝만 적어 둔다', () => {
    const person = one('이하늘', { way: 'sum' }, { marks: { '2027-01-05': { kind: 'gone' } } });
    const [row] = look(book([person]), three).rows;
    expect(row).toMatchObject({ fixed: true, to: '이하늘' });
    expect(row.differs).toBe(undefined);
    expect(bring(book([person]), three).people[0]).toEqual({ ...person, plan: 'p-이하늘' });
  });

  it('근무표에 이름은 있는데 근무가 하나도 없는 분을 알린다', () => {
    const plan = schedule({ 이하늘: '- open - open - open -', 박구름: '' });
    const data = book([one('이하늘'), one('박구름'), one('정바다')]); // 정바다는 근무표에 이름이 없다
    expect(look(data, plan).idle.map(x => x.name)).toEqual(['박구름']);
    expect(look(data, schedule({ 이하늘: '', 박구름: '' })).idle).toEqual([]); // 이달 근무표를 아예 적지 않았다
  });

  it('5명 이상이면 밤에 일한 시간도 넣는다. 손으로 적은 것은 그대로 둔다', () => {
    const plan = schedule({ 최나무: '- close - close - - -' });
    const five = { rules: [{ from: '2026-12', five: true, split: 6 }] };
    const data = bring(book([], five), plan);
    const [{ id }] = data.people;
    expect(entryOf(data, id, MONTH)).toMatchObject({ night: 8 * 90, planned: 8 * 90 }); // 1월의 화요일과 목요일은 여덟 번이다
    expect(look(data, plan).rows[0].differs).toBe(false);

    const less = schedule({ 최나무: ['', '- close - close - - -', '- close - close - - -', '- close - close - - -', '- close - - - - -'], 이하늘: 'open - - - - - -' });
    expect(bring(data, less, { picks: { 'p-이하늘': '' } }).months[MONTH].who[id]).toEqual({ night: 7 * 90, planned: 7 * 90 }); // 근무표를 고치면 함께 바뀐다

    setEntry(data, id, MONTH, { night: 600 }); // 손으로 고쳤다
    expect(look(data, less, { picks: { 'p-이하늘': '' } }).rows[0]).toMatchObject({ night: 600, dark: 7 * 90 });
    expect(bring(data, less, { picks: { 'p-이하늘': '' } }).months[MONTH].who[id]).toMatchObject({ night: 600 });
    expect(bring(data, less, { picks: { 'p-이하늘': '' }, overs: { 'p-최나무': true } }).months[MONTH].who[id]).toMatchObject({ night: 7 * 90, planned: 7 * 90 });

    expect(entryOf(bring(book(), plan), '최나무', MONTH).night).toBe(0); // 5명 미만이면 밤에 일한 시간을 쓰지 않는다
    expect(bring(book(), plan).months).toEqual({});
  });

  it('보낸 명세서와 이체한 기록, 다른 달의 것은 그대로다', () => {
    const data = book([one('이하늘', {}, { marks: { '2027-02-02': { kind: 'gone' } } }), one('정바다')]);
    setEntry(data, '이하늘', MONTH, { sent: { at: '2027-01-31', won: 700000 }, more: [{ what: '떡값', won: 50000 }] });
    setEntry(data, '이하늘', '2027-02', { night: 60 });
    const next = bring(data, schedule({ 이하늘: 'open - open - open - -' }));
    expect(next.months).toEqual(data.months);
    expect(next.people[0].marks['2027-02-02']).toEqual({ kind: 'gone' });
    expect(next.people[1]).toEqual(data.people[1]);
  });
});

// 아무렇게나 지어낸 근무표를 넣어도, 급여대장의 한 달 시간은 늘 근무표에서 더한 시간과 같아야 한다
it('지어낸 근무표 300벌의 한 달 시간이 근무표의 합계와 같다', () => {
  let seed = 20261230;
  const dice = n => ((seed = (seed * 1103515245 + 12345) % 2147483648) >> 8) % n;
  const pickOne = list => list[dice(list.length)];
  for (let i = 0; i < 300; i++) {
    const names = ['이하늘', '박구름', '최나무', '정바다', '김보기'].slice(0, 1 + dice(5));
    const habit = Object.fromEntries(names.map(name => [name, Array.from({ length: 7 }, () => (dice(2) ? pickOne(['open', 'close', '22:00-06:00/60', '07:10-11:50']) : '-'))]));
    const rows = Object.fromEntries(names.map(name => [name, WEEKS.map(() => habit[name].map(cell => (dice(8) ? cell : pickOne(['-', 'off', 'open', '12:00-15:15']))).join(' '))]));
    rows[names[0]] = rows[names[0]].map(row => `open${row.slice(row.indexOf(' '))}`); // 비어 있는 주가 없게
    const plan = schedule(rows, { first: dice(2) });
    if (dutiesOf(plan, MONTH).blank.length) {
      continue;
    }
    const some = names.filter(() => dice(2)).map(name => one(name, { hours: Array.from({ length: 7 }, () => (dice(2) ? 60 * (3 + dice(6)) : 0)), way: pickOne(['hour', 'month']), packed: dice(2) === 0 }));
    const start = book(some, { rules: [{ from: '2026-12', five: dice(2) === 0, split: 6 }] });
    const picks = Object.fromEntries(names.filter(name => !some.some(x => x.name === name)).map(name => [`p-${name}`, NEW]));
    const data = bring(start, plan, { picks });
    for (const { person: { id }, minutes, count } of total(plan, ...monthDays(MONTH)).filter(x => x.count)) {
      const person = data.people.find(x => x.plan === id);
      const { work, days } = reckon(data, person, MONTH).sums;
      expect([i, person.name, work, days]).toEqual([i, person.name, minutes, count]);
      expect(entryOf(data, person.id, MONTH).night <= minutes).toBe(true);
    }
    expect(look(data, plan).rows.filter(x => x.differs)).toEqual([]); // 바로 다시 가져오면 바뀔 것이 없다
    expect(at(data.rules, MONTH)).toEqual(start.rules[0]);
    expect(Object.keys(data.people[0].marks).every(day => day <= lastDay(MONTH))).toBe(true);
  }
});
