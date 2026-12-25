// 명단이나 수납 장부를 아이마다 달마다 낸 돈으로 바꾼다. 아는 만큼만 옮기고, 모르는 것은 살펴볼 까닭(doubts)으로 남긴다
import { scan } from '../../rescue/csv.js';
import { read } from '../core/money.js';
import { bornIn, dayIn, flat, gradeIn, isRefund, isSum, isTotal, isUnpaid, labelOf, moneyIn, monthLabel, otherThan, whenIn } from './labels.js';
import { CHILD, EXTRAS, FIRST, TUITION, bornFrom } from './model.js';
import { blocks, tableOf, turned } from './table.js';

const [LITTLE, MUCH] = [1e4, 3e6]; // 한 달에 낸 돈이 이보다 적거나 많으면 숫자를 잘못 읽었는지 물어본다
const ALL = Array.from({ length: 12 }, (_, i) => i + 1);

const SECTIONS = /^(?:유치부|유아부|초등부|중등부|고등부|성인부|성인반|선수반|신규|신입|재원생?|퇴원생?|휴원생?|재등록|명단|미납자?)$/; // 명단 가운데에 끼워 적은 묶음의 이름

// ---- 사람 이름. '김 보기(초1)' 은 { name: '김보기', tail: '(초1)' }, '김보기A' 의 A 는 이름이 같은 아이를 가리려고 적은 것이다
export function personOf(x) {
  const text = String(x ?? '').normalize('NFC').replace(/[\s\u200B]+/g, ' ').trim();
  const [, main = '', tail = ''] = text.match(/^([^([{\d/,]*)(.*)$/) ?? [];
  const child = main.trim().replace(/ (?:모|부|맘|엄마|아빠|어머니|아버지|어머님|아버님|보호자)$/, '');
  const tight = /^[가-힣 ]+$/.test(child) && flat(child).length <= 5 ? flat(child) : child;
  const [, name, mark] = tight.match(/^([가-힣]{2,5}?)\s*([A-Za-z])$/) ?? [undefined, tight, ''];
  const plain = name.replace(/ ?(?:어린이|학생|원생|회원|님|군|양)$/, '');
  const real = [...plain].length >= 2 && [...plain].length <= 20 && /^\p{L}[\p{L}\p{M} .'-]*$/u.test(plain) && !labelOf(plain) && !isTotal(plain) && !SECTIONS.test(plain);
  return real ? { name: plain, tail: `${mark}${tail.trim()}` } : undefined;
}
// 신청인과의 관계. 명단에는 거꾸로 '모, 부' 라고 적은 것이 많다
function relationOf(x) {
  const text = flat(x);
  return /^(?:모|부|어머니|아버지|엄마|아빠|부모|자|녀|자녀|아들|딸|장남|장녀|차남|차녀)$/.test(text) ? CHILD : /^(?:조모|조부|조부모|할머니|할아버지|손자|손녀|손자녀)$/.test(text) ? '손자녀' : text.slice(0, 10);
}
const digits = x => String(x ?? '').replace(/\D/g, '');

// 이름 뒤에 바로 붙인 글자나 수는 이름이 같은 아이를 가리려고 적은 것이다: '김보기A', '김보기2'
const markOf = ({ tail }) => tail.match(/^(?:[A-Za-z]|\d)(?![A-Za-z\d])/)?.[0];

// ---- 표 한 줄 → { name, tail, parent, relation, phone, birth, grade, fee, count, lump, cells: [{ year, month, …moneyIn }] }
function rowOf(cells, { at, parents, months, turn, told }, how, options) {
  const get = what => (at[what] === undefined ? '' : cells[at[what]] ?? '');
  const person = personOf(get('name'));
  if (!person) {
    return undefined;
  }
  const names = parents.map(c => personOf(cells[c])?.name).filter(Boolean);
  const relation = relationOf(get('relation'));
  const one = {
    ...person,
    parent: new Set(names).size === 1 ? names[0] : '', // 아버지와 어머니를 다 적었으면 누가 신청할지 모른다
    relation: relation || CHILD,
    phone: digits(get('phone')).length > 7 ? digits(get('phone')) : '',
    birth: bornIn(get('birth')),
    grade: gradeIn(get('grade')) ?? gradeIn(person.tail.replace(/[()[\]]/g, ' ')),
    fee: moneyIn(get('fee')),
    count: Number(digits(get('count'))) || 0,
    lump: moneyIn(get('sum')),
    cells: [],
    out: undefined, // 수강료가 아니라서 뺀 줄이면 무엇인지
  };
  const what = `${flat(get('what'))} ${flat(get('state'))}`;
  one.out = otherThan(get('what'));
  const minus = isRefund(what);
  const year = told.year ?? options.year;
  if (how === 'months') {
    one.cells = months.map(({ c, month, year: y }, i) => ({ year: y ?? (turn > 0 && i >= turn && options.turn !== 'same' ? year + 1 : year), month, ...moneyIn(cells[c]) }));
  }
  else if (how === 'log' || how === 'sheet') {
    const money = moneyIn(at.paid === undefined ? get('fee') : get('paid'));
    const day = dayIn(get('day'), year) ?? whenIn(get('when'), year);
    const when = day ?? (how === 'sheet' && at.day === undefined ? { year, month: told.month } : undefined);
    const mark = moneyIn(get('state'));
    const paid = !money.none && !isUnpaid(get('state')) && !(how === 'sheet' && at.state !== undefined && mark.none); // 달마다 적는 명단에서 빈칸은 아직 안 낸 것이다
    minus && (money.won = -Math.abs(money.won ?? 0));
    one.cells = paid && when ? [{ ...when, ...money }] : [];
    one.noday = how === 'log' && paid && !when;
  }
  return one;
}

// ---- 이름이 같은 두 줄이 한 아이인지. true 한 아이, false 다른 아이, undefined 모름
function sameChild(a, b) {
  if (a.birth && b.birth) {
    return a.birth === b.birth;
  }
  const pairs = [[a.phone, b.phone], [a.parent, b.parent], [markOf(a), markOf(b)]].filter(([x, y]) => x && y);
  return pairs.length ? pairs.some(([x, y]) => x === y) : a.grade !== undefined && b.grade !== undefined && a.grade !== b.grade ? false : undefined;
}
const paidAt = one => new Set(one.cells.filter(x => !x.none).map(x => `${x.year}-${x.month}`));
const overlap = (a, b) => [...paidAt(a)].some(x => paidAt(b).has(x));

// 줄들을 아이마다 모은다. 장부에는 한 아이가 여러 번 나온다
function group(list, how) {
  const kids = new Map();
  list.forEach((one) => {
    const all = kids.get(one.name) ?? [];
    const known = all.find(kid => sameChild(kid, one) === true)
      ?? all.find(kid => sameChild(kid, one) === undefined && (how === 'log' || how === 'sheet' || (how === 'months' && (kid.table !== one.table || !overlap(kid, one)))));
    if (known) {
      const sure = sameChild(known, one);
      known.unsure ||= !sure && how !== 'log' && (known.table === one.table || overlap(known, one)); // 두 반을 다니는 한 아이인지, 이름이 같은 두 아이인지 모른다
      known.cells.push(...one.cells);
      known.rows += 1;
      ['parent', 'phone', 'birth', 'grade'].forEach(key => (known[key] = known[key] || one[key]));
      return;
    }
    all.push({ ...one, cells: [...one.cells], rows: 1 });
    kids.set(one.name, all);
  });
  const twins = new Set([...kids].filter(([, all]) => all.length > 1).map(([name]) => name));
  return { kids: [...new Set(list.map(x => x.name))].flatMap(name => kids.get(name)), twins };
}

// ---- 돈의 단위. 칸의 수가 모두 작으면 천 원이나 만 원 단위로 적은 것이다
const tiny = ({ small, won }) => small ?? (Math.abs(won) < LITTLE ? won : undefined);
function unitOf(list, told, fees) {
  const small = list.map(tiny).filter(x => x !== undefined).map(Math.abs);
  const big = list.filter(x => x.won !== undefined && tiny(x) === undefined).length;
  if (!small.length || small.length <= big) {
    return 1;
  }
  const middle = small.sort((a, b) => a - b)[Math.floor(small.length / 2)];
  const marks = middle === 1 || (fees && small.every(n => Number.isInteger(n) && n <= 31)); // 냈다고 1 을 적었거나, 수강료 칸이 따로 있고 달마다 낸 날을 적었다
  return marks ? 0 : told || (middle >= 30 ? 1000 : 10000);
}
function worth(cell, unit, fee) {
  if (cell.none) {
    return { won: 0 };
  }
  if (unit > 1 && tiny(cell) !== undefined) {
    return { won: Math.round(tiny(cell) * unit) };
  }
  if (cell.small !== undefined) {
    return unit === 0 ? { won: fee, mark: true } : { won: 0, odd: String(cell.small) };
  }
  return cell.paid ? { won: fee, mark: true } : { won: cell.won ?? 0, odd: cell.odd };
}

// 합계 칸. 달마다 적은 돈이 천 원 단위이면 합계도 천 원 단위다
function totalOf({ small, won }, unit) {
  const n = small ?? won ?? 0;
  return unit > 1 && n < 1e6 ? Math.round(n * unit) : small === undefined ? n : 0;
}

// ---- 공제되는 나이를 넘은 아이인지. 예능이 아닌 학원과 2025년까지 낸 것은 초등학교에 들어가기 전에 낸 것만 된다
const early = (year, kind) => kind === 'study' || year < FIRST;
export function isOld({ grade, birth }, year, kind) {
  if (early(year, kind)) {
    return grade > 1 || (grade === undefined && Boolean(birth) && birth < `${year - 7}-01-01`);
  }
  return grade > 2 ? !(birth >= bornFrom(year)) : grade === undefined && Boolean(birth) && birth < bornFrom(year);
}

// 그해 3월에 초등학교에 들어간 아이인지. 이런 아이는 입학 전인 1월과 2월에 낸 것만 된다
export function isNew({ grade, birth }, year, kind) {
  return early(year, kind) && (grade === 1 || (grade === undefined && Boolean(birth) && birth.startsWith(`${year - 7}-`)));
}

const feeOf = (kid, more, unit) => [kid.fee, more?.fee].filter(Boolean).map(x => worth(x, unit, 0).won).find(Boolean) ?? 0;
function settled(kid, more, { year, fee: common }, unit) {
  const fee = feeOf(kid, more, unit) || common;
  const won = ALL.map(() => 0);
  const doubts = [];
  const [blank, odd] = [[], []];
  kid.cells.filter(x => x.year === year).forEach((cell) => {
    const got = worth(cell, unit, fee);
    got.odd !== undefined && odd.push({ month: cell.month, text: got.odd });
    got.mark && !fee && blank.push(cell.month);
    won[cell.month - 1] += got.won;
  });
  // 돌려준 돈은 그달에 낸 돈에서 빼고, 모자라면 앞의 달에서 뺀다
  let back = 0;
  for (let i = 11; i >= 0; i--) {
    const left = won[i] - back;
    back = Math.max(0, -left);
    if (won[i] < 0 || (left !== won[i])) {
      doubts.some(x => x.kind === 'refund') || doubts.push({ kind: 'refund' });
    }
    won[i] = Math.max(0, left);
  }
  blank.length && doubts.push({ kind: 'fee', months: [...new Set(blank)].sort((a, b) => a - b) });
  odd.length && doubts.push({ kind: 'odd', list: odd });
  return { won, fee, doubts };
}

// ---- 낸 달을 적지 않은 명단: 금액 하나와 이름만 있다
function spread(kid, more, { fee: common, from, to, span }, unit) {
  const [amount, lump] = [feeOf(kid, more, unit) || common, totalOf(kid.lump, unit)];
  const won = ALL.map(m => (m >= from && m <= to ? amount : 0));
  if (lump || span === 'year') {
    return { won: ALL.map(() => 0), fee: 0, extra: [{ what: TUITION, won: lump || amount }].filter(x => x.won > 0), doubts: lump || amount ? [] : [{ kind: 'none' }] };
  }
  if (kid.count && kid.count < 12) {
    return { won: ALL.map(() => 0), fee: amount, extra: [{ what: TUITION, won: amount * kid.count }].filter(x => x.won > 0), doubts: amount ? [] : [{ kind: 'none' }] };
  }
  return { won: kid.count >= 12 ? ALL.map(() => amount) : won, fee: amount, extra: [], doubts: amount ? [] : [{ kind: 'none' }] };
}

// 표 맨 아래의 합계와 읽은 것의 합계가 다른 달
function wrongTotals(tables, rowsOf, unit, year) {
  return tables.flatMap((table) => {
    const line = [...table.rows].reverse().find(cells => cells.some(isSum) && !personOf(cells[table.at.name]));
    return !line
      ? []
      : table.months.filter(x => (x.year ?? table.told.year ?? year) === year).flatMap(({ c, month }) => {
        const told = totalOf(moneyIn(line[c]), unit);
        const got = rowsOf(table).reduce((sum, one) => sum + one.cells.filter(x => x.year === year && x.month === month).reduce((a, x) => a + worth(x, unit, worth(one.fee, unit, 0).won || 0).won, 0), 0);
        return told > 0 && told !== got ? [{ month, told, got }] : [];
      });
  });
}

// '1월' 만 적힌 줄 아래에 그달에 낸 아이들을 적은 표를 달마다 나눈다
function sections({ name = '', rows }) {
  const some = rows.map(cells => cells.filter(x => flat(x) !== ''));
  const alone = some.map(x => (x.length === 1 ? monthLabel(x[0]) : undefined));
  const at = alone.flatMap((x, r) => (x ? [r] : []));
  if (at.length < 2 || some.some(x => x.length > 1 && monthLabel(x[0]))) { // 달마다 한 줄인 표에서 아무도 안 낸 달일 수도 있다
    return [{ name, rows }];
  }
  const head = rows.slice(0, at[0]).filter(cells => cells.some(x => labelOf(x)?.what === 'name')); // 맨 위에 한 번만 적은 제목
  return at.map((r, i) => ({ name: `${name} ${alone[r].year ? `${alone[r].year}년 ` : ''}${alone[r].month}월`, rows: [...head, ...rows.slice(r + 1, at[i + 1])] }));
}
function tablesOf(sheets) {
  return sheets.flatMap(sections).flatMap(blocks).map((one) => {
    const table = tableOf(one);
    const bare = !table || (!table.months.length && !['paid', 'fee', 'sum'].some(what => table.at[what] !== undefined));
    const other = bare ? turned(one) : undefined;
    const flipped = other && tableOf(other);
    return flipped?.months.length ? flipped : table;
  }).filter(Boolean);
}

// 같은 날 받은 돈의 날짜를 첫 줄에만 적은 장부. 날짜 칸이 이름 칸보다 앞에 있을 때만 윗줄과 같은 날로 본다. → [[칸들, 윗줄의 날짜를 썼는지]]
function dated({ rows, at }) {
  let day = '';
  return rows.map((cells) => {
    if (at.day === undefined || at.day > at.name) {
      return [cells, false];
    }
    const own = flat(cells[at.day]) !== '';
    day = own ? (dayIn(cells[at.day], 2000) ? cells[at.day] : '') : day;
    return own || !day ? [cells, false] : [Object.assign([...cells], { [at.day]: day }), true];
  });
}

// 돈은 있는데 이름을 읽지 못한 줄. 조용히 빼지 않고 보여 준다
function lostIn({ rows, at, months }) {
  const money = [...months.map(x => x.c), at.paid, at.fee, at.sum].filter(c => c !== undefined);
  return rows.filter(cells => !personOf(cells[at.name]) && !cells.some(x => isTotal(x) || labelOf(x)?.what === 'name') && money.some(c => (moneyIn(cells[c]).won ?? 0) > 0))
    .map(cells => cells.map(x => String(x ?? '').trim()).filter(Boolean).slice(0, 4).join(' ').slice(0, 60));
}

// 이 명단이 그해의 어느 달들을 다루는지
function coversOf(how, tables, rows, { year, from, to, span }) {
  const months = rows.flatMap(x => x.cells.filter(y => y.year === year).map(y => y.month));
  if (how === 'months') {
    return ALL.filter(m => months.includes(m));
  }
  if (how === 'log') { // 낸 날이 있는 첫 달부터 마지막 달까지
    return ALL.filter(m => months.length && m >= Math.min(...months) && m <= Math.max(...months));
  }
  if (how === 'sheet') {
    return ALL.filter(m => months.includes(m) || tables.some(x => x.told.month === m && (x.told.year ?? year) === year));
  }
  return ALL.filter(m => span === 'year' || rows.some(x => x.lump.won) || (m >= from && m <= to));
}

// sheets: [{ name, rows: [[칸, …], …] }]
// options: { year 어느 해, kind 하는 일(KINDS), span '' | 'month' | 'year' 금액이 무엇인지, fee 모두에게 넣을 한 달 수강료, from, to 낸 달, unit 돈의 단위(0이면 저절로),
//            flat 달을 적은 명단이라도 금액을 한 달 수강료로 볼지, turn 'same' 이면 12월 뒤에 온 1월과 2월도 같은 해로 볼지, gap 'skip' 이면 날짜가 빈 줄을 뺄지 }
// → { how: 'months' 달이 가로로 | 'log' 낼 때마다 한 줄 | 'sheet' 달마다 표 하나 | 'fee' 금액만 | 'names' 이름만 | '', kids, years: 적혀 있던 해들, unit,
//     covers: 이 명단이 다룬 달들(그 밖의 달은 전에 적은 것을 그대로 둔다), aged: 학년이나 생년월일을 아는 아이 수, left: 수강료가 아니라서 뺀 것, noday: 날짜가 없어 뺀 줄 수, carried: 윗줄과 같은 날로 본 줄 수, lost: 이름을 읽지 못한 줄, wrong: 합계가 다른 달, month: 한 달 것만 적힌 명단이면 그 달, turn: 이듬해로 본 달이 있는지 }
export function roster(sheets, options) {
  const all = { span: '', fee: 0, from: 1, to: 12, unit: 0, kind: '', flat: false, turn: '', gap: '', ...options };
  const { year } = all;
  // 통장 입금내역과 명단을 맞춘 파일(/excel/deposits)이면 아이마다 한 줄인 두 시트만 읽는다. 나머지는 들어온 돈의 목록이다
  const tables = tablesOf(sheets[0]?.name === '입금 확인' ? sheets.filter(x => ['입금 확인', '달마다'].includes(x.name)) : sheets);
  // 제목만 있는 칸은 없는 것으로 본다. 다른 달의 시트에 적은 것이 있으면, 이 달에는 아무도 안 낸 것이다
  tables.forEach(one => one.blank.filter(what => !tables.some(x => x.at[what] !== undefined && !x.blank.includes(what))).forEach(what => delete one.at[what]));
  const kinds = tables.map(({ at, months, told }) => {
    const money = at.paid !== undefined || at.fee !== undefined;
    const dated = at.day !== undefined || at.when !== undefined;
    return months.length ? 'months' : told.month && at.when === undefined && money && !all.flat ? 'sheet' : dated && money ? 'log' : money || at.sum !== undefined ? 'fee' : 'names';
  });
  const how = ['months', 'log', 'sheet', 'fee', 'names'].find(x => kinds.includes(x)) ?? ''; // 한 파일에 여러 가지가 있으면 가장 자세한 것만 읽는다
  const used = tables.filter((_, i) => kinds[i] === how);
  const found = new Map(used.map(table => [table, (all.gap === 'skip' ? table.rows.map(cells => [cells, false]) : dated(table)).flatMap(([cells, carried]) => {
    const one = rowOf(cells, table, how, all);
    return one ? [{ ...one, table, carried: carried && one.cells.length > 0 }] : [];
  })]));
  const rows = [...found.values()].flat();
  const years = [...new Set(rows.flatMap(x => x.cells.map(y => y.year)))].sort((a, b) => b - a);
  const left = new Map();
  rows.filter(x => x.out).forEach(({ out, cells }) => {
    const sum = cells.reduce((a, x) => a + (x.won ?? 0), 0);
    const [count, won] = left.get(out) ?? [0, 0];
    left.set(out, [count + 1, won + sum]);
  });
  const some = rows.filter(x => !x.out);
  const loose = how === 'months' || how === 'log' || how === 'sheet' ? some.flatMap(x => x.cells) : some.flatMap(x => [x.fee, x.lump]);
  const fees = how === 'months' && some.filter(x => x.fee.won).length * 2 > some.length;
  const unit = all.unit || unitOf(loose, used.map(x => x.told.unit).find(Boolean), fees);
  // 다른 시트에 적힌 보호자와 학년도 쓴다. 이름이 같은 아이가 둘이면 누구 것인지 몰라서 쓰지 않는다
  const others = new Map();
  tables.filter(x => !used.includes(x)).flatMap(x => x.rows.map(cells => rowOf(cells, x, 'names', all)).filter(Boolean)).forEach(x => others.set(x.name, others.has(x.name) ? null : x));
  const { kids, twins } = group(some, how);
  const byMonth = ['months', 'log', 'sheet'].includes(how);
  const apart = kid => kids.filter(x => x.name === kid.name).every((x, _, all) => x.parent && all.filter(y => y.parent === x.parent).length === 1); // 보호자가 서로 달라서 다른 아이인 것이 뻔한지
  const ages = kid => (twins.has(kid.name) ? kid : { grade: kid.grade ?? others.get(kid.name)?.grade, birth: kid.birth ?? others.get(kid.name)?.birth });
  return {
    how,
    years,
    unit,
    covers: coversOf(how, used, some, all),
    aged: kids.filter(kid => ages(kid).grade !== undefined || ages(kid).birth).length,
    left: [...left].map(([what, [count, won]]) => ({ what, count, won })),
    noday: some.filter(x => x.noday).length,
    carried: some.filter(x => x.carried).length,
    lost: used.flatMap(lostIn),
    month: how === 'sheet' && used.length === 1 && used[0].at.day === undefined ? used[0].told.month : undefined,
    turn: used.some(x => x.turn > 0),
    wrong: how === 'months' ? wrongTotals(used, table => found.get(table), unit, year) : [],
    kids: kids.map((kid) => {
      const more = twins.has(kid.name) ? undefined : others.get(kid.name);
      const { won, fee, extra = [], doubts } = byMonth ? settled(kid, more, all, unit) : spread(kid, more, all, unit);
      const sum = [...won, ...extra.map(x => x.won)].reduce((a, b) => a + b, 0);
      const lump = byMonth ? totalOf(kid.lump, unit) : 0;
      const strange = [...won, ...extra.map(x => x.won)].filter(n => n > 0 && (n < LITTLE || n > (extra.length ? MUCH * 12 : MUCH)));
      const twice = how === 'log' && ALL.filter(m => kid.cells.filter(x => x.year === year && x.month === m && x.won > 0).length > 1).length > 2; // 달마다 두 번 낸 아이. 이름이 같은 두 아이일 수 있다
      const usual = fee || won.filter(Boolean).sort((a, b) => a - b)[Math.floor(won.filter(Boolean).length / 2)] || 0;
      return {
        name: kid.name,
        parent: kid.parent || more?.parent || '',
        relation: kid.parent ? kid.relation : more?.relation ?? kid.relation,
        fee: usual,
        won,
        extra: extra.filter(x => EXTRAS.includes(x.what)),
        old: isOld(ages(kid), year, all.kind),
        fresh: isNew(ages(kid), year, all.kind),
        doubts: [
          ...doubts,
          byMonth && !sum && !doubts.length && { kind: 'none' },
          lump > 0 && sum > 0 && lump !== sum && kid.rows === 1 && { kind: 'sum', told: lump },
          strange.length && { kind: 'size', won: strange[0] },
          twins.has(kid.name) && !apart(kid) && { kind: 'same' },
          (kid.unsure || twice) && { kind: 'joined' },
          /^\s*[,/&+]\s*[가-힣]{2,4}/.test(kid.tail) && { kind: 'two', text: `${kid.name}${kid.tail}` }, // 한 칸에 두 아이를 적었다
        ].filter(Boolean),
      };
    }),
  };
}

// ---- 붙여 넣은 글
// 달을 적은 말: '1~12월', '3월부터', '3월, 5월'. { months, rest: 그 말을 뺀 글 }
export function periodIn(text) {
  const range = (a, b) => ALL.filter(m => (a <= b ? m >= a && m <= b : m >= a || m <= b));
  const shapes = [
    [/(\d{1,2})\s*월?\s*(?:~|-|–|∼|부터)\s*(\d{1,2})\s*월(?:\s*까지)?/, (a, b) => range(a, b)],
    [/(\d{1,2})\s*월\s*(?:부터|~)(?:\s*쭉)?/, a => range(a, 12)],
    [/~?\s*(\d{1,2})\s*월\s*까지/, a => range(1, a)],
    [/(?:^|\s)(?:12\s*개월|열두\s*달|1년|일년|전체|모두|매달|매월)(?=\s|$)/, () => ALL],
    [/(^|[^\d.,])((?:\d{1,2}월?\s*[,·/\s]\s*)*\d{1,2}월)/, (_, __, whole) => whole.match(/\d{1,2}/g).map(Number)], // '1,3,5월', '1월 3월 5월'
    [/(?:^|\s)(\d{1,2})\s*[~\-]\s*(\d{1,2})(?=\s|$)/, (a, b) => range(a, b)],
  ];
  for (const [shape, take] of shapes) {
    const m = text.match(shape);
    const months = m ? take(Number(m[1]), Number(m[2]), m[0]) : [];
    if (m && months.length && [m[1], m[2]].every(x => !x || !/^\d+$/.test(x) || (Number(x) >= 1 && Number(x) <= 12)) && months.every(x => x >= 1 && x <= 12)) {
      return { months, rest: text.replace(m[0], `${/^\d*$/.test(m[1] ?? '') ? '' : m[1]} `) };
    }
  }
  return { months: undefined, rest: text };
}

const TALK = /(?:니다|니까|니당|[네어아해에예까지려세돼되워와줘]요)[.!~]*$/; // 인사하거나 부탁하는 글의 끝말. 이름이 아니다
// 한 줄에 한 명씩 적은 글을 표로 바꾼다. 이름, 보호자, 금액, 낸 달. 이름만 쉼표로 늘어놓은 것도 된다
function fromLines(text) {
  const rows = [];
  text.split(/\r?\n/).map(x => x.normalize('NFKC').trim().replace(/^(?:\d{1,3}[.)]\s*|[-*•·]\s*)/, '')).filter(Boolean).forEach((line) => {
    const { months, rest } = periodIn(line);
    const [, guardian = ''] = rest.match(/(?:보호자|학부모|신청인|어머니|아버지|엄마|아빠)\s*[:은는]?\s*([가-힣]{2,4})(?![가-힣])/) ?? [];
    const parent = TALK.test(guardian) ? '' : guardian; // '김보기 엄마예요'
    const money = (rest.match(/\d[\d,.]*\s*(?:만\s*\d*\s*천?|천)?\s*원?/g) ?? []).map(read).filter(n => n >= 1000);
    const words = rest.replace(/(?:보호자|학부모|신청인|어머니|아버지|엄마|아빠)\s*[:은는]?\s*[가-힣]{2,4}(?![가-힣])/, ' ').split(/[\s,/|]+/).filter(Boolean);
    if (TALK.test(rest.trim()) && !money.length && !months && !rest.includes(',')) { // '안녕하세요', '올해 명단입니다'
      return;
    }
    const names = words.map(x => x.replace(/(?:입니다|이에요|예요)[.!~]*$/, '')).filter(x => !TALK.test(x)).map(personOf).filter(Boolean).map(x => x.name).filter(x => /^[가-힣]{2,5}$/.test(x));
    if (names.length > 1 && !money.length && !months) { // '김보기, 이하늘, 박구름'
      names.forEach(name => rows.push([name, '', '', ...ALL.map(() => '')]));
    }
    else if (names.length) {
      const won = money[0] ?? '';
      rows.push([names[0], parent, won, ...ALL.map(m => (months?.includes(m) ? won || 'o' : ''))]);
    }
  });
  const dated = rows.some(cells => cells.slice(3).some(Boolean));
  const head = ['이름', '보호자', '수강료', ...dated ? ALL.map(m => `${m}월`) : []];
  return [head, ...rows.map(cells => cells.slice(0, head.length))];
}

// 붙여 넣은 글 → [{ name, rows }]. 엑셀에서 복사한 글은 칸 사이가 탭이다
export function sheetsFrom(text) {
  const rows = [];
  if (text.includes('\t')) {
    scan(text, '\t', cells => rows.push(cells));
    return [{ name: '', rows }];
  }
  scan(text, ',', cells => rows.push(cells));
  const wide = rows.filter(x => x.length > 2).length > rows.length / 2 && rows.slice(0, 5).some(cells => cells.some(x => labelOf(x)?.what === 'name'));
  return [{ name: '', rows: wide ? rows : fromLines(text) }];
}
