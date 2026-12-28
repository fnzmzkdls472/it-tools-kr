// 센 것을 엑셀 파일과 복사할 글로. 시간은 소수로 적는다(8시간 30분은 8.5). 급여대장에서 곱하기 쉽다
import { weekday } from '../phone/core/day.js';
import { serial } from '../phone/core/xlsx.js';
import { inBatches, write } from '../rescue/grid.js';
import { widths } from '../ship/out.js';
import { LOOK, clockOf, dayNote, hours, noteText, ruleLines } from './words.js';

const FORM = { day: 'yyyy-mm-dd', time: 'hh:mm', hour: '#,##0.00', span: '[h]:mm', count: '#,##0', text: '' };
// 임금명세서 도구와 무료 급여대장이 알아듣는 이름이다. 바꾸지 않는다
const SUMS = [['근로일수', 'count', x => x.came], ['근로시간수', 'hour', x => hours(x.worked)], ['연장근로시간', 'hour', x => hours(x.over)], ['야간근로시간', 'hour', x => hours(x.night)], ['휴일근로시간', 'hour', x => hours(x.off8)], ['휴일 8시간 초과 시간', 'hour', x => hours(x.offMore)]];

// 맨 윗줄이 제목인 시트 하나. heads: [[제목, 꼴], …]
function sheet(name, heads, rows) {
  const shown = rows.slice(0, 200).map(cells => cells.map((x, i) => (heads[i][1] === 'day' ? '2026-12-03' : heads[i][1] === 'time' ? '09:00' : heads[i][1] === 'span' ? '216:51' : x)));
  const wide = widths([heads.map(x => x[0]), ...shown]);
  const all = [heads.map(x => x[0]), ...rows];
  return { name, head: 0, paper: true, count: all.length, batches: inBatches(all), columns: heads.map(([, kind], i) => ({ type: kind === 'text' ? 'text' : 'number', form: FORM[kind], wide: Math.min(48, wide[i]) })) };
}

const first = x => x.read.shifts.length ? x.read.shifts[0].in : null;
const last = x => x.read.shifts.length ? x.read.shifts[x.read.shifts.length - 1].out : null;
const time = n => (n === null ? '' : n % 1440 / 1440);

// 하루 한 줄. 이 차례는 바꾸지 않는다: 이 표를 받아 쓰는 엑셀이 있다.
// 하루에 두 번 나온 날은 사이의 시간도 쉰 시간에 넣어, 퇴근에서 출근과 쉰 시간을 빼면 일한 시간이 된다
export function dayRows(people) {
  return people.flatMap(({ name, id, dept, shown }) => shown.filter(x => x.state !== 'none').map((x) => {
    const [a, b] = [first(x), last(x)];
    const counted = x.state === 'ok' && !x.look;
    const outside = x.early + x.late;
    const rest = counted ? b - a - outside - x.worked : '';
    const note = [x.look && LOOK[x.look], ...dayNote(x), a !== null && a >= 1440 && '자정 뒤 출근', b !== null && b >= 1440 && '다음 날 퇴근'].filter(Boolean).join(', ');
    const numbers = x.look || !['ok', 'only'].includes(x.state) ? ['', '', '', '', '', ''] : [x.worked, x.over8, x.over40, x.night, x.off8, x.offMore].map(hours);
    return [serial(x.date), weekday(x.date), name, id, dept, time(a), time(b), rest, ...numbers, outside || '', note, x.read.raw];
  }));
}
const DAYS = [['날짜', 'day'], ['요일', 'text'], ['이름', 'text'], ['사번', 'text'], ['부서', 'text'], ['출근', 'time'], ['퇴근', 'time'], ['쉰 시간(분)', 'count'], ['일한 시간', 'hour'], ['하루 기준을 넘은 시간', 'hour'], ['한 주 기준을 넘은 시간', 'hour'], ['밤 10시~아침 6시', 'hour'], ['휴일 8시간까지', 'hour'], ['휴일 8시간 넘은 시간', 'hour'], ['정한 시각 밖(분)', 'count'], ['덧붙인 말', 'text'], ['원래 기록', 'text']];

export function sheets({ now, book, rules, has, holidays }) {
  const { people } = now;
  const many = people.flatMap(({ name, id, weeks }) => weeks.filter(x => x.worked > 0 && x.until >= now.span.from && x.from <= now.span.until)
    .map(x => [name, id, serial(x.from), serial(x.until), x.came, hours(x.worked), hours(x.over), hours(x.all), x.look || '']));
  const doubts = now.troubles.map(({ key, date, what, day }) => {
    const { name, id } = people.find(x => x.key === key);
    return [name, id, serial(date), weekday(date), LOOK[what], day.look ? '세지 않음' : '세었음', day.read.raw];
  });
  const lines = [...ruleLines(rules, { has, holidays }), ['날마다 시트의 쉰 시간', '두 번 나온 날의 사이와 외출도 넣었음. 퇴근에서 출근과 쉰 시간을 빼면 일한 시간이 됨'], ['더한 날', `${now.span.from} ~ ${now.span.until}`], ...book.notes.map(x => ['읽으면서', noteText(x)]).filter(x => x[1]), ...book.tables.filter(x => !x.used && x.why).map(x => ['세지 않은 표', `${[x.sheet, x.title].filter(Boolean).join(' ')} (${x.why})`]), ['알림', '시간만 센 것입니다. 1주 52시간을 볼 때는 하루 기준과 상관없이, 그 주에 일한 시간을 휴일까지 모두 더해 40시간을 넘은 시간을 봅니다(‘주마다’ 시트).']];
  return [
    sheet('사람마다', [['이름', 'text'], ['사번', 'text'], ['부서', 'text'], ...SUMS.map(x => x.slice(0, 2)), ['뺀 쉬는 시간', 'hour'], ['아직 세지 않은 날', 'count'], ['일한 시간(시:분)', 'span']], people.map(({ name, id, dept, sum }) => [name, id, dept, ...SUMS.map(x => x[2](sum)), hours(sum.rest), sum.look || '', sum.worked / 1440])),
    sheet('날마다', DAYS, dayRows(people)),
    sheet('주마다', [['이름', 'text'], ['사번', 'text'], ['한 주의 첫날', 'day'], ['마지막 날', 'day'], ['나온 날', 'count'], ['일한 시간', 'hour'], ['연장에 넣은 한 주 넘은 시간', 'hour'], ['휴일까지 모두 더해 한 주 기준을 넘은 시간', 'hour'], ['아직 세지 않은 날', 'count']], many),
    ...doubts.length ? [sheet('확인할 곳', [['이름', 'text'], ['사번', 'text'], ['날짜', 'day'], ['요일', 'text'], ['무엇', 'text'], ['세었는지', 'text'], ['원래 기록', 'text']], doubts)] : [],
    { ...sheet('세는 규칙', [['무엇', 'text'], ['어떻게', 'text']], lines), calm: true },
  ];
}
export const file = async all => ({ parts: await write(sheets(all)) });

const rowsText = rows => rows.map(x => x.map(y => String(y ?? '').replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\r\n');
// 엑셀에 그대로 붙일 표
export const peopleText = people => rowsText([['이름', ...SUMS.map(x => x[0])], ...people.map(({ label, sum }) => [label, ...SUMS.map(x => x[2](sum))])]);
// 무료 급여대장 엑셀('적는 곳')의 차례: 이름, 일한 날, 일한 시간, 시간급, 연장, 야간, 휴일.
// 시간급은 시급을 받는 분만 적는다. 연장과 휴일은 저마다 칸이 있으므로 그것을 뺀 시간이다
export function ledgerText(lines, hourly) {
  return rowsText(lines.map(({ name, person }) => {
    if (!person) {
      return [name, '', '', '', '', '', ''];
    }
    const { key, label, sum } = person;
    const off = sum.off8 + sum.offMore;
    return [name || label, sum.came, hours(sum.worked), hourly.has(key) ? hours(sum.worked - sum.over - off) : '', ...[sum.over, sum.night, off].map(n => (n ? hours(n) : ''))];
  }));
}
export { clockOf };
