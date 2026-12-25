// 은행에서 받은 거래내역에서 들어온 돈만 골라 읽는다. 은행마다 칸 이름과 차례가 달라서 칸 이름과 든 것을 함께 본다
import { isCommon, isMachine, isPerson, isWay, onlyChaff, plain, tidy, unitOf } from './names.js';

const LOOK = 40; // 제목 줄은 이 안에 있다. 계좌번호와 예금주를 열 줄 넘게 적어 두는 은행도 있다
const SOME = 200; // 이만큼의 줄을 보고 어느 칸에 보낸 분이 있는지 안다
const BACK = 40; // 들어온 지 이만큼 안에 돌려준 것만 짝으로 본다
const SPENT = /급여|월급|알바|강사|인건|수당|상여|정산|경비|식비|회식|간식|식대|물품|비품|구입|구매|교통|출장|대금|임대료|월세|관리비|대신|대납/; // 돌려준 것이 아니라 쓴 돈이라고 적은 말

const flat = text => tidy(text).normalize('NFKC').toLowerCase().replace(/[\s*:;_\-./·ㆍ'"~]+/g, '').replace(/\((?:원|krw)\)|\[원\]/g, '');
// 위에서부터 맞는 것을 고른다
const HEADS = [
  ['day', /^(?:거래|입금|입출금|처리|기록)?(?:일시|일자|날짜|일|년월일|연월일|일자시간|일시분초)$/],
  ['time', /^(?:거래|입금|처리)?(?:시간|시각)$/],
  ['in', /^(?:입금|맡기신|받으신|받은|들어온|입금된|입금하신|수입|대변)(?:금액|액|돈)?$/],
  ['out', /^(?:출금|찾으신|보내신|보낸|지급|나간|출금된|출금하신|지출|차변)(?:금액|액|돈)?$/],
  ['won', /^(?:거래|입출금|입\/출금|입금\/출금)?(?:금액|액)$/],
  ['left', /^(?:거래후|통장|현재|계좌|이체후)?(?:잔액|잔고)(?:금액)?$|^남은(?:금액|돈)$/],
  ['sign', /^(?:입출금|입\/출금|입출|입\/출|입지|입금출금|입금\/출금)(?:구분|유형|종류|내역)?$/],
  ['who', /^(?:보낸|보내는|받는|받은)(?:분|사람|이)(?:(?:\/|및)?(?:받는|받은|보낸|보내는)(?:분|사람|이))?(?:명|이름|성명)?$|^(?:입금)?(?:의뢰인|수취인|송금인|입금자|입금인|거래자|거래처)(?:명|이름|성명)?(?:\/?(?:수취인|의뢰인|송금인|받는분)(?:명|이름|성명)?)?$|^(?:거래)?상대(?:방|처)?(?:계좌)?(?:예금주|이름|성명|명)?(?:명|이름)?$|^(?:기재내용|(?:거래)?기록사항|예금주명?|이름|성명|통장표시내용|통장표시)$|^(?:받으신|보내신)분(?:\/?(?:받으신|보내신)분)?$/],
  ['text', /^(?:거래)?(?:내용|내역|적요|적요내용|특이사항)\d?(?:\((?:적요|내용)\))?$|^(?:이체|통장|내통장|출금계좌|입금계좌)(?:메모|적요)$|^(?:거래|송금|추가|입금|개인|받는통장|내통장)?(?:메모|메시지|비고|표시)\d?$/],
  ['kind', /^(?:거래)?(?:구분|종류|유형|방법|채널|수단|형태)$/],
  ['place', /^(?:거래|취급|처리)?(?:점|점명|지점|영업점|기관|기관명|은행|은행명)$|^(?:거래점명|취급점명|취급은행|상대은행|상대(?:방)?(?:계좌)?은행(?:명)?)$/],
  ['account', /계좌번호$|^상대계좌$|^(?:순번|번호|no|처리결과|수표금액|통화|cms코드|상대cms코드)$/],
];
export const labelOf = x => HEADS.find(([, shape]) => shape.test(flat(x)))?.[0] ?? '';

// ---- 날짜와 시각: '2026.12.05 10:12:33', '20261205', '20261205101233', '26-12-05', '2026년 12월 5일', '12/05'(그해)
const DAYS = [/^(20\d\d|\d\d)[.\-/년]\s*(\d{1,2})[.\-/월]\s*(\d{1,2})(?!\d)/, /^(20\d\d)(\d\d)(\d\d)(?=(?:(?:[01]\d|2[0-3])[0-5]\d(?:[0-5]\d)?)?(?:\D|$))/, /^()(\d{1,2})[.\-/월]\s*(\d{1,2})(?!\d)/];
export function dayOf(x, year = 0) {
  const text = tidy(x);
  const [, y, m, d] = DAYS.map(shape => text.match(shape)).find(Boolean) ?? [];
  const full = y ? (y.length === 2 ? `20${y}` : y) : year ? String(year) : '';
  return full && Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31 ? `${full}-${m.padStart(2, '0')}-${d.padStart(2, '0')}` : '';
}
function timeOf(x) {
  const text = tidy(x);
  const [, half = '', h, m] = text.match(/(오[전후]|[ap]m)?\s*(\d{1,2})(?::|시\s?)(\d\d)/i) ?? text.match(/^20\d\d-\d\d-\d\d(-)(\d\d)\.(\d\d)\./) ?? []; // '오후 3:12', '10시 12분', '2026-12-05-10.12.33'
  if (h) {
    return `${String(Number(h) % (/오|m/i.test(half) ? 12 : 24) + (/후|p/i.test(half) ? 12 : 0)).padStart(2, '0')}:${m}`;
  }
  const [, a, b] = text.match(/^(?:20\d{6}\s?)?([01]\d|2[0-3])([0-5]\d)(?:[0-5]\d)?$/) ?? []; // '20261205101233', '101233'
  return a && text.length > 5 ? `${a}:${b}` : '';
}
export function wonOf(x) {
  if (typeof x === 'number') {
    return Math.round(x);
  }
  const text = tidy(x).normalize('NFKC').replace(/[₩\\,\s원"']|krw/gi, '');
  const [, sign, n, back] = text.match(/^([+\-−–△▲▼(]?)(\d+(?:\.\d+)?)([-−)]?)$/) ?? [];
  return n === undefined ? undefined : Math.round(Number(n)) * ((sign && sign !== '+') || back ? -1 : 1);
}

// ---- 제목 줄. 날짜와, 들어온 돈이나 금액이 함께 있어야 거래내역이다
const SENDER = /^(?:입금자|입금인|송금인|의뢰인|입금의뢰인|보낸분|보낸사람)(?:명|이름|성명)?$/; // '입금일, 입금자, 금액' 만 있는 표
function headOf(rows, loose) {
  let best;
  rows.slice(0, LOOK).forEach((cells, r) => {
    const low = (rows[r + 1] ?? []).map(labelOf); // 두 줄로 된 제목이면 '거래금액' 아래에 '출금' 과 '입금' 이 따로 적힌다
    const top = cells.map(labelOf);
    const two = top.includes('day') && !low.includes('day') && low.includes('in') && low.includes('out');
    const marks = two ? Array.from({ length: Math.max(cells.length, low.length) }, (_, c) => low[c] || top[c] || '') : top;
    const has = what => marks.includes(what);
    const enough = has('in') || (has('won') && (loose || has('sign') || has('kind') || has('left') || cells.some(x => SENDER.test(flat(x)))));
    const sum = enough && has('day') ? new Set(marks.filter(Boolean)).size + (has('left') ? 2 : 0) + (has('out') ? 1 : 0) : 0;
    sum > 2 && sum > (best?.sum ?? 0) && (best = { sum, marks, head: two ? r + 1 : r });
  });
  return best;
}
// 제목 없이 붙여 넣은 거래내역. 날짜가 든 칸과 돈이 든 칸을 생김새로 찾는다. loose: 사람이 통장이라고 한 것이라 잔액이 없어도 읽는다
function guess(rows, year, loose) {
  const some = rows.filter(cells => cells.some(x => dayOf(x, year))).slice(0, SOME);
  const size = Math.max(0, ...some.map(x => x.length));
  const share = (c, test) => some.filter(x => test(x[c])).length / Math.max(1, some.length);
  const columns = Array.from({ length: size }, (_, c) => c);
  const day = columns.find(c => share(c, x => dayOf(x, year)) > 0.8);
  const money = columns.filter(c => c !== day && share(c, x => tidy(x) === '' || wonOf(x) !== undefined) > 0.95 && share(c, x => Math.abs(wonOf(x) ?? 0) >= 100) > 0);
  if (loose && day !== undefined && money.length === 1) {
    return { marks: columns.map(c => (c === day ? 'day' : c === money[0] ? 'won' : 'text')), head: -1 };
  }
  if (day === undefined || money.length < 2 || some.length < 2) {
    return undefined;
  }
  // 앞뒤 줄의 차이로 어느 칸이 잔액이고 어느 칸이 들어온 돈인지 안다. 잔액이 그대로인 줄은 아무것도 말해 주지 않는다
  const at = (r, c) => wonOf(some[r][c]) ?? 0;
  const works = (left, plus, minus) => {
    const lone = minus === undefined && some.every((_, r) => at(r, plus)); // 금액이 한 칸이면 나간 돈에도 부호가 없을 수 있다
    const fits = [1, -1].map(way => some.slice(1).filter((_, i) => {
      const [now, before] = way > 0 ? [i + 1, i] : [i, i + 1];
      const moved = at(now, left) - at(before, left);
      return moved !== 0 && (lone ? Math.abs(moved) === Math.abs(at(now, plus)) : moved === at(now, plus) - (minus === undefined ? 0 : at(now, minus)));
    }).length);
    return Math.max(...fits) / (some.length - 1);
  };
  const tries = money.flatMap(left => money.filter(c => c !== left).flatMap(plus => [undefined, ...money.filter(c => c !== left && c !== plus)].map(minus => ({ left, plus, minus, fit: works(left, plus, minus) }))));
  const one = tries.sort((a, b) => b.fit - a.fit)[0];
  if (!(one?.fit > 0.8)) {
    return undefined;
  }
  const sign = columns.find(c => share(c, x => /^(?:입금|출금|지급|입|출|\[?[+-]\]?)$/.test(tidy(x))) > 0.95);
  const time = columns.find(c => c !== day && !money.includes(c) && share(c, x => timeOf(x) && !dayOf(x, year)) > 0.95);
  const marks = columns.map(c => (c === day ? 'day' : c === one.left ? 'left' : c === one.plus ? (one.minus === undefined ? 'won' : 'in') : c === one.minus ? 'out' : c === sign ? 'sign' : c === time ? 'time' : 'text'));
  return { marks, head: -1 };
}

// ---- 어느 칸에 보낸 분이 적혔는지. '적요' 에 '타행이체' 를 적는 은행도, 보낸 분을 적는 은행도 있다
const nameLike = x => (isPerson(plain(x)) || /[가-힣]{2}/.test(x)) && !isWay(x) && !isMachine(x);
const RANK = { 'who': 3, 'text': 1.5, '': 1, 'kind': 0.2 };
const MEMO = /메모|메시지|비고|표시|특이사항/; // 보낸 분이 덧붙인 말이다. 이름이 있어도 보낸 분은 다른 칸에 있을 때가 많다
function payerColumn(lines, { marks, heads }, names, skip) {
  const some = lines.slice(0, SOME);
  const many = Math.max(1, some.length);
  const list = marks.flatMap((what, c) => {
    if (!(what in RANK) || skip.includes(c)) {
      return [];
    }
    const texts = some.map(x => tidy(x.cells[c])).filter(x => x && !isWay(x));
    const good = texts.filter(what === 'kind' ? nameLike : x => /\p{L}/u.test(x) || unitOf(x)); // '302호', 'KB카드1234' 도 보낸 분의 칸에 적힌 것이다
    const known = names?.size ? new Set(texts.map(plain).filter(x => names.has(x))).size : 0; // 명단에 있는 이름이 가장 확실하다
    const memo = MEMO.test(heads[c]);
    const rank = RANK[what] * (memo ? 0.8 : /적요/.test(heads[c]) ? 0.9 : 1); // '적요' 와 '내용' 이 함께 있으면 적요는 구분일 때가 많다
    return [{ c, what, sum: good.length / many * (0.4 + 0.6 * new Set(good).size / Math.max(1, good.length)) * rank + known / many * (memo ? 1 : 4) + texts.length / many * rank * 0.01 }];
  }).sort((a, b) => b.sum - a.sum || a.c - b.c);
  return (list[0]?.sum > 0 ? list[0] : list.find(x => x.what === 'who') ?? list.find(x => x.what === 'text'))?.c ?? -1;
}
// 받는 사람(통장 주인)의 이름이 줄마다 똑같이 적힌 칸. 통장 주인도 회원일 때가 많아서 보낸 분으로 보면 안 된다
const OWNER = /^(?:받는|받은|받으신)(?:분|사람|이)(?:명|이름|성명)?$|^(?:수취인|예금주|계좌주)(?:명|이름|성명)?$/;
function ownersOf(lines, { marks, heads }) {
  const textsOf = c => new Set(lines.map(x => tidy(x.cells[c])).filter(x => x && !isWay(x)));
  return marks.flatMap((_, c) => {
    if (!OWNER.test(heads[c]) || textsOf(c).size !== 1) {
      return [];
    }
    const others = marks.flatMap((what, o) => (['who', 'text', ''].includes(what) && o !== c ? [Array.from(textsOf(o)).filter(x => !onlyChaff(x)).length] : []));
    return others.some(n => n > 1) || (/^받|^수취/.test(heads[c]) && others.some(n => n > 0)) ? [c] : [];
  });
}

// ---- 제목 줄 위에 적힌 조회 기간과 해. 요청한 날이나 통장을 만든 날은 기간이 아니다
const DATE = '((?:20)?\\d\\d[.\\-/년]\\s*\\d{1,2}[.\\-/월]\\s*\\d{1,2}|20\\d{6})일?';
const CLOCK = '(?:\\s*\\d{1,2}:\\d\\d(?::\\d\\d)?)?';
const SPANS = [`${DATE}${CLOCK}[^\\d~∼〜～]{0,8}(?:[~∼〜～\\-–—]|부터)[^\\d]{0,12}${DATE}`, `시작\\D{0,12}${DATE}${CLOCK}\\D{0,24}(?:종료|마지막|끝)\\D{0,12}${DATE}`, `기간\\D{0,12}${DATE}${CLOCK}\\D{0,12}${DATE}`].map(x => new RegExp(x));
const ASKED = new RegExp(`(?:요청|출력|발급|저장|다운로드|조회)\\s*(?:일시|일자|날짜|시각|일)\\D{0,6}${DATE}(?!${CLOCK}\\s*[~∼〜～])`);
function periodOf(top) {
  const above = top.flat().map(tidy).join(' ');
  const [, from, until] = SPANS.map(shape => above.match(shape)).find(Boolean) ?? [];
  const span = from ? [dayOf(from), dayOf(until)] : [];
  const year = Number((span[0] || undefined)?.slice(0, 4) ?? above.match(/(?:^|[^\d-])(20\d\d)[.\-/년]\s*\d{1,2}(?!\d)/)?.[1] ?? above.match(/(?:^|[^\d-])(20\d\d)(?![\d-])/)?.[1] ?? 0); // 계좌번호 속의 2012 는 해가 아니다
  return { span: span[0] && span[0] <= span[1] ? span : [], asked: dayOf(above.match(ASKED)?.[1] ?? ''), year }; // 요청한 날보다 뒤의 거래는 들어 있을 수 없다
}
// 장부에서 더한 줄과 넘어온 돈. 글이 이 말뿐인 줄이다. 보낸 분이 메모에 '합계' 라고 적기도 한다
const TOTAL = /^(?:\d{1,2}월)?(?:총|소|누|일|월|총합|합)?계$|^(?:\d{1,2}월)?(?:입금|출금|입출금|수입|지출|당월|전월|이월|월|일|총|누적)?합계(?:금액)?$|^(?:전일|전월|전기|전년도?|차월|차기)?이월(?:금|액|금액|잔액)?$|^(?:기초|월초|전일|전월|전기)(?:잔액|잔고)$|^총?\d+건$/;
const SUMS = /^총?(?:입금|출금|수입|지출)(?:총|누|합)?(?:계|액|금액)?$/; // 날짜가 없는 줄이면 이것도 더한 줄이다
// 금액이 한 칸일 때 들어온 돈인지 나간 돈인지를 적은 말
const comes = word => /입금|수입|예입|대변|^입$|^\[?\+/.test(word) && !/입금\s*(?:취소|정정)/.test(word);
const goes = word => !comes(word) && /입금\s*(?:취소|정정)|출금|지급|지출|찾으|보냄|보낸|인출|결제|차변|나간|^출$|^\[?-/.test(word);
export const dateToday = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
// 날짜 칸을 차례로 읽는다. '12/05' 처럼 해가 없으면 적힌 기간에서 알고, 기간도 없으면 12월 옆에 1월이 올 때 해를 바꾸며 맨 뒤의 날이 오늘을 넘지 않게 맞춘다
function daysOf(cells, { span, year }, today) {
  const full = x => (x ? dayOf(x) : '');
  if (year) {
    return cells.map((x) => {
      const [now, next] = [dayOf(x, year), dayOf(x, year + 1)];
      return span.length && (now < span[0] || now > span[span.length - 1]) && next >= span[0] && next <= span[span.length - 1] ? next : now;
    });
  }
  let [turn, last] = [0, 0];
  const turns = cells.map((x) => {
    const month = !full(x) && Number(dayOf(x, 2000).slice(5, 7));
    turn += month && last ? (last - month > 5 ? 1 : month - last > 5 ? -1 : 0) : 0;
    last = month || last;
    return turn;
  });
  const now = Number(today.slice(0, 4));
  const end = cells.map((x, i) => (full(x) ? '' : dayOf(x, now + turns[i]))).reduce((a, b) => (a > b ? a : b), '');
  const back = end ? Number(end.slice(0, 4)) - now + (`${now}${end.slice(4)}` > today ? 1 : 0) : 0;
  return cells.map((x, i) => full(x) || dayOf(x, now + turns[i] - back));
}
// 한 건을 두 줄로 적은 표. 아랫줄에는 날짜도 돈도 없이 시각이나 메모만 있다. 그런 줄이 절반을 넘으면 윗줄에 붙인다
function twoLines(body, marks) {
  const money = marks.flatMap((x, c) => (['in', 'out', 'won', 'left'].includes(x) ? [c] : []));
  const day = marks.indexOf('day');
  const bare = ({ cells }) => !dayOf(cells[day], 2000) && !money.some(c => wonOf(cells[c])) && cells.some(x => tidy(x));
  const pairs = body.filter((x, i) => i && bare(x) && dayOf(body[i - 1].cells[day], 2000)).length;
  if (pairs < 2 || pairs <= body.filter(x => dayOf(x.cells[day], 2000)).length / 2) {
    return body;
  }
  return body.flatMap((x, i) => {
    const next = body[i + 1];
    return i && bare(x) && dayOf(body[i - 1].cells[day], 2000) ? [] : [next && dayOf(x.cells[day], 2000) && bare(next) ? { at: x.at, cells: x.cells.map((y, c) => (c === day ? `${tidy(y)} ${tidy(next.cells[c])}`.trim() : money.includes(c) ? y : [tidy(y), tidy(next.cells[c])].filter(Boolean).filter(z => !isWay(z) || !tidy(next.cells[c])).join(' '))) } : x];
  });
}

// '월 | 일' 을 두 칸에 나누어 적은 장부는 앞 칸에 '12/3' 으로 모은다. 달은 바뀔 때만 적기도 한다
function joinDays(rows) {
  const spot = cells => cells.findIndex((x, c) => flat(x) === '월' && flat(cells[c + 1]) === '일');
  const r = rows.slice(0, LOOK).findIndex(cells => spot(cells) >= 0);
  if (r < 0) {
    return rows;
  }
  const c = spot(rows[r]);
  const yearly = c > 0 && /^(?:년|년도|연도)$/.test(flat(rows[r][c - 1]));
  let [year, month] = ['', ''];
  return rows.map((cells, i) => {
    if (i <= r) {
      return i < r ? cells : cells.map((x, n) => (n === c ? '날짜' : n === c + 1 ? '' : x));
    }
    const [y, m, d] = [yearly ? cells[c - 1] : '', cells[c], cells[c + 1]].map(x => tidy(x).replace(/[년월일]$/, ''));
    [year, month] = [y || year, m || month];
    const works = /^\d{1,2}$/.test(d) && /^\d{1,2}$/.test(month);
    return cells.map((x, n) => (n === c ? (works ? `${year ? `${year}/` : ''}${month}/${d}` : '') : n === c + 1 ? '' : x));
  });
}
// 한 시트에 두 통장을 위아래로 붙인 것. 칸 차례가 다른 제목 줄이 아래에 또 있으면 거기서 나눈다
function nextTable(rows, found, loose) {
  const same = found.marks.join();
  return rows.findIndex((cells, r) => {
    if (r <= found.head + 1 || cells.filter(x => typeof x === 'string' && x).length < 3 || cells.some(x => typeof x === 'number' || dayOf(x))) {
      return false;
    }
    const other = headOf([cells], loose);
    return other && other.sum > 4 && other.marks.join() !== same;
  });
}

export const PICK = { day: '날짜', in: '들어온 돈', name: '보낸 분' };

// 거래내역이면 { columns: [{ i, name, what }], head, lines: 들어온 돈 [{ at, day, time, won, name, more }], outs: 나간 돈이 몇 줄인지, until: 어느 날까지의 것인지, from }. 아니면 undefined
// picks: { 뜻: 몇 번째 칸 }. 저절로 알아본 것이 틀렸을 때 사람이 고른 것
// loose: 사람이 통장이라고 고른 시트라서 날짜와 금액만 있어도 읽는다
export function bankOf({ rows: raw }, options = {}) {
  const rows = joinDays(raw);
  const { picks = {}, loose = false } = options;
  const found = headOf(rows, loose);
  const cut = found && !Object.keys(picks).length ? nextTable(rows, found, loose) : -1;
  const [top, low] = cut > 0 ? [rows.slice(0, cut), rows.slice(cut)].map(x => bankOf({ rows: x }, options)) : [];
  return top && low
    ? { ...top, lines: [...top.lines, ...low.lines.map(x => ({ ...x, at: x.at + cut }))], outs: top.outs + low.outs, from: [top.from, low.from].filter(Boolean).sort()[0] ?? '', until: [top.until, low.until].sort()[1] }
    : tableOf(rows, found, options);
}
function tableOf(rows, found, { names, picks = {}, loose = false, today = dateToday() }) {
  const size = Math.max(0, ...rows.slice(0, SOME).map(x => x.length));
  const period = periodOf(rows.slice(0, Math.max(0, found?.head ?? 0)));
  const { span, asked } = period;
  const got = found ?? guess(rows, 2000, loose) ?? (picks.day >= 0 ? { head: -1, marks: [] } : undefined);
  const trade = got?.head >= 0 && rows[got.head].some(x => /^(?:매출|매입|공급|외상|미수|수금|청구|판매|주문|상품|품목|품명)/.test(flat(x))); // 거래처 원장이나 주문 목록에도 날짜와 금액과 잔액이 있다
  if (!got || (trade && !loose && !Object.keys(picks).length)) {
    return undefined;
  }
  const marks = Array.from({ length: Math.max(size, got.marks.length) }, (_, i) => (Object.values(picks).includes(i) ? '' : got.marks[i] ?? ''));
  Object.entries(picks).forEach(([what, i]) => {
    marks.forEach((x, c) => x === what && (marks[c] = '')); // 사람이 고른 칸이 있으면 저절로 알아본 칸은 쓰지 않는다
    i >= 0 && what !== 'name' && (marks[i] = what === 'in' && got.marks[i] === 'won' ? 'won' : what); // 들어온 돈과 나간 돈이 한 칸에 있으면 그대로 부호와 구분을 본다
  });
  const [day, time, plus, minus, won, sign, left] = ['day', 'time', 'in', 'out', 'won', 'sign', 'left'].map(what => marks.indexOf(what));
  const body = twoLines(rows.map((cells, r) => ({ at: r, cells })).slice(got.head + 1), marks);
  const titles = marks.map((_, i) => (got.head >= 0 ? tidy(rows[got.head][i]) || tidy(rows[got.head - 1]?.[i]) : ''));
  const heads = titles.map(flat);
  const kind = sign >= 0 ? sign : marks.findIndex((x, c) => x === 'kind' && body.slice(0, SOME).some(({ cells }) => /^(?:입금|출금|수입|지출)|^[입출]$|^\[?[+-]\]?/.test(tidy(cells[c])))); // '거래구분' 에 입금과 출금을 적는 은행
  const spoken = marks.flatMap((x, c) => (['who', 'text', 'kind', ''].includes(x) || c === picks.name ? [c] : [])); // 글이 적히는 칸

  const dates = daysOf(body.map(x => x.cells[day]), period, today);
  const amount = (cells, c) => (c >= 0 ? wonOf(cells[c]) || 0 : 0);
  let last = '';
  const all = body.flatMap(({ at: r, cells }, i) => {
    const own = dates[i];
    const said = spoken.map(c => tidy(cells[c])).filter(x => /\p{L}/u.test(x));
    const clock = (time >= 0 && timeOf(cells[time])) || timeOf(tidy(cells[day]).replace(/^\S+\s*(?=\d|오)/, '')) || (own && timeOf(cells[day]));
    if ((!clock && said.length && said.every(x => TOTAL.test(flat(x)))) || /[합총소누일월]\s*계$/.test(tidy(cells[day]))) {
      return [];
    }
    const signed = plus >= 0 ? amount(cells, plus) - Math.abs(amount(cells, minus)) : amount(cells, won);
    // 같은 날의 날짜를 한 번만 적거나 칸을 합친 표. 들어온 돈과 나간 돈이 함께 있는 줄은 더한 줄이다
    const both = amount(cells, plus) && amount(cells, minus);
    const again = !own && last && /^["″〃'′\s]*$/.test(tidy(cells[day])) && signed && !both && said.some(x => !isWay(x) && !SUMS.test(flat(x)));
    const date = own || (again ? last : '');
    last = own || last;
    if (!date) {
      return [];
    }
    const money = plus < 0 && kind >= 0 && goes(tidy(cells[kind])) ? -Math.abs(signed) : signed;
    return [{ at: r, cells, left: left >= 0 ? wonOf(cells[left]) : undefined, day: date, time: clock || '', won: money }];
  });
  const columns = name => marks.map((what, i) => ({ i, name: titles[i], what: i === name ? 'name' : what }));
  if (!all.length) { // 거래가 없는 달에 받은 파일은 제목만 있다
    return plus >= 0 && minus >= 0 && got.head >= 0 && body.length < 3 ? { head: got.head, columns: columns(picks.name), sure: true, lines: [], outs: 0, from: span[0] ?? '', until: [span[span.length - 1], asked].filter(Boolean).sort()[0] ?? '' } : undefined;
  }
  // 잔액이 줄마다 이어지는지. 새것이 위인지는 날짜로 알고, 하루치면 더 잘 이어지는 쪽으로 본다
  const [old, late] = [all[0], all[all.length - 1]].map(x => `${x.day} ${x.time}`);
  const moved = (i, way) => (all[i - way]?.left === undefined || all[i].left === undefined ? Number.NaN : all[i].left - all[i - way].left);
  const fits = way => all.filter((x, i) => x.won && Math.abs(moved(i, way)) === Math.abs(x.won)).length;
  const way = old === late ? (fits(1) >= fits(-1) ? 1 : -1) : old < late ? 1 : -1;
  const chained = all.length > 1 && fits(way) >= (all.length - 1) * 0.9;
  const wordOf = x => (kind >= 0 ? tidy(x.cells[kind]) : '');
  // 금액이 한 칸이고 부호도 구분도 없으면 잔액이 줄었는지로 안다. 줄이 빠진 파일은 잔액이 이어지지 않으므로 그러지 않는다
  if (plus < 0 && chained && all.every(x => x.won >= 0 || goes(wordOf(x)))) {
    all.forEach((x, i) => !comes(wordOf(x)) && moved(i, way) === -x.won && (x.won = -x.won));
  }
  const follows = chained && all.filter((x, i) => x.won && moved(i, way) === x.won).length >= (all.length - 1) / 2; // 거래처 원장은 돈이 들어오면 잔액이 준다
  const ins = all.filter(x => x.won > 0);
  const owners = ownersOf(ins, { marks, heads });
  const name = picks.name ?? payerColumn(ins, { marks, heads }, names, owners);
  // 줄마다 똑같은 글(늘 같은 메모)은 누가 보냈는지 말해 주지 않는다. 명단에 있는 이름이면 한 분이 여러 번 낸 것이다
  const same = c => owners.includes(c) || (ins.length > 4 && new Set(ins.map(x => tidy(x.cells[c]))).size === 1 && !names?.has(plain(ins[0].cells[c])));
  const texts = marks.flatMap((what, c) => (['who', 'text'].includes(what) && c !== name && !same(c) ? [c] : []));
  // 보낸 분이 두 칸에 적히는 은행이 있다. 한 칸이 비면 다른 칸에서 읽는다
  const twin = texts.find((c) => {
    const pairs = ins.map(x => [x.cells[name], x.cells[c]].map(plain)).filter(([a, b]) => a && b);
    return pairs.length > 1 && pairs.filter(([a, b]) => a === b).length > pairs.length / 2;
  });
  // 취소된 입금. 그 줄에 적히기도 하고, 나간 돈으로 한 줄 더 적히기도 한다
  const UNDO = /취소|정정|반환/;
  const results = marks.flatMap((x, c) => (['kind', 'sign'].includes(x) || /처리결과|상태/.test(heads[c]) ? [c] : []));
  const paired = new Set(); // 취소된 입금의 짝으로 이미 쓴 나간 줄
  const undone = new Set(ins.filter(x => results.some(c => UNDO.test(tidy(x.cells[c])))));
  all.filter(x => x.won < 0 && x.cells.some(y => typeof y === 'string' && UNDO.test(y))).forEach((x) => {
    const [pair] = ins.filter(y => !undone.has(y) && y.won === -x.won && y.day <= x.day && (name < 0 || plain(y.cells[name]) === plain(x.cells[name]))).sort((a, b) => `${b.day} ${b.time}`.localeCompare(`${a.day} ${a.time}`));
    pair && undone.add(pair) && paired.add(x);
  });
  // 같은 이름으로 같은 금액을 돌려준 것. 두 번 보내서 하나를 돌려주었거나 못 산다고 해서 돌려준 돈일 수 있다. 다른 까닭으로 보낸 돈일 수도 있어서 묻기만 한다
  const backs = new Set();
  all.filter(x => x.won < 0 && name >= 0 && !paired.has(x) && !x.cells.some(y => typeof y === 'string' && SPENT.test(y)) && !isCommon(plain(x.cells[name])) && !isWay(tidy(x.cells[name])) && !isMachine(tidy(x.cells[name]))).sort((a, b) => `${a.day} ${a.time}`.localeCompare(`${b.day} ${b.time}`)).forEach((x) => {
    const near = y => y.day <= x.day && (Date.parse(x.day) - Date.parse(y.day)) / 86400000 <= BACK;
    const [pair] = ins.filter(y => y.won === -x.won && !undone.has(y) && !backs.has(y) && near(y) && plain(y.cells[name]) === plain(x.cells[name])).sort((a, b) => `${b.day} ${b.time}`.localeCompare(`${a.day} ${a.time}`));
    pair && backs.add(pair);
  });
  const lines = ins.map((line) => {
    const { at, day: date, time: when, won: money, left: rest, cells } = line;
    const payer = [name, twin ?? -1].map(c => (c >= 0 ? tidy(cells[c]) : '')).find(Boolean) ?? '';
    const others = Array.from(new Set(texts.map(c => tidy(cells[c])))).filter(x => x && x !== payer && (!payer || !isWay(x))); // 보낸 분이 빈칸이면 '현금입금' 이라도 보여야 무엇인지 안다
    return { at, day: date, time: when, won: money, left: rest, name: payer, more: [...others, ...undone.has(line) ? ['입금 취소'] : [], ...backs.has(line) ? ['같은 금액을 돌려줌(환불)'] : []] };
  });
  const days = all.map(x => x.day).sort();
  const [first, end] = [days[0], days[days.length - 1]];
  const until = span.length && span[span.length - 1] >= end ? [span[span.length - 1], asked].filter(x => x && x >= end).sort()[0] : end;
  return {
    head: got.head,
    columns: columns(name),
    sure: (plus >= 0 && minus >= 0) || (left >= 0 && (kind >= 0 || follows || all.some(x => x.time))), // 나간 돈이나, 시각과 잔액이 있거나 잔액이 줄마다 이어지면 통장이 틀림없다. 덜 낸 돈을 잔액이라고 적은 명단도 있다
    lines,
    outs: all.length - ins.length,
    from: span.length && span[0] <= first ? span[0] : first,
    until,
  };
}
