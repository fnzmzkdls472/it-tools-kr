// 칸에 든 것을 화면에 보일 글로. 엑셀에서 그냥 열면 어떻게 바뀌는지도 안다
import { valueOf } from './columns.js';

const two = n => String(n).padStart(2, '0');
export function dayText(serial, time) {
  const all = Math.round(serial * 86400);
  const day = new Date(Date.UTC(1899, 11, 30) + all * 1000);
  const date = `${day.getUTCFullYear()}-${two(day.getUTCMonth() + 1)}-${two(day.getUTCDate())}`;
  return time ? `${date} ${two(day.getUTCHours())}:${two(day.getUTCMinutes())}${time > 1 ? `:${two(day.getUTCSeconds())}` : ''}` : date;
}
export const plainNumber = n => Number.isInteger(n) && Math.abs(n) < 1e15 ? String(n) : String(Number(n.toPrecision(12)));

// 열의 종류대로 넣으면 엑셀에서 이렇게 보인다
export function shownAs(text, { type, form = '' }) {
  if (text === '' || text === undefined) {
    return '';
  }
  const value = valueOf(typeof text === 'string' ? text.trim() || text : text, type);
  if (typeof value !== 'number') {
    return value;
  }
  if (/y/.test(form)) {
    return typeof text === 'string' ? dayText(value, form.length > 16 ? 2 : form.length > 10 ? 1 : 0) : plainNumber(value);
  }
  const places = /\.(0+)/.exec(form)?.[1].length ?? 0;
  if (form.endsWith('%')) {
    return `${(value * 100).toFixed(places)}%`;
  }
  return form.startsWith('#,') ? value.toLocaleString('en-US', { minimumFractionDigits: places, maximumFractionDigits: places }) : plainNumber(value);
}

// 엑셀에서 CSV를 두 번 눌러 열면 보이는 것. 바뀌지 않으면 undefined
export function spoiled(text) {
  const now = text.trim();
  if (/^0\d+$/.test(now) || /^\d{12,}$/.test(now)) {
    const n = Number(now);
    if (n < 1e11) {
      return String(n);
    }
    const [a, b] = n.toExponential(5).split('e+');
    return `${Number(a)}E+${b.padStart(2, '0')}`;
  }
  const [, m, d] = /^(\d{1,2})[-/](\d{1,2})$/.exec(now) ?? [];
  if (m && Number(m) > 0 && Number(m) < 13 && Number(d) > 0 && Number(d) <= new Date(2028, Number(m), 0).getDate()) {
    return `${two(Number(m))}월 ${two(Number(d))}일`;
  }
  const [, k, e] = /^(\d+)E(\d+)$/i.exec(now) ?? [];
  if (k && Number(e) < 300) {
    const [a, b] = Number(`${k}e${e}`).toExponential(2).split('e+');
    return `${a}E+${b.padStart(2, '0')}`;
  }
  return undefined;
}

// 다 만든 파일을 다시 읽은 것에서 앞의 몇 줄을 보일 글로
export function peek({ row, col, value, style, last }, styles, { rows = 40, cols = 26 } = {}) {
  const lines = new Map();
  let wide = 0;
  for (let i = 0; i < value.length; i++) {
    if (col[i] > cols) {
      continue;
    }
    if (!lines.has(row[i])) {
      if (lines.size >= rows) {
        break;
      }
      lines.set(row[i], []);
    }
    const [one, look] = [value[i], styles[style[i]]];
    const text = typeof one !== 'number' ? typeof one === 'boolean' ? String(one).toUpperCase() : String(one ?? '') : look?.date ? dayText(one, one % 1 ? 1 : 0) : look?.places !== undefined ? one.toLocaleString('ko-KR', { minimumFractionDigits: Math.max(0, Math.min(look.places, 6)), maximumFractionDigits: Math.max(0, Math.min(look.places, 6)) }) : plainNumber(one);
    lines.get(row[i])[col[i] - 1] = text.length > 200 ? `${text.slice(0, 200)}…` : text;
    wide = Math.max(wide, col[i]);
  }
  return { lines: Array.from(lines, ([n, cells]) => [n, Array.from({ length: wide }, (_, i) => cells[i] ?? '')]), wide, more: value.length > 0 && lines.size >= rows && row[value.length - 1] > Math.max(...lines.keys()), last };
}
