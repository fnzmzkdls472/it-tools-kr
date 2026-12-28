// 상태 없이 드나든 시각만 있는 것. 그날 처음을 출근, 끝을 퇴근으로 본다. 하루가 바뀌는 때는 근무가 끊어지지 않는 때로 고른다
import { NEAR, clock, dayBook, mark } from './pair.js';

const DAY = 1440;
const TURNS = [360, 720, 300, 240, 420, 480, 540, 600, 660, 780, 840, 900, 960, 1020, 180];
// 그때에 하루를 나누면 근무가 모두 얼마나 길어지는가. 하나만 찍힌 날은 열 시간으로 치되, 밤에 일하는 사람이면 기록의 첫머리에 잘린 퇴근과 끝에 잘린 출근이 흔하다
function cost(list, turn, span) {
  let [sum, first, last, day, isNight, cuts] = [0, 0, 0, Number.NaN, false, 0];
  const close = () => {
    if (Number.isNaN(day)) {
      return;
    }
    const isLone = last - first <= NEAR;
    sum += isLone ? 600 : last - first + (last - first > 840 ? 600 : 0);
    isNight ||= first % DAY >= 900;
    cuts += Number(isLone && (day < span.first || (day >= span.last && first % DAY >= 900)));
  };
  for (const { at } of list) {
    const n = Math.floor((at - turn) / DAY);
    if (n !== day) {
      close();
      [day, first] = [n, at];
    }
    last = at;
  }
  close();
  return sum - (isNight ? cuts * 300 : 0);
}
const best = (lists, span) => TURNS.map(turn => ({ turn, cost: lists.reduce((n, x) => n + cost(x, turn, span), 0) })).reduce((a, b) => (b.cost < a.cost * 0.995 - 60 ? b : a));
// 다른 사람과 사는 때가 다른 사람은 따로 정한다. 손님이 고른 때가 있으면 모두 그대로 쓴다
export function turnsOf(lists, answer, span) {
  const guess = best(lists, span).turn;
  const turn = Number.isInteger(answer) ? answer : guess;
  return {
    guess,
    of: (list) => {
      const mine = turn === guess ? best([list], span) : null;
      return mine && cost(list, turn, span) > mine.cost * 1.1 + 200 ? mine.turn : turn;
    },
  };
}

export function pairEnds(list, days, note, { turn, pairs, first, last }) {
  const book = dayBook(days);
  const groups = new Map();
  for (const x of list) {
    const n = Math.floor((x.at - turn) / DAY);
    groups.has(n) ? groups.get(n).push(x) : groups.set(n, [x]);
  }
  const ends = turn > 720 ? [...groups].filter(([k, all]) => all[0].at < (k + 1) * DAY).map(([k, all]) => all[all.length - 1].at - (k + 1) * DAY) : []; // 밤 근무가 끝난 때들
  let many = 0;
  for (const [k, all] of groups) {
    const early = turn > 720 ? all[0].at - (k + 1) * DAY : -1; // 낮에 바뀌는 하루에서 다음 날 아침에 시작한 근무는 그 아침의 것이다
    const n = early >= 300 && !(all.length === 1 && ends.some(x => Math.abs(x - early) <= 90)) ? k + 1 : k;
    if (n < first) {
      all.forEach(x => note('early', x, clock(x.at % DAY)));
      continue;
    }
    const kept = [];
    for (const x of all) {
      const before = kept[kept.length - 1];
      before && x.at - before.till <= NEAR ? before.till = x.at : kept.push({ from: x.at, till: x.at });
    }
    const day = book(n);
    day.seen.push(...all);
    kept.length < all.length && mark(day, 'twice');
    many += Number(kept.length > 3);
    if (kept.length === 1) {
      day.shifts.push({ in: kept[0].from - n * DAY, out: null });
      day.one = true;
      n >= last && kept[0].from - n * DAY >= 900 && note('late', all[0], clock(kept[0].from % DAY));
    }
    else if (pairs) {
      for (let i = 0; i < kept.length; i += 2) {
        day.shifts.push({ in: kept[i].from - n * DAY, out: kept[i + 1] ? kept[i + 1].till - n * DAY : null });
      }
    }
    else {
      day.shifts.push({ in: kept[0].from - n * DAY, out: kept[kept.length - 1].till - n * DAY });
      const more = kept.slice(1, -1).map(x => x.from - n * DAY);
      more.length && mark(day, 'middle');
      day.more.push(...more);
    }
  }
  return many;
}
