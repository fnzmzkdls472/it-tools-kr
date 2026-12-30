// 세는 규칙을 고르는 자리. 쉬는 시간과 휴일은 앞에 두고, 나머지는 접어 둔다
import { full, weekday } from '../phone/core/day.js';
import { HOLIDAYS } from '../phone/core/holidays.js';
import { button, h } from '../phone/core/ui.js';
import { picker } from './asks.js';
import { KNOWN, isOff } from './count.js';
import { daysBetween } from './desk.js';
import { WEEK, clock, comma, dated, long } from './words.js';

const range = (from, until, step) => Array.from({ length: Math.floor((until - from) / step) + 1 }, (_, i) => from + i * step);
const read = text => (/^\d\d?:\d\d$/.test(text) ? Number(text.split(':')[0]) * 60 + Number(text.split(':')[1]) : null);
function numberBox(ctx, key, label, value, onset) {
  return h('input.n-small', { 'type': 'text', 'inputMode': 'numeric', 'autocomplete': 'off', 'value': String(value), 'data-key': key, 'aria-label': label, 'onchange': event => /^\d{1,3}$/.test(event.target.value.trim()) && onset(Number(event.target.value)) });
}
function clockBox(ctx, key, label, value, onset) {
  return h('input.n-clock', { 'type': 'time', 'value': value === null ? '' : clock(value), 'data-key': key, 'aria-label': label, 'onchange': event => onset(read(event.target.value)) });
}

// 고른 규칙 아래에만 그 규칙의 칸을 편다
function restMore(ctx) {
  const { rules, set } = ctx;
  const { rest, steps, at, each } = rules;
  const put = (list, i, one) => list.map((x, j) => (j === i ? one : x));
  return {
    none: () => '',
    stay: () => h('div.n-rule', ...steps.map(([from, minus], i) => h('div.n-line2', h('span', '머문 시간이'), picker(ctx, `step${i}`, `${i + 1}번째 머문 시간`, range(60, 900, 30).map(n => [n, long(n)]), from, value => set({ steps: put(steps, i, [Number(value), minus]).sort((a, b) => a[0] - b[0]) })), h('span', '부터'), h('span.n-group', numberBox(ctx, `minus${i}`, `${i + 1}번째 뺄 분`, minus, n => set({ steps: put(steps, i, [from, n]) })), '분 빼기'), steps.length > 1 && button('button.s-link', '지우기', () => set({ steps: steps.filter((_, j) => j !== i) }), { 'data-key': `drop${i}` }))), steps.length < 5 && button('button.s-link', '한 줄 더하기', () => set({ steps: [...steps, [Math.min(900, steps[steps.length - 1][0] + 240), steps[steps.length - 1][1] + 30]] }), { 'data-key': 'stepmore' })),
    each: () => h('div.n-rule', h('div.n-line2', h('span', '하루에'), h('span.n-group', numberBox(ctx, 'each', '하루에 뺄 분', each, n => set({ each: n })), '분 빼기'))),
    clock: () => h('div.n-rule', ...at.map(([a, b], i) => h('div.n-line2', clockBox(ctx, `at${i}a`, `${i + 1}번째 쉬기 시작`, a, n => n !== null && set({ at: put(at, i, [n, b]) })), h('span', '부터'), clockBox(ctx, `at${i}b`, `${i + 1}번째 쉬기 끝`, b, n => n !== null && set({ at: put(at, i, [a, n]) })), h('span', '까지'), at.length > 1 && button('button.s-link', '지우기', () => set({ at: at.filter((_, j) => j !== i) }), { 'data-key': `atdrop${i}` }))), at.length < 5 && button('button.s-link', '한 줄 더하기', () => set({ at: [...at, [1080, 1110]] }), { 'data-key': 'atmore' })),
  }[rest]();
}
export function restPart(ctx) {
  const { rules, set, has, now, guess, touched } = ctx;
  const own = has && rules.file;
  const ways = [
    ['none', own ? '파일에 적힌 대로만 빼기' : '빼지 않기', ''],
    ['stay', '머문 시간에 따라 빼기', '오래 머문 날일수록 많이 뺍니다'],
    ['each', '날마다 똑같이 빼기', ''],
    ['clock', '정해진 시각에 빼기', '낮 12시부터 1시까지처럼'],
  ];
  const told = guess && !touched && guess.some.rest === rules.rest;
  return [
    h('h3', { id: 'rest', tabIndex: -1 }, '쉬는 시간은 어떻게 뺄까요?'),
    h('p.v-text', told
      ? `파일이 셈해 둔 근무시간과 ${guess.fit === guess.all ? `${comma(guess.all)}일 모두` : `${comma(guess.all)}일 가운데 ${comma(guess.fit)}일이`} 같아지는 방법을 골라 두었습니다.`
      : own ? '파일에 쉰 시간이 적힌 날은 적힌 대로 뺍니다. 적히지 않은 날만 고르시면 됩니다.' : '기록에 쉰 시간이 없습니다. 고르시기 전에는 빼지 않습니다.'),
    h('fieldset.n-ask', h('legend.sr', '쉬는 시간을 빼는 방법'), ...ways.map(([value, words, more]) => h('div', h('label.s-one', h('input', { 'type': 'radio', 'name': 'rest', value, 'checked': rules.rest === value, 'data-key': `rest${value}`, 'onchange': () => set({ rest: value }) }), h('span', words, more && h('small', more))), rules.rest === value && restMore(ctx)))),
    has && h('label.s-one', h('input', { 'type': 'checkbox', 'checked': !rules.file, 'data-key': 'restfile', 'onchange': event => set({ file: !event.target.checked }) }), h('span', '파일에 적힌 쉰 시간은 쓰지 않기')),
    now.ruled > 0 ? h('p.v-say', `쉰 것으로 보고 뺀 시간이 모두 ${long(now.ruled)}입니다. 쉬지 못한 날은 아래에서 그날의 쉰 시간을 0으로 고쳐 주세요.`) : !own && rules.rest === 'none' && h('p.v-say', '지금은 쉬는 시간을 빼지 않은 시간입니다.'),
    now.guessed > 0 && h('div.n-tell', h('p', `밤 시간이 든 근무 ${comma(now.guessed)}번은 언제 쉬었는지 몰라서, 밤 시간에서는 빼지 않았습니다.`), h('label.s-one', h('input', { 'type': 'checkbox', 'checked': rules.dark, 'data-key': 'dark', 'onchange': event => set({ dark: event.target.checked }) }), h('span', '밤 10시~아침 6시에 쉰 것으로 보고 밤 시간에서 빼기'))),
    !now.guessed && rules.dark && h('label.s-one', h('input', { 'type': 'checkbox', 'checked': true, 'data-key': 'dark', 'onchange': () => set({ dark: false }) }), h('span', '밤 10시~아침 6시에 쉰 것으로 보고 밤 시간에서 빼기')),
  ];
}

// 더하는 날 가운데 휴일로 셀 날들
export function daysOff({ rules, now }) {
  const { from, until } = now.span;
  const start = Date.parse(from);
  return Array.from({ length: Math.min(400, daysBetween(from, until)) }, (_, i) => new Date(start + i * 864e5).toISOString().slice(0, 10)).filter(day => isOff(day, rules));
}
// 휴일을 말로: 일요일, 공휴일, 하루씩 고른 날
export function offWords(rules) {
  const picked = Object.entries(rules.dates).filter(([, on]) => on).map(([day]) => dated(day));
  return [...rules.off.map(i => `${WEEK[i]}요일`), rules.red && '공휴일', ...picked].filter(Boolean);
}
export function offPart(ctx) {
  const { rules, set, now, book } = ctx;
  const { from, until } = now.span;
  const reds = Object.keys(HOLIDAYS).filter(day => day >= from && day <= until);
  const redWords = reds.length ? `공휴일(${reds.slice(0, 3).map(day => dated(day).replace(/ .$/, '')).join(', ')}${reds.length > 3 ? ' …' : ''})` : '공휴일';
  const list = daysOff(ctx);
  const own = Object.keys(rules.dates).filter(day => day >= from && day <= until).sort();
  const free = Array.from(new Set(book.people.flatMap(x => x.days.map(y => y.date)))).filter(day => day >= from && day <= until && !(day in rules.dates)).sort();
  const tick = (key, words, on, onset) => h('label.n-chip', h('input', { 'type': 'checkbox', 'checked': on, 'data-key': key, 'onchange': event => onset(event.target.checked) }), h('span', words));
  const came = reds.filter(day => !list.includes(day)).map(day => ({ day, people: now.people.filter(x => x.shown.some(y => y.date === day && y.read.shifts.length)).length })).filter(x => x.people);
  return [
    came.length > 0 && h('div.n-tell', h('p', `공휴일에 나온 날이 있습니다: ${came.slice(0, 4).map(x => `${dated(x.day)} ${comma(x.people)}명`).join(', ')}${came.length > 4 ? ' …' : ''}. 휴일로 세실 거면 눌러 주세요.`), button('button.s-link', '공휴일을 휴일로 세기', () => set({ red: true, dates: Object.fromEntries(Object.entries(rules.dates).filter(([day]) => !reds.includes(day))) }), { 'data-key': 'redday' })),
    h('details.n-fold', { open: ctx.unfold.has('off'), ontoggle: event => ctx.fold('off', event.target.open) }, h('summary', list.length ? `휴일로 센 날: ${offWords(rules).map(x => (x === '공휴일' && reds.length ? redWords : x)).join(', ')}` : '휴일로 셀 날 고르기'),
      h('p.v-text', '휴일에 일한 시간은 연장과 따로 적습니다. 가게에서 휴일로 정한 날을 고르세요. 고르지 않으면 휴일 칸은 비어 있습니다.'),
      h('div.n-chips', { 'role': 'group', 'aria-label': '휴일로 셀 요일' }, ...[1, 2, 3, 4, 5, 6, 0].map(i => tick(`off${i}`, WEEK[i], rules.off.includes(i), on => set({ off: on ? [...rules.off, i] : rules.off.filter(x => x !== i) }))), tick('red', redWords, rules.red, on => set({ red: on }))),
      rules.red && from < KNOWN && h('p.v-small', `${full(KNOWN)} 앞의 공휴일은 넣지 않았습니다. 아래에서 날짜를 골라 주세요.`),
      own.length > 0 && h('ul.n-own', ...own.map(day => h('li', h('span', `${dated(day)}${rules.dates[day] ? '' : ' (휴일 아님)'}`), button('button.s-link', '빼기', () => set({ dates: Object.fromEntries(Object.entries(rules.dates).filter(([x]) => x !== day)) }), { 'data-key': `own${day}` })))),
      free.length > 0 && h('label.n-pick.n-col', h('span', '날짜로 고르기'), h('select', { 'data-key': 'offday', 'onchange': event => event.target.value && set({ dates: { ...rules.dates, [event.target.value]: !isOff(event.target.value, rules) } }) }, h('option', { value: '' }, '고르기'), ...free.map(day => h('option', { value: day }, `${dated(day)}${isOff(day, rules) ? ' (휴일에서 빼기)' : ''}`)))),
      list.length > 0 && h('p.v-small', '쉬는 날이 사람마다 다르면 아래에서 그분의 그날을 눌러 바꾸세요.')),
    now.crossed > 0 && list.length > 0 && h('fieldset.n-ask', h('legend', `휴일과 평일을 걸친 밤 근무가 ${comma(now.crossed)}번 있습니다`), ...[[false, '근무를 시작한 날로 보기'], [true, '밤 12시에서 나누기']].map(([value, words]) => h('label.s-one', h('input', { 'type': 'radio', 'name': 'zero', 'checked': rules.zero === value, 'data-key': `zero${value}`, 'onchange': () => set({ zero: value }) }), h('span', words)))),
    now.sum.sway > 0 && h('fieldset.n-ask', h('legend', '휴일에 일한 시간도 한 주 40시간에 넣을까요?'), h('p.v-small', `넣고 안 넣고에 따라 다른 날의 연장이 모두 ${long(now.sum.sway)} 달라집니다.`), ...[[false, '넣기'], [true, '넣지 않고 따로']].map(([value, words]) => h('label.s-one', h('input', { 'type': 'radio', 'name': 'apart', 'checked': rules.apart === value, 'data-key': `apart${value}`, 'onchange': () => set({ apart: value }) }), h('span', words)))),
  ];
}

export function basisPart(ctx) {
  const { rules, set, now, pick } = ctx;
  const { months, span } = now;
  const custom = typeof pick === 'object';
  const spans = months.length > 1 && h('fieldset.n-ask', h('legend', '어느 날부터 어느 날까지 더할까요?'), picker(ctx, 'span', '더할 날', [['', '저절로 고르기'], ...months.map(x => [x.month, `${Number(x.month.slice(0, 4))}년 ${Number(x.month.slice(5))}월`]), ['all', '기록 모두'], ['own', '날짜 직접 고르기']], custom ? 'own' : pick, value => ctx.span(value === 'own' ? { ...span } : value)), custom && h('div.n-line2', h('input', { 'type': 'date', 'value': pick.from, 'data-key': 'spanfrom', 'aria-label': '처음 날', 'onchange': event => event.target.value && ctx.span({ ...pick, from: event.target.value }) }), h('span', '부터'), h('input', { 'type': 'date', 'value': pick.until, 'data-key': 'spanuntil', 'aria-label': '마지막 날', 'onchange': event => event.target.value && ctx.span({ ...pick, until: event.target.value }) }), h('span', '까지')), h('p.v-small', '그 밖의 날은 한 주를 세는 데만 씁니다.'));
  const line = (words, ...kids) => h('div.n-line2', h('span.n-word', words), ...kids);
  return [
    spans,
    h('details.n-fold', { open: ctx.unfold.has('basis'), ontoggle: event => ctx.fold('basis', event.target.open) }, h('summary', `하루 ${long(rules.day)}, 한 주 ${long(rules.week)}, ${WEEK[rules.start]}요일부터 세었습니다. 바꾸기`), h('p.v-small', '하루 기준을 넘은 시간에, 한 주 기준을 넘은 시간을 겹치지 않게 더해 연장으로 셉니다.'), line('하루 기준', picker(ctx, 'day', '하루 기준', range(240, 720, 30).map(n => [n, long(n)]), rules.day, value => set({ day: Number(value) }))), line('한 주 기준', picker(ctx, 'week', '한 주 기준', range(900, 3120, 60).map(n => [n, long(n)]), rules.week, value => set({ week: Number(value) }))), line('한 주의 첫날', picker(ctx, 'start', '한 주의 첫날', [1, 2, 3, 4, 5, 6, 0].map(i => [i, `${WEEK[i]}요일`]), rules.start, value => set({ start: Number(value) }))), h('div.n-gap', h('p', '정한 시각 밖은 세지 않으려면'), h('div.n-line2', clockBox(ctx, 'from', '이 시각부터', rules.from, n => set({ from: n })), h('span', '부터'), clockBox(ctx, 'until', '이 시각까지', rules.until, n => set({ until: n })), h('span', '까지만 세기'), (rules.from !== null || rules.until !== null) && button('button.s-link', '지우기', () => set({ from: null, until: null }), { 'data-key': 'clip' })), h('p.v-small', now.sum.early + now.sum.late > 0 ? `정한 시각 밖이라 세지 않은 시간이 모두 ${long(now.sum.early + now.sum.late)}입니다. 일을 시킨 시간이면 넣어 주세요.` : '비워 두면 찍힌 대로 1분씩 셉니다. 분을 자르거나 올리지 않습니다.')), months.length > 1 && h('label.s-one', h('input', { 'type': 'checkbox', 'checked': rules.late, 'data-key': 'late', 'onchange': event => set({ late: event.target.checked }) }), h('span', '달을 걸친 주의 연장은 그 주가 끝나는 달에 넣기'))),
    now.before && h('p.v-small', `첫 주에 든 ${now.before.from === now.before.until ? dated(now.before.from) : `${dated(now.before.from)}요일부터 ${dated(now.before.until)}`}요일의 기록이 없습니다. 그때 일했으면 한 주를 넘은 시간이 더 있을 수 있습니다.`),
  ];
}
export { weekday };
