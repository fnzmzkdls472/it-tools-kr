// 한 줄에 항목 하나씩 적은 급여대장: '성명 | 항목 | 금액', '성명 | 구분 | 항목 | 금액', '성명 | 항목 | 지급 | 공제', '성명 | 지급항목 | 금액 | 공제항목 | 금액'. 이름은 첫 줄에만 적기도 한다
// 한 줄을 한 사람으로 읽으면 기본급만 있고 공제가 없는 명세서가 나간다
import { hours, won, writtenUnit } from './amount.js';
import { bare, flat, groupOf, isTotal, labelOf, spaced, unitIn } from './labels.js';
import { finish, has, looksName, meaning } from './table.js';

export const NAMED = { firm: '상호', month: '귀속월', payday: '지급일', id: '사번', name: '성명', birth: '생년월일', rrn: '주민등록번호', dept: '부서', rank: '직급' };
export const SIDES = { earn: '지급', cut: '공제', work: '근태' };
export const whoOf = x => labelOf(x)?.kind === 'who' ? labelOf(x).key : undefined;

const ITEM = /^(?:급여|임금|지급|공제|수당|항목)?(?:항목|항목명|항목명칭|내역|내역명|과목|과목명|수당명|명칭)$/;
const COST = /^(?:금액|금액원|항목금액|급여액|(?:지급|공제)(?:금액|액)?)$/;
const SPAN = /^(?:시간|시간수|일수|수량)$/;
const SIDE = /^(?:구분|항목구분|지급공제구분|지급\/공제|지급공제|급여구분|종류|유형)$/;
const isPaid = x => Number.isFinite(won(x));
const isNear = (a, b) => Math.abs(a - b) <= 3;
const sideOf = x => SIDES[groupOf(x)];
const isWho = x => ['name', 'id'].includes(whoOf(x));

// ---- 제목 줄
// lists: 항목 칸마다 { item 이름 칸, costs 금액 칸들, sides 금액 칸마다 지급인지 공제인지, span 시간 칸 }, extras: 그 옆에 따로 적은 실지급액이나 일한 날, side: '지급' 이나 '공제' 라고 줄마다 적은 칸
function headOf(rows, r) {
  const [cells, up] = [rows[r], rows[r - 1] ?? []];
  // '성명' 은 위아래로 합치고, '지급 | 공제' 아래에 '항목 | 금액' 을 적은 두 줄 제목
  const isTwo = !cells.some(isWho) && up.some(isWho) && up.every(x => !has(x) || whoOf(x) || groupOf(x) || labelOf(x)?.kind === 'sum');
  const titles = Array.from({ length: isTwo ? Math.max(cells.length, up.length) : cells.length }, (_, c) => (isTwo && !has(cells[c]) ? up[c] : cells[c]) ?? '');
  const texts = titles.map(bare);
  const all = Array.from(texts.keys());
  const spots = all.filter(c => ITEM.test(texts[c]));
  if (!spots.length || !titles.some(isWho)) {
    return undefined;
  }
  // 그 아래에 줄마다 항목 이름과 금액이 적혀 있는지. '지급내역' 을 여러 칸 위에 걸쳐 적은 대장이 더 흔하다
  const under = rows.slice(r + 1, r + 60);
  const isListed = ({ item, costs }) => {
    const some = under.filter(x => has(x[item]));
    return some.length > 0 && some.filter(x => typeof x[item] === 'string' && !isPaid(x[item]) && costs.some(c => isPaid(x[c]))).length * 2 > some.length;
  };
  const lists = spots.map((item, i) => {
    const own = all.slice(item + 1, spots[i + 1] ?? all.length);
    const costs = own.filter(c => COST.test(texts[c]));
    const both = costs.filter((c, k) => sideOf(titles[c]) && costs.findIndex(y => sideOf(titles[y]) === sideOf(titles[c])) === k);
    const [first = has(titles[item + 1]) ? undefined : item + 1] = costs; // '지급내역' 한 칸을 항목과 금액 위에 걸쳐 적은 것
    const isBoth = spots.length < 2 && both.length > 1;
    const upper = isTwo ? up.slice(0, item + 1).filter(has).pop() : undefined;
    const side = spots.length > 1 ? [titles[item], titles[first], upper].map(sideOf).find(Boolean) : undefined;
    return { item, costs: isBoth ? both : [first], sides: isBoth ? both.map(c => sideOf(titles[c])) : [side], span: own.find(c => SPAN.test(texts[c])) };
  }).filter(isListed);
  const used = new Set(lists.flatMap(x => [x.item, x.span, ...x.costs]));
  const rest = all.filter(c => !used.has(c));
  if (!lists.length || rest.some(c => ['earn', 'cut'].includes(labelOf(titles[c])?.kind))) { // '성명 | 내역 | 지급액 | 소득세 | 실지급액' 은 한 줄이 한 사람이다
    return undefined;
  }
  const isOne = lists.length < 2 && lists[0].costs.length < 2;
  const side = isOne ? rest.find(c => SIDE.test(texts[c]) && rows.slice(r + 1, r + 60).some(x => /지급|공제/.test(x[c] ?? ''))) : undefined;
  const who = titles.map(whoOf);
  const shop = titles.findIndex(x => /^(?:사업장|회사|상호|업체|법인)명?$/.test(bare(x)));
  if (shop >= 0 && who.some((key, c) => key === 'dept' && c !== shop)) { // '사업장' 과 '부서' 가 함께 있다
    who[shop] = 'firm';
  }
  return { titles, texts, lists, side, who, extras: rest.filter(c => ['sum', 'work'].includes(labelOf(titles[c])?.kind)) };
}

// ---- 줄마다 읽기
// { r 줄 번호, own 그 줄에 적힌 이름과 사번, list [{ name 항목, value 금액, isMore 옆에 따로 적은 것 }] }. items 에 항목의 뜻을 모은다
function linesOf(rows, at, { titles, texts, lists, side, who, extras }, items) {
  const nameItem = (text, groups) => {
    const name = `${groups.join('/')}|${flat(text)}`;
    items.has(name) || items.set(name, { text, groups, ...meaning({ text, groups }) });
    return name;
  };
  // '일수' 칸의 숫자를 시간이라고 적으면 안 된다. '수량' 은 연장과 야간일 때만 시간이다
  const unitOf = ({ span }) => (texts[span] === '일수' ? '일수' : unitIn(titles[span]) === '분' ? '분' : '시간');
  const isCounted = ({ span }, text) => texts[span] !== '수량' || ['over', 'night', 'holidayOver'].includes(labelOf(text)?.key);
  // 사번이나 부서 칸에 '합계' 라고 적은 줄은 모두를 더한 것이다
  const totalIn = cells => cells.slice(0, lists[0].item).find((x, c) => c !== side && typeof x === 'string' && isTotal(x));
  let [group, near, month] = ['', '']; // 바로 위에 적은 '지급' 과 '공제'. '소계' 가 무엇을 더한 것인지도 이것으로 안다. 귀속월도 첫 줄에만 적기도 한다
  const factsIn = (cells) => {
    const total = totalIn(cells);
    const own = Object.fromEntries(who.map((key, c) => [key, cells[c]]).filter(([key, x]) => NAMED[key] && has(x)));
    month = own.month ?? month;
    return { ...(total ? { name: total } : own), ...(month === undefined ? {} : { month }) };
  };
  return rows.slice(at + 1).map((cells, i) => {
    group = (side !== undefined && spaced(cells[side] ?? '')) || group;
    const list = lists.flatMap(x => x.costs.flatMap((c, k) => {
      const text = spaced(cells[x.item] ?? '');
      if (!text || !isPaid(cells[c])) {
        return [];
      }
      const known = side === undefined ? x.sides[k] ?? (isTotal(text) ? near : '') : /합계|총계|^계$/.test(flat(group)) ? '' : group;
      near = SIDES[labelOf(text)?.kind] ?? near;
      const groups = known ? [known] : [];
      const span = x.span !== undefined && has(cells[x.span]) && hours(cells[x.span]) && isCounted(x, text) ? [{ name: nameItem(unitOf(x), [...groups, text]), value: cells[x.span] }] : [];
      return [{ name: nameItem(text, groups), value: cells[c] }, ...span];
    }));
    const more = extras.filter(c => has(cells[c]) && (isPaid(cells[c]) || hours(cells[c]))).map(c => ({ name: nameItem(spaced(titles[c]), []), value: cells[c], isMore: true }));
    return { r: at + 1 + i, own: factsIn(cells), list: [...list, ...more] };
  }).filter(x => x.list.length || looksName(x.own.name ?? ''));
}

// ---- 누구의 줄인지 가르기
const isBlank = ({ own }) => !has(own.name) && !has(own.id);
const isSame = (own, facts) => ['id', 'name'].every(x => !has(own[x]) || flat(own[x]) === flat(facts[x] ?? ''));
const keyOf = facts => ['month', 'id', 'name'].map(x => flat(facts[x] ?? '')).join('|');
const isNamed = ({ facts }) => has(facts.name ?? facts.id) && !isTotal(facts.name ?? '');
// 이름마다 묶은 것 [{ at 첫 줄, facts, list 항목 → 금액들, low 이름 없는 줄에 적은 합계, rows }]. 누구의 줄인지 모르면 undefined
function blocksOf(lines, { isSum, isBase, spanAt }) {
  const named = lines.filter(x => !isBlank(x));
  const [names, last] = [named.map(x => keyOf(x.own)), named[named.length - 1]];
  const again = names.length - new Set(names).size;
  const isDown = !again || lines.slice(lines.indexOf(named[0]), lines.indexOf(last)).filter(isBlank).length > again; // 이름을 첫 줄에만 적었다
  const isSorted = !isDown && names.filter((x, i) => x !== names[i - 1]).length * 2 > new Set(names).size * 3; // 사람이 아니라 항목의 차례로 늘어놓았다
  const isLow = line => line.list.every(x => isSum(x.name));
  const next = []; // 줄마다 그다음에 이름이 적힌 줄의 차례
  for (let i = lines.length - 1, at = lines.length; i >= 0; i -= 1) {
    next[i] = at;
    at = isBlank(lines[i]) ? at : i;
  }
  if (isDown && !spanAt.size && isBlank(lines[0]) && !isLow(lines[0])) { // 이름을 가운데 줄에 적은 대장은 어디까지가 누구의 줄인지 모른다
    return undefined;
  }
  const sums = lines.flatMap(x => x.list.filter(y => isSum(y.name) && !y.isMore).map(y => y.name));
  const isSummed = new Set(sums).size < sums.length || lines.some(x => x.list.some(y => y.isMore && isSum(y.name))); // 사람마다 합계를 적었다
  const [blocks, open] = [[], new Map()];
  let [one, isTwin, isJoined] = [undefined, false, false];
  const [first] = lines.flatMap(x => x.list); // 거의 언제나 기본급이다
  // 이름이 빈 줄이 바로 위 분의 것인지. 이름을 세로로 합친 칸이면 그것으로 안다
  const isHis = (line, i) => {
    if (['dept', 'rank'].some(x => has(line.own[x]) && has(one.facts[x]) && flat(line.own[x]) !== flat(one.facts[x]))) { // 이름이 빠진 다른 부서의 분
      return false;
    }
    const [mine, his] = [spanAt.get(line.r), spanAt.get(one.at)];
    if (!has(one.facts.name ?? one.facts.id) || mine !== undefined) {
      return mine === his;
    }
    return isDown || isLow(line) || Boolean(!isSorted && lines[next[i]] && isSame(lines[next[i]].own, one.facts));
  };
  // 기본급이 또 나오면 이름이 같거나 이름이 빠진 다른 분이고, 이름 없이 합계만 또 나오면 모두를 더한 것이다. 기본급을 두 줄로 이어 적은 것은 그분의 것이다
  const isRepeat = ({ name, value, isMore }, { list }) => list.has(name) && !(isMore && list.get(name).every(x => won(x) === won(value)));
  const againIn = (line, i, known) => {
    if (isBlank(line)) {
      return line.list.find(x => isRepeat(x, known) && (isSum(x.name) || (isBase(x.name) && spanAt.get(line.r) === undefined && (!isSummed || Array.from(known.list.keys()).some(isSum)))));
    }
    // 이름을 첫 줄에만 적었으면 다음 이름까지가 그분의 줄이다
    return has(line.own.id) ? undefined : lines.slice(i, isDown ? next[i] : i + 1).flatMap(x => x.list).find(x => isRepeat(x, known) && (isDown || (isBase(x.name) && (isSorted || !known.last.includes(x.name)))));
  };
  lines.forEach((line, i) => {
    const isEmpty = isBlank(line);
    const isMine = one && (isEmpty ? isHis(line, i) : isSame(line.own, one.facts));
    const facts = isMine ? { ...one.facts, ...line.own } : line.own;
    const known = isEmpty ? isMine ? one : undefined : open.get(keyOf(facts));
    const other = known && againIn(line, i, known);
    isTwin ||= Boolean(other) && !isEmpty;
    if (known && !other) {
      isJoined ||= known !== one;
      one = known;
      one.facts = facts;
    }
    else {
      one = { at: line.r, facts: isEmpty ? isSum((other ?? line.list[0]).name) ? { name: '합계' } : {} : other ? line.own : facts, list: new Map(), low: new Set(), rows: [] };
      blocks.push(one);
    }
    isEmpty || open.set(keyOf(one.facts), one);
    one.isLate ||= isEmpty && isDown && !spanAt.size && one.list.size > 0 && !one.list.has(first.name) && line.list.some(x => x.name === first.name);
    one.rows.push(line.r);
    one.last = line.list.map(x => x.name);
    line.list.forEach(({ name, value, isMore }) => {
      if (!one.list.has(name)) {
        one.list.set(name, [value]);
        isEmpty && isSum(name) && !isMore && one.low.add(name);
      }
      else if (!isMore && !isSum(name)) {
        one.list.get(name).push(value);
      }
    });
  });
  const isLost = ({ facts }) => !has(facts.name ?? facts.id);
  // 항목의 차례로 늘어놓은 대장에 이름이 같은 분이 있거나, 첫 줄에만 이름을 적은 대장에 이름 없는 분이 더 많으면 누구의 줄인지 모른다
  const isMany = blocks.filter(isLost).length > blocks.filter(isNamed).length;
  const isLow_ = blocks.some((x, i) => isLost(x) && x.list.has(first.name) && blocks[i + 1] && isNamed(blocks[i + 1]) && !blocks[i + 1].list.has(first.name)); // 이름이 기본급보다 아래 줄에 있다
  return (isTwin && isJoined) || (isDown && (isMany || (!spanAt.size && isLow_))) ? undefined : blocks;
}

// ---- 이름 없이 적은 합계를 제자리에 놓기
const addUp = list => list.reduce((n, x) => n + (won(x) || 0), 0);
// 같은 항목이 두 줄이면 더한다. 시간은 '4시간' 이라고 적혀 있기도 하다
function added(list) {
  const unit = list.map(writtenUnit).find(Boolean);
  return unit ? `${Number(list.reduce((n, x) => n + (hours(x) || 0), 0).toFixed(4))}${unit}` : addUp(list);
}
function settle(blocks, { kindOf, isSum }) {
  const people = blocks.filter(isNamed);
  // 합계들(names)이 그분의 항목을 더한 것인지
  const isFit = (list, names) => {
    const add = kinds => Array.from(list).filter(([name]) => kinds.includes(kindOf(name).kind)).reduce((n, [, got]) => n + addUp(got), 0);
    const [gross, cuts] = [add(['earn', 'either']), add(['cut'])];
    const made = { earn: [gross], cut: [cuts], net: [gross - cuts] };
    return names.every(name => (made[kindOf(name).key] ?? [gross, cuts, gross - cuts]).some(x => isNear(x, won(list.get(name)[0]))));
  };
  // 이름을 가운데 줄에 적은 대장은 앞의 분의 공제 다음에 뒤의 분의 기본급이 나온다. 합계로 맞을 때만 그 차례로 적은 것으로 본다
  const isLost = ({ list, isLate }) => isLate && ![Array.from(list.keys()).filter(isSum)].some(x => x.length && isFit(list, x));
  if (people.some(isLost)) {
    return undefined;
  }
  // 이름 없는 줄에 적은 합계가 사람마다 있는 것이 아니면, 아래에 적은 모두의 합계를 마지막 분의 것으로 읽었을 수 있다
  const count = name => people.filter(x => x.list.has(name)).length;
  const rare = new Set(Array.from(new Set(people.flatMap(x => Array.from(x.low)))).filter(name => count(name) < people.length));
  const lost = people.map(x => ({ ...x, low: new Set(Array.from(x.low).filter(name => rare.has(name))) })).filter(x => x.low.size && !isFit(x.list, Array.from(x.low)))
    .map(({ rows, list, low }) => ({ at: rows[rows.length - 1], facts: { name: '합계' }, list: new Map(Array.from(low, name => [name, list.get(name)])), rows: [], from: list }));
  lost.forEach(({ list, from }) => list.forEach((_, name) => from.delete(name)));
  // 이름 없이 항목마다 모두를 더해 적은 것
  const all = new Map();
  people.forEach(({ list }) => list.forEach((got, name) => all.set(name, (all.get(name) ?? 0) + addUp(got))));
  const isWhole = ({ list }) => Array.from(list).filter(([name]) => !isSum(name)).every(([name, got]) => isNear(all.get(name) ?? 0, addUp(got)));
  const rest = blocks.filter(x => !isNamed(x)).map(x => (!has(x.facts.name) && x.list.size > 1 && isWhole(x) ? { ...x, facts: { name: '합계' } } : x));
  return { people, totals: [...rest.filter(x => has(x.facts.name)), ...lost], loose: rest.filter(x => !has(x.facts.name)) };
}

// ---- 한 사람이 한 줄인 표로 만들기
// { at 제목 줄, tables }. 이 꼴이 아니면 undefined 이고, 이 꼴인데 누구의 줄인지 모르면 tables 가 비어 있다
export function itemsOf({ rows, merges = [] }) {
  const at = rows.slice(0, 40).findIndex((_, r) => headOf(rows, r));
  if (at < 0) {
    return undefined;
  }
  const head = headOf(rows, at);
  const { lists, extras, who } = head;
  const items = new Map();
  const kindOf = name => items.get(name);
  const isSum = name => kindOf(name).kind === 'sum';
  const lines = linesOf(rows, at, head, items);
  const named = lines.filter(x => !isBlank(x) && !isTotal(x.own.name ?? ''));
  const paid = new Set(named.filter(x => x.list.length).map(x => keyOf(x.own)));
  if (!named.length || (lists.length < 2 && lines.length < paid.size * 2) || named.slice(0, 200).some(({ own }) => whoOf(own.name))) { // '성명 | 김보기 | 지급항목 | 금액' 아래의 '부서' 와 '직급' 은 이름이 아니다
    return undefined;
  }
  // '성명 | 내역 | 지급액 | 공제액 | 실지급액' 에 '급여 | 상여' 를 적은 것은 줄마다 지급과 공제와 합계가 다 있다. 한 줄에 항목 하나가 아니다
  const plain = lines.filter(x => !x.list.every(y => isSum(y.name)));
  const isBoth = ({ r }) => lists.length < 2 && lists[0].costs.length > 1 && lists[0].costs.every(c => won(rows[r][c]));
  const spots = extras.filter(c => labelOf(head.titles[c])?.kind === 'sum');
  const isRow = (x, i) => i && (isBlank(x) || isSame(x.own, plain[i - 1].own)) && spots.some(c => [x, plain[i - 1]].every(y => has(rows[y.r][c])) && won(rows[x.r][c]) !== won(rows[plain[i - 1].r][c]));
  if (plain.filter(isBoth).length * 3 > plain.length || plain.filter(isRow).length * 3 > plain.length) {
    return undefined;
  }

  const spanAt = new Map(); // 이름을 세로로 합친 칸의 줄 → 그 칸의 첫 줄
  merges.filter(([a, b, c, d]) => a > at && c > a && who.some((key, k) => key === 'name' && b <= k && k <= d)).forEach(([a, , c]) => {
    for (let r = a; r <= c; r += 1) {
      spanAt.set(r, a);
    }
  });
  const blocks = blocksOf(lines, { isSum, isBase: name => kindOf(name).key === 'base', spanAt });
  const settled = blocks && settle(blocks, { kindOf, isSum });
  if (!settled) {
    return { at, tables: [] };
  }
  const { people, totals, loose } = settled;
  const sizes = people.map(x => x.list.size).filter(Boolean);
  if (!sizes.length || sizes.reduce((n, x) => n + x, 0) < sizes.length * 2) {
    return undefined;
  }
  const facts = Object.keys(NAMED).filter(x => who.includes(x));
  const place = ({ text, groups }) => (/공제/.test(groups[0] ?? '') ? 1 : groups.length || labelOf(text)?.kind !== 'sum' ? 0 : 2);
  const order = Array.from(items).filter(([name]) => blocks.some(x => x.list.has(name)) || totals.some(x => x.list.has(name))).sort((a, b) => place(a[1]) - place(b[1])); // 지급, 공제, 합계의 차례로 둔다
  const columns = [...facts.map(x => ({ text: NAMED[x], groups: [] })), ...order.map(x => x[1])].map(({ text, groups }, c) => ({ o: 0, c, text, groups })).map(x => ({ ...x, kind: undefined, ...meaning(x) }));
  const lineOf = ({ at: r, facts: own, list, rows: some }) => ({
    at: r,
    rows: some,
    cells: [...facts.map(x => own[x] ?? ''), ...order.map(([name]) => {
      const got = list.get(name) ?? [];
      return got.length > 1 ? added(got) : got[0] ?? '';
    })],
  });
  return {
    at,
    tables: [finish({
      from: 'long',
      flip: false,
      tall: 1,
      around: rows.slice(Math.max(0, at - 12), at),
      columns,
      people: people.map(x => ({ ...lineOf(x), name: spaced(x.facts.name ?? x.facts.id) })),
      totals: totals.map(x => ({ ...lineOf(x), text: spaced(x.facts.name) })),
      loose: loose.map(lineOf),
    })],
  };
}
