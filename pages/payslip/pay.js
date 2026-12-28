// 읽은 표들을 '어느 달에 누구에게 무엇을 얼마' 로 만든다. 화면과 종이는 이것만 본다
import { bornIn, dayIn, isBroken, monthIn, rateIn, unnumbered, won } from './amount.js';
import { under, worked } from './count.js';
import { factsOf, monthNear, yearFor } from './facts.js';
import { flat, isTail, labelOf, spaced } from './labels.js';
import { prove, withBase } from './prove.js';
import { join, readSheet } from './shapes.js';
import { besideOf, finish, hoursOf, isExpense, leadOf, looksName, nameOf } from './table.js';
import { isNear } from './ways.js';

const NEAR = 3;
const BONUS = /상여|성과급|보너스|인센티브|명절/;
const NOBODY = /정산|명단|내역|퇴사자|입사자|휴직자|신규|대상|여백|이하/; // 금액 없는 줄에서 사람 이름이 아닌 것
const DRAFT = /초안|가안|예상|예정|복사|사본|원본|이전|수정 ?전|양식|서식|샘플|예시|견본|테스트|백업|작년|전월|copy|draft|sample|test|old/i; // 이런 이름의 시트는 뒤로 보낸다

// 칸을 부르는 이름. 고친 뜻을 다른 달의 같은 칸에도 쓰려고 자리가 아니라 이름으로 부른다
export const keyOf = ({ groups, text }) => `${flat(groups.join('/'))}|${flat(text)}`;

// 제목 안에서 줄을 바꾼 것은 붙이고, 앞에 붙인 번호와 뒤에 붙인 '(원)' 은 뗀다
const cleaned = x => spaced(String(x ?? '').replace(/([가-힣])[ \t]*[\r\n]+[ \t]*(?=[가-힣])/g, '$1')).replace(/^[*·ㆍ•▶■□○●-]+\s*|^\d{1,2}[.)]\s*(?=\D)|\s*[:：]$/g, '').replace(/\s*\((?:원|₩|단위 ?: ?원)\)$/, '');
const SIDE = /^(?:지급|공제|근태)$|^(?:지급|공제|근태|근무|근로|시간)(?:내역|항목|현황|사항|기록)$|일수(?:및|와)시간$/; // '금액' 위에 적혀 있어도 항목의 이름이 아니라 여러 칸의 제목인 것
// 명세서에 적을 항목 이름. 이름이 같은 것을 가른 이름(label)과 손님이 적은 이름(called)이 먼저다. 아랫단이 '금액' 뿐이면 윗단 이름을 쓴다
export function nameItem({ text, groups, called, label }) {
  if (label || called) {
    return label || called;
  }
  const [own, near] = [text, groups[groups.length - 1]].map(cleaned);
  return isTail(own) && near && !SIDE.test(flat(near)) ? near : own;
}
// 이름이 같은 항목이 둘이면 윗제목으로 가르고('평일 연장수당', '휴일 연장수당'), 그래도 같으면 '연장수당(2)' 로 센다. 같은 이름으로 두면 둘의 계산방법이 하나로 뭉친다
// 지급과 공제는 따로 본다. 돌려주는 값: 칸마다 새 이름이나 undefined
const PLAIN = /^(?:지급|공제|근태|근무|법정공제|세금|(?:4대|사대|사회|4대사회)?보험(?:료)?|(?:제|각종)?수당)(?:내역|항목|사항)?$/; // 붙여도 가르는 말이 되지 않는 윗제목
function labelsOf({ columns, people }, { roles }) {
  const out = columns.map((x, i) => (roles[i].named && !x.called ? cleaned(roles[i].named) : undefined)); // 급여와 상여라는 큰 제목 아래의 '지급액' 은 큰 제목이 이름이다
  const nameAt = i => out[i] ?? nameItem(columns[i]);
  ['earn', 'cut', 'work', 'rate'].forEach((role) => {
    const mine = columns.map((_, i) => i).filter(i => roles[i].role === role && nameAt(i));
    const names = new Map();
    mine.forEach(i => names.set(flat(nameAt(i)), [...names.get(flat(nameAt(i))) ?? [], i]));
    Array.from(names.values()).filter(x => x.length > 1).forEach((list) => {
      // 안쪽 윗제목부터 붙여 보고, 가장 많이 갈리는 것을 쓴다
      const tops = list.map(i => (columns[i].called ? [] : columns[i].groups.map(cleaned).reverse().filter(x => x.length < 17 && flat(x) !== flat(nameAt(i)))));
      const tries = Array.from({ length: Math.max(...tops.map(x => x.length)) }, (_, k) => list.map((i, j) => [PLAIN.test(flat(tops[j][k] ?? '')) ? '' : tops[j][k], nameAt(i)].filter(Boolean).join(' ')));
      const count = some => new Set(some.map(flat)).size;
      const best = tries.reduce((a, b) => (count(b) > count(a) ? b : a), list.map(nameAt));
      list.forEach((i, j) => {
        out[i] = best[j];
      });
    });
    const seen = new Map();
    mine.filter(i => people.some(x => !['', '0', '-'].includes(flat(x.cells[i] ?? '')))).forEach((i) => {
      const label = nameAt(i);
      const nth = (seen.get(flat(label)) ?? 0) + 1;
      seen.set(flat(label), nth);
      out[i] = nth > 1 ? `${label}(${nth})` : out[i];
    });
  });
  // 넣지 않은 칸은 묻거나 알릴 때만 이름을 쓴다. 다른 칸과 이름이 같으면 윗제목을 붙인다
  columns.forEach((x, i) => {
    const [top, own] = [cleaned(x.groups[x.groups.length - 1]), nameItem(x)];
    if (['part', 'skip'].includes(roles[i].role) && !x.called && top && own && flat(top) !== flat(own) && columns.some((y, k) => k !== i && flat(nameItem(y)) === flat(own))) {
      out[i] = `${top} ${own}`;
    }
  });
  return out;
}

// ---- 그분이 누구인지: 생년월일과 사번
const GROWN = '2013'; // 이해부터 태어난 사람은 아직 일할 나이가 아니다. 이보다 늦은 날짜는 사번이거나 입사일이다
// 이름 옆에 적은 태어난 날: '이하늘(900101)', '김보기 / 900101-1***', 제목이 '성명 생년월일' 인 칸의 '김보기 1990-01-05'
function besideBorn(name, title) {
  const head = flat(title ?? '');
  const text = spaced(name);
  const [, brief, full] = text.match(/[(\s/,|·:](?:(\d{6}(?:-[\d*xX●○]{1,7})?)|((?:19|20)?\d\d[./-]\d{1,2}[./-]\d{1,2}))\.?\)?$/) ?? text.match(/^(?:(\d{6})|((?:19|20)?\d\d[./-]\d{1,2}[./-]\d{1,2}))[\s/,|·:]/) ?? [];
  const day = /입사|채용|사번|사원번호/.test(head) ? '' : bornIn(brief ?? (/생년|생일|주민/.test(head) ? full : '') ?? '');
  return day < GROWN ? day : '';
}
// 주민등록번호가 적혀 있으면 사번으로 쓰지 않는다
function idOf(x) {
  const text = unnumbered(x);
  return text === spaced(x) || /\d/.test(text) ? text : '';
}
// 숫자로 담긴 사번. 열 자리가 넘는 숫자는 앞의 0 이 사라진 주민등록번호일 수 있다. 그 칸에 그런 것이 하나도 없을 때만 그대로 쓴다
function idText(x, column) {
  const isRrn = y => typeof y === 'number' && y >= 1e10 && Boolean(bornIn(y));
  return typeof x === 'number' && (x < 1e10 || (x < 1e12 && !bornIn(x))) && !column.some(isRrn) ? String(x) : x;
}
// '생년월일이나 사번' 이라고 함께 적게 한 칸에서 사번을 가린다. 일할 나이의 날짜가 아니면 사번이다
const BORN = /^(?:\d{6}(?:-\d[\d*xX●○]{0,6})?|(?:19|20)\d{6}|(?:19|20)?\d\d[./년 -]+\d{1,2}[./월 -]+\d{1,2}일?\.?)$/;
function tagIn(x) {
  const text = spaced(x ?? '');
  return text && text.length < 13 && unnumbered(x) === text && !(BORN.test(text) && bornIn(x) < GROWN) ? text : '';
}
// '1001 김보기' 처럼 이름 앞에 적은 사번. 한두 자리는 차례를 적은 것이다
function leadId(name) {
  const lead = leadOf(name);
  return /^\d{3,10}$/.test(lead) && !([6, 8].includes(lead.length) && bornIn(lead) && bornIn(lead) < GROWN) ? lead : '';
}
// 제목이 '성명 사번' 인 칸의 '김보기 2026001', '김보기(2026001)'
const tailId = (name, title) => /사번|사원번호/.test(flat(title ?? '')) ? unnumbered(name).match(/[(\s/,|·:_-](\d[\d-]{2,11})\)?$/)?.[1] ?? '' : '';
// 돈을 적는 칸에 있는데 금액으로 읽지 못한 것: '#REF!', '150,000+30,000'
function isLost(x) {
  return typeof x === 'string' && (isBroken(x) || (/\d{3}/.test(x) && Number.isNaN(won(x)) && !dayIn(x)));
}

// 메모 칸의 맨 앞에 적은 그분만의 지급일: '준 날 2027-03-24 / 3월 10일까지 일했습니다.' 우리 급여대장 엑셀이 이렇게 적는다
const APART = /^(?:준 ?날|지급일)\s*[:：]?\s*(20\d\d\D{1,2}\d{1,2}\D{1,2}\d{1,2})(?!\d)/;
const apartOf = cells => cells.map(x => dayIn(typeof x === 'string' ? spaced(x).match(APART)?.[1] ?? '' : '')).find(Boolean) ?? '';

// 시급과 일급. '연장근로 | 단가' 는 '연장근로 단가' 이고, 이름이 같은 칸이 둘이면 앞에 묶음 이름을 붙인다: '평일 시급', '주말 시급'
function ratesIn(columns, cells, some) {
  const nameOfRate = x => x.label ?? under(x.over, flat(nameItem(x)) === flat(x.text) || !isTail(x.text) ? nameItem(x) : `${nameItem(x)} ${spaced(x.text)}`);
  const isBoth = x => /^(?:시급\W*월급|월급\W*시급)$/.test(x.label) && x.won < 100000; // '시급/월급' 칸에 시급을 적은 분
  return some.map(({ i, key }) => ({ label: nameOfRate(columns[i]), key, won: rateIn(cells[i]), i, groups: columns[i].groups })).filter(x => x.won > 0).map(x => isBoth(x) ? { ...x, label: '시급' } : x);
}
// 시급제와 월급제가 섞인 대장은 '시급' 이나 '단가' 칸에 월급제인 분의 월급을 적기도 한다. 그것을 시급이라고 찍으면 안 된다
// 일한 시간이나 날과 곱해 금액이 되면 정말 그만큼 주는 분이다
function isSalary({ key, won: rate }, earn, work) {
  const isMade = work.some(x => earn.some(y => isNear(x.n * rate, y.won)));
  return !isMade && (rate >= (key === 'day' ? 1000000 : 500000) || (rate >= 100000 && work.length > 0 && earn.some(x => x.key === 'base' && x.won === rate)));
}

// 한 사람. columns 의 뜻대로 나눈다
function personOf({ name, cells, at, doubt, split }, table, { roles, g, d, n }, row) {
  const { columns } = table;
  const list = role => roles.map((x, i) => ({ ...x, i })).filter(x => x.role === role);
  const keyAt = (role, i, key) => !['sum', 'rate'].includes(columns[i].kind) || roles[i].named ? key : role === 'earn' ? 'base' : 'other'; // '노임총액', '시간급' 처럼 합계나 시급의 이름인데 항목인 것
  const items = role => list(role).filter(({ i }) => row[i]).map(({ i, key, sign, beyond }) => ({ label: nameItem(columns[i]), won: row[i] * sign, key: keyAt(role, i, key), i, groups: columns[i].groups, ...(beyond ? { beyond } : {}), ...(columns[i].implied ? { implied: true } : {}) })).sort((a, b) => columns[a.i].o - columns[b.i].o); // 한 사람이 여러 줄이면 윗줄부터
  const [earn, cut] = [items('earn'), items('cut')];
  const listed = { gross: g === undefined ? null : row[g], cuts: d === undefined ? null : row[d], net: n === undefined ? null : row[n] };
  // 항목 없이 합계만 적은 대장(프리랜서 지급 명단)
  !earn.length && listed.gross && earn.push({ label: columns[g].key === 'paid' ? nameItem(columns[g]) : '급여', won: listed.gross, key: 'base', i: g });
  !cut.length && listed.cuts && cut.push({ label: nameItem(columns[d]), won: listed.cuts, key: 'other', i: d });
  const total = (some, beyond) => some.filter(x => beyond || !x.beyond).reduce((sum, x) => sum + x.won, 0);
  const made = { gross: total(earn, true), cuts: total(cut, true) };
  made.net = made.gross - made.cuts;
  // 대장의 합계에는 없지만 함께 주거나 뺐다고 손님이 알려 준 돈. 실지급액에도 들어 있지 않으면 거기에 더한다
  const told = [[earn, 1], [cut, -1]].reduce((sum, [some, sign]) => sum + sign * total(some.filter(x => x.beyond && roles[x.i].fixed), true), 0);
  const base = (listed.gross ?? total(earn)) - (listed.cuts ?? total(cut)) + made.gross - total(earn) - made.cuts + total(cut);
  if (told && (listed.net === null || Math.abs(base - told - listed.net) <= NEAR)) {
    listed.net = listed.net === null ? null : listed.net + told;
    [...earn, ...cut].filter(x => x.beyond && roles[x.i].fixed).forEach(x => Object.assign(x, { added: true }));
  }
  const off = [
    listed.gross !== null && ['gross', listed.gross, total(earn)],
    listed.cuts !== null && ['cuts', listed.cuts, total(cut)],
    listed.net !== null && ['net', listed.net, base],
  ].filter(x => x && x[1] !== x[2]).map(([what, there, here]) => ({ what, there, here }));
  const lost = ['earn', 'cut'].flatMap(list).filter(({ i }) => isLost(cells[i])).map(({ i }) => ({ what: 'lost', label: nameItem(columns[i]), text: spaced(cells[i]) }));
  const seen = Object.values(listed).some(x => x !== null);
  made.net < 0 && off.push({ what: 'minus', here: made.net }); // 뗀 돈이 준 돈보다 많다. 칸을 잘못 읽었거나 대장이 틀린 것이다
  split && off.push({ what: 'split', ...split }); // 나누어 적은 줄을 더한 것이 '계' 줄과 다르다
  const wide = lost.length > 0 || made.net < 0 || off.some(x => Math.abs(x.there - x.here) > NEAR);
  // 매출, 비율, 건수처럼 명세서에는 넣지 않지만 계산방법을 찾을 때 보는 숫자
  const extra = list('skip').map(({ i }) => ({ label: nameItem(columns[i]), n: typeof cells[i] === 'string' && /^\s*\d+(?:\.\d+)?\s*%\s*$/.test(cells[i]) ? Number.parseFloat(cells[i]) / 100 : won(cells[i]) === null ? 0 : typeof cells[i] === 'number' ? cells[i] : won(cells[i]) })).filter(x => x.n > 0 && x.label && !/번호|No|주민|계좌|전화|연락|은행|년|월$/i.test(x.label));
  const own = list('who').filter(({ i }) => cells[i] !== '' && cells[i] !== undefined);
  const who = Object.fromEntries(own.map(({ i, key }) => [key, cells[i]]).reverse());
  const spot = own.find(x => x.key === 'id')?.i;
  who.id = idText(who.id, table.people.map(x => x.cells[spot]));
  const dept = own.find(({ i, key }) => key === 'dept' && /부서/.test(columns[i].text)) ?? own.find(({ i, key }) => key === 'dept' && !flat(columns[i].text).startsWith('사업장')); // '사업장 | 부서' 가 함께 있으면 부서를 적는다
  const given = typeof who.birth === 'string' ? who.birth.split(',')[0] : who.birth; // '1990-01-01, 2021-03-02 입사' 처럼 한 칸에 이어 적은 것
  const tagged = own.some(x => x.key === 'birth' && /사번|사원번호|직원번호/.test(flat(columns[x.i].text))) ? tagIn(given) : '';
  const first = tagged ? '' : given;
  const id = roles.findIndex(x => x.role === 'who' && x.key === 'rrn');
  const beside = besideOf(name);
  const title = columns.find((_, i) => roles[i].role === 'who' && roles[i].key === 'name')?.text;
  const work = worked(columns, cells, list('work').map(x => x.i), nameItem);
  return {
    name: nameOf(name),
    raw: spaced(name),
    at,
    id: idOf(who.id) || tagged || (first && !bornIn(first) && /\d/.test(first) && first.length < 16 ? idOf(first) : '') || leadId(name) || tailId(name, title),
    birth: bornIn(first) || (id >= 0 ? bornIn(cells[id]) : '') || [name, who.id].filter(x => unnumbered(x) !== spaced(x)).map(bornIn).find(Boolean) || besideBorn(name, title),
    dept: unnumbered(dept ? cells[dept.i] : who.dept) || beside.dept,
    rank: unnumbered(who.rank) || beside.rank,
    aside: beside.aside,
    month: who.month,
    payday: dayIn(who.payday) || apartOf(list('skip').map(({ i }) => cells[i])),
    earn,
    cut,
    work,
    extra,
    rate: ratesIn(columns, cells, list('rate')).filter(x => !isSalary(x, earn, work)),
    listed,
    made,
    off: [...lost, ...off],
    state: lost.length || made.net < 0 || split ? 'off' : !seen ? 'bare' : wide ? 'off' : off.length ? 'near' : 'ok',
    ...(doubt ? { doubt } : {}),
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

// 손님에게 물어볼 칸. what: 'side' 지급인지 공제인지 모름(맞춰 볼 합계가 없거나 안 맞음), 'name' 돈은 맞는데 제목이 비어 있음, 'gone' 지급이나 공제 항목인데 대장의 합계에는 들어 있지 않음
function asksOf({ columns }, { roles, rows }, names, people) {
  return columns.flatMap((x, i) => {
    const mine = rows.map((row, k) => [row[i], people[k]]).filter(([n]) => n);
    if (!mine.length) {
      return [];
    }
    const { role, fixed, moved, why } = roles[i];
    const isTwin = (y, k) => k !== i && flat(x.text) !== '' && roles[k].role === x.kind && flat(y.text) === flat(x.text) && rows.every(row => (row[k] ?? 0) === (row[i] ?? 0));
    if (moved && !fixed && columns.some(isTwin)) { // 대장 오른쪽에 '연장시간 | 시급 | 연장수당' 하고 셈해 둔 것. 같은 금액을 이미 넣었다
      return [];
    }
    if (moved && !fixed && !x.soft && !x.unknown && ['earn', 'cut'].includes(x.kind) && ['part', 'skip'].includes(role)) {
      return [{ i, name: names[i], text: nameItem(x), what: 'gone', role: x.kind, key: x.key, some: mine.slice(0, 3).map(([n, p]) => ({ won: n, name: p.name })), count: mine.length }];
    }
    if (!(x.unknown || x.nameless) || (['sum', 'twin'].includes(why) && !['earn', 'cut'].includes(role))) { // 앞의 것을 더한 금액이거나 다시 적은 것임을 알아냈으면 묻지 않는다
      return [];
    }
    const sure = fixed || (['earn', 'cut'].includes(role) ? mine.every(([, p]) => ['ok', 'near'].includes(p.state)) : mine.every(([, p]) => p.state === 'ok'));
    const what = !sure ? 'side' : x.nameless && !x.called && ['earn', 'cut'].includes(role) ? 'name' : '';
    return what ? [{ i, name: names[i], text: nameItem(x), what, role, some: mine.slice(0, 3).map(([n, p]) => ({ won: n, name: p.name })), count: mine.length }] : [];
  });
}

// 돈이 적혀 있는데 명세서에 넣지 않은 칸. 막고 물을 일은 아니지만 말해 주어야 한다
// why: 'apart' 처음 보는 이름이고 대장의 합계에도 들어 있지 않음, 'agreed' 기본급 칸이 따로 있어서 정해 둔 한 달 금액으로 봄, 'sum' 처음 보는 이름이지만 한 분뿐인 대장에서 앞의 것을 더한 금액과 같아 합계로 봄, 'second' 합계가 한 벌 더 있는데(1차 | 2차, 변경 전 | 변경 후) 그 묶음은 넣지 않음
const ASIDE = /번호|계좌|전화|연락|주민|생년|날짜|일자|비고|메모|시급|일급|단가|시간|기준|매출|판매|수주|율$|%/;
function passedOf({ columns }, { roles, rows, g, d, n }, names, people) {
  const reason = (x, { role, fixed, why }) => {
    if (fixed || x.veiled || ASIDE.test(flat(x.text)) || ['earn', 'cut'].includes(role)) {
      return '';
    }
    if (x.kind === 'sum' && ['earn', 'paid', 'cut', 'net'].includes(x.key) && role === 'part' && why !== 'block') {
      return 'second';
    }
    return why === 'agreed' ? why : !x.unknown || why === 'twin' ? '' : why === 'sum' ? (rows.length < 2 ? why : '') : ['part', 'skip'].includes(role) ? 'apart' : '';
  };
  const some = columns.map((x, i) => ({ x, i, why: reason(x, roles[i]) })).filter(({ i, why }) => why && rows.some(row => Math.abs(row[i] ?? 0) > 999));
  // 다른 칸을 더하고 뺀 것은 빠진 돈이 아니다: '1주차 | 2주차 | 급여', '실지급액 | 1차 | 2차', '실지급액 | 경비정산 | 총입금액', '가불금 | 기숙사비 | 기타공제계'
  const add = (row, list, sign = () => 1) => list.reduce((sum, i) => sum + sign(i) * (row[i] ?? 0), 0);
  const isMade = (one, list, sign) => one.length > 0 && list.length > 0 && rows.every(row => one.every(i => row[i] === null) || Math.abs(add(row, one) - add(row, list, sign)) <= NEAR);
  const at = roles.map((_, i) => i);
  const totals = [g, d, n].filter(k => k !== undefined);
  const [items, rest] = [['earn', 'cut'], ['part', 'skip']].map(kinds => at.filter(i => kinds.includes(roles[i].role)));
  const isSplit = totals.some(k => isMade(some.filter(x => x.why === 'apart').map(x => x.i), [k]));
  // 처음 보는 이름이면 앞의 항목 하나와 금액이 같아도 다른 돈일 수 있다. 둘 넘게 더한 것과 같을 때만 소계로 본다
  const isAgain = ({ i, why }) => isSplit || [1, 2, 3, 4, 5, 6, 7, 8].some(most => (most > 1 || why === 'second') && isMade([i], items.filter(y => y < i).slice(-most))) || totals.some((k) => {
    const list = [k, ...rest.filter(y => y > k && y < i)];
    const back = [k, ...items.filter(y => y > i && y < k)]; // '실지급액 | 선지급 | 송금액' 의 실지급액
    return isMade([i], [k]) || isMade([i], list, y => (columns[y].kind === 'cut' ? -1 : 1)) || isMade([i], list, y => (y === k ? 1 : -1)) || isMade([i], back, y => (y === k || roles[y].role === 'cut' ? 1 : -1));
  });
  const left = some.filter(x => !['apart', 'second'].includes(x.why) || !isAgain(x));
  const isNet = ({ x, why }) => why === 'second' && x.key === 'net';
  return left.filter(y => !isNet(y) || !left.some(z => z.why === 'second' && !isNet(z))).map(({ x, i, why }) => { // 지급액과 공제액을 알리면 그 둘을 뺀 실지급액은 알리지 않는다
    const mine = rows.map((row, k) => ({ won: row[i], name: people[k].name })).filter(y => y.won);
    return { name: names[i], text: nameItem(x), why, some: mine.slice(0, 3), count: mine.length };
  });
}

// 이름 없이 금액만 적힌 줄. 위의 사람들을 더한 것이거나 '누계', '전월', '증감' 이 적힌 것은 합계 줄이고, 아니면 빠진 사람일 수 있어서 알린다
const ADDED = /계|합|증감|전월|전년|지난달|평균|차액|차이|누적|총/;
function unnamed({ columns, loose, totals }, { rows, g, n, d }) {
  if (!loose.length) {
    return { totals, loose };
  }
  const at = n ?? g ?? d;
  // 합계 칸이 없는 대장이면 지급에서 공제를 뺀 것으로 본다
  const wonIn = row => (at === undefined ? columns.reduce((sum, x, i) => sum + ({ earn: 1, cut: -1 }[x.kind] ?? 0) * (row[i] ?? 0), 0) : row[at]);
  const read = prove({ columns, people: loose }, {}).rows;
  const all = rows.reduce((sum, row) => sum + (wonIn(row) ?? 0), 0);
  const some = loose.map((x, i) => ({ ...x, won: wonIn(read[i]) })).filter(x => x.won);
  const isAll = x => rows.length > 1 && Math.abs(x.won - all) <= Math.max(NEAR, rows.length);
  const isAdded = x => ADDED.test(flat(x.cells.filter(y => typeof y === 'string' && /[가-힣]/.test(y)).join(''))) || x.cells.some(y => typeof y === 'string' && isExpense(y)); // 급여 아래에 이어 적은 임대료와 전기요금
  return { totals: [...totals, ...some.filter(isAll).map(x => ({ ...x, text: '이름 없는 줄' }))], loose: some.filter(x => !isAll(x) && !isAdded(x)).map(x => ({ at: x.at, won: x.won })) };
}

// 건강보험과 장기요양보험을 바꾸어 적거나 읽은 듯한 대장. 장기요양은 건강보험의 13% 쯤이다
function swapped(people) {
  const of = (person, key) => person.cut.filter(x => x.key === key).reduce((sum, x) => sum + x.won, 0);
  const some = people.map(x => [of(x, 'health'), of(x, 'care')]).filter(([a, b]) => a > 0 && b > 0);
  return some.length > 0 && some.filter(([a, b]) => b > a).length * 2 > some.length;
}

// 더한 줄인지 사람인지 손님이 알려 준 줄을 부르는 이름
export const lineOf = ({ at, name }) => `${at}|${flat(name)}`;

// 한 분을 '급여 | 상여' 처럼 여러 줄로 나누어 적은 대장. 손님이 고른 줄만 읽고, 고르지 않았으면 모두 더한 것을 읽는다
const isPicked = ({ strip }, { strip: told }) => !strip || strip.label === (strip.labels.includes(told) ? told : '');
// '계' 줄이 없으면 따로 주신 것일 수도 있어서 묻는다. 다시 고르시겠다면('?') 또 묻는다
const pickOf = ({ strip }, { strip: told }) => (strip && (told === '?' || (told === undefined && !strip.isSure)) ? [{ what: 'strip', name: 'strip', labels: strip.labels }] : []);

function tableInfo(seen, kinds, hidden, lines) {
  const read = withBase(seen);
  const isSum = x => x.doubt && lines[lineOf(x)] === 'sum';
  const given = read.people.some(isSum) ? { ...read, people: read.people.filter(x => !isSum(x)), totals: [...read.totals, ...read.people.filter(isSum).map(({ at, name, cells }) => ({ at, text: name, cells }))].sort((a, b) => a.at - b.at) } : read;
  const count = new Map();
  const names = given.columns.map((x) => {
    const key = keyOf(x);
    const nth = count.get(key) ?? 0;
    count.set(key, nth + 1);
    return nth ? `${key}#${nth + 1}` : key;
  });
  const own = Object.fromEntries(names.map((name, i) => [i, kinds[name]]).filter(x => x[1]?.kind).map(([i, { kind, key, beyond }]) => [i, { kind, key, beyond }]));
  const columns = given.columns.map((x, i) => (kinds[names[i]]?.called ? { ...x, called: kinds[names[i]].called } : x));
  const proof = prove({ ...given, columns }, own);
  // 제목이 빈 칸에 손님이 지어 준 이름도 대장에 적힌 이름처럼 뜻을 알아본다. '연장수당' 이라고 지었으면 계산방법도 적어야 한다
  columns.forEach(({ called }, i) => {
    const [was, told] = [proof.roles[i], called ? labelOf(called) : undefined];
    if (told && !(was.key && was.key !== 'other') && (told.kind === was.role || (told.kind === 'either' && was.role === 'earn'))) {
      proof.roles[i] = { ...was, key: told.key };
    }
  });
  const { totals, loose } = unnamed({ ...given, columns }, proof);
  const labels = labelsOf({ ...given, columns }, proof);
  const table = { ...given, columns: columns.map((x, i) => (labels[i] ? { ...x, label: labels[i] } : x)), totals, loose };
  const people = table.people.map((x, i) => ({ ...personOf(x, table, proof, proof.rows[i]), hidden: table.flip ? Boolean(x.hidden) : (x.rows ?? [x.at]).every(r => hidden.has(r)) }));
  const doubts = people.filter((x, i) => x.doubt && !lines[lineOf(table.people[i])]).map(x => ({ what: 'line', name: `${x.at}`, line: lineOf({ at: x.at, name: table.people.find(y => y.at === x.at).name }), text: x.name, won: x.listed.net ?? x.made.net }));
  // 엑셀에서 숨긴 칸에 적혀 있어서 넣지 않은 돈(veiled)과, 숨긴 칸이지만 합계와 맞아서 넣은 돈(unveiled)
  const [veiled, unveiled] = [['part', 'skip'], ['earn', 'cut']].map(some => table.columns.filter((x, i) => x.veiled && !proof.roles[i].fixed && some.includes(proof.roles[i].role) && (['earn', 'cut'].includes(x.kind) || x.unknown) && nameItem(x) && proof.rows.some(row => Math.abs(row[i]) > 999)).map(nameItem));
  // 대장에 없는 칸인데 지급액에서 알아낸 항목. 무엇(total)에서 다른 항목을 뺀 것이 무엇(rate) × 무엇(count)과 같았는지
  const implied = table.columns.filter(x => x.implied).map(x => ({ label: nameItem(x), ...Object.fromEntries(Object.entries(x.implied).map(([key, y]) => [key, nameItem(y)])) }));
  return { table, proof, names, people, veiled, unveiled, implied, passed: passedOf(table, proof, names, people), asks: [...pickOf(table, lines), ...doubts, ...asksOf(table, proof, names, people)], sums: sumsOf(table, proof, people) };
}

// 모든 줄에 같은 회사 이름이 적힌 칸
function firmOf(tables) {
  const found = tables.flatMap(({ table: { columns, people } }) => columns.map((x, i) => /^(?:회사|회사명|상호|상호명|사업장|사업장명|업체명|법인명)$/.test(flat(x.text)) && people.length > 1 ? Array.from(new Set(people.map(p => spaced(p.cells[i])))) : []));
  return found.find(x => x.length === 1 && x[0])?.[0] ?? '';
}

// 지점마다 더한 것을 모아 적은 작은 표. 이름 자리에 지점이 적혀 있어서 사람으로 읽힌다
function leaveSums(given) {
  const count = ({ earn, cut }) => earn.length + cut.length;
  // 아래에 다시 적은 이체 명단. 같은 사람들에게 보낼 돈만 적혀 있다
  const isCopy = (one, i) => one.people.length > 0 && one.people.every(p => count(p) < 2 && given.some((x, k) => k !== i && x.people.some(y => y.name === p.name && count(y) > 1 && [y.made.net, y.listed.net, y.made.gross].some(n => n !== null && Math.abs(n - p.made.net) <= NEAR))));
  const tables = given.filter((x, i) => !isCopy(x, i));
  const sums = tables.map(({ people, table }) => new Set([
    ...people.length > 1 ? ['gross', 'net'].map(x => people.reduce((sum, p) => sum + (p.listed[x] ?? 0), 0)) : [], // 한 분뿐인 표의 금액은 더한 것이 아니다
    ...table.totals.flatMap(x => x.cells.map(won).filter(y => Math.abs(y) > 999)), // 지점마다의 소계
  ].filter(Boolean)));
  return tables.filter(({ people }, i) => !people.length || !people.every(p => [p.listed.gross, p.listed.net].some(x => x) && tables.some((_, k) => k !== i && !tables[k].people.some(y => y.name === p.name) && [p.listed.gross, p.listed.net].filter(Boolean).every(x => sums[k].has(x)))));
}

// 한 대장이 쪽마다 다른 시트로 나뉜 것('Table 1', 'Table 2')과, 사람마다 시트가 하나인 것을 한 표로 잇는다
const NUMBERED = /^(?:table|page|sheet|시트|쪽|페이지|p)?[\s_.-]*\d+$/i;
// 한 사람의 명세서를 똑같이 두 번 적은 것(회사에 둘 것과 드릴 것, 한 분을 골라 보는 시트와 모두 인쇄하는 시트)은 한 번만 읽는다
function once(parts) {
  const seen = new Set();
  const twice = [];
  const kept = parts.filter(({ columns, people }) => people.every((x) => {
    const kinds = columns.map(y => labelOf(y.text) ?? {});
    const numbers = x.cells.map((y, i) => ['earn', 'cut', 'sum'].includes(kinds[i].kind) ? won(y) : 0).filter(y => y).sort((a, b) => a - b);
    const who = x.cells.filter((y, i) => ['id', 'birth', 'rrn', 'month'].includes(kinds[i].key)).map(flat);
    const key = JSON.stringify([flat(nameOf(x.name)), ...who, ...numbers]);
    seen.has(key) && twice.push(nameOf(x.name));
    return numbers.length < 2 || !seen.has(key) ? seen.add(key) : false;
  }));
  return { kept, twice: Array.from(new Set(twice)) };
}
// 시트마다 한 분씩, 시트 이름이 그분 이름인 파일. 한 표로 이어야 모두의 명세서를 한꺼번에 만든다
function bindOnes(read) {
  const isOne = ({ name, parts, tables }) => !parts && tables.length === 1 && tables[0].people.length === 1 && flat(name).includes(flat(nameOf(tables[0].people[0].name)));
  const ones = read.filter(isOne);
  const names = new Set(ones.map(x => flat(nameOf(x.tables[0].people[0].name))));
  if (ones.length < 2 || names.size < ones.length) {
    return read;
  }
  const whole = { ...ones[0], name: '', sheets: ones.map(x => x.name), hidden: [], tables: [finish({ ...join(ones.map(x => x.tables[0])), from: 'ones', flip: false, tall: 1 })] };
  return read.filter(x => !ones.includes(x) || x === ones[0]).map(x => x === ones[0] ? whole : x);
}
function bind(given) {
  const read = bindOnes(given);
  const sign = ({ tables }) => tables.length === 1 && !tables[0].flip ? JSON.stringify([tables[0].tall, tables[0].columns.map(x => [flat(x.groups.join('/')), flat(x.text)])]) : '';
  const apart = read.filter(x => x.parts);
  const out = [];
  read.forEach((one) => {
    if (one.parts) {
      const { kept, twice } = once(apart.flatMap(x => x.parts));
      const many = apart.length > 1;
      const whole = many || twice.length ? { tables: [finish({ ...join(kept), from: 'apart', flip: false, tall: 1 })], twice } : {};
      one === apart[0] && out.push({ ...one, ...whole, ...(many ? { name: '', sheets: apart.map(x => x.name), hidden: [] } : {}) });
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

// 일한 날과 시간이 다른 시트에 있으면 사번이나 이름으로 찾아 붙인다. 시급도 그 시트에만 적혀 있으면 함께 가져온다
const APART_AT = 10000; // 다른 시트의 칸 번호가 급여 시트의 칸 번호와 겹치지 않게 한다
function addWork(packs, sheets, { file, today }) {
  if (packs.every(x => x.people.some(p => p.work.length))) {
    return packs;
  }
  const others = sheets.flatMap(sheet => hoursOf(sheet).map(x => ({ ...x, sheet: sheet.name, month: factsOf(x.around, { sheet: sheet.name, file, today }).month })));
  return packs.map((pack) => {
    const some = others.filter(x => x.sheet !== pack.sheet && (x.month === pack.month || !x.month));
    if (pack.people.some(p => p.work.length) || !some.length) {
      return pack;
    }
    const lines = some.flatMap(({ columns: seen, people }, k) => {
      const labels = labelsOf({ columns: seen, people }, { roles: seen.map(y => ({ role: y.kind })) });
      const columns = seen.map((x, i) => (labels[i] ? { ...x, label: labels[i] } : x));
      const list = kind => columns.map(({ key }, i) => ({ key, i })).filter(x => columns[x.i].kind === kind);
      const apart = x => ({ ...x, i: x.i + APART_AT * (k + 1) });
      return people.map(x => ({
        name: flat(nameOf(x.name)),
        id: flat(x.cells[columns.findIndex(y => y.key === 'id')]),
        work: worked(columns, x.cells, list('work').map(y => y.i), nameItem).map(apart),
        rate: ratesIn(columns, x.cells, list('rate')).map(apart),
      }));
    });
    return {
      ...pack,
      people: pack.people.map((p) => {
        const mine = lines.filter(x => p.id && x.id ? x.id === flat(p.id) : x.name === flat(p.name));
        const [{ work, rate } = {}] = mine;
        return mine.length === 1 ? { ...p, work, rate: p.rate.length ? p.rate : rate.filter(x => !isSalary(x, p.earn, work)) } : p;
      }),
      also: some[0].sheet,
    };
  });
}

// 퇴직금 산정표나 남은 연차 계산표. 세금도 합계도 없이 그 한 가지만 셈한 것은 급여대장이 아니다
const isReckoned = ({ people }) => people.every(({ earn, cut, listed }) => !cut.length && Object.values(listed).every(x => x === null) && earn.some(x => /퇴직|연차|휴가/.test(x.label)) && !earn.some(x => ['base', 'food', 'over'].includes(x.key)));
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

// 한 장씩 적은 명세서와 같은 금액을 한 줄에 한 분씩 적은 표도 있으면 그 표를 먼저 보인다. 일한 시간은 표에 적혀 있기 쉽다
function tableFirst(packs) {
  const isCards = ({ tables }) => tables.every(x => x.table.from === 'apart');
  const fine = ({ people }) => people.reduce((sum, x) => sum + x.earn.length + x.cut.length, 0) / people.length;
  const [top] = packs;
  const holds = x => top.people.every(p => x.people.some(y => flat(y.name) === flat(p.name) && Math.abs(y.made.net - p.made.net) <= NEAR));
  const at = top && isCards(top) ? packs.findIndex(x => !isCards(x) && x.month === top.month && x.bonus === top.bonus && fine(x) > fine(top) - 0.5 && holds(x)) : -1;
  return at < 0 ? packs : [packs[at], ...packs.filter((_, i) => i !== at)];
}

// 해를 적지 않은 달. 급여를 준 날을 알면 그날의 바로 앞이고, 모르면 지나온 가장 가까운 달이다
function yearBy(month, payday, today) {
  return payday ? Number(payday.slice(0, 4)) - (month > Number(payday.slice(5, 7)) ? 1 : 0) : yearFor(month, today);
}
// 분마다 지급일이 다르면 가장 많은 날. 몇 분만 적혀 있으면 나머지 분의 지급일이 아니다
// flip: 사람이 옆으로 늘어선 대장. 표 아래에 '지급일 | 2027-01-05' 한 줄만 적으면 첫째 분의 칸에 들어가니, 그것 하나뿐이면 모두의 지급일이다
function commonDay(people, flip) {
  const days = people.map(x => x.payday).filter(Boolean);
  if (flip && days.length === 1 && people[0].payday) {
    return days[0];
  }
  const count = day => days.filter(x => x === day).length;
  return days.length * 2 > people.length ? days.sort((a, b) => count(b) - count(a) || (a < b ? 1 : -1))[0] : '';
}

// 시트들 → 고를 수 있는 묶음들. 한 묶음이 한 달치다. 가장 그럴듯한 것이 맨 앞이다
// 우리가 나눠 주는 급여대장 엑셀. 같은 달의 같은 금액이 여러 시트에 있어서 '급여대장' 만 읽는다
const OURS = ['적는 곳', '급여대장', '명세서', '모두 인쇄'];
export const isOurs = sheets => OURS.every(x => sheets.some(y => y.name === x));
// 잘못 적은 줄이 있으면 그분은 '급여대장' 에서 빠지고 위쪽에 이렇게 적힌다. 몇 줄이 빠졌는지
const shortIn = rows => Number(rows.slice(0, 6).flat().map(x => String(x ?? '').match(/^고칠 줄 (\d+)개가 빠져 있습니다$/)?.[1]).find(Boolean) ?? 0);

// kinds: 손님이 고친 칸의 뜻 { 칸 이름: { kind, key, called 빈 제목에 적어 준 이름, beyond 합계 밖의 돈이라고 했는지 } }, lines: 직원인지 더한 줄인지 손님이 알려 준 것, today: 오늘
export function packsOf(sheets, { file = '', today, kinds = {}, lines = {} }) {
  const shown = sheets.filter(x => x.state === 'visible');
  const some = isOurs(sheets) ? sheets.filter(x => x.name === '급여대장') : shown.length ? shown : sheets;
  const short = isOurs(sheets) ? shortIn(some[0].rows) : 0;
  const read = some.map((sheet, at) => ({ at, name: sheet.name, hidden: sheet.hidden ?? [], ...readSheet(sheet, { sheet: sheet.name, file, today }) })).filter(x => x.tables.length);
  const packs = bind(read).flatMap(({ name, sheets: joined, tables: given, hidden, at, twice = [] }) => {
    const tables = leaveSums(given.filter(x => isPicked(x, lines)).map(table => tableInfo(table, kinds, new Set(hidden), lines)));
    const paid = tables.filter(x => x.people.some(p => p.earn.length));
    const mine = paid.length ? paid : tables;
    const all = mine.flatMap(x => x.people);
    // 부서와 직급은 가게 이름이 아니다. 모두 같은 부서이면 가게 이름을 적은 것일 수 있다
    const names = new Set([...all.map(p => flat(p.name)), ...['dept', 'rank'].flatMap(key => new Set(all.map(p => p[key])).size > 1 || all.length === 1 ? all.map(p => flat(p[key])) : [])].filter(Boolean));
    const about = factsOf(mine[0]?.table.around ?? [], { sheet: name, file, today, names });
    const owns = mine.map(({ table }) => {
      const own = factsOf(table.above ?? [], { today, names, like: about.month });
      const dated = ({ when, year, span }) => (year ? `${year}-${String(when).padStart(2, '0')}` : monthNear(when, table.around ?? [], { sheet: name, file, today, like: about.month, span }));
      return table.when // 달마다 나란히 적은 대장
        ? { ...own, month: dated(table), payday: '' }
        : { ...own, month: own.month || (!about.month && table.main ? dated(table.main) : '') };
    });
    const groups = new Map();
    mine.forEach((one, t) => {
      one.people.forEach((person) => {
        const near = owns[t].month || about.month;
        const month = person.month === undefined ? near : monthIn(person.month, near ? Number(near.slice(0, 4)) : yearBy(Number(monthIn(person.month, 2026).slice(5)), about.payday, today)) || near;
        groups.set(month, [...groups.get(month) ?? [], { ...person, payday: person.payday || (month === owns[t].month ? owns[t].payday : ''), table: t }]);
      });
    });
    return Array.from(groups, ([month, people]) => ({ month, people, own: mine.filter((_, t) => people.some(x => x.table === t)) })).map(({ month, people, own }) => ({ // own: 그달의 표. 나란히 적은 다른 달의 합계나 물음을 섞지 않는다
      id: `${at}|${month}`,
      sheet: name,
      ...(joined ? { sheets: joined } : {}),
      month,
      payday: commonDay(people, mine.every(x => x.table.flip)) || (month === about.month || (!about.month && groups.size === 1) ? about.payday ?? '' : ''),
      firm: firmOf(mine) || (about.firm ?? ''),
      sure: Boolean(about.sure),
      bonus: [name, own[0]?.table.strip?.label ?? ''].some(x => BONUS.test(x) && !/급여|월급|임금/.test(x)),
      tables: own,
      total: checkTotals(own),
      asks: own.flatMap(x => x.asks),
      loose: own.flatMap(x => x.table.loose),
      swapped: swapped(people),
      ...Object.fromEntries(['veiled', 'unveiled'].map(key => [key, Array.from(new Set(own.flatMap(x => x[key])))]).filter(([, some]) => some.length)),
      ...(own.some(x => x.implied.length) ? { implied: own.find(x => x.implied.length).implied } : {}),
      ...(own.some(x => x.passed.length) ? { passed: own.flatMap(x => x.passed).filter((x, i, all) => all.findIndex(y => y.name === x.name) === i) } : {}),
      ...Object.fromEntries(['strip', 'oneLine'].filter(key => own[0]?.table[key]).map(key => [key, own[0].table[key]])),
      ...(about.clash && !own.some(x => x.table.when) ? { clash: about.clash } : {}), // 달마다 나눈 것은 그달이 표에 적혀 있다
      ...(twice.length ? { twice: twice.filter(x => people.some(y => y.name === x)) } : {}),
      ...(short ? { short } : {}),
      ...unitOf(people, about.unit),
      people: people.filter(x => x.earn.length || x.cut.length || x.listed.net).map((x, i) => ({ ...x, i })),
      empty: people.filter(x => !(x.earn.length || x.cut.length || x.listed.net)).map(x => x.name).filter(x => !isBroken(x) && looksName(x) && !NOBODY.test(flat(x))),
    })).filter(x => x.people.filter(isPaid(about.unit ? 50 : 1000)).length * 2 > x.people.length && x.people.some(p => p.earn.length || p.listed.net > 0) && !isReckoned(x)); // 거래 내역처럼 이름과 숫자는 있지만 급여가 아닌 표를 거른다
  });
  const worth = ({ people, bonus }) => (people.some(x => x.listed.net !== null || x.listed.gross !== null) ? 2 : 0) + (people.some(x => x.cut.length) ? 1 : 0) + (people.some(x => x.earn.length) ? 2 : 0) - (bonus ? 1 : 0);
  return tableFirst(addWork(packs, some, { file, today }).map((x, i) => ({ ...x, i })).sort((a, b) => (worth(b) >= 3) - (worth(a) >= 3) || (a.month < b.month ? 1 : a.month > b.month ? -1 : 0) || DRAFT.test(a.sheet) - DRAFT.test(b.sheet) || isOdd(a) - isOdd(b) || worth(b) - worth(a) || b.people.length - a.people.length || a.i - b.i).map(({ i: _, ...x }) => x));
}
export { yearFor };
