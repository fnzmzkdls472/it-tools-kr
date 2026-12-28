// 파일에서 표를 모두 찾아 읽고, 표마다 위에 적힌 글(제목, 기간, 이름)을 붙인다
import { roleOut } from './book.js';
import { cutCalendar } from './calendar.js';
import { cutCards } from './cards.js';
import { hush, tidy } from './hush.js';
import { dateIn, hintIn, loneDay } from './date.js';
import { evenOut, lagOf } from './even.js';
import { cellText, glance, isBlank } from './glance.js';
import { gridOf, headsOf, ownCells } from './grid.js';
import { guessCols, looksLikeRecord } from './guess.js';
import { cutHeads, cutSides } from './heads.js';
import { indexOf, signedOn } from './month.js';
import { placeTable, readyCells } from './place.js';
import { settleRoles } from './roles.js';
import { dayOf } from './row.js';
import { VALUE, isCodes } from './segments.js';
import { blocksOf } from './table.js';
import { cutColumns } from './columns.js';
import { explain } from './legend.js';
import { opened } from './opening.js';
import { cutLines } from './text.js';
import { isFoot } from './total.js';
import { pairsIn, pairsUnder } from './pairs.js';
import { afterOffice, whoIn, whoInTitle } from './who.js';
import { nameLike } from './names.js';
import { labelOf } from './words.js';

const PLAN = /예정|계획|스케줄|스케쥴|편성|배정|시간표|근무표|시프트|로스터|roster|schedule|shift/i;
const REAL = /실제|출퇴근|출근부|근태|기록|타각|출석부|현황|일지|실적|내역/;
const FIRM = /^[가-힣A-Za-z&]{2,14}(?:국밥|포차|편의점|호프|주점|마트|슈퍼|빵집|제과|베이커리|미용실|헤어|식당|분식|반점|치킨|피자|카페|커피|학원|교습소|상사|상회|상점|물류|건설|산업|기업|택배|약국|병원|의원|치과|라운지|펍|횟집|갈비|김밥|키친|푸드|유통|전자|기공|공업|스튜디오|헬스|필라테스|세탁소|주유소|정비|문구|서점|꽃집|농장)$/;

const SAID = { plan: 'skip', fixed: 'skip', rest: 'break', away: 'gone' }; // 물음의 답을 안에서 쓰는 이름으로
// 표 위의 글. 가까운 줄부터. 옆으로 나란한 표면 제 칸 위의 것만
function linesOver(grid, block) {
  const list = [];
  grid.tops ??= new Set(headsOf(grid).filter(x => x.hits.length > 2).map(x => x.r));
  for (let r = block.top - 1; r > block.floor && r >= 0; r -= 1) {
    const row = grid.rows[r];
    if (grid.tops.has(r)) { // 빈 표의 머리글은 다음 표의 제목이 아니다
      break;
    }
    if (!isBlank(row)) {
      const cells = row.filter((v, c) => glance(v) && !grid.ghosts.has(r * 4096 + c) && (!(block.segment || block.beside) || (c >= block.left && c <= block.right) || ownCells(grid, r).length < 2));
      cells.length && list.push({ r, row, cells, text: cells.map(cellText).join('  ') });
    }
  }
  return list;
}
const DAILY = /^\s*(?:\d{1,2}\s*일?\s*(?:\([월화수목금토일]\))?|(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01]))\s*$/; // '1일', '3(목)', '1203'

// 사람과 날과 시각이 함께 있는 표인가
export function isRecord({ t, block }) {
  return t.punches.length > 0 || t.slips.some(x => x.sides.length || x.spans.length || x.bare.length || x.hours !== null || x.bad.length || x.words.some(y => y.kind) || (block.timeless && x.told !== null));
}

// '성명 | 부서' 와 '김보기 | 홀' 두 줄뿐인 것은 표가 아니라 다음 표의 주인이다
const isOwner = ({ t, block }) => t.names.size === 1 && block.start === block.end && !block.axis && !block.cols.some(x => VALUE.has(x.role) || ['date', 'dom', 'week'].includes(x.role));

export function tablesIn(file, f, crowd, answers) {
  const known = new Set();
  const base = file.name.replace(/\.[a-z]{3,4}$/i, '');
  const isDaily = file.sheets.filter(x => DAILY.test(x.name ?? '')).length > 2 || file.sheets.some(x => /^\s*\d{1,2}\s*일(?:\s*\([월화수목금토일]\))?\s*$/.test(x.name ?? '')); // 시트 이름이 날짜인 파일
  const [kin, scales] = [[], new Map()]; // 파일의 모든 표. 숫자로 적은 시각을 무엇으로 볼지 함께 정한다
  const ready = (grid) => {
    const blocks = blocksOf(grid).filter(x => x.end >= x.start || x.cols.some(y => y.role));
    blocks.forEach(x => settleRoles(grid, x) && readyCells(x));
    kin.push(...blocks.map(block => ({ grid, block })));
    return Object.assign(grid, { blocks, kin, scales });
  };
  const readSheet = ({ s, sheet, grid, more }) => {
    const add = (from, block, top, extra) => {
      const line = extra.at?.[block.top] ?? block.top;
      const one = { id: `${file.name}/${sheet.name}/${line}${block.left ? `:${block.left}` : ''}`, f, s, file: file.name, sheet: sheet.name, state: sheet.state ?? 'visible', grid: from, block, lines: linesOver(from, block), ...extra };
      const alike = block.cols.map(x => `${x.c}${x.label}`).join('|');
      const said = answers.columns?.[one.id] ?? answers.alike?.get(alike); // 머리글이 같은 다음 표에도 같은 답을 쓴다
      said && answers.alike?.set(alike, said);
      said && block.cols.forEach(x => said[x.c] && said[x.c] !== roleOut(x) && Object.assign(x, { was: roleOut(x), role: SAID[said[x.c]] ?? said[x.c], group: '', unsure: false })); // 짐작과 같은 답은 바꿀 것이 없다
      readyCells(block);
      const isCut = one.lines.some(x => labelOf(x.cells[x.cells.length - 1])?.role === 'name'); // '성명' 은 제 칸 위에 있고 이름은 옆 표 위에 있는 것
      const near = block.segment || (block.beside && isCut) ? linesOver(from, { ...block, segment: false, beside: false }) : []; // 반 달씩 옆으로 나눈 표의 이름은 왼쪽 것 위에만 있다
      Object.assign(one, contextOf(one, [...near, ...top], { base, isDaily, known }));
      const { who } = one.first;
      const isKnown = !who && block.cols.some(x => x.own) && kin.some(x => x.block !== block && x.block.cols.some(y => ['name', 'id'].includes(y.role)));
      isKnown && block.cols.forEach(x => (x.role = x.own ?? x.role)); // 이름이 적힌 표 곁에서 이름 칸이 빈 줄은 누구의 것인지 모르는 줄이다
      const isNameless = !who && !block.cols.some(x => x.role === 'name' || x.role === 'id' || x.who);
      one.first.who = who ? crowd.of(who.name, who.id, who.dept) : isNameless ? crowd.of('', '', '', false, `${f}/${s}`) : null;
      one.first.before = from.last?.alike === alike ? from.last.t.tail() : null;
      one.t = placeTable(from, block, one.first, crowd, answers);
      from.last = { alike, t: one.t };
      return one;
    };
    const labelled = (from, extra) => {
      const top = from.blocks.length ? linesOver(from, { ...from.blocks[0], floor: -1 }) : [];
      let floor = -1; // 무엇이라도 든 앞 표의 끝. 빈 틀은 다음 표의 제목 줄로 본다
      return from.blocks.map((block) => {
        block.floor = Math.min(block.floor, floor);
        const one = add(from, block, top, extra);
        (one.t.names.size || isRecord(one)) && !isCodes(block.cols) && !isOwner(one) && (floor = Math.max(floor, block.end)); // 근무코드 표 위의 제목은 그 아래 표의 것이다
        return one;
      });
    };
    const list = labelled(grid, more);
    if (list.some(isRecord)) {
      return list;
    }
    const lines = cutLines(sheet);
    const again = lines ? labelled(ready(gridOf(lines.sheet)), { at: lines.at, free: true }) : [];
    const isNamed = list.some(x => x.block.cols.filter(y => y.role).length > 2);
    return again.some(isRecord) ? again : isNamed ? list : [...guessed(grid, more, add), ...list];
  };
  const lag = lagOf(base, file.sheets, answers.today);
  const sheets = file.sheets.map((given, s) => {
    const sheet = { ...given, name: given.name ?? '', rows: opened(explain(hush(evenOut(given.rows, lag)))) };
    const whole = gridOf(sheet);
    if (whole.rows.every(isBlank)) {
      return null;
    }
    const cut = cutCalendar(whole, sheet) ?? cutCards(whole, sheet) ?? cutHeads(whole, sheet) ?? cutSides(whole, sheet) ?? cutColumns(sheet);
    return { s, sheet, grid: ready(cut ? gridOf(cut.sheet) : whole), more: cut ? { at: cut.at, also: cut.also } : {} };
  });
  return sheets.filter(Boolean).flatMap(readSheet);
}
// 출근과 퇴근을 서로 다른 표에 적은 것: 표의 제목이나 시트 이름, 파일 이름이 '출근', '퇴근' 이다
function sideOf({ lines, sheet, file }) {
  for (const text of [...lines.map(x => x.text), sheet, file]) {
    const [isIn, isOut] = [/출근|\bin\b/i, /퇴근|\bout\b/i].map(x => x.test(text));
    if (isIn !== isOut && !/출퇴근|출근부/.test(text)) {
      return { side: isIn ? 'in' : 'out', sure: text !== file && /[출퇴]근\s*(?:시간|시각)/.test(text) };
    }
  }
  return null;
}
export function bySide(tables) {
  const list = tables.filter(isRecord).map(x => ({ t: x.t, ...sideOf(x) })).filter(({ t, side }) => side && t.slips.every(x => !x.sides.length && !x.spans.length) && t.punches.every(x => !x.mode));
  const isPair = ['in', 'out'].every(k => list.some(x => x.side === k));
  for (const { t, side, sure } of list) {
    if (isPair || sure) {
      t.slips.forEach(x => (x.sides = x.bare.map(at => ({ side, at, nth: 0, group: '' }))) && (x.bare = []));
      t.punches.forEach(x => (x.mode = side === 'in' ? '출근' : '퇴근'));
    }
  }
}
// 되풀이되는 꼴이 시작하는 줄. 그 위는 제목이나 붙은 글이다
function startOf(rows) {
  const some = rows.slice(0, 400).filter(row => !isBlank(row));
  const isTimed = v => glance(v) > 2;
  const isData = v => glance(v) > 1 || (glance(v) === 1 && /^\s*(?:\d|[오출퇴][전후근]\s*:?\s*\d)/.test(v)); // '0857', '1일', '출근 0857'
  const mainly = (test) => { // 그런 것이 자주 나오는 칸들
    const counts = [];
    some.forEach(row => row.forEach((v, c) => test(v) && (counts[c] = (counts[c] ?? 0) + 1)));
    return counts.map((n, c) => (n > some.length * 0.4 ? c : -1)).filter(c => c >= 0);
  };
  const [sure, all] = [mainly(isTimed), mainly(isData)];
  const at = rows.findIndex(row => (sure.some(c => isTimed(row[c])) || (all.length && all.filter(c => isData(row[c])).length * 2 > all.length)) && !isFoot(row));
  return Math.max(0, at);
}
// 머리글이 하나도 없으면 든 것을 보고 짐작한다
function guessed(grid, more, add) {
  const end = grid.rows.length - 1;
  const start = startOf(grid.rows);
  const top = Math.max(0, start - 1);
  const words = start > 0 ? grid.rows[top].filter(v => glance(v)) : [];
  const isHead = words.length > 1 && words.every(v => glance(v) < 2) && words.some(v => labelOf(v)) && !words.some(v => !labelOf(v) && nameLike(v)); // 이름표이기는 한데 모르는 말이 많은 줄. '매장명 | 별빛국밥 | 점장 | 최나무' 는 아니다
  const cols = guessCols(grid, start, end, isHead ? grid.rows[top].map(cellText) : []);
  const strange = !isHead && words.length > 2 && words.every(v => glance(v) === 1 && !nameLike(v) && cellText(v).length < 16) ? words.map(cellText).join(' ') : ''; // 아는 말이 하나도 없는 머리글
  const block = { strange, top: isHead ? top : start, head: isHead ? top : start, start, end, floor: -1, left: 0, right: cols.length - 1, cols, shared: [], axis: false, segment: false };
  return looksLikeRecord(cols) ? [add(grid, block, [], { ...more, bare: true })] : [];
}

// 시트와 파일 이름은 '2026_12', '2612', '27.1' 처럼 밑줄로 잇거나 붙이거나 줄여 쓴다
const nameHint = text => hintIn(text.replace(/(\d)_(?=\d)/g, '$1-').replace(/(^|\D)(2[1-9]|3\d)(0[1-9]|1[0-2])(?!\d)|^\s*()(2[1-9]|3\d)\s*[-./]\s*(1[0-2]|[1-9])\s*$/, (all, a, y, m, b, y2, m2) => `${a ?? ''}20${y ?? y2}-${m ?? m2}`));
// 표 위의 글과 시트 이름, 파일 이름에서 얻는 것
function contextOf({ block, lines, sheet, grid }, top, { base, isDaily, known }) {
  const titles = [...lines, ...top.filter(x => !lines.some(y => y.r === x.r && y.text === x.text))]; // 나란한 표에서는 같은 줄의 왼쪽 표 위에만 이름이 있기도 하다
  const other = block.cols.map(x => x.other ?? '').filter(x => /\d/.test(x)).join(' ');
  const texts = [...lines.map(x => x.text.replace(/ {2,}/g, ' ')), other, ...titles.slice(lines.length).map(x => x.text)].filter(Boolean);
  const hints = [...texts.map(hintIn), nameHint(sheet), { ...nameHint(base), isPrint: true }, ...(grid.blocks?.some(x => x.top > block.end) ? [] : signedOn(grid.rows.slice(Math.max(block.start, block.end - 6))))].filter(x => x.y || x.m);
  const roles = new Set([...block.cols, ...block.shared].map(x => x.role));
  const title = lines.map(x => x.text).filter(x => /[가-힣A-Za-z]/.test(x)).reverse().slice(0, 2).join(' ') || sheet;
  // 날짜 칸이 없는 표의 날: '근무일자: 2026년 12월 3일', '■ 12월 1일 화요일', 시트 이름 '26.12.04(금)'
  let day = null;
  if (!roles.has('date') && !block.axis) {
    const found = lines.map(x => dayIn(x)).find(Boolean) ?? (isDaily || /\d\s*[-./월]\s*\d/.test(sheet) ? dateIn(sheet, true) : null) ?? titles.slice(lines.length).map(x => dayIn(x)).find(Boolean) ?? dayIn({ cells: [other], text: '' }) ?? dateIn(base.replace(/^\D+/, ''), false);
    day = found ? dayOf(found) : null;
  }
  let who = null;
  let from = '';
  if (!roles.has('name') && !roles.has('id') && !block.cols.some(x => x.who)) {
    const seek = list => list.map(x => pairsIn(x.cells)).find(Boolean) ?? list.flatMap(x => x.cells.filter(v => [1, 4].includes(glance(v)) && !afterOffice(x.row, v))).map(v => whoInTitle(v, known)).find(Boolean) ?? null; // '2026년 12월 김보기 근무표'
    const said = lines.map((x, i) => pairsIn(x.cells) ?? (lines[i + 1]?.r === x.r - 1 ? pairsUnder(lines[i + 1].row, x.row) : null)).find(Boolean) ?? null;
    const own = whoIn(sheet); // 시트 이름이 사람 이름인가
    who = block.owner ? { name: block.owner, id: '', dept: '' } : said ?? (own && nameLike(own.name) && own.name.length > 2 ? null : seek(lines) ?? seek(titles.slice(lines.length))); // 바로 위의 이름이 시트 맨 위의 이름보다 먼저다
    from = who ? 'title' : '';
    if (!who) {
      who = whoInTitle(sheet, known) ?? (titles.length ? whoInTitle(titles[titles.length - 1].text, known) : null) ?? whoInTitle(base, known);
      from = who ? 'sheet' : '';
    }
  }
  const words = `${title} ${lines.map(x => x.text).join(' ')} ${sheet}`;
  return {
    title: tidy(title),
    hints,
    first: { who, day },
    from,
    said: { plan: PLAN.test(words), real: REAL.test(words), draft: /예정|계획|편성|스케줄|schedule/i.test(words) && !/실제|실적/.test(title) },
    firm: firmIn(titles),
    kind: block.punch ? 'punch' : block.cross ? 'grid' : 'day',
  };
}
function dayIn({ cells, text }) {
  for (const v of [...cells, text]) {
    const x = typeof v === 'string' ? hintIn(v) : null;
    if (x?.d && !x.from && !(x.isPrint && !v.includes('~'))) { // '12/3 09:30 지각' 은 그 표의 날이 아니다
      return { ...x, rest: '' };
    }
  }
  const lone = cells.length < 5 ? cells.map(v => (glance(v) === 1 || glance(v) === 4 || glance(v) === 2) && typeof v === 'string' ? loneDay(v) : null).find(Boolean) : null;
  return lone ? { ...lone, rest: '' } : null;
}
// 제목에서 찾은 가게 이름. '회사명 : 보기식당' 이거나 가게 이름처럼 끝나는 낱말일 때만
function firmIn(titles) {
  for (const { cells } of titles) {
    for (const v of cells) {
      const text = cellText(v);
      const [, said] = text.match(/(?:회사명|상호명?|업체명|매장명|점포명|사업장명?|가게\s*이름|학원명)\s*[:：]\s*([^\s:|,]+)/) ?? [];
      const word = said ?? text.split(/[\s[\](){}<>【】「」|,·_-]+/).find(x => FIRM.test(x) && !labelOf(x));
      if (word) {
        return word;
      }
    }
  }
  return '';
}
// 해와 달까지 적힌 첫 날의 달
export function fullOf(t) {
  let first = Number.POSITIVE_INFINITY;
  t.days.forEach(x => x.n !== null && x.n < first && (first = x.n));
  if (first === Number.POSITIVE_INFINITY) {
    return null;
  }
  const at = new Date(first * 864e5);
  return indexOf(at.getUTCFullYear(), at.getUTCMonth() + 1);
}
