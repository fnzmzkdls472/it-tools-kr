// 숫자로 적은 시각을 읽는다: 905, 9.5, 0.378, 그리고 엑셀이 시각으로 담은 것
import { numberOf } from './date.js';

const DAY = 1440;
// 네 자리나 세 자리로 적은 시각: 905, '0905', 2510
export function packed(text) {
  const [h, m] = [Number(text.slice(0, -2)), Number(text.slice(-2))];
  return /^\d{3,4}$/.test(text) && m < 60 && h < 48 ? h * 60 + m : Number.NaN;
}
// 시로 적은 수: 9, 9.5, 25.25. clock 이면 9.35 를 9시 35분으로 본다
export function decimal(n, clock) {
  if (!(n >= 0 && n <= 48)) {
    return Number.NaN;
  }
  const left = Math.round((n % 1) * 100);
  return clock ? left < 60 ? Math.floor(n) * 60 + left : Number.NaN : Math.round(n * 60);
}
// 엑셀이 시각이나 길이로 담은 것: '1899-12-30 09:05' 은 545, '1899-12-31 02:10' 은 1570
export function excelTime(text) {
  if (text.length === 16 && text.startsWith('1899-12-30 ')) {
    return Number(text.slice(11, 13)) * 60 + Number(text.slice(14));
  }
  if (!text.startsWith('1')) {
    return Number.NaN;
  }
  const x = text.match(/^(1899|190\d)-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d)(?::\d\d)?)?$/);
  return x ? (numberOf(Number(x[1]), Number(x[2]), Number(x[3])) - numberOf(1899, 12, 30)) * DAY + Number(x[4] ?? 0) * 60 + Number(x[5] ?? 0) : Number.NaN;
}
// 가장 흔한 꼴 '09:05', '9:05:12' 만 빠르게. 아니면 NaN
export function plain(text) {
  const colon = text.charCodeAt(2) === 58 ? 2 : text.charCodeAt(1) === 58 ? 1 : 0;
  const long = text.length - colon;
  if (!colon || (long !== 3 && long !== 6) || (long === 6 && text.charCodeAt(colon + 3) !== 58)) {
    return Number.NaN;
  }
  const [h, m] = [Number(text.slice(0, colon)), Number(text.slice(colon + 1, colon + 3))];
  return m < 60 && h < 48 ? h * 60 + m : Number.NaN;
}

// 숫자로 적은 시각. 무엇으로 볼지(scale)는 scale.js 가 정한다
export function numberTime(n, { packs = false, mils = false, fracs = false, dots = false, isRough = false } = {}) {
  if (packs && Number.isInteger(n)) {
    return n < 240000 && n % 100 < 60 && Math.floor(n / 100) % 100 < 60 ? Math.floor(n / 10000) * 60 + Math.floor(n / 100) % 100 : Number.NaN;
  }
  if (n >= 0 && n < 3 && (fracs || (!Number.isInteger(n) && n < 1))) {
    return Math.round(n * DAY);
  }
  return n >= 100 ? Number.isInteger(n) ? packed(String(n)) : Number.NaN : mils && isRough && Number.isInteger(n) ? n < 60 ? n : Number.NaN : decimal(n, dots);
}

// 오전과 오후를 붙여 0시부터 센 분으로
export function minutes(h, m, half) {
  const x = half.toLowerCase().replace(/\./g, '');
  const at = h * 60 + m;
  if (!x || h > 12) {
    return at;
  }
  if (/^(?:오전|새벽|아침|am?)$/.test(x)) {
    return h === 12 ? m : at;
  }
  if (x === '밤' || x === '심야') { // 밤 10시는 22시, 밤 1시는 1시, 밤 12시는 24시
    return h === 12 ? DAY + m : h < 6 ? at : at + 720;
  }
  return h === 12 || (/^(?:낮|점심|정오)$/.test(x) && h > 9) ? at : at + 720;
}
