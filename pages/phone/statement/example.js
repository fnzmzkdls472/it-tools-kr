// 처음 온 사람에게 보여 주는 예시. 숫자는 엑셀 예시에서 꺼낸 demo.json 그대로이고, 이름과 번호는 모두 지어낸 것이다.
import demo from '../../demo.json';
import { empty, newCustomer } from './model.js';

const month = demo.from.slice(0, 7);
const more = [
  { owner: '이가나', number: '000-00-00001', address: '예시시 견본구 가나로 1, 1층', trade: '음식점업', goods: '커피', phone: '010-0000-0001' },
  { owner: '박다라', number: '000-00-00002', address: '예시시 견본구 다라로 2', trade: '제조업', goods: '빵', phone: '010-0000-0002' },
  { owner: '최마바', number: '000-00-00003', address: '예시시 견본구 마바로 3', trade: '음식점업', goods: '한식', phone: '010-0000-0003' },
];

export const example = {
  month,
  me: {
    ...empty().me,
    name: demo.me,
    owner: '김예시',
    number: '000-00-00000',
    address: '예시시 견본구 예시로 1, 1층',
    trade: '도매업',
    goods: '원두와 식자재',
    phone: '010-0000-0000',
    account: `예시은행 000-000-000000 ${demo.me}`,
    seal: 'name',
  },
  customers: demo.customers.map((c, i) => ({ ...newCustomer(c.name), ...more[i], id: `${i}`, first: c.before })),
  rows: demo.customers.flatMap((c, i) => [
    ...c.lines.map((line) => {
      const [, item, spec = ''] = line.i.match(/^(.+?)(?: (\d\S*))?$/); // '블렌드 원두 1kg' 을 품목과 규격으로
      return { who: `${i}`, day: `${month.slice(0, 4)}-${line.d}`, item, spec, qty: line.q, price: line.p, free: line.t === 0, memo: '' };
    }),
    ...(c.paid ? [{ who: `${i}`, day: `${month}-10`, got: c.paid, memo: '' }] : []),
  ]),
};
