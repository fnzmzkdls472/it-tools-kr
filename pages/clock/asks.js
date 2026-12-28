// 파일만 보고는 알 수 없는 것을 묻는다. 짐작을 미리 골라 두고, 바꾸면 다시 읽는다
import { h } from '../phone/core/ui.js';
import { WEEK, brief, comma, short } from './words.js';

const option = (value, words, now) => h('option', { value, selected: String(value) === String(now) }, words);
export const picker = (ctx, key, label, options, now, onpick, more = {}) => h('select', { 'data-key': key, 'aria-label': label, 'onchange': event => onpick(event.target.value), ...more }, ...options.map(([value, words]) => option(value, words, now)));
const quoted = (list, n = 4) => list.slice(0, n).map(x => `‘${short(String(x), 16)}’`).join(', ');

// 하나를 고르는 물음. options: [[값, 말, 덧붙임], …]
export function choice(ctx, { key, title, hint, options, now, onpick }) {
  return h('fieldset.n-ask', h('legend', title), hint && h('p.v-small', hint), ...options.map(([value, words, more]) => h('label.s-one', h('input', {
    'type': 'radio',
    'name': `ask-${key}`,
    'value': String(value),
    'checked': String(now) === String(value),
    'data-key': `ask${key}|${value}`,
    'onchange': () => onpick(value),
  }), h('span', words, more && h('small', more)))));
}

const ROLES = [['name', '이름'], ['id', '사번'], ['dept', '부서'], ['date', '날짜'], ['time', '찍힌 시각'], ['mode', '출근·퇴근 구분'], ['in', '출근 시각'], ['out', '퇴근 시각'], ['break', '쉰 시간'], ['rest', '쉰 시각'], ['away', '외출'], ['told', '파일이 셈한 근무시간'], ['plan', '정해진 시각'], ['fixed', '고친 시각'], ['skip', '읽지 않기']];
const MODES = [['in', '출근'], ['out', '퇴근'], ['away', '외출'], ['back', '돌아옴'], ['skip', '세지 않기']];

// 몇 시쯤 찍힌 것인지. 가장 많은 시각과 그 둘레
function often(hours) {
  const best = hours.indexOf(Math.max(...hours));
  return hours[best] ? `주로 ${best}시쯤` : '';
}
function columnRow(ctx, table, { col, label, samples = [], role, guess }) {
  const now = ctx.answers.columns?.[table]?.[col] ?? role ?? guess ?? 'skip';
  const name = [label && `‘${short(label, 18)}’`, samples.length > 0 && quoted(samples, 2)].filter(Boolean).join(' ') || `${col + 1}번째 칸`;
  return h('label.n-pick.n-col', h('span', name), picker(ctx, `col${table}|${col}`, `${label || `${col + 1}번째 칸`}에 적힌 것`, ROLES, now, value => ctx.answer('columns', { ...ctx.answers.columns, [table]: { ...ctx.answers.columns?.[table], [col]: value } })));
}

const ASKS = {
  month: (ctx, { need, guess }) => {
    const [year, month] = guess.split('-').map(Number);
    const set = (y, m) => ctx.answer('month', `${y}-${String(m).padStart(2, '0')}`);
    return h('fieldset.n-ask', h('legend', need === 'year' ? '몇 년 기록인가요?' : '몇 월 기록인가요?'), h('p.v-small', '파일에 적혀 있지 않아 짐작했습니다.'), h('div.n-two',
      picker(ctx, 'askyear', '몇 년', [year - 2, year - 1, year, year + 1].map(y => [y, `${y}년`]), year, y => set(y, month)),
      picker(ctx, 'askmonth', '몇 월', Array.from({ length: 12 }, (_, i) => [i + 1, `${i + 1}월`]), month, m => set(year, m))));
  },
  modes: (ctx, { values, guess = {} }) => h('fieldset.n-ask', h('legend', '무엇을 출근으로 볼까요?'), h('p.v-small', '출근인지 퇴근인지가 숫자나 모르는 말로 적혀 있어 시각을 보고 짐작했습니다.'), ...values.map(({ value, count, hours, guess: own }) => h('label.n-pick.n-col', h('span', `‘${short(String(value), 16)}’`, h('small', [`${comma(count)}번`, often(hours)].filter(Boolean).join(', '))), picker(ctx, `mode${value}`, `${value}의 뜻`, MODES, ctx.answers.modes?.[value] ?? own ?? guess[value] ?? 'skip', role => ctx.answer('modes', { ...Object.fromEntries(values.map(x => [x.value, ctx.answers.modes?.[x.value] ?? x.guess ?? guess[x.value] ?? 'skip'])), [value]: role }))))),
  ends: (ctx, { days, guess }) => choice(ctx, {
    key: 'ends',
    title: '여러 번 찍힌 날은 어떻게 볼까요?',
    hint: `출근인지 퇴근인지 적혀 있지 않습니다. 하루에 세 번 넘게 찍힌 날이 ${comma(days)}일 있습니다.`,
    options: [['ends', '처음 찍힌 것이 출근, 마지막이 퇴근'], ['pairs', '찍힌 차례대로 둘씩 짝', '나갔다 들어온 사이는 일한 시간에서 빠집니다']],
    now: guess,
    onpick: value => ctx.answer('ends', value),
  }),
  turn: (ctx, { guess }) => h('fieldset.n-ask', h('legend', '새벽에 찍힌 것은 어느 날의 것인가요?'), h('label.n-pick.n-col', h('span', '이 시각까지는 전날의 퇴근으로 봅니다'), picker(ctx, 'askturn', '하루가 바뀌는 시각', Array.from({ length: 19 }, (_, i) => [i * 60, i ? `${i > 12 ? `오후 ${i - 12}` : i === 12 ? '낮 12' : `새벽·오전 ${i}`}시` : '밤 12시']), guess, value => ctx.answer('turn', Number(value))))),
  pair: (ctx, { key, options, guess, label }) => choice(ctx, { key, title: '어느 시각으로 셀까요?', hint: label ? `‘${short(label, 24)}’에 출근과 퇴근이 여러 가지로 적혀 있습니다.` : '출근과 퇴근이 여러 가지로 적혀 있습니다.', options: options.map(x => [x.value, x.label, `${comma(x.count)}일`]), now: guess, onpick: value => ctx.answer(key, value) }),
  fixed: (ctx, { key, count, guess }) => choice(ctx, { key, title: '고친 시각이 따로 적힌 날이 있습니다', hint: `${comma(count)}일입니다.`, options: [['true', '고친 시각으로 세기'], ['false', '처음 찍힌 시각으로 세기']], now: guess, onpick: value => ctx.answer(key, value === 'true') }),
  tables: (ctx, { options, guess }) => h('fieldset.n-ask', h('legend', '어느 표를 셀까요?'), ...options.map(({ value, label, people, days }) => h('label.s-one', h('input', {
    'type': 'checkbox',
    'checked': guess.includes(value),
    'data-key': `table${value}`,
    'onchange': event => ctx.answer('tables', event.target.checked ? [...guess, value] : guess.filter(x => x !== value)),
  }), h('span', short(label, 40), h('small', `${comma(people)}명, ${comma(days)}일`))))),
  hidden: (ctx, { count, guess, names = [] }) => choice(ctx, { key: 'hidden', title: `파일에서 숨기거나 거른 줄이 ${comma(count)}개 있습니다`, hint: names.length ? quoted(names) : '', options: [['true', '함께 세기'], ['false', '빼고 세기']], now: guess, onpick: value => ctx.answer('hidden', value === 'true') }),
  zero: (ctx, { count, guess }) => choice(ctx, { key: 'zero', title: '0:00은 무슨 뜻인가요?', hint: `${comma(count)}번 나옵니다.`, options: [['none', '찍힌 것이 없다는 뜻'], ['midnight', '밤 12시']], now: guess, onpick: value => ctx.answer('zero', value) }),
  unit: (ctx, { samples, guess }) => choice(ctx, { key: 'unit', title: '쉰 시간은 몇 시간인가요, 몇 분인가요?', hint: `${quoted(samples)}처럼 적혀 있습니다.`, options: [['hour', '시간'], ['min', '분']], now: guess, onpick: value => ctx.answer('unit', value) }),
  dot: (ctx, { samples, guess }) => choice(ctx, { key: 'dot', title: `${quoted(samples, 1)}은 몇 시인가요?`, options: [['clock', '점 뒤가 분', '9.35는 9시 35분'], ['tenth', '점 뒤가 소수', '9.5는 9시 30분']], now: guess, onpick: value => ctx.answer('dot', value) }),
  noon: (ctx, { samples, guess }) => choice(ctx, { key: 'noon', title: `${quoted(samples, 2)}에 오전과 오후가 없습니다`, options: [['work', '오전부터 저녁까지로 보기', '9-6은 오전 9시부터 저녁 6시'], ['as', '적힌 숫자 그대로 보기', '9-6은 오전 9시부터 다음 날 아침 6시']], now: guess, onpick: value => ctx.answer('noon', value) }),
  same: (ctx, { key, depts = [], guess }) => choice(ctx, { key, title: `‘${key.slice(5)}’ 님은 한 분인가요?`, hint: depts.length ? `${quoted(depts)}에 같은 이름이 있습니다.` : '같은 이름이 두 곳에 있습니다.', options: [['two', '이름이 같은 두 분'], ['one', '같은 분']], now: guess, onpick: value => ctx.answer(key, value) }),
  columns: (ctx, { table, list }) => h('fieldset.n-ask', h('legend', '어느 칸이 무엇인가요?'), h('p.v-small', '칸 이름이 없거나 처음 보는 말이라 짐작했습니다.'), ...list.map(x => columnRow(ctx, table, x))),
};

// 정말 갈리는 물음만 앞에 둔다. 확실한 짐작(sure)은 접어 두고, 틀렸을 때만 고치게 한다
export const asksPart = (ctx, sure) => ctx.book.asks.filter(x => Boolean(x.sure) === sure).map(x => ASKS[x.key.split(':')[0]]?.(ctx, x)).filter(Boolean);

// 읽은 칸의 뜻을 고치는 자리
export function columnsPart(ctx) {
  const tables = ctx.book.tables.filter(x => x.used).slice(0, 4).map(x => [x, ctx.book.columns.filter(y => y.table === x.id)]).filter(([, list]) => list.length);
  return tables.map(([table, list]) => h('div', tables.length > 1 && h('h4', short([table.sheet, table.title].filter(Boolean).join(' '), 40)), ...list.map(x => columnRow(ctx, table.id, x))));
}
export { WEEK, brief };
