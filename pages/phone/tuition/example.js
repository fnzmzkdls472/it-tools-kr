// 처음 온 사람에게 보일 예시. 이름과 번호는 지어낸 것이다
import { oneOf } from './draw.js';
import { empty, newKid } from './model.js';

const months = (from, to, won) => Array.from({ length: 12 }, (_, i) => (i + 1 >= from && i + 1 <= to ? won : 0));
const shop = (name, owner) => ({ name, number: '000-00-00000', owner, phone: '02-123-4567', address: '서울시 보기구 보기로 12, 2층' });
function one(kind, place, kid, won, extra = []) {
  const y = 2026;
  return { ...oneOf({ ...empty(), kind, shop: place }, newKid({ ...kid, years: { [y]: { won, extra } } }), y, '2027-01-05'), example: true };
}

export const examples = {
  dojang: ['태권도장', one('sport', shop('하늘태권도장', '김대표'), { name: '김보기', parent: '김어른' }, months(1, 12, 150000))],
  art: ['미술학원', one('art', shop('보기미술학원', '이대표'), { name: '이하늘' }, months(3, 12, 180000))],
  kinder: ['유치부 영어', one('study', shop('나무영어학원', '박대표'), { name: '박구름', parent: '박어른' }, months(1, 12, 220000), [{ what: '급식비', won: 480000 }])],
};
