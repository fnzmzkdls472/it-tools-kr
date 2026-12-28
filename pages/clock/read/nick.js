// 성 없이 이름이나 부르는 말만 적은 기록('보기', '하늘쌤', '알바1', 'BG')의 사람. 글자로는 알 수 없고 놓인 자리로 안다:
// 시각이 든 칸의 왼쪽, 그 위쪽, 묶음 위에 홀로 적힌 말, 칸 안에서 구간의 앞이나 뒤, 대화를 보낸 사람.
// 한 자리에 서로 다른 말이 둘 넘게 있을 때만 사람으로 본다. 이름이 이미 적힌 표에서는 찾지 않는다
import { nameLike } from './names.js';
import { isDated, isIn, isTime, isWho, isWork, look, wordsIn } from './nickword.js';
import { isAside } from './total.js';
import { whoInTitle } from './who.js';
import { wordOf } from './words.js';

const DAY = 1440;
// 같은 날 같은 때에 있거나 합쳐 열두 시간을 넘으면 한 사람의 두 일이 아니라 두 사람이다. list 는 { day, name, times }
function isCrossed(list) {
  const days = new Map();
  for (const { day, name, times } of list) {
    const [a, b] = times;
    const one = { name, a, b: b < a ? b + DAY : b };
    if (b !== undefined && (days.get(day) ?? []).some(x => x.name !== name && ((x.a < one.b && one.a < x.b) || Math.max(x.b, one.b) - Math.min(x.a, one.a) > 720))) {
      return true;
    }
    days.has(day) || days.set(day, []);
    b !== undefined && days.get(day).length < 50 && days.get(day).push(one);
  }
  return false;
}
// 날짜나 요일이 늘어선 줄이면 그 첫 자리. 아니면 -1. '1 | 20261208' 은 차례와 날짜이고 '9.1 | 8.9' 는 일한 시간이다
function axisOf(row) {
  const days = row.flatMap(({ day, kind }, c) => (day ? [{ c, m: day.m || 0, d: day.d || 0, isSure: kind === 'day' }] : []));
  const next = days.slice(1).filter((b, i) => {
    const a = days[i];
    const gap = (b.m - a.m) * 31 + b.d - a.d;
    return Boolean(a.m) === Boolean(b.m) && b.c - a.c < 7 && (gap === 1 || (a.isSure && b.isSure && ((gap > 0 && gap < 8) || a.d + b.d === 0 || (a.d > 27 && b.d < 4))));
  });
  return next.length * 2 >= days.length - 1 && next.length ? days[days.indexOf(next[0]) - 1].c : -1;
}
const isHead = row => axisOf(row) >= 0 || (row.filter(x => x.kind === 'label').length > 1 && !row.some(x => isTime(x) || x.kind === 'name'));

// 잇따른 머리 줄들을 하나로. '번호 | 구분 | 1일 | ' 아래에 ' | | 출근 | 퇴근' 이 온다
function headOf(rows, from) {
  const [head, cross] = [[...rows[from] ?? []], [axisOf(rows[from] ?? [])]];
  for (let r = from - 1; r >= Math.max(0, from - 3) && isHead(rows[r]); r -= 1) {
    rows[r].forEach((x, c) => (head[c]?.kind && x.role !== 'name') || (head[c] = x));
    cross.push(axisOf(rows[r]));
  }
  return { head, axis: Math.max(...cross) };
}
// 시각이 든 줄들의 왼쪽이나 오른쪽 칸. 칸 이름이 다른 뜻이거나 다른 칸에 이름이 있으면 아니다
function columns(rows, from, until, owner, take) {
  const { head, axis } = headOf(rows, from);
  const spots = head.flatMap((x, c) => (['in', 'out', 'start', 'stop', 'range', 'time', 'at'].includes(x.role) ? [c] : []));
  const lines = rows.slice(from + 1, until).filter(row => row.some(isTime) || spots.some(c => row[c]?.kind)); // 시각을 905 나 0.378 로 적은 표도 있다
  const wide = Math.min(40, Math.max(0, ...lines.map(x => x.length)));
  const isCross = axis > 0;
  const all = Array.from({ length: isCross ? axis : wide }, (_, c) => ({ c, cells: lines.map(x => x[c]).filter(x => x?.kind) }));
  const isNamed = x => x.cells.filter(y => y.kind === 'name').length > x.cells.length * 0.6;
  const isOpen = ({ c }) => !head[c]?.role || (isCross && ['mode', 'date', 'dom', 'week'].includes(head[c].role)); // 이름표가 없거나, 옆으로 늘어선 날짜를 말하는 '구분', '일자' 뿐인 칸
  const labelled = head.some(x => x.kind === 'name') ? null : all.find(x => head[x.c]?.role === 'name'); // '김보기 | 사원' 의 사원은 값이다
  if (labelled || all.some(isNamed)) {
    (labelled ?? all.find(x => isNamed(x) && isOpen(x)))?.cells.forEach(x => x.kind === 'nick' && take(x.name));
    return;
  }
  const mine = all.map(({ c, cells }) => ({ c, cells, names: new Set(cells.filter(isWho).map(x => x.name)) })).filter(x => isOpen(x) && x.names.size > 1 && x.cells.filter(isWho).length > x.cells.length * 0.9).sort((a, b) => b.names.size - a.names.size)[0];
  if (!mine) {
    return;
  }
  let [name, day] = ['', ''];
  const list = lines.map((row) => { // 위와 같으면 비워 둔 칸을 채운다
    name = row[mine.c]?.name ?? name;
    const at = row.findIndex(x => x.day);
    day = at < 0 ? day : row[at];
    return { name, day, times: row.filter(isTime).flatMap(x => x.times) };
  });
  (isCross || isCrossed(list) || (!owner() && mine.cells.length > mine.names.size)) && mine.names.forEach(take);
}
// 한 줄에 놓인 말들. 저마다 그 아래에 근무가 있고 왼쪽에 날짜가 있다
function above(rows, r, owner, take) {
  const spots = rows[r].map((x, c) => ({ c, ...x })).filter(isWho);
  if (spots.length < 2 || rows[r].some(isTime)) {
    return;
  }
  const below = rows.slice(r + 1, r + 16);
  const next = below.find(row => row.some(x => x.kind)) ?? [];
  const end = below.findIndex(isHead);
  const under = end < 0 ? below : below.slice(0, end); // 다음 머리글 아래의 시각은 이 줄의 것이 아니다. '담당 | 점장 | 대표' 는 결재 칸이다
  const isBlock = c => (isWork(next[c]) || isDated(next[c])) && next.slice(c, spots.find(x => x.c > c)?.c ?? c + 6).some(isWork); // 저마다 제 출근 칸이 있다
  const sided = under.filter(row => row.slice(0, spots[0].c).some(isIn)); // '12/1 | 출근 | 09:00 | 09:10'
  const isSided = spots.filter(({ c }) => sided.some(row => isTime(row[c]))).length > 1;
  const good = spots.filter(({ c }) => {
    const cells = (isSided ? sided : under).map(row => row[c]).filter(x => x?.kind);
    const shifts = cells.filter(x => x.kind === 'shift').length;
    return isSided ? !cells.some(isWho) : isBlock(c) || (shifts > 0 && cells.filter(x => !['shift', 'word'].includes(x.kind)).length <= Math.max(Number(shifts > 1), shifts * 0.3)); // 맨 아래의 '근무일수' 하나는 봐준다
  });
  const isLed = below.some(row => row.slice(0, spots[0].c + 1).some(x => x.day)) || (isSided && rows.slice(Math.max(0, r - 3), r).some(row => row.some(x => x.day))); // 날짜가 제목에 있는 하루짜리 표
  const list = () => under.flatMap((row, day) => good.map(({ c, name }) => ({ day, name, times: row[c]?.kind === 'shift' ? row[c].times : [] })));
  good.length > 1 && good.length > spots.length * 0.6 && isLed && (isSided || good.every(x => isBlock(x.c)) || !owner() || isCrossed(list())) && good.forEach(x => take(x.name));
}
// 묶음마다 그 위에 적힌 제목에서 서로 다른 말: '보기 12월 근무', '하늘 12월 근무'. 이름이 적힌 표의 제목은 보지 않는다
function titlesOf(rows, raw) {
  return rows.flatMap((row, r) => {
    const spots = row.flatMap((x, c) => (x.kind ? [c] : []));
    const texts = spots.map(c => String(raw[r][c]).replace(/^[^:：\d]{1,8}[:：](?=.)/, ' ')); // '상호 : 별빛상사' 의 상호
    const lists = texts.length < 12 ? texts.map(wordsIn) : [];
    const isTwin = lists.length > 1 && lists.every(x => x.length === 1) && new Set(texts.map((v, i) => v.replace(lists[i][0], ''))).size === 1 && rows.slice(r + 1, r + 4).some(x => spots.every((c, i) => x.slice(c, spots[i + 1]).some(x.some(isIn) ? isIn : isWork))); // 나란한 묶음마다의 제목: '보기 출근카드 | | 하늘 출근카드'
    if (!texts.length || (texts.length > 4 && !isTwin) || row.some(x => isTime(x) || x.isOff) || axisOf(row) >= 0) {
      return [];
    }
    const under = rows.slice(r + 1, r + 6).filter(x => x.some(y => y.kind));
    const head = under.findIndex(x => x.some(isIn) || x.some(isTime) || axisOf(x) >= 0);
    const isApart = under.slice(0, Math.max(0, head)).some(x => x.some(isWho)); // 바로 아래에 다른 이름이 적힌 제목은 묶음의 것이 아니다
    const isNamed = under.slice(head, head + 3).some(x => x.some(y => isTime(y) || ['label', 'word'].includes(y.kind)) && x.some(y => y.kind === 'name' || y.role === 'name'));
    const isClocked = rows.slice(r + 1, r + 16).some(x => x.some(y => isTime(y) || isIn(y)));
    return head < 0 || isApart || isNamed || !isClocked ? [] : (isTwin ? lists : [wordsIn(texts.join(' '))]).filter(x => x.length);
  });
}
// '이름 | 겨울 | 부서 | 홀' 처럼 이름표 바로 옆에 적힌 말. 아래로 이름이 이어지면 표의 머리글이다
function named(rows, r, take) {
  const c = rows[r].findIndex(x => x.role === 'name');
  const next = c < 0 ? -1 : rows[r].findIndex((x, i) => i > c && x.kind);
  const after = next < 0 ? null : rows[r].slice(next + 1).find(x => x.kind);
  next > 0 && isWho(rows[r][next]) && !isWho(after) && !rows.slice(r + 1, r + 3).some(x => isWho(x[c])) && take(rows[r][next].name);
}
// 시트 이름과 묶음의 제목들에서 하나씩만 남는 말
function alone(titles, take) {
  const count = new Map();
  titles.flat().forEach(x => count.set(x, (count.get(x) ?? 0) + 1));
  const own = titles.map(list => list.filter(x => count.get(x) < Math.max(2, titles.length * 0.6))).filter(x => x.length === 1).flat();
  new Set(own).size > 1 && own.forEach(take);
}

const SENDER = /^\s*(?:\[([^\]]{2,20})\]\s*\[(?:오전|오후|[AP]M)?\s*\d{1,2}:\d\d|20\d\d\D.{6,30}\d{1,2}:\d\d\s*,\s*([^:]{2,20}?)\s*:)/; // 대화방에서 내보낸 글
const DATE = /(?:(?:20)?\d\d\s*[-./년]\s*)?\d{1,2}\s*[-./월]\s*\d{1,2}(?![\d.]|\s*[:시~-])\s*일?|(?:^|\s)\d{1,2}\s*일(?![가-힣])|20\d{6}(?!\d)/;
const CLOCK = /\d{1,2}\s?(?::\s?\d|시)|(?:^|\D)[012]?\d[0-5]\d(?!\d)|\d{1,2}\s?[-~]\s?\d{1,2}/;
// 한 칸의 두 줄에 나눈 '보기 09:00⏎18:00' 은 한 사람의 것이다. '12/1 07:11, 보기 : 출근' 도 하나이다
const APART = /(\d)\s*\n\s*(?=(?:(?:퇴근?|오전|오후|익일)\s*[:：]?\s*)*\d{1,2}\s?[:시]?\d\d)/g;
const SIDE = /[출퇴]근|[입퇴]실|(?:^|[^A-Za-z])(?:in|out)(?![A-Za-z])/i;
const BARE = /^(?:[\s\d:./()[\]-]|오전|오후|익일|[시분초년월일화수목금토])*$/;
const isOnce = v => v.replace(DATE, ' ').match(/\d{1,2}\s?(?::\s?\d|시)|(?:^|[^\d.-])[012]?\d[0-5]\d(?!\d)/g)?.length === 1;
const isRest = (text, before) => (CLOCK.test(text) ? isOnce(before) && isOnce(text) && (BARE.test(text) || BARE.test(before)) : SIDE.test(text) && !SIDE.test(before) && CLOCK.test(before));
function piecesOf(row, r) {
  const list = [];
  row.forEach((v, c) => (typeof v !== 'string' || v.length < 4 || v.length > 400 ? [] : v.replace(APART, '$1 ').split(/\n|,|\s\/\s/)).forEach((text) => {
    const before = list[list.length - 1];
    if (before && isRest(text, before.text)) {
      before.text += ` ${text}`;
      return;
    }
    list.push({ text, at: `${r}/${c}` });
  }));
  return list;
}
// 시각과 함께 적은 말들: '보기 9-18, 하늘 12-21', '12/1 07:11 보기 출근'. 아는 말을 빼고 하나만 남는 줄이 많아야 한다
function inside(raw, owner, take) {
  const [found, senders] = [new Map(), new Set()];
  let [all, held, last] = [0, 0, ''];
  raw.forEach((row, r) => {
    const [, a, b] = row.find(v => typeof v === 'string' && SENDER.test(v))?.match(SENDER) ?? [];
    if (a || b) {
      const x = look(a ?? b);
      isWho(x) && senders.add(x.name);
      return;
    }
    const isLine = row.filter(v => v !== '' && v !== null && v !== undefined).length === 1;
    let [own, who] = ['', '']; // 이 줄에서 먼저 나온 날과 사람
    for (const { text: part, at } of piecesOf(row, r)) {
      const cut = part.replace(DATE, ' ');
      const isBare = !CLOCK.test(cut) && CLOCK.test(part) && /[가-힣A-Za-z]{2}/.test(cut); // '보기 9-18' 의 9-18 은 날짜가 아니다
      const [text, date] = isBare ? [part] : [cut, part.match(DATE)?.[0]];
      const isClocked = CLOCK.test(text);
      own = date ?? own;
      last = date ?? last;
      if (!isClocked && !text.split(/[\s:]+/).some(x => wordOf(x) === 'off')) {
        continue;
      }
      const names = wordsIn(text);
      const name = names.length === 1 ? names[0] : names.length || !date ? '' : who; // '보기 12/1 9-18, 12/2 9-18'
      who = who || name;
      all += 1;
      if (name) {
        const key = (own || (isLine && last) || at).replace(/\s/g, '');
        const day = found.get(key) ?? found.set(key, new Map()).get(key);
        const { times = [] } = isClocked ? look(text.replace(name, ' ').trim()) : {};
        day.set(name, [...day.get(name) ?? [], ...times]);
        held += 1;
      }
    }
  });
  const list = [...found].flatMap(([day, x]) => [...x].map(([name, times]) => ({ day, name, times: times.length > 1 ? [times[0], times[times.length - 1]] : [] })));
  const names = new Set(list.map(x => x.name));
  const isMany = names.size > 1 && (isCrossed(list) || ([...names].some(nameLike) && !owner())); // '강남 09-18' 과 '분당 10-19' 는 주인이 적힌 표에서는 곳이다
  const isLone = names.size === 1 && held > 3 && held >= all * 0.9 && !owner(); // 칸마다 '보기 09:00~18:00' 뿐인 한 사람의 달력
  held >= all * 0.6 && (isMany || isLone) && names.forEach(take);
  senders.forEach(take);
}

// 긴 기록은 앞의 팔백 줄과, 그 뒤로 띄엄띄엄 다섯 줄씩 예순 군데만 본다
const sampleIn = rows => (rows.length <= 1200 ? rows : rows.filter((row, r) => r < 800 || (r - 800) % Math.ceil((rows.length - 800) / 60) < 5));
export function nicksIn(files) {
  const found = new Set();
  const take = x => nameLike(x) || found.add(x);
  const [titles, tabs] = [[], []];
  for (const { name, rows: given } of files.flatMap(x => x.sheets ?? [])) {
    const raw = (Array.isArray(given) ? sampleIn(given) : []).map(row => (Array.isArray(row) && !isAside(row) ? row.slice(0, 80) : []));
    const rows = raw.map(row => row.map(look));
    const ownerAt = r => () => Boolean([name ?? '', ...raw.slice(Math.max(0, r - 8), r).flat()].some(v => typeof v === 'string' && v.length < 60 && whoInTitle(v)));
    const heads = rows.flatMap((row, r) => (isHead(row) ? [r] : []));
    [-1, ...heads].forEach((r, i) => columns(rows, r, heads[i] ?? rows.length, ownerAt(r), take));
    rows.forEach((row, r) => {
      above(rows, r, ownerAt(r), take);
      named(rows, r, take);
    });
    titles.push(...titlesOf(rows, raw));
    const isNamed = heads.some(r => rows[r].some(x => x.role === 'name')) || rows.some(row => row.filter(x => x.kind).length > 1 && row.some(x => x.kind === 'name'));
    const own = wordsIn(String(name ?? ''));
    own.length && !isNamed && rows.some(row => row.some(x => isTime(x) || isIn(x))) && tabs.push(own);
    inside(raw, ownerAt(Math.max(0, rows.findIndex(row => row.some(isTime)))), take);
  }
  [titles, tabs].forEach(list => alone(list, take));
  return found;
}
