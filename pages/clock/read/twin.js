// 두 표에 같은 기록이 들었는지 견준다
export const DAY = 1440;
// 사람과 날을 수 하나로 적는다. 6만 줄이면 글로 잇는 것도 느리다
const [WIDE, PAST] = [1e6, 2e5];
export const keyOf = (who, n) => who.person.order * WIDE + n + PAST;
export const orderOf = key => Math.floor(key / WIDE);
export const numberIn = key => key % WIDE - PAST;
export const countPeople = one => new Set([...one.days.keys()].map(orderOf)).size;
// 쪽지에 든 시각을 하나씩
export function timesOf({ sides, spans, bare }, take) {
  sides.forEach(x => take(x.at.t, x.group));
  spans.forEach(({ a, b, group }) => {
    a && take(a.t, group);
    b && take(b.t, group);
  });
  bare.forEach(x => take(x.t, ''));
}
// 찍힌 때마다 분 하나. 밤새 일한 날은 표마다 다른 날에 적혀 있어 날이 아니라 때로 견준다. 자정을 넘긴 것은 적힌 날의 것(기기의 보고서)일 수도 있어 둘 다 본다
function pointsIn(x) {
  if (!x.who?.person || !x.day || x.day.n === null) {
    return [];
  }
  const start = keyOf(x.who, x.day.n) * DAY;
  const list = [];
  let last = 0;
  x.sides
    ? timesOf(x, (at, group) => {
      if (group !== 'plan') {
        last = at < last ? at + DAY : at;
        list.push([start + last, start + at % DAY]);
      }
    })
    : list.push([start + x.t, start + x.t]);
  return list;
}
function pointsOf(one) {
  one.points ??= [...one.t.punches, ...one.t.slips].flatMap(pointsIn);
  one.moments ??= new Set(one.points.flat());
  return one.points;
}
const holds = (set, pair) => pair.some(x => set.has(x) || set.has(x - 1) || set.has(x + 1));
const whoseIs = ([x]) => Math.floor(x / DAY / WIDE);
// 한 표의 때가 거의 모두 다른 표에도 있는가
export function isInside(one, { tables }) {
  const mine = pointsOf(one);
  const people = new Set(mine.map(whoseIs));
  const theirs = tables.reduce((n, x) => n + pointsOf(x).filter(y => people.has(whoseIs(y))).length, 0);
  const found = mine.filter(x => tables.some(y => holds(y.moments, x))).length;
  return found > 1 && found >= Math.min(mine.length, theirs) * 0.8;
}

// 쉰 때나 나갔다 온 때까지 적혔는가
const isRich = ({ t }) => t.slips.some(x => x.brk || x.rest.length || x.away.length || x.gone) || t.punches.some(x => /외출|복귀|휴게|귀사/.test(x.mode));
// 어느 것이 출근이고 퇴근인지 얼마나 또렷한가. 기기의 카드처럼 하루를 두 쌍으로 나눈 것보다는 찍힌 그대로가 낫다
const clearIn = ({ t }) => (t.slips.some(x => x.sides.some(y => y.nth > 1)) ? -1 : t.slips.some(x => x.sides.length + x.spans.length > 0) ? 2 : Number(t.punches.some(x => x.mode)));
const isDusk = ([, last]) => last < 360; // 새벽에만 찍힌 날은 앞날 밤의 끝이다
const isBare = ({ t }) => t.punches.length > 0 || !t.slips.some(x => x.sides.length + x.spans.length || x.hours !== null);
// 한 시트에 머리글이 되풀이된 표들은 한 묶음이다. { days: 남긴 날, size: 일한 날의 수, kin: 사람마다 나눈 시트처럼 머리글이 같은 묶음들 }
export function groupsOf(tables) {
  const [groups, made, kin] = [new Map(), new Map(), new Map()];
  for (const x of tables) {
    const labels = `${x.f}|${x.block.cols.map(y => y.label).join('|')}`;
    const key = `${x.s}|${labels}`;
    kin.has(labels) || kin.set(labels, { size: 0 });
    made.has(key) || made.set(key, { sheet: x.sheet, round: x.round, tables: [], days: new Map(), kin: kin.get(labels), rich: false, clear: 0 });
    const one = made.get(key);
    one.kin.size += isBare(x) ? [...x.days.values()].filter(y => !isDusk(y)).length : x.days.size;
    one.rich ||= isRich(x);
    one.clear = clearIn(x) || one.clear;
    groups.set(x, one);
  }
  return groups;
}

// 이름 없는 시트('백업')의 날들이 이름 있는 시트의 어느 한 사람과 모두 같은가
export function isCopy(mine, days) {
  const [[key, span] = []] = mine;
  const people = mine.size < 2 ? [] : [...days].filter(([k, x]) => numberIn(k) === numberIn(key) && String(x) === String(span)).map(([k]) => orderOf(k));
  return people.some(order => [...mine].every(([k, x]) => String(days.get(order * WIDE + k % WIDE)) === String(x)));
}

// 두 표에 함께 있는 날 가운데 시각이 같은 날, 겹치지만 다른 날
export function compare(a, b) {
  const count = { both: 0, same: 0, clash: 0 };
  for (const [key, [p, q]] of b) {
    const other = a.get(key);
    if (other) {
      count.both += 1;
      const isSame = Math.abs(other[0] - p) < 2 && Math.abs(other[1] - q) < 2;
      count[isSame ? 'same' : p < other[1] && other[0] < q ? 'clash' : 'apart'] += 1;
    }
  }
  return count;
}
// 시각 없이 '연차', '휴무' 라고 적힌 날들
const wordsIn = ({ t }) => t.slips.filter(x => x.words.length && x.day && x.day.n !== null && x.who?.person).map(x => keyOf(x.who, x.day.n));
// 같은 기록이 든 다른 표에서 시각이 다른 날을 알리고, 그 표에만 있는 날은 함께 센다
export function differ(good, note) {
  if (!good.some(x => x.isTwin && !x.used)) {
    return;
  }
  const used = new Map();
  const points = new Set(good.filter(x => x.used).flatMap(pointsOf).flat());
  good.filter(x => x.used).forEach(x => x.days.forEach((span, key) => used.has(key) || (isBare(x) && isDusk(span)) || used.set(key, span)));
  const said = new Set(good.filter(x => x.used).flatMap(wordsIn));
  for (const one of good.filter(x => x.isTwin && !x.used)) {
    const fresh = new Set(); // 세는 표에 없는 때가 든 날
    [...one.t.slips, ...one.t.punches].filter(x => x.who?.person && x.day && x.day.n !== null).forEach((x) => {
      const list = pointsIn(x);
      (!list.length || !list.every(y => holds(points, y))) && fresh.add(keyOf(x.who, x.day.n));
    });
    one.extra = new Set(one.isBare ? [] : [...one.days.keys(), ...wordsIn(one).filter(key => !said.has(key))].filter(key => !used.has(key) && fresh.has(key)));
    one.t.slips.forEach((x) => {
      const key = x.day && x.who?.person ? keyOf(x.who, x.day.n) : 0;
      const mine = one.days.get(key);
      const other = used.get(key);
      mine && other && fresh.has(key) && (Math.abs(mine[0] - other[0]) > 1 || Math.abs(mine[1] - other[1]) > 1) && note('differ', { ...x, f: one.f, s: one.s }, `${one.sheet} 시트에는 ${x.raw.join(' | ')}`);
    });
  }
}
