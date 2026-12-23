// 차량 운행일지의 자료와 셈. 화면과 서류는 여기서 나온 것만 쓴다
import { date, isDay, korean, parts, weekday } from '../core/day.js';
import { newId } from '../core/id.js';
import { comma, read } from '../core/money.js';

export { newId };

export const MAX = { plate: 14, kind: 20, name: 30, no: 14, sign: 30, who: 20, memo: 60 };
export const MANY = { cars: 30, sign: 4 };
const FAR = 1e7; // 계기판의 숫자는 1,000만 km 보다 작아야 한다
export const LONG = 1000; // 한 번에 이보다 멀리 달렸으면 잘못 적은 것이 아닌지 묻는다

// 거리는 소수 첫째 자리까지 센다. 0.1 + 0.2 처럼 꼬리가 붙지 않게 셈할 때마다 다듬는다
export const tidy = n => Math.round(n * 10) / 10 + 0;
const isKm = n => Number.isFinite(n) && n >= 0 && n < FAR;

// 적은 글을 거리로 읽는다. '12,345', '38.5km' 도 된다. 비어 있으면 null, 읽지 못하면 NaN
export function kmOf(text) {
  const n = read(String(text ?? '').normalize('NFKC').replace(/(?:km|킬로미터|킬로)\s*$/i, ''));
  return n === null ? null : isKm(n) ? tidy(n) : Number.NaN;
}

// name: 회사 이름, no: 사업자등록번호, title: 서류 이름('tax' 업무용승용차 운행기록부, 'log' 차량 운행일지), sign: 결재 칸('담당, 대표'), foot: 서류 맨 아래의 작은 글씨
// by: 마지막으로 쓴 적는 법. 'odo' 는 도착해서 본 계기판, 'km' 는 달린 거리
// cars: { id, plate 자동차등록번호, kind 차종, start 처음 적은 계기판(null 이면 적지 않았다) }
// trips: { id, car, day, wrote 적은 때, who 사용자, from 주행 전 계기판, to 주행 후 계기판, go 출퇴근 거리, work 업무 거리, by, memo 비고 }. 나머지 거리는 개인이 쓴 것이다
export function empty() {
  return { name: '', no: '', title: 'tax', sign: '', foot: true, by: 'odo', cars: [], trips: [] };
}
export const newCar = () => ({ id: newId(), plate: '', kind: '', start: null });

export const TITLES = { tax: '업무용승용차 운행기록부', log: '차량 운행일지' };
export const USES = { work: '업무', go: '출퇴근', own: '개인' };
export const kmText = n => `${comma(n)}\u00A0km`;

// ---- 운행 하나
export const distance = ({ from, to }) => tidy(to - from);
export const ownOf = trip => tidy(distance(trip) - trip.go - trip.work);
// 무엇으로 탔는지. 'mix' 는 나눠 적은 것이다
export function useOf(trip) {
  const all = distance(trip);
  return trip.work === all ? 'work' : trip.go === all ? 'go' : ownOf(trip) === all ? 'own' : 'mix';
}
// '업무 30 km, 개인 8 km'
export const partsText = (trip, unit = kmText) => [['work', trip.work], ['go', trip.go], ['own', ownOf(trip)]].filter(([, km]) => km > 0).map(([use, km]) => `${USES[use]} ${unit(km)}`).join(', ');

// ---- 차례
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const inOrder = (a, b) => compare(a.day, b.day) || a.from - b.from || a.wrote - b.wrote;
export const tripsOf = (trips, car) => trips.filter(one => one.car === car).sort(inOrder);

// 그날 새로 적을 운행의 바로 앞 운행. id 는 지금 고치고 있는 것
export const before = (trips, car, day, id) => tripsOf(trips, car).filter(one => one.day <= day && one.id !== id).pop();

// 앞뒤가 맞지 않는 곳. km 가 0보다 크면 적지 않은 거리가 있고, 작으면 계기판이 겹친다
export function holes(list) {
  return list.slice(1).map((next, i) => ({ prev: list[i], next, km: tidy(next.from - list[i].to) })).filter(({ km }) => km);
}

// ---- 넣고 고치고 지우기. 이어지는 운행의 계기판도 함께 맞춘다
// 거리로 적은 운행은 거리가 맞으므로 통째로 옮기고, 계기판으로 적은 운행은 도착한 계기판이 맞으므로 떠난 계기판만 옮기고 멈춘다
function follow(list, at, by, stretching) {
  const moved = [];
  for (let i = at; i < list.length; i++) {
    const one = list[i];
    if (one.by !== 'km') {
      const next = stretching && stretch(one, by);
      return next ? [...moved, next] : moved;
    }
    moved.push({ ...one, from: tidy(one.from + by), to: tidy(one.to + by) });
    if (list[i + 1]?.from !== one.to) { // 여기서 이미 끊겨 있었다
      return moved;
    }
  }
  return moved;
}
// 달라진 거리는 그 운행에서 더하거나 뺀다. 나눠 적은 것이면 개인이 쓴 거리에서 뺀다. 뺄 것이 모자라면 null
function stretch(one, by) {
  const next = { ...one, from: tidy(one.from + by) };
  const use = useOf(one);
  if (use === 'go' || use === 'work') {
    next[use] = distance(next);
  }
  return distance(next) > 0 && ownOf(next) >= 0 ? next : null;
}

const placeOf = (list, trip) => list.filter(one => inOrder(one, trip) < 0).length;
const swapped = (trips, moved) => trips.map(one => moved.find(({ id }) => id === one.id) ?? one);

// 돌려주는 것: { trips 모든 운행, moved 함께 맞춘 운행들 }. 받은 trips 는 건드리지 않는다
export function put(trips, trip) {
  const old = trips.find(({ id }) => id === trip.id);
  const rest = trips.filter(({ id }) => id !== trip.id);
  const list = tripsOf(rest, trip.car);
  const at = placeOf(list, trip);
  if (old && (old.car !== trip.car || placeOf(list, old) !== at)) { // 다른 자리로 옮긴다
    const { trips: left, moved } = drop(trips, old.id);
    const result = put(left, trip);
    return { trips: result.trips, moved: [...new Map([...moved, ...result.moved].map(one => [one.id, one])).values()] };
  }
  const next = list[at];
  const base = old ? old.to : list[at - 1]?.to; // 다음 운행이 이어받은 계기판
  const moved = next && next.from === base && trip.to !== base ? follow(list, at, trip.to - base, true) : [];
  return { trips: [...swapped(rest, moved), trip], moved };
}

export function drop(trips, id) {
  const old = trips.find(one => one.id === id);
  const rest = trips.filter(one => one.id !== id);
  const list = tripsOf(rest, old.car);
  const at = placeOf(list, old);
  // 계기판으로 적은 운행에 지운 거리를 얹지는 않는다. 무엇으로 달렸는지 모르는 거리라서 빈 것으로 남긴다
  const moved = list[at]?.from === old.to ? follow(list, at, old.from - old.to, false) : [];
  return { trips: swapped(rest, moved), moved };
}

// ---- 되풀이되는 것
// 자주 적는 운행. 요즘 적은 것을 비고와 쓴 일로 모아, 여러 번 적은 것이 앞이다. 거리는 마지막에 적은 것이다
export function usual(trips, car, most = 4) {
  const found = new Map();
  tripsOf(trips, car).slice(-120).forEach((one, i) => {
    const use = useOf(one);
    if (use !== 'own') {
      const key = JSON.stringify([use, one.memo]);
      found.set(key, { use, memo: one.memo, km: distance(one), go: one.go, work: one.work, count: (found.get(key)?.count ?? 0) + 1, i });
    }
  });
  return [...found.values()].sort((a, b) => b.count - a.count || b.i - a.i).slice(0, most);
}
// 요즘 차를 쓴 사람들. 자주 쓴 사람이 앞이다
export function people(trips) {
  const counts = new Map();
  [...trips].sort(inOrder).slice(-120).filter(({ who }) => who).forEach(({ who }) => counts.set(who, (counts.get(who) ?? 0) + 1));
  return [...counts].sort((a, b) => b[1] - a[1]).map(([name]) => name);
}

// ---- 기간과 합계. range 는 '2027-01'(한 달), '2027'(한 해), '2027-01-01~2027-03-31' 가운데 하나다
export function spanOf(range) {
  if (range.includes('~')) {
    const [from, to] = range.split('~').sort();
    return { from, to, name: `${from}~${to}` };
  }
  const [y, m] = parts(range);
  return m ? { from: `${range}-01`, to: date(y, m + 1, 0), name: `${y}년 ${m}월` } : { from: `${y}-01-01`, to: `${y}-12-31`, name: `${y}년` };
}
export function rowsOf({ trips }, car, range) {
  const { from, to } = spanOf(range);
  return tripsOf(trips, car).filter(({ day }) => day >= from && day <= to);
}
// all 총 주행 거리, use 업무용 사용거리, own 개인이 쓴 거리
export function sumOf(rows) {
  const add = pick => tidy(rows.reduce((sum, row) => sum + pick(row), 0));
  const [all, go, work] = [add(distance), add(({ go }) => go), add(({ work }) => work)];
  return { all, go, work, use: tidy(go + work), own: tidy(all - go - work) };
}

// ---- 글
export const dayText = day => `${korean(day)} (${weekday(day)})`;
// 업무사용비율. 개인이 쓴 거리가 있는데 100% 로 보이지는 않게 한다
export function percent({ all, use }) {
  const n = all ? Math.round(use / all * 1000) / 10 : 0;
  return `${use < all && n === 100 ? 99.9 : n}%`;
}
export const carText = ({ plate, kind }) => [plate, kind].filter(Boolean).join(' ') || '차 번호 없음';
// '2027. 1. 1. ~ 12. 31.'
export function spanText({ from, to }) {
  const [a, b] = [from, to].map(day => parts(day).map(n => `${n}.`));
  return `${a.join(' ')} ~ ${(a[0] === b[0] ? b.slice(1) : b).join(' ')}`;
}
// 결재 칸의 이름들
export const signers = text => text.split(/[,/·]/).map(name => name.trim()).filter(Boolean).slice(0, MANY.sign);

// 세무사나 회사에 보낼 글
export function message(data, car, range) {
  const rows = rowsOf(data, car.id, range);
  const sum = sumOf(rows);
  const span = spanOf(range);
  return [
    `${data.name && `[${data.name}] `}${TITLES[data.title]} ${span.name.includes('~') ? spanText(span) : span.name}`,
    carText(car),
    `총 주행 거리 ${kmText(sum.all)}`,
    `업무용 사용거리 ${kmText(sum.use)} (출퇴근 ${kmText(sum.go)}, 일반 업무 ${kmText(sum.work)})`,
    `업무사용비율 ${percent(sum)}`,
    `계기판 ${kmText(rows[0].from)}에서 ${kmText(rows[rows.length - 1].to)}까지`,
  ].join('\n').replace(/\u00A0/g, ' ');
}

// ---- 저장된 것이나 파일에서 읽은 것을 맞는 꼴로 고친다. 날짜나 계기판을 못 읽는 운행은 뺀다
export function clean(raw) {
  const text = (x, most) => (typeof x === 'string' ? x.slice(0, most) : '');
  const list = x => (Array.isArray(x) ? x.filter(y => y && typeof y === 'object') : []);
  const km = x => (isKm(x) ? tidy(x) : 0);
  const byOf = x => (x === 'km' ? 'km' : 'odo');
  const cars = list(raw.cars).filter(({ id }) => typeof id === 'string').map(({ id, plate, kind, start }) => ({ id, plate: text(plate, MAX.plate), kind: text(kind, MAX.kind), start: isKm(start) ? tidy(start) : null }));
  const trips = list(raw.trips).filter(({ day, car, from, to }) => isDay(day) && typeof car === 'string' && isKm(from) && isKm(to) && tidy(from) < tidy(to)).map((one) => {
    const [from, to] = [tidy(one.from), tidy(one.to)];
    const go = Math.min(km(one.go), tidy(to - from));
    return {
      id: typeof one.id === 'string' ? one.id : newId(),
      car: one.car,
      day: one.day,
      wrote: Number.isFinite(one.wrote) ? one.wrote : 0,
      who: text(one.who, MAX.who),
      from,
      to,
      go,
      work: Math.min(km(one.work), tidy(to - from - go)),
      by: byOf(one.by),
      memo: text(one.memo, MAX.memo),
    };
  });
  const known = new Set(cars.map(({ id }) => id));
  const lost = [...new Set(trips.map(({ car }) => car))].filter(id => !known.has(id)); // 차가 빠진 운행도 버리지 않는다
  return {
    name: text(raw.name, MAX.name),
    no: text(raw.no, MAX.no),
    title: raw.title === 'log' ? 'log' : 'tax',
    sign: text(raw.sign, MAX.sign),
    foot: raw.foot !== false,
    by: byOf(raw.by),
    cars: [...cars, ...lost.map(id => ({ ...newCar(), id }))],
    trips,
  };
}
