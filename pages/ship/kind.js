// 넣은 파일이 주문 파일인지, 택배 양식인지, 송장번호가 든 파일인지 가린다
import { tidy } from './people.js';

// → 'orders' 주문 | 'form' 택배 양식 | 'tracks' 송장번호가 든 것 | 'upload' 송장번호를 올리는 양식. 틀리면 사람이 바꾼다
export function roleOf({ columns, rows }) {
  const has = (what, test = () => true) => columns.some(x => x.what === what && test(x));
  const courier = has('name', x => x.who === 'from') || has('phone', x => x.who === 'from') || has('addr', x => x.who === 'from') || has('boxes') || columns.some(x => /운임|집하|집화|배달여부|배달일/.test(x.name));
  const market = has('line') || has('status') || has('money') || has('name', x => x.who === 'buyer') || has('claim');
  const tracks = columns.filter(x => x.what === 'track');
  const filled = rows.length ? rows.filter(({ cells }) => tracks.some(x => /\d{6}/.test(tidy(cells[x.i]).replace(/\D/g, '')))).length / rows.length : 0;
  const goods = has('item') || has('qty') || has('option');
  const people = has('addr') || has('phone') || has('name');
  if (tracks.length && !filled && !people && (has('line') || has('order'))) {
    return 'upload';
  }
  if (filled > 0.5 && (courier || !market)) {
    return 'tracks';
  }
  if (!rows.length || (courier && !has('line') && !has('status'))) {
    return 'form';
  }
  return goods || market || has('order') ? 'orders' : filled ? 'tracks' : 'orders';
}
