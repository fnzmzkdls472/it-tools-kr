// 이 휴대폰에 저장된 자료와, 지금 보고 있는 달
import { today } from '../core/day.js';
import { openStore } from '../core/store.js';
import { setShared, shared } from '../core/ui.js';
import { clean, empty, monthOf, sums } from './model.js';

export const store = openStore({
  key: 'too-liz.statement',
  version: 1,
  guide: 'too-liz.com 휴대폰 거래명세서에 적은 것을 보관하는 글입니다. 고치지 말고 그대로 두세요. 휴대폰을 바꾸거나 적은 것이 사라졌을 때, too-liz.com/phone/monthly-statement 의 \'적은 것 보관하기\'에서 다시 불러오면 됩니다.',
  empty,
  clean,
});

// 보고 있는 달. 고른 달은 그날 하루만 기억한다. 날이 바뀌면 이번 달로 돌아와서, 새 달에 적은 것이 지난달로 들어가지 않는다
export const thisMonth = () => monthOf(today(), store.data.me.close);
export const month = () => (shared.on === today() && shared.month) || thisMonth();
export const setMonth = month => setShared({ month, on: today() });
export const sumOf = (who, when = month()) => sums(store.data, when).get(who);

// 그달의 거래처들을 이름 순서로
export const inOrder = when => [...sums(store.data, when).values()].sort((a, b) => a.customer.name.localeCompare(b.customer.name, 'ko'));

// 줄 하나를 넣거나 고친다. 돌려주는 것은 되돌리는 함수
export function putRow(row) {
  const old = store.data.rows.find(x => x.id === row.id);
  store.change((data) => {
    const at = data.rows.findIndex(x => x.id === row.id);
    data.rows.splice(at < 0 ? data.rows.length : at, 1, row);
  });
  return () => (old ? putRow(old) : dropRow(row));
}

export function dropRow(row) {
  const spot = store.data.rows.findIndex(x => x.id === row.id);
  store.change((data) => {
    data.rows = data.rows.filter(x => x.id !== row.id);
  });
  return () => store.change(data => data.rows.splice(spot, 0, row));
}

// 거래처와 거기에 적은 줄을 모두 지우고 치워 둔다. 돌려주는 at 으로 언제든 되살린다
export function dropCustomer(who) {
  const { customers, rows } = store.data;
  const at = store.stash({ customer: customers.find(c => c.id === who), rows: rows.filter(row => row.who === who) });
  store.change((data) => {
    data.customers = data.customers.filter(c => c.id !== who);
    data.rows = data.rows.filter(row => row.who !== who);
  });
  return at;
}

export function reviveCustomer(at) {
  const { customer, rows } = store.unstash(at) ?? {}; // 다른 곳에서 이미 되살렸으면 없다
  const old = clean({ customers: [customer], rows });
  store.change((data) => {
    const have = new Set([...data.customers, ...data.rows].map(x => x.id));
    data.customers.push(...old.customers.filter(c => !have.has(c.id)));
    data.rows.push(...old.rows.filter(row => !have.has(row.id)));
  });
}

// 그달 명세서를 보낸 날을 적어 둔다. mark 가 없으면 지운다
export function markSent(who, when, mark) {
  store.change((data) => {
    const customer = data.customers.find(c => c.id === who);
    const { [when]: _, ...rest } = customer.sent;
    customer.sent = mark ? { ...rest, [when]: mark } : rest;
  }, 0);
}
