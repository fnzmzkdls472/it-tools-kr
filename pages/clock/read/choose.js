// 찾은 표 가운데 어느 것을 셀지 정한다. 같은 기록이 두 시트에 있기도 하고, 예정표나 명단이 함께 있기도 하다
import { isRecord } from './find.js';
import { modeOf } from './modes.js';
import { isCodes } from './segments.js';
import { DAY, compare, countPeople, differ, groupsOf, isCopy, isInside, keyOf, numberIn, orderOf, timesOf } from './twin.js';

// 하루의 시각을 [처음, 끝] 으로. 없으면 null
function spanOf(slip) {
  let [a, b] = [null, null];
  timesOf(slip, (t, group) => group !== 'plan' && (a ??= t, b = t));
  return a === null ? null : [a, b < a ? b + DAY : b];
}
// 시각 없이 일한 시간만 적힌 것
function hoursOf({ hours, told }, { timeless }) {
  const n = hours ?? (timeless ? told : null);
  return n === null ? null : [0, n];
}
const wider = (a, b) => (a ? [Math.min(a[0], b[0]), Math.max(a[1], b[1])] : b);
// 표마다 '누구의 어느 날' → 시각
function daysIn(one) {
  const days = new Map();
  const put = (who, n, span) => {
    if (!who?.person || n === null || !span) {
      return;
    }
    const key = keyOf(who, n);
    days.set(key, wider(days.get(key), span));
  };
  one.t.slips.forEach(x => x.day && put(x.who, x.day.n, spanOf(x) ?? hoursOf(x, one.block)));
  one.t.punches.forEach(x => x.day && put(x.who, x.day.n, [x.t, x.t]));
  return days;
}
function clocksOf({ t }) {
  const list = t.punches.map(x => x.t);
  t.slips.forEach(x => timesOf(x, y => list.push(y)));
  return list;
}

export const NAMELESS = '이름 없음';
const isNamed = one => [...one.t.names].some(x => x.name || x.id);
const ELSE = /예약|회의|차량|운행|노선|배차|주행|진료|객실|강의실|상영|입찰|매출|판매|계산서|영수증|주유|품목|상품|메뉴|수량|단가|냉장|냉동|납품|입고|출고|점검|측정[자일시]|검침|투약|거래|결제|결재[일시자]|신청|기안|품의|주문|접수|발송|발신|수신[자번]|통화|문의|면접|시험|검사|상담|촬영|대여|반납|탑승|[승하]차|주차|[입출]차|이용[일시자]|픽업/; // 사람이 드나든 때가 아닌 다른 일의 시각
const WORKED = /출근|퇴근|출퇴|시업|종업|등원|하원|(?:근무|근로)(?![자지처])|(?:^|[^a-z])(?:in|out|duty|clock|punch)(?![a-z])/i;
// 기록이 아닌 표이면 { kind, why }: 모은 값, 명단, 근무코드, 급여대장, 휴가 목록
function refuse(one, clocks, tables, hasClocks) {
  const { t, block } = one;
  const dated = t.punches.some(x => x.day && x.day.n !== null) || t.slips.some(x => x.day && x.day.n !== null);
  const roles = new Set(block.cols.map(x => x.role));
  const hours = t.slips.map(x => x.hours ?? x.told).filter(x => x !== null);
  const isSaid = t.punches.some(x => modeOf(String(x.mode)) || /^\d+$/.test(x.mode));
  const isTimeless = !clocks.length;
  const isBook = ['in', 'out'].every(k => block.cols.some(x => x.role === k && x.group !== 'plan')); // 출근과 퇴근 칸이 있으면 모두 쉰 사람의 출근부다
  const isOnlyWords = isTimeless && !hasClocks && !isBook && t.slips.every(x => x.hours === null && !(block.timeless && x.told) && !x.bad.length); // 휴가 목록에는 시각이 없다
  const isSummed = isTimeless && hours.length > 0 && hours.filter(x => x > DAY).length * 2 > hours.length; // 하루에 스물네 시간을 넘을 수는 없다
  const isPaid = isTimeless && !block.axis && !roles.has('date') && (roles.has('pay') || hours.some(x => x > DAY)); // 급여대장의 총근로시간
  const isUnowned = t.punches.length > 0 && !isSaid && (roles.has('pay') || (!one.said.real && !t.punches.some(x => x.who?.name || x.who?.id))); // 누구의 것인지, 드나든 것인지 말해 주는 것이 하나도 없는 시각들
  const labels = `${block.cols.map(x => x.label).join(' ')} ${block.strange ?? ''}`;
  const isElse = ELSE.test(labels) && !WORKED.test(labels) && !isSaid;
  const isVague = t.punches.length > 0 && !isSaid && !one.said.real && Boolean(block.strange || block.cols.some(x => x.role === 'time' && x.unsure && x.label)) && [...one.days.values()].filter(([a, b]) => a !== b).length * 4 < one.days.size; // 무엇의 시각인지 모르는 칸에 하루 하나씩만 적힌 것
  const isGuessed = !isNamed(one) && block.cols.some(x => x.unsure && x.label); // 이름도 없고 시각이 무엇인지도 모르는 것
  const isMute = isTimeless && t.slips.every(x => x.hours === null); // 공휴일 표
  const isAside = !isNamed(one) && !t.punches.length && (!roles.has('date') || !t.slips.some(x => x.sides.length)) && ((isMute && hasClocks) || tables.some(x => x !== one && x.f === one.f && x.s === one.s && isNamed(x) && isRecord(x))); // 이름 있는 표 곁에 놓인, 해와 달을 고르는 칸이나 근무 시간의 설명
  if (isRecord(one) && dated && !isOnlyWords && !isUnowned && !isSummed && !isPaid && !isAside && !isElse && !isVague && !isCodes(block.cols) && !isGuessed && !(isTimeless && isCoded(t))) {
    return null;
  }
  if (!t.slips.length && !t.punches.length && t.nameless.some(x => x.day) && block.cols.some(x => ['in', 'out', 'range', 'time', 'at'].includes(x.role) && x.group !== 'plan')) {
    return { kind: 'list', why: NAMELESS };
  }
  const isSums = (!dated || isSummed || isPaid) && (roles.has('sum') || roles.has('told')) && !roles.has('in') && !roles.has('range');
  return { kind: isSums ? 'sums' : 'list', isAside, why: isSums ? '모은 값' : !t.names.size && isTimeless ? '빈 표' : !dated && !isTimeless ? '날짜 없음' : '명단' };
}

const REVISED = /수정|최종|확정|정정/;
export function chooseTables(tables, { now, answer, note }) {
  const good = [];
  const all = new Map(tables.map(x => [x, clocksOf(x)]));
  const hasClocks = [...all.values()].some(x => x.length);
  for (const one of tables) {
    one.days = daysIn(one);
    one.used = false;
    const { t } = one;
    const clocks = all.get(one);
    const no = refuse(one, clocks, tables, hasClocks);
    if (no) {
      Object.assign(one, { kind: no.kind, why: no.why });
      no.isAside && t.slips.forEach(x => (x.spans.length || x.bare.length || x.sides.length) && note('nameless', { ...x, f: one.f, s: one.s }, x.raw.join(' | ')));
      continue;
    }
    const planOnly = t.slips.length > 0 && !t.punches.length && t.slips.every(x => [...x.sides, ...x.spans].every(y => y.group === 'plan') && !x.bare.length && x.hours === null) && t.slips.some(x => x.sides.length + x.spans.length);
    const round = clocks.length > 5 && clocks.filter(x => x % 30 === 0).length > clocks.length * 0.95;
    const dates = [...one.days.keys()].map(numberIn);
    const ahead = dates.length > 0 && dates.every(n => n > now);
    one.plan = planOnly || one.said.draft || (one.said.plan && !one.said.real && (round || ahead)) || (ahead && round);
    one.round = round;
    good.push(one);
  }
  const timed = good.filter(x => all.get(x).length);
  const whose = one => new Set([...one.days.keys()].map(orderOf));
  const months = one => new Set([...one.days.keys()].map(x => Math.floor(numberIn(x) / 40)));
  for (const one of timed.length < good.length ? [...good] : []) { // 시각이 적힌 표가 따로 있으면 같은 사람의 시간만 적힌 표는 그것을 모은 것이거나 근무코드다
    if (!all.get(one).length && timed.some(x => [...whose(one)].some(y => whose(x).has(y)) && [...months(one)].some(y => months(x).has(y)))) {
      good.splice(good.indexOf(one), 1);
      Object.assign(one, { kind: 'sums', why: '모은 값' });
    }
  }
  const open = good.filter(x => x.state === 'visible');
  const shown = open.length ? open : good;
  const most = Math.max(0, ...shown.filter(x => x.plan).map(x => x.days.size));
  const real = shown.filter(x => !x.plan && (!most || x.days.size * 4 > most || isStrong(x))); // 근무표 파일에 딸린 작은 표는 기록이 아니다
  const main = real.length ? real : shown;
  let doubt = false;
  const [isMain, isShown] = [new Set(main), new Set(shown)];
  good.filter(x => !isMain.has(x)).forEach(x => (x.why = isShown.has(x) ? '예정' : '숨긴 시트'));
  const kept = [];
  const byDay = new Map(); // 사람과 날마다, 그날이 든 남긴 묶음들
  const groups = groupsOf(main);
  const rank = x => Number(/전체|종합/.test(x.sheet)) + 2 * Number(REVISED.test(x.sheet));
  const weigh = x => groups.get(x).kin.size * (groups.get(x).rich ? 1.1 : 1); // 같은 기록이면 쉰 시간까지 적힌 표를 센다
  good.length === 1 && kept.push(good[0]);
  for (const one of good.length > 1 ? [...main].sort((a, b) => weigh(b) - weigh(a) || groups.get(b).clear - groups.get(a).clear || b.days.size - a.days.size || rank(b) - rank(a)) : []) {
    const group = groups.get(one);
    const near = new Set([...one.days.keys()].flatMap(key => [...byDay.get(key) ?? []]));
    near.delete(group);
    const twin = [...near].map(x => ({ x, ...compare(x.days, one.days) })).filter(x => x.both > 0 && x.same + x.clash > x.both * 0.5);
    const twice = twin.find(x => x.same >= x.clash && x.both * 2 >= one.days.size);
    const isSame = twice || [...near].some(x => isInside(one, x));
    const clash = twin.find(x => x.clash > x.same && x.both * 2 >= one.days.size);
    one.isBare = !isNamed(one) && kept.some(x => isCopy(one.days, groups.get(x).days)); // 이름만 빠진 사본
    if (isSame || one.isBare || (twin.length && one.days.size && [...one.days].every(([key, span]) => twin.some(({ x }) => String(x.days.get(key)) === String(span))))) {
      one.why = '같은 기록';
      one.isTwin = true;
      doubt ||= Boolean(twice?.clash) && REVISED.test(twice.x.sheet) !== REVISED.test(one.sheet); // '12월' 과 '12월 (수정)'
      continue;
    }
    if (clash && !one.t.punches.length) {
      one.why = one.round && !clash.x.round ? '예정으로 보임' : '다른 표와 겹침';
      doubt = true;
      continue;
    }
    kept.push(one);
    group.tables.push(one);
    one.days.forEach((span, key) => {
      group.days.set(key, wider(group.days.get(key), span));
      byDay.has(key) ? byDay.get(key).add(group) : byDay.set(key, new Set([group]));
    });
  }
  kept.forEach(x => (x.used = true));
  const strays = good.filter(x => x.why === '숨긴 시트' && ![...x.days.keys()].every(key => byDay.has(key)));
  const options = good.filter(x => x.days.size);
  const guess = kept.map(x => x.id);
  if (Array.isArray(answer)) {
    good.forEach((x) => {
      x.used = answer.includes(x.id);
      x.why = x.used ? '' : x.why || '고르지 않음';
      x.isTwin &&= !x.used;
    });
  }
  differ(good, note);
  return {
    plan: !real.length && shown.length > 0,
    ask: doubt || strays.length ? { key: 'tables', options: options.map(x => ({ value: x.id, label: x.title && x.title !== x.sheet ? `${x.sheet ? `${x.sheet}: ` : ''}${x.title}`.slice(0, 60) : x.sheet || '붙여 넣은 표', people: countPeople(x), days: x.days.size })), guess } : null,
  };
}
// 날짜 아래의 수가 일한 시간이 아니라 공수(1, 0.5)이거나 근무코드(1, 25, 26)인가
function isCoded(t) {
  const list = t.slips.map(x => x.hours).filter(x => x !== null);
  return list.length > 2 && (list.every(x => x <= 180) || list.filter(x => x > 24 && x < 60).length > list.length * 0.1);
}
function isStrong({ t, said, block }) {
  return t.punches.length > 0 || said.real || block.cols.some(x => ['in', 'out', 'range'].includes(x.role) && x.group !== 'plan' && /출|퇴|입실|퇴실|등원|하원|in|out|duty/i.test(x.label));
}
