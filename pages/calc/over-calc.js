// 하루의 연장, 야간, 휴일수당. 화면은 모르고, 시간은 분, 돈은 원 단위 정수로 센다
// 근로기준법 제50조(하루 8시간, 한 주 40시간), 제54조(쉬는 시간), 제56조(연장 50%, 휴일 8시간까지 50%와 그 뒤 100%, 밤 10시부터 아침 6시까지 50%), 제11조와 시행령 별표 1(4명까지는 더 얹지 않는다)
// 월급인 분의 시급은 월급을 209시간으로 나눈 것이다(시행령 제6조 제2항 제4호. 한 주 40시간). 1원 아래는 올린다
export const LIMIT = 1e8;
export const MONTH = 209;
const DAY = 24 * 60;
const FULL = 8 * 60;

export const minutes = text => (/^\d\d:\d\d$/.test(text) ? Number(text.slice(0, 2)) * 60 + Number(text.slice(3)) : Number.NaN);
const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));
// 이만큼 일하면 쉬는 시간이 적어도 얼마인지. 4시간에 30분, 8시간에 1시간
export const restFor = work => (work >= FULL ? 60 : work >= FULL / 2 ? 30 : 0);

// from, to: 분(끝이 처음보다 이르면 다음 날), rest: 쉰 분, red: 쉬는 날인지, more: 이 주에 벌써 40시간을 채웠는지
export function split({ from, to, rest, red = false, more = false }) {
  const end = to > from ? to : to + DAY;
  const stay = end - from;
  const dark = overlap(from, end, 0, 360) + overlap(from, end, 1320, DAY + 360) + overlap(from, end, DAY + 1320, 2 * DAY);
  const work = Math.max(0, stay - rest);
  const night = Math.min(dark, work); // 쉰 시간은 밤이 아닌 때에 쉰 것으로 본다. 밤에 일한 시간이 일한 시간보다 많아지지만 않게 한다
  const long = Math.max(0, work - FULL);
  return red
    ? { stay, work, plain: 0, over: 0, red1: work - long, red2: long, night }
    : { stay, work, plain: more ? 0 : work - long, over: more ? work : long, red1: 0, red2: 0, night };
}

// pay: 시급이나 월급, salary: 월급인지, five: 5명 이상인지, days: 이런 날이 며칠인지
// base 는 시급대로의 돈, extra 는 더 얹는 돈. 월급인 분의 평일 여덟 시간은 월급에 이미 들어 있어서 give 에서 뺀다
export function dayPay({ pay, salary = false, five = true, days = 1, ...rest }) {
  const time = split(rest);
  const won = weight => Math.ceil(Math.round(pay * weight * days / (60 * (salary ? MONTH : 1)) * 1e6) / 1e6); // weight 는 분에 배수를 곱한 것
  const [half, full] = five ? [0.5, 1] : [0, 0];
  const lines = {
    plain: salary ? 0 : won(time.plain),
    over: won(time.over * (1 + half)),
    red1: won(time.red1 * (1 + half)),
    red2: won(time.red2 * (1 + full)),
    night: won(time.night * half),
  };
  return { ...time, lines, give: Object.values(lines).reduce((a, b) => a + b, 0), hour: salary ? Math.ceil(pay / MONTH) : pay };
}
