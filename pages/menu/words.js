// 메뉴 원가 계산 쪽에 나오는 말
import { won } from '../calc/shared.js';
import { comma } from '../phone/core/money.js';
import { VAT } from './cost.js';

export const WAY = { hall: '매장', take: '포장', ride: '배달' };
export const PLACE = { hall: '매장에서', take: '포장으로', ride: '배달로' };
export const rateOf = share => `${comma(Math.round(share * 1000) / 10)}%`;

// 1g 값처럼 작은 돈. 0.35원, 9.8원, 260원
export const small = x => `${comma(x >= 100 ? Math.round(x) : x >= 10 ? Math.round(x * 10) / 10 : Math.round(x * 100) / 100)}원`;

// 재료 줄에 작은 글씨로 나오는 말
export function howOf(x, { lack, paid, amount, bought, use, unit, waste }) {
  const how = lack ?? (x.known ? '드는 돈을 바로 적음' : `${comma(amount)}${bought}에 ${won(paid)}, ${comma(use)}${unit} 씀${waste ? `, ${comma(waste)}% 버림` : ''}`);
  return x.out ? `포장·배달만, ${how}` : how;
}

// 표의 줄: [이름, 방법마다의 금액, 모양]. unknown 은 배달에 드는 돈을 아직 하나도 적지 않은 것이다. 0 으로 세지 않고 비워 둔다
export function tableOf({ ways, unknown }) {
  const row = (name, key, sign = '') => [name, ways.map(({ way, sold }) => {
    const n = way === 'ride' && unknown && ['fee', 'ride', 'left'].includes(key) ? undefined : sold?.[key];
    return n === undefined ? '–' : `${n ? sign : ''}${comma(n)}`;
  })];
  return [
    row('판매가', 'price'),
    row('부가세', 'vat', '-'),
    ['원가', ways.map(({ cost }) => `${cost ? '-' : ''}${comma(cost)}`)],
    row('수수료', 'fee', '-'),
    ways.some(x => x.way === 'ride') && ['배달비', row('', 'ride', '-')[1].map((text, i) => (ways[i].way === 'ride' ? text : ''))],
    [...row('남는 돈', 'left'), 'all'],
    ['원가율', ways.map(({ sold }) => (sold ? rateOf(sold.share) : '–'))],
  ].filter(Boolean);
}

const NAMES = { card: '카드 수수료', cut: '중개 이용료', pay: '결제 수수료', fee: '배달비' };
const last = word => (word.charCodeAt(word.length - 1) - 0xAC00) % 28 > 0; // 받침이 있는지
const and = list => list.map((x, i) => (i === list.length - 1 ? x : i === list.length - 2 ? `${x}${last(x) ? '과' : '와'} ` : `${x}, `)).join('');

// 표 아래에 적을 말: [모양, 글]. empty 는 비워 둔 칸(card, cut, pay, fee)
export function notesOf({ ways, lacks, shop, unknown, empty }) {
  const first = ways.find(x => x.sold)?.sold;
  const ride = ways.some(x => x.way === 'ride');
  const skipped = empty.filter(id => (id === 'card' ? ways.some(x => x.way !== 'ride') : ride && !unknown)).map(id => NAMES[id]);
  return [
    lacks > 0 && ['bad', `다 적지 않은 재료 ${lacks}개는 빼고 계산했습니다.`],
    ride && unknown && ['bad', '중개 이용료와 배달비를 적으면 배달에서 남는 돈이 나옵니다.'],
    first && ['', VAT[shop.tax] ? `원가율은 원가를 부가세 뺀 판매가(${won(first.price - first.vat)})로 나눈 것입니다.` : '원가율은 원가를 판매가로 나눈 것입니다.'],
    skipped.length > 0 && ['', `${and(skipped)}${last(skipped[skipped.length - 1]) ? '을' : '를'} 적지 않아서 빼지 않았습니다.`],
    first && ['', '인건비, 월세, 전기와 가스 요금은 이 남는 돈에서 냅니다.'],
  ].filter(Boolean);
}

// 받아야 할 값 한 줄: [이름, 지금 값과 견준 말, 금액]. price 가 null 이면 정할 수 없고, undefined 면 배달에 드는 돈을 아직 적지 않은 것이다
export function askOf({ way, sold }, price) {
  const gap = sold && price ? price - sold.price : undefined;
  const how = gap === undefined ? '' : gap ? `지금 값보다 ${won(Math.abs(gap))} ${gap > 0 ? '높습니다' : '낮습니다'}` : '지금 값과 같습니다';
  return [WAY[way], how, price === undefined ? '수수료를 적어 주세요' : price === null ? '정할 수 없습니다' : won(price)];
}

// 보낼 글
export function letterOf({ name, lines, now: { ways, seen, unknown }, link }) {
  return [
    `${name || '메뉴'} 원가 계산`,
    '',
    ...ways.map(({ way, cost, sold }) => sold
      ? `${WAY[way]}: 판매가 ${won(sold.price)}, 원가 ${won(cost)} (${rateOf(sold.share)})${unknown && way === 'ride' ? '' : `, 남는 돈 ${won(sold.left)}`}`
      : `${WAY[way]}: 원가 ${won(cost)}`),
    '',
    '재료',
    ...lines.flatMap((x, i) => (seen[i].won === undefined ? [] : [`${x.name.trim() || '이름 없는 재료'}${x.known ? '' : ` ${comma(seen[i].use)}${seen[i].unit}`}: ${small(seen[i].won)}${x.out ? ' (포장·배달만)' : ''}`])),
    '',
    link,
  ].join('\n');
}
