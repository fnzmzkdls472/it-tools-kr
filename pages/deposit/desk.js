// 넣은 파일들이 통장인지 명단인지 가리고, 볼 시트와 기간을 정해 맞춘다. 화면과 시험이 함께 쓴다
import { SUFFIX, personLike } from '../mask/words.js';
import { bankOf, dateToday, dayOf } from './bank.js';
import { OURS as HEAD, lasts, listOf } from './list.js';
import { match, monthOf } from './match.js';
import { isChaff, isCommon, isFirm, keysOf, monthsIn, namesIn, plain, tidy } from './names.js';

export const OURS = '입금 확인'; // 여기서 받은 파일의 첫 시트. 다음 달에 넣으면 입금자 이름을 안다
const LONG = 35; // 이보다 긴 기간이면 마지막 달만 먼저 본다
const NEAR = 10; // 고른 달의 앞뒤로 이만큼까지는 이번 돈을 미리 보냈거나 늦게 보낸 것일 수 있다
const YOUNG = 10; // 달이 바뀌고 이만큼까지는 막 시작한 달로 본다
const DAY = 86400000;
const sum = list => list.reduce((n, x) => n + x, 0);
const unique = list => Array.from(new Set(list));
const two = n => String(n).padStart(2, '0');
const next = month => (month.slice(5) === '12' ? `${Number(month.slice(0, 4)) + 1}-01` : `${month.slice(0, 4)}-${two(Number(month.slice(5)) + 1)}`);
const daysIn = month => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
// 다음 달 것을 미리 받는 곳이 많다. start 가 21 이면 12월은 11월 21일부터 12월 20일까지다. 보통은 1
const back = month => (month.slice(5) === '01' ? `${Number(month.slice(0, 4)) - 1}-12` : `${month.slice(0, 4)}-${two(Number(month.slice(5)) - 1)}`);
const keyOf = (day, start) => (start > 1 && Number(day.slice(8)) >= start ? next(monthOf(day)) : monthOf(day));
const firstOf = (month, start) => (start > 1 ? `${back(month)}-${two(start)}` : `${month}-01`);
const lastOf = (month, start) => `${month}-${two(start > 1 ? start - 1 : daysIn(month))}`;
const gap = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5)) - Number(a.slice(5)); // 두 달 사이가 몇 달인지
const nth = (day, start) => (Date.parse(day) - Date.parse(firstOf(keyOf(day, start), start))) / DAY + 1; // 그 달의 며칠째인지

// ---- 시트 하나. picks 는 { bank: { 뜻: 칸 }, list: { 뜻: 칸 } }
const kept = new WeakMap(); // 같은 시트를 같은 물음으로 두 번 읽지 않는다
function once(sheet, key, make) {
  const book = kept.get(sheet) ?? new Map();
  kept.set(sheet, book);
  book.has(key) || book.set(key, make());
  return book.get(key);
}
// 고른 칸은 그 제목으로 다시 찾는다. 다른 달의 시트나 고쳐서 다시 넣은 파일에서는 자리가 옮겨 가 있다. 그 제목이 없으면 고르지 않은 것으로 본다
function fit({ rows }, picks = {}, titles = {}) {
  const top = rows.slice(0, 40);
  const wide = Math.max(0, ...top.map(x => x.length));
  return Object.fromEntries(Object.entries(picks).flatMap(([what, i]) => {
    const all = Array.from({ length: wide }, (_, c) => c).filter(c => !titles[what] || top.some(cells => tidy(cells[c]) === titles[what]));
    const at = i < 0 || all.includes(i) ? i : titles[what] && all.length === 1 ? all[0] : undefined;
    return at === undefined ? [] : [[what, at]];
  }));
}
// loose: 사람이 통장이라고 고른 것이라 날짜와 금액만 있어도 읽는다
function asBank(sheet, { picks: all, titles, role } = {}, names = new Set()) {
  const picks = fit(sheet, all?.bank, titles?.bank);
  return once(sheet, `bank ${JSON.stringify(picks)} ${role === 'bank'} ${Array.from(names).join()}`, () => bankOf(sheet, { picks, names, loose: role === 'bank' }));
}
// 엑셀에서 숨기거나 거른 줄은 보이는 명단이 아니다. 뺐다고 알리고, 함께 보자고 하면(file.all) 모두 읽는다. 통장의 줄은 숨겼어도 들어온 돈이라 빼지 않는다
function asList(sheet, { picks: some, titles, all = headOf(sheet) >= 0 } = {}, add, view) {
  const picks = fit(sheet, some?.list, titles?.list);
  return once(sheet, `list ${JSON.stringify(picks)} ${add} ${all} ${view}`, () => {
    const whole = () => listOf(sheet, { picks, sum: add, view });
    const hidden = new Set(sheet.hidden ?? []);
    if (!hidden.size) {
      return whole();
    }
    const table = all ? whole() : listOf({ rows: sheet.rows.map((cells, r) => (hidden.has(r) ? [] : cells)) }, { picks, sum: add, view });
    const n = Array.from(hidden).filter(r => r > (table?.head ?? -1) && sheet.rows[r]?.some(x => x !== '')).length;
    return table?.people.length ? { ...table, hidden: n, all } : whole();
  });
}

// 시트가 무엇인지. 잔액이 있으면 통장이고, 이름과 받을 돈이 있으면 명단이다
function kindOf(sheet, file) {
  const [bank, list] = [asBank(sheet, file), asList(sheet, file)];
  const has = what => list?.columns.some(x => x.what === what);
  const above = bank?.head >= 0 && list?.head >= 0 && list.head < bank.head && list.people.filter(x => x.at < bank.head && personLike(plain(x.name))).length < 3; // 거래내역 위에 적힌 '성명 | 보기회' 는 명단의 제목이 아니다
  const listed = list?.sure && !above && (has('due') || has('payer') || has('month'));
  const money = bank?.columns.filter(x => ['in', 'out', 'won', 'left'].includes(x.what)) ?? [];
  // '이름, 회비, 입금일, 입금액, 잔액' 처럼 나간 돈은 없고 받을 돈이 따로 적힌 것은 명단이다
  const owed = listed && !money.some(x => x.what === 'out') && list.columns.some(x => x.what === 'due' && !money.some(y => y.i === x.i));
  // 제목 줄이 명단인 표는 숫자가 어쩌다 이어져도 통장이 아니다. '날짜, 이름, 회비, 잔액' 처럼 잔액이라고 적고 그 숫자가 이어지는 것은 총무의 통장이다
  const left = money.find(x => x.what === 'left');
  const chance = bank?.head < 0 && listed && !/잔액|잔고|남은/.test(tidy(sheet.rows[list.head]?.[left?.i] ?? ''));
  if (bank?.sure && !owed && !chance) {
    return ['bank', 3];
  }
  // '날짜, 이름, 입금액, 잔액' 에서 받을 돈으로 읽은 칸이 통장의 잔액이나 입금액이면 통장이다
  const same = listed && !owed && bank?.head >= 0 && money.some(x => x.what === 'left') && !has('payer') && !has('month');
  return listed && !same ? ['list', 3] : bank ? ['bank', 2] : list ? ['list', list.sure ? 2 : 1] : ['', 0];
}
const isSeen = sheet => !/hidden/i.test(sheet.state ?? '') && sheet.rows.some(cells => cells.some(x => x !== ''));
const seen = file => file.sheets.map((sheet, i) => ({ sheet, i })).filter(x => isSeen(x.sheet));
// 여기서 받은 시트의 제목 줄. 시트 이름을 바꾸거나 CSV 로 저장해도 제목은 그대로다
function headOf(sheet) {
  return once(sheet, 'head', () => sheet.rows.slice(0, 20).findIndex(cells => HEAD.test(cells.map(tidy).join('|'))));
}
// 그 시트에서 가장 나중에 들어온 날. 비고에 적힌 계약 날짜는 보지 않는다
function lastDay(sheet) {
  const head = headOf(sheet);
  const at = head < 0 ? -1 : sheet.rows[head].findIndex(x => tidy(x) === '들어온 날');
  return at < 0 ? '' : sheet.rows.slice(head + 1).flatMap(x => String(x[at] ?? '').match(/20\d\d-\d\d-\d\d/g) ?? []).sort().pop() ?? '';
}
const isOurs = file => file.sheets.length > 0 && (headOf(file.sheets[0]) >= 0 || (file.sheets[0].name === OURS && Boolean(asList(file.sheets[0])?.columns.some(x => x.what === 'payer'))));
export function roleOf(file) {
  if (file.role) {
    return file.role;
  }
  const best = isOurs(file) ? ['list'] : seen(file).map(({ sheet }) => kindOf(sheet, file)).sort((a, b) => b[1] - a[1])[0];
  return best?.[0] || 'none';
}
// 통장과 명단을 한 파일의 두 시트에 적어 두신 것. 두 가지로 나누어 읽는다
export function halves(file) {
  const kinds = isOurs(file) ? [] : seen(file).map(({ sheet }) => kindOf(sheet, file)).filter(x => x[1] > 2).map(x => x[0]);
  return kinds.includes('bank') && kinds.includes('list') ? ['bank', 'list'] : [];
}

// ---- 시트 이름에 적힌 해와 달: '12월', '26년 12월', '2026.12', '2612', '2026년'. 적히지 않은 것은 0. '101' 이나 '10-1', '1월반' 은 방이나 반이라 달이 아니다
const MONTHS = [/(?:^|\D)(?:(20\d\d|2\d)[년.\-_]?)?(1[0-2]|0?[1-9])월(?!반|생|개강|입학|입회)/, /^(20\d\d|2\d)[년.\-_](1[0-2]|0?[1-9])(?!\d)/, /^(20\d\d|2\d)(1[0-2]|0[1-9])(?!\d)/, /(?:^|\D)(20\d\d|2\d(?=년))년?도?(?!\d|년?도?(?:학년|학번|생|입사|가입|졸업))()/];
function monthIn(name) {
  const text = name.normalize('NFKC').replace(/['’](?=2\d(?!\d))/, '20').replace(/[\s'’]/g, ''); // '25 는 2025년이다
  const [, y = '', m] = MONTHS.map(shape => shape.exec(text)).find(Boolean) ?? [];
  return m === undefined ? undefined : [y && Number(y.length === 2 ? `20${y}` : y), Number(m)].map(Number);
}
// 고른 달에서 몇 달 앞의 시트인지. 고른 달의 것이면 0, 뒤의 것이면 아주 멀다
function monthsAgo([year, month], key) {
  const [y, m] = key.split('-').map(Number);
  const n = year ? (y - year) * 12 + (month && m - month) : (m - month + 12) % 12;
  return n < 0 ? 1000 - n : n;
}
// 이름에 달이 적힌 것들과, 그 가운데 같은 분들이 되풀이되면 볼 달에 가장 가까운 것
const said = name => [/이번\s*달|당월|금월/, /지난\s*달|저번\s*달|전월/].findIndex(x => x.test(name)); // 이번 달이면 0, 지난달이면 1
// 여러 달을 묶은 이름의 처음 달과 끝 달: '상반기', '3분기', '2학기', '7~12월'
const TERM = /([상하])반기|([1-4])\s*분기|([12])\s*학기|(?:^|\D)(1[0-2]|0?[1-9])\s*월?\s*[~∼〜–-]\s*(1[0-2]|0?[1-9])\s*월/;
function termOf(name) {
  const [, half, quarter, semester, from, to] = TERM.exec(name.normalize('NFKC')) ?? [];
  return half ? { 상: [1, 6], 하: [7, 12] }[half] : quarter ? [quarter * 3 - 2, quarter * 3] : semester ? { 1: [3, 8], 2: [9, 2] }[semester] : from ? [Number(from), Number(to)] : undefined;
}
// 볼 달(last)이 들었으면 그 달의 것, 아니면 그 끝 달의 것으로 본다
function termIn(name, last) {
  const [from, to] = termOf(name) ?? [];
  const [, long, short] = /(20\d\d)(?!\d)|(?:^|\D)(2\d)\s*년/.exec(name) ?? [];
  const [year, month] = [Number(long ?? (short ? `20${short}` : 0)), Number(last.slice(5))];
  const end = (from <= to ? month >= from && month <= to : month >= from || month <= to) ? month : to;
  return from ? [year && year + (end < from ? 1 : 0), end] : undefined; // '2026년 2학기' 의 2월은 2027년이다
}
function byMonth(list, { nameOf, namesOf, last, bare = false, look, ago = 0 }) {
  const dated = list.map(x => ({ x, when: bare ? [0, Number(nameOf(x))] : said(nameOf(x)) >= 0 ? [0, (Number(last.slice(5)) + 11 - said(nameOf(x))) % 12 + 1] : termIn(nameOf(x), last) ?? monthIn(nameOf(x)) })).filter(x => x.when);
  // '1월' ~ '12월' 시트에서 볼 달의 뒤, 아직 오지 않은 달의 시트에 낸 것이 적혀 있거나 사람과 금액이 서로 다르면 지난해 파일이다. 미리 복사해 둔 시트는 서로 같다
  const month = Number(last.slice(5));
  const ahead = x => (x.when[1] - month + 12) % 12; // 볼 달보다 몇 달 뒤의 것인지
  const downs = dated.slice(1).filter((x, i) => (dated[i].when[1] - x.when[1] + 12) % 12 === 1).length;
  const order = downs * 2 > dated.length ? dated.slice().reverse() : dated; // 새 달을 맨 앞에 두는 파일
  const at = look ? order.findIndex(x => !x.when[0] && x.when[1] === month) : -1;
  const later = at < 0 ? [] : order.slice(at + 1).filter(x => !x.when[0] && ahead(x) > 0);
  const far = later.filter(x => ahead(x) > ago + 5);
  if (far.length && (far.some(x => look(x.x).paid) || new Set(later.map(x => look(x.x).all)).size > 1)) {
    order[at].when = [Number(last.slice(0, 4)) - 1, month];
  }
  if (new Set(dated.map(x => x.when.join())).size < 2) {
    return { dated: [] };
  }
  const near = Math.min(...dated.map(x => monthsAgo(x.when, last)));
  const [now, others] = [true, false].map(yes => dated.filter(x => (monthsAgo(x.when, last) === near) === yes).map(x => x.x));
  const had = new Set(others.flatMap(namesOf));
  const mine = unique(now.flatMap(namesOf));
  return { dated, near: mine.filter(x => had.has(x)).length > mine.length * 0.2 ? now : undefined };
}
// 열에 아홉이 이미 읽은 시트에 있으면 옮겨 적은 것이다. '전체' 와 반마다 나눈 시트, '명단 (2)'
function fresh(list, keys, share = 0.1, rank = (_, all) => all.length, isOther = () => false) {
  const some = list.map(x => ({ x, all: unique(keys(x)) }));
  const had = new Set();
  const read = [];
  const good = some.slice().sort((a, b) => rank(b.x, b.all) - rank(a.x, a.all)).filter(({ x, all }) => {
    const more = all.filter(y => !had.has(y)).length > all.length * share || isOther(x, read);
    more && read.push(x) && all.forEach(y => had.add(y));
    return more;
  }).map(({ x }) => x);
  return good.length ? list.filter(x => good.includes(x)) : list.slice(0, 1);
}
const ASIDE = /퇴원|휴원|퇴회|휴회|탈퇴|탈회|퇴소|퇴실|해지|취소|환불|반품|지출|경비|매입|^(?:강사|상담|대기)/; // 받을 분의 명단이 아닌 시트
const SUMMARY = /집계|합계|총계|요약|통계|누계|결산|정산|연간|실적/; // 다른 시트를 더해 놓은 것
const ROSTER = /명단|명부|회원|원생|학생|수강생|고객|입주|세입|전체|목록|대장|장부|sheet|시트/i; // 모두가 적힌 시트의 이름
// 읽을 시트들. 반마다 나눈 시트는 모두 읽고, 달마다 나눈 시트는 볼 달(months)의 것만 읽는다. had: 이미 다른 시트에서 읽은 이름들
export function sheetsOf(file, months = [], today = dateToday()) {
  const role = roleOf(file);
  const all = seen(file);
  if (Number.isInteger(file.sheet)) {
    return all.filter(x => x.i === file.sheet);
  }
  const sure = all.filter(({ sheet }) => kindOf(sheet, file)[0] === role);
  const same = sure.length || !file.role ? sure : all.filter(({ sheet }) => (role === 'bank' ? asBank : asList)(sheet, file));
  if (same.length < 2 || isOurs(file)) { // 받은 시트를 달마다 한 파일에 모아 두었으면 가장 나중 것
    return same.map(x => ({ x, day: isOurs(file) ? lastDay(x.sheet) : '' })).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 1).map(x => x.x);
  }
  if (role === 'bank') { // 겹치는 줄은 depositsOf 가 한 번만 센다. 이름만 고쳐 옮겨 적은 시트는 읽지 않는다
    const linesOf = ({ sheet }) => asBank(sheet, file).lines;
    return fresh(same, x => linesOf(x).map(y => `${y.day} ${y.time || y.name} ${y.won}`), same.every(x => linesOf(x).every(y => y.time && y.left !== undefined)) ? 0 : 0.1);
  }
  const table = ({ sheet }) => asList(sheet, file);
  const namesOf = x => table(x).people.map(y => plain(y.name));
  const [, long, short] = /(20\d\d)(?!\s*학년|\d)|(?:^|\D)(2\d)년(?!생)/.exec(file.name) ?? [];
  const year = long ?? (short && `20${short}`);
  const nameOf = x => (year && /^\s*(?:\d{1,2}\s*월|[상하]반기|[1-4]\s*분기|[12]\s*학기|\d{1,2}\s*[~-]\s*\d{1,2}\s*월)/.test(x.sheet.name) ? `${year}년 ${x.sheet.name}` : x.sheet.name); // '2026년 회비.xlsx' 의 '1월' 시트는 2027년 1월 것이 아니다
  // 제목 줄을 아는 시트가 있으면, 제목을 모르고 사람이나 가게 이름도 거의 없는 시트(지출, 상품, 집계)는 명단이 아니다. 반마다 제목이 다른 시트는 읽는다
  const isCost = x => /^(?:내용|내역|항목|적요|사용처|지출|비목)/.test(tidy(table(x).columns.find(y => y.what === 'name')?.name)); // '내용, 금액' 은 쓴 돈이다
  const known = x => table(x).sure || (!isCost(x) && namesOf(x).filter(y => personLike(y) || SUFFIX.test(y)).length > namesOf(x).length / 2);
  const some = same.some(x => table(x).sure) ? same.filter(known) : same;
  const main = some.filter(x => !ASIDE.test(nameOf(x)));
  const whole = main.filter(x => !/미납|미수/.test(nameOf(x))); // '회원명단' 에서 옮겨 적은 '12월 미납' 은 읽지 않고, '완납' 과 '미납' 으로 나눈 것은 모두 읽는다
  const members = new Set(whole.flatMap(namesOf));
  const every = !main.length ? some : !whole.length ? main : main.filter(x => whole.includes(x) || namesOf(x).filter(y => !members.has(y)).length > namesOf(x).length / 2);
  const last = months[months.length - 1] ?? today.slice(0, 7); // 통장을 아직 넣지 않았으면 이번 달
  const isPriced = x => table(x).people.some(y => y.due);
  const bare = every.every(x => /^(?:1[0-2]|0?[1-9])$/.test(nameOf(x).trim())); // '1', '2', '3' 은 달일 수도 반일 수도 있다
  const look = x => ({ // 낸 돈이 적힌 시트인지와, 그 시트의 사람과 금액
    paid: table(x).fee || table(x).columns.some(y => ['got', 'mark'].includes(y.what) && x.sheet.rows.slice(table(x).head + 1).filter(cells => tidy(cells[y.i])).length * 2 > table(x).people.length),
    all: table(x).people.map(y => `${plain(y.name)} ${y.due}`).join(),
  });
  const { dated, near } = byMonth(every, { nameOf, namesOf, last, bare, look, ago: Math.max(0, gap(last, today.slice(0, 7))) });
  const isTerm = near?.every(x => termOf(nameOf(x)));
  if (near && (!isTerm || near.some(isPriced) || !every.some(isPriced))) { // 달마다 같은 분들이 되풀이된다. 아직 아무것도 적지 않은 '하반기' 는 금액을 몰라 앞의 것을 읽는다
    return fresh(near, namesOf).map(x => ({ ...x, split: !isTerm }));
  }
  // 이름으로는 몰라도 시트마다 여러 달의 칸이 있고 같은 분들이 되풀이되면 볼 달의 칸이 있는 시트만 읽는다
  const monthsOn = x => unique(table(x).columns.flatMap(y => monthsIn(y.name)));
  const having = every.filter(x => monthsOn(x).length > 2 && monthsOn(x).includes(Number(last.slice(5))) && (isPriced(x) || !every.some(isPriced)));
  const here = new Set(having.flatMap(namesOf));
  const payers = every.filter(x => having.includes(x) || monthsOn(x).length < 3 || namesOf(x).filter(y => here.has(y)).length < namesOf(x).length / 2);
  // 달마다 다른 분들의 주문이면 고른 달들의 것을 읽는다. '11월 신규' 는 달마다 새로 온 분들이라 모두 낸다
  const rest = unique(payers.map(x => nameOf(x).replace(/[\s\d.\-_'년월]/g, '')));
  const chosen = dated.filter(x => months.some(key => monthsAgo(x.when, key) === 0)).map(x => x.x);
  if (chosen.length && !bare && dated.length === payers.length && rest.length === 1 && !/신규|신입|새|가입|등록|입학|입회|개강|시작/.test(rest[0])) {
    return chosen;
  }
  const cover = payers.find(x => /전체|총원|(?:통합|종합)(?!\s*반)/.test(nameOf(x)));
  if (cover) { // '전체' 와 반마다 나눈 시트. 반에만 적힌 분은 더하고, 전체에 있는 분은 두 번 읽지 않는다
    const had = new Set(namesOf(cover));
    return payers.filter(x => x === cover || namesOf(x).some(y => !had.has(y))).map(x => (x === cover ? x : { ...x, had }));
  }
  // 이름이 겹쳐도 겹치는 분들의 금액이 거의 다르면(isTwin 과 같은 몫) 옮겨 적은 것이 아니라 다른 과목이나 특강이다. 보호자나 전화가 다르면 이름만 같은 다른 분이다
  const paid = (list, x) => list.filter(y => table(y).title === table(x).title).flatMap(y => table(y).people).filter(y => y.due); // '수강료' 끼리만 견준다
  const apart = (a, b) => (a.phone && b.phone && a.phone !== b.phone) || (a.names.length && b.names.length && !a.names.some(z => b.names.includes(z)));
  const isOther = (x, read) => {
    const [had, rest] = [paid(read, x), paid(payers.filter(y => y !== x && !read.includes(y)), x)];
    const at = (list, one) => list.filter(y => plain(y.name) === plain(one.name));
    const both = paid([x], x).filter(y => at(had, y).length);
    // 이미 읽은 시트와 금액이 같거나, 한쪽이 다른 쪽들을 더한 금액이면 같은 것이다
    const same = both.filter((y) => {
      const [mine, others] = [at(had, y), at(rest, y)];
      return mine.some(z => !apart(y, z) && (z.due === y.due || z.due === y.due + sum(others.map(w => w.due)))) || (mine.length > 1 && sum(mine.map(z => z.due)) === y.due);
    });
    return both.length > 0 && same.length <= both.length * 0.7;
  };
  const hasDue = x => isPriced(x) && !table(x).dated; // '날짜, 이름, 금액' 은 낸 돈을 적은 것일 수 있다
  const good = fresh(payers, namesOf, 0.1, (x, names) => names.length * (hasDue(x) ? 1.25 : 1) + (isPriced(x) ? 0.5 : 0), isOther); // 금액이 적힌 시트가 사람이 조금 적더라도 먼저다
  const had = new Set(good.filter(hasDue).flatMap(namesOf));
  const stem = x => plain(x.sheet.name).replace(/\d|sheet|시트|사본|복사본?|백업|최종|수정|이전|예전/g, '');
  const isCopy = (a, b) => stem(a).includes(stem(b)) || stem(b).includes(stem(a)) || isTwin(...[a, b].map(x => ({ tables: [{ table: table(x) }] })));
  // 같은 분들이라도 받을 돈의 이름이 다른 '월세' 와 '관리비' 시트는 따로 받을 돈이다. '명단' 옆의 '교재비' 나 '송년회' 는 아니다
  const isMore = x => hasDue(x) && ![x, ...good].some(y => ROSTER.test(nameOf(y)) || SUMMARY.test(nameOf(y))) && !good.some(y => table(y).title === table(x).title || isCopy(x, y));
  return payers.flatMap((x) => {
    if (had.size && !hasDue(x)) { // '회비' 시트가 있으면 '회원명단' 에서는 거기에 없는 분만 더 읽는다
      return namesOf(x).some(y => !had.has(y)) ? [{ ...x, had }] : [];
    }
    return good.includes(x) || isMore(x) ? [x] : [];
  });
}

// ---- 명단. 여기서 받은 파일은 이번 명단이 따로 있으면 입금자 이름만 빌려 쓴다
const peopleIn = x => x.tables.flatMap(y => y.table.people.filter(z => !y.had?.has(plain(z.name))));
// 같은 명단을 고쳐서 다시 넣은 것인지. 이름이 많이 겹치고, 겹치는 분들의 금액도 같다. 수학반과 영어반을 함께 다니는 분들은 금액이 다르거나 겹치는 분이 적다
function isTwin(one, other) {
  const [few, many] = [one, other].map(peopleIn).sort((a, b) => a.length - b.length);
  const dues = new Map(many.map(x => [plain(x.name), x.due]));
  const both = few.filter(x => dues.has(plain(x.name)));
  const equal = both.filter(x => !x.due || !dues.get(plain(x.name)) || x.due === dues.get(plain(x.name)));
  return both.length > few.length * 0.6 && equal.length > both.length * 0.7;
}
const areBills = x => x.tables.length > 0 && x.tables.every(y => y.table.dated); // 줄마다 날짜와 금액이 적힌 계산서나 주문
function listsIn(lists, last) {
  const mine = lists.filter(x => !isOurs(x.file));
  const namesOf = x => peopleIn(x).map(z => plain(z.name));
  if (!mine.length) { // 이번 명단이 없으면 지난번 파일이 명단이다. 같은 분들의 것이 여럿이면 가장 나중 것만
    const when = ({ tables }) => Math.max(0, ...tables.map(x => Number(lastDay(x.sheet).replace(/-/g, ''))));
    return fresh(lists, namesOf, 0.5, when);
  }
  if (mine.length > 1 && mine.every(areBills)) { // 달마다 끊은 계산서는 모두 받을 돈이다. 똑같은 줄뿐인 파일만 뺀다
    return fresh(mine, x => peopleIn(x).map(z => `${plain(z.name)} ${z.due} ${z.day}`));
  }
  const { near } = byMonth(mine, { nameOf: x => x.file.name.replace(/\.[a-z]+$/i, ''), namesOf, last });
  if (near) { // '11월 명단' 과 '12월 명단'
    near.forEach(x => (x.split = true));
    return near;
  }
  // 나중에 넣은 것을 쓴다. 이름만 적힌 명단과 금액까지 적힌 명단이면 금액이 적힌 것을 쓴다
  const paid = x => Number(peopleIn(x).some(z => z.due));
  const order = mine.map((x, i) => ({ x, i })).sort((a, b) => paid(b.x) - paid(a.x) || b.i - a.i).map(x => x.x);
  const good = order.reduce((all, x) => (all.some(y => isTwin(x, y)) ? all : [...all, x]), []);
  return mine.filter(x => good.includes(x));
}
// 여러 파일의 계산서에서 같은 곳의 것을 더한다. 전화나 호수가 다르면 다른 분이다
function merged(rows) {
  const all = new Map();
  rows.forEach((x) => {
    const key = `${plain(x.name)} ${x.phone || x.unit}`;
    all.set(key, [...all.get(key) ?? [], x]);
  });
  const both = (list, key) => unique(list.flatMap(x => x[key] ?? []));
  return Array.from(all.values(), list => (list.length < 2 ? list[0] : { ...list[0], due: sum(list.map(x => x.due)), free: list.every(x => x.free), told: list.every(x => x.told) ? list[0].told : '', names: both(list, 'names'), phones: both(list, 'phones'), lines: sum(list.map(x => x.lines ?? 1)) }));
}
function peopleOf(files, { months, sum: add, due, today, start }) {
  const view = months.length ? [months[months.length - 1], Math.max(0, gap(months[months.length - 1], keyOf(today, start)))] : undefined; // 달마다 칸이 묶인 장부에서 볼 달
  const lists = files.filter(x => roleOf(x) === 'list').map(file => ({ file, tables: sheetsOf(file, months, today).map(({ sheet, i, had, split }) => ({ i, sheet, had, split, table: asList(sheet, file, add, view) })).filter(x => x.table).map(x => ({ ...x, split: x.split || Boolean(x.table.basis) })) }));
  const some = lists.length > 1 ? listsIn(lists, months[months.length - 1] ?? today.slice(0, 7)) : lists;
  // 줄이 밀려도 고른 것이 남도록, 사람은 파일과 시트와 이름으로 가린다. 이름이 같은 분이 있으면 함께 적힌 것까지 본다
  const rows = some.flatMap(({ file, tables }) => tables.flatMap(({ i, table, sheet, had }) => {
    const list = table.people.filter(x => !had?.has(plain(x.name)));
    const times = new Map();
    const tally = key => times.set(key, (times.get(key) ?? 0) + 1).get(key);
    list.forEach(x => tally(plain(x.name)));
    return list.map((x) => {
      const name = plain(x.name);
      const key = `${file.id}/${i}/${name}/${times.get(name) > 1 ? [x.group, x.unit, x.phone, x.names, x.due].join('|') : ''}/`;
      return { ...x, when: monthIn(sheet.name) ?? monthIn(file.name), in: x.group, group: x.group || (tables.length > 1 ? sheet.name : ''), key: `${key}${tally(key)}` };
    });
  }));
  const people = some.length > 1 && some.every(areBills) ? merged(rows) : rows;
  // 지난번 파일에서 이름이 같은 분이 한 분뿐이면 그분의 입금자 이름을 붙인다. 입금자 이름이 적힌 다른 명단도 마찬가지고, 파일이 여럿이면 하나씩 본다
  const others = lists.filter(x => !some.includes(x));
  others.map(peopleIn).forEach(old => old.filter(x => x.names.length).forEach((one) => {
    const name = plain(one.name);
    const like = [old, people].map(list => list.filter(x => plain(x.name) === name));
    const alone = [x => x, ...['phone', 'unit'].filter(key => one[key]).map(key => x => x[key] === one[key])].map(same => like.map(list => list.filter(same))).find(x => x.every(y => y.length === 1)); // 이름이 같은 분이 여럿이면 전화나 호수로 가린다
    if (alone) {
      const [now] = alone[1];
      now.names = unique([...now.names, ...one.names]);
    }
  }));
  // 읽은 시트에 금액이 하나도 없는데 같은 파일의 다른 시트에 이름마다 금액이 하나씩 적혀 있으면 빌린다('12월' 시트에는 납부 여부만, '회원명단' 에 회비)
  some.filter(({ file, tables }) => !Number.isInteger(file.sheet) && !isOurs(file) && tables.every(x => x.table.people.every(y => !y.due && !y.free))).forEach(({ file, tables }) => {
    const mine = people.filter(x => x.key.startsWith(`${file.id}/`));
    const spare = seen(file).filter(x => !tables.some(y => y.i === x.i) && !ASIDE.test(x.sheet.name) && !/미납|미수/.test(x.sheet.name) && kindOf(x.sheet, file)[0] === 'list').flatMap(x => asList(x.sheet, file, add, view).people).filter(x => x.due);
    const found = mine.map(x => unique(spare.filter(y => plain(y.name) === plain(x.name)).map(y => y.due)));
    found.filter(x => x.length === 1).length >= mine.length * 0.9 && mine.forEach((x, i) => found[i].length === 1 && ([x.due] = found[i]));
  });
  people.forEach((x) => { // 금액이 없는 신청 명단에 수량이 있으면 그만큼 곱한다
    x.lent = !x.due && !x.free && due > 0;
    x.times = x.lent ? x.count ?? 1 : 1;
    x.due || x.free || (x.due = due * x.times);
  });
  // 보일 이름. 똑같이 보이는 분이 있으면 전화 끝자리나 함께 적힌 이름, 그것으로도 모르면 명단에서 몇째인지까지 적는다
  const looks = new Map();
  people.forEach((x) => {
    x.label = [x.name, x.group || x.unit].filter(Boolean).join(' ');
    looks.set(x.label, [...looks.get(x.label) ?? [], x]);
  });
  looks.forEach((list, label) => {
    const way = [x => x.phone && ` ${x.phone.slice(-4)}`, x => x.names.length > 0 && `(${x.names.join(', ')})`].find(f => list.every(f) && new Set(list.map(f)).size === list.length) ?? (x => `(명단에서 ${list.indexOf(x) + 1}번째)`);
    list.length > 1 && list.forEach(x => (x.label = `${label}${way(x)}`));
  });
  const have = people.map(x => plain(x.name));
  const both = new Set(have);
  const only = one => !both.has(plain(one.name)) && !have.some(x => x.includes(plain(one.name)) || plain(one.name).includes(x));
  return { lists, used: some, people, away: some.flatMap(x => x.tables.flatMap(y => y.table.away.map(z => z.name))), lent: others.map(x => ({ file: x.file, ours: isOurs(x.file), left: isOurs(x.file) ? peopleIn(x).filter(only).map(y => y.name) : [] })) };
}

// 고쳐서 다시 넣은 통장인지. 기간이 같고 입금의 절반 넘게가 같은 줄이다. 이름이 같아도 다른 계좌나 다른 달의 것이면 겹치지 않는다
export function isEdited(one, other) {
  const [a, b] = [one, other].map(x => depositsOf([x], 1, dateToday()));
  const had = new Set(a.all.map(x => x.at));
  return a.from === b.from && a.until === b.until && b.all.filter(x => had.has(x.at)).length * 2 > Math.max(a.all.length, b.all.length);
}
// ---- 통장. 기간이 겹치는 파일을 두 번 넣어도 같은 입금은 한 번만 센다
function depositsOf(files, start, today, names) {
  const banks = files.filter(x => roleOf(x) === 'bank').map(file => ({ file, tables: sheetsOf(file).map(({ sheet, i }) => ({ i, sheet, table: asBank(sheet, file, names) })).filter(x => x.table) }));
  const [all, twice, had] = [[], [], new Map()];
  banks.forEach(({ tables }) => tables.forEach(({ table }) => {
    const mine = new Map(); // 같은 파일 안에 똑같은 줄이 둘이면 정말 두 번 들어온 것이다
    table.lines.forEach((line) => {
      const key = [line.day, line.time, line.won, line.time && line.left !== undefined ? '' : line.name, line.left].join('|'); // 시각과 잔액까지 같으면 같은 줄이다. 파일마다 보낸 분을 다른 칸에서 읽었을 수도 있다
      mine.set(key, (mine.get(key) ?? 0) + 1);
      mine.get(key) > (had.get(key) ?? 0) ? all.push({ ...line, month: keyOf(line.day, start), at: `${key}/${mine.get(key)}` }) : twice.push(line);
    });
    mine.forEach((n, key) => had.set(key, Math.max(n, had.get(key) ?? 0)));
  }));
  const tables = banks.flatMap(x => x.tables.map(y => y.table));
  const until = tables.map(x => x.until).sort().pop() ?? '';
  return { banks, all, twice: twice.length, from: tables.map(x => x.from).filter(Boolean).sort()[0] ?? '', until: until > today ? [today, ...all.map(x => x.day)].sort().pop() : until }; // 이달 말까지로 받아도 오늘까지의 것이다
}
// 들어온 돈이 있는 달과, 통장이 첫날부터 보여 주는데 아무도 보내지 않은 달. 오지 않은 달은 넣지 않는다
function monthsOf({ all, banks }, today, start) {
  const paid = unique(all.map(x => x.month)).sort();
  const covered = banks.flatMap(x => x.tables.map(y => y.table)).filter(x => x.from && x.until).flatMap(({ from, until }) => {
    const list = [];
    for (let key = keyOf(from, start); key <= keyOf(until, start) && list.length < 60; key = next(key)) {
      list.push(key);
    }
    return list.filter(x => firstOf(x, start) >= from && x >= (paid[0] ?? '') && x <= keyOf(today, start));
  });
  return unique([...paid, ...covered]).sort().map((key) => {
    const mine = all.filter(x => x.month === key);
    return { key, count: mine.length, won: sum(mine.map(x => x.won)) };
  });
}
// 달이 바뀐 지 며칠 안 되어 몇 분만 보낸 달. 지난달에도 이맘때까지 보낸 분이 적었다면 아직 낼 때가 아니다
function isYoung({ all, until }, months, start) {
  const [before, last] = months.slice(-2);
  const day = until && nth(until, start);
  const early = all.filter(x => last && x.month === before.key && nth(x.day, start) <= day).length;
  return Boolean(last) && keyOf(until, start) === last.key && day <= YOUNG && last.count <= before.count / 3 && early <= before.count / 3;
}
// 한 달 남짓한 통장이 두 달에 걸쳐 있을 때. 한 번씩만 낸 것이 맞는지, 두 달 치를 내야 하는지. 낸 지 한 달이 지났는데 또 내지 않은 분과 두 번 낸 분이 절반을 넘으면 두 달 치다
function isTwice(people, deposits, { until }) {
  const got = match(people, deposits, { monthly: true, months: 2 }).people;
  const paid = got.filter((x, p) => people[p].due && x.got >= people[p].due);
  const later = day => `${next(day.slice(0, 7))}-${two(Math.min(Number(day.slice(8)), daysIn(next(day.slice(0, 7)))))}`;
  const many = paid.filter(x => x.got * 2 >= x.want * 2 || later(x.days.slice().sort().pop()) <= until);
  return many.length > paid.length / 2;
}

// files: [{ id, name, sheets: [{ name, state, rows }], role, sheet, picks }]
// answers: { 보낸 이름: { who: [사람의 key…], done } }. span: 볼 달들, start: 한 달을 며칠부터 세는지, monthly: 받을 돈이 한 달 치인지, due: 금액이 없는 분이 낼 돈, sum: 같은 이름을 더할지
export function reckon({ files, answers = {}, span: asked, start = 1, monthly, due = 0, sum: add, today = dateToday() }) {
  const first = depositsOf(files, start, today); // 볼 달을 알아야 달마다 나눈 명단에서 시트를 고른다
  const months = monthsOf(first, today, start);
  const stay = asked?.filter(x => months.some(y => y.key === x));
  const span = stay?.length ? stay : undefined; // 통장을 빼면 그 달이 없어진다. 남은 달이 없으면 다시 정한다
  const far = first.from && first.until ? (Date.parse(first.until) - Date.parse(first.from)) / DAY > LONG : false;
  // 지난달 첫날부터 받은 통장은 35일이 안 되어도 지난달 한 달과 이번 달 며칠이다. 기간이 적히지 않은 파일은 첫 거래가 2일이나 3일일 수 있다
  const isWhole = () => keyOf(first.from, start) < keyOf(first.until, start) && (nth(first.from, start) < 2 || (nth(first.from, start) < 4 && nth(first.until, start) > nth(first.from, start)));
  const wide = far || Boolean(first.from && first.until && isWhole());
  const open = months.filter((x, i) => x.count || i < months.length - 1 || x.key < keyOf(first.until, start) || nth(first.until, start) >= YOUNG).map(x => x.key); // 막 시작해서 아직 아무도 보내지 않은 달은 고를 수만 있게 한다
  const young = isYoung(first, months.filter(x => open.includes(x.key)), start);
  const some = (span ?? (wide ? open.slice(-1) : open)).filter(x => months.some(y => y.key === x));
  const most = Math.max(0, ...months.filter(x => some.includes(x.key)).map(x => x.count));
  const main = (!span && young ? open.slice(0, -1) : some.filter(x => months.find(y => y.key === x).count >= most / 3)).pop() ?? (first.until && keyOf(first.until, start)); // 새해 첫날 한 분이 보냈다고 1월 시트를 읽지 않는다
  const { lists, used, people, away, lent } = peopleOf(files, { months: main ? [...some.filter(x => x < main), main] : [], sum: add, due, today, start });
  const names = new Set(people.flatMap(x => [x.name, ...x.names]).flatMap((x) => {
    const { all, main: short, full } = keysOf(x);
    return [all, short, full];
  }));
  const tables = used.flatMap(x => x.tables);
  const { banks, all, twice, from, until } = names.size ? depositsOf(files, start, today, names) : first;
  const inside = keys => all.filter(x => keys.includes(x.month)).sort((a, b) => `${a.day} ${a.time}`.localeCompare(`${b.day} ${b.time}`));
  // 제목이 '금액' 뿐이거나 이름만 적은 명단이면 들어온 돈을 보고 안다. 낸 분의, 또는 마지막 달에 낸 분의 절반 넘게가 같은 만큼을 두 달 넘게 냈으면 다달이 내는 돈이다
  const isAgain = () => {
    const paid = match(people, inside(open), { monthly: true, months: open.length }).people.map((x, p) => Array.from(x.months).filter(y => y[1] >= Math.max(1, people[p].due)).map(y => y[0])).filter(x => x.length);
    const isMost = list => (n => n > 1 && n > list.length / 2)(list.filter(x => x.length > 1).length); // 한 분이 실수로 두 번 보낸 것으로는 정하지 않는다
    return isMost(paid) || isMost(paid.filter(x => x.includes(open[open.length - 1])));
  };
  const often = tables.some(x => x.table.each) || (open.length > 1 && tables.length > 0 && tables.every(x => x.table.each === undefined) && isAgain());
  // 한 번 내는 돈이면 주문한 달부터 모두 보는 것과 마지막 달만 보는 것 가운데 금액이 맞는 분이 더 많은 쪽. 고른 것(answers)은 넣지 않아 고르는 동안 바뀌지 않는다
  const heads = tables.flatMap(x => x.table.columns.filter(y => ['due', 'month'].includes(y.what)).flatMap(y => monthsIn(y.name)));
  const named = !span && wide && often && new Set(heads).size === 1 ? open.filter(key => Number(key.slice(5)) === heads[0]) : []; // 받을 돈의 제목이 '11월 회비' 이면 11월을 본다
  const bare = !people.some(x => x.due); // 이름만 적은 명단. 금액이 맞는지로는 가릴 수 없다
  const shut = young && !tables.some(x => x.table.each === false) ? open.slice(0, -1) : open; // 막 시작한 달은 한 번 내는 돈이 분명할 때만 함께 본다
  const usual = named.length ? named : span || !wide ? some : bare && !often ? shut : young ? [main] : some;
  const since = people.map(x => x.day).filter(Boolean).map(x => keyOf(x, start)).sort()[0] ?? '';
  const long = shut.filter(x => x >= since);
  const fits = keys => match(people, inside(keys)).people.filter(x => x.state === 'ok').length;
  const both = !span && wide && !often && long.length > 1 && fits(long) > fits(usual) ? long : usual;
  const split = used.some(x => x.split || x.tables.some(y => y.split));
  const isBoth = () => { // 두 달 모두 보낸 분이 절반을 넘는지
    const got = match(people, inside(both), { monthly: true, months: both.length }).people.filter(x => x.got);
    return got.filter(x => x.months.size > 1).length > got.length / 2;
  };
  const now = !span && split && both.length > 1 && isBoth() ? [main] : both; // 달마다 금액이 따로 적혀 있으면 한 달의 금액으로 두 달을 셀 수 없다
  const deposits = inside(now);
  // 명단에 다달이 내는 돈이라고 적히지 않았으면 들어온 돈을 보고 안다. 달수만큼 낸 분이 한 번만 낸 분보다 많으면 다달이 내는 돈이다
  const isEach = () => {
    const got = match(people, deposits).people;
    const count = n => got.filter((x, p) => people[p].due && x.got === people[p].due * n).length;
    return tables.length > 0 && tables.every(x => x.table.each === undefined) && count(now.length) > count(1);
  };
  const each = now.length > 1 && (monthly ?? (often ? wide || (now.length === 2 && isTwice(people, deposits, first)) : isEach()));
  // 볼 달의 칸에 'O' 나 '완납' 이라고 적힌 분. 그 칸의 오른쪽에 반년 넘게 뒤의 달까지 적혀 있으면 지난해 장부라 보지 않는다
  const here = keyOf(today, start);
  const isOld = (key) => {
    const [month, left] = [Number(key.slice(5)), gap(key, here)];
    const had = people.map(x => Array.from(x.ticks?.keys() ?? [])).filter(x => x.includes(month));
    return had.filter(x => x.slice(x.indexOf(month) + 1).some(n => (n - month + 12) % 12 > left + 5)).length > had.length / 2;
  };
  const old = now.filter(isOld);
  const sinceWord = tables.flatMap(x => x.table.columns).find(x => x.what === 'since')?.name ?? '';
  const groups = unique(tables.map(x => x.table.columns.find(y => y.what === 'group')?.name ?? '')); // 모임이면 '직책', 학원이면 '학년' 일 수도 있다
  // '12월' 칸의 '12/31' 이나 '1/5' 가 오늘보다 뒤면 내기로 한 날이다
  const isAhead = (text, key) => {
    const day = text ? dayOf(text, Number(key.slice(0, 4))) : '';
    return Boolean(day) && (gap(day.slice(0, 7), key) > 6 ? `${Number(day.slice(0, 4)) + 1}${day.slice(4)}` : day) > today;
  };
  people.forEach((x) => {
    x.joined = x.since; // 받는 파일에는 적힌 날을 그대로 적는다
    x.told && x.when && now.length && !lasts(x.told) && !now.some(key => monthsAgo(x.when, key) === 0) && (x.told = ''); // '12월' 시트의 '납부 O' 는 1월 것을 냈다는 말이 아니다
    const later = x.since && now.length && x.since > lastOf(now[now.length - 1], start); // 볼 달보다 뒤에 들어오는 분
    later && /계약|임대/.test(sinceWord) && (x.since = ''); // 앞날의 계약일은 다시 계약한 날이다. 지금도 월세를 낸다
    x.ahead = later && x.since && often ? `${sinceWord} ${x.since}` : ''; // 감추지 않고 까닭과 함께 보인다
    x.told ||= x.ahead;
    x.since &&= `${keyOf(x.since, start)}-01`;
    const marks = now.map(key => x.ticks?.get(key) ?? (old.includes(key) ? undefined : x.ticks?.get(Number(key.slice(5))))).map((text, i) => (isAhead(text, now[i]) ? undefined : text));
    x.told ||= marks.length && marks.every(Boolean) ? `${Number(now[now.length - 1].slice(5))}월 ${marks[marks.length - 1]}` : '';
    x.done = now.filter((_, i) => marks[i]); // 두 달을 볼 때 이미 받았거나 쉰 달
  });
  // 명단이 어느 달의 무슨 돈인지. 밀린 돈의 명단이면 어느 달 것이라고 적혀 있어도 묻지 않는다
  const title = tables.map(x => x.table.title).join(' ');
  const called = used.flatMap(x => (isOurs(x.file) ? [] : [x.file.name, ...x.tables.map(y => y.sheet.name)])).join(' ');
  const about = { title, months: /미수|미납|외상|잔액|연체|체납|밀린/.test(`${title} ${called}`) ? undefined : unique([...now.map(x => Number(x.slice(5))), ...monthsIn(title), ...often ? [] : monthsIn(called)]) };
  const at = new Map(people.map((x, p) => [x.key, p]));
  // 고친 명단을 다른 이름으로 넣었거나 달마다 나눈 다른 시트로 옮겨 갔으면, 고를 때의 명단(from)에서 같은 분을 찾아 물려준다. 이름이 절반도 겹치지 않으면 다른 명단이고, 누구인지 하나로 정해지지 않으면 다시 묻는다
  const same = (a, b) => plain(a.name) === plain(b.name) && ['in', 'unit', 'phone'].every(x => !a[x] || !b[x] || a[x] === b[x]);
  const [mine, seen] = [new Set(people.map(x => plain(x.name))), new Map()];
  const isAlike = (from) => {
    seen.has(from) || seen.set(from, from.filter(x => mine.has(plain(x.name))).length * 2 > Math.min(from.length, people.length));
    return seen.get(from);
  };
  const heir = (key, from = []) => {
    const one = from.find(x => x.key === key);
    const only = list => list.filter(x => same(x, one)).length === 1;
    return at.get(key) ?? (one && isAlike(from) && only(from) && only(people) ? people.findIndex(x => same(x, one)) : undefined);
  };
  const known = Object.fromEntries(Object.entries(answers).map(([key, { who, done, again, stranger, from }]) => [key, { who: who.map(x => heir(x, from)).filter(x => x !== undefined), done, again, stranger, all: who.length }]).filter(([, x]) => x.who.length === x.all)); // 명단에서 빠진 분이 있으면 그 답은 잊고 다시 묻는다
  const got = match(people, deposits, { answers: known, monthly: each, months: now.length, span: now, about, away });
  const [top, end] = now.length ? [firstOf(now[0], start), lastOf(now[now.length - 1], start)] : ['', ''];
  // 아직 찾지 못한 분의 이름으로 고른 달의 바로 앞이나 뒤에 들어온 돈. 12월 것을 11월 28일에 보내는 분도 있다
  const isNear = day => (day < top ? Date.parse(top) - Date.parse(day) : Date.parse(day) - Date.parse(end)) / DAY <= NEAR;
  // '11월회비' 라고 적어 보낸 돈은 12월 것을 미리 보낸 것이 아니다
  const isOther = x => (list => about.months && list.length > 0 && !list.some(n => about.months.includes(n)))([x.name, ...x.more ?? []].flatMap(monthsIn));
  const few = got.people.some(x => ['none', 'short'].includes(x.state)) ? all.filter(x => now.length && (x.day < top || x.day > end) && isNear(x.day) && !isOther(x)) : [];
  const edge = few.length ? match(people, few, { answers: known, about, away }).links : [];
  // 앞의 두 달 안에 두 달 치 넘게 한꺼번에 보낸 분도 있다
  const past = often && got.people.some(x => x.state === 'none') ? all.filter(x => now.length && x.day < top && !isNear(x.day) && (Date.parse(top) - Date.parse(x.day)) / DAY <= 62) : [];
  const older = past.length ? match(people, past, { answers: known, monthly: true, months: 2, away }).links : [];
  got.people.forEach((x, p) => {
    x.near = ['none', 'short'].includes(x.state) ? few.filter((y, d) => edge[d].who.some(z => z.p === p) && y.won >= Math.min(people[p].due, x.want - x.got)) : []; // 덜 들어온 분은 모자란 만큼이면 된다
    x.state === 'none' && people[p].due && !x.near.length && x.near.push(...past.filter((y, d) => older[d].who.length === 1 && older[d].who[0].p === p && y.won >= people[p].due * 2));
  });
  return {
    banks,
    lists,
    lent,
    people,
    away,
    deposits,
    twice,
    months,
    split, // 달마다 나눈 명단에서 한 달 것만 읽었는지. 두 달을 함께 보면 한 달의 명단으로 두 달을 세게 된다
    span: now,
    monthly: each,
    regular: each || often, // 받을 금액이 다달이 내는 돈인지
    from,
    until,
    // 고른 달들 가운데 통장이 있는 날까지만 보았다
    shown: now.length ? { from: top > from ? top : from, until: end < until ? end : until } : { from, until },
    start,
    heads: { group: groups.length === 1 ? groups[0] : '', since: sinceWord },
    early: got.people.filter((x, p) => x.near.some(y => y.day < top && isNear(y.day) && y.won >= people[p].due)).length, // 앞 달 끝에 보낸 분들. 여럿이면 다음 달 것을 미리 받는 곳일 수 있다
    young: !span && young && !now.includes(months[months.length - 1].key) ? months[months.length - 1] : undefined, // 막 시작해서 빼고 본 달
    firms: people.length > 0 && people.filter(x => isFirm(x.name)).length > people.length / 3,
    nodue: people.filter(x => !x.due && !x.free).length,
    unnamed: banks.length > 0 && banks.some(x => x.tables.some(y => y.table.lines.length)) && !banks.some(x => x.tables.some(y => y.table.columns.some(z => z.what === 'name'))),
    links: got.links,
    asks: got.asks,
    sums: got.people,
  };
}

// 다음 달에 쓸 입금자 이름. 그분의 이름으로 온 것과 '12월회비', '토스' 처럼 누구나 쓰는 말은 적지 않는다
export function payersOf({ name, names = [] }, payers) {
  const { main, more } = keysOf(name);
  const own = new Map([main, ...more].map(x => [x, 1]));
  const longest = Math.max(...Array.from(own.keys(), x => x.length));
  const list = payers.filter((text) => {
    const { found, clear } = namesIn(text, own, longest);
    return !(found.length && clear) && !isChaff(plain(text)) && !isCommon(plain(text));
  }).map(x => x.replace(/\s*[,/;]\s*/g, ' ')); // 칸을 다시 읽을 때 쉼표와 빗금에서 나눈다
  return unique([...names, ...list.filter(x => !names.some(y => plain(y) === plain(x)))]);
}
