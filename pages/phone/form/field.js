// 칸 하나를 적는 곳. make(칸, 값, put) 이 화면에 놓을 것을 만들고, 적을 때마다 put(값) 을 부른다.
// 돌려주는 것의 say(할 말, true) 는 잘못된 칸에 커서를 두고 왜인지 알린다. bad() 는 숫자가 아닌 것처럼 못 쓰는 글이 적혀 있을 때 할 말이다.
import { isDay } from '../core/day.js';
import { comma, read } from '../core/money.js';
import { button, check, choice, dayField, field, h, longInput, numberInput, textInput } from '../core/ui.js';
import { fill } from './look.js';

const BIG = 1e10; // 한 칸에 적는 수는 100억보다 작아야 한다
const LONG = 40; // 이보다 길게 적을 수 있는 글 칸은 아래로 늘어난다

function typed(input, { label, hint = '', max }, put) {
  const row = field(label, input, { hint });
  input.addEventListener('input', () => {
    put(input.value.trim());
    row.say(input.value.length < max ? hint : `${max}자까지 적을 수 있습니다.`); // 말없이 잘리면 빠진 줄 모른다
  });
  return row;
}

const text = props => (one, value, put) => typed((one.max > LONG ? longInput : textInput)(value, { maxLength: one.max, ...props }), one, put);

// 숫자만 적어도, 칸을 떠날 때 tidy(글) 이 줄(-)을 넣어 준다
function dashed(props, tidy) {
  return (one, value, put) => {
    const row = text(props)(one, value, put);
    row.input.addEventListener('blur', () => {
      const word = tidy(row.input.value.trim());
      if (word !== row.input.value) {
        row.input.value = word;
        put(word);
      }
    });
    return row;
  };
}
const phone = dashed({ type: 'tel' }, word => word.replace(/^(02|050\d|0\d\d)(\d{3,4})(\d{4})$/, '$1-$2-$3').replace(/^(1\d{3})(\d{4})$/, '$1-$2'));
const bizno = dashed({ inputmode: 'numeric' }, word => word.replace(/^(\d{3})-?(\d{2})-?(\d{5})$/, '$1-$2-$3'));

// 줄을 바꿔 적을 수 있는 긴 글
function long(one, value, put) {
  const input = h('textarea', { rows: 3, maxLength: one.max, value });
  const grow = () => {
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight}px`;
  };
  input.addEventListener('input', grow);
  requestAnimationFrame(grow);
  return typed(input, one, put);
}

// 숫자판에는 빼기가 없어서, 할인이나 반품을 적을 칸에는 켜면 빼는 수가 되는 단추(minus)를 둔다
function number({ label, type, hint, minus }, value, put) {
  let less = Boolean(minus) && value < 0;
  const input = numberInput(value === null ? '' : comma(less ? -value : value));
  const bad = () => {
    const n = read(input.value);
    return Number.isNaN(n) ? `숫자로 적으세요. 예: ${type === 'money' ? '50000 또는 5만' : '3 또는 0.5'}` : Math.abs(n) >= BIG ? '숫자가 너무 큽니다. 다시 보세요.' : '';
  };
  const save = () => {
    const n = bad() ? null : read(input.value);
    put(less && n ? -Math.abs(n) : n);
  };
  const side = minus && check(minus, less, (on) => {
    less = on;
    save();
  });
  const row = Object.assign(field(label, input, { side, hint }), { bad });
  input.addEventListener('input', save);
  input.addEventListener('blur', () => { // 다음 칸으로 간 커서는 그대로 두고 빨갛게만 알린다
    if (bad()) {
      row.say(bad());
      row.classList.add('wrong');
    }
  });
  return row;
}

function date(one, value, put) {
  const row = dayField(one.label, value);
  const { input } = row;
  const undo = button('button', '날짜 비우기', () => {
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  // 늘 오늘로 시작하는 날짜에는 비우기를 보이지 않는다
  const note = () => row.say([one.hint ?? '', !one.must && one.start !== 'today' && isDay(input.value) ? undo : '']);
  input.addEventListener('input', () => {
    put(input.value);
    note();
  });
  note();
  return row;
}

// 시각도 날짜 칸처럼 우리말로 보이고, 그 위에 투명한 시각 칸을 둔다
function time(one, value, put) {
  const input = h('input', { type: 'time', value });
  const shown = h('b', { 'aria-hidden': 'true' });
  const row = field(one.label, input, { hint: one.hint });
  row.querySelector('.in').replaceChildren(h('div.day', shown, input));
  const show = () => {
    shown.textContent = fill('{시각|시각 고르기}', { 시각: { type: 'time' } }, { 시각: input.value });
  };
  input.addEventListener('input', () => {
    put(input.value);
    show();
  });
  input.addEventListener('click', () => { // 컴퓨터에서는 시계 그림을 눌러야만 고르는 창이 열려서 대신 열어 준다
    if (matchMedia('(pointer: fine)').matches) {
      input.showPicker?.();
    }
  });
  show();
  return row;
}

function pick(one, value, put) {
  const row = choice(one.label, one.options.map(word => [word, word, one.hint]), value, put);
  row.classList.toggle('four', one.options.length === 4); // 셋과 하나로 갈리지 않고 둘씩 놓이게
  row.say(one.hint ?? '');
  if (!one.must) { // 꼭 고르지 않아도 되는 칸은, 고른 것을 다시 누르면 비워진다
    let chosen = value;
    row.addEventListener('click', ({ target }) => {
      if (target.type !== 'radio') {
        return;
      }
      const word = target.nextSibling.textContent;
      if (chosen === word) {
        target.checked = false;
        put('');
      }
      chosen = target.checked ? word : '';
    });
  }
  return row;
}

function many({ label, options, hint = '' }, value, put) {
  const note = h('p.hint', { role: 'status' }, hint);
  const boxes = options.map(word => h('input', { type: 'checkbox', value: word, checked: value.includes(word) }));
  const row = h('div.field.choice', { 'role': 'group', 'aria-label': label },
    h('span.label', label),
    h('div.in', boxes.map((box, i) => h('label', box, h('span', options[i])))),
    note);
  row.say = (words, wrong = false) => {
    note.textContent = words;
    row.classList.toggle('wrong', wrong);
    if (wrong) {
      boxes[0].focus();
    }
  };
  row.addEventListener('change', () => {
    put(options.filter((_, i) => boxes[i].checked));
    row.say(hint);
  });
  return row;
}

// 셈해서 저절로 나오는 칸
function auto({ label, name, type }) {
  const value = h('output');
  const row = h('div.field.auto', h('span.label', label), h('div.in', value));
  row.update = (all) => {
    value.textContent = all[name] === null ? '' : `${comma(all[name])}${type === 'money' ? '원' : ''}`;
    value.classList.toggle('minus', all[name] < 0);
  };
  return row;
}

export const KINDS = { text: text(), serial: text(), phone, bizno, long, number, money: number, date, time, pick, many };
export const make = (one, value, put) => (one.op ? auto(one) : KINDS[one.type](one, value, put));

// 자판의 '다음' 을 누르면 다음 글 칸으로 가고, 마지막 칸이면 자판을 닫는다
export function chain(view) {
  view.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing || !event.target.matches('input[type=text], input[type=tel]')) {
      return;
    }
    event.preventDefault();
    const stops = [...view.querySelectorAll('input[type=text], input[type=tel], textarea')].filter(input => input.offsetParent);
    const next = stops[stops.indexOf(event.target) + 1];
    next ? next.focus() : event.target.blur();
  });
  return view;
}
