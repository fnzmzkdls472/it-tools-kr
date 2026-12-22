// 줄 표가 서류 화면에 보이는 모습. 줄 하나를 적는 화면은 line.js 에 있다
import { button, go, h } from '../core/ui.js';
import { filled, isNumber, matches } from './calc.js';
import { make } from './field.js';
import { fill } from './look.js';
import { mine } from './parts.js';

const show = (col, line) => fill(`{${col.name}}`, { [col.name]: col }, line);

// 줄 하나를 줄여 보일 [첫 칸, 금액, 나머지]. 금액은 셈한 것이 있으면 그것, 없으면 적은 돈이다
function brief(cols, line) {
  const money = cols.filter(({ type }) => type === 'money');
  const won = money.find(({ op }) => op) ?? money[money.length - 1];
  const rest = cols.slice(1).filter(col => !col.op && col !== won && filled(line[col.name]));
  return [show(cols[0], line), won ? show(won, line) : '', rest.map(col => (isNumber(col) ? `${col.label} ${show(col, line)}` : show(col, line))).join(', ')];
}

// 더하고 고치는 표. 줄을 누르면 그 줄을 고친다
export function lineList({ name, cols, label, max, hint }, id) {
  const list = h('div');
  const add = button('button.add', `＋ ${label} 더하기`, () => go('line', { id, name }));
  const note = h('p.hint', { role: 'status' });
  const row = h('div.lines', list, add, note);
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
    row.say(add.hidden ? `이 종이에는 ${max}줄까지 들어갑니다.` : hint ?? (all[name].length ? '줄을 누르면 고치거나 지웁니다.' : ''));
  };
  return row;
}

// 점검표처럼 줄이 정해진 표. 다른 화면으로 가지 않고 줄마다 바로 적는다
// all 은 적는 칸들, at(몇째 줄, 칸 이름) 은 그 가운데 하나
export function fixedList({ name, cols, fixed }, get, put) {
  const open = cols.filter(col => !col.locked);
  const title = line => cols.filter(col => col.locked).map(col => line[col.name]).join(' ');
  const rows = fixed.map((_, i) => open.map(col => make(col, get()[i][col.name], (value) => {
    put(get().map((line, n) => (n === i ? { ...line, [col.name]: value } : line)));
  })));
  const row = h('div', fixed.map((line, i) => h('section.fixed', h('h3', title(line)), rows[i])));
  row.update = all => rows.forEach((els, i) => els.forEach((el, n) => {
    el.hidden = !matches(open[n].when, { ...all, ...all[name][i] });
    el.update?.(all[name][i]);
  }));
  row.all = rows.flat();
  row.at = (i, col) => rows[i][open.findIndex(one => one.name === col)];
  return row;
}
