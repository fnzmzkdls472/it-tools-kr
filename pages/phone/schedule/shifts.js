// 근무 이름과 시간: 처음에 정하기, 나중에 고치기, 그날만 다른 시간
import { today, weekday } from '../core/day.js';
import { read as number } from '../core/money.js';
import { back, button, choice, field, form, go, h, numberInput, textInput } from '../core/ui.js';
import { step } from './board.js';
import { MANY, MAX, editShift, hoursText, isUsed, minutes, newColor, newId, ownCell, put, read, timeText, weekName } from './model.js';
import { doing, gone, link, screen, tell, timeField } from './parts.js';
import { edit, setWeek, store, thisWeek, twoWeeks } from './state.js';

const START = [{ name: '오픈', from: '', to: '' }, { name: '마감', from: '', to: '' }];
const REST = '법에서는 4시간에 30분, 8시간에 1시간 이상 쉬게 하라고 합니다.';

// 시작과 끝에 틀린 것이 있으면 그 칸에 알리고 true 를 돌려준다. must 면 꼭 적어야 한다
function wrongTime(from, to, must = false) {
  const [a, b] = [from.input.value, to.input.value];
  if ((must || b) && !a) {
    from.say('시작하는 시각을 고르세요.', true);
    return true;
  }
  if ((must || a) && !b) {
    to.say('끝나는 시각을 고르세요.', true);
    return true;
  }
  if (a && a === b) {
    to.say('시작과 끝이 같습니다.', true);
    return true;
  }
  return false;
}

// ---- 처음에 한꺼번에 정하기. 시간은 비워 두어도 된다
function setUp() {
  const rows = store.drafts.times?.rows ?? START.map(row => ({ ...row }));
  const keep = () => store.setDraft('times', { rows });
  const blocks = h('div');
  const say = h('p.say.minus', { role: 'status' });
  const weeks = twoWeeks();
  let from = weeks['목금토일'.includes(weekday(today())) ? 1 : 0];

  const block = (row) => {
    const set = key => (value) => {
      row[key] = value;
      keep();
    };
    const name = field('근무 이름', textInput(row.name, { maxLength: MAX.shift, oninput: ({ target }) => set('name')(target.value) }));
    const times = [timeField('시작', row.from, set('from')), timeField('끝', row.to, set('to'))];
    return Object.assign(h('div.block', name, times), {
      check: () => {
        if (!row.name.trim() && !row.from && !row.to) { // 비워 둔 것은 쓰지 않는 근무다
          return false;
        }
        if (!row.name.trim()) {
          name.say('이름을 적으세요. 예: 오픈', true);
          return true;
        }
        if (rows.some(one => one !== row && one.name.trim() === row.name.trim())) {
          name.say('이름이 같은 근무가 있습니다.', true);
          return true;
        }
        return wrongTime(...times);
      },
    });
  };
  const draw = () => blocks.replaceChildren(...rows.map(block));
  const more = button('button.btn.line', '＋ 근무 하나 더', () => {
    rows.push({ name: '', from: '', to: '' });
    keep();
    draw();
    more.hidden = rows.length >= MANY.shifts;
    blocks.lastChild.querySelector('input').focus();
  }, { hidden: rows.length >= MANY.shifts });
  draw();

  function save() {
    if ([...blocks.children].some(block => block.check())) {
      return;
    }
    const some = rows.filter(row => row.name.trim());
    if (!some.length) {
      say.textContent = '근무를 하나는 적으세요. 예: 오픈';
      return;
    }
    store.change((data) => {
      some.forEach(({ name, from, to }) => data.shifts.push({ id: newId(), name: name.trim(), from, to, rest: 0, color: newColor(data), old: '' }));
    });
    store.setDraft('times', null);
    setWeek(from);
    back(Number.POSITIVE_INFINITY);
  }

  return screen('근무 시간', '', form(save,
    h('p.say', '언제 일하나요? 이름은 바꿔도 됩니다. 시간을 적으면 근무표에 함께 나오고, 사람마다 주 시간을 더해 줍니다.'),
    blocks,
    more,
    h('div.block.paste', choice('만들 주', weeks.map((week, i) => [week, `${['이번 주', '다음 주'][i]} ${weekName(week)}`]), from, (week) => {
      from = week;
    })),
    say,
    h('button.btn', { type: 'submit' }, '근무표 만들기')));
}

// ---- 나중에 고치기
export function times() {
  const shifts = store.data.shifts.filter(isUsed);
  if (!shifts.length) {
    return setUp();
  }
  return screen('근무 시간', '',
    h('div.more', shifts.map(shift => link(shift.name, [timeText(shift) || '시간을 적지 않았습니다', shift.rest > 0 && `쉬는 시간 ${hoursText(shift.rest)}`].filter(Boolean).join(', '), () => go('shift', { id: shift.id })))),
    shifts.length < MANY.shifts && button('button.btn.line', '＋ 근무 더하기', () => go('shift')),
    h('p.small', '시간을 고치면 이번 주부터 바뀝니다. 지난주까지의 근무표와 시간 합계는 그대로입니다.'));
}

const restField = rest => field('쉬는 시간', numberInput(rest ? `${rest}` : '', { inputmode: 'numeric', placeholder: '없으면 비움' }), { side: h('span.unit', '분'), hint: REST });

// 쉬는 시간 칸을 읽는다. 틀리면 알리고 null
function readRest(row, from, to) {
  const rest = number(row.input.value) ?? 0;
  if (!Number.isInteger(rest) || rest < 0 || rest > 600) {
    row.say('쉬는 시간을 분으로 적으세요. 예: 30', true);
    return null;
  }
  if (rest && from && minutes({ from, to }) <= rest) {
    row.say('쉬는 시간이 일하는 시간보다 깁니다.', true);
    return null;
  }
  return rest;
}

export function shift({ id } = {}) {
  const one = id ? store.data.shifts.find(shift => shift.id === id) : { name: '', from: '', to: '', rest: 0 };
  if (!one || one.old) {
    return gone();
  }
  const name = field('근무 이름', textInput(one.name, { 'maxLength': MAX.shift, 'data-focus': id ? undefined : '' }), { hint: '칸에 들어가게 짧게 적으세요. 여섯 글자까지 됩니다.' });
  const [from, to, rest] = [timeField('시작', one.from), timeField('끝', one.to), restField(one.rest)];
  function save() {
    const text = name.input.value.trim();
    if (!text) {
      return name.say('이름을 적으세요. 예: 오픈', true);
    }
    if (store.data.shifts.some(shift => shift.id !== id && isUsed(shift) && shift.name === text)) {
      return name.say('이름이 같은 근무가 있습니다.', true);
    }
    if (wrongTime(from, to)) {
      return;
    }
    const minutes = readRest(rest, from.input.value, to.input.value);
    if (minutes === null) {
      return;
    }
    const next = { name: text, from: from.input.value, to: to.input.value, rest: minutes };
    store.change(data => (id ? editShift(data, id, next, thisWeek()) : data.shifts.push({ id: newId(), ...next, color: newColor(data), old: '' })));
    back();
  }
  function remove() {
    const undo = edit(['shifts'], data => (data.shifts.find(shift => shift.id === id).old = 'x'));
    back();
    tell(`${one.name}: 뺐습니다. 이미 넣은 칸에는 그대로 있습니다.`, undo);
  }
  return screen(id ? '근무 고치기' : '근무 더하기', '',
    form(save, h('div.block', name, from, to, rest), h('button.btn', { type: 'submit' }, '저장')),
    id && store.data.shifts.filter(isUsed).length > 1 && button('button.btn.line.del', '이 근무 빼기', remove));
}

// ---- 그날만 다른 시간. 칸 하나에 바로 적는다
export function own({ id, day }) {
  const person = store.data.people.find(person => person.id === id);
  if (!person) {
    return gone();
  }
  const cell = read(store.data, store.data.days[day]?.[id]) ?? {};
  const [from, to, rest] = [timeField('시작', cell.from ?? ''), timeField('끝', cell.to ?? ''), restField(cell.rest)];
  function save() {
    if (wrongTime(from, to, true)) {
      return;
    }
    const minutes = readRest(rest, from.input.value, to.input.value);
    if (minutes === null) {
      return;
    }
    store.change(data => put(data, day, id, ownCell({ from: from.input.value, to: to.input.value, rest: minutes })));
    step();
    back();
  }
  const [, m, d] = day.split('-').map(Number);
  return screen(doing(person.name, `${m}월 ${d}일(${weekday(day)})`), '', form(save,
    h('p.say', '이날만 다른 시간으로 일할 때 적습니다.'),
    h('div.block', from, to, rest),
    h('button.btn', { type: 'submit' }, '저장')));
}
