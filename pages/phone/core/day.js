// 날짜는 '2026-12-01', 달은 '2026-12' 처럼 글자로 다룬다. 글자 순서가 곧 날짜 순서다.
const pad = n => String(n).padStart(2, '0');

// 연, 월, 일로 날짜를 만든다. 넘치면 다음 달로 넘어간다(12월 32일은 1월 1일)
export function date(y, m, d) {
  const x = new Date(Date.UTC(y, m - 1, d));
  return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())}`;
}

export const parts = text => text.split('-').map(Number);

export function today(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// '10시 05분'
export const clock = (now = new Date()) => `${now.getHours()}시 ${pad(now.getMinutes())}분`;

export function isDay(text) {
  return /^2\d{3}-\d\d-\d\d$/.test(text) && date(...parts(text)) === text;
}

export function moveDay(day, n) {
  const [y, m, d] = parts(day);
  return date(y, m, d + n);
}

export function moveMonth(month, n) {
  const [y, m] = parts(month);
  return date(y, m + n, 1).slice(0, 7);
}

export const weekday = day => '일월화수목금토'[new Date(`${day}T00:00:00Z`).getUTCDay()];

// '12월 22일'
export function korean(day) {
  const [, m, d] = parts(day);
  return `${m}월 ${d}일`;
}

// 달력의 칸에 적을 날. 달의 첫날만 '1/1' 처럼 달까지 적는다
export function dateText(day) {
  const [, m, d] = parts(day);
  return d === 1 ? `${m}/${d}` : `${d}`;
}

// '2026년 12월 22일'
export const full = day => `${parts(day)[0]}년 ${korean(day)}`;

// '오늘', '내일', '3일 뒤', '2일 전'
export function dayWord(day, today) {
  const n = Math.round((Date.parse(day) - Date.parse(today)) / 864e5);
  return { '-1': '어제', '0': '오늘', '1': '내일', '2': '모레' }[n] ?? (n > 0 ? `${n}일 뒤` : `${-n}일 전`);
}
