// 표에서 제목 줄을 찾고, 칸마다 무엇이 들었는지 안다
import { label } from './heads.js';
import { roleOf } from './kind.js';
import { isAddress, isMasked, isPhone, phoneOf, tidy } from './people.js';

const LOOK = 20; // 제목 줄은 이 안에 있다
const SOME = 60; // 이만큼의 줄을 보고 칸에 든 것이 맞는지 안다
const WORTH = { name: 3, phone: 3, addr: 3, order: 3, line: 3, track: 3, item: 2, qty: 2, zip: 2, note: 2, option: 1, courier: 1, status: 1, code: 1, pay: 1, boxes: 2, way: 1, money: 0.5, when: 0.5, extra: 0.5, claim: 0.5 };
const MAIN = new Set(['name', 'phone', 'addr', 'order', 'line', 'track', 'item']);
const GROUP = /^(?:보내|받|수하|송하|수취|수령|송화|수화|발송|구매|주문)/;

const isBlank = cells => cells.every(x => x === '');
const looksData = text => isPhone(text) || /^\d{5,}$/.test(text) || text.length > 60;

function score(names, labels) {
  const seen = new Set();
  let [sum, main] = [0, 0];
  labels.forEach(({ what, who, part }) => {
    const key = `${what}.${who}.${part}`;
    if (what && !seen.has(key)) {
      seen.add(key);
      sum += WORTH[what] ?? 0;
      MAIN.has(what) && main++;
    }
  });
  const data = names.filter(looksData).length;
  return main > 1 && data * 3 < names.filter(Boolean).length ? sum - data : 0;
}

// 제목이 두 줄로 된 양식: 윗줄에 '받는 분', 아랫줄에 '성명', '전화번호'. 둘을 이어 읽는다
function paired(above, names) {
  let group = '';
  return names.map((name, i) => {
    const top = tidy(above[i]);
    group = top ? (GROUP.test(top.replace(/\s/g, '')) ? top : '') : group;
    return name ? (group && !name.replace(/\s/g, '').startsWith(group.replace(/\s/g, '')) ? `${group} ${name}` : name) : top;
  });
}

function headOf(rows) {
  let best = { score: 0, head: -1, names: [] };
  rows.slice(0, LOOK).forEach((cells, r) => {
    const names = cells.map(tidy);
    const one = names.map(label);
    const plain = score(names, one);
    plain > best.score && (best = { score: plain, head: r, names, labels: one });
    if (r && !isBlank(rows[r - 1])) {
      const both = paired(rows[r - 1], names);
      const two = both.map(label);
      const more = score(both, two);
      if (more > best.score + 2 && names.filter(Boolean).length > 2) {
        best = { score: more, head: r, names: both, labels: two };
      }
    }
  });
  return best;
}

// 제목 줄이 없는 명단. 칸에 든 것의 생김새로 안다
function guess(rows) {
  const size = Math.max(...rows.map(x => x.length));
  const some = rows.slice(0, SOME);
  const share = (c, test) => {
    const list = some.map(x => tidy(x[c])).filter(Boolean);
    return list.length < some.length / 3 ? 0 : list.filter(test).length / list.length;
  };
  const columns = Array.from({ length: size }, () => ({ what: '', who: '', part: '', rank: 0 }));
  const take = (what, test, more = {}) => {
    const rank = columns.map((x, c) => [x.what ? 0 : share(c, test), c]).sort((a, b) => b[0] - a[0] || a[1] - b[1])[0];
    rank?.[0] > 0.6 && (columns[rank[1]] = { what, who: '', part: '', rank: 50, ...more });
  };
  take('phone', x => isPhone(phoneOf(x)));
  take('addr', isAddress);
  take('zip', x => /^\d{5}$/.test(x));
  take('name', x => /^[가-힣]{2,4}$/.test(x));
  const text = columns.map((x, c) => [x.what ? 0 : share(c, y => /[가-힣a-z]{2}/i.test(y) && y.length > 2), c]).filter(([rank]) => rank > 0.6);
  text.length && (columns[text[0][1]] = { what: 'item', who: '', part: '', rank: 5 });
  take('qty', x => /^\d{1,3}(?:개)?$/.test(x));
  const known = new Set(columns.map(x => x.what));
  return known.has('phone') && known.has('addr') ? columns : undefined;
}

const NAMES = { phone: '전화번호', addr: '주소', zip: '우편번호', name: '이름', item: '상품', qty: '수량' };
// 제목은 모르지만 칸에 든 것으로 알아본 표. 전화나 주소가 처음 나오기 전의 줄은 제목이다
function guessed({ name, rows }) {
  const columns = guess(rows);
  if (!columns) {
    return undefined;
  }
  const [phone, addr] = ['phone', 'addr'].map(what => columns.findIndex(x => x.what === what));
  const start = rows.findIndex(x => isPhone(phoneOf(tidy(x[phone]))) || isAddress(tidy(x[addr])));
  return {
    name,
    head: start - 1,
    above: rows.slice(0, start),
    columns: columns.map((x, i) => ({ i, name: tidy(rows[start - 1]?.[i]) || (NAMES[x.what] ?? ''), ...x })),
    rows: rows.map((cells, at) => ({ at, cells })).slice(start).filter(x => !isBlank(x.cells)),
  };
}
const TESTS = {
  phone: x => isPhone(phoneOf(x)) || isMasked(x),
  addr: x => /[가-힣]/.test(x),
  zip: x => /^\d{3}-?\d{2,3}$|^\d{4}$/.test(x),
};
// 이름은 그럴듯한데 든 것이 딴판인 칸은 쓰지 않는다. 보내는 분의 칸은 늘 적던 대로 옮길 뿐이라 잘못 적은 번호가 들어 있어도 그 칸이다
function trust({ what, who }, rows, c) {
  const test = who === 'from' ? undefined : TESTS[what];
  const list = test ? rows.slice(0, SOME).map(x => tidy(x[c])).filter(Boolean) : [];
  return !list.length || list.filter(test).length / list.length > 0.4;
}

// 제목을 알아볼 수 없는 표. 글이 가장 많이 든 줄을 제목 줄로 보고, 어느 칸이 무엇인지는 사람이 고른다
function plainOf({ name, rows }) {
  const full = cells => cells.filter(x => tidy(x)).length;
  const most = Math.max(0, ...rows.slice(0, LOOK).map(full));
  if (most < 2) {
    return undefined;
  }
  const head = rows.findIndex(x => full(x) === most);
  return {
    sheet: 0,
    name,
    head,
    above: rows.slice(0, head + 1),
    columns: rows[head].map((x, i) => ({ i, name: tidy(x), what: '', who: '', part: '', rank: 0 })),
    rows: rows.map((cells, at) => ({ at, cells })).slice(head + 1).filter(x => !isBlank(x.cells)),
  };
}

// sheets → { sheet: 몇 번째 시트, name, head: 제목 줄(-1 이면 없음), above: 제목 줄까지의 줄들, columns: [{ i, name, what, who, part, rank }], rows: [{ at: 줄 자리, cells }] }. 못 찾으면 undefined
export function tableOf(sheets) {
  const list = sheets.map((sheet, i) => ({ i, sheet, ...headOf(sheet.rows), seen: sheet.state === 'visible' ? 1 : 0 })).filter(x => x.sheet.rows.length);
  const best = list.filter(x => x.score > 0).sort((a, b) => b.seen - a.seen || b.score - a.score || a.i - b.i)[0];
  if (!best) {
    return list.filter(x => x.seen).flatMap(({ i, sheet }) => {
      const one = guessed(sheet);
      return one ? [{ ...one, sheet: i }] : [];
    })[0];
  }
  const { i, sheet, head, names, labels } = best;
  const same = cells => names.filter(Boolean).length > 1 && names.every((x, c) => tidy(cells[c]) === tidy(sheet.rows[head][c])); // 파일을 이어 붙이며 따라온 제목 줄
  const rows = sheet.rows.map((cells, at) => ({ at, cells })).slice(head + 1).filter(x => !isBlank(x.cells) && !same(x.cells));
  const cells = rows.map(x => x.cells);
  return {
    sheet: i,
    name: sheet.name,
    head,
    above: sheet.rows.slice(0, head + 1),
    columns: labels.map((x, c) => ({ i: c, name: names[c], ...trust(x, cells, c) ? x : { what: '', who: '', part: '', rank: 0 } })),
    rows,
  };
}

// 파일에 든 표를 모두. 가장 그럴듯한 것이 맨 앞이고, 나머지는 사람이 바꿔 고를 수 있다.
// role: 무슨 파일인지. unsure: 어느 칸이 무엇인지 못 찾아서 사람이 골라야 한다
export function tablesOf(sheets) {
  const others = read => sheets.flatMap((x, sheet) => {
    const one = x.state === 'visible' && x.rows.length && read(x);
    return one ? [{ ...one, sheet }] : [];
  });
  const best = tableOf(sheets);
  if (!best) {
    return others(plainOf).sort((a, b) => b.rows.length - a.rows.length).map(x => ({ ...x, role: 'orders', unsure: true }));
  }
  return [best, ...others(x => tableOf([x])).filter(x => x.sheet !== best.sheet && x.rows.length)].map(x => ({ ...x, role: roleOf(x) }));
}
