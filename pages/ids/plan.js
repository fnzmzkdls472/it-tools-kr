// 결과를 어느 칸에 적을지 정한다. 원래 있던 것은 덮지 않고, 표의 오른쪽 첫 빈 칸부터 적는다
import { letter } from '../phone/core/xlsx.js';
import { tidyOf } from './desk.js';
import { flat } from './find.js';
import { KINDS, mark, short } from './words.js';

const LAST = 16384; // 엑셀의 마지막 칸(XFD)
const FAR = 16000; // 여기를 넘어 이어지는 것은 줄 끝까지 숨겼거나 합친 것이다
const most = (list, from = 0) => list.reduce((a, b) => Math.max(a, b), from); // 줄이 십만이 넘으면 Math.max(...) 는 넘친다
const endOf = cells => cells.reduce((n, x, i) => (x === '' ? n : i + 1), 0); // 적힌 마지막 칸의 다음 자리

// 표의 오른쪽에서 결과를 적을 첫 자리 → [칸, 숨긴 열인지]. used: 앞의 번호 칸이 이미 쓴 자리
function placeFor({ rows, merges = [], blind = [], shut = [] }, { head, col, lines }, wide, used) {
  const list = [head, ...lines.map(x => x.at)].filter(at => at >= 0);
  const [from, to] = [list.reduce((a, b) => Math.min(a, b)), most(list)];
  const top = [from - 2, from - 1].find(at => at >= 0 && rows[at].filter(x => x !== '').length > 1) ?? from; // 두 줄짜리 제목은 윗줄까지 본다
  const closed = at => shut.find(([a, b]) => at + 1 >= a && at + 1 <= b); // 숨긴 열은 1부터 센다
  let at = most([
    ...rows.slice(top, to + 1).map(endOf),
    ...blind.filter(([row]) => row >= top && row <= to).map(([, i]) => i + 1), // 값이 빈 식도 찬 칸이다
    ...merges.filter(([a,, b, right]) => a <= to && b >= top && right < FAR).map(([,,, right]) => right + 1), // 옆으로 합친 칸에 적으면 보이지 않는다
  ], used);
  while (closed(at)?.[1] < FAR) { // 숨긴 열은 건너뛴다. 끝까지 숨겼으면 그 자리에 적고 알린다
    at = closed(at)[1];
  }
  if (at + wide > LAST) { // 엑셀의 마지막 칸을 넘는다. 번호 칸 오른쪽의 첫 빈 자리에 적는다
    const busy = i => rows.slice(from, to + 1).some(cells => (cells[i] ?? '') !== '');
    at = Math.max(used, rows[from].findIndex((x, i) => i > col && x === ''));
    while (busy(at) || busy(at + wide - 1)) {
      at++;
    }
  }
  return [at, Boolean(closed(at))];
}

// 결과 칸의 제목에 쓸 번호의 이름. 종류가 같은 칸이 여럿이면 원래 제목을 쓴다. 가리기 도구가 제목으로 알아보므로 주민등록번호라는 말은 빠뜨리지 않는다
const CALLED = { ...KINDS, both: '사업자·주민등록번호' };
function callOf(x, columns) {
  const same = columns.filter(y => y.kind === x.kind && y.sheet === x.sheet);
  const label = short(x.label.replace(/\s+/g, ' ').trim(), 20);
  if (same.length < 2) {
    return CALLED[x.kind];
  }
  const isPlain = label && same.filter(y => y.label === x.label).length < 2 && (!['person', 'both'].includes(x.kind) || /주민|외국인|거소/.test(label));
  return isPlain ? label : `${letter(x.col)}열 ${CALLED[x.kind]}`;
}
export const TIDY = { dash: '하이픈을 넣은 것', bare: '숫자만 남긴 것' };

// 줄마다 적을 말. 같은 번호가 또 있는 줄에는 그 말도 붙인다
export function markOf(x) {
  const again = new Map(x.twins.flatMap(({ lines }) => lines.map(y => [y.at, lines.length - 1])));
  return y => mark(y, again.get(y.at));
}

// how: mark 결과만, dash 하이픈을 넣은 번호까지, bare 숫자만 남긴 번호까지
// → [{ sheet, head, cells: [[줄, 칸, 글]…], spots: [[처음 적은 칸, 숨긴 열인지]…] }] 모두 0부터
export function plansOf(sheets, columns, how) {
  const plans = new Map();
  const wide = how === 'mark' ? 1 : 2;
  columns.forEach((x) => {
    const sheet = sheets[x.sheet];
    plans.has(x.sheet) || plans.set(x.sheet, { sheet: x.sheet, head: Math.max(0, x.head), cells: [], spots: [], used: 0 });
    const plan = plans.get(x.sheet);
    const [at, hidden] = placeFor(sheet, x, wide, plan.used);
    const said = markOf(x);
    const add = (row, i, text) => plan.cells.push([row, at + i, text]);
    if (x.head >= 0) {
      const titles = new Set(sheet.rows[x.head].map(flat)); // 받은 파일을 고쳐서 다시 넣은 것이면 제목에 2, 3 을 붙인다
      const name = text => titles.has(flat(text)) ? `${text} ${[2, 3, 4, 5, 6, 7, 8].find(n => !titles.has(flat(`${text} ${n}`))) ?? 9}` : text;
      const call = callOf(x, columns);
      wide > 1 && add(x.head, 0, name(`${call}(${TIDY[how]})`));
      add(x.head, wide - 1, name(columns.length > 1 ? `검사 결과(${call})` : '검사 결과')); // 결과는 맨 오른쪽에 두어야 긴 말이 잘리지 않는다
    }
    x.lines.forEach((y) => {
      wide > 1 && y.state !== 'blank' && add(y.at, 0, tidyOf(y, how === 'dash'));
      add(y.at, wide - 1, said(y));
    });
    plan.spots.push([at, hidden]);
    plan.used = at + wide;
  });
  return Array.from(plans.values());
}
