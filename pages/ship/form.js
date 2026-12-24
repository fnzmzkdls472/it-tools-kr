// 택배사 양식(빈 것이나 지난번에 올린 것)을 보고, 칸마다 무엇을 넣을지 정하고 채운다
import { digits } from '../phone/core/phone.js';
import { goods, unpicture } from './orders.js';
import { splitAddress, tidy } from './people.js';

// 칸에 넣을 수 있는 것
export const SOURCES = [
  ['', '비워 두기'],
  ['fixed', '늘 같은 것'],
  ['name', '받는 분 이름'],
  ['phone', '받는 분 전화'],
  ['phone2', '둘째 전화 (없으면 비움)'],
  ['phones', '둘째 전화 (없으면 첫째)'],
  ['zip', '우편번호'],
  ['address', '주소 전체'],
  ['base', '주소 앞부분 (도로명, 번지까지)'],
  ['detail', '주소 뒷부분 (동, 호수)'],
  ['note', '배송 메시지'],
  ['items', '상품 이름과 개수'],
  ['goods', '상품 이름 (옵션까지)'],
  ['item', '상품 이름만'],
  ['option', '옵션만'],
  ['qty', '물건 개수'],
  ['id', '주문번호'],
  ['no', '상품주문번호'],
  ['code', '상품 코드'],
  ['buyer', '주문한 분 이름'],
  ['today', '오늘 날짜'],
];
const DAY = [
  [/^\d{4}-\d\d-\d\d$/, '-'],
  [/^\d{4}\.\d\d\.\d\d$/, '.'],
  [/^\d{4}\/\d\d\/\d\d$/, '/'],
  [/^20\d\d[01]\d[0-3]\d$/, ''],
];
export const FROM = { name: '보내는 분 이름', phone: '보내는 분 전화', zip: '보내는 분 우편번호', addr: '보내는 분 주소' };
const MORE = { other: '보내는 분 둘째 전화', detail: '보내는 분 상세주소' };
const titleOf = ({ name, what, who, part }) => who === 'from' ? MORE[part] ?? FROM[what] ?? name : name;

export function sourceOf({ name = '', what, who, part }, has) {
  if (who === 'from' || what === 'pay' || what === 'money') {
    return 'fixed';
  }
  if (who === 'buyer') {
    return what === 'name' ? 'buyer' : '';
  }
  return {
    name: 'name',
    phone: part === 'other' || (has.mobile && /일반|유선|집|자택/.test(name)) ? 'phone2' : part === 'tel' && has.mobile ? 'phones' : 'phone',
    zip: 'zip',
    addr: part === 'detail' ? 'detail' : part !== 'full' && has.detail ? 'base' : 'address',
    note: part === 'other' ? '' : 'note',
    item: has.option ? 'item' : has.qty ? 'goods' : 'items',
    option: 'option',
    qty: 'qty',
    boxes: 'fixed',
    order: 'id',
    line: 'no',
    code: 'code',
  }[what] ?? '';
}

// 지난번에 올린 파일이면 늘 같던 값(보내는 분, 운임 구분)을 배운다. 받는 분의 것은 배우지 않는다
export function formOf({ name, above, head, columns, rows }, { file = '', type = 'xlsx', csv } = {}) {
  const has = {
    mobile: columns.some(x => x.what === 'phone' && x.who !== 'from' && x.part === 'mobile'),
    detail: columns.some(x => x.what === 'addr' && x.who !== 'from' && x.part === 'detail'),
    option: columns.some(x => x.what === 'option'),
    qty: columns.some(x => x.what === 'qty'),
    boxes: columns.some(x => x.what === 'boxes'),
  };
  const list = columns.map((column) => {
    const { i, what, who } = column;
    const source = sourceOf(column, has);
    const values = rows.map(x => x.cells[i]).filter(x => tidy(x) !== '');
    const [first] = values;
    const same = values.length === rows.length && values.every(x => x === first);
    const one = { name: column.name, title: titleOf(column), source, value: '' };
    if (!rows.length && ['', 'courier', 'way'].includes(what) && column.name) { // 빈 양식의 모르는 칸은 늘 같은 것인지 물어본다
      return { ...one, source: 'fixed' };
    }
    if (source === 'fixed') {
      return { ...one, value: same && values.length ? tidy(first) : what === 'boxes' ? '1' : '', number: typeof first === 'number' || what === 'boxes' };
    }
    if (what === 'when' && values.length) {
      const shape = DAY.find(([test]) => test.test(tidy(first)));
      return shape ? { ...one, source: 'today', shape: shape[1], number: typeof first === 'number' } : one;
    }
    if (!source && same && values.length > 2 && who !== 'to' && !['track', 'courier', 'note', 'when', 'status', 'order', 'line'].includes(what)) {
      return { ...one, source: 'fixed', value: tidy(first), number: typeof first === 'number' };
    }
    if (source === 'phone' || source === 'phone2' || source === 'phones') {
      return { ...one, bare: values.length > 0 && values.every(x => !tidy(x).includes('-')) };
    }
    return source === 'qty' ? { ...one, number: !values.length || typeof first === 'number' } : one;
  });
  return { file, type, csv, sheet: name || 'Sheet1', above: head < 0 ? [] : above, columns: list, together: has.boxes || !has.qty };
}

const sender = [['보내는분성명', FROM.name], ['보내는분전화번호', FROM.phone], ['보내는분주소', FROM.addr]];
const basic = [['받는분성명', 'name'], ['받는분전화번호', 'phone'], ['받는분기타연락처', 'phone2'], ['받는분우편번호', 'zip'], ['받는분주소', 'address'], ['품목명', 'items'], ['박스수량', 'fixed', '1'], ['배송메세지', 'note'], ['고객주문번호', 'id']];
// 양식이 없을 때 쓰는 기본 칸. from 이면 보내는 분의 칸도 둔다
export function basicForm({ from = false } = {}) {
  const more = from ? sender : [];
  return {
    file: '',
    type: 'xlsx',
    sheet: '택배',
    above: [[...basic, ...more].map(([name]) => name)],
    columns: [...basic.map(([name, source, value = '']) => ({ name, title: name, source, value, number: source === 'fixed' })), ...more.map(([name, title]) => ({ name, title, source: 'fixed', value: '' }))],
    together: true,
    basic: true,
  };
}

// 늘 같은 칸이라도, 주문에 보내는 분이 따로 적혀 있으면 그분을 적는다
function fixed({ from }, { title, value }) {
  const own = title === FROM.name ? from?.name : title === FROM.phone ? from?.phone : '';
  return !own ? value : title === FROM.phone && /^\d+$/.test(value) ? digits(own) : own;
}
const list = (box, one) => box.items.map(one).filter(Boolean);
function text(box, { title, source, value, bare, shape }, { shorts, today }) {
  const many = box.items.length > 1;
  const counted = one => x => one(x) && (many ? `${one(x)} - ${x.qty}개` : one(x));
  const phone = some => bare ? digits(some) : some;
  switch (source) {
    case 'fixed': return fixed(box, { title, value });
    case 'name': return unpicture(box.name);
    case 'phone': return phone(box.phone);
    case 'phone2': return phone(box.phone2);
    case 'phones': return phone(box.phone2 || box.phone);
    case 'zip': return box.zip;
    case 'address': return unpicture(box.address);
    case 'base': return unpicture(box.base || splitAddress(box.address)[0]);
    case 'detail': return unpicture(box.base ? box.detail : splitAddress(box.address)[1]);
    case 'note': return box.note;
    case 'items': return unpicture(list(box, x => goods(x, shorts) && `${goods(x, shorts)} - ${x.qty}개`).join(', '));
    case 'goods': return unpicture(list(box, counted(x => goods(x, shorts))).join(', '));
    case 'item': return unpicture(list(box, counted(x => shorts[`${x.item}`] || x.item)).join(', '));
    case 'option': return unpicture(list(box, x => x.option).join(', '));
    case 'qty': return box.qty;
    case 'id': return box.lines.length > 1 ? box.order || box.no : box.no || box.order;
    case 'no': return box.no;
    case 'code': return box.code;
    case 'buyer': return box.buyer;
    case 'today': return shape === undefined ? today : today.replaceAll('-', shape);
    default: return '';
  }
}

// 양식의 제목 줄까지는 그대로 두고 그 아래에 한 상자씩 적는다
export function fill({ above, columns }, boxes, { shorts = {}, today } = {}) {
  return [...above, ...boxes.map(box => columns.map((column) => {
    const value = text(box, column, { shorts, today });
    return column.number && /^\d{1,15}$/.test(value) ? Number(value) : value;
  }))];
}

// 칸 이름이 똑같으면 같은 양식이다
export const formKey = form => form.columns.map(x => x.name).join('|');

// 아직 비어 있는 늘 같은 칸. 보내는 분의 이름과 전화처럼 한 번만 적으면 된다
export const missing = form => form.columns.filter(x => x.source === 'fixed' && !x.value);
