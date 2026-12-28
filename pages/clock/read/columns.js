// 칸이 하나뿐인 줄들을 칸으로 나눈다: 세로줄이나 쉼표, 빈칸으로 칸을 맞춘 글, 웹에서 긁어 칸 하나가 한 줄이 되어 버린 글.
// 놓은 표는 다른 표와 같은 길로 읽는다. at 은 새 줄마다 원래 줄의 번호다
import { dateIn } from './date.js';
import { glance } from './glance.js';
import { labelOf } from './words.js';

export const filled = row => row.filter(v => glance(v) > 0);
export const isLabels = cells => cells.length > 2 && cells.filter(x => labelOf(x)).length >= cells.length * 0.7;
export const fresh = (sheet, rows) => ({ ...sheet, merges: [], hidden: [], tucked: [], rows });

// 쉼표로 나눈 csv 한 줄. 따옴표 안의 쉼표는 나누지 않는다
const commas = text => (text.includes('"') ? [...`,${text}`.matchAll(/,\s*=?(?:"((?:[^"]|"")*)"\s*(?=,|$)|([^,]*))/g)].map(([, a, b]) => a?.replace(/""/g, '"') ?? b.trim()) : text.split(',').map(x => x.trim()));
// 칸이 하나뿐인 줄들을 칸으로 나눈다. 나눌 수 없으면 null
export function cutColumns({ rows, ...sheet }) {
  if (rows.length > 40 && rows.slice(0, 200).filter(x => filled(x).length > 1).length > 30) {
    return null;
  }
  const whole = rows.map((row) => {
    const cells = filled(row);
    return { text: cells.length === 1 ? String(cells[0]).trim() : cells.map(String).join(' ').trim(), n: cells.length };
  });
  const lines = whole.filter(x => x.text);
  if (lines.length < 2 || lines.filter(x => x.n > 1).length > lines.length * 0.2) {
    return null;
  }
  const remake = cut => ({ sheet: fresh(sheet, whole.map(x => cut(x.text))), at: null });
  const some = lines.slice(0, 300);
  if (some.filter(x => (x.text.match(/[|│┃]/g) ?? []).length > 1).length > some.length * 0.5) {
    return remake(x => /^[\s|│┃:=+-]*$/.test(x) ? [] : x.replace(/^[|│┃]|[|│┃]$/g, '').split(/[|│┃]/).map(y => y.trim()));
  }
  for (const split of [x => x.split(/\s{2,}/), commas, x => x.split(/\s*[;/]\s*/), x => x.split(/\s+/)]) {
    const head = lines.slice(0, 8).findIndex(x => isLabels(split(x.text)));
    const body = head < 0 ? [] : lines.slice(head + 1);
    if (body.length && body.filter(x => split(x.text).length === split(lines[head].text).length).length >= body.length * 0.8) {
      return remake(split);
    }
  }
  const wide = commas(some[Math.floor(some.length / 2)].text).length;
  if (wide > 2 && some.filter(x => commas(x.text).length === wide).length > some.length * 0.9) { // 머리글 없는 csv
    return remake(commas);
  }
  return stacked(sheet, rows);
}
// 웹에서 긁어 칸 하나가 한 줄씩 된 것. 이름표가 잇따라 나온 만큼씩 끊는다
function stacked(sheet, rows) {
  if (!rows.slice(0, 60).some(row => labelOf(filled(row)[0]))) {
    return null;
  }
  for (const keep of [true, false]) { // 빈칸도 빈 줄로 남아 있는 것부터
    const lines = rows.map((row, r) => ({ r, v: filled(row)[0] ?? '' })).filter(x => keep || x.v !== '');
    const head = lines.slice(0, 13).findIndex((x, i) => [0, 1, 2].every(k => labelOf(lines[i + k]?.v)));
    if (head < 0) {
      continue;
    }
    let size = 0;
    while (labelOf(lines[head + size]?.v) || (lines[head + size]?.v && labelOf(lines[head + size + 1]?.v) && !/\d/.test(lines[head + size].v))) {
      size += 1;
    }
    const names = lines.slice(head, head + size).map(x => x.v);
    const date = names.findIndex(x => ['date', 'dom'].includes(labelOf(x)?.role));
    const body = lines.slice(head + size);
    const made = [];
    for (let i = 0; i < body.length; i += size) {
      made.push(body.slice(i, i + size));
    }
    const fits = made.filter(x => dateIn(x[date]?.v ?? '', true)).length;
    if (date >= 0 && made.length > 1 && fits >= made.length * 0.8) {
      const top = lines.slice(0, head);
      return { sheet: fresh(sheet, [...top.map(x => [x.v]), names, ...made.map(x => x.map(y => y.v))]), at: [...top.map(x => x.r), lines[head].r, ...made.map(x => x[0].r)] };
    }
  }
  return null;
}
