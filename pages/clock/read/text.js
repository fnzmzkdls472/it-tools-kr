// 표가 아니라 한 줄에 하루씩, 또는 찍힌 것 하나씩 적은 글을 표로 다시 놓는다. 놓은 표는 다른 표와 같은 길로 읽는다. at 은 새 줄마다 원래 줄의 번호다
import { filled, fresh, isLabels } from './columns.js';
import { dateIn, hintIn, weekOnly } from './date.js';
import { cellText } from './glance.js';
import { timesIn } from './time.js';
import { memo, nameLike, nameOf, partsOf } from './names.js';
import { isNotice, isSum } from './total.js';
import { labelOf, wordIn } from './words.js';

const DATE = /(?:(?:19|20)\d\d\s?[-./년]\s?\d{1,2}\s?[-./월]\s?\d{1,2}|'?[2-4]\d[./]\d{1,2}[./]\d{1,2}|\d{1,2}\s?월\s?\d{1,2}|(?:19|20)\d{6})(?!\d)(?:\s?일)?|\d{1,2}\/\d{1,2}\/(?:19|20)\d\d(?!\d)|\d{1,2}\/\d{1,2}(?![\d/:])/;
const UNTIL = new RegExp(`(?:[~–-]|부터)\\s*(?:${DATE.source}|\\d{1,2}\\s?일)`);
const FIRST = /^(?:\d{1,2}\s?일(?!\S*시)|\d{1,2}\s?\([월화수목금토일]\)|\d{1,2}[.-]\d{1,2}(?=\s*\(|\.?\s+\D*\d{1,2}\s?[:시~-]))/; // 줄의 맨 앞에서만 날짜로 보는 것: '3일', '3(목)', '12.3 9:00'
const WEEK = /^\s*[([]?\s*([월화수목금토일])(?:요일)?\s*[)\]]?(?=\s|,|$)/;
const TIME = /\d{1,2}\s?(?:[:;]|시(?!작(?!업)|점(?!심)|각))|\d{1,2}(?:\.5)?\s?[~-]\s?\d{1,2}|(?:오전|오후|저녁|밤|새벽|아침|낮)\s?\d|\d{3,4}\s?[~-]\s?\d{3,4}|(?:^|[\s(])[01]\d[0-5]\d(?:\s+|\s*[/,]\s*)[012]\d[0-5]\d(?!\d)|\d\s?시간|\d{3,4}\s?[~-]\s?(?:익일|다음\s?날)|(?:출근|퇴근|입실|퇴실)\s*:?\s*[012]\d[0-5]\d(?!\d)|(?:^|[\s([])[012]\d[0-5]\d\]?\s*(?:(?:출근|입실)\s*[,/]?\s*[012]\d[0-5]\d\s*(?:퇴근|퇴실)(?!\s*\d)|\(?(?:출근|퇴근|입실|퇴실)[가-힣~!.\s)]*$|(?:부터|에서)\s*[012]\d[0-5]\d)/;
const SIDE = /출근|퇴근|외출|복귀|입실|퇴실|귀사|등원|하원|(?:^|[\s[(])(?:clock[- ]?|check[- ]?)?(?:in|out)(?=[\s\])!.~]|$)/i;
const NOT = /[출퇴]근\S*\s*(?:못|안\s|않|전입|예정|몇|언제|어려|힘들|불가|하나요|할까요)|(?:못|안)\s*[출퇴]근|내일|모레|\?\s*$/; // '오늘 출근 못 합니다' 는 찍은 것이 아니다
const sideIn = text => (NOT.test(text) ? '' : text.match(SIDE)?.[0].replace(/^[\s[(]+/, '') ?? '');
const NOTICE = /^\s*(?:※|☞|주의|참고|안내)|근무\s?시간은|(?:출력|인쇄|작성|조회|저장|저장한|내보낸)\s?(?:일시?|시각|날짜)\s*:|(?:주세요|주십시오|바랍니다|하십시오|마세요|됩니다)[\s.!]*$/; // 알리는 글
const LATER = /\s(?=\d{1,2}\s?일(?:\s?\([월화수목금토일]\))?\s*[:,]?\s*(?:(?:오전|오후|새벽|아침|낮|저녁|밤)\s*)?(?:\d{1,2}\s?(?::|시(?!간))|[012]\d[0-5]\d(?!\d)))/; // '김보기 1일 08:57 출근'
const MARK = /^\s*(?:[-–•·*▶▷■□◆◇●○☆★※]+\s*(?=\d)|[[(<【](?=\d{1,2}\s?일(?:\s*\([월화수목금토일]\))?\s*[\])>】]))/; // '- 1일 김보기', '[1일]'
// 줄에서 날짜를 떼어 낸다. { day, text }
function takeDate(given) {
  const line = given.replace(MARK, '');
  const at = [FIRST, DATE, LATER].map((x, i) => (x.test(line) ? line.search(x) + Number(i === 2) : -1)).find(i => i >= 0) ?? -1;
  if (at >= 0 && dateIn(line.slice(at), true)) {
    const [tail] = line.slice(at).match(DATE) ?? line.slice(at).match(FIRST);
    const rest = line.slice(at + tail.length).replace(/^\.(?=\s)/, '');
    const week = rest.match(WEEK);
    return { day: `${tail}${week ? `(${week[1]})` : ''}`, text: `${line.slice(0, at)} ${week ? rest.slice(week[0].length) : rest}`.trim() };
  }
  const [week] = line.match(WEEK) ?? [];
  return week && weekOnly(week.trim()) && week.trim() !== line.trim() ? { day: week.trim(), text: line.slice(week.length).trim() } : { day: '', text: line };
}
// 시각 앞이나 뒤의 글에서 이름. who 는 '김보기(1001)', used 는 이름과 번호로 쓴 조각들. 없으면 null
const named = memo();
function nameIn(text) {
  let found = named.get(text);
  if (found === undefined) {
    found = searchName(text);
    named.size > 50000 && named.clear();
    named.set(text, found);
  }
  return found;
}
const AROUND = /^(?:오전|오후|새벽|아침|저녁|익일|부터|까지|[출퇴]근|[입퇴]실|[AP]M)$/i; // 시각에 딸린 말
function searchName(text) {
  const parts = partsOf(text.replace(/^[^\dA-Za-z가-힣([]+/, ''));
  if (parts) {
    const isCode = parts.id && (text.includes(`(${parts.id})`) || (parts.id.length > 2 && text.indexOf(parts.id) < text.indexOf(parts.used.find(x => x !== parts.id)))); // '조여름 1658 ~ 익일 01:08' 의 1658 은 번호가 아니다
    return { who: isCode ? `${parts.name}(${parts.id})` : parts.name, used: parts.used.filter(x => isCode || x !== parts.id) };
  }
  const token = text.match(/^[^\dA-Za-z가-힣]*([A-Z][A-Z'.-]+(?: [A-Z][A-Z'.-]*){1,5})(?=\s|\]|$)/)?.[1] ?? text.split(/[\s,:/|[\](){}<>·-]+/).filter(x => x.length > 1 && !AROUND.test(x)).slice(0, 3).find(nameLike);
  return token ? { who: nameOf(token), used: [token] } : null;
}
const without = (text, used) => used.reduce((t, x) => t.replace(x, ' '), text).replace(/[[(]\s*[\])]/g, ' ').replace(/^\s*(?:\d{1,3}\s?[.)]\s+)?[[\](){}:,./-]*\s*/, '').trim();
// '12/1 0857 김보기 출근' 의 0857. 이름마다 늘 같은 수는 번호이고, 줄마다 다르면 시각이다
const LONE = /(^|[^\d./-])([012]\d)([0-5]\d)(?![\d./-])/;
const isLone = text => LONE.test(text) && SIDE.test(text) && !/\d\s?[:;시]/.test(text) && text.match(/\d+/g).length === 1;
// 표가 아니라 글인가: 줄마다 칸이 하나뿐이거나, 한 칸에 시각과 다른 말이 함께 들었다
function isMixed(v) {
  const { day, text } = typeof v === 'string' && TIME.test(v) ? takeDate(v) : { day: '', text: '' };
  return Boolean(text) && ((Boolean(day) && isWhole(text)) || Boolean(nameIn(text.slice(0, Math.max(0, text.search(TIME))) || text.replace(/[\d:~-]+/g, ' '))));
}
function isProse(rows) {
  const list = rows.map(filled).filter(x => x.length);
  return list.length > 0 && list.filter(x => x.length === 1 || x.some(isMixed) || (x.length === 2 && (isMixed(x.join(' ')) || isLone(takeDate(x.join(' ')).text)))).length >= list.length * 0.6; // '2026년 12월 1일 오전 8:57, 김보기 : 출근'
}
// 전화번호와 계좌번호는 날짜나 시각으로 읽지 않는다
const DATED = /^(?:19|20)\d\d-\d{1,2}-\d{1,2}$|^20\d{10}(?:\d\d)?$|^20\d{6}-\d{3,4}$/;
const bare = text => (text.length < 10 ? text : text.replace(/\d[\d-]{8,}\d/g, x => (DATED.test(x) ? x : ' ')));

// '김보기 1일 17-22, 3일 17-22' 처럼 한 줄에 여러 날을 적은 것은 날마다 끊는다
const NEXT_DAY = /(?:[\s,;·]|\s\/)\s*(?=(?:\d{1,2}\s?월\s?)?\d{1,2}\s?일(?!\S*시)|\d{1,2}\/\d{1,2}(?![\d/:])|20\d\d\s?[-./]\s?\d{1,2}\s?[-./]\s?\d{1,2}(?!\d))/g;
function daysApart(line) {
  if (!/\d\s?일|\d\/\d|\d[-.]\s?\d{1,2}[-.]\s?\d/.test(line)) {
    return [line];
  }
  const parts = [];
  let from = 0;
  for (const { index } of line.matchAll(NEXT_DAY)) {
    const part = line.slice(from, index).trim();
    if (!/[~\-월년]\s*$/.test(part) && (takeDate(part).day || (!parts.length && nameIn(part)))) { // 맨 앞의 이름은 따로 떼어 그 뒤 날들의 주인으로 삼는다
      parts.push(part);
      from = index + 1;
    }
  }
  parts.push(line.slice(from).trim());
  const isGood = parts.length > 1 && parts.map(takeDate).every((x, i) => (x.day ? isWhole(x.text) || wordIn(x.text) : !i && (parts.length > 2 || !takeDate(line).day)));
  return isGood ? parts : [line];
}
// isLone 인 글들의 수가 이름마다 달라지면 시각이다
function areClocks(texts) {
  const mine = new Map();
  texts.filter(isLone).forEach((x) => {
    const who = nameIn(x.replace(LONE, ' '))?.who ?? '';
    mine.has(who) || mine.set(who, new Set());
    mine.get(who).add(x.match(LONE)[0]);
  });
  return mine.size > 0 && [...mine.values()].filter(x => x.size > 1).length * 2 >= mine.size;
}
// 줄을 { r, day, before, after, text, at } 로. at 은 글에서 시각이 나온 자리
function piecesOf(rows) {
  const pieces = [];
  rows.forEach((row, r) => {
    const cells = filled(row).map(v => bare(cellText(v)));
    const isApart = cells.filter(x => TIME.test(x) && /[가-힣A-Za-z]{2}/.test(x)).length > 1; // '김보기 9-18, 이하늘 10-19'
    (isApart ? cells : [cells.join(' ')]).flatMap(daysApart).forEach((given) => {
      const [, numbered] = given.match(/^\s*\d{1,3}\s?[.)]\s*([가-힣]{2,4}|[A-Z]{2,})(?=\s)/) ?? []; // '3) 박구름 12/1 휴무'
      const line = nameLike(numbered) ? given.slice(given.indexOf(numbered)) : given;
      if (line && line.length < 300) {
        pieces.push({ r, line, ...takeDate(line) });
      }
    });
  });
  const isPacked = areClocks(pieces.map(x => x.text));
  pieces.forEach((x) => {
    x.text = isPacked && isLone(x.text) ? x.text.replace(LONE, '$1$2:$3') : x.text;
    x.at = x.text.search(TIME);
    const [before, after] = x.at < 0 ? [x.text, ''] : [x.text.slice(0, x.at), x.text.slice(x.at).replace(/[\d:~-]+/g, ' ')];
    Object.assign(x, { before: nameIn(before), after: nameIn(after) });
  });
  return pieces;
}
// '김보기 1001 0857 1804' 처럼 이름 뒤에 늘 같은 번호가 오는 글이면 사람마다의 번호. 사람마다 달라야 번호다
function codesIn(pieces) {
  const codes = new Map();
  let [lines, odd] = [0, 0]; // odd: 뒤의 시각보다 커서 시각일 수 없는 것
  for (const { before, at, text } of pieces) {
    const [, code, rest] = before && at >= 0 ? without(text, before.used).match(/^([A-Za-z]{0,3}-?\d{2,8})\s+([^\s~-].*)$/) ?? [] : [];
    if (code && count(rest) === 2) {
      codes.set(before.who, codes.has(before.who) && codes.get(before.who) !== code ? '' : code);
      lines += 1;
      odd += Number(!(Number(code) < Number(rest.match(/\d[\d:]*/)[0].replace(/:/g, ''))));
    }
  }
  const all = [...codes.values()];
  const isSteady = lines >= all.length * 2 || odd * 2 > lines;
  return isSteady && all.length > 1 && all.every(Boolean) && new Set(all).size === all.length ? codes : new Map();
}
const LESS = /^\s*(?:휴게|휴식|쉬는|쉰|점심|외출)\s*(?:시간)?\s*[:：]?\s*\d/; // '휴게: 60분'
export function cutLines({ rows, ...sheet }) {
  const pieces = isProse(rows) ? piecesOf(rows) : [];
  const [front, back] = ['before', 'after'].map(k => pieces.filter(x => x.at >= 0 && x[k]).map(x => x[k].who));
  const alone = pieces.filter(x => x.at < 0 && !x.day && x.before).length; // 이름만 적힌 줄. 그 아래 줄들의 주인일 수 있다
  const side = back.length > front.length * 2 && (!alone || (alone * 4 < back.length && new Set(back).size * 2 <= back.length)) ? 'after' : 'before'; // 이름을 시각 뒤에 적은 글도 있다
  const codes = side === 'before' ? codesIn(pieces) : new Map();
  const [made, titles] = [[], []];
  const periods = new Map(pieces.map(x => [x, periodOf(x)]));
  const isApart = [...periods.values()].filter(x => x?.y && !x.from).length > 1; // 달을 적은 줄이 여럿이면 그 아래의 '1일' 은 그 달의 것이다
  let [who, day, last, month] = ['', '', null, ''];
  const start = (x, text) => made.push(last = { r: x.r, who, day, text });
  let named = 0; // '출근: 09:00' 처럼 이름표로 여는 줄의 수
  for (const x of pieces) {
    if (last?.text && !x.day && LESS.test(x.line)) {
      last.text += ` ${x.line.replace(/[:：]/, ' ')}`;
      continue;
    }
    const lead = labelOf(x.line.split(/[:：]/)[0])?.role;
    named += Number(Boolean(lead));
    if (!x.day && ['told', 'sum'].includes(lead)) { // '근무시간: 9:00'
      continue;
    }
    const period = periods.get(x);
    const isTitle = !x.day && x.at < 0 && ((labelOf(x.line) && !wordIn(x.line)) || isLabels(x.line.split(/\s+/)));
    if (period || isTitle || NOTICE.test(x.line) || (x.at >= 0 && isNotice(x.line)) || isTallied(x.line)) {
      if (period) {
        titles.push(x);
        who = x.day || !x.before ? who : x.before.who; // '[김보기] 2026년 12월'
        month = isApart && !period.from ? `${period.y}-${period.m}-` : '';
      }
      last = lead === 'word' ? last : null;
      continue;
    }
    const name = x[side];
    const code = codes.get(name?.who);
    const plain = name ? without(x.text, name.used) : x.text;
    const rest = code && plain.startsWith(code) ? plain.slice(code.length).trim() : plain;
    who = code ? `${name.who}(${code})` : name?.who ?? who;
    day = x.day ? `${/^\d{1,2}\s?[일(]/.test(x.day) ? month : ''}${x.day}`.replace(/^(\d{4}-\d+-\d+)\s?일/, '$1') : day;
    if (x.at < 0 && !wordIn(rest)) { // 이름이나 날짜만 적힌 줄은 다음 줄들의 머리다
      const isHead = Boolean(name || x.day);
      isHead ? start(x, '') : last = null;
      (!isHead || (!x.day && hintIn(x.line).m)) && titles.push(x); // '윤가을 12월 근무' 의 달은 아래 날들의 달이다
    }
    else if (!x.day && !name && last && !(isWhole(last.text) && x.at >= 0)) { // 날짜, 출근, 퇴근이 한 줄씩 떨어진 것
      last.text = `${last.text} ${rest}`.trim();
    }
    else {
      start(x, rest);
    }
  }
  const body = made.filter(x => x.text);
  if (body.every(x => !x.who)) { // 이름이 맨 끝에 있는 글
    const below = [...new Set(made.map(x => x.who).filter(Boolean))];
    const owner = pieces.map(x => signed(x.line)).find(Boolean) ?? (below.length === 1 ? below[0] : '');
    body.forEach(x => (x.who = owner));
  }
  if (!body.some(x => x.day && /\d/.test(x.text)) || body.filter(x => TIME.test(x.text)).length < (pieces.length - named) * 0.2) {
    return null;
  }
  const isPunch = body.filter(x => TIME.test(x.text) && isSingle(x.text)).length > body.length * 0.6;
  const first = body.some(x => x.who) ? '이름' : '번호';
  const head = isPunch ? [first, '날짜', '시각', '구분'] : [first, '날짜', '출퇴근'];
  const lines = body.map(x => [x.who, x.day, ...(isPunch ? [clockOf(x.text), sideIn(x.text)] : [tail(x.text)])]);
  return { sheet: fresh(sheet, [...titles.map(x => [x.line]), head, ...lines]), at: [...titles.map(x => x.r), body[0].r, ...body.map(x => x.r)] };
}
// 셈한 것을 적은 줄: '합계 155시간', '일한 날 19일 모두 155시간 5분'
function isTallied(line) {
  const parts = line.trim().split(/\s+/).slice(0, 3);
  return parts.some((x, i) => isSum(parts.slice(0, i + 1).join('')));
}
// 기간만 적은 줄이면 그 해와 달: '2026-12 근무 확인' 의 2026-12 는 시각이 아니다
function periodOf({ line, day, text }) {
  const isTimed = /\d:\d/.test(line) || (day && !UNTIL.test(text)); // '12/1 김보기 7시부터 16시까지'
  const hint = isTimed ? {} : hintIn(line);
  return hint.from || (!day && hint.y > 0 && hint.m > 0) ? hint : null;
}
// 보낸 사람: '김보기 드림', '홀 알바 김보기입니다'
function signed(line) {
  const [, name] = line.match(/(?:^|\s)([가-힣]{2,4})\s*(?:드림|올림|배상)[\s.!~]*$/) ?? line.match(/(?:^|\s)([가-힣]{3,4})(?:입니다|이에요|예요)[\s.!~]*$/) ?? [];
  return nameLike(name) ? name : '';
}
function count(text) {
  const x = timesIn(text, true);
  return x.times.length + x.spans.length * 2;
}
function isWhole(text) {
  return count(text) > 1;
}
function isSingle(text) {
  const x = timesIn(text, true);
  return x.times.length === 1 && !x.spans.length && x.len === null;
}
function clockOf(text) {
  return text.match(/(?:(?:오전|오후|새벽|아침|낮|저녁|밤|익일|[AP]M)\s*)*\d{1,2}\s?(?:[:;]\s?\d{2}(?::\d{2})?(?:\s?[AP]M)?|시(?:\s?\d{1,2}\s?분|\s?반)?)(?:\s?쯤|\s?경)?/i)?.[0] ?? text;
}
// 시각 뒤에 이름표 없이 붙은 수: 60 은 쉰 분, 1 은 쉰 시간이다
function tail(text) {
  const [, before, n] = text.match(/^(.*[\d시분반)M])\s+(\d{1,3}(?:\.\d)?)\s*$/i) ?? [];
  const size = Number(n);
  return n && isWhole(before) && ((size >= 10 && size <= 240 && size % 5 === 0) || (size > 0 && size <= 3)) ? text.replace(/(\d{1,3}(?:\.\d)?)\s*$/, size >= 10 ? '휴게 $1분' : '휴게 $1시간') : text;
}
