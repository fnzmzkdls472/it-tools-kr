// 마감 정산표의 자료와 셈. 화면과 그림은 여기서 나온 것만 쓴다
import { isDay, korean, moveDay, weekday } from '../core/day.js';
import { newId } from '../core/id.js';
import { comma } from '../core/money.js';
import { isTime } from '../core/time.js';

export { newId };

export const MAX = { shop: 20, who: 20, way: 12, what: 30, memo: 300 };
export const MANY = { ways: 12, moves: 20 };
const BIG = 1e10; // 금액 하나는 100억 원보다 작아야 한다
const PILE = 1e5; // 지폐나 동전 한 가지는 10만 개보다 적어야 한다
const under = most => n => Number.isInteger(n) && n >= 0 && n < most;
export const [isMoney, isCount] = [under(BIG), under(PILE)];
export const COINS = [50000, 10000, 5000, 1000, 500, 100, 50, 10]; // 큰 것부터
export const isNote = won => won >= 1000;
export const coinName = won => (won >= 10000 ? `${won / 10000}만원` : won >= 1000 ? `${won / 1000}천원` : `${won}원`);
export const unitOf = won => (isNote(won) ? '장' : '개');
export const WAYS = ['카드', '계좌이체']; // 처음에 있는 결제 방법. 현금은 늘 맨 앞에 따로 있다
export const OTHERS = ['배달앱', '간편결제', '상품권', '외상']; // 눌러서 더할 수 있는 것

// shop: 가게 이름, ways: 현금 말고 쓰는 결제 방법, notes: 뺄 때 지폐만 빼는지, foot: 그림 맨 아래의 작은 글씨
// days: { id, day 마감한 날, at 적은 시각, wrote 적은 때(하루에 여러 번이면 이 차례로 세운다), who 마감한 사람,
//         counts 센 수 { 50000: 3 }(적지 않은 것은 없다), check 수표, start 처음 있던 돈, cash 현금으로 판 돈(둘 다 null 이면 적지 않았다),
//         moves 꺼내거나 넣은 돈 [{ what, money, put 넣었는지 }], sales 현금 말고 판 돈 [{ way, money }],
//         left 남길 돈(null 이면 적지 않았다), notes 지폐만 뺐는지, memo }
export function empty() {
  return { shop: '', ways: [...WAYS], notes: false, foot: true, days: [] };
}
export const newDay = () => ({ id: newId(), day: '', at: '', wrote: 0, who: '', counts: {}, check: 0, start: null, cash: null, moves: [], sales: [], left: null, notes: false, memo: '' });

// ---- 셈
const sum = list => list.reduce((all, { money }) => all + money, 0);
export const inside = ({ counts, check }) => COINS.reduce((all, won) => all + won * (counts[won] ?? 0), check);
export const seen = ({ counts, check }) => check > 0 || COINS.some(won => won in counts); // 금고를 세었는지

// 금고에서 want 원을 빼려면 무엇을 몇 장 빼면 되는지. 딱 맞지 않으면 want 보다 적게 뺀다. short 는 모자란 만큼이다
// 큰 것이 늘 작은 것으로 나누어떨어져서, 큰 것부터 있는 만큼 빼는 것이 want 에 가장 가깝다
export function takeOut({ counts, check }, want, notes = false) {
  let rest = Math.max(0, want);
  const out = {};
  const whole = check <= rest ? check : 0; // 수표는 나눌 수 없다
  rest -= whole;
  for (const won of COINS.filter(won => !notes || isNote(won))) {
    const n = Math.min(counts[won] ?? 0, Math.floor(rest / won));
    if (n) {
      out[won] = n;
      rest -= n * won;
    }
  }
  return { counts: out, check: whole, money: Math.max(0, want) - rest, short: rest };
}

// 하루치 셈. 세지 않았거나 적지 않아서 알 수 없는 것은 null 이다
// all 금고에 있는 돈, sold 매출, ought 있어야 할 돈, gap 모자라면 음수, take 뺄 것, after 빼고 남는 돈
export function settle(one) {
  const { start, cash, moves, sales, left, notes } = one;
  const all = seen(one) ? inside(one) : null;
  const [put, out] = [true, false].map(is => sum(moves.filter(move => move.put === is)));
  const ought = start === null || cash === null ? null : start + cash + put - out;
  const take = all === null || left === null ? null : takeOut(one, all - left, notes);
  return {
    all,
    put,
    out,
    ought,
    gap: all === null || ought === null ? null : all - ought,
    sold: cash === null && !sales.length ? null : (cash ?? 0) + sum(sales),
    take,
    after: all === null ? null : all - (take?.money ?? 0),
  };
}

// 맞지 않을 때 먼저 볼 것. 차이의 크기에서 짐작한 것이 앞에 온다
export function clues(gap) {
  const n = Math.abs(gap);
  return [
    COINS.includes(n) && isNote(n) && `딱 ${coinName(n)} 한 장 차이입니다. 겹쳐 있는 지폐가 없는지 다시 세어 보세요.`,
    n === 45000 && '5만원과 5천원이 섞이면 이만큼 다릅니다. 두 뭉치를 다시 보세요.',
    n === 9000 && '1만원과 1천원이 섞이면 이만큼 다릅니다. 두 뭉치를 다시 보세요.',
    n % 9 === 0 && '9로 나누어떨어지는 차이입니다. 31,800을 38,100으로 적은 것처럼, 숫자 두 개를 바꿔 적었을 때 자주 이렇게 됩니다.',
    gap < 0 ? '꺼내 쓰고 적지 않은 돈이 있는지 보세요. 재료값, 배달비, 퀵비가 많습니다.' : '거스름돈을 덜 드렸거나, 현금으로 받고 포스기에 찍지 않은 것이 있는지 보세요.',
    gap < 0 ? '카드로 받고 포스기에는 현금으로 찍은 것이 있는지 보세요.' : '현금으로 받고 포스기에는 카드로 찍은 것이 있는지 보세요.',
    '취소하거나 환불한 것이 포스기에도 들어갔는지 보세요.',
    '처음 있던 돈을 어제 남긴 돈과 견주어 보세요.',
  ].filter(Boolean);
}

// ---- 날짜와 차례
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const inOrder = (a, b) => compare(a.day, b.day) || a.wrote - b.wrote;
// 밤 12시를 넘겨 마감하면 전날 것이다. 새벽 6시 전에 열면 어제로 시작한다
export const shopDay = (today, time) => (time < '06:00' ? moveDay(today, -1) : today);

// 바로 앞의 마감에서 금고에 남긴 돈. money 가 null 이면 그때 세지 않은 것이다. id 는 지금 고치고 있는 마감
export function carried({ days }, day, id) {
  const one = days.filter(one => one.day <= day && one.id !== id).sort(inOrder).pop();
  return one ? { day: one.day, money: settle(one).after, left: one.left } : null;
}

// 요즘 마감한 사람들. 자주 한 사람이 앞이다
export function people({ days }) {
  const counts = new Map();
  [...days].sort(inOrder).slice(-60).filter(({ who }) => who).forEach(({ who }) => counts.set(who, (counts.get(who) ?? 0) + 1));
  return [...counts].sort((a, b) => b[1] - a[1]).map(([name]) => name);
}

// 한 달. rows 는 날짜 순서로 { ...하루, ...셈 }, ways 는 그달에 쓴 결제 방법, by 는 방법마다 더한 돈
export function monthOf({ days, ways }, month) {
  const rows = days.filter(({ day }) => day.startsWith(month)).sort(inOrder).map(one => ({ ...one, ...settle(one) }));
  const used = [...new Set(rows.flatMap(({ sales }) => sales.map(({ way }) => way)))];
  const by = Object.fromEntries(used.map(way => [way, sum(rows.flatMap(({ sales }) => sales.filter(one => one.way === way)))]));
  const add = pick => rows.reduce((all, row) => all + pick(row), 0);
  return {
    rows,
    ways: [...ways.filter(way => used.includes(way)), ...used.filter(way => !ways.includes(way))],
    by,
    cash: add(({ cash }) => cash ?? 0),
    sold: add(({ sold }) => sold ?? 0),
    short: add(({ gap }) => Math.max(0, -(gap ?? 0))),
    over: add(({ gap }) => Math.max(0, gap ?? 0)),
    taken: add(({ take }) => take?.money ?? 0),
  };
}

// ---- 글
export const won = n => `${comma(n)}원`;
export const dayText = day => `${korean(day)} ${weekday(day)}요일`;
// 차이를 짧게. [큰 말, 작은 말]
export const gapWord = gap => (gap === null ? [] : gap ? [won(Math.abs(gap)), gap < 0 ? '모자람' : '남음'] : ['맞음']);
export const gapText = gap => gapWord(gap).join(' ');
// '5만원 3장, 1천원 3장'
export const pileText = ({ counts, check }) => [check > 0 && `수표 ${won(check)}`, ...COINS.filter(won => counts[won]).map(won => `${coinName(won)}\u00A0${comma(counts[won])}${unitOf(won)}`)].filter(Boolean).join(', ');

// 카카오톡에 붙여 넣을 글
export function message(one, shop) {
  const { day, who, cash, sales, moves, memo } = one;
  const { all, ought, gap, sold, take, after } = settle(one);
  return [
    `${shop && `[${shop}] `}${dayText(day)} 마감${who && ` (${who})`}`,
    sold !== null && `매출 ${won(sold)}`,
    sold !== null && [cash !== null && ['현금', cash], ...sales.map(({ way, money }) => [way, money])].filter(Boolean).map(([way, money]) => `- ${way} ${comma(money)}`).join('\n'),
    ...moves.map(({ what, money, put }) => `${put ? '넣은 돈' : '꺼내 쓴 돈'} ${won(money)}${what && ` (${what})`}`),
    all !== null && `금고에 있는 돈 ${won(all)}`,
    gap !== null && `있어야 할 돈 ${won(ought)}, ${gapText(gap)}`,
    take && `내일 쓸 돈 ${won(after)}, 뺀 돈 ${won(take.money)}`,
    memo && `메모: ${memo}`,
  ].filter(Boolean).join('\n');
}

// ---- 저장된 것이나 파일에서 읽은 것을 맞는 꼴로 고친다. 날짜를 못 읽는 마감은 뺀다
export function clean(raw) {
  const text = (x, most) => (typeof x === 'string' ? x.slice(0, most) : '');
  const money = x => (isMoney(x) ? x : 0);
  const maybe = x => (x === null || x === undefined ? null : money(x));
  const list = x => (Array.isArray(x) ? x.filter(y => y && typeof y === 'object') : []);
  const names = Array.isArray(raw.ways) ? [...new Set(raw.ways.map(x => text(x, MAX.way).trim()).filter(Boolean))] : WAYS;
  return {
    shop: text(raw.shop, MAX.shop),
    ways: names.slice(0, MANY.ways),
    notes: raw.notes === true,
    foot: raw.foot !== false,
    days: list(raw.days).filter(({ day }) => isDay(day)).map((one) => {
      const counts = Object(one.counts);
      return {
        id: typeof one.id === 'string' ? one.id : newId(),
        day: one.day,
        at: isTime(one.at) ? one.at : '',
        wrote: Number.isFinite(one.wrote) ? one.wrote : 0,
        who: text(one.who, MAX.who),
        counts: Object.fromEntries(COINS.filter(won => isCount(counts[won])).map(won => [won, counts[won]])),
        check: money(one.check),
        start: maybe(one.start),
        cash: maybe(one.cash),
        moves: list(one.moves).filter(move => money(move.money)).slice(0, MANY.moves).map(move => ({ what: text(move.what, MAX.what), money: move.money, put: move.put === true })),
        sales: list(one.sales).filter(({ way }) => text(way, MAX.way).trim()).slice(0, MANY.ways * 2).map(({ way, money: n }) => ({ way: text(way, MAX.way).trim(), money: money(n) })),
        left: maybe(one.left),
        notes: one.notes === true,
        memo: text(one.memo, MAX.memo),
      };
    }),
  };
}
