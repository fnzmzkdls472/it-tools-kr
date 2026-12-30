import { describe, expect, it } from 'vitest';
import { HAND, handOf, paperOf } from '../../clock/hand.js';
import { count, day, person as worker } from '../../clock/people.mjs';
import { moveDay } from '../core/day.js';
import { clean as cleanPlan, empty as emptyPlan } from '../schedule/model.js';
import { clean, empty, entryOf, lastDay, newPerson, newTerms, reckon, setEntry, since } from './model.js';
import { dutiesOf, monthsOf, recordOf, sourceOf } from './record.js';
import { sourceOf as planSource } from './roster.js';
import { NEW, compare, fit, hire, putAll } from './take.js';

const MONTH = '2027-01'; // 1월 1일은 금요일. 1월에 걸친 주는 12월 28일, 1월 4일, 11일, 18일, 25일에 시작한다
const [FROM, UNTIL] = ['2026-12-28', '2027-01-31'];
const FIVE = { rules: [{ from: '2026-12', five: true, split: 6 }] };
const hours = (...list) => list.map(x => x * 60);
function days(from, until) {
  const list = [];
  for (let one = from; one <= until; one = moveDay(one, 1)) {
    list.push(one);
  }
  return list;
}
const d = n => `2027-01-${String(n).padStart(2, '0')}`;
const nth = one => (new Date(`${one}T00:00:00Z`).getUTCDay() + 6) % 7;

// 기록. people: { 이름: { 날짜나 1월의 며칠: '300' } } 이거나, 이름: ['300 - 300 - 300 - -', { 고칠 날 }] 이면 요일마다 되풀이한다
function record(people, { from = FROM, until = UNTIL, rest = true } = {}) {
  const line = (given) => {
    const [week, change] = Array.isArray(given) ? given : ['- - - - - - -', given];
    const own = Object.fromEntries(Object.entries(change ?? {}).map(([key, x]) => [key.length < 3 ? d(key) : key, x]));
    return days(from, until).map(one => own[one] ?? week.split(' ')[nth(one)].replace('-', '')).join();
  };
  return recordOf(JSON.stringify({ app: HAND, v: 1, from, until, rest, people: Object.entries(people).map(([name, x]) => [`c:${name}`, name, line(x)]) }));
}
const one = (name, terms = {}, more = {}) => newPerson({ id: name, name, terms: [{ ...newTerms(MONTH), hours: hours(5, 0, 5, 0, 5, 0, 0), ...terms }], ...more });
const book = (list = [], more = {}) => ({ ...empty(), people: list, ...more });
const look = (data, made, options) => compare(data, sourceOf(made), MONTH, options);
// 고른 대로 넣은 자료. 저장했다가 다시 읽은 것과 같은지도 본다
function bring(data, made, options, month = MONTH) {
  const next = structuredClone(data);
  putAll(next, compare(next, sourceOf(made), month, options), month);
  expect(clean(JSON.parse(JSON.stringify(next)))).toEqual(next);
  return next;
}
const sums = (data, name, month = MONTH) => reckon(data, data.people.find(x => x.name === name), month).sums;
const MWF = '300 - 300 - 300 - -'; // 월수금 다섯 시간. 1월에 금 5번, 월 4번, 수 4번으로 13일

describe('센 시간을 넘길 글', () => {
  const RULE = { rest: 'stay' }; // 네 시간 반부터 30분, 아홉 시간부터 한 시간을 뺀다
  const lines = text => JSON.parse(text).people.map(([id, name, line]) => [id, name, line.split(',')]);

  it('날마다의 분과 밤에 일한 분, 쉬는 까닭만 적는다. 찍힌 시각과 사번은 적지 않는다', () => {
    const now = count([
      worker('이하늘', [
        day(d(4), '09:00-14:10'), // 310분에서 30분을 뺀다
        day(d(5), '18:00-23:50'), // 350분에서 30분을 빼고, 밤은 110분
        { ...day(d(6)), word: '연차', off: true },
        { ...day(d(7)), word: '무단결근', off: true },
        { ...day(d(8)), word: '휴무', off: true },
        { ...day(d(9)), word: '병가', off: true },
        day(d(11), '09:00-13:00', { word: '오후반차' }),
        { ...day(d(12), '09:00-13:00'), shifts: [{ in: 540, out: null }] }, // 퇴근이 없다
        day(d(13)),
      ], { id: '1234' }),
      worker('박구름', [day(d(5), '09:00-12:00')]),
    ], RULE);
    const { month, many, text } = handOf(now);
    expect([month, many, JSON.parse(text)]).toEqual([MONTH, 2, {
      app: 'too-liz.hours',
      v: 1,
      from: d(4),
      until: d(13),
      rest: true,
      people: [
        ['c:이하늘', '이하늘', '280,320n110,y,x,o,,,240h,?,'],
        ['c:박구름', '박구름', ',180,,,,,,,,'],
      ],
    }]);
    expect(text).not.toMatch(/1234|09:00|540|2026/);
  });

  it('돈을 주는지 알 수 없는 말은 비워 두어 급여대장에서 묻게 한다', () => {
    const words = { 결근: 'x', 무단: 'x', 연차휴가: 'y', 유급휴가: 'y', 월차: 'y', 정기휴무: 'o', 신정: 'o', 비번: 'o', 휴가: '', 무급휴가: '', 병가: '', 안나옴: '', 휴직: '', 퇴사: '', 예비군: '' };
    const now = count([worker('이하늘', [day(d(1), '09:00-12:00'), ...Object.keys(words).map((word, i) => ({ ...day(d(i + 2)), word, off: true }))])]);
    const [[, , line]] = lines(handOf(now).text);
    expect(line).toEqual(['180', ...Object.values(words)]);
  });

  it('한 번도 나오지 않은 분은 빼고, 세지 않기로 한 날은 비워 둔다', () => {
    const now = count([
      worker('이하늘', [day(d(4), '09:00-12:00'), day(d(5), '09:00-12:00')]),
      worker('박구름', [{ ...day(d(4)), word: '휴무', off: true }]),
    ], {}, { edits: { 이하늘: { [d(5)]: { skip: true } } } });
    expect(lines(handOf(now).text)).toEqual([['c:이하늘', '이하늘', ['180', '']]]);
    expect(JSON.parse(handOf(now).text).rest).toBe(false);
  });

  it('고른 달을 열고, 고른 달이 없으면 나온 날이 많은 달을 연다', () => {
    const long = count([worker('이하늘', [...days('2026-12-10', '2027-02-05')].map(x => day(x, '09:00-12:00')))]);
    expect(handOf(long).month).toBe('2027-01'); // 저절로 고른 달
    expect(handOf(count([worker('이하늘', days('2026-12-10', '2027-02-05').map(x => day(x, '09:00-12:00')))], {}, { pick: '2027-02' })).month).toBe('2027-02');
    const cross = count([worker('이하늘', days('2026-12-21', '2027-01-20').map(x => day(x, '09:00-12:00')))]); // 21일부터 20일까지 세는 곳
    expect([handOf(cross).month, JSON.parse(handOf(cross).text).from]).toEqual(['2027-01', '2026-12-21']);
  });

  it('급여대장에 적을 수 없는 달이나 너무 많은 사람은 넘기지 않는다', () => {
    const old = count([worker('이하늘', days('2026-11-02', '2026-11-20').map(x => day(x, '09:00-12:00')))]);
    expect(handOf(old)).toEqual({ why: 'old' });
    expect(handOf(count([worker('이하늘', [{ ...day(d(4)), word: '휴무', off: true }])]))).toEqual({ why: 'none' });
    const many = n => count(Array.from({ length: n }, (_, i) => worker(`직원${i}`, [day(d(4), '09:00-12:00')])));
    expect([handOf(many(20)).many, handOf(many(21))]).toEqual([20, { why: 'many' }]);
    const both = count([worker('이하늘', days('2026-11-02', '2026-12-20').map(x => day(x, '09:00-12:00')))]); // 앞의 것은 잘라 낸다. 첫 주를 세는 데 쓸 날만 남긴다
    expect([handOf(both).month, JSON.parse(handOf(both).text).from]).toEqual(['2026-12', '2026-11-25']);
  });

  it('이름이 같은 분은 번호를 다르게 붙인다', () => {
    const now = count([worker('김보기', [day(d(4), '09:00-12:00')], { key: 'a' }), worker('김보기', [day(d(4), '10:00-12:00')], { key: 'b' }), worker('김보기', [day(d(4), '11:00-12:00')], { key: 'c', dept: '주방' })]);
    expect(lines(handOf(now).text).map(([id, name]) => [id, name])).toEqual([['c:김보기', '김보기'], ['c:김보기#2', '김보기'], ['c:김보기 주방', '김보기 주방']]);
  });
});

describe('넘겨받은 글 읽기', () => {
  const text = JSON.stringify({ app: HAND, v: 1, from: d(4), until: d(8), rest: true, people: [['c:이하늘', '이하늘', '280,320n110,y,,?'], ['c:박구름', '박구름', '240h,x,o']] });

  it('적은 것을 그대로 읽는다. 앞뒤에 다른 글이 붙어 있어도 된다', () => {
    const made = recordOf(text);
    expect([made.from, made.until, made.rest, made.people.map(x => [x.id, x.name])]).toEqual([d(4), d(8), true, [['c:이하늘', '이하늘'], ['c:박구름', '박구름']]]);
    expect([...made.people[0].days]).toEqual([[d(4), { minutes: 280, night: 0 }], [d(5), { minutes: 320, night: 110 }], [d(6), { minutes: 0, night: 0, kind: 'paid' }], [d(7), { minutes: 0, night: 0 }], [d(8), { minutes: Number.NaN, night: 0 }]]);
    expect([...made.people[1].days.values()]).toEqual([{ minutes: 240, night: 0, half: true }, { minutes: 0, night: 0, kind: 'gone' }, { minutes: 0, night: 0, kind: 'off' }]);
    expect(recordOf(`${paperOf({ text })}\n나의 휴대폰에서 보냄`)).toEqual(made);
  });

  it('다른 글이나 망가진 글은 읽지 않는다', () => {
    const broken = change => JSON.stringify({ ...JSON.parse(text), ...change });
    for (const bad of ['', '안녕하세요', '{', '{}', 'null', broken({ app: 'too-liz.payroll' }), broken({ from: '2027-1-4' }), broken({ until: d(1) }), broken({ until: '2030-01-01' }), broken({ people: [] }), broken({ people: 'x' }), broken({ people: [[1, 2, 3]] }), text.slice(0, -9)]) {
      expect(recordOf(bad)).toBe(null);
    }
    const [{ days: read }] = recordOf(broken({ people: [['c:이하늘', '이하늘', '1441,2000,abc,-3,99999,300,300']] })).people; // 못 읽는 것은 0분이 아니라 모르는 날이다
    expect([...read.values()].map(x => x.minutes)).toEqual([Number.NaN, Number.NaN, Number.NaN, Number.NaN, Number.NaN]);
  });

  it('기록 밖의 날은 days 에 없고 따로 알린다', () => {
    const made = record({ 이하늘: { 11: '300', 20: '300' } }, { from: d(11), until: d(20) });
    const { duties: [duty], gaps, blank } = dutiesOf(made, MONTH);
    expect([duty.count, duty.sum, duty.days.size, duty.since]).toEqual([2, 600, 10, '']);
    expect([blank, gaps.length, gaps[0]]).toEqual([[[d(1), d(10)], [d(21), d(31)]], 25, '2026-12-28']);
    expect(dutiesOf(made, '2027-02')).toMatchObject({ duties: [], blank: [['2027-02-01', '2027-02-28']] });
    expect([monthsOf(made), dutiesOf(record({ 이하늘: MWF }), MONTH).blank]).toEqual([[MONTH], []]);
  });

  it('달 중간에 처음 나온 분과 기록이 끊긴 분을 안다', () => {
    const made = record({ 이하늘: [MWF], 박구름: { 13: '300', 15: '300', 18: '300', 27: '300' }, 최나무: { 4: '300', 15: '?' }, 정바다: { 4: '300', 18: '300' } });
    expect(dutiesOf(made, MONTH).duties.map(x => [x.name, x.since, x.sure, x.last, x.gone])).toEqual([['이하늘', '', false, d(29), false], ['박구름', d(13), true, d(27), false], ['최나무', d(4), false, d(15), true], ['정바다', d(4), false, d(18), false]]);
  });

  it('새해 첫날과 주말에 쉬고 4일부터 나온 분은 처음 나온 분으로 보지 않는다', () => {
    const daily = '480 480 480 480 480 - -';
    const firsts = (people, options) => dutiesOf(record(people, options), MONTH).duties.map(x => x.since && [x.since, x.sure]);
    const whole = { from: d(1) };
    expect(firsts({ 이하늘: [daily, { 1: '' }], 박구름: [daily], 최나무: ['480 480 480 480 480 480 -'] }, whole)).toEqual(['', '', '']);
    expect(firsts({ 이하늘: [daily, { 1: '', 4: '' }], 박구름: [daily] }, whole)).toEqual([[d(5), false], '']); // 하루만 빠졌으면 모른다
    expect(firsts({ 이하늘: [daily, { 1: '', 4: '', 5: '', 6: '' }], 박구름: [daily] }, whole)).toEqual([[d(7), true], '']);
    expect(firsts({ 이하늘: [daily, { 1: '', 4: '', 5: '', 6: 'y' }], 박구름: [daily] }, whole)).toEqual([[d(7), false], '']); // 6일에 연차라고 적혀 있으니 다니던 분이다
    expect(firsts({ 이하늘: [daily, { 1: '', 4: '', 5: '', 6: '' }] }, whole)).toEqual(['']); // 다른 분도 나오지 않았으면 가게가 쉰 것이다
    expect(firsts({ 이하늘: ['- - - - - 480 480', { 2: '', 3: '', 9: '', 10: '' }], 박구름: [daily] }, whole)).toEqual([[d(16), true], '']); // 주말에만 나오는 분
  });
});

describe('한 분의 달력 맞추기', () => {
  const duty = made => dutiesOf(made, MONTH).duties[0];
  const take = (person, made, options, data = book([person])) => fit(data, person, MONTH, duty(made), { link: 'clock', ...options });
  const mark = (minutes, more) => ({ kind: 'work', minutes, clock: true, ...more });

  it('정한 대로 나온 날도 모두 적는다. 나중에 정한 요일을 바꾸어도 나온 날과 시간은 그대로다', () => {
    const made = record({ 이하늘: [MWF] });
    const data = bring(book([one('이하늘')]), made);
    const [{ marks }] = data.people;
    expect([Object.keys(marks).length, marks[d(4)], marks[d(5)]]).toEqual([35, mark(300), { kind: 'off', clock: true }]); // 앞달에 없던 분이라 첫 주의 앞달 나흘도 적는다
    expect(look(book([one('이하늘')]), made).rows[0]).toMatchObject({ changed: 0, differs: true, empty: [], close: [] }); // 달력에 보이는 것은 바뀌지 않는다
    expect([sums(data, '이하늘').work, sums(data, '이하늘').rests]).toEqual([13 * 300, [180, 180, 180, 180, 180]]);
    data.people[0].terms = since(data.people[0].terms, MONTH, { hours: hours(5, 5, 5, 5, 5, 0, 0) }, true);
    expect([sums(data, '이하늘').work, sums(data, '이하늘').days]).toEqual([13 * 300, 13]);
  });

  it('찍힌 시간 그대로 적고, 다시 가져오면 바뀐 날만 달라진다', () => {
    const first = record({ 이하늘: [MWF, { 4: '312', 6: '', 7: '305' }] });
    const data = bring(book([one('이하늘')]), first);
    expect([4, 5, 6, 7].map(n => data.people[0].marks[d(n)])).toEqual([mark(312), { kind: 'off', clock: true }, { kind: 'off', clock: true }, mark(305)]);
    expect(look(data, first).rows[0]).toMatchObject({ changed: 0, differs: false });
    const next = look(data, record({ 이하늘: [MWF, { 4: '290', 6: '', 7: '305', 8: '180' }] })).rows[0];
    expect([next.changed, next.differs, next.person.marks[d(4)], next.person.marks[d(8)]]).toEqual([2, true, mark(290), mark(180)]);
  });

  it('나오기로 했는데 기록이 없는 날을 알리고, 고른 대로 적는다. 고른 것은 다시 가져와도 이어진다', () => {
    const made = record({ 이하늘: [MWF, { 4: '', 13: '' }] });
    const kinds = { off: { kind: 'off', clock: true }, gone: { kind: 'gone', clock: true }, paid: { kind: 'paid', clock: true }, work: mark(300) };
    expect(take(one('이하늘'), made)).toMatchObject({ empty: [d(4), d(13)], why: 'off', changed: 2 });
    for (const [why, wanted] of Object.entries(kinds)) {
      const data = bring(book([one('이하늘')]), made, { whys: { 'c:이하늘': why } });
      expect([why, data.people[0].marks[d(4)], data.people[0].marks[d(13)]]).toEqual([why, wanted, wanted]);
      expect(look(data, made).rows[0]).toMatchObject({ why, differs: false });
      const changed = look(data, made, { whys: { 'c:이하늘': 'off' } }).rows[0];
      expect([why, changed.why, changed.differs]).toEqual([why, 'off', why !== 'off']);
    }
    const rests = why => sums(bring(book([one('이하늘')]), made, { whys: { 'c:이하늘': why } }), '이하늘').rests.length;
    expect([rests('off'), rests('gone')]).toEqual([5, 3]); // 결근한 주에는 주휴수당이 붙지 않는다
  });

  it('기록에 까닭이 적혀 있으면 묻지 않고 그대로 적는다', () => {
    const got = take(one('이하늘'), record({ 이하늘: [MWF, { 4: 'x', 5: 'x', 6: 'y', 8: 'o', 11: '240h' }] }), { why: 'work' });
    expect([4, 5, 6, 8, 11].map(n => got.person.marks[d(n)])).toEqual([{ kind: 'gone', clock: true }, { kind: 'off', clock: true }, { kind: 'paid', clock: true }, { kind: 'off', clock: true }, mark(240)]);
    expect([got.empty, got.half]).toEqual([[], [d(11)]]); // 나오기로 하지 않은 화요일의 결근은 결근이 아니다
  });

  it('5명 이상이면 빨간 날에 안 나와도 돈을 주는 날로 두고, 나왔으면 일한 것으로 적는다', () => {
    const rested = take(one('이하늘'), record({ 이하늘: [MWF, { 1: '' }] }), {}, book([], FIVE));
    expect([rested.person.marks[d(1)], rested.empty]).toEqual([undefined, []]);
    const worked = take(one('이하늘'), record({ 이하늘: [MWF] }), {}, book([], FIVE));
    expect(worked.person.marks[d(1)]).toEqual(mark(300));
    expect(take(one('이하늘'), record({ 이하늘: [MWF, { 1: '' }] })).empty).toEqual([d(1)]); // 5명 미만이면 새해 첫날도 정한 날이다
  });

  it('세지 못한 날은 나오기로 한 날이면 정한 시간으로 적고, 아니면 못 넣었다고 알린다', () => {
    const got = take(one('이하늘'), record({ 이하늘: [MWF, { 4: '?', 5: '?' }] }));
    expect([got.usual, got.lacks, got.person.marks[d(4)], got.person.marks[d(5)]]).toEqual([[d(4)], [d(5)], mark(300), undefined]);
  });

  it('정한 시간과 10분 안쪽으로 다른 날은 고르면 정한 대로 적는다. 고른 것은 다시 가져와도 이어진다', () => {
    const made = record({ 이하늘: [MWF, { 4: '308', 6: '291', 8: '310n10', 11: '311', 12: '309' }] });
    const got = take(one('이하늘'), made);
    expect([got.close, got.even, got.person.marks[d(4)]]).toEqual([[{ day: d(4), more: 8 }, { day: d(6), more: -9 }, { day: d(8), more: 10 }], false, mark(308)]);
    const data = bring(book([one('이하늘')]), made, { even: true });
    expect([4, 6, 8, 11, 12].map(n => data.people[0].marks[d(n)])).toEqual([mark(300), mark(300), mark(300, { night: 10 }), mark(311), mark(309)]);
    expect(look(data, made).rows[0]).toMatchObject({ even: true, differs: false });
    expect(look(data, made, { even: false }).rows[0]).toMatchObject({ even: false, changed: 3 });
  });

  it('손으로 고친 날은 그대로 두고 알린다. 기록과 같으면 알리지 않는다', () => {
    const marks = {
      [d(4)]: { kind: 'gone' }, // 기록에는 나왔다
      [d(6)]: { kind: 'work', minutes: 240 },
      [d(8)]: { kind: 'work', minutes: 300 }, // 기록과 같다
      [d(11)]: { kind: 'work', minutes: 270 }, // 안 찍힌 시각을 알고 적었다
      [d(13)]: { kind: 'paid' }, // 기록에 없는 까닭을 적었다
      [d(15)]: { kind: 'off' }, // 기록에는 결근이라고 적혀 있다
    };
    const person = one('이하늘', {}, { marks, own: { [d(18)]: true, [d(20)]: true } });
    const made = record({ 이하늘: [MWF, { 11: '?', 13: '', 15: 'x', 18: '', 22: '' }] });
    const got = take(person, made);
    expect(got.kept.map(x => x.day)).toEqual([4, 6, 15, 18].map(d));
    expect([got.empty, Object.keys(marks).map(x => got.person.marks[x])]).toEqual([[d(22)], Object.values(marks)]);
    expect([got.person.marks[d(18)], got.person.marks[d(20)], got.person.own]).toEqual([undefined, undefined, person.own]);
    const over = take(person, made, { over: true });
    expect([4, 6, 8, 11, 13, 15, 18, 20].map(n => over.person.marks[d(n)])).toEqual([mark(300), mark(300), mark(300), { kind: 'work', minutes: 270 }, { kind: 'off', clock: true }, { kind: 'gone', clock: true }, { kind: 'off', clock: true }, mark(300)]);
    expect([over.kept, over.person.own]).toEqual([[], {}]);
  });

  it('다니지 않은 때의 기록은 넣지 않고 알린다', () => {
    const got = take(one('이하늘', {}, { first: d(6), last: d(27) }), record({ 이하늘: [MWF] }));
    expect([got.out, got.person.marks[d(4)], got.person.marks[d(5)], got.person.marks[d(29)]]).toEqual([[1, 4, 29].map(d), undefined, undefined, undefined]);
  });

  it('요일을 정하지 않은 분은 나온 날만 세고 물을 것이 없다', () => {
    const loose = one('이하늘', { hours: hours(0, 0, 0, 0, 0, 0, 0) });
    const data = bring(book([loose]), record({ 이하늘: { '4': '300', '5': '420', '6': '240', '20': '?', '2026-12-29': '480', '2026-12-31': '480' } }));
    expect(look(book([loose]), record({ 이하늘: { 4: '300' } })).rows[0].empty).toEqual([]);
    expect([sums(data, '이하늘').work, sums(data, '이하늘').rests]).toEqual([960, [192, 192]]); // 첫 주는 앞달에 16시간, 다음 주는 16시간이다
  });
});

describe('새로 적기', () => {
  const made = (week, change, options) => hire(dutiesOf(record({ 이하늘: [week, change] }, options), MONTH).duties[0], MONTH, '', 'clock');

  it('날마다 몇 분씩 달라도 요일과 시간을 짐작한다', () => {
    const wobble = Object.fromEntries([4, 6, 8, 11, 13, 15, 18, 20, 22, 25, 27, 29].map((n, i) => [n, String(300 + [3, 8, 12, -4, 6, 0, 9, 15, 2, 7, -8, 5][i])]));
    expect(made(MWF, wobble)).toMatchObject({ name: '이하늘', plan: '', clock: 'c:이하늘', terms: [{ from: MONTH, pay: 10700, hours: hours(5, 0, 5, 0, 5, 0, 0), cut: 'all' }] });
    expect(made('493 497 485 501 490 - -').terms[0].hours).toEqual(hours(8, 8, 8, 8, 8, 0, 0));
    expect(made('503 497 507 499 501 - -').terms[0].hours).toEqual(hours(8, 8, 8, 8, 8, 0, 0)); // 요일마다 조금씩 달라도 같은 시간으로 본다
    expect(made('300 - 300 - 300 480 -').terms[0].hours).toEqual(hours(5, 0, 5, 0, 5, 8, 0));
    expect(made('- - - - - 268 -').terms[0].hours).toEqual(hours(0, 0, 0, 0, 0, 4.5, 0));
    expect(made(MWF, { 6: '', 13: '305', 14: '300' }).terms[0].hours).toEqual(hours(5, 0, 5, 0, 5, 0, 0)); // 하루 쉬고 하루 더 나왔다
    expect(made(MWF, { 4: '?', 6: '?' }).terms[0].hours).toEqual(hours(5, 0, 5, 0, 5, 0, 0)); // 안 찍은 날도 나온 날이다
  });

  it('들쭉날쭉하거나 기록이 짧으면 요일을 정하지 않는다', () => {
    const loose = hours(0, 0, 0, 0, 0, 0, 0);
    expect(made('- - - - - - -', { 4: '300', 7: '240', 12: '300', 16: '480', 20: '300', 24: '240', 28: '300' }).terms[0].hours).toEqual(loose);
    expect(made(MWF, {}, { from: d(18), until: d(29) }).terms[0].hours).toEqual(loose);
    expect(made('300 420 240 540 360 - -', { 5: '200', 7: '300', 12: '600', 14: '420', 19: '300', 21: '240' }).terms[0].hours).toEqual(loose);
  });

  it('빈 급여대장이면 모두 새로 적고, 한 달 시간이 기록과 같다', () => {
    const both = record({ 이하늘: [MWF, { 6: '330', 8: '' }], 박구름: { 13: '300', 16: '431', 23: '250n20' } }); // 박구름은 거의 토요일에 나왔고, 그 앞의 토요일 둘이 비었다
    const { rows, idle } = look(book(), both);
    expect([rows.map(x => [x.to, x.fresh, x.first, x.empty]), idle]).toEqual([[[NEW, true, '', [d(8)]], [NEW, true, d(13), []]], []]);
    const data = bring(book(), both);
    expect(data.people.map(x => [x.name, x.clock, x.first, sums(data, x.name).work])).toEqual([['이하늘', 'c:이하늘', '', 12 * 300 + 30], ['박구름', 'c:박구름', d(13), 981]]);
  });

  it('첫 주의 앞달 날이 기록에 없으면 정한 대로 나온 것으로 보고 주휴수당을 넣는다', () => {
    const daily = '480 480 480 480 480 - -';
    const rest = (made, name = '이하늘') => sums(bring(book(), made), name).rests.map(x => x / 60);
    expect(rest(record({ 이하늘: [daily, { 1: '' }] }, { from: d(1) }))).toEqual([8, 8, 8, 8, 8]);
    expect(rest(record({ 이하늘: [daily] }, { from: d(4), until: d(29) }))).toEqual([8, 8, 8, 8, 8]);
    expect(rest(record({ 이하늘: ['480 480 480 480 - - -'] }, { from: d(4) }))).toEqual([6.4, 6.4, 6.4, 6.4, 6.4]);
    expect(rest(record({ 이하늘: [daily, { '2026-12-28': 'x' }] }))).toEqual([8, 8, 8, 8]); // 기록에 있으면 기록대로다
    const { rows, early } = look(book(), record({ 이하늘: [daily], 박구름: ['- - - - - 300 300'], 최나무: { 4: '300', 7: '420', 13: '240', 20: '300', 26: '360' } }, { from: d(1) }));
    expect(early).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31']);
    expect(rows.map(x => x.early)).toEqual([true, false, true]); // 주말에만 나오는 분은 앞달의 월~목이 상관없고, 요일을 정하지 않은 분은 달력에서 적어야 한다
    expect(look(book([one('이하늘')]), record({ 이하늘: [MWF] }, { from: d(1) })).rows[0].early).toBe(false);
  });

  it('기록 밖의 날은 안 나온 것으로 적고, 고르면 같은 요일에 나온 것으로 둔다', () => {
    const half = record({ 이하늘: [MWF] }, { until: d(17) });
    const [row] = look(book(), half).rows;
    expect([row.gap, row.empty, row.now.sums.work, row.person.marks[d(18)]]).toEqual([true, [], 7 * 300, { kind: 'off', clock: true }]);
    const [usual] = look(book(), half, { usual: true }).rows;
    expect([usual.now.sums.work, usual.person.marks[d(18)]]).toEqual([13 * 300, undefined]);
    const old = look(book([one('이하늘')]), half).rows[0]; // 적혀 있던 분은 정한 대로 둔다
    expect([old.gap, old.now.sums.work, old.person.marks[d(18)]]).toEqual([false, 13 * 300, undefined]);
  });
});

describe('나란히 보고 적기', () => {
  const five = book([one('이하늘'), one('박구름')], FIVE);

  it('밤에 일한 시간은 5명 미만이어도 적어 두고, 5명 이상일 때만 급여에 든다', () => {
    const made = record({ 이하늘: [MWF, { 4: '300n60', 6: '300n90' }] });
    const data = bring(book([one('이하늘')]), made);
    expect([data.months[MONTH].who.이하늘, reckon(data, data.people[0], MONTH).night]).toEqual([{ night: 150, planned: 150 }, 0]);
    data.rules = FIVE.rules;
    expect(reckon(data, data.people[0], MONTH).night).toBe(150);
    setEntry(data, '이하늘', MONTH, { night: 200 }); // 손으로 고쳤다
    expect(look(data, made).rows[0]).toMatchObject({ night: 200, dark: 150 });
    expect(entryOf(bring(data, made, { overs: { 'c:이하늘': true } }), '이하늘', MONTH)).toMatchObject({ night: 150, planned: 150 });
  });

  it('보름씩 나누어 가져와도 앞의 것이 남는다', () => {
    const whole = [MWF, { 6: '300n40', 20: '300n70', 22: '280' }];
    const first = bring(five, record({ 이하늘: whole, 박구름: whole }, { until: d(15) }));
    expect(entryOf(first, '이하늘', MONTH).night).toBe(40);
    const second = bring(first, record({ 이하늘: whole, 박구름: whole }, { from: d(16) }));
    const once = bring(five, record({ 이하늘: whole, 박구름: whole }));
    expect([second.people, second.months]).toEqual([once.people, once.months]);
    expect(entryOf(second, '이하늘', MONTH).night).toBe(110);
  });

  it('근무표에서 옮긴 것은 기록으로 바꾸고, 기록에서 옮긴 것은 근무표로 바꾸지 않는다', () => {
    const plan = cleanPlan({ ...emptyPlan(), people: [{ id: 'p1', name: '이하늘' }], shifts: [{ id: 'a', name: '오픈', from: '18:00', to: '23:30', rest: 30 }], days: Object.fromEntries([...days(d(4), d(31)).filter(x => [0, 1, 4].includes(nth(x)))].map(x => [x, { p1: 'a' }])) });
    const start = book([one('이하늘')], FIVE);
    const planned = structuredClone(start);
    putAll(planned, compare(planned, planSource(plan), MONTH), MONTH);
    expect([planned.people[0].plan, planned.people[0].marks[d(5)], planned.people[0].marks[d(6)]]).toEqual(['p1', { kind: 'work', minutes: 300, plan: true }, { kind: 'off', plan: true }]);

    const made = record({ 이하늘: [MWF, { 6: '310n30' }] }, { until: d(17) });
    const data = bring(planned, made);
    expect([data.people[0].plan, data.people[0].clock]).toEqual(['p1', 'c:이하늘']);
    expect([5, 6, 19, 20].map(n => data.people[0].marks[d(n)])).toEqual([{ kind: 'off', clock: true }, mark(310, 30), { kind: 'work', minutes: 300, plan: true }, { kind: 'off', plan: true }]);

    const again = compare(data, planSource(plan), MONTH).rows[0];
    expect([again.changed, again.stamped.length, again.person.marks]).toEqual([0, 14, data.people[0].marks]); // 근무표를 적은 4일부터
    expect(again.night).toBe(30 + 6 * 90); // 기록에 있는 날의 밤과, 근무표만 있는 날의 밤을 더한다
    const over = compare(data, planSource(plan), MONTH, { overs: { p1: true } }).rows[0];
    expect([over.stamped, over.person.marks[d(5)], over.person.marks[d(6)]]).toEqual([[], { kind: 'work', minutes: 300, plan: true }, { kind: 'off', plan: true }]);

    function mark(minutes, night) {
      return { kind: 'work', minutes, clock: true, night };
    }
  });

  it('기록에 없는 분을 알린다. 누구인지 고르지 않은 분이 있으면 아직 알리지 않는다', () => {
    const data = book([one('이하늘'), one('박구름'), one('정바다', { hours: hours(0, 0, 0, 0, 0, 0, 0) }), one('김철수')]);
    const made = record({ 이하늘: [MWF], 구름이: [MWF] });
    expect([look(data, made).rows.map(x => x.to), look(data, made).idle]).toEqual([['이하늘', undefined], []]);
    const picked = look(data, made, { picks: { 'c:구름이': '박구름' } });
    expect(picked.idle.map(x => x.name)).toEqual(['김철수']); // 요일을 정하지 않은 정바다는 급여가 나오지 않으니 묻지 않는다
    const next = bring(data, made, { picks: { 'c:구름이': '박구름' } });
    expect(look(next, made).rows.map(x => [x.to, x.differs])).toEqual([['이하늘', false], ['박구름', false]]);
    expect(bring(data, made, { picks: { 'c:구름이': '' } }).aside).toEqual(['c:구름이']);
  });

  it('다른 달의 것과 보낸 명세서는 그대로다', () => {
    const data = book([one('이하늘', { from: '2026-12' }, { marks: { '2026-12-30': { kind: 'gone' }, '2027-02-01': { kind: 'gone' } } })]);
    setEntry(data, '이하늘', MONTH, { sent: { at: '2027-01-31', won: 1 }, more: [{ what: '떡값', won: 5 }] });
    const next = bring(data, record({ 이하늘: [MWF, { '2027-02-01': '300' }] }, { until: '2027-02-05' }));
    expect([next.months, next.people[0].marks['2026-12-30'], next.people[0].marks['2026-12-29'], next.people[0].marks['2027-02-01']]).toEqual([data.months, { kind: 'gone' }, undefined, { kind: 'gone' }]);
  });
});

// 아무렇게나 지어낸 기록을 넣어도 급여대장의 한 달 시간과 날 수는 기록과 같고, 나중에 정한 요일을 바꾸어도 그대로여야 한다
it('지어낸 기록 300벌의 한 달 시간이 기록의 합계와 같다', () => {
  let seed = 20270101;
  const dice = n => ((seed = (seed * 1103515245 + 12345) % 2147483648) >> 8) % n;
  const pickOne = list => list[dice(list.length)];
  for (let i = 0; i < 300; i++) {
    const names = ['이하늘', '박구름', '최나무', '정바다', '김보기'].slice(0, 1 + dice(5));
    const from = pickOne([FROM, '2026-12-21', '2027-01-01', '2026-11-25']);
    const people = names.map((name) => {
      const habit = Array.from({ length: 7 }, () => (dice(2) ? pickOne([240, 300, 480]) : 0));
      const list = days(from, UNTIL).map((x) => {
        const usual = habit[nth(x)];
        const minutes = dice(9) ? usual && usual + dice(30) - 12 : pickOne([0, 200, 555]);
        return minutes ? day(x, `09:00-${String(9 + Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`) : dice(5) ? day(x) : { ...day(x), word: pickOne(['휴무', '결근', '연차', '휴가']), off: true };
      });
      return worker(name, [...list, ...(list.some(x => x.shifts.length && x.date >= d(1)) ? [] : [day(d(20), '09:00-12:00')])].filter((x, k, all) => all.findIndex(y => y.date === x.date && (y.shifts.length || !all.some(z => z.date === x.date && z.shifts.length))) === k));
    });
    const now = count(people, {}, { pick: MONTH });
    const made = recordOf(paperOf(handOf(now)));
    const some = names.filter(() => dice(2)).map(name => one(name, { hours: Array.from({ length: 7 }, () => (dice(2) ? 60 * (3 + dice(6)) : 0)), way: pickOne(['hour', 'month']), packed: dice(2) === 0 }));
    const start = book(some, { rules: [{ from: '2026-12', five: dice(2) === 0, split: 6 }] });
    const picks = Object.fromEntries(names.filter(name => !some.some(x => x.name === name)).map(name => [`c:${name}`, NEW]));
    const data = bring(start, made, { picks });
    for (const { name, sum } of now.people) {
      const person = data.people.find(x => x.name === name);
      const { work, days: many } = reckon(data, person, MONTH).sums;
      expect([i, name, work, many]).toEqual([i, name, sum.worked, now.people.find(x => x.name === name).shown.filter(x => x.worked).length]);
      const other = { ...person, terms: since(person.terms, MONTH, { hours: Array.from({ length: 7 }, () => (dice(2) ? 60 * (2 + dice(7)) : 0)) }, true) };
      expect(reckon(data, other, MONTH).sums).toMatchObject({ work, days: many });
    }
    expect(look(data, made).rows.filter(x => x.differs)).toEqual([]); // 바로 다시 가져오면 바뀔 것이 없다
    expect(data.people.every(x => Object.keys(x.marks).every(one => one <= lastDay(MONTH)))).toBe(true);
  }
});
