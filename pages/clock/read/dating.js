// 새벽 퇴근을 어느 날에 적었는지 가린다. 하루 한 줄인 표는 출근한 날의 줄에, 찍힌 것 한 줄인 표는 찍힌 날에 적는 것이 보통이다.
// 거꾸로 적은 표도 있다. 그때는 짝 없는 시각이 훨씬 줄어드는 것으로 안다
import { lonely } from './pair.js';

const DAY = 1440;
const isBetter = (before, after) => before - after >= 2 && after * 2 <= before;
function grouped(list, key) {
  const map = new Map();
  list.forEach(x => map.has(key(x)) ? map.get(key(x)).push(x) : map.set(key(x), [x]));
  return map;
}
const inTime = list => list.sort((a, b) => a.at - b.at);
const count = (lists, span) => lists.reduce((n, list) => n + lonely(inTime(list), span), 0);

// 찍힌 것인데 날짜 칸이 근무한 날인 표: 퇴근 02:10 의 날짜가 출근한 날로 적혀 있다
export function datePunches(punches, span) {
  const people = [...grouped(punches.filter(x => x.kind === 'in' || x.kind === 'out'), x => x.who.person).values()];
  const late = [];
  for (const list of people) {
    for (const day of grouped(list, x => x.day.n).values()) {
      const first = Math.min(...day.filter(x => x.kind === 'in').map(x => x.t));
      day.forEach(x => x.kind === 'out' && !x.sure && x.t < 720 && first < Number.POSITIVE_INFINITY && x.t < first && late.push(x));
    }
  }
  if (!late.length) {
    return;
  }
  const before = count(people, span);
  late.forEach(x => (x.at += DAY));
  if (!isBetter(before, count(people, span))) {
    late.forEach(x => (x.at -= DAY));
  }
}

// 출근 표와 퇴근 표가 따로인 것: 한 사람의 같은 날 쪽지 둘을 하나로
export function joinSides(slips) {
  const isLone = (x, side) => x.one.lopsided && x.sides.length === 1 && x.sides[0].side === side && !x.spans.length && !x.bare.length;
  const ins = new Map(slips.filter(x => isLone(x, 'in')).map(x => [x.day.n, x]));
  return ins.size
    ? slips.filter((x) => {
      const mate = isLone(x, 'out') ? ins.get(x.day.n) : null;
      if (!mate || mate.one === x.one || mate.also) {
        return true;
      }
      Object.assign(mate, { sides: [...mate.sides, ...x.sides], raw: [...mate.raw, ...x.raw], words: [...mate.words, ...x.words], brk: mate.brk ?? x.brk, told: mate.told ?? x.told, also: [x] });
      return false;
    })
    : slips;
}

// 출근과 퇴근 가운데 하나만 적힌 줄인가
const isHalf = ({ sides }, group) => sides.reduce((n, x) => n + Number(x.group === group), 0) === 1;
// 셈해 둔 시간이 같은 줄의 새벽 퇴근에 맞으면 1, 다음 줄의 것에 맞으면 -1. list 는 한 사람의 것을 때의 차례로 놓은 것
function toldBy(list, i) {
  const { kind, slip, x } = list[i];
  const fits = y => y?.kind === 'out' && [0, 30, 60, slip.brk ?? 0].some(n => Math.abs(((y.x.at.t - x.at.t + DAY) % DAY) - n - slip.told) < 3);
  const [own, next] = [list[i - 1], list[i + 1]];
  return kind === 'in' && slip.told ? Number(own?.slip === slip && fits(own)) - Number(next?.slip !== slip && fits(next)) : 0;
}
// 하루 한 줄인데 새벽 퇴근이 다음 날 줄에 적힌 표. 그 퇴근을 앞날의 쪽지로 옮긴다
export function dateSlips(slips, group, span) {
  if (slips.filter(x => isHalf(x, group)).length < 2) { // 거의 모두 짝이 맞는 표
    return;
  }
  const events = [];
  let [singles, need] = [0, 2];
  for (const slip of slips) {
    const [a, b] = ['in', 'out'].map(side => slip.sides.filter(x => x.side === side && x.group === group));
    if (slip.spans.length || a.length > 1 || b.length > 1 || b.some(x => x.at.next || x.at.on || x.at.t >= DAY) || slip.next || slip.outOn) {
      return;
    }
    need = b.some(x => x.at.dawn) ? 5 : need; // '새벽 2:10' 이라고 쓴 것은 손으로 적은 표라 출근한 날의 줄에 적는 것이 보통이다
    a[0] && events.push({ kind: 'in', at: slip.day.n * DAY + a[0].at.t, slip, x: a[0], who: slip.who.person });
    b[0] && events.push({ kind: 'out', at: slip.day.n * DAY + b[0].at.t, slip, x: b[0], who: slip.who.person });
    const isEdge = a[0] ? slip.day.n >= span.last : slip.day.n <= span.first;
    singles += Number(a.length + b.length === 1 && !isEdge);
  }
  const people = [...grouped(events, x => x.who).values()];
  if (singles < need || !isBetter(singles, count(people, span)) || people.reduce((n, list) => n + list.reduce((k, x, i) => k + toldBy(list, i), 0), 0) > 0) {
    return;
  }
  for (const list of people) {
    let open = null;
    for (const x of list) {
      if (x.kind === 'in') {
        open = x;
      }
      else {
        if (open && open.slip !== x.slip && x.at - open.at <= 960) {
          x.slip.sides = x.slip.sides.filter(y => y !== x.x);
          open.slip.sides = [...open.slip.sides, { ...x.x, nth: open.x.nth, at: { ...x.x.at, t: x.x.at.t + (x.slip.day.n - open.slip.day.n) * DAY, next: true } }];
          open.slip.raw = [...open.slip.raw, ...x.slip.raw.slice(-1)];
        }
        open = null;
      }
    }
  }
}
