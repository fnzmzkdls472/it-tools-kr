// 출근과 퇴근을 눌러 찍은 것을 짝지어 하루하루의 근무로 만든다. 사람마다 시각 차례로 놓고 본다. at 은 1970년부터 센 분이다
const DAY = 1440;
export const NEAR = 10; // 이 안에 또 찍힌 것은 한 번으로 본다
const AGAIN = 60; // 퇴근 없이 또 누른 출근도 이 안이면 같은 출근이다
export const NONE = Object.freeze([]);
// 하루에 붙이는 표시. 거의 모든 날에 없으니 있을 때만 새로 만든다
export function mark(day, what) {
  day.marks.includes(what) || (day.marks = [...day.marks, what]);
}
const pad = n => String(n).padStart(2, '0');
export const clock = n => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;
const middle = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const SAID = { in: '출근', out: '퇴근', away: '외출', back: '복귀', restin: '휴게시작', restout: '휴게종료' };
const say = x => `${clock(x.at % DAY)} ${SAID[x.kind]}`;

// 날마다 하나씩 모으는 묶음
export function dayBook(days) {
  return (n) => {
    days.has(n) || days.set(n, { n, shifts: [], one: false, rest: [], away: [], marks: NONE, more: [], words: [], seen: [] });
    return days.get(n);
  };
}

export function pairModes(list, days, note, ctx) {
  const book = dayBook(days);
  const shifts = shiftsOf(straighten(list.filter(x => x.kind === 'in' || x.kind === 'out'), note, ctx.limit), ctx.limit);
  for (const { from, to, more } of shifts) {
    let n = Math.floor((from ?? to).at / DAY);
    if (!from && ctx.isDawn(to.at)) { // 출근 없이 새벽 퇴근만 찍힌 것은 전날 밤 근무의 끝이다
      if (n <= ctx.first) {
        note('early', to, say(to));
        continue;
      }
      n -= 1;
    }
    const day = book(n);
    day.shifts.push({ in: from ? from.at - n * DAY : null, out: to ? to.at - n * DAY : null });
    more.forEach(y => day.more.push(y.at - n * DAY));
    more.length && mark(day, 'switch');
    (from?.twice || to?.twice) && mark(day, 'twice');
    /자동/.test(to?.mode) && mark(day, 'auto');
    day.seen.push(...[from, ...more, to].filter(Boolean));
    !to && n >= ctx.last && from.at % DAY >= 900 && note('late', from, say(from));
  }
  inside(list, ['away', 'back'], 'away', book, shifts, note);
  inside(list, ['restin', 'restout'], 'rest', book, shifts, note);
}
// 출근마다 뒤따르는 퇴근을 잇는다. { from, to, more }
function shiftsOf(main, limit) {
  const shifts = [];
  let open = null;
  const close = (from, to) => shifts.push({ from: from?.x ?? null, to, more: from?.more ?? [] });
  main.forEach((x, i) => {
    if (x.kind === 'in') {
      const next = main[i + 1];
      const goes = next?.kind === 'out' && next.at - x.at <= limit;
      if (open && !goes && x.at - open.x.at < 16 * 60) { // 퇴근하며 출근을 누른 것으로 보인다. 어느 쪽인지 모르니 세지 않고 남긴다
        open.more.push(x);
        return;
      }
      open && close(open, null);
      open = { x, more: [] };
    }
    else if (open && x.at - open.x.at <= limit) {
      close(open, x);
      open = null;
    }
    else {
      open && close(open, null);
      open = null;
      close(null, x);
    }
  });
  open && close(open, null);
  return shifts;
}
// 짝이 없는 것이 몇인가. 첫날 새벽의 퇴근과 마지막 밤의 출근은 짝이 없는 것이 보통이라 세지 않는다
export const lonely = (list, { limit = 960, first, last }) => shiftsOf(list, limit).filter(({ from, to }) => (!from && Math.floor(to.at / DAY) > first) || (!to && Math.floor(from.at / DAY) < last)).length;

// 이어 두 번 찍은 것은 하나로(출근은 앞의 것, 퇴근은 뒤의 것), 잘못 누르고 바로 고쳐 누른 것은 뒤의 것으로
function straighten(list, note, limit) {
  const made = [];
  list.forEach((x, i) => {
    const last = made[made.length - 1];
    const before = made[made.length - 2];
    let [keep, drop] = [x, null];
    if (last && last.kind === x.kind && x.at - last.at <= (x.kind === 'in' ? AGAIN : NEAR * 3)) {
      [keep, drop] = x.kind === 'in' ? [last, x] : [x, last];
      note(x.at === last.at && String(x.v) === String(last.v) ? 'dup' : 'twice', drop, say(drop));
      keep.twice = true;
    }
    else if (last && last.kind !== x.kind && x.at - last.at <= 2) { // 11초 뒤에 고쳐 누른 것
      const isOpen = before?.kind === 'in' && x.at - before.at <= limit;
      const next = list[i + 1];
      const goesOn = isOpen && x.kind === 'in' && next?.kind === 'out' && next.at - x.at > 30 && next.at - x.at <= limit; // 근무를 이어 두 번 한 것
      if (!goesOn) {
        [keep, drop] = x.kind === (isOpen ? 'out' : 'in') ? [x, last] : [last, x];
        note('twice', drop, say(drop));
      }
    }
    drop ? made[made.length - 1] = keep : made.push(x);
  });
  return made;
}
// 외출과 복귀, 쉬기 시작과 끝. 둘 다 있는 것만 뺄 수 있다
function inside(list, [start, stop], key, book, shifts, note) {
  let open = null;
  const shiftAt = at => shifts.find(x => x.from && at >= x.from.at && (x.to ? at <= x.to.at : at - x.from.at < 960));
  for (const x of list.filter(y => y.kind === start || y.kind === stop)) {
    if (x.kind === start) {
      if (open && x.at - open.at <= NEAR) {
        note('twice', x, say(x));
        continue;
      }
      open && note('half', open, say(open));
      open = x;
    }
    else if (open && x.at - open.at < 12 * 60) {
      const n = Math.floor((shiftAt(open.at)?.from ?? open).at / DAY);
      const day = book(n);
      day[key].push([open.at - n * DAY, x.at - n * DAY]);
      day.seen.push(open, x);
      open = null;
    }
    else {
      note('half', x, say(x));
    }
  }
  open && note('half', open, say(open));
}

// 짝지을 때 볼 것: 하루의 길이, 새벽 퇴근이 전날 밤의 끝인지
export function habits(everyone, first, last) {
  const read = (list) => {
    const [long, outs, ins] = [[], [], []];
    list.forEach((x, i) => {
      const next = list[i + 1];
      x.kind === 'in' && ins.push(x.at % DAY);
      if (x.kind === 'in' && next?.kind === 'out' && next.at - x.at < 40 * 60 && next.at - x.at > NEAR) {
        long.push(next.at - x.at);
        outs.push({ t: next.at % DAY, crossed: Math.floor(next.at / DAY) > Math.floor(x.at / DAY) });
      }
    });
    return { long, outs, ins };
  };
  const all = read(everyone.flat());
  const usual = all.long.length ? middle(all.long) : 540;
  return (list) => {
    const mine = read(list);
    const long = mine.long.length > 2 ? middle(mine.long) : usual;
    return { first, last, limit: Math.max(16 * 60, Math.min(30 * 60, Math.round(long * 1.4))), isDawn: at => isDawn(at % DAY, mine, all.outs) };
  };
}
// 퇴근만 있는 시각이 밤 근무의 끝인가. 그 사람의 비슷한 때 퇴근이 자정을 넘긴 것이었는지, 늘 그보다 늦은 때에 출근하는지 본다. 견줄 것이 없으면 다섯 시 앞만
export function isDawn(t, { outs, ins }, all) {
  const around = list => list.filter(x => Math.abs(x.t - t) <= 150);
  const isNight = ins.length > 0 && ins.filter(x => x > t && t + DAY - x <= 960).length >= ins.length * 0.8;
  const near = around(outs).length || isNight ? around(outs) : around(all);
  return near.length ? near.filter(x => x.crossed).length * 2 > near.length : isNight || t < 300;
}
