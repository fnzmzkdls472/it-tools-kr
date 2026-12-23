// 적은 값으로 셈을 한다. 글로 된 식은 받지 않는다. 할 수 있는 셈은 work() 에 있는 것뿐이다.
import { cut, round, tax } from '../core/money.js';

export const TAXES = ['supply', 'tax', 'total']; // 공급가액, 세액, 합계
export const OPS = ['times', 'add', 'less', ...TAXES];
export const VAT = { 별도: 'out', 포함: 'in', 없음: 'none' };
export const isNumber = ({ type }) => type === 'number' || type === 'money';

export const filled = v => (Array.isArray(v) ? v.length > 0 : ![undefined, null, '', false].includes(v));

// 아무것도 적지 않았을 때의 값. 줄이 정해진 표에는 줄의 이름이 늘 들어 있다
export function nothing({ type, fixed = [] }) {
  if (type === 'rows') {
    return fixed.map(line => ({ ...line }));
  }
  if (type === 'many' || type === 'photo') {
    return [];
  }
  return ['number', 'money', 'sign'].includes(type) ? null : '';
}

// when: { 찾는 방법: '배달' }. 여럿을 적으면 모두 맞아야 한다. [{…}, {…}] 로 적으면 하나만 맞아도 된다
export function matches(when, all) {
  if (Array.isArray(when)) {
    return when.some(one => matches(one, all));
  }
  return Object.entries(when ?? {}).every(([name, want]) => (typeof want === 'boolean'
    ? filled(all[name]) === want
    : [want].flat().some(word => [all[name]].flat().includes(word))));
}

const three = n => round(n * 1000) / 1000; // 소수 셋째 자리까지. toFixed 는 1.0005 를 1.000 으로 내린다
// 빈칸은 0 으로 보고 더한다. 모두 빈칸이면 0 이 아니라 빈칸이다
const sum = list => (list.some(filled) ? list.reduce((a, b) => a + (b ?? 0), 0) : null);

function work(field, all) {
  const { op, type, won, vat, free } = field;
  const up = won ? won === '반올림' : !TAXES.includes(op); // 적지 않으면 세액의 원 미만만 버린다
  const neat = n => (n === null ? null : type === 'number' ? three(n) : (up ? round : cut)(n));
  const list = [field[op]].flat().map(one => (typeof one === 'number' ? one : all[one] ?? null));
  if (op === 'add') {
    return neat(sum(list));
  }
  if (list[0] === null || (op === 'times' && list.includes(null))) {
    return null;
  }
  if (op === 'times') {
    return neat(list.reduce((a, b) => a * b));
  }
  if (op === 'less') {
    return neat(list[0] - (sum(list.slice(1)) ?? 0));
  }
  const way = VAT[vat] ?? VAT[all[vat]] ?? 'none';
  return op === 'tax' && way === 'none' ? null : tax(list[0], { vat: way, up, free: Boolean(free) && matches(free, all) })[op];
}

// 적은 값에 셈한 값을 더해 돌려준다. '떡.금액' 은 떡 표의 금액 칸을 모두 더한 값이고, '지출.영수증' 은 줄마다 든 사진을 모두 이은 목록이다
// when 이 맞지 않아 숨은 칸은 적혀 있어도 빈칸으로 본다. 위에서 아래로 셈하므로 셈에는 위에 있는 칸만 쓴다
export function calc(form, values) {
  const run = (fields, all) => {
    for (const field of fields) {
      const { name, when, op, cols } = field;
      const own = matches(when, all) ? (op ? work(field, all) : all[name]) : null;
      all[name] = own ?? nothing(field);
      if (cols) {
        const pick = from => Object.fromEntries(cols.map(col => [col.name, from[col.name]]));
        all[name] = all[name].map(line => pick(run(cols, { ...all, ...pick(line) })));
        for (const col of cols.filter(isNumber)) {
          const total = sum(all[name].map(line => line[col.name]));
          all[`${name}.${col.name}`] = total === null ? null : three(total);
        }
        for (const col of cols.filter(({ type }) => type === 'photo')) {
          all[`${name}.${col.name}`] = all[name].flatMap(line => line[col.name]);
        }
      }
    }
    return all;
  };
  return run(form.fields, { ...values });
}
