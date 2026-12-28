// '근무자 | 김보기', '출근 | 08:57' 처럼 이름표와 값을 나란히 적은 쪽지들을 한 줄씩 눕힌다. 눕힌 표는 다른 표와 같은 길로 읽는다
import { cellText, glance, isBlank } from './glance.js';
import { isGhost } from './grid.js';
import { labelOf } from './words.js';

const WHEN = new Set(['date', 'at', 'dom']);
const CLOCK = new Set(['in', 'out', 'range', 'start', 'stop']);
const isClock = x => CLOCK.has(x.role) || (['told', 'time', 'shift'].includes(x.role) && /\d\D*[~-]\D*\d/.test(x.v)); // '근무시간 | 08:57 ~ 18:04'
// 이름표와 값이 번갈아 든 줄이면 [{ text, role, v }], 아니면 null
function pairsOf(grid, r) {
  const cells = grid.rows[r].map((v, c) => ({ v, c })).filter(({ v, c }) => glance(v) && !isGhost(grid, r, c));
  const list = [];
  for (let i = 0; i < cells.length; i += 1) {
    const label = labelOf(cells[i].v);
    if (!label || cells.length > 8) {
      return null;
    }
    const next = cells[i + 1];
    const hasValue = next && (!labelOf(next.v) || /^\d/.test(cellText(next.v))); // '휴게 | 1시간'
    list.push({ text: cellText(cells[i].v), role: label.role, v: hasValue ? next.v : '' });
    i += Number(hasValue);
  }
  return list.length > 1 && list.every(x => x.v === '') ? null : list; // 값 없이 이름표만 잇따르면 표의 머리다
}
export function cutCards(grid, sheet) {
  if (grid.rows.length > 2000) {
    return null;
  }
  const [cards, rest] = [[], []];
  let card = null;
  for (let r = 0; r < grid.rows.length; r += 1) {
    if (isBlank(grid.rows[r])) {
      continue;
    }
    const pairs = pairsOf(grid, r);
    if (!pairs) {
      card = null;
      rest.push(r);
      continue;
    }
    if (!card || pairs.some(x => card.items.some(y => y.text === x.text))) { // 같은 이름표가 또 나오면 다음 쪽지다
      cards.push(card = { r, n: 0, items: [] });
    }
    card.n += 1;
    card.items.push(...pairs);
  }
  const good = cards.filter(x => x.items.some(y => WHEN.has(y.role) && y.v !== '') && x.items.some(isClock));
  const lines = good.reduce((n, x) => n + x.n, 0);
  const others = [...rest, ...cards.filter(x => !good.includes(x)).map(x => x.r)];
  if (!good.length || lines < rest.length || others.some(r => grid.rows[r].some(v => glance(v) === 3))) {
    return null;
  }
  const names = [...new Set(good.flatMap(x => x.items.map(y => y.text)))];
  const top = rest.filter(r => r < good[0].r);
  const rows = [...top.map(r => grid.rows[r]), names, ...good.map(x => names.map(name => x.items.find(y => y.text === name)?.v ?? ''))];
  return { sheet: { ...sheet, merges: [], hidden: [], tucked: [], rows }, at: [...top, good[0].r, ...good.map(x => x.r)] };
}
