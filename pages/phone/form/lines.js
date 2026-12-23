// 줄 표가 서류 화면에 보이는 모습. 줄 하나를 적는 화면은 line.js 에 있다
import { today } from '../core/day.js';
import { button, go, h, refresh, toast } from '../core/ui.js';
import { filled, isNumber, matches } from './calc.js';
import { newLine } from './doc.js';
import { make } from './field.js';
import { fill } from './look.js';
import { mine } from './parts.js';
import { photoField, photoLines } from './photos.js';
import { now } from './state.js';

const isPhoto = ({ type }) => type === 'photo';
// 줄의 이름이 되는 칸. 사진을 맨 앞에 두었으면 그다음 칸이다
export const headOf = cols => cols.find(col => !isPhoto(col)) ?? cols[0];

// 표에 더할 새 줄. 처음 값이 'last' 인 칸에는 윗줄에 적은 것이 들어 있다. 첫 줄이면 지난 서류의 마지막 줄을 본다
export function nextLine(field, lines) {
  const docs = [...now.keep.docs.values()].sort((a, b) => b.made - a.made);
  const [last] = [lines, ...docs.map(doc => [doc.values[field.name] ?? []].flat())].flatMap(list => list.slice(-1));
  return newLine(field, new Date(), last);
}

const show = (col, line) => fill(`{${col.name}${col.type === 'date' ? ':M월 D일' : ''}}`, { [col.name]: col }, line);

// 줄 하나를 줄여 보일 [첫 칸, 금액, 나머지]. 금액은 셈한 것이 있으면 그것, 없으면 적은 돈이다. 사진은 몇 장인지 맨 뒤에 적는다
export function brief(all, line) {
  const cols = all.filter(({ quiet }) => !quiet);
  const head = headOf(cols);
  const money = cols.filter(({ type }) => type === 'money');
  const won = money.find(({ op }) => op) ?? money[money.length - 1];
  const rest = cols.filter(col => ![head, won].includes(col) && !col.op && filled(line[col.name])).sort((a, b) => isPhoto(a) - isPhoto(b));
  return [show(head, line), won ? show(won, line) : '', rest.map(col => (isNumber(col) || isPhoto(col) ? `${col.label} ${show(col, line)}` : show(col, line))).join(', ')];
}

// 더하고 고치는 표. 줄을 누르면 그 줄을 고친다. 첫 칸이 사진이면 사진 여러 장을 골라 한 번에 여러 줄을 만들 수 있다
export function lineList(field, get, put, id) {
  const { name, cols, label, max, hint } = field;
  const list = h('div');
  const add = button('button.add', `＋ ${label} 더하기`, () => go('line', { id, name }));
  const note = h('p.hint', { role: 'status' });
  const full = `이 종이에는 ${max}줄까지 들어갑니다.`;
  // 앨범의 사진은 오늘 것이 아닐 수 있어서 날짜와 시각을 비우고, 다른 날 찍은 사진이면 그날을 넣는다. 오늘 찍은 것은 모아 둔 종이를 한꺼번에 찍은 것일 수 있다
  const days = cols.filter(({ type }) => type === 'date');
  const dated = day => Object.fromEntries(cols.filter(({ type }) => ['date', 'time'].includes(type)).map(col => [col.name, col === days[0] && day !== today() ? day : '']));
  let guessed = false;
  const row = h('div.lines', list, add);
  row.append(...(isPhoto(cols[0])
    ? photoLines(name, '사진 여러 장으로 한꺼번에 더하기', {
      id,
      row,
      full,
      room: () => get() && max - get().length,
      put: (photo, day) => {
        const own = dated(day);
        guessed ||= Object.values(own).some(Boolean);
        put([...get(), { ...nextLine(field, get()), ...own, [cols[0].name]: [photo] }]);
        row.isConnected || refresh(); // 다른 화면에 다녀왔으면 지금 화면의 표를 새로 그린다
      },
      done: () => {
        guessed && toast(`${days[0].label}에 사진을 찍은 날을 넣었습니다. 맞는지 보세요.`);
        guessed = false;
      },
    })
    : []), note);
  row.say = (words, wrong = false) => {
    note.textContent = words;
    row.classList.toggle('wrong', wrong);
    if (wrong) {
      add.focus();
    }
  };
  row.update = (all) => {
    list.replaceChildren(...all[name].map((line, i) => {
      const [first, won, rest] = brief(cols, line);
      return button('button.entry', [
        first ? h('b', mine(first)) : h('b.minus', '비어 있음'),
        h('span.won', won),
        rest && h('small', mine(rest)),
      ], () => go('line', { id, name, i }));
    }));
    add.hidden = all[name].length >= max;
    row.say(add.hidden ? full : hint ?? (all[name].length ? '줄을 누르면 고치거나 지웁니다.' : ''));
  };
  return row;
}

// 점검표처럼 줄이 정해진 표. 다른 화면으로 가지 않고 줄마다 바로 적는다
// all 은 적는 칸들, at(몇째 줄, 칸 이름) 은 그 가운데 하나
export function fixedList({ name, cols, fixed }, get, put, id) {
  const open = cols.filter(col => !col.locked);
  const title = line => cols.filter(col => col.locked).map(col => line[col.name]).join(' ');
  const rows = fixed.map((_, i) => open.map((col) => {
    const save = value => put(get().map((line, n) => (n === i ? { ...line, [col.name]: value } : line)));
    return isPhoto(col) ? photoField({ ...col, name: `${name} ${i} ${col.name}` }, id, () => get()?.[i][col.name], save) : make(col, get()[i][col.name], save);
  }));
  const row = h('div', fixed.map((line, i) => h('section.fixed', h('h3', title(line)), rows[i])));
  row.update = all => rows.forEach((els, i) => els.forEach((el, n) => {
    el.hidden = !matches(open[n].when, { ...all, ...all[name][i] });
    el.update?.(all[name][i]);
  }));
  row.all = rows.flat();
  row.at = (i, col) => rows[i][open.findIndex(one => one.name === col)];
  return row;
}
