// 저절로 알아본 칸이 틀렸을 때 사람이 다시 고르는 것
const to = (what, part = '', rank = 100) => ({ what, who: 'to', part, rank });
const plain = what => ({ what, who: '', part: '', rank: 100 });

// [고른 것, 화면의 말, 칸의 뜻]
export const PICKS = [
  ['', '그 밖의 칸', { what: '', who: '', part: '', rank: 0 }],
  ['name', '받는 분 이름', to('name')],
  ['phone', '받는 분 전화', to('phone')],
  ['phone2', '받는 분 둘째 전화', to('phone', 'other', 10)],
  ['zip', '우편번호', to('zip')],
  ['address', '주소', to('addr')],
  ['detail', '상세주소', to('addr', 'detail')],
  ['note', '배송 메시지', to('note')],
  ['item', '상품 이름', plain('item')],
  ['option', '옵션', plain('option')],
  ['extra', '추가 상품', plain('extra')],
  ['qty', '개수', plain('qty')],
  ['order', '주문번호', plain('order')],
  ['line', '상품주문번호', plain('line')],
  ['code', '상품 코드', plain('code')],
  ['status', '주문 상태', plain('status')],
  ['buyer', '주문한 분 이름', { ...plain('name'), who: 'buyer' }],
  ['courier', '택배사', plain('courier')],
  ['track', '송장번호', plain('track')],
];
const MEANS = Object.fromEntries(PICKS.map(([key, , means]) => [key, means]));

export function pickOf({ what, who, part }) {
  if (who === 'from') {
    return '';
  }
  return {
    name: who === 'buyer' ? 'buyer' : 'name',
    phone: who === 'buyer' ? '' : part === 'other' ? 'phone2' : 'phone',
    addr: part === 'detail' ? 'detail' : 'address',
  }[what] ?? (what in MEANS ? what : '');
}

// picks: { 몇 번째 칸: 고른 것 }. 사람이 고른 뜻을 저절로 알아본 다른 칸은 그 뜻을 잃는다
export function chosen(table, picks = {}) {
  const taken = new Set(Object.values(picks).filter(Boolean));
  return taken.size || Object.keys(picks).length
    ? { ...table, columns: table.columns.map(x => ({ ...x, ...x.i in picks ? MEANS[picks[x.i]] : taken.has(pickOf(x)) ? MEANS[''] : {} })) }
    : table;
}
