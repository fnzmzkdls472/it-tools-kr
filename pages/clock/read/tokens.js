// 칸에 적힌 글을 왼쪽부터 시각, 물결, 이름표, 길이, 수, 말의 조각으로 자른다
import { dateIn } from './date.js';
import { decimal, minutes, packed } from './digits.js';
import { OCLOCK } from './glance.js';

const DAY = 1440;
const HALF = '오전|오후|새벽|아침|정오|낮|점심|저녁|밤|심야|[ap]\\.?m\\.?(?![a-z])';
const NEXT = '익일(?:\\s*(?:새벽|오전)(?!\\s*\\d))?|다음\\s*날|이튿날|담날|명일|d?\\s*\\+\\s*1\\s*(?:일|day)?(?![\\d:])|익(?=\\)|\\s*\\d)|next\\s*day';
// 왼쪽부터 읽으며 뜻이 있는 조각을 찾는다. 앞엣것부터 견준다
const TOKEN = new RegExp([
  `(?<date>\\d{1,2}[-/]\\d{1,2}[-/](?:19|20)\\d\\d|(?:19|20)\\d\\d\\s?[-./년]\\s?\\d{1,2}\\s?[-./월]\\s?\\d{1,2}(?!\\d)\\s?일?(?:\\s?\\([월화수목금토일]\\))?|(?:19|20)\\d{6}(?!\\d)|(?:'?[2-4]\\d\\s?[-./년]\\s?)?\\d{1,2}\\s?[-./월]\\s?\\d{1,2}\\s?일?(?:\\s?\\([월화수목금토일]\\))?(?=\\s+(?:${HALF})?\\s*\\d{1,2}\\s?[:시]))`,
  '(?<phone>0\\d{1,2}-?\\d{3,4}-?\\d{4}(?!\\d)|\\d{2,6}-\\d{2,6}-\\d{4,})',
  '(?<long>\\d{3,}):(?<longer>\\d{2})(?::\\d{2})?',
  `(?:(?<half>${HALF})\\s*)?(?<h>\\d{1,2})\\s?[:;]\\s?(?<m>\\d{2}|\\d(?!\\d))(?::\\d{2}(?:\\.\\d+)?)?(?:[ \\t]*(?<tail>[ap](?:\\.?m\\.?)?)(?![a-z]))?`,
  `(?:(?<half2>${HALF})\\s*)?(?<h2>\\d{1,2})\\s*${OCLOCK}(?:\\s*(?<m2>\\d{1,2})\\s*분|(?<m3>[0-5]\\d)(?![\\d시:~-])|\\s+(?<m4>[3-5]\\d)(?![\\d시:~-])|\\s*(?<thirty>반))?`,
  '(?<h5>1?\\d)(?<tail5>\\s?[ap]\\.?m\\.?|[ap])(?![a-z가-힣\\d])', // '9am', '9 AM', '9a'
  `(?<half3>${HALF})\\s*(?<h3>1?\\d|2[0-4])(?![\\d.:시]|\\s*(?:분|시간|h|m))`,
  '(?<noon>정오|자정)',
  '(?<hours>\\d+(?:\\.\\d+)?)\\s*(?:시간|h(?:ou)?rs?(?![a-z])|h(?![a-z]))\\s*(?:(?<and>\\d{1,2})\\s*(?:분|m(?:in)?(?![a-z]))|(?<more>반))?',
  '(?<mins>\\d{1,4})\\s*(?:분(?!기)|min(?:ute)?s?(?![a-z]))',
  `(?<next>\\(?\\s*(?:${NEXT})\\s*\\)?)`,
  '(?<prev>\\(?\\s*(?:전일|전날)\\s*\\)?)',
  '(?<night>\\(\\s*야(?:간)?\\s*\\))',
  '(?<about>\\s*(?:쯤|경(?![가-힣])|즈음|정도|조금|넘어서?|지나서?|약(?=\\s*\\d)|무렵|이후|이전|전후))',
  '(?<name>휴게\\s*(?:시간)?|휴(?=\\s*\\d)|휴식\\s*(?:시간)?|점심\\s*(?:시간)?|식사\\s*(?:시간)?|쉬는\\s*시간|쉼(?=\\s*\\d)|break|외출|출근|퇴근|입실|퇴실|[출퇴](?=\\s*[:：]?\\s*\\d)|지각|조퇴|조기퇴근|연장|야근|야간|잔업|총\\s*(?:근무|시간)?|실?\\s?(?:근무|근로)\\s?시간|합계?|(?:in|out)(?![a-z]))',
  '(?<sep>\\s*(?:~|-+|부터|에서|to(?![a-z]))\\s*)',
  '(?<split>[\\n,/|·&]+)',
  '(?<lost>\\?+)',
  '(?<count>\\d+(?:\\.\\d+)?\\s*(?:명|건|회|개|원|%|점)(?![가-힣]))',
  '(?<num>\\d+(?:\\.\\d+)?)',
].join('|'), 'gi');
const LABEL = { 휴: 'rest', 휴게: 'rest', 휴식: 'rest', 점심: 'rest', 식사: 'rest', 쉬는: 'rest', 쉼: 'rest', break: 'rest', 외출: 'gone', 출근: 'in', 입실: 'in', in: 'in', 퇴근: 'out', 퇴실: 'out', out: 'out', 출: 'in', 퇴: 'out', 총: 'sum', 총근: 'sum', 총시: 'sum', 근무: 'sum', 근로: 'sum', 실근: 'sum', 합: 'sum', 합계: 'sum' };
const labelled = text => LABEL[text.replace(/\s.*|시간/g, '').toLowerCase()] ?? LABEL[text.slice(0, 2)] ?? 'other';

// '출근이요~', '출근~ 09:00' 의 물결은 구간이 아니다
function isChatty(text, { 0: mark, index }, list) {
  const [before, after] = [text.slice(0, index), text.slice(index + mark.length)];
  const isSaid = /[요다함음임][!.]*~*$/.test(before);
  return (isSaid || /[출퇴]근[!.]*~*$/.test(before)) && (!/\d/.test(after) || ((isSaid || /\s$/.test(mark)) && !list.some(x => x.kind === 'time')));
}
export function tokens(text, loose, dots) {
  const list = [];
  let [from, ahead, on] = [0, 0, null]; // ahead: 앞에 적힌 익일(1)이나 전일(-1), on: 앞에 적힌 날짜
  const word = (part) => {
    /[^\s()[\]{}<>*]/.test(part) && list.push({ kind: 'word', text: part.trim() });
    const last = list[list.length - 1];
    /\*/.test(part) && last?.kind === 'time' && (last.star = true);
  };
  const isAside = text.includes('(') ? i => text.lastIndexOf('(', i) > text.lastIndexOf(')', i) : () => false; // '18:04 (18:00)' 의 뒤엣것
  const push = (t, more = {}) => {
    t < 2880 ? list.push({ kind: 'time', t: ahead > 0 && t < DAY ? t + DAY : ahead < 0 ? t - DAY : t, next: ahead > 0, on, half: false, star: false, aside: isAside(from - 1), ...more }) : list.push({ kind: 'word', text: String(t) });
    [ahead, on] = [0, null];
  };
  for (const x of text.matchAll(TOKEN)) {
    const g = x.groups;
    if (g.name && /[가-힣a-z]/i.test(text[x.index - 1] ?? '')) { // '정상출퇴근' 속의 '퇴근' 은 이름표가 아니다
      continue;
    }
    word(text.slice(from, x.index));
    from = x.index + x[0].length;
    if (g.h !== undefined) {
      const half = g.half ?? g.tail ?? '';
      Number(g.m) < 60 && Number(g.h) < 48 ? push(minutes(Number(g.h), Number(g.m), half), { half: Boolean(half), dawn: half === '새벽', h12: !half && Number(g.h) <= 12 && g.h[0] !== '0' }) : list.push({ kind: 'lost', text: x[0] });
    }
    else if (g.h2 !== undefined) {
      push(minutes(Number(g.h2), g.thirty ? 30 : Number(g.m2 ?? g.m3 ?? g.m4 ?? 0), g.half2 ?? ''), { half: Boolean(g.half2), dawn: g.half2 === '새벽', h12: !g.half2 && Number(g.h2) > 0 && Number(g.h2) <= 12 });
    }
    else if (g.h5 !== undefined) {
      push(minutes(Number(g.h5), 0, g.tail5.trim()), { half: true });
    }
    else if (g.h3 !== undefined) {
      push(minutes(Number(g.h3), 0, g.half3), { half: true, dawn: g.half3 === '새벽' });
    }
    else if (g.noon) {
      push(g.noon === '정오' ? 720 : DAY, { half: true });
    }
    else if (g.long !== undefined) {
      list.push({ kind: 'length', n: Number(g.long) * 60 + Number(g.longer), text: x[0] });
    }
    else if (g.hours !== undefined) {
      list.push({ kind: 'length', n: Math.round(Number(g.hours) * 60) + (g.more ? 30 : Number(g.and ?? 0)), text: x[0] });
    }
    else if (g.mins !== undefined) {
      list.push({ kind: 'length', n: Number(g.mins), text: x[0] });
    }
    else if (g.next || g.prev) {
      const last = list[list.length - 1];
      const step = g.next ? 1 : -1;
      const inside = /^\s*\(/.test(x[0]) || !/^\s*\(?\s*(?:오전|새벽|아침)?\s*\d/.test(text.slice(from)); // 괄호 안이면 앞 시각의 것
      if (last?.kind === 'time' && inside) {
        last.next ||= step > 0;
        last.t += step > 0 && last.t >= DAY ? 0 : step * DAY;
      }
      else {
        ahead = step;
      }
    }
    else if (g.count !== undefined) {
      list.push({ kind: 'word', text: g.count });
    }
    else if (g.date !== undefined && dateIn(g.date, true)) {
      on = dateIn(g.date, true);
    }
    else if (g.num !== undefined || /^\d{1,2}\.\d\d$/.test(g.date?.trim())) { // '16.59' 는 날짜일 수 없다
      const text = (g.num ?? g.date).trim();
      list.push({ kind: 'num', n: Number(text), text });
    }
    else if (g.sep && isChatty(text, x, list)) {
      continue;
    }
    else if (!g.night) {
      const kind = g.lost && /\d/.test(text[x.index - 1] ?? '') ? 'about' : ['about', 'name', 'sep', 'split', 'lost', 'date', 'phone'].find(k => g[k] !== undefined); // '18:7?' 은 적은 사람도 모르는 것이다
      list.push(kind === 'name' ? { kind: 'label', label: labelled(x[0]), text: x[0] } : { kind: { date: 'word', phone: 'skip' }[kind] ?? kind, text: x[0] });
    }
  }
  word(text.slice(from));
  // '0855-1805', '9-18', '9시~18' 처럼 물결 곁의 수, '0900 1800' 처럼 나란한 네 자리 수는 시각이다
  const isPacked = x => x?.kind === 'num' && /^\d{3,4}$/.test(x.text) && !Number.isNaN(packed(x.text));
  const beside = (i, step) => (list[i + step]?.kind === 'split' ? list[i + step * 2] : list[i + step]); // 줄을 바꾸어 적은 것도 나란한 것이다
  const isDotted = x => x?.kind === 'num' && /^(?:0\d|1[4-9]|2\d)\.[0-5]\d$/.test(x.text);
  const isPair = loose && [x => x.kind === 'time', x => isPacked(x) || isDotted(x)].every(test => list.filter(test).length === 1); // '2201 06:57(+1)', '16.59 00:02' 처럼 한쪽만 다르게 쓴 것
  const isEdge = x => x?.kind === 'label' && /^(?:in|out)$/.test(x.label);
  const step = list.filter(x => isPacked(x) || isEdge(x)).slice(-1)[0]?.kind === 'num' ? -1 : 1; // '출근 0857 퇴근 1804' 는 이름표가 앞에, '0857 출근 1804 퇴근' 은 뒤에 있다
  const isSided = list.map((x, i) => loose && isPacked(x) && isEdge(list[i + step]) && !list.some(y => y.kind === 'time'));
  const isRun = list.map((x, i) => loose && (isPacked(x) || (isPair && isDotted(x))) && [beside(i, -1), beside(i, 1)].some(y => (isPacked(y) && x.text.length + y.text.length > 6) || (isPair && y?.kind === 'time')));
  const packs = list.map(isPacked);
  list.forEach((x, i) => {
    const near = isRun[i] || [list[i - 1], list[i + 1]].some(y => y?.kind === 'sep');
    if (x.kind === 'num' && (isSided[i] || (near && list[i - 1]?.kind !== 'label'))) {
      const pack = /^\d{3,4}$/.test(x.text) ? packed(x.text) : Number.NaN;
      const hour = isRun[i] && isDotted(x) ? decimal(x.n, true) : loose || [list[i - 2], list[i + 2]].some(y => y?.kind === 'time') ? decimal(x.n, dots) : Number.NaN;
      const isPast = x.n > 24 && x.n < 60 && Number.isInteger(x.n) && (packs[i - 2] || packs[i + 2]); // '1402~27' 의 27 은 0시 27분이다
      const t = isPast ? x.n : Number.isNaN(pack) ? hour : pack;
      Number.isNaN(t) || (list[i] = { kind: 'time', t, next: false, half: false, star: false, h12: Number.isNaN(pack) && x.n <= 12, dot: /\.\d/.test(x.text) ? x.text : '' });
    }
  });
  return list;
}
