// 회원권과 학원비를 중간에 그만둘 때 돌려줄 돈. 화면은 모르고, 원 단위 정수로만 계산한다
// 회원권: 방문판매 등에 관한 법률 제31·32조, 계속거래 등의 해지·해제에 따른 위약금 및 대금의 환급에 관한 산정기준(공정거래위원회 고시 제2019-9호) 제2·4·5조,
//   체육시설의 설치·이용에 관한 법률 시행령 제21조의3과 별표 3의2(이용료 − 이용료 × 지난 날 ÷ 계약한 날 ∓ 위약금 10%)
// 학원비: 학원의 설립·운영 및 과외교습에 관한 법률 시행령 제18조 ③과 별표 4
import { date, moveDay, parts, weekday } from '../phone/core/day.js';
import { HOLIDAYS } from '../phone/core/holidays.js';

export const LIMIT = 1e9; // 10억 원부터는 계산하지 않는다
export const MOST = 1e4; // 횟수와 날수도 이보다 크면 잘못 적은 것이다

// 첫날과 마지막 날을 모두 센 날 수
export const span = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;

// 그날 시작한 n개월짜리의 끝나는 날. 10월 1일에 시작한 6개월은 3월 31일까지다
// 끝나는 달에 그 날짜가 없으면 그달의 말일이다(민법 제160조 ②③). 8월 31일에 시작한 6개월은 2월 28일까지다
export function lastDay(start, months) {
  const [y, m, d] = parts(start);
  const month = date(y, m + months, 1).slice(0, 7);
  const same = date(y, m + months, d);
  return same.startsWith(month) ? moveDay(same, -1) : date(y, m + months + 1, 0);
}

// 회원권. paid 는 가입비까지 더한 낸 돈(보증금은 뺀다), all 은 모두 며칠이나 몇 번, used 는 그 가운데 이용한 것
// ours 는 가게가 쉬거나 문을 닫아서 그만두는지다. 그때는 위약금을 빼지 않고 더하고, 사은품 값도 빼지 않는다
// 모두 쓴 뒤에는 그만둘 것이 없으니 위약금도 없다. 돌려줄 돈이 0보다 작아지면 0이다. 보증금은 그와 따로 모두 돌려준다
export function membership({ paid, all, used, ours = false, gift = 0, deposit = 0 }) {
  const over = used >= all;
  const spent = Math.floor(paid * Math.min(used, all) / all);
  const fee = over ? 0 : Math.floor(paid / 10);
  const cut = ours || over ? 0 : gift;
  const left = paid - spent + (ours ? fee : -fee) - cut;
  return { over, spent, fee, gift: cut, left: Math.max(0, left), short: left < 0, refund: Math.max(0, left) + deposit };
}

// 학원비. fee 는 한 달 교습비, all 은 그만두는 달의 수업 횟수, passed 는 그 가운데 지나간 것, ahead 는 미리 냈지만 시작하지 않은 달
// 딱 3분의 1, 딱 2분의 1이 지난 때는 '지나기 전'에 든다(한국소비자원 질의회신 2009-10-15, 강남서초교육지원청 답변)
export function academy({ fee, all, passed, ahead = 0 }) {
  const [top, bottom] = !passed ? [1, 1] : passed * 3 <= all ? [2, 3] : passed * 2 <= all ? [1, 2] : [0, 1];
  const now = Math.floor(fee * top / bottom);
  return { top, bottom, now, rest: fee * ahead, refund: now + fee * ahead };
}

// 돈을 돌려줄 날. 쉬는 날을 아는 동안에만 적는다. 모르면 '' 이고, 화면은 '3영업일 안'처럼 말로만 적는다
const known = (from, to) => from >= '2026-12-01' && to <= '2027-12-31';
const shut = day => day in HOLIDAYS || '토일'.includes(weekday(day));

// 그만둔 다음 날부터 토요일, 일요일, 공휴일을 빼고 n일째
export function business(day, n) {
  let last = day;
  for (let left = n; left; left -= shut(last) ? 0 : 1) {
    last = moveDay(last, 1);
  }
  return known(day, last) ? last : '';
}

// 그만둔 다음 날부터 n일째. 그날이 토요일이나 공휴일이면 그다음 날까지다(민법 제157조, 제161조)
export function within(day, n) {
  let last = moveDay(day, n);
  while (shut(last)) {
    last = moveDay(last, 1);
  }
  return known(day, last) ? last : '';
}
