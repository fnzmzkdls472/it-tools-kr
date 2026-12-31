// 신고할 때 적을 숫자와 내는 날. 급여대장에 적은 것과 보낸 것으로 적은 퇴직금을 더해서 만들고, 화면은 모른다. 신고를 대신 하지는 않는다
// 내는 날: 원천세 소득세법 제128조, 간이지급명세서 제164조의3, 지방소득세 지방세법 제103조의13, 건강보험 국민건강보험법 제8조와 제9조,
//   국민연금 국민연금법 시행규칙 제6조, 고용보험과 산재보험 보험료징수법 제16조의10. 쉬는 날이면 그다음 날이다(국세기본법 제5조, 민법 제161조)
// 적을 금액: 원천징수이행상황신고서와 간이지급명세서의 작성방법(소득세법 시행규칙 별지 제21호서식, 제24호의4서식). 퇴직금의 귀속연월은 그만둔 달이다(소득세법 시행령 제50조 제2항)
// 돌려준 세금: 낼 세금에서 빼고, 남으면 그다음에 낼 것에서 빼거나 환급을 신청한다(소득세법 시행령 제201조, 지방세법 시행규칙 제48조의2)
import { moveDay, moveMonth, weekday } from '../core/day.js';
import { isRed } from '../core/holidays.js';
import { at, lastDay, monthOf, reckon, yearOf } from './model.js';
import { FIRST, LAST } from './range.js';

const total = (list, pick) => list.reduce((sum, x) => sum + pick(x), 0);
const later = (a, b) => (a > b ? a : b);
const monthIn = day => day.slice(0, 7);
const yearIn = day => day.slice(0, 4);

// ---- 내는 날
export const opened = day => (weekday(day) === '토' || isRed(day) ? opened(moveDay(day, 1)) : day);
const tenth = month => opened(`${moveMonth(month, 1)}-10`); // 그달에 준 돈의 원천세
const end = month => opened(lastDay(moveMonth(month, 1))); // 그달에 준 돈의 간이지급명세서
const middle = month => opened(`${moveMonth(month, 1)}-15`); // 그달에 들어오거나 그만둔 분의 고용보험, 산재보험, 국민연금
const fortnight = day => opened(moveDay(day, 14)); // 건강보험

// 원천세를 반년마다 내는 가게. '2027h1' 은 2027년 1월부터 6월까지 준 것이다
const halfOf = day => `${yearIn(day)}h${day.slice(5, 7) < '07' ? 1 : 2}`;
const halfMonths = half => (half.endsWith('1') ? ['01', '06'] : ['07', '12']).map(month => `${half.slice(0, 4)}-${month}`);

// 직원의 급여를 언제 준 것으로 적는지. 그해에 일한 몫을 이듬해에 주면 12월에 준 것으로 본다(소득세법 제164조의3 제1항, 제135조)
// 프리랜서는 실제로 준 달이다. 보험 모집처럼 연말정산을 하는 일은 여기서 다루지 않는다
const countedIn = (month, payday) => (yearIn(payday) > yearIn(month) ? `${yearIn(month)}-12` : monthIn(payday));

// ---- 급여가 있는 달들. ready 는 급여 주는 날이 되었거나 그달이 끝나서 금액이 정해졌는지, again 은 그달 급여에 연말정산을 넣은 분들
function paidMonths(data, day) {
  const list = [];
  for (let month = FIRST; month <= LAST && month <= monthIn(day); month = moveMonth(month, 1)) {
    const { rows, payday } = monthOf(data, month);
    const some = rows.filter(({ now }) => now.gross > 0);
    const again = rows.filter(({ now }) => now.settle);
    if (some.length || again.length) {
      list.push({ month, payday, rows: some, again, ready: day >= payday || day > lastDay(month) });
    }
  }
  return list;
}

// ---- 2월 급여에 지난해 연말정산을 넣은 분들 [{ month, rows }]
// 2월분 급여를 3월에 주어도 연말정산은 2월 말일에 한 것으로 본다(소득세법 제134조 제2항). 그래서 급여와 다른 신고서에 적을 때가 있다
function yearEnds(data, day) {
  return Object.keys(data.months).filter(month => month.endsWith('-02') && month >= FIRST && month <= LAST && month <= monthIn(day)).sort()
    .map(month => ({ month, rows: monthOf(data, month).rows.filter(({ now }) => now.yearly) })).filter(x => x.rows.length);
}

function grouped(list, keyOf) {
  const groups = new Map();
  list.forEach(one => groups.set(keyOf(one), [...groups.get(keyOf(one)) ?? [], one]));
  return [...groups];
}

const isFree = ({ now }) => now.kind === 'free';
function sumsOf(rows, many) {
  return {
    many,
    gross: total(rows, x => x.now.gross),
    meal: total(rows, x => x.now.gross - x.now.taxed),
    tax: total(rows, x => x.now.out.tax),
    local: total(rows, x => x.now.out.local),
  };
}

// ---- 원천세와 지방소득세. 귀속연월과 지급연월이 모두 같은 것끼리 한 번에 낸다. 반년마다 내면 준 날로 묶는다
// 묶음은 { name, from 귀속연월, to 지급연월, list 급여가 있는 달들, quits 보낸 퇴직금들, ends 지난해 연말정산 }
function bundles(months, quits, ends, half) {
  if (half) {
    const names = new Set([...months.map(x => x.payday), ...quits.map(x => x.at), ...ends.map(x => lastDay(x.month))].map(halfOf));
    return [...names].map((name) => {
      const [from, to] = halfMonths(name);
      return { name, from, to, list: months.filter(x => halfOf(x.payday) === name), quits: quits.filter(x => halfOf(x.at) === name), ends: ends.filter(x => halfOf(lastDay(x.month)) === name) };
    });
  }
  const groups = months.map(x => ({ name: x.month, from: x.month, to: monthIn(x.payday), list: [x], quits: [], ends: [] }));
  ends.forEach((one) => {
    const { month } = one;
    const found = groups.find(x => x.from === month && x.to === month);
    found ? found.ends.push(one) : groups.push({ name: `${month}+${month}`, from: month, to: month, list: [], quits: [], ends: [one] });
  });
  quits.forEach((one) => {
    const [from, to] = [monthIn(one.person.last), monthIn(one.at)];
    const found = groups.find(x => x.from === from && x.to === to);
    found ? found.quits.push(one) : groups.push({ name: `${from}+${to}`, from, to, list: [], quits: [one], ends: [] });
  });
  return groups;
}

// 돌려준 세금을 어떻게 빼는지 묶음마다 차례로 셈해서 { 묶음의 name: 그 묶음의 것 } 으로 준다. of 는 'tax' 나 'local'
// 소득세는 달마다 뗀 것(A01)과 연말정산(A02, A04)을 더해서 0보다 작으면 돌려받을 것이 된다(A10). 지방소득세는 뗀 것을 모두 적고, 연말정산으로 돌려준 것은 따로 뺀다(가감세액)
// 퇴직금만 있는 묶음은 넘겨받지 않는다
// before 앞에서 넘어온 것, again 그것을 앞에서 이미 환급 신청했는지, back 이번에 돌려받게 된 것, due 낼 것, used 이번에 뺀 것, over 남은 것, asked 남은 것을 환급 신청하는지
function flows(jobs, of, asked) {
  let last = { over: 0, asked: false };
  return Object.fromEntries([...jobs].sort((a, b) => (`${a.to}${a.from}` < `${b.to}${b.from}` ? -1 : 1)).map(({ name, months, work, leave, year, quit, free }) => {
    const sum = list => total(list.filter(Boolean), x => x[of]);
    const net = sum(of === 'tax' ? [work, leave, year] : [leave, year]);
    const due = Math.max(0, net) + sum(of === 'tax' ? [quit, free] : [work, quit, free]);
    if (!months.length && !year) {
      return [name, { before: 0, again: false, back: 0, due, used: 0, over: 0, asked: false }];
    }
    const [before, back] = [last.over, Math.max(0, -net)];
    const pool = (last.asked ? 0 : before) + back;
    const used = Math.min(pool, due);
    const now = { before, again: last.asked, back, due, used, over: pool - used, asked: pool > used && asked[`${of}:${name}`] === true };
    last = now;
    return [name, now];
  }));
}

// work 는 근로소득(A01), leave 는 그만둔 분의 연말정산(A02), year 는 지난해 연말정산(A04), quit 는 퇴직소득(A22), free 는 사업소득(A25). 인원은 반년치면 A01 은 마지막 달의 사람 수, 나머지는 같은 분을 한 번만 센 수다
// tax 는 낼 돈이고, 0보다 작으면 다 빼지 못해서 남은 돈이다
function taxes(data, months, day) {
  const { half, people, asked = {} } = data;
  const quits = people.filter(({ last, quit: { sent } = {} }) => last && sent && sent.won > 0 && sent.at >= `${FIRST}-01`).map(person => ({ person, ...person.quit.sent }));
  const jobs = bundles(months, quits, yearEnds(data, day), half).map(({ name, from, to, list, quits, ends }) => {
    const pick = (test) => {
      const some = list.map(x => x.rows.filter(test)).filter(rows => rows.length);
      return some.length > 0 && { some, rows: some.flat() };
    };
    const [staff, free] = [pick(x => !isFree(x)), pick(isFree)];
    const leavers = list.flatMap(x => x.again);
    const stayers = ends.flatMap(x => x.rows);
    const again = (rows, key) => rows.length > 0 && { many: rows.length, gross: total(rows, x => x.now[key].gross), tax: total(rows, x => x.now[key].tax), local: total(rows, x => x.now[key].local) };
    return {
      name,
      due: tenth(to),
      ready: half ? day > lastDay(to) : list.length ? list[0].ready : ends.length ? day >= lastDay(to) : quits.every(x => x.at <= day),
      from,
      to,
      half,
      months: list.map(x => x.month),
      payday: list[0]?.payday,
      rows: list.flatMap(x => x.rows),
      quits,
      leavers,
      stayers,
      work: staff && { ...sumsOf(staff.rows, staff.some[staff.some.length - 1].length), plain: new Set(staff.rows.filter(x => x.now.kind === 'none').map(x => x.person)).size },
      leave: again(leavers, 'settle'),
      year: again(stayers, 'yearly'),
      quit: quits.length > 0 && { many: quits.length, gross: total(quits, x => x.won), tax: total(quits, x => x.tax), local: total(quits, x => x.local) },
      free: free && sumsOf(free.rows, new Set(free.rows.map(x => x.person)).size),
    };
  });
  const [tax, local] = ['tax', 'local'].map(of => flows(jobs, of, asked));
  return jobs.flatMap(({ name, ...job }) => {
    const parts = [job.work, job.quit, job.free].filter(Boolean);
    const make = (kind, { [name]: flow }, won) => ({ ...job, kind, key: `${kind}:${name}`, won, tax: flow.over ? -flow.over : flow.due - flow.used, flow });
    return [
      make('tax', tax, total([...parts, job.leave, job.year].filter(Boolean), x => x.gross)),
      ...local[name].due || local[name].back ? [make('local', local, total(parts, x => x.tax))] : [], // 뗀 것도 돌려준 것도 없으면 지방소득세는 신고할 것이 없다
    ];
  });
}

// ---- 간이지급명세서. 준 달마다 한 번이고, 한 분이 두 달치를 받았으면 달마다 한 줄씩 적는다
function slips(months, test, monthOfPay, kind, line) {
  return grouped(months.filter(x => x.rows.some(test)), monthOfPay).map(([to, list]) => {
    const lines = list.flatMap(({ month, rows }) => rows.filter(test).map(row => ({ person: row.person, month, now: row.now, ...line(row, month) })));
    return {
      kind,
      key: `${kind}:${to}`,
      due: end(to),
      ready: list.every(x => x.ready),
      to,
      old: kind === 'slip' && to < '2027-01', // 2026년에 준 급여는 반년치를 한 번에 낸다
      months: list.map(x => x.month),
      payday: list[0].payday,
      lines,
      many: new Set(lines.map(x => x.person)).size,
      won: total(lines, x => x.won),
      tax: total(lines, x => x.tax ?? 0),
    };
  });
}
const staffLine = ({ person: { first, last }, now }, month) => ({ won: now.taxed, from: later(first, `${month}-01`), to: last && last < lastDay(month) ? last : lastDay(month) });
const freeLine = ({ now }) => ({ won: now.gross, rate: now.rate, tax: now.out.tax, local: now.out.local });

// ---- 4대보험. 새로 온 분과 그만둔 분. 산재보험에는 모두 든다
// 떼지 않는 분과 프리랜서는 어디에 드는지 알 수 없어서 넣지 않는다
// 만 60세가 넘은 분은 국민연금에 들지 않는다. 65세가 넘어서 새로 온 분은 실업급여만 빠지므로 고용보험 신고는 그대로 한다(고용보험법 제10조)
const insured = ({ cut, off, age }) => (cut === 'all' ? ['pension', 'health', 'job'] : cut === 'job' ? ['job'] : []).filter(key => !off.includes(key) && (key !== 'pension' || age < 60));
const covers = ({ cut }) => cut === 'all' || cut === 'job';

function came(data, day) {
  return data.people.filter(({ first, terms }) => first >= `${FIRST}-01` && monthIn(first) <= LAST && covers(at(terms, monthIn(first)))).map((person) => {
    const month = monthIn(person.first);
    const terms = at(person.terms, month);
    const into = insured(terms);
    return {
      kind: 'came',
      key: `came:${person.id}`,
      due: into.includes('health') ? fortnight(person.first) : middle(month),
      rest: middle(month),
      ready: person.first <= day,
      person,
      into,
      age: terms.age,
      hours: terms.way === 'sum' ? 0 : total(terms.hours, x => x),
      won: reckon(data, person, month).told,
      tax: 0,
    };
  });
}

function gone(data, day) {
  return data.people.filter(({ last, terms }) => last >= `${FIRST}-01` && monthIn(last) <= LAST && covers(at(terms, monthIn(last)))).map((person) => {
    const { last, terms } = person;
    const { list, lack } = yearOf(data, person);
    const into = insured(at(terms, monthIn(last)));
    const lost = moveDay(last, 1);
    return {
      kind: 'gone',
      key: `gone:${person.id}`,
      due: into.includes('health') ? fortnight(lost) : middle(monthIn(last)),
      rest: middle(monthIn(last)),
      ready: last < day,
      person,
      into,
      lost,
      months: list.map(x => x.month),
      whole: !lack, // 그해에 준 것이 모두 여기에 있는지
      won: total(list, x => x.now.taxed),
      tax: 0,
    };
  });
}

// ---- 할 일을 모두 모은다. 내는 날이 빠른 것부터
// { key, kind, due 내는 날, ready 금액이 정해졌는지, won 과 tax 신고하는 금액, done 신고한 것으로 적은 { at, won, tax }, moved 그 뒤에 금액이 바뀌었는지, 그 밖에 종류마다 다른 것 }
const ORDER = ['tax', 'local', 'slip', 'free', 'came', 'gone'];

export function filings(data, day) {
  const months = paidMonths(data, day);
  return [
    ...taxes(data, months, day),
    ...slips(months, x => !isFree(x), ({ month, payday }) => countedIn(month, payday), 'slip', staffLine),
    ...slips(months, isFree, ({ payday }) => monthIn(payday), 'free', freeLine),
    ...came(data, day),
    ...gone(data, day),
  ].map((job) => {
    const done = data.reported[job.key];
    return { ...job, done, moved: Boolean(done) && (done.won !== job.won || done.tax !== job.tax) };
  }).sort((a, b) => (a.due === b.due ? ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) : a.due < b.due ? -1 : 1));
}

// 화면에 나눠 놓을 묶음. todo 는 지금 할 것(지난 지 한 달이 안 된 것까지), late 는 날짜가 오래 지난 것, soon 은 아직 금액이 정해지지 않은 것
export function sorted(list, day) {
  const left = list.filter(x => !x.done);
  const old = moveDay(day, -31);
  return {
    moved: list.filter(x => x.moved),
    todo: left.filter(x => x.ready && x.due >= old),
    late: left.filter(x => x.ready && x.due < old),
    soon: left.filter(x => !x.ready),
    done: list.filter(x => x.done && !x.moved),
  };
}
