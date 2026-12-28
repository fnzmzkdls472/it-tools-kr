// 일한 날과 시간을 적은 칸. 시간인지 날인지 분인지는 제목, 묶음, 제목 아래의 단위, 칸에 적힌 글과 값을 함께 보고 안다
import { comma } from '../phone/core/money.js';
import { hours, rateIn, won, writtenUnit } from './amount.js';
import { bare, countOf, flat, groupOf, isTail, labelOf, spaced, unitIn, unitsOf, withoutUnit } from './labels.js';

export const MOST = 744; // 한 달은 744시간이다. 이보다 크면 시간이 아니라 분이거나 돈이다
const SAMPLE = 60; // 분으로 적은 것인지 곱해 볼 때 보는 사람
const TIMES = [1, 1.5, 2, 0.5, 2.5];

// ---- 적을 말
// '12.5시간'. 소수 두 자리로 떨어지지 않는 것은 '12시간 20분' 으로 적는다. 12.33시간이라고 적으면 곱한 값이 금액과 어긋나 보인다
export function timeText(n) {
  const [cents, minutes] = [n * 100, n * 60];
  const isPlain = Math.abs(cents - Math.round(cents)) < 0.001;
  if (isPlain || Math.abs(minutes - Math.round(minutes)) > 0.03) {
    return `${comma(Number(n.toFixed(isPlain ? 2 : 4)))}시간`;
  }
  const [h, m] = [Math.floor(Math.round(minutes) / 60), Math.round(minutes) % 60];
  return [h && `${comma(h)}시간`, m && `${m}분`].filter(Boolean).join(' ');
}
export const countText = (n, unit) => unit === '시간' ? timeText(n) : `${comma(Number(n.toFixed(2)))}${unit}`;

// 일한 날과 시간 한 토막. '연장근로시간 12' → '연장근로 12시간'. 시간인지 날인지 모르면 '휴일 8' 까지만 적는다
export function sayWork(x, unit = countOf(x)) {
  const name = withoutUnit(x.label);
  const short = unit === '시간' ? name.replace(/\s*총?(?:시간|시간수|시수)(\(\d+\))?$/, '$1').trim() : name; // '연장시간(2)' 는 '연장(2)'
  return `${short || (unit === '시간' ? '일한 시간' : '일한 날')} ${countText(x.n, unit)}`;
}

// ---- 칸의 단위
const isPlain = x => typeof x === 'number' || /^[\d,.]+$/.test(flat(x));
const inMinutes = ({ text, groups = [] }) => unitIn(text) === '분' || bare(text) === '분' || groups.some(x => unitIn(x) === '분');
// 60으로 나누는 곳은 여기 한 곳뿐이다. '연장(분)' 칸이라도 '12:30' 이나 '750분' 이라고 적은 것은 이미 시간으로 읽혔다
export function countAt({ minute }, x) {
  const n = hours(x) || 0;
  return minute && isPlain(x) ? n / 60 : n;
}

// '근무시간 | 분', '연장시간 | 연장분' 처럼 시간과 분을 두 칸에 나누어 적은 것의 뒤 칸
function isRest(x, last, list) {
  const name = flat(x.text);
  if (!last || last.minute || last.unit !== '시간' || !name.endsWith('분') || !list.length || list.some(n => n >= 60 || !Number.isInteger(n))) {
    return false;
  }
  const over = y => (y.groups ?? []).map(flat).join('/');
  return over(x) === over(last) && (name === '분' || name.slice(0, -1) === flat(last.text).replace(/시간?$/, ''));
}

// 제목은 '근무시간' 인데 분으로 적은 칸. 60으로 나누어 시급과 곱해야만 금액이 되면 분이다
function isHidden(i, columns, people) {
  const [rates, pays] = [['rate'], ['earn', 'either']].map(kinds => columns.map((x, k) => k).filter(k => kinds.includes(columns[k].kind)));
  const some = people.slice(0, SAMPLE).filter(({ cells }) => hours(cells[i]) > 0 && rates.some(k => rateIn(cells[k]) > 0));
  const isMade = ({ cells }, n) => rates.some(k => pays.some(p => TIMES.some(by => Math.abs(n * rateIn(cells[k]) * by - won(cells[p])) <= 10)));
  return some.length > 0 && some.every(x => isPlain(x.cells[i]) && Number.isInteger(hours(x.cells[i])) && isMade(x, hours(x.cells[i]) / 60) && !isMade(x, hours(x.cells[i])));
}

// 시간의 이름이 적힌 칸이 어느 돈의 것인지: '급여' 아래의 '근무시간', '연장수당' 아래의 '연장시간' 이나 '(시간)', '주휴수당 시간'
export function payOf({ text, groups = [] }) {
  const [near, own] = [spaced(groups[groups.length - 1]), spaced(text).replace(/ ?시간$/, '')];
  const isPay = x => labelOf(x)?.kind === 'earn';
  const isOver = near && (isPay(near) || flat(near) === flat(own) || (labelOf(near)?.kind === 'either' && groupOf(near) !== 'work'));
  const name = isOver ? near : isPay(own) ? own : '';
  return name ? { called: name, key: labelOf(name)?.key ?? 'other' } : undefined;
}

// 이름이 같은 칸이 둘이면('평일' 과 '휴일' 아래의 '연장시간') 앞에 묶음 이름을 붙여 가른다
function overs(columns) {
  const name = ({ text, groups = [] }) => flat(isTail(text) && groups.length ? groups[groups.length - 1] : text);
  const twins = x => columns.filter(y => y.kind === x.kind && !y.rest && name(y) === name(x));
  return columns.map((x) => {
    const some = ['work', 'rate'].includes(x.kind) && !x.called && !x.rest && x.text ? twins(x) : [];
    const own = (x.groups ?? []).filter(y => flat(y) !== name(x));
    const over = some.length > 1 ? own.reverse().find(y => !some.every(z => (z.groups ?? []).some(g => flat(g) === flat(y)))) : undefined;
    return over ? { ...x, over } : x;
  });
}

// '평일' 아래의 '연장시간' → '평일 연장시간'. 이름에 벌써 들어 있으면 두 번 붙이지 않는다
export const under = (over, name) => over && !flat(name).startsWith(flat(over)) ? `${over} ${name}` : name;

// columns 에 단위를 적어 준다. unit 적을 말, vague 시간인지 날인지 모름, minute 분으로 적은 칸, rest 앞 칸의 분, more 그 분이 적힌 칸
export function settleWork(given, people) {
  const columns = [...given];
  columns.forEach((x, i) => {
    if (x.kind !== 'work' && (x.kind || !flat(x.text).endsWith('분'))) {
      return;
    }
    const cells = people.map(p => p.cells[i]).filter(y => hours(y) > 0);
    const at = columns.slice(0, i).map((y, k) => k).filter(k => columns[k].o === x.o).pop(); // 같은 줄의 바로 앞 칸
    if (isRest(x, columns[at], cells.map(hours))) {
      columns[i] = { ...x, kind: 'work', key: columns[at].key, unit: '시간', rest: true };
      columns[at] = { ...columns[at], more: i };
      return;
    }
    if (x.kind !== 'work') {
      return;
    }
    if (['출근', '출력'].includes(bare(x.text)) && cells.some(y => /:/.test(y))) { // 일한 날이 아니라 출근한 시각이다
      columns[i] = { ...x, kind: 'skip', key: '' };
      return;
    }
    const written = Array.from(new Set(cells.map(writtenUnit)));
    if (written.length === 1 && written[0]) {
      columns[i] = { ...x, key: x.key === 'days' && written[0] === '시간' ? 'hours' : x.key, unit: written[0] };
      return;
    }
    const list = cells.filter(isPlain).map(hours);
    const most = list.reduce((a, b) => Math.max(a, b), 0);
    const says = unitsOf({ key: x.key, label: x.text, groups: x.groups, n: list.find(n => n > 31 || n % 0.25) ?? list.find(n => !Number.isInteger(n)) ?? list[0] });
    const minute = says.unit === '시간' && (inMinutes(x) || isHidden(i, columns, people));
    if (most > (minute ? MOST * 60 : MOST)) {
      columns[i] = { ...x, ...(payOf(x) ? { kind: 'earn', soft: true, ...payOf(x) } : { kind: undefined, key: undefined }) }; // 시간일 수 없는 값. 무슨 돈인지 적혀 있지 않으면 모르는 칸으로 두고 합계로 가린다
      return;
    }
    columns[i] = { ...x, key: x.key === 'days' && says.unit === '시간' ? 'hours' : x.key, unit: says.unit, ...(says.vague ? { vague: true } : {}), ...(minute ? { minute } : {}) };
  });
  return overs(columns);
}

// 한 사람이 일한 날과 시간. at: 볼 칸들, nameOf: 칸의 이름
export function worked(columns, cells, at, nameOf) {
  return at.filter(i => !columns[i].rest).map((i) => {
    const { label: given, key, unit, vague, over, more, groups } = columns[i]; // label 은 이름이 같은 칸을 가르려고 앞에서 벌써 붙인 이름
    const own = writtenUnit(cells[i]) || unit; // '2일' 이라고 적었으면 그것을 따른다
    const n = countAt(columns[i], cells[i]) + (more === undefined ? 0 : (hours(cells[more]) || 0) / 60);
    const name = nameOf({ ...columns[i], label: undefined });
    const label = given ?? under(over, name);
    return { label, key, n: Number(n.toFixed(4)), i, groups, ...(own === undefined ? {} : { unit: own }), ...(vague && own === unit ? { vague } : {}), ...(over ? { over } : {}), ...(label === name ? {} : { name }) };
  }).filter(x => x.n);
}
