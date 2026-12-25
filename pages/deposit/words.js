// 화면과 파일에 적을 말. 통장에서 찾지 못한 것을 '안 냈다' 고 하지 않는다
import { comma, short, closed as shut } from '../ship/words.js';
import { isFirm, isPerson, keysOf, tidy } from './names.js';

export { comma, short };

export const ROLES = [['bank', '통장 입금내역'], ['list', '명단'], ['none', '쓰지 않기']];
export const STATES = { ok: '맞음', in: '들어옴', over: '더 들어옴', short: '덜 들어옴', none: '찾지 못함', free: '받을 돈 없음', told: '통장에 없음' };
export const HOWS = { 'answer': '직접 고름', 'name': '이름', 'won': '이름이 겹쳐 금액으로 고름', 'level': '이름이 같은 분들에게 하나씩 나눔', 'cut': '뒤가 잘린 이름', 'phone': '전화번호 끝자리', 'month': '다른 달이라고 적힌 돈', 'purpose': '다른 돈이라고 적힌 것', 'early': '주문한 날보다 먼저 들어온 돈', 'none': '이 명단의 돈이 아닌 것으로 정함', 'machine': '이자나 카드 대금 같은 것', '': '모름' };
export const WHYS = {
  'same': '명단에 이 이름이 여러 분 있습니다',
  'both': '여러 분의 이름이 함께 있습니다',
  'part': '이름이 들어 있지만 다른 말도 있거나 금액이 다릅니다',
  'cut': '이름의 뒤가 잘린 것 같습니다',
  'phone': '전화번호 끝자리가 같습니다',
  'slip': '이름이 한 글자만 다릅니다',
  'like': '입금자 이름 칸에 적힌 이름과 비슷합니다',
  'door': '적힌 숫자가 이분의 호수와 같습니다',
  'away': '명단에 쉬거나 그만둔 것으로 적힌 분입니다',
  'won': '명단에 없는 이름입니다. 금액이 맞는 분을 보여 드립니다',
  'calls': '성을 빼고 적은 이름 같습니다',
  'month': '다른 달의 돈이라고 적혀 있습니다',
  'purpose': '찬조금이나 도복비처럼 다른 돈이라고 적혀 있습니다',
  'early': '주문한 날보다 여러 날 먼저 들어왔습니다',
  'refund': '환불이나 취소라고 적혀 있거나, 같은 금액을 돌려준 적이 있는 돈입니다',
  'left': '받을 돈보다 많이 들어왔습니다',
  'again': '누구의 것인지 다시 골라 주세요',
  '': '명단에 없는 이름이고, 금액이 맞는 분도 없습니다',
  'sets': '명단에 없는 이름입니다. 더하면 이 금액이 되는 분들을 보여 드립니다',
};
// 받는 파일에 적을 까닭. 화면에서만 맞는 말('보여 드립니다', '골라 주세요')은 바꾼다
export const REASONS = {
  ...WHYS,
  'won': '명단에 없는 이름입니다. 금액이 맞는 분은 있습니다',
  'sets': '명단에 없는 이름입니다. 더하면 이 금액이 되는 분들은 있습니다',
  'again': '누구의 것인지 다시 보려던 돈입니다',
  '': '명단에서 이름도 금액도 맞는 분을 찾지 못했습니다',
};

export function closed(why) {
  return {
    password: '비밀번호가 걸린 파일입니다.',
    long: '글이 든 줄이 6만 줄을 넘는 파일입니다. 기간을 나누어 받은 다음 넣어 주세요.',
    pdf: 'PDF 파일은 읽지 못합니다. 은행에서 엑셀 파일로 받아 주세요.',
    blank: '적힌 것이 없는 파일입니다. 기간이나 계좌를 다시 보고 받아 주세요.',
  }[why] ?? shut(why);
}

// other: 함께 적는 날. 해가 다르면 해까지 적는다
export const dayWord = (day, other = day) => `${day.slice(0, 4) === other.slice(0, 4) ? '' : `${Number(day.slice(0, 4))}년 `}${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일`;
export const monthWord = (key, now = '') => `${key.slice(0, 4) === now.slice(0, 4) ? '' : `${key.slice(0, 4)}년 `}${Number(key.slice(5))}월`;

// 이름을 세는 말. 회사가 많은 명단이면 '곳' 이라고 한다
export const counting = firms => (firms ? { one: '곳', many: n => `${comma(n)}곳` } : { one: '분', many: n => `${comma(n)}명` });

export function title({ people, sums, deposits, banks, firms, waiting }) {
  if (waiting) {
    return '비밀번호를 적어 주세요';
  }
  if (!banks.length || !people.length) {
    return !banks.length && !people.length ? '통장도 명단도 찾지 못했습니다' : people.length ? '이제 통장 입금내역을 넣어 주세요' : '이제 명단을 넣어 주세요';
  }
  const { one, many } = counting(firms);
  const all = sums.filter(x => !['free', 'told'].includes(x.state)).length; // 카드로 내시는 분은 통장에 없는 것이 맞다
  const found = sums.filter(x => x.got > 0).length;
  const less = sums.filter(x => x.state === 'short').length;
  if (!deposits.length) {
    const read = banks.flatMap(x => x.tables);
    return !read.length ? '통장을 읽지 못했습니다' : read.some(x => x.table.lines.length) ? '고르신 기간에 들어온 돈이 없습니다' : '이 통장에는 들어온 돈이 없습니다';
  }
  return !all ? `통장에서 찾을 ${one}이 없습니다` : !found ? `${many(all)} 가운데 입금을 찾은 ${one}이 없습니다` : found === all && less ? (less === all ? `${many(all)} 모두 덜 들어왔습니다` : `${many(all)} 모두 들어온 돈이 있고, 그 가운데 ${many(less)}은 덜 들어왔습니다`) : found === all ? `${many(all)} 모두의 입금을 찾았습니다` : `${many(all)} 가운데 ${many(found)}의 입금을 찾았습니다`;
}

// 이름을 부르는 말. 명단에 '김보기님' 이나 '김보기 초3' 이라고 적었어도 '김보기 님' 이고, 회사는 이름만 적는다
export function calling(name) {
  const { main } = keysOf(name);
  return isFirm(name) ? tidy(name) : `${isPerson(main) ? main : tidy(name).replace(/\s*님$/, '')} 님`;
}
// 아직 찾지 못한 분에게 보낼 글. 안 냈다고 하지 않고, 다른 이름으로 보냈는지 먼저 묻는다
export const asking = (until, name = '', won = 0) => `${name ? `${calling(name)}${isFirm(name) ? ' 담당자님' : ''}, ` : ''}안녕하세요. ${dayWord(until)}까지 들어온 돈을 확인했는데 ${won ? `${comma(won)}원 ` : ''}입금이 아직 보이지 않아 여쭙니다. 다른 이름으로 보내셨으면 보내신 날짜와 입금자 이름을 알려 주세요. 아직 안 보내셨으면 편하실 때 부탁드립니다.`;

// 유료 쪽으로 넘길 글. 이름과 금액은 넣지 않고 개수만 적는다
export function monthly({ people, deposits, banks }) {
  return [
    '다달이 이런 일을 합니다.',
  `- 통장 파일 ${banks.length}개, 들어온 돈 ${comma(deposits.length)}건을 명단 ${comma(people.length)}줄과 맞춰 봅니다.`,
  '',
  '통장 파일을 붙여 넣으면 이렇게 나오는 엑셀을 만들고 싶습니다. (예: 달마다 누가 냈는지 한 해 표, 미납 금액, 반별 합계)',
  '',
  ].join('\n');
}
