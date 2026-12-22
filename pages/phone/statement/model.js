// 월말 거래명세서의 자료와 계산. 화면과 명세서는 여기서 나온 숫자만 쓴다. 엑셀판(월말 거래명세서.xlsx)과 같은 답이 나온다.
import { date, isDay, parts } from '../core/day.js';
import { round, tax } from '../core/money.js';

// 고르지 않았을 때의 계산 방법. 엑셀판과 같다: 부가세 별도, 세액의 원 미만은 반올림, 그달 1일부터 말일까지
const RULES = { vat: 'out', up: true, close: 0 };

// 글자 칸에 적을 수 있는 길이. 명세서에서 칸을 넘지 않는 만큼이다
export const MAX = { name: 40, owner: 20, number: 20, address: 60, trade: 30, goods: 30, phone: 20, account: 60, item: 40, spec: 20, memo: 40 };
export const BIG = 1e12; // 한 줄의 금액은 1조 원보다 작아야 한다

// customers: { id, name, owner, number, address, trade, goods, phone, first(처음 못 받은 돈),
//              sent(달마다 명세서를 보낸 날. { '2026-12': { day: '2026-12-31', saved(보내지 않고 휴대폰에 저장만 했는지) } }) }
// rows: 납품 { id, who(거래처 id), day, item, spec, qty, price, free(면세), memo }
//       받은 돈 { id, who, day, got, memo }
export function empty() {
  return {
    me: { name: '', owner: '', number: '', address: '', trade: '', goods: '', phone: '', account: '', ...RULES, seal: '', photo: '', foot: true },
    customers: [],
    rows: [],
  };
}

export const isPaid = row => 'got' in row;

// 줄과 거래처에 붙는 번호. 한꺼번에 여러 줄을 만들어도 겹치지 않게 하나씩 올라가는 수를 넣는다
let made = 0;
export const newId = () => [Date.now(), made++, Math.floor(Math.random() * 1e6)].map(n => n.toString(36)).join('-');
export const newCustomer = name => ({ id: newId(), name, owner: '', number: '', address: '', trade: '', goods: '', phone: '', first: 0, sent: {} });

// ---- 기간. 날짜는 '2026-12-01', 달은 '2026-12' 로 적는다
// 그달의 첫날과 끝날. 25일에 마감하면 12월은 11월 26일부터 12월 25일까지다
export function period(month, close) {
  const [y, m] = parts(month);
  return close
    ? { from: date(y, m - 1, close + 1), to: date(y, m, close) }
    : { from: date(y, m, 1), to: date(y, m + 1, 0) };
}

// 그날이 몇 월분에 들어가는지
export function monthOf(day, close) {
  const [y, m, d] = parts(day);
  return date(y, m + (close && d > close ? 1 : 0), 1).slice(0, 7);
}

// ---- 계산
export function amounts({ qty, price, free }, me) {
  return tax(round(qty * price), { vat: me.vat, up: me.up, free });
}

const byDay = (a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0);

// 거래처마다 그달의 줄과 합계. 돌려주는 값은 Map(거래처 id, 아래 값)
// before 전에 못 받은 돈 + total 이번 기간 합계 - paid 이번 기간에 받은 돈 - late 기간 뒤에 받은 돈 = due 받을 돈
// late 는 그 기간까지 못 받은 돈을 갚은 만큼만 센다. 그래야 이미 낸 돈을 지난달 명세서에서 또 달라고 하지 않는다. after 는 그 줄들이다
export function sums(data, month) {
  const { from, to } = period(month, data.me.close);
  const all = new Map(data.customers.map(customer => [customer.id, {
    customer, month, from, to, sales: [], got: [], after: [], before: customer.first, supply: 0, tax: 0, total: 0, free: 0, paid: 0, late: 0, due: 0,
  }]));
  for (const row of data.rows) {
    const s = all.get(row.who);
    if (!s) {
      continue;
    }
    if (isPaid(row)) {
      if (row.day > to) {
        s.after.push(row);
      }
      else if (row.day >= from) {
        s.got.push(row);
        s.paid += row.got;
      }
      else {
        s.before -= row.got;
      }
      continue;
    }
    if (row.day > to) {
      continue;
    }
    const won = amounts(row, data.me);
    if (row.day >= from) {
      s.sales.push({ ...row, ...won });
      s.supply += won.supply;
      s.tax += won.tax;
      s.total += won.total;
      s.free += row.free ? won.supply : 0;
    }
    else {
      s.before += won.total;
    }
  }
  for (const s of all.values()) {
    s.sales.sort(byDay); // 같은 날은 적은 순서대로
    s.got.sort(byDay);
    s.due = s.before + s.total - s.paid;
    s.after = settle(s.after.sort(byDay), s.due);
    s.late = s.after.reduce((sum, row) => sum + row.used, 0);
    s.due -= s.late;
  }
  return all;
}

// 기간 뒤에 받은 돈으로 owed 를 날짜순으로 갚는다. 다 갚으면 나머지는 다음 달 몫이다. used 는 여기에 쓴 돈
function settle(rows, owed) {
  const used = [];
  for (const row of rows) {
    if (owed <= 0) {
      break;
    }
    used.push({ ...row, used: Math.min(row.got, owed) });
    owed -= row.got;
  }
  return used;
}

// ---- 전에 적은 것 다시 쓰기
const newestFirst = rows => rows.map((row, i) => [row, i]).sort(([a, i], [b, j]) => byDay(b, a) || j - i).map(([row]) => row);

// 전에 쓴 품목. 이 거래처에 요즘 쓴 것부터 나오고, 단가도 이 거래처에 마지막으로 쓴 것이다. 그다음이 다른 거래처의 것
export function knownItems(data, who) {
  const seen = new Map();
  const sales = newestFirst(data.rows.filter(row => !isPaid(row)));
  for (const row of [...sales.filter(row => row.who === who), ...sales]) {
    const key = `${row.item}\n${row.spec}`;
    if (!seen.has(key)) {
      seen.set(key, row);
    }
  }
  return [...seen.values()];
}

// day 보다 앞선 날 가운데 마지막으로 납품한 날의 줄. 반품은 뺀다
export function lastTime(data, who, day) {
  const sales = data.rows.filter(row => row.who === who && !isPaid(row) && row.qty > 0 && row.day < day);
  const last = sales.reduce((a, row) => (row.day > a ? row.day : a), '');
  return sales.filter(row => row.day === last);
}

// 그날 그 거래처에 같은 품목을 이미 적었는지
export const already = (data, { who, item, spec }, day) => data.rows.some(row => row.who === who && row.day === day && row.item === item && row.spec === spec);

// ---- 저장된 것이나 파일에서 읽은 것을 맞는 꼴로 고친다. 빠진 것은 처음 값으로 채우고, 못 읽는 줄은 뺀다
export function clean(raw) {
  const text = (x, key) => (typeof x === 'string' ? x.slice(0, MAX[key]) : '');
  const texts = (from, to) => Object.fromEntries(Object.keys(MAX).filter(key => key in to).map(key => [key, text(from[key], key)]));
  const won = x => (Number.isFinite(x) && Math.abs(x) < BIG ? x : 0);
  const list = x => (Array.isArray(x) ? x.filter(y => y && typeof y === 'object') : []);

  const sent = x => Object.fromEntries(Object.entries(Object(x))
    .filter(([month, mark]) => /^2\d{3}-\d\d$/.test(month) && isDay(mark?.day))
    .map(([month, { day, saved }]) => [month, { day, saved: saved === true }]));

  const { me: base } = empty();
  const from = { ...base, ...raw.me };
  const me = {
    ...base,
    ...texts(from, base),
    vat: ['out', 'in', 'none'].includes(from.vat) ? from.vat : base.vat,
    up: from.up === true,
    close: Number.isInteger(from.close) && from.close >= 1 && from.close <= 28 ? from.close : 0,
    seal: ['name', 'photo'].includes(from.seal) ? from.seal : '',
    photo: /^data:image\/png;base64,/.test(from.photo) ? from.photo : '',
    foot: from.foot !== false,
  };

  const customers = list(raw.customers).filter(c => typeof c.id === 'string').map((c) => {
    const blank = newCustomer('');
    return { ...blank, ...texts(c, blank), name: text(c.name, 'name').trim() || '이름 없음', id: c.id, first: won(c.first), sent: sent(c.sent) };
  });
  const known = new Set(customers.map(c => c.id));
  const rows = list(raw.rows).filter(row => known.has(row.who) && isDay(row.day)).map((row) => {
    const same = { id: typeof row.id === 'string' ? row.id : newId(), who: row.who, day: row.day };
    return isPaid(row)
      ? { ...same, got: won(row.got), memo: text(row.memo, 'memo') }
      : { ...same, item: text(row.item, 'item'), spec: text(row.spec, 'spec'), qty: won(row.qty), price: won(row.price), free: row.free === true, memo: text(row.memo, 'memo') };
  });
  return { me, customers, rows };
}
