// 송장번호를 쇼핑몰에 한꺼번에 올리는 양식. 주문 한 줄이 한 줄이다
import { tidy } from './people.js';

const WAY = '택배,등기,소포'; // 스마트스토어 주문 파일의 배송방법 칸에 적혀 있는 말

// 스마트스토어의 일괄발송 양식: 상품주문번호, 배송방법, 택배사, 송장번호
const SMART = [['상품주문번호', 'line'], ['배송방법', 'way'], ['택배사', 'courier'], ['송장번호', 'track']];
export function smartForm() {
  return {
    type: 'xls',
    sheet: '발송처리',
    above: [SMART.map(([name]) => name)],
    columns: SMART.map(([name, source]) => ({ name, source, value: source === 'way' ? WAY : '' })),
  };
}

const KNOWN = ['line', 'order', 'way', 'courier', 'track', 'item', 'option', 'qty', 'code'];
// 쇼핑몰에서 받은 빈 양식. 본보기 줄이 적혀 있으면 배송방법처럼 늘 같은 말을 배운다
export function uploadOf({ name, above, columns, rows }, { type = 'xlsx', csv } = {}) {
  return {
    type,
    csv,
    sheet: name || 'Sheet1',
    above,
    columns: columns.map(({ i, name, what, who }) => {
      const source = KNOWN.includes(what) ? what : what === 'name' && who !== 'from' ? 'name' : '';
      const first = tidy(rows[0]?.cells[i]);
      return { name, source, value: source === 'way' ? first || WAY : source || !rows.length || rows.some(x => tidy(x.cells[i]) !== first) ? '' : first };
    }),
  };
}

// list: [{ line: 주문 줄, track: 송장번호 }]
export function fillUpload({ above, columns }, list, { courier = '' } = {}) {
  return [...above, ...list.map(({ line, track }) => columns.map(({ source, value }) => ({
    line: () => line.no,
    order: () => line.order,
    way: () => line.way || value,
    courier: () => courier || line.courier,
    track: () => track,
    item: () => line.item,
    option: () => line.option,
    qty: () => line.qty,
    code: () => line.code,
    name: () => line.name,
  }[source]?.() ?? value)))];
}
