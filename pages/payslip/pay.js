// 읽은 표들을 '어느 달에 누구에게 무엇을 얼마' 로 만든다. 화면과 종이는 이것만 본다
import { bornIn, dayIn, hours, isBroken, monthIn, won } from './amount.js';
import { factsOf, yearFor } from './facts.js';
import { flat, isTail, spaced } from './labels.js';
import { prove } from './prove.js';
import { join, readSheet } from './shapes.js';
import { finish, hoursOf, looksName, nameOf, rankOf } from './table.js';

const NEAR = 3;
const BONUS = /상여|성과급|보너스|인센티브|명절/;
const NOBODY = /정산|명단|내역|퇴사자|입사자|휴직자|신규|대상|여백|이하/; // 금액 없는 줄에서 사람 이름이 아닌 것
const DRAFT = /초안|가안|예상|예정|복사|사본|원본|이전|수정 ?전|양식|서식|샘플|예시|견본|테스트|백업|작년|전월|copy|draft|sample|test|old/i; // 이런 이름의 시트는 뒤로 보낸다

// 칸을 부르는 이름. 고친 뜻을 다른 달의 같은 칸에도 쓰려고 자리가 아니라 이름으로 부른다
export const keyOf = ({ groups, text }) => `${flat(groups.join('/'))}|${flat(text)}`;

// 명세서에 적을 항목 이름. 손님이 적은 이름(called)이 먼저다. 제목 안에서 줄을 바꾼 것은 붙이고, 아랫단이 '금액' 뿐이면 윗단 이름을 쓴다
export function nameItem({ text, groups, called }) {
  if (called) {
    return called;
  }
  const clean = x => spaced(String(x ?? '').replace(/([가-힣])[ \t]*[\r\n]+[ \t]*(?=[가-힣])/g, '$1')).replace(/^[*·ㆍ•▶■□○●-]+\s*|^\d{1,2}[.)]\s*(?=\D)|\s*[:：]$/g, '').replace(/\s*\((?:원|₩|단위 ?: ?원)\)$/, '');
  const [own, near] = [clean(text), clean(groups[groups.length - 1])];
  return isTail(own) && near ? near : own;
}

// 한 사람. columns 의 뜻대로 나눈다
function personOf({ name, cells, at }, table, { roles, g, d, n }, row) {
  const { columns } = table;
  const list = role => roles.map((x, i) => ({ ...x, i })).filter(x => x.role === role);
  const keyAt = (role, i, key) => !['sum', 'rate'].includes(columns[i].kind) ? key : role === 'earn' ? 'base' : 'other'; // '노임총액', '시간급' 처럼 합계나 시급의 이름인데 항목인 것
  const items = role => list(role).filter(({ i }) => row[i]).map(({ i, key, sign, beyond }) => ({ label: nameItem(columns[i]), won: row[i] * sign, key: keyAt(role, i, key), i, ...(beyond ? { beyond } : {}) })).sort((a, b) => columns[a.i].o - columns[b.i].o); // 한 사람이 여러 줄이면 윗줄부터
  const [earn, cut] = [items('earn'), items('cut')];
  const listed = { gross: g === undefined ? null : row[g], cuts: d === undefined ? null : row[d], net: n === undefined ? null : row[n] };
  // 항목 없이 합계만 적은 대장(프리랜서 지급 명단)
  !earn.length && listed.gross && earn.push({ label: columns[g].key === 'paid' ? nameItem(columns[g]) : '급여', won: listed.gross, key: 'base', i: g });
  !cut.length && listed.cuts && cut.push({ label: nameItem(columns[d]), won: listed.cuts, key: 'other', i: d });
  const total = (some, beyond) => some.filter(x => beyond || !x.beyond).reduce((sum, x) => sum + x.won, 0);
  const made = { gross: total(earn, true), cuts: total(cut, true) };
  made.net = made.gross - made.cuts;
  const off = [
    listed.gross !== null && ['gross', listed.gross, total(earn)],
    listed.cuts !== null && ['cuts', listed.cuts, total(cut)],
    listed.net !== null && ['net', listed.net, (listed.gross ?? total(earn)) - (listed.cuts ?? total(cut)) + made.gross - total(earn) - made.cuts + total(cut)],
  ].filter(x => x && x[1] !== x[2]).map(([what, there, here]) => ({ what, there, here }));
  const seen = Object.values(listed).some(x => x !== null);
  const wide = off.some(x => Math.abs(x.there - x.here) > NEAR);
  // 매출, 비율, 건수처럼 명세서에는 넣지 않지만 계산방법을 찾을 때 보는 숫자
  const extra = list('skip').map(({ i }) => ({ label: nameItem(columns[i]), n: typeof cells[i] === 'string' && /^\s*\d+(?:\.\d+)?\s*%\s*$/.test(cells[i]) ? Number.parseFloat(cells[i]) / 100 : won(cells[i]) === null ? 0 : typeof cells[i] === 'number' ? cells[i] : won(cells[i]) })).filter(x => x.n > 0 && x.label && !/번호|No|주민|계좌|전화|연락|은행|년|월$/i.test(x.label));
  const who = Object.fromEntries(list('who').map(({ i, key }) => [key, cells[i]]).filter(([, x]) => x !== '' && x !== undefined).reverse());
  const first = typeof who.birth === 'string' ? who.birth.split(',')[0] : who.birth; // '1990-01-01, 2021-03-02 입사' 처럼 한 칸에 이어 적은 것
  const id = roles.findIndex(x => x.role === 'who' && x.key === 'rrn');
  return {
    name: nameOf(name),
    raw: spaced(name),
    at,
    id: spaced(who.id) || (first && !bornIn(first) && /\d/.test(first) && first.length < 16 ? spaced(first) : ''),
    birth: bornIn(first) || (id >= 0 ? bornIn(cells[id]) : ''),
    dept: spaced(who.dept),
    rank: spaced(who.rank) || rankOf(name),
    month: who.month,
    payday: dayIn(who.payday),
    earn,
    cut,
    work: list('work').map(({ i, key }) => ({ label: nameItem(columns[i]), key, n: hours(cells[i]), i })).filter(x => x.n),
    extra,
    rate: list('rate').map(({ i, key }) => ({ label: nameItem(columns[i]), key, won: row[i], i })).filter(x => x.won),
    listed,
    made,
    off,
    state: !seen ? 'bare' : wide ? 'off' : off.length ? 'near' : 'ok',
  };
}

// 표 하나의 합계 줄에 적힌 값(some)과, 읽은 사람을 더한 값(all 모두, seen 숨긴 줄은 빼고)
function sumsOf({ columns, totals }, { rows, g, n, d }, people) {
  const at = n ?? g ?? d;
  if (at === undefined) {
    return undefined;
  }
  const read = totals.length ? prove({ columns, people: totals }, {}).rows : [];
  const add = list => list.reduce((sum, row) => sum + (row[at] ?? 0), 0);
  return {
    what: { [n]: 'net', [g]: 'gross', [d]: 'cuts' }[at],
    some: totals.map((x, i) => ({ text: x.text, won: read[i][at] })).filter(x => x.won),
    all: add(rows),
    seen: add(rows.filter((_, i) => !people[i].hidden)),
    count: rows.length,
  };
}
// 대장의 합계 줄과 읽은 사람을 더한 것이 같은지. 빠진 사람을 알아내는 가장 좋은 길이다
// 쪽마다 표가 나뉜 대장은 모두를 더한 합계가 마지막 쪽에만 있기도 해서, 다 더한 것부터 견준다
function checkTotals(tables) {
  const some = tables.map(x => x.sums).filter(Boolean);
  const { what } = some.find(x => x.some.length) ?? {};
  if (!what) {
    return undefined;
  }
  const add = key => some.reduce((sum, x) => sum + x[key], 0);
  const whole = some.length === tables.length && some.every(x => x.what === what) ? { all: add('all'), seen: add('seen'), count: add('count') } : undefined;
  const same = (won, x) => Boolean(x) && [x.all, x.seen].some(y => Math.abs(won - y) <= Math.max(NEAR, x.count));
  const grand = some.flatMap(x => x.some).find(x => same(x.won, whole));
  if (grand) {
    return { ok: true, what, won: grand.won, text: grand.text, count: 1 };
  }
  const each = some.filter(x => x.some.length).map((x) => {
    const good = x.some.find(y => same(y.won, x));
    if (good || same(x.some.reduce((sum, y) => sum + y.won, 0), x)) { // 소계만 있을 때는 소계를 더해 본다
      return { ok: true, what: x.what, won: good?.won ?? x.all, text: good?.text ?? '소계' };
    }
    const top = x.some.reduce((a, b) => (b.won >= a.won ? b : a));
    const made = [x.all, whole?.all ?? x.all].sort((a, b) => Math.abs(a - top.won) - Math.abs(b - top.won))[0];
    return { ok: false, what: x.what, won: top.won, made, text: top.text };
  });
  return each.find(x => !x.ok) ?? { ...each[0], count: each.length };
}

// 손님에게 물어볼 칸. what: 'side' 지급인지 공제인지 모름(맞춰 볼 합계가 없거나 안 맞음), 'name' 돈은 맞는데 제목이 비어 있음
function asksOf({ columns }, { roles, rows }, names, people) {
  return columns.flatMap((x, i) => {
    const mine = rows.map((row, k) => [row[i], people[k]]).filter(([n]) => n);
    if (!mine.length || !(x.unknown || x.nameless)) {
      return [];
    }
    const { role, fixed } = roles[i];
    const sure = fixed || (['earn', 'cut'].includes(role) ? mine.every(([, p]) => ['ok', 'near'].includes(p.state)) : mine.every(([, p]) => p.state === 'ok'));
    const what = !sure ? 'side' : x.nameless && !x.called && ['earn', 'cut'].includes(role) ? 'name' : '';
    return what ? [{ i, name: names[i], text: nameItem(x), what, role, some: mine.slice(0, 3).map(([n, p]) => ({ won: n, name: p.name })), count: mine.length }] : [];
  });
}

// 이름 없이 금액만 적힌 줄. 위의 사람들을 더한 것이거나 '누계', '전월', '증감' 이 적힌 것은 합계 줄이고, 아니면 빠진 사람일 수 있어서 알린다
const ADDED = /계|합|증감|전월|전년|지난달|평균|차액|차이|누적|총/;
function unnamed({ columns, loose, totals }, { rows, g, n, d }) {
  const at = n ?? g ?? d;
  if (at === undefined || !loose.length) {
    return { totals, loose: [] };
  }
  const read = prove({ columns, people: loose }, {}).rows;
  const all = rows.reduce((sum, row) => sum + (row[at] ?? 0), 0);
  const some = loose.map((x, i) => ({ ...x, won: read[i][at] })).filter(x => x.won);
  const isAll = x => rows.length > 1 && Math.abs(x.won - all) <= Math.max(NEAR, rows.length);
  const isAdded = x => ADDED.test(flat(x.cells.filter(y => typeof y === 'string' && /[가-힣]/.test(y)).join('')));
  return { totals: [...totals, ...some.filter(isAll).map(x => ({ ...x, text: '이름 없는 줄' }))], loose: some.filter(x => !isAll(x) && !isAdded(x)).map(x => ({ at: x.at, won: x.won })) };
}

// 건강보험과 장기요양보험을 바꾸어 적거나 읽은 듯한 대장. 장기요양은 건강보험의 13% 쯤이다
function swapped(people) {
  const of = (person, key) => person.cut.filter(x => x.key === key).reduce((sum, x) => sum + x.won, 0);
  const some = people.map(x => [of(x, 'health'), of(x, 'care')]).filter(([a, b]) => a > 0 && b > 0);
  return some.length > 0 && some.filter(([a, b]) => b > a).length * 2 > some.length;
}

function tableInfo(given, kinds, hidden) {
  const seen = new Map();
  const names = given.columns.map((x) => {
    const key = keyOf(x);
    const nth = seen.get(key) ?? 0;
    seen.set(key, nth + 1);
    return nth ? `${key}#${nth + 1}` : key;
  });
  const own = Object.fromEntries(names.map((name, i) => [i, kinds[name]]).filter(x => x[1]?.kind).map(([i, { kind, key }]) => [i, { kind, key }]));
  const columns = given.columns.map((x, i) => (kinds[names[i]]?.called ? { ...x, called: kinds[names[i]].called } : x));
  const proof = prove({ ...given, columns }, own);
  const { totals, loose } = unnamed({ ...given, columns }, proof);
  const table = { ...given, columns, totals, loose };
  const people = table.people.map((x, i) => ({ ...personOf(x, table, proof, proof.rows[i]), hidden: !table.flip && hidden.has(x.at) }));
  return { table, proof, names, people, asks: asksOf(table, proof, names, people), sums: sumsOf(table, proof, people) };
}

// 모든 줄에 같은 회사 이름이 적힌 칸
function firmOf(tables) {
  const found = tables.flatMap(({ table: { columns, people } }) => columns.map((x, i) => /^(?:회사|회사명|상호|상호명|사업장|사업장명|업체명|법인명)$/.test(flat(x.text)) && people.length > 1 ? Array.from(new Set(people.map(p => spaced(p.cells[i])))) : []));
  return found.find(x => x.length === 1 && x[0])?.[0] ?? '';
}

// 지점마다 더한 것을 모아 적은 작은 표. 이름 자리에 지점이 적혀 있어서 사람으로 읽힌다
function leaveSums(tables) {
  const sums = tables.map(({ people, table }) => new Set([
    ...['gross', 'net'].map(x => people.reduce((sum, p) => sum + (p.listed[x] ?? 0), 0)),
    ...table.totals.flatMap(x => x.cells.map(won).filter(y => Math.abs(y) > 999)), // 지점마다의 소계
  ].filter(Boolean)));
  return tables.filter(({ people }, i) => !people.length || !people.every(p => [p.listed.gross, p.listed.net].some(x => x) && tables.some((_, k) => k !== i && !tables[k].people.some(y => y.name === p.name) && [p.listed.gross, p.listed.net].filter(Boolean).every(x => sums[k].has(x)))));
}

// 한 대장이 쪽마다 다른 시트로 나뉜 것('Table 1', 'Table 2')과, 사람마다 시트가 하나인 것을 한 표로 잇는다
const NUMBERED = /^(?:table|page|sheet|시트|쪽|페이지|p)?[\s_.-]*\d+$/i;
function bind(read) {
  const sign = ({ tables }) => tables.length === 1 && !tables[0].flip ? JSON.stringify([tables[0].tall, tables[0].columns.map(x => [flat(x.groups.join('/')), flat(x.text)])]) : '';
  const apart = read.filter(x => x.parts);
  const out = [];
  read.forEach((one) => {
    if (one.parts && apart.length > 1) {
      one === apart[0] && out.push({ ...one, name: '', sheets: apart.map(x => x.name), tables: [finish({ ...join(apart.flatMap(x => x.parts)), from: 'apart', flip: false, tall: 1 })], hidden: [] });
      return;
    }
    const last = out[out.length - 1];
    if (last && !last.parts && sign(one) && sign(last) === sign(one) && NUMBERED.test(last.name) && NUMBERED.test(one.name)) {
      const [a, b] = [last.tables[0], one.tables[0]];
      out[out.length - 1] = { ...last, tables: [{ ...a, people: [...a.people, ...b.people], totals: [...a.totals, ...b.totals], loose: [...a.loose, ...b.loose] }], hidden: [] };
      return;
    }
    out.push(one);
  });
  return out;
}

// 일한 날과 시간이 다른 시트에 있으면 사번이나 이름으로 찾아 붙인다
function addWork(packs, sheets, { file, today }) {
  if (packs.every(x => x.people.some(p => p.work.length))) {
    return packs;
  }
  const others = sheets.flatMap(sheet => hoursOf(sheet).map(x => ({ ...x, sheet: sheet.name, month: factsOf(x.around, { sheet: sheet.name, file, today }).month })));
  return packs.map((pack) => {
    const some = others.filter(x => x.sheet !== pack.sheet && (x.month === pack.month || !x.month || others.length === 1));
    if (pack.people.some(p => p.work.length) || !some.length) {
      return pack;
    }
    const lines = some.flatMap(({ columns, people }) => people.map(x => ({
      name: flat(nameOf(x.name)),
      id: flat(x.cells[columns.findIndex(y => y.key === 'id')]),
      work: columns.map((y, i) => ({ label: nameItem(y), key: y.key, n: y.kind === 'work' ? hours(x.cells[i]) : 0, i })).filter(y => y.n),
    })));
    return {
      ...pack,
      people: pack.people.map((p) => {
        const mine = lines.filter(x => p.id && x.id ? x.id === flat(p.id) : x.name === flat(p.name));
        return mine.length === 1 ? { ...p, work: mine[0].work } : p;
      }),
      also: some[0].sheet,
    };
  });
}

const isPaid = least => ({ earn, listed }) => [...earn.map(x => x.won), listed.net, listed.gross].some(x => Math.abs(x ?? 0) >= least);
// 원이 아닌 단위로 적은 대장. 단위를 적어 두었어도 금액이 크면 원으로 적은 것이고, 적지 않았어도 한 달 급여가 만 원 남짓이면 원이 아니다
function unitOf(people, unit) {
  const under = most => people.filter(x => Math.max(x.made.gross, x.listed.gross ?? 0, x.listed.net ?? 0) < most).length * 2 > people.length;
  return unit && under(200000) ? { unit } : !unit && under(20000) ? { unit: '' } : {};
}
// 거의 모두 숫자가 맞지 않는 묶음. 급여대장이 아니라 거기에 넣을 숫자를 적는 시트이기 쉽다
const isOdd = ({ people }) => people.filter(x => x.state === 'off').length * 2 > people.length;

// 같은 달에 거의 같은 사람들을 적은 다른 묶음. '12월' 과 '12월 (2)' 처럼 어느 것이 마지막으로 고친 것인지 모른다
export function rivalsOf(packs, pack) {
  const nets = new Map(pack.people.map(x => [flat(x.name), x.made.net]));
  const names = new Set(nets.keys());
  const isSame = x => x.people.every(p => Math.abs((nets.get(flat(p.name)) ?? Number.NaN) - p.made.net) <= NEAR); // 같은 금액을 한 장씩 나누어 적은 명세서 시트
  return packs.filter(x => x !== pack && (isOdd(pack) || !isOdd(x)) && !isSame(x) && x.month === pack.month && x.bonus === pack.bonus && x.people.filter(p => names.has(flat(p.name))).length * 2 >= Math.max(1, Math.min(x.people.length, pack.people.length)) && x.people.some(p => p.earn.length && p.listed.net !== null) === pack.people.some(p => p.earn.length && p.listed.net !== null));
}

// 시트들 → 고를 수 있는 묶음들. 한 묶음이 한 달치다. 가장 그럴듯한 것이 맨 앞이다
// kinds: 손님이 고친 칸의 뜻 { 칸 이름: { kind, key } }, today: 오늘
export function packsOf(sheets, { file = '', today, kinds = {} }) {
  const shown = sheets.filter(x => x.state === 'visible');
  const some = shown.length ? shown : sheets;
  const read = some.map((sheet, at) => ({ at, name: sheet.name, hidden: sheet.hidden ?? [], ...readSheet(sheet, { sheet: sheet.name, file, today }) })).filter(x => x.tables.length);
  const packs = bind(read).flatMap(({ name, sheets: joined, tables: given, hidden, at }) => {
    const tables = leaveSums(given.map(table => tableInfo(table, kinds, new Set(hidden))));
    const paid = tables.filter(x => x.people.some(p => p.earn.length));
    const mine = paid.length ? paid : tables;
    const names = new Set(mine.flatMap(x => x.people.map(p => flat(p.name))));
    const about = factsOf(mine[0]?.table.around ?? [], { sheet: name, file, today, names });
    const owns = mine.map(({ table }) => factsOf(table.above ?? [], { today, names, like: about.month }));
    const groups = new Map();
    mine.forEach((one, t) => {
      one.people.forEach((person) => {
        const near = owns[t].month || about.month;
        const month = person.month === undefined ? near : monthIn(person.month, Number((near || today).slice(0, 4))) || near;
        groups.set(month, [...groups.get(month) ?? [], { ...person, payday: person.payday || (month === owns[t].month ? owns[t].payday : ''), table: t }]);
      });
    });
    return Array.from(groups, ([month, people]) => ({
      id: `${at}|${month}`,
      sheet: name,
      ...(joined ? { sheets: joined } : {}),
      month,
      payday: people.map(x => x.payday).find(Boolean) ?? (month === about.month ? about.payday : ''),
      firm: firmOf(mine) || (about.firm ?? ''),
      sure: Boolean(about.sure),
      bonus: BONUS.test(name) && !/급여|월급|임금/.test(name),
      tables: mine,
      total: checkTotals(mine),
      asks: mine.flatMap(x => x.asks),
      loose: mine.flatMap(x => x.table.loose),
      swapped: swapped(people),
      ...(about.clash ? { clash: about.clash } : {}),
      ...unitOf(people, about.unit),
      people: people.filter(x => x.earn.length || x.cut.length || x.listed.net).map((x, i) => ({ ...x, i })),
      empty: people.filter(x => !(x.earn.length || x.cut.length || x.listed.net)).map(x => x.name).filter(x => !isBroken(x) && looksName(x) && !NOBODY.test(flat(x))),
    })).filter(x => x.people.filter(isPaid(about.unit ? 50 : 1000)).length * 2 > x.people.length); // 거래 내역처럼 이름과 숫자는 있지만 급여가 아닌 표를 거른다
  });
  const worth = ({ people, bonus }) => (people.some(x => x.listed.net !== null || x.listed.gross !== null) ? 2 : 0) + (people.some(x => x.cut.length) ? 1 : 0) + (people.some(x => x.earn.length) ? 2 : 0) - (bonus ? 1 : 0);
  return addWork(packs, some, { file, today }).map((x, i) => ({ ...x, i })).sort((a, b) => (worth(b) >= 3) - (worth(a) >= 3) || (a.month < b.month ? 1 : a.month > b.month ? -1 : 0) || DRAFT.test(a.sheet) - DRAFT.test(b.sheet) || isOdd(a) - isOdd(b) || worth(b) - worth(a) || b.people.length - a.people.length || a.i - b.i).map(({ i: _, ...x }) => x);
}
export { yearFor };
