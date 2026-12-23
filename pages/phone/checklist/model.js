// 점검표의 자료와 셈. 화면과 그림은 여기서 나온 것만 쓴다
import { date, isDay, korean, moveDay, moveMonth, parts, weekday } from '../core/day.js';
import { newId } from '../core/id.js';
import { isTime } from '../core/time.js';
import { GROUPS, KINDS } from './samples.js';
import { TRADES, tradeOf } from './trades.js';

export { GROUPS, KINDS, TRADES, newId };
export { dayWord } from '../core/day.js';

export const MAX = { shop: 30, name: 30, place: 40, lead: 30, item: 40, unit: 6, who: 20, say: 100, memo: 200 };
export const MANY = { items: 20 };
export const OFTEN = {
  day: ['하루 한 번', '한 달이 표 한 장에 나옵니다.'],
  many: ['하루 여러 번', '점검할 때마다 한 줄씩 늘어납니다.'],
  some: ['주나 달마다', '가끔 하는 점검입니다. 한 해가 표 하나에 모입니다.'],
};
export const LOOKS = {
  grid: ['달력처럼', '점검할 것이 세로로, 날짜가 가로로 놓인 눕힌 A4입니다.'],
  lines: ['한 줄씩', '날마다 한 줄씩 적는 표입니다. 비고 칸이 넓습니다.'],
};

// shop: 가게 이름, foot: 맨 아래의 작은 글씨
// lists: { id, name, place 어디(어느 기계)의 것인지, lead 맡은 사람, often: OFTEN 의 이름, look: LOOKS 의 이름,
//          items: [{ id 이 점검표 안의 번호, name, unit 숫자로 적으면 그 단위(○×로 적으면 null), low, high 정한 범위(없으면 null), since 나중에 더한 날(처음부터 있었으면 빈 글), gone 뺀 것 }] }
//          뺀 것도 지난 표에는 나와야 해서 지우지 않고 gone 으로 둔다
// runs: { id, list, day, at 시각, who, marks: { 점검할 것의 id: 'o' 이상 없음 | 'x' 이상 있음 | 숫자 }, says: { id: 어떻게 했는지 }, memo, wrote 마지막으로 적거나 고친 날 }
export const empty = () => ({ shop: '', foot: true, lists: [], runs: [] });
export const newItem = (id, item = '') => ({ id: String(id), name: '', unit: null, low: null, high: null, since: '', gone: false, ...typeof item === 'string' ? { name: item } : item });
export const nextId = items => String(Math.max(0, ...items.map(({ id }) => Number(id))) + 1);
// trade: 업종에 맞춘 것(trades.js). 오픈, 마감, 무인 가게에만 있다
export function newList(key, trade) {
  const { often, look } = KINDS[key];
  const { name, items } = tradeOf(key, trade) ?? KINDS[key];
  return { id: newId(), name, place: '', lead: '', often, look: look ?? (often === 'day' ? 'grid' : 'lines'), items: items.map((item, i) => newItem(i + 1, item)) };
}

// ---- 숫자로 적는 것
export const isNumber = ({ unit }) => unit !== null;
const isFigure = x => typeof x === 'number' && Number.isFinite(x);
// '-18', '−18.5', '3.5℃' 를 숫자로. 숫자가 아니면 NaN
export function readFigure(text) {
  const plain = text.trim().replace(/^[−–—]/, '-').replace(/\s|℃|도$/g, '');
  return /^-?\d{1,5}(?:\.\d{1,2})?$/.test(plain) ? Number(plain) : Number.NaN;
}
export function rangeText({ unit, low, high }) {
  return low === null
    ? high === null ? '' : `${high}${unit} 이하`
    : high === null ? `${low}${unit} 이상` : `${low}~${high}${unit}`;
}
export const isOut = ({ low, high }, mark) => isFigure(mark) && ((low !== null && mark < low) || (high !== null && mark > high));
export const isBad = (item, mark) => mark === 'x' || isOut(item, mark);
export const markText = ({ unit }, mark) => (isFigure(mark) ? `${mark}${unit}` : { o: '○', x: '×' }[mark] ?? '');

// ---- 한 번 점검한 것
export const alive = ({ items }) => items.filter(({ gone }) => !gone);
// 이상이 있는 것들: [{ item, say 어떻게 했는지 }]
export const problems = ({ items }, { marks, says }) => items.filter(item => isBad(item, marks[item.id])).map(item => ({ item, say: says[item.id] ?? '' }));
// 그날 볼 것: 지금 점검할 것 가운데 그날 벌써 있던 것과, 그날 본 것. 나중에 더한 것 때문에 지난 점검이 '안 본 것 있음' 이 되면 안 된다
export const dueOf = ({ items }, { day, marks }) => items.filter(({ id, gone, since }) => marks[id] !== undefined || (!gone && since <= day));
export const unseen = (list, run) => dueOf(list, run).filter(({ id }) => run.marks[id] === undefined);
export function stateText(list, run) {
  const [bad, left] = [problems(list, run).length, unseen(list, run).length];
  return [bad ? `이상 ${bad}개` : '이상 없음', left > 0 && `안 본 것 ${left}개`].filter(Boolean).join(', ');
}
// '바닥 물기: 닦았습니다', '냉장고 2 12.5℃: 문을 닫았습니다'
const problemText = ({ marks }, { item, say }) => [item.name, isFigure(marks[item.id]) && ` ${markText(item, marks[item.id])}`, say && `: ${say}`].filter(Boolean).join('');
// 그날이 지난 다음에 적거나 고쳤으면 언제인지 표에 남긴다
export const isLate = ({ day, wrote }) => wrote > day;
export const lateText = run => (isLate(run) ? `${korean(run.wrote)}에 적거나 고침` : '');
// 비고 칸에 적을 것
export const noteLines = (list, run) => [...problems(list, run).map(one => problemText(run, one)), run.memo, lateText(run)].filter(Boolean);
export const dayText = day => `${korean(day)} ${weekday(day)}요일`;

// 사장님이나 단체방에 보낼 글
export function reportText(list, run, shop) {
  const [due, left] = [dueOf(list, run), unseen(list, run)];
  return [
    [shop && `[${shop}]`, list.name, list.place && `(${list.place})`].filter(Boolean).join(' '),
    `${[dayText(run.day), run.at].filter(Boolean).join(' ')}, ${run.who}`,
    `${left.length ? `${due.length}개 가운데 ${due.length - left.length}개를 보았습니다.` : `${due.length}개를 모두 보았습니다.`} ${problems(list, run).length ? '이상 있는 것:' : '이상 없습니다.'}`,
    ...problems(list, run).map(one => `× ${problemText(run, one)}`),
    ...due.filter(item => isFigure(run.marks[item.id]) && !isBad(item, run.marks[item.id])).map(item => `${item.name} ${markText(item, run.marks[item.id])}`),
    left.length > 0 && `안 본 것: ${left.map(({ name }) => name).join(', ')}`,
    run.memo,
  ].filter(Boolean).join('\n');
}

// ---- 표 한 장에 모이는 동안: 한 달('2026-12')이나 한 해('2026')
export const spanOf = ({ often }, day) => day.slice(0, often === 'some' ? 4 : 7);
export const moveSpan = (span, n) => (span.length > 4 ? moveMonth(span, n) : String(Number(span) + n));
export function spanText(span) {
  const [y, m] = parts(span);
  return m ? `${y}년 ${m}월` : `${y}년`;
}
export function daysOf(month) {
  const [y, m] = parts(month);
  return Array.from({ length: parts(date(y, m + 1, 0))[2] }, (_, i) => date(y, m, i + 1));
}
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byTime = (a, b) => compare(a.day, b.day) || compare(a.at, b.at);
export const runsOf = ({ runs }, id, span = '') => runs.filter(({ list, day }) => list === id && day.startsWith(span)).sort(byTime);
export const lastOf = (data, id) => runsOf(data, id).pop();
// 표에 나올 것: 지금 있는 것과, 뺐지만 그동안 점검한 적이 있는 것
export const itemsOf = ({ items }, runs) => items.filter(({ id, gone }) => !gone || runs.some(({ marks }) => marks[id] !== undefined));
// 하루에 두 번 점검한 날이 있으면 달력처럼 놓을 수 없다
export const canGrid = ({ often }, runs) => often === 'day' && runs.every(({ day }, i) => day !== runs[i - 1]?.day);
export const lookOf = (list, runs) => (list.look === 'grid' && canGrid(list, runs) ? 'grid' : 'lines');

// ---- 새벽. 밤 12시를 넘겨 닫는 가게의 닫는 일은 전날 것이다
export const DAWN = '06:00';
export const shopDay = (day, time) => (time < DAWN ? moveDay(day, -1) : day);
function isNight(data, list) {
  const last = lastOf(data, list.id);
  return last ? last.at < DAWN || last.at >= '18:00' : /닫|마감/.test(list.name);
}
// 지금 점검하면 어느 날 것인지
export function dayFor(data, list, day, time) {
  const before = shopDay(day, time);
  return list.often === 'day' && before !== day && isNight(data, list) && !runsOf(data, list.id, before).length ? before : day;
}

// 목록에 적을 지금 상태. day: 지금 점검하면 어느 날 것인지, run: 하루 한 번인데 그날 벌써 한 것, bad: 마지막 점검에 이상이 있었는지
export function stateNow(data, list, now, time) {
  const day = dayFor(data, list, now, time);
  const runs = runsOf(data, list.id, day);
  const last = runs[runs.length - 1] ?? (list.often === 'some' ? lastOf(data, list.id) : undefined);
  const [word, yet] = day === now ? ['오늘', '오늘은'] : [korean(day), `${korean(day)} 것은`];
  const result = last && `${[last.at, last.who].filter(Boolean).join(' ')}, ${stateText(list, last)}`;
  return {
    day,
    run: list.often === 'day' ? runs[0] : undefined,
    bad: Boolean(last && problems(list, last).length),
    text: !last
      ? `${list.often === 'some' ? '' : `${yet} `}아직 점검하지 않았습니다`
      : list.often === 'many' ? `${word} ${runs.length}번, 마지막 ${result}` : `${last.day === day ? word : korean(last.day)} ${result}`,
  };
}

// 이름을 적는 칸 아래에 놓을 것. 이 점검표를 한 사람부터
export function knownNames(data, list) {
  const names = runs => [...runs].sort(byTime).reverse().map(({ who }) => who);
  return [...new Set([...names(data.runs.filter(run => run.list === list.id)), list.lead, ...names(data.runs)])].filter(Boolean);
}

// ---- 저장된 것이나 파일에서 읽은 것을 맞는 꼴로 고친다. 빠진 것은 처음 값으로 채우고, 날이나 점검표를 모르는 것은 뺀다
export function clean(raw) {
  const text = (x, most) => (typeof x === 'string' ? x.slice(0, most) : '');
  const many = x => (Array.isArray(x) ? x.filter(y => y && typeof y === 'object') : []);
  const one = (x, of, other) => (Object.keys(of).includes(x) ? x : other);
  const id = x => (typeof x === 'string' && x ? x : newId());
  const figure = x => (isFigure(x) ? x : null);
  const lists = many(raw.lists).map((list) => {
    const often = one(list.often, OFTEN, 'day');
    return {
      id: id(list.id),
      name: text(list.name, MAX.name),
      place: text(list.place, MAX.place),
      lead: text(list.lead, MAX.lead),
      often,
      look: often === 'day' ? one(list.look, LOOKS, 'grid') : 'lines',
      items: many(list.items)
        .filter((item, i, all) => /^\d{1,6}$/.test(item.id) && all.findIndex(other => other.id === item.id) === i)
        .map(item => ({ id: item.id, name: text(item.name, MAX.item), unit: typeof item.unit === 'string' ? text(item.unit, MAX.unit) : null, low: figure(item.low), high: figure(item.high), since: isDay(item.since) ? item.since : '', gone: item.gone === true })),
    };
  });
  const found = new Map(lists.map(list => [list.id, list]));
  return {
    shop: text(raw.shop, MAX.shop),
    foot: raw.foot !== false,
    lists,
    runs: many(raw.runs).filter(({ list, day }) => found.has(list) && isDay(day)).map((run) => {
      const [marks, says] = [Object(run.marks), Object(run.says)];
      const { items } = found.get(run.list);
      const ok = item => (isNumber(item) ? isFigure(marks[item.id]) : ['o', 'x'].includes(marks[item.id]));
      return {
        id: id(run.id),
        list: run.list,
        day: run.day,
        at: typeof run.at === 'string' && isTime(run.at) ? run.at : '',
        who: text(run.who, MAX.who),
        marks: Object.fromEntries(items.filter(ok).map(item => [item.id, marks[item.id]])),
        says: Object.fromEntries(items.map(item => [item.id, text(says[item.id], MAX.say)]).filter(([, say]) => say)),
        memo: text(run.memo, MAX.memo),
        wrote: isDay(run.wrote) ? run.wrote : run.day,
      };
    }),
  };
}
