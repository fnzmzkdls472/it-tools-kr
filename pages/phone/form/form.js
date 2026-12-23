// 정의를 화면과 종이가 쓰기 좋은 꼴로 편다. 맞는 정의인지는 check.js 가 먼저 본다.
import { OPS, TAXES } from './calc.js';
import { SHEETS, roomFor } from './layout.js';
import { SLOT } from './look.js';

const MAX = { text: 40, long: 300, phone: 20, bizno: 14, serial: 20, photo: 4 }; // 정의에 max 를 적지 않았을 때
const MANY = 200; // 종이가 여러 장으로 늘어나는 표에 적을 수 있는 줄 수

// [['품목', '값'], ['떡국떡', 18000]] 을 [{ 품목: '떡국떡', 값: 18000 }] 으로. 뒤의 빈칸은 적지 않아도 된다
const table = ([head, ...rows]) => rows.map(row => Object.fromEntries(row.map((value, i) => [head[i], value])));

// 종이의 너비와 높이(mm). 'A4', 'A4 가로', [너비, 높이]
function paperSize(size) {
  const [name, turned] = String(size).split(' ');
  const [w, h] = SHEETS[name] ?? size;
  return turned === '가로' ? { w: h, h: w } : { w, h };
}

// 칸이 보일지, 부가세를 어떻게 셈할지를 정하는 다른 칸의 이름들
const uses = ({ vat, when, free, cols = [] }) => [vat, ...[when, free].flat().flatMap(one => Object.keys(one ?? {})), ...cols.flatMap(uses)];

// 종이의 제목을 바꾸는 다른 칸의 이름들. 제목은 글이거나 [[글, when], …] 이다
function entitles(title = '') {
  return (Array.isArray(title) ? title : [[title]])
    .flatMap(([text, when]) => [...[...text.matchAll(SLOT)].map(([, name]) => name), ...uses({ when })]);
}

// 돌려주는 값: 정의에 아래를 더한 것
//   me, ask: 화면에 차례로 보일 칸. 칸마다 label, max, type 이 채워져 있다. 셈하는 칸에는 op 가 있다
//   rules: me 가운데 서류의 제목이나 칸, 셈을 바꾸는 것. 묶음마다도 있다(그 묶음에서 처음 쓰이는 것. 제목은 첫 묶음)
//   fields: 모든 칸을 위에서 아래로, map: { 이름: 칸 }, example: { 이름: 값 }, paper: { w, h }
export function build(def) {
  // 칸이 아니지만 종이의 글에 쓸 수 있는 이름: 쪽 번호, 몇째 벌인지, 줄이 다음 장에 이어지는지, 줄 번호
  const map = { '쪽': { type: 'text' }, '보관용': { type: 'pick', options: def.copies?.names, must: true }, '이어짐': { type: 'text' }, '#': { type: 'number' } };
  const unfold = (field, known) => {
    const one = { label: field.name, max: MAX[field.type], ...field };
    const op = OPS.find(name => name in field);
    if (op) { // 돈이 하나라도 들어간 셈은 돈이고, 수량끼리의 셈은 숫자다
      const money = TAXES.includes(op) || [field[op]].flat().some(name => known[name]?.type === 'money');
      Object.assign(one, { op, type: money ? 'money' : 'number' });
    }
    if (field.type === 'rows') {
      const { name, cols, fixed, known: list = [[]] } = field;
      const inside = { ...known };
      one.cols = cols.map((col) => {
        const made = { ...unfold(col, inside), locked: Boolean(fixed?.[0].includes(col.name)) }; // 줄마다 정해진 말이라 고치지 못한다
        inside[col.name] = map[`${name}.${col.name}`] = made;
        return made;
      });
      one.fixed = fixed && table(fixed);
      one.known = table(list);
      one.max ??= one.fixed?.length ?? Math.min(MANY, roomFor(def.pages, name));
    }
    return one;
  };
  const add = field => (map[field.name] = unfold(field, map));
  const me = (def.me ?? []).map(add);
  const rules = []; // 우리 정보 가운데 서류의 제목과 칸, 셈을 바꾸는 것(부가세 방식 따위)
  const ask = def.ask.map((group, i) => {
    const used = [...(i ? [] : entitles(def.title)), ...group.fields.flatMap(uses)];
    const own = me.filter(field => field.type === 'pick' && used.includes(field.name) && !rules.includes(field));
    rules.push(...own);
    return { ...group, fields: group.fields.map(field => add(group.guest ? { once: true, ...field } : field)), rules: own }; // 본떠 쓸 때 손님이 적은 것이 다른 손님의 서류로 따라가지 않게 한다
  });
  const fields = [...me, ...ask.flatMap(group => group.fields)];
  const example = Object.fromEntries(Object.entries(def.example).map(([name, value]) => {
    const { fixed } = map[name] ?? {};
    return [name, Array.isArray(value?.[0]) ? table(value).map((line, i) => ({ ...line, ...fixed?.[i] })) : value];
  }));
  return { ...def, styles: def.styles ?? {}, images: def.images ?? {}, me, rules, ask, fields, map, example, paper: paperSize(def.size) };
}
