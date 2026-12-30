// 읽은 것, 확인할 곳, 사람마다의 결과를 그린다. 파일에서 온 글은 모두 글자로만 넣는다
import { moveDay } from '../phone/core/day.js';
import { button, h } from '../phone/core/ui.js';
import { asksPart, columnsPart } from './asks.js';
import { shiftOf } from './desk.js';
import { LOOK, asking, brief, clock, clockOf, comma, dated, dayNote, hours, long, short } from './words.js';

const FEW = 5; // 먼저 보일 확인할 곳(사람)
const EACH = 5; // 한 사람에게서 먼저 보일 날
const SHOWN = 40; // 먼저 보일 사람
const text = n => (n === null || n === undefined ? '' : clock(n));
const timesOf = shifts => shifts.map(x => `${clockOf(x.in)} ~ ${clockOf(x.out)}`);
const minutesIn = value => (/^\d{1,4}$/.test(value.trim()) ? Number(value) : null);

// ---- 위: 누구의 언제 것을 읽었는지. 첫 사람의 사흘을 원래 글과 나란히 보인다
export function topPart({ book, now }) {
  const { people } = now;
  const { from, until } = now.span;
  const days = people.flatMap(x => x.shown.filter(y => y.read.shifts.length || y.state === 'only')).length;
  const span = `${dated(from)}요일부터 ${dated(until)}요일까지입니다.`;
  const who = people.length === 1 && people[0].name ? `${short(people[0].name)} 님의` : `${comma(people.length)}명의`;
  const first = people.find(x => x.shown.filter(y => y.state === 'ok').length > 2) ?? people[0];
  const seen = first.shown.filter(y => y.read.shifts.length && y.read.raw).slice(0, 3);
  return [
    h('h2', { tabIndex: -1 }, `${who} 기록을 읽었습니다`),
    h('p.v-text', `${book.firm ? `${short(book.firm)}, ` : ''}${span} ${people.length === 1 ? `${comma(days)}일 나왔습니다.` : `나온 날을 모두 더하면 ${comma(days)}일입니다.`}`),
    seen.length > 0 && h('div.n-seen', h('p.v-small', `${first.label ? `${short(first.label)} 님의` : '첫 분의'} 처음 며칠입니다. 원래 기록과 같은지 보세요.`), h('table.n-table', h('thead', h('tr', h('th', '날짜'), h('th', '파일에 적힌 것'), h('th', '이렇게 읽음'))), h('tbody', ...seen.map(y => h('tr', h('th', { scope: 'row' }, dated(y.date)), h('td', short(y.read.raw, 60)), h('td', h('b', ...timesOf(y.read.shifts).map(x => h('span.n-time', x))))))))),
  ];
}
// 아래의 어디로 갈지. 물음이 길어도 결과를 바로 볼 수 있게 한다
// 같은 쪽의 다른 자리로 가는 단추
export function go(words, id, key = `to${id}`) {
  return button('button.s-link', words, () => {
    const to = document.getElementById(id);
    to.focus({ preventScroll: true });
    to.scrollIntoView?.({ block: 'start' });
  }, { 'data-key': key });
}
export function jumpPart({ now }, hasPay) {
  return h('div.n-jumps', now.troubles.length > 0 && go(`확인할 곳 ${comma(now.troubles.length)}군데`, 'look'), go('사람마다 센 시간', 'people'), go('가져가기', 'give'), hasPay && go('급여 계산', 'pay'));
}
// 다르게 읽었을 때 고치는 자리. 평소에는 접어 둔다
export function fixPart(ctx) {
  const kids = [...asksPart(ctx, true), ...columnsPart(ctx)];
  return kids.length > 0 && h('details.n-fold', { open: ctx.unfold.has('columns'), ontoggle: event => ctx.fold('columns', event.target.open) }, h('summary', '다르게 읽었으면 여기서 고치세요'), ...kids);
}

// ---- 하루를 고치는 칸
const timeInput = (value = '', key = undefined) => h('input', { type: 'time', value, ...key ? { 'data-key': key } : {} });
const labelled = (words, input) => h('label.n-in', h('span', words), input);
function editor(ctx, person, x) {
  const { read } = x;
  const key = `${person.key}|${x.date}`;
  const shifts = read.shifts.length ? read.shifts : [{ in: null, out: null }];
  const rows = shifts.map((s, i) => ({ old: s, from: timeInput(text(s.in), `in${key}|${i}`), to: timeInput(text(s.out), `out${key}|${i}`) }));
  const box = (row, i) => h('div.n-shift', labelled(shifts.length > 1 || i ? `${i + 1}번째 출근` : '출근', row.from), labelled(shifts.length > 1 || i ? `${i + 1}번째 퇴근` : '퇴근', row.to));
  const list = h('div', ...rows.map(box));
  const own = read.mine || x.by === 'file';
  const rest = h('input', { 'type': 'text', 'inputMode': 'numeric', 'autocomplete': 'off', 'value': own ? String(x.look === 'rest' ? read.break ?? '' : x.rest) : '', 'placeholder': x.by === 'rule' && x.rest ? String(x.rest) : '0', 'data-key': `rest${key}` });
  const night = h('input', { 'type': 'text', 'inputMode': 'numeric', 'autocomplete': 'off', 'value': read.night ? String(read.night) : '', 'placeholder': '0', 'data-key': `night${key}` });
  const off = h('input', { 'type': 'checkbox', 'checked': x.off, 'data-key': `off${key}` });
  const skip = h('input', { 'type': 'checkbox', 'checked': x.state === 'skip', 'data-key': `skip${key}` });
  const done = () => {
    const made = rows.map(({ old, from, to }) => shiftOf(from.value, to.value, old)).filter(s => s.in !== null || s.out !== null);
    const same = made.length === read.shifts.length && !read.one && made.every((s, i) => s.in === read.shifts[i].in && s.out === read.shifts[i].out);
    ctx.edit(person.key, x.date, {
      ...ctx.edits[person.key]?.[x.date],
      ...same ? {} : { shifts: made.sort((a, b) => (a.in ?? a.out) - (b.in ?? b.out)) },
      ...rest.value.trim() === '' || (own && !read.mine && Number(rest.value) === x.rest) ? {} : { break: minutesIn(rest.value) },
      ...night.value.trim() === '' ? { night: undefined } : { night: minutesIn(night.value) },
      ...off.checked === x.off ? {} : { holiday: off.checked },
      skip: skip.checked,
    });
  };
  return h('form.n-edit', {
    onsubmit: (event) => {
      event.preventDefault();
      done();
    },
  }, list, button('button.s-link', '한 번 더 나온 시각 적기', () => {
    rows.push({ old: { in: null, out: null }, from: timeInput(), to: timeInput() });
    list.append(box(rows[rows.length - 1], rows.length - 1));
    rows[rows.length - 1].from.focus();
  }, { 'data-key': `more${key}` }), h('div.n-shift', labelled('쉰 시간(분)', rest), labelled('그 가운데 밤 10시~아침 6시에 쉰 분', night)), h('div.n-ticks', h('label.s-one', off, h('span', '이날은 휴일')), h('label.s-one', skip, h('span', '이날은 세지 않기'))), h('div.go', h('button.btn', { 'type': 'submit', 'data-key': `save${key}` }, '적용하기'), button('button.btn.line', '닫기', () => ctx.openDay('', ''), { 'data-key': `close${key}` })), Boolean(ctx.edits[person.key]?.[x.date]) && button('button.s-link', '처음대로 되돌리기', () => ctx.edit(person.key, x.date, null), { 'data-key': `undo${key}` }));
}

// ---- 확인할 곳
function fixForm(ctx, { key, date, what, day }) {
  const { read } = day;
  const id = `${key}|${date}`;
  if (!['noout', 'noin', 'one'].includes(what) || read.shifts.length > 1) {
    return h('div.n-act', button('button.s-link', '이날 고치기', () => ctx.openDay(key, date), { 'data-key': `go${id}` }), !day.look && button('button.s-link', '맞습니다', () => ctx.edit(key, date, { ...ctx.edits[key]?.[date], sure: true }), { 'data-key': `sure${id}` }));
  }
  const [shift] = read.shifts;
  const known = shift.in ?? shift.out;
  const early = what === 'noout' || (what === 'one' && known % 1440 < 14 * 60); // 하나만 찍힌 날은 낮 2시 앞이면 출근으로 놓아 둔다
  const [from, to] = [early ? text(known) : '', early ? '' : text(known)];
  const [inBox, outBox] = [timeInput(from, `tin${id}`), timeInput(to, `tout${id}`)];
  const put = (a, b) => {
    const made = shiftOf(a, b, shift);
    made.in !== null && made.out !== null && ctx.edit(key, date, { ...ctx.edits[key]?.[date], shifts: [made] });
  };
  return h('form.n-act', {
    onsubmit: (event) => {
      event.preventDefault();
      put(inBox.value, outBox.value);
    },
  }, what === 'noout' ? '' : labelled('출근', inBox), what === 'noin' ? '' : labelled('퇴근', outBox), h('button.btn.line', { 'type': 'submit', 'data-key': `put${id}` }, '적기'), ...what === 'noout' ? read.more.filter(n => n > known).slice(-2).map(n => button('button.s-link', `${clock(n)}으로 적기`, () => put(inBox.value, clock(n)), { 'data-key': `more${id}|${n}` })) : []);
}
// 파일에 적힌 글. 없으면 읽은 시각
function seenText({ read }) {
  return read.raw ? `파일에 적힌 것: ${short(read.raw, 50)}` : read.shifts.length ? timesOf(read.shifts).join(', ') : '';
}
export function troublePart(ctx) {
  const { now, more } = ctx;
  const by = new Map();
  now.troubles.forEach(x => by.set(x.key, [...by.get(x.key) ?? [], x]));
  if (!by.size) {
    return [];
  }
  const all = Array.from(by.values());
  const shown = more.has('trouble') ? all : all.slice(0, FEW);
  const open = now.sum.look;
  return [
    h('h3', { id: 'look', tabIndex: -1 }, `확인할 곳 ${comma(now.troubles.length)}군데`),
    h('p.v-text', open ? '시각이 비어 있는 날은 지어내지 않고 비워 두었습니다. 적으시면 바로 셉니다. 나중에 하셔도 됩니다.' : '세기는 했지만 한 번 보시는 것이 좋습니다.'),
    ...shown.map((list) => {
      const area = h('textarea.copy', { 'readOnly': true, 'hidden': true, 'rows': 4, 'aria-label': '복사할 말' });
      const said = h('p.v-say', { role: 'status' });
      const { label, key } = list[0];
      const rows = more.has(`look${key}`) ? list : list.slice(0, EACH);
      const asks = list.filter(x => x.day.look);
      return h('div.n-who', h('h4', short(label), h('span', `${comma(list.length)}일`)), h('ul', ...rows.map(x => h('li', h('div.n-what', h('b', dated(x.date)), h('span', `${LOOK[x.what]}${x.what === 'long' ? `(${long(x.day.stay)})` : ''}.`), h('small', seenText(x.day))), fixForm(ctx, x)))), rows.length < list.length && button('button.s-link', `이분의 나머지 ${comma(list.length - rows.length)}일 보기`, () => ctx.show(`look${key}`), { 'data-key': `look${key}` }), asks.length > 0 && button('button.s-link', '이분께 물어볼 말 복사하기', async () => {
        said.textContent = await ctx.copy(asking(label, asks), area) ? '복사했습니다. 이분께만 보내세요.' : '여기서는 저절로 복사되지 않습니다. 아래 글을 길게 눌러 모두 고른 다음 복사하세요.';
      }, { 'data-key': `ask${key}` }), said, area);
    }),
    shown.length < all.length && button('button.s-link', `나머지 ${comma(all.length - shown.length)}명 보기`, () => ctx.show('trouble'), { 'data-key': 'trouble' }),
  ];
}

// ---- 한 사람의 하루하루
function dayRow(ctx, person, x) {
  const { read } = x;
  const key = `${person.key}|${x.date}`;
  const over = x.over8 + x.over40;
  const facts = [x.rest > 0 && `쉰 시간 ${long(x.rest)}`, over > 0 && `연장 ${long(over)}`, x.night > 0 && `밤 ${long(x.night)}`, x.off8 > 0 && `휴일 ${long(x.off8)}`, x.offMore > 0 && `휴일 8시간 넘은 것 ${long(x.offMore)}`, read.told !== null && read.told !== undefined && !x.look && Math.abs(read.told - x.worked) > 1 && `파일에는 ${long(read.told)}`];
  const more = [x.look && `${LOOK[x.look]}.`, [...facts, ...dayNote(x).filter(y => y !== '휴일' || !x.off8)].filter(Boolean).join(', ')].filter(Boolean).join(' ');
  const times = read.shifts.length ? timesOf(read.shifts) : [x.state === 'only' ? '시간만 적힘' : read.word || (x.state === 'none' ? '기록 없음' : '쉼')];
  return h(`li.n-day${x.look ? '.n-bad' : ''}${x.off ? '.n-red' : ''}`, h('div.n-row', h('b', dated(x.date)), h('span.n-times', ...times.map(y => h('span.n-time', y))), h('span.n-worked', x.look ? '아직 안 셈' : x.worked ? brief(x.worked) : ''), h('span.n-more', more), button('button.s-link', '고치기', () => ctx.openDay(person.key, x.date), { 'data-key': `day${key}`, 'aria-label': `${dated(x.date)} 고치기` })), ctx.editing === key && editor(ctx, person, x));
}
function weekRow({ from, until, worked, over, all, look }, week) {
  return h('li.n-week', h('b', `${dated(from)} ~ ${dated(until)}`), h('span', `${long(worked)}`), all > 0 && h('span', `한 주 ${long(week)}보다 ${long(all)} 많음`), over > 0 && h('span', `하루 기준으로 센 것 말고 연장에 더한 시간 ${long(over)}`), look > 0 && h('span', `아직 안 센 날 ${look}일`));
}
function personDays(ctx, person) {
  const { shown, weeks, key } = person;
  const rows = [];
  weeks.forEach((week) => {
    const mine = shown.filter(x => x.date >= week.from && x.date <= week.until && (x.state !== 'none' || x.read.raw || ctx.editing === `${key}|${x.date}`));
    mine.length && rows.push(...mine.map(x => dayRow(ctx, person, x)), weekRow(week, ctx.rules.week));
  });
  const had = new Set(shown.map(x => x.date));
  const free = [];
  const [first, last] = [`${ctx.now.span.from.slice(0, 7)}-01`, `${ctx.now.span.until.slice(0, 7)}-31`]; // 파일이 30일에 끝나도 31일을 더할 수 있게 그달 안을 모두 보인다
  for (let day = first; day <= last && free.length < 62; day = moveDay(day, 1)) {
    had.has(day) || free.push(day);
  }
  return h('div.n-open', h('ul.n-days', ...rows), free.length > 0 && h('label.n-pick.n-col', h('span', '기록에 없는 날 더하기'), h('select', { 'data-key': `add${key}`, 'onchange': event => event.target.value && ctx.addDay(key, event.target.value) }, h('option', { value: '' }, '날짜 고르기'), ...free.map(day => h('option', { value: day }, dated(day))))));
}
// 파일에 셈해 둔 근무시간이 있으면 견준다. 모두 같으면 믿을 만하고, 다르면 규칙이 다른 것이다
function toldText({ told, differ }) {
  if (!told) {
    return false;
  }
  return differ.length ? h('p.v-text', `파일이 셈해 둔 근무시간과 ${comma(told)}일 가운데 ${comma(differ.length)}일이 다릅니다. 쉬는 시간을 다르게 빼거나 분을 잘라 셈한 것일 수 있습니다. 이름을 누르시면 날마다 견주어 보실 수 있습니다.`) : h('p.v-text', `파일이 셈해 둔 근무시간과 ${comma(told)}일 모두 같습니다.`);
}
// 시각 없이 시간만 적힌 날은 밤에 일했는지 알 수 없다
const onlyText = n => n > 0 && h('p.v-text', `시각은 없고 일한 시간만 적힌 날이 ${comma(n)}일 있습니다. 적힌 시간으로 세었고, 그날 밤에 일한 시간은 알 수 없습니다.`);
const pair = (label, value, main) => h(`span.n-num${main ? '.n-main' : ''}`, h('small', label), value);
export function peoplePart(ctx) {
  const { now, open, more } = ctx;
  const { people, sum } = now;
  const list = more.has('people') ? people : people.slice(0, SHOWN);
  const off = sum.off8 + sum.offMore > 0;
  return [
    h('h3', { id: 'people', tabIndex: -1 }, '사람마다 센 시간'),
    toldText(now),
    onlyText(now.only),
    h('p.v-small', '이름을 누르면 하루하루가 나옵니다. 괄호 안은 급여대장에 적기 쉬운 소수입니다(8시간 30분은 8.5).'),
    h('ul.n-people', ...list.map((x, i) => h('li', h('button.n-line', { 'type': 'button', 'aria-expanded': String(open.has(x.key)), 'data-key': `who${i}`, 'onclick': () => ctx.toggle(x.key) }, h('b.n-name', short(x.label)), pair('나온 날', `${x.sum.came}일`), pair('일한 시간', `${long(x.sum.worked)} (${hours(x.sum.worked)})`, true), pair('연장', long(x.sum.over)), pair('밤', long(x.sum.night)), off && pair('휴일', long(x.sum.off8 + x.sum.offMore)), x.sum.look > 0 && h('span.n-flag', `${x.sum.look}일은 아직 안 셈`)), open.has(x.key) && personDays(ctx, x)))),
    list.length < people.length && button('button.s-link', `나머지 ${comma(people.length - list.length)}명 보기`, () => ctx.show('people'), { 'data-key': 'people' }),
  ];
}
