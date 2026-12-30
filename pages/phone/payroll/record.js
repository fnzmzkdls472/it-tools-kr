// 출퇴근 기록에서 센 시간을 급여대장이 가져올 모양으로 바꾼다. 적는 쪽은 clock/hand.js 이고, 돌려주는 모양은 take.js 에 적혀 있다. 화면은 모른다
// 기록의 첫날부터 끝날까지는 기록에 있는 대로 나온 것으로 본다. 그 밖의 날은 나왔는지 알 수 없어서 가져오지 않는다
import { isDay, moveDay } from '../core/day.js';
import { HAND } from '../../clock/hand.js';
import { weekOf } from '../schedule/model.js';
import { FIRST, LAST, MAX, lastDay } from './model.js';
import { startOf } from './take.js';

const [DAY, LONG, GONE] = [1440, 800, 14]; // 하루의 분, 한꺼번에 받을 날 수, 이만큼(일) 기록이 끊긴 분은 그만둔 것일 수 있다
const WHY = { x: 'gone', y: 'paid', o: 'off' };
const add = list => list.reduce((a, b) => a + b, 0);
const between = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;

// 하루. '483', '483n90', '240h', '?', 'x', 'y', 'o' 이고 빈칸은 기록이 없는 날이다. 못 읽는 것은 시간을 모르는 날로 둔다
function dayOf(text) {
  const [, minutes, night = 0, half] = /^(\d{1,4})(?:n(\d{1,4}))?(h?)$/.exec(text) ?? [];
  const n = Number(minutes);
  return !text || n === 0
    ? { minutes: 0, night: 0 }
    : text in WHY
      ? { minutes: 0, night: 0, kind: WHY[text] }
      : n <= DAY ? { minutes: n, night: Math.min(n, Number(night)), ...(half && { half: true }) } : { minutes: Number.NaN, night: 0 };
}

// 넘겨받은 글이나 복사해서 붙여 넣은 글을 읽는다. 기록이 아니면 null
export function recordOf(text) {
  try {
    const { app, from, until, rest, people } = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    const long = between(from, until);
    if (app !== HAND || !isDay(from) || !isDay(until) || !(long >= 0 && long < LONG)) {
      return null;
    }
    const seen = new Set();
    const list = people.filter(([id, name, line]) => [id, name, line].every(x => typeof x === 'string') && id && !seen.has(id) && seen.add(id)).map(([id, name, line]) => ({
      id: id.slice(0, 40),
      name: name.slice(0, MAX.name),
      days: new Map(line.split(',').slice(0, long + 1).map((one, i) => [moveDay(from, i), dayOf(one)])),
    }));
    return list.length ? { from, until, rest: rest === true, people: list } : null;
  }
  catch {
    return null;
  }
}

const worked = ({ days }) => [...days].filter(([, { minutes }]) => minutes !== 0).map(([day]) => day);

// 나온 날이 있는 달들. 급여대장에 적을 수 있는 달만
export function monthsOf({ people }) {
  return [...new Set(people.flatMap(worked).map(day => day.slice(0, 7)))].filter(month => month >= FIRST && month <= LAST).sort();
}

// 그달에 나온 분들. 기록이 없는 날은 0분, 출근이나 퇴근이 비어 세지 못한 날은 NaN 이다. 달을 걸친 첫 주는 앞달의 날도 넣는다
// blank 는 그달에서 기록 밖의 날들 [처음, 끝]. since 와 sure: 다른 분들의 기록만 있다가 이달 중간에 처음 나온 분인지(startOf). last: 마지막으로 나온 날
export function dutiesOf({ from, until, people }, month) {
  const [first, last] = [`${month}-01`, lastDay(month)];
  const days = [];
  for (let day = weekOf(first, 1); day <= last; day = moveDay(day, 1)) {
    days.push(day);
  }
  const isIn = day => day >= from && day <= until;
  const busy = new Set(people.flatMap(worked));
  const duties = people.map((one) => {
    const list = new Map(days.filter(isIn).map(day => [day, one.days.get(day) ?? dayOf('')]));
    const came = [...list].filter(([day, x]) => day >= first && x.minutes !== 0);
    const all = worked(one);
    const [start, end] = [all[0], all[all.length - 1]];
    const before = [];
    for (let day = from; day < start; day = moveDay(day, 1)) {
      before.push(day);
    }
    return {
      id: one.id,
      name: one.name,
      days: list,
      count: came.length,
      sum: add(came.map(([, x]) => x.minutes || 0)),
      ...(start > first && start <= last ? startOf(start, list, before, before.filter(day => busy.has(day)).length, before.some(day => one.days.get(day)?.kind)) : { since: '', sure: false }),
      last: end,
      gone: Boolean(end) && end.startsWith(month) && between(end, until) >= GONE,
    };
  });
  const blank = [[first, from > last ? last : moveDay(from, -1)], [until < first ? first : moveDay(until, 1), last]].filter(([a, b]) => a <= b);
  return { duties: duties.filter(x => x.count), gaps: days.filter(day => !isIn(day)), blank };
}

export const sourceOf = record => ({ link: 'clock', people: record.people, months: monthsOf(record), of: month => dutiesOf(record, month), rest: record.rest });
