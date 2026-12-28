// 가게를 여닫는 말로 적은 칸 이름: '오픈 | 마감'. 근무조의 이름이기도 해서, 그 칸에 시각이 들었을 때만 출근과 퇴근으로 읽는다
import { flat } from '../../payslip/labels.js';
import { packed } from './digits.js';
import { glance } from './glance.js';
import { wordOf } from './words.js';

const [OPEN, CLOSE] = [/^(?:오픈|오프닝|open|opening)(?:시간|시각|타임|time)?$/i, /^(?:마감|클로즈|클로징|close|closing)(?:시간|시각|타임|time)?$/i];
const FAR = 40; // 이만큼 아래나 옆까지 본다
const isOpen = v => glance(v) === 1 && v.length < 12 && OPEN.test(flat(v));
const isClose = v => glance(v) === 1 && v.length < 12 && CLOSE.test(flat(v));
const isTime = v => glance(v) === 3 || (glance(v) === 2 && !Number.isNaN(packed(String(v).trim())));
// 빈칸과 쉰다는 말을 빼고 거의 모두 시각이면 1, 든 것이 없으면 0, 딴것이 많으면 -1. 소계 줄의 '22일' 같은 것은 섞일 수 있다
function timed(list) {
  const said = list.filter(v => glance(v) && !wordOf(v) && !/^[-xX×·.]+$/.test(String(v).trim()));
  const isRest = v => isTime(v) || (glance(v) === 2 && Number(v) >= 0 && Number(v) < 60); // 숫자로 적은 0시 31분은 31 로 남는다
  return !said.length ? 0 : said.some(isTime) && said.filter(isRest).length >= said.length * 0.7 ? 1 : -1;
}
function under(rows, r, c) {
  const list = [];
  for (let k = r + 1; k < rows.length && k <= r + FAR && rows[k].some(v => glance(v)) && !isOpen(rows[k][c]) && !isClose(rows[k][c]); k += 1) {
    list.push(rows[k][c]);
  }
  return list;
}
// 나란한 짝과 위아래로 놓인 짝을 모은다. at 은 같은 표의 것끼리 묶는 이름이다
function pairsOf(rows) {
  const pairs = [];
  rows.forEach((row, r) => row.some(isOpen) && row.forEach((v, c) => {
    if (!isOpen(v)) {
      return;
    }
    const beside = row.findIndex((x, k) => k > c && glance(x));
    if (beside > c && beside < c + 3 && isClose(row[beside])) {
      pairs.push({ at: `줄 ${row.map(x => (glance(x) === 1 ? x.trim() : '')).join('|')}`, spots: [[r, c], [r, beside]], has: [under(rows, r, c), under(rows, r, beside)].map(timed) });
    }
    else if (isClose(rows[r + 1]?.[c]) && row.slice(0, c).every((x, k) => !glance(rows[r + 1][k]) || rows[r + 1][k] === x)) { // 아랫줄에 다른 사람이 적혔으면 근무조의 이름이다
      pairs.push({ at: `칸 ${c}`, spots: [[r, c], [r + 1, c]], has: [r, r + 1].map(k => timed(rows[k].slice(c + 1, c + FAR))) });
    }
  }));
  return pairs;
}
export function opened(rows) {
  const pairs = pairsOf(rows);
  if (!pairs.length) {
    return rows;
  }
  const sure = new Set(pairs.filter(x => x.has.every(n => n > 0)).map(x => x.at)); // 한 짝이라도 시각이 들었으면 모두 쉰 날의 짝도 같은 뜻이다
  const list = [...rows];
  for (const { at, spots, has } of pairs) {
    sure.has(at) && has.every(n => n >= 0) && spots.forEach(([r, c], i) => {
      list[r] = list[r] === rows[r] ? [...rows[r]] : list[r];
      list[r][c] = `${rows[r][c].trim()}(${i ? '퇴근' : '출근'})`;
    });
  }
  return list;
}
