// 읽은 칸이 맞는지 대장의 합계로 확인한다. 지급 항목을 더하면 지급합계, 공제 항목을 더하면 공제합계, 둘을 빼면 실지급액이어야 한다
// 이름만으로 모르는 칸은 모든 사람의 합계가 맞아떨어지는 쪽으로 정하고, 그래도 맞지 않는 사람은 맞지 않는다고 적는다
import { hours, won } from './amount.js';
import { bare, labelOf, spaced } from './labels.js';

const NEAR = 3; // 소수점 때문에 어긋날 수 있는 돈(원)
const SAMPLE = 60; // 칸의 뜻을 정할 때 보는 사람
const CASH = /^(?:현금|현금(?:지급|수령)(?:액)?|현금분|계좌|통장|상품권)$/;
const sums = (row, list) => list.reduce((n, [i, sign = 1]) => n + sign * (row[i] ?? 0), 0);

// 사람마다 칸의 돈. 비었거나 글이면 null
export function numbersOf({ columns, people }) {
  return people.map(({ cells }) => columns.map((_, i) => {
    const n = won(cells[i]);
    return Number.isFinite(n) ? n : null;
  }));
}

// 떼는 돈을 모두 음수(-109,250)로 적은 대장. 양수로 바꿔 놓고 본다. 그 안의 양수는 돌려준 돈이 된다
function upright(columns, rows) {
  const count = (i, sign) => rows.filter(row => row[i] && Math.sign(row[i]) === sign).length;
  const minus = i => count(i, -1) > count(i, 1) * 4;
  const cuts = columns.map((x, i) => i).filter(i => columns[i].kind === 'cut' && !['settle'].includes(columns[i].key));
  if (cuts.length < 1 || cuts.filter(minus).length * 2 <= cuts.filter(i => rows.some(row => row[i])).length) {
    return rows;
  }
  const turn = new Set(columns.map((x, i) => i).filter(i => columns[i].kind === 'cut' || (columns[i].kind === 'sum' && minus(i))));
  return rows.map(row => row.map((n, i) => turn.has(i) && n ? -n : n));
}

// ---- '이름 | 시급 | 근무시간 | 주휴수당 | 지급액' 처럼 급여 칸이 따로 없는 알바 표
// 지급액에서 적힌 항목을 뺀 나머지가 시급 × 시간과 같으면 그것이 기본급이다. 거의 모두에게 같을 때만 칸을 만들고, 같지 않은 분은 비워 둔다
// implied: 무엇을 보고 알았는지. 대장에 없는 칸이라서 화면에서 말해 주어야 한다
export function withBase(table) {
  const { columns, people } = table;
  const at = (kind, keys) => columns.map((x, i) => i).filter(i => columns[i].kind === kind && !columns[i].veiled && (!keys || keys.includes(columns[i].key)));
  const [plus, minus, rates] = ['earn', 'cut', 'rate'].map(kind => at(kind));
  const [totals, counts] = [at('sum', ['earn', 'net', 'paid', 'any']), at('work', ['hours', 'days', ''])];
  if (![people, totals, rates, counts, [...plus, ...minus]].every(x => x.length) || plus.some(i => columns[i].key === 'base')) {
    return table;
  }
  const rows = upright(columns, numbersOf(table));
  const many = people.map(({ cells }) => columns.map((_, i) => (counts.includes(i) ? hours(cells[i]) || 0 : 0)));
  let best = { good: 0 };
  totals.forEach(t => [minus, []].forEach(cuts => rates.forEach(r => counts.forEach((c) => {
    const left = rows.map(row => (row[t] ?? 0) - sums(row, plus.map(i => [i])) + sums(row, cuts.map(i => [i])));
    const isSame = left.map((n, k) => Math.abs(n - (rows[k][r] ?? 0) * many[k][c]) <= 10);
    const good = left.filter((n, k) => isSame[k] && n > 999).length;
    best = good > best.good ? { good, bad: isSame.filter(x => !x).length, left: left.map((n, k) => (isSame[k] && n > 999 ? n : '')), t, r, c } : best;
  }))));
  const { good, bad, left, t, r, c } = best;
  const isWritten = columns.some((_, i) => i !== t && rows.every((row, k) => !left?.[k] || Math.abs((row[i] ?? 0) - left[k]) <= 10)); // 이름을 몰라도 그 금액이 적힌 칸이 있으면 그 칸이 답이다
  if (!good || good < bad * 2 || isWritten) {
    return table;
  }
  const to = Math.min(...plus, ...minus);
  const put = (list, x) => [...list.slice(0, to), x, ...list.slice(to)];
  const blank = list => list.map(x => ({ ...x, cells: put(x.cells, '') }));
  return {
    ...table,
    columns: put(columns, { o: columns[to].o, c: columns[to].c - 0.5, text: '기본급', groups: [], kind: 'earn', key: 'base', implied: { total: columns[t], rate: columns[r], count: columns[c] } }),
    people: people.map((x, k) => ({ ...x, cells: put(x.cells, left[k]) })),
    totals: blank(table.totals),
    loose: blank(table.loose),
  };
}

// '급여 | 상여' 라는 큰 제목 아래마다 지급액과 세금을, 때로는 실지급액까지 따로 적은 대장. 그 지급액은 대장의 합계가 아니라 '급여', '상여' 라는 항목이고, 그 실지급액은 소계다
// 묶음마다의 합계가 맞고, 묶음을 모두 더한 것이 끝의 합계와 맞을 때만 그렇게 본다. 끝의 합계가 없으면 큰 제목이 저마다 다른 돈의 이름이어야 한다. 달마다 되풀이한 것(10월 | 11월)은 아니다
const WHEN = /(?:\d{2,4}[-./년])?\d{1,2}(?:월|분기)|\d{4}년?/g;
const payOf = x => (bare(x).match(/급여|급료|봉급|월급|주급|일당|상여|보너스|수당|성과|인센티브|소급|연차|퇴직|강의료|강사료|수수료|떡값|휴가비/g) ?? []).join('');
const isDated = tops => tops.some((x, i) => tops.some((y, k) => k < i && x !== y && bare(x).replace(WHEN, '') === bare(y).replace(WHEN, '')));
function grouped(columns, rows) {
  // 붙여 넣은 표는 합친 칸을 몰라서, 끝의 합계까지 마지막 큰 제목 아래로 읽힌다. 맞지 않으면 끝의 합계를 하나씩 묶음에서 빼 본다
  const last = columns.reduce((k, x, i) => (['earn', 'cut'].includes(x.kind) ? i : k), -1);
  const foot = columns.map((_, i) => i).filter(i => i > last && columns[i].kind === 'sum' && !columns[i].veiled).slice(-5);
  const isSame = (row, a, b) => !a.length || !b.length || Math.abs(sums(row, a) - sums(row, b)) <= NEAR;
  const isMost = isOk => rows.filter(isOk).length * 5 >= rows.length * 4;
  const seek = (k, most) => {
    const above = i => (foot.slice(foot.length - most).includes(i) ? '' : spaced(columns[i].groups?.[k] ?? ''));
    // '상여금' 아래의 '상여금 | 지급액' 에서 앞의 것은 큰 제목과 이름이 같아 윗제목이 없다. 바로 옆 묶음의 항목이다
    const beside = i => [i - 1, i + 1].filter(x => columns[x] && columns[x].o === columns[i].o).map(above).find(x => x && bare(x) === bare(columns[i].text));
    const topAt = i => above(i) || (columns[i].kind === 'earn' && beside(i)) || '';
    const tops = Array.from(new Set(columns.map((_, i) => topAt(i)))).filter(x => x && labelOf(x)?.kind !== 'sum');
    const blocks = tops.map((top) => {
      const own = isOf => columns.map((x, i) => [i]).filter(([i]) => topAt(i) === top && !columns[i].veiled && isOf(columns[i]));
      const [earn, cut] = ['earn', 'cut'].map(kind => own(x => x.kind === kind));
      const [paid, cuts, nets] = [['earn', 'paid'], ['cut'], ['net']].map(keys => own(x => x.kind === 'sum' && keys.includes(x.key)));
      return { top, earn, cut, paid, cuts, nets, plus: earn.length ? earn : paid, minus: cut.length ? cut : cuts };
    }).filter(x => x.plus.length);
    const isTwice = ['paid', 'cuts', 'nets'].some(x => blocks.filter(y => y[x].length).length > 1);
    // '급여' 아래에는 항목만, '상여' 아래에는 지급액만 적은 것. 그 지급액이 급여의 항목을 더한 것이면 상여가 아니라 대장의 합계다
    const isOnly = blocks.some(x => !x.earn.length && blocks.some(y => y.earn.length) && !isMost(row => Math.abs(sums(row, x.paid) - sums(row, blocks.flatMap(y => y.earn))) <= NEAR));
    if (!(isTwice || isOnly) || blocks.some(x => [x.paid, x.cuts, x.nets].some(y => y.length > 1)) || isDated(blocks.map(x => x.top))) {
      return undefined;
    }
    const isIn = i => blocks.some(x => x.top === topAt(i));
    const outer = kinds => columns.map((x, i) => [i]).filter(([i]) => !isIn(i) && !columns[i].veiled && kinds.includes(columns[i].kind));
    const [plus, minus] = [[...blocks.flatMap(x => x.plus), ...outer(['earn'])], [...blocks.flatMap(x => x.minus), ...outer(['cut'])]];
    const isWhole = i => [[], minus].some(x => isMost(row => Math.abs((row[i] ?? 0) - sums(row, plus) + sums(row, x)) <= NEAR));
    const totals = outer(['sum']).filter(([i]) => rows.some(row => row[i]));
    const isBlock = row => blocks.every(x => isSame(row, x.paid, x.earn) && isSame(row, x.cuts, x.cut) && (!x.nets.length || Math.abs(sums(row, x.nets) - sums(row, x.plus) + sums(row, x.minus)) <= NEAR));
    const isApart = isMost(isBlock) && rows.some(row => blocks.filter(x => sums(row, x.plus)).length > 1)
      && (totals.length ? totals.some(([i]) => isWhole(i)) : new Set(blocks.map(x => payOf(x.top)).filter(Boolean)).size === blocks.length);
    return isApart ? blocks : undefined;
  };
  const deep = columns.reduce((n, x) => Math.max(n, x.groups?.length ?? 0), 0);
  const tries = Array.from({ length: deep }, (_, k) => [0, ...foot.map((_, i) => i + 1)].map(most => [k, most])).flat();
  const blocks = tries.reduce((found, [k, most]) => found ?? seek(k, most), undefined) ?? [];
  const part = { kind: 'sum', key: 'part', soft: false, why: 'block' };
  const nameOf = ([i], top) => `${top} ${spaced(columns[i].text)}`;
  const keyOf = top => (labelOf(top)?.kind === 'earn' ? labelOf(top).key : /급여|급료|봉급|월급|주급/.test(bare(top)) ? 'base' : 'other');
  const to = new Map(blocks.flatMap(({ top, earn, cut, paid, cuts, nets }) => [
    ...paid.map(x => [x[0], earn.length ? part : { kind: 'earn', key: keyOf(top), soft: false, named: payOf(top) ? top : nameOf(x, top) }]),
    ...cuts.map(x => [x[0], cut.length ? part : { kind: 'cut', key: 'other', soft: false, named: nameOf(x, top) }]),
    ...nets.map(x => [x[0], part]),
  ]));
  return to.size ? columns.map((x, i) => (to.has(i) && !x.fixed ? { ...x, ...to.get(i) } : x)) : columns;
}

// '4대보험' 아래의 '합계' 나 '상여금 | 계' 의 계처럼 몇 항목만 더한 것은 대장의 합계가 아니라 소계다. 합계로 보면 나머지 항목이 갈 곳을 잃는다
// 묶음 안의 항목이나 바로 앞에 이어진 항목을 더한 것과 같고, 그 밖에도 같은 쪽 항목이 적혀 있을 때만 그렇게 본다
const ALL = /^(?:지급|공제|급여|임금)(?:내역|항목|사항)?$/; // 이 아래의 '계' 는 모두를 더한 것일 수 있어서 두고 묻는다
function partial(columns, rows) {
  const chains = columns.map(x => (x.groups ?? []).map(bare));
  const spots = columns.map((_, k) => k);
  const kindOf = k => (columns[k] && !columns[k].veiled ? columns[k].kind : '');
  const itemsOf = kind => spots.filter(k => kindOf(k) === kind && rows.some(row => row[k])).map(k => [k]);
  const isMade = (i, list) => {
    const own = rows.filter(row => row[i] || sums(row, list));
    return own.filter(row => Math.abs((row[i] ?? 0) - sums(row, list)) <= NEAR).length * 5 >= own.length * 4;
  };
  return columns.map((x, i) => {
    if (x.kind !== 'sum' || x.fixed || x.why) {
      return x;
    }
    const chain = chains[i];
    const { key } = labelOf(x.text) ?? {};
    const again = spots.filter(k => k !== i && kindOf(k) === 'sum' && bare(columns[k].text) === bare(x.text)); // 같은 이름의 합계가 또 있다
    const isVague = key === 'part' || (key === 'any' && !ALL.test(chain[chain.length - 1]));
    const money = spots.filter(k => k < i && ['earn', 'cut', 'sum'].includes(kindOf(k)));
    const near = kindOf(money[money.length - 1]);
    const stop = money.filter(k => kindOf(k) !== near).pop() ?? -1; // 바로 앞에 이어진 같은 쪽 항목들이 시작하는 자리
    const isPart = (set, isClear) => {
      const [kind, more] = ['earn', 'cut'].filter(y => itemsOf(y).some(([k]) => set.includes(k)));
      const all = itemsOf(kind);
      const own = all.filter(([k]) => set.includes(k));
      const hasBase = isInside => all.some(([k]) => columns[k].key === 'base' && set.includes(k) === isInside);
      return kind && !more && own.length < all.length && isMade(i, own)
        && (isClear || (hasBase(false) && !hasBase(true)) || spots.some(k => k !== i && kindOf(k) === 'sum' && isMade(k, all))); // 기본급을 빼고 더한 지급합계는 없다
    };
    const isSub = (chain.length > 0 && isPart(spots.filter(k => chain.every((y, n) => chains[k][n] === y)), isVague || again.some(k => chains[k].join('/') !== chain.join('/'))))
      || isPart(spots.filter(k => k > stop && k < i), again.length > 0);
    return isSub ? { ...x, key: 'part', soft: false, why: 'block' } : x;
  });
}

// '기본급 | 식대 | 월급여' 의 월급여나 '급여 | 3.3% | 월급' 의 월급처럼, 앞의 것을 더하고 뺀 것과 같은 칸은 항목이 아니라 합계다
// 다만 급여를 두 번에 똑같이 나누어 주었거나 두 과목의 강의료가 같은 것일 수도 있다. 그때 합계로 보면 반만 적힌 명세서가 나간다
const WHOLE = /^(?:월|\d{1,2}월|당월|금월)?(?:급여|급료|월급|임금|보수|봉급|노임|인건비|노무비|페이|pay)(?:액|총액)?$/; // 한 달 것을 통틀어 부르는 이름
const BASIC = /^(?:월?기본급(?:여|액)?|본봉)$/;
const AGREED = /^(?:약정|계약|책정|협의)?(?:월급여?액?|연봉월액|포괄임금)$/; // 기본급 칸이 따로 있으면, 정해 둔 한 달 금액을 참고로 적은 것이다
function summed(given, rows) {
  const columns = partial(grouped(given, rows), rows);
  const spot = x => (x.o ?? 0) * 1000 + x.c;
  const isNear = (a, b) => Math.abs(a - b) <= NEAR;
  const called = x => bare(x.text).replace(/\d+/g, '');
  const nameOf = x => bare([...x.groups ?? [], x.text].join('/'));
  const can = {
    earn: x => (x.key === 'base' || x.unknown) && !/^(?:기본|본봉|월?기본|시급|일급)/.test(bare(x.text)),
    cut: x => x.key === 'other' || x.unknown, // '원천징수계' 처럼 이름을 모르는 공제합계
  };
  const isBasic = y => y.kind === 'earn' && BASIC.test(bare(y.text));
  return columns.map((x, i) => {
    if (x.kind === 'skip' && x.unknown && !x.fixed && AGREED.test(bare(x.text)) && columns.some(isBasic)) { // '약정월급 | 기본급'
      return { ...x, why: 'agreed' };
    }
    // 대장 오른쪽에 '연장시간 | 시급 | 연장수당' 하고 셈한 것을 다시 적어서 이름도 금액도 같은 칸
    const isTwin = ['earn', 'cut'].includes(x.kind) && x.key !== 'base' && nameOf(x) && columns.some((y, k) => k !== i && y.kind === x.kind && spot(y) < spot(x) && nameOf(y) === nameOf(x) && rows.every(row => (row[k] ?? 0) === (row[i] ?? 0)))
      && new Set(rows.map(row => row[i]).filter(Boolean)).size > 1;
    if (x.fixed || x.named || (!isTwin && !can[x.kind]?.(x))) {
      return x;
    }
    const list = isOf => columns.map((y, k) => [k, y]).filter(([k, y]) => k !== i && !y.veiled && isOf(y)).map(([k]) => [k]);
    const isFore = y => spot(y) < spot(x);
    const own = rows.filter(row => row[i]);
    const many = (row, some) => some.filter(([k]) => row[k]).length > 1;
    // 더한 값과 모두 같은지(all). 여럿을 더한 값과 같은 분이 둘 이상이고 절반을 넘으면(most) 나머지 분의 줄이 틀린 것이다
    const made = (plus, minus = []) => {
      const good = own.filter(row => sums(row, plus) && isNear(row[i], sums(row, plus) - sums(row, minus)));
      const sure = good.filter(row => many(row, [...plus, ...minus])).length;
      return good.length > 0 && good.length === own.length ? 'all' : sure > 1 && sure * 2 > own.length ? 'most' : '';
    };
    // 합계나 실지급액 칸이 있으면 그것이 답이다. 이 칸을 넣지 않아야(0) 맞는지, 넣어야(1) 맞는지
    const all = ['earn', 'cut'].map(kind => list(y => y.kind === kind));
    const [same, sign] = x.kind === 'earn' ? [all[0], 1] : [all[1], -1];
    const isRight = times => columns.some((y, k) => y.kind === 'sum' && [x.kind, 'net'].includes(y.key) && own.every(row => row[k] !== null
      && isNear(row[k], y.key === 'net' ? sums(row, all[0]) - sums(row, all[1]) + sign * times * row[i] : sums(row, same) + times * row[i])));
    if (isRight(1)) {
      return x;
    }
    if (isTwin) {
      return { ...x, kind: 'skip', key: '', unknown: false, why: 'twin' };
    }
    const [earn, cut, vague] = [y => y.kind === 'earn', y => y.kind === 'cut', y => y.unknown && y.kind === 'skip'].map(isOf => list(y => isOf(y) && isFore(y)));
    // 이름을 모르는 칸은 두 분 넘게 맞거나 셋 넘게 더한 것이어야 합계로 본다. 하나만 보면 우연히 같을 수 있다
    if (x.key !== 'base' && own.length < 2 && !own.some(row => (x.kind === 'cut' ? cut : earn).filter(([k]) => row[k]).length > 2)) {
      return x;
    }
    const goesOn = kinds => list(y => kinds.includes(y.kind) && !isFore(y)).some(([k]) => own.some(row => row[k])); // 뒤에 항목이 더 있으면 소계다
    if (x.kind === 'cut') {
      return made(cut) && own.some(row => many(row, cut)) ? { ...x, kind: 'sum', key: goesOn(['cut']) ? 'part' : 'cut', why: 'sum' } : x;
    }
    const isAgain = earn.some(([k]) => called(columns[k]) === called(x)); // '1~15일 급여 | 16~31일 급여'
    // 앞의 칸이 하나뿐이면 '기본급 | 급여', '강의료 | 급여' 처럼 하나를 통틀어 부르는 이름이고 모두에게 적혀 있을 때만 합계다
    const isWhole = earn.length === 1 && columns[earn[0][0]].key === 'base' && WHOLE.test(bare(x.text)) && (BASIC.test(bare(columns[earn[0][0]].text)) || rows.every(row => !row[earn[0][0]] || row[i]));
    const isSum = made(earn, cut) && (isRight(0) || (!isAgain && (isWhole || own.some(row => many(row, [...earn, ...cut])))));
    if (isSum || (!isAgain && vague.length && made([...earn, ...vague], cut) && own.some(row => many(row, [...earn, ...vague])))) {
      const isNet = own.some(row => sums(row, cut));
      return { ...x, kind: 'sum', key: goesOn(isNet ? ['earn', 'cut'] : ['earn']) ? 'part' : isNet ? 'net' : 'earn', why: 'sum' };
    }
    const base = columns.findIndex((y, k) => k !== i && isBasic(y));
    const isAgreed = base >= 0 && AGREED.test(bare(x.text)) && own.some(row => row[base]) && own.every(row => row[i] >= (row[base] ?? 0));
    const later = list(y => y.kind === 'earn' && !isFore(y)); // 더한 것을 앞에 적은 대장
    if (own.some(row => many(row, later)) && made(later) && (made(later) === 'all' || !isAgreed)) {
      return { ...x, kind: 'sum', key: 'earn', why: 'sum' };
    }
    return isAgreed ? { ...x, kind: 'skip', key: '', why: 'agreed' } : x;
  });
}

// ---- 합계 칸 고르기
// 이름이 '합계' 나 '지급액' 뿐이면 무슨 합계인지 모른다. 셋(지급합계, 공제합계, 실지급액)이 가장 많은 사람에게 맞는 짝을 고른다
function pickSums(columns, rows) {
  const used = columns.map((x, i) => i).filter(i => columns[i].kind === 'sum' && columns[i].why !== 'block' && rows.some(row => row[i]));
  const firstCut = columns.findIndex(x => x.kind === 'cut');
  const order = (a, b) => columns[a].o - columns[b].o || columns[a].c - columns[b].c;
  const can = (key, i) => {
    const mine = columns[i].key;
    return mine === key ? 0 : mine === 'any' ? 1 : mine === 'paid' ? (key === 'cut' ? 9 : 1) : mine === 'part' ? 4 : columns[i].soft ? 2 : 9;
  };
  // 실지급액이라고 적힌 칸이 없으면, 맨 끝의 이름을 모르는 돈 칸이 보낸 돈일 수 있다
  const money = columns.map((x, i) => i).filter(i => (['earn', 'cut', 'sum'].includes(columns[i].kind) || columns[i].unknown) && rows.some(row => Math.abs(row[i] ?? 0) > 999)).sort(order);
  const last = money[money.length - 1];
  const vague = columns.map((x, i) => i).filter(i => columns[i].unknown && rows.some(row => row[i]));
  const isTail = i => columns[i].unknown || (columns[i].key === 'settle' && !/연말|중도|퇴직/.test(columns[i].text))
    || (columns[i].kind === 'sum' && columns[i].key === 'earn' && [...vague, ...columns.map((x, k) => k).filter(k => columns[k].kind === 'cut')].some(k => order(k, i) < 0)); // '합계 | 월세 | 선불 | 총지급액'
  const tail = last !== undefined && !used.some(i => columns[i].key === 'net') && isTail(last) ? [last] : [];
  const pool = key => [undefined, ...used.filter(i => can(key, i) < 9), ...(key === 'net' ? tail : [])];
  const clear = key => used.some(j => columns[j].key === key); // 그 합계라고 또렷이 적은 칸이 있다
  const [earn, cut] = ['earn', 'cut'].map(kind => columns.map((x, i) => [i]).filter(([i]) => columns[i].kind === kind));
  // '실지급액 | 가불 | 이체금액' 처럼 실지급액 뒤에서 더 뺀 다음 보낸 돈을 적은 것. 보낸 돈이 실지급액이다
  const nets = used.filter(i => columns[i].key === 'net').sort(order);
  const [head, foot] = [nets[0], nets[nets.length - 1]];
  const between = nets.length > 1 ? columns.map((x, i) => i).filter(i => order(head, i) < 0 && order(i, foot) < 0 && ['earn', 'cut'].includes(columns[i].kind)) : [];
  const isLater = between.length > 0 && rows.some(row => between.some(i => row[i])) && rows.every(row => Math.abs((row[foot] ?? 0) - (row[head] ?? 0) - sums(row, between.map(i => [i, columns[i].kind === 'cut' ? -1 : 1]))) <= NEAR);
  // 뗀 돈이 있는데도 지급합계와 모두 같은 '합계' 나 공제합계와 모두 같은 '계' 는 실지급액이 아니라 그것을 한 번 더 적은 것이다
  const isCopy = (i, n) => i !== undefined && n !== undefined && columns[n].key !== 'net' && rows.some(row => sums(row, cut)) && rows.every(row => Math.abs((row[i] ?? 0) - (row[n] ?? 0)) <= NEAR);
  let best = { score: Number.NEGATIVE_INFINITY };
  for (const g of pool('earn')) {
    for (const n of pool('net').filter(x => !isCopy(g, x))) {
      for (const d of pool('cut')) {
        if ((g !== undefined && (g === d || g === n)) || (d !== undefined && d === n) || isCopy(d, n)) {
          continue;
        }
        let good = 0;
        // 지급합계와 실지급액 사이에 있는 이름 모를 칸은 뗀 돈이기 쉽다: '합계 | 월세 | 선불 | 지급액'
        const between = n === undefined ? [] : vague.filter(i => i !== n && i !== g && i !== d && order(i, n) < 0 && (g === undefined || order(g, i) < 0) && (d === undefined || order(d, i) < 0));
        rows.forEach((row) => {
          const [e, c] = [sums(row, earn.filter(([i]) => i !== n)), sums(row, cut.filter(([i]) => i !== n))];
          const [gross, cuts] = [g === undefined ? e : row[g] ?? 0, d === undefined ? c : row[d] ?? 0];
          const near = (a, b) => Math.abs(a - b) <= NEAR;
          good += (g !== undefined && row[g] && near(row[g], e) ? 2 : 0) + (d !== undefined && near(row[d] ?? 0, c) && (row[d] || c) ? 2 : 0) + (n === undefined || !row[n] ? 0 : near(row[n], gross - cuts) ? 3 : between.length && g !== undefined && near(row[n], gross - cuts - sums(row, between.map(i => [i]))) ? 2.8 : 0);
        });
        const cost = [['earn', g], ['cut', d], ['net', n]].reduce((sum, [key, i]) => sum + (i === undefined ? (clear(key) ? 2 : 0.2) : can(key, i) * 0.1 + (key === 'net' && can(key, i) && clear(key) ? 2 : 0) + (columns[i].veiled ? 0.3 : 0)), 0) - (isLater && n === foot ? 4 : 0);
        // 차례도 본다. 지급합계는 공제보다 앞에, 실지급액은 공제합계 뒤에 있는 것이 보통이다
        const odd = (g !== undefined && n !== undefined && order(g, n) > 0 ? 0.3 : 0) + (g !== undefined && firstCut >= 0 && order(g, firstCut) > 0 ? 0.2 : 0) + (d !== undefined && firstCut >= 0 && order(d, firstCut) < 0 ? 0.4 : 0);
        const score = good / Math.max(1, rows.length) - cost - odd;
        if (score > best.score) {
          best = { score, g, d, n };
        }
      }
    }
  }
  return best;
}

// 엑셀에서 접어 둔 칸에는 지난달 금액이 남아 있기도 하고, 보기 좋게 접어 둔 이번 달 보험료가 있기도 하다. 보이는 칸만으로 합계와 맞으면 그대로 두고, 접어 둔 칸까지 넣어야 맞는 분이 더 많으면 그 칸을 편다
// 나란히 접어 둔 칸은 함께 넣거나 함께 뺀다. 펴서 넣은 칸은 kinds 에서 veiled 를 지운다
function unveil(kinds, rows) {
  const isItem = x => x.veiled && !x.fixed && ['earn', 'cut'].includes(x.kind);
  const runs = kinds.map(x => isItem(x) ? `${x.kind}${kinds.filter(y => !y.veiled && y.c < x.c).length}` : '');
  const blocks = new Set(runs.filter(Boolean)).size > 4 ? kinds.map(x => isItem(x) ? x.kind : '') : runs;
  const names = Array.from(new Set(blocks.filter(Boolean)));
  let best;
  Array.from({ length: 2 ** names.length }, (_, n) => names.filter((_, k) => n & 2 ** k)).sort((a, b) => a.length - b.length).forEach((open) => {
    const got = pickSums(kinds.map((x, i) => blocks[i] && !open.includes(blocks[i]) ? { ...x, kind: 'skip' } : x), rows);
    best = best && got.score < best.score + 0.001 ? best : { ...got, open };
  });
  blocks.forEach((x, i) => {
    kinds[i] = x && best.open.includes(x) ? { ...kinds[i], veiled: false } : kinds[i];
  });
  return best;
}

// ---- 어느 칸을 넣고 빼면 맞는지 찾기
// off: 사람마다 모자라는 돈. moves: [{ i 칸, to 새 뜻, sign, cost }]. 바꾸는 칸이 가장 적고 그럴듯한 것
function solve(rows, off, moves, most = 3) {
  const base = off.filter(n => Math.abs(n) > NEAR).length;
  if (!base) {
    return [];
  }
  const useful = moves.filter(({ i }) => rows.some(row => row[i])).sort((a, b) => a.cost - b.cost).slice(0, 36);
  const wrong = off.map((n, r) => [n, r]).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]));
  let best = { left: base, cost: 0, set: [] };
  const tryOut = (set, cost) => {
    let left = 0;
    for (const [n, r] of wrong) {
      const now = set.reduce((sum, { i, sign }) => sum - sign * (rows[r][i] ?? 0), n);
      if (Math.abs(now) > NEAR) {
        left += 1;
        if (left > best.left) {
          return;
        }
      }
    }
    // 한 사람을 맞추려고 그럴듯하지 않은 칸을 바꾸지 않는다
    if (left < best.left ? (best.left - left) * 4 > cost - best.cost || !left : cost < best.cost) {
      best = { left, cost, set };
    }
  };
  useful.forEach((a, x) => {
    tryOut([a], a.cost);
    most > 1 && useful.slice(x + 1).forEach((b, y) => {
      if (b.i === a.i) {
        return;
      }
      tryOut([a, b], a.cost + b.cost + 0.5);
      most > 2 && useful.length < 26 && useful.slice(x + y + 2).forEach((c) => {
        c.i !== a.i && c.i !== b.i && tryOut([a, b, c], a.cost + b.cost + c.cost + 1);
      });
    });
  });
  return best.set;
}

// 칸을 옮기는 값. 이름이 또렷할수록 비싸다
function price({ kind, key, soft, unknown, veiled }, to) {
  if (veiled && kind === to) {
    return 0.8;
  }
  if (soft || unknown) {
    return to === 'part' || kind === 'skip' || kind === to ? 1 : 1.5;
  }
  return { sum: key === 'part' ? 1.5 : 3, skip: 4, rate: 5, work: 6, firm: 5, who: 9, earn: key === 'other' ? 3 : 5, cut: key === 'settle' ? 1.2 : key === 'other' ? 3 : 6 }[kind] ?? 3;
}

// table → 칸마다의 뜻(roles)과 사람마다의 결과
// role: earn 지급, cut 공제, gross 지급합계, cuts 공제합계, net 실지급액, part 이미 더해진 것, work, rate, who, firm, skip. sign: 공제에서 돌려준 돈을 양수로 적었으면 -1. beyond: 합계에 들지 않고 따로 더하거나 뺀 것
export function prove(table, given = {}) {
  const { columns } = table;
  const rows = upright(columns, numbersOf(table));
  const isIdle = i => ['who', 'skip'].includes(columns[i].kind) && !columns[i].unknown && !given[i]; // 번호나 비고에만 숫자가 있는 줄은 맞춰 볼 것이 없다
  const some = rows.filter(row => row.some((n, i) => n && !isIdle(i))).slice(0, SAMPLE);
  const kinds = summed(columns.map((x, i) => given[i] ? { ...x, ...given[i], soft: false, unknown: false, fixed: true } : x), some);
  const picked = unveil(kinds, some);
  const named = { g: kinds.findIndex(x => x.fixed && x.kind === 'sum' && x.key === 'earn'), d: kinds.findIndex(x => x.fixed && x.kind === 'sum' && x.key === 'cut'), n: kinds.findIndex(x => x.fixed && x.kind === 'sum' && x.key === 'net') };
  const { g, d, n } = Object.fromEntries(['g', 'd', 'n'].map(x => [x, named[x] >= 0 ? named[x] : picked[x]]));
  const roles = kinds.map((x, i) => ({
    role: i === g ? 'gross' : i === d ? 'cuts' : i === n ? 'net' : x.kind === 'sum' || (x.veiled && !x.fixed && ['earn', 'cut'].includes(x.kind)) ? 'part' : x.kind === 'either' ? 'skip' : x.kind,
    key: x.key,
    sign: 1,
    ...(x.fixed ? { fixed: true } : {}),
    ...(x.why ? { why: x.why } : {}),
    ...(x.named ? { named: x.named } : {}),
  }));
  const isSum = i => i === g || i === d || i === n;
  // '통장입금 | 현금' 으로 나누어 준 것. 둘을 더한 것이 실지급액이다
  const cash = n === undefined ? -1 : kinds.findIndex((x, i) => x.unknown && !isSum(i) && CASH.test(bare(x.text)));
  if (cash >= 0 && some.some(row => row[cash])) {
    const [e, c] = ['earn', 'cut'].map(role => roles.map((x, i) => [i]).filter(([i]) => i !== cash && roles[i].role === role));
    if (some.every(row => Math.abs((g === undefined ? sums(row, e) : row[g] ?? 0) - (d === undefined ? sums(row, c) : row[d] ?? 0) - (row[n] ?? 0) - (row[cash] ?? 0)) <= NEAR)) {
      rows.forEach((row) => {
        row[n] = row[n] === null && row[cash] === null ? null : (row[n] ?? 0) + (row[cash] ?? 0);
      });
      kinds[cash] = { ...kinds[cash], kind: 'skip', key: '', fixed: true };
      roles[cash] = { role: 'skip', key: '', sign: 1, fixed: true };
    }
  }
  const items = (role, beyond) => roles.map((x, i) => [i, x]).filter(([, x]) => x.role === role && Boolean(x.beyond) === beyond).map(([i, x]) => [i, x.sign]);
  const isAbsent = i => /결근|지각|조퇴|외출|무급|미근무|미출근/.test(columns[i].text); // 일하지 않은 만큼은 떼는 돈이 아니라 덜 주는 돈으로 적기도 한다
  const free = columns.map((_, i) => i).filter(i => !isSum(i) && !kinds[i].fixed && kinds[i].why !== 'block' && ['earn', 'cut', 'sum', 'skip', 'rate', 'firm'].includes(kinds[i].kind));
  // 합계가 여럿인 대장(10월 | 11월 | 12월)에서 다른 달의 기본급이나 실지급액을 떼는 돈으로 넣으면 숫자가 저절로 맞아 버린다. 그렇게 옮기지 않는다
  // 한 번 더 적은 공제합계를 돌려준 돈으로 보면 뗀 돈이 모두 없던 일이 된다. 합계는 거꾸로 넣지 않는다
  const isAble = ({ i, to, flip }) => {
    const { kind, key, soft } = kinds[i];
    if (kind === 'sum' && flip === -1) {
      return false;
    }
    return to === 'part' || soft || (kind === 'sum' ? !['earn', 'paid', 'cut', 'net'].includes(key) || (to === 'cut' ? ['cut'] : ['earn', 'paid']).includes(key) : to === 'earn' || kind !== 'earn' || key !== 'base');
  };
  const change = (set, more = {}) => set.forEach(({ i, to, flip = 1 }) => {
    roles[i] = { ...roles[i], role: to, sign: flip, moved: true, ...more };
  });

  // 손님이 지급이나 공제라고 알려 준 칸인데 대장의 합계에는 들어 있지 않으면, 합계에 따로 더하거나 뺀다
  // 합계 밖의 돈이라고 알려 준 칸(beyond)은 다른 칸이 아직 맞지 않아도 그대로 따른다. 그 돈까지 넣어야 합계가 맞는 대장일 때만 합계 안의 것으로 본다
  [['earn', g], ['cut', d]].forEach(([role, at]) => {
    const rest = skip => some.filter(row => row[at] !== null && Math.abs(row[at] - sums(row, items(role, false).filter(([i]) => i !== skip))) <= NEAR).length;
    const whole = (row, side, sum) => (sum === undefined ? sums(row, items(side, false)) : row[sum] ?? 0);
    const isInside = (i) => {
      const mine = some.filter(row => row[i] && row[at ?? n] !== null && row[at ?? n] !== undefined);
      return mine.filter(row => Math.abs(at === undefined ? row[n] - whole(row, 'earn', g) + whole(row, 'cut', d) : row[at] - whole(row, role)) <= NEAR).length * 2 > mine.length;
    };
    roles.forEach((x, i) => {
      if (x.fixed && x.role === role && some.some(row => row[i]) && ((kinds[i].beyond && (at ?? n) !== undefined && !isInside(i)) || (at !== undefined && rest(i) * 2 > some.length && rest(i) > rest()))) {
        roles[i] = { ...x, beyond: true };
      }
    });
  });

  // 지급 항목을 더한 값과 지급합계
  if (g !== undefined) {
    const off = some.map(row => (row[g] === null ? 0 : row[g] - sums(row, items('earn', false))));
    change(solve(some, off, free.flatMap(i => roles[i].role === 'earn'
      ? [{ i, to: 'part', sign: -1, cost: price(kinds[i], 'part') }]
      : [{ i, to: 'earn', sign: 1, cost: price(kinds[i], 'earn') + (roles[i].role === 'cut' ? 1.5 : 0) }, ...isAbsent(i) ? [{ i, to: 'earn', flip: -1, sign: -1, cost: 2 }] : []]).filter(isAble)));
  }
  // 공제 항목을 더한 값과 공제합계
  if (d !== undefined) {
    const off = some.map(row => (row[d] === null ? 0 : row[d] - sums(row, items('cut', false))));
    const moves = free.filter(i => !(roles[i].role === 'earn' && g !== undefined)).flatMap((i) => {
      const cost = price(kinds[i], 'cut');
      return roles[i].role === 'cut'
        ? [{ i, to: 'part', sign: -1, cost }, { i, to: 'cut', flip: -1, sign: -2, cost: cost + 0.4 }]
        : [{ i, to: 'cut', sign: 1, cost: cost + (roles[i].role === 'earn' ? 2 : 0) }, { i, to: 'cut', flip: -1, sign: -1, cost: cost + 1 }];
    });
    change(solve(some, off, moves.filter(isAble)));
  }
  // 지급에서 공제를 뺀 값과 실지급액
  if (n !== undefined) {
    const off = some.map(row => (row[n] === null ? 0 : row[n] - (g === undefined ? sums(row, items('earn', false)) : row[g] ?? 0) + (d === undefined ? sums(row, items('cut', false)) : row[d] ?? 0)));
    const moves = free.flatMap((i) => {
      const { role } = roles[i];
      const [earn, cut] = [price(kinds[i], 'earn'), price(kinds[i], 'cut')];
      if (role === 'earn') {
        return g === undefined ? [{ i, to: 'part', sign: -1, cost: earn }, { i, to: 'cut', sign: -2, cost: earn + 2 }] : [];
      }
      if (role === 'cut') {
        return d === undefined ? [{ i, to: 'part', sign: 1, cost: cut }, { i, to: 'cut', flip: -1, sign: 2, cost: cut + 0.4 }] : [];
      }
      // 합계 밖에서 따로 더하거나 뺀 것
      return [{ i, to: 'earn', sign: 1, cost: earn + (kinds[i].kind === 'cut' ? 2 : 0) }, { i, to: 'cut', sign: -1, cost: cut + (kinds[i].kind === 'earn' ? 2 : 0) }, { i, to: 'cut', flip: -1, sign: 1, cost: cut + (kinds[i].kind === 'cut' ? 0.2 : 2.2) }];
    });
    const set = solve(some, off, moves.filter(isAble));
    set.forEach((move) => {
      const was = roles[move.i].role;
      change([move], (move.to === 'earn' ? g : d) !== undefined && !['earn', 'cut'].includes(was) ? { beyond: true } : {});
    });
  }
  return { roles, rows, g, d, n, items };
}
