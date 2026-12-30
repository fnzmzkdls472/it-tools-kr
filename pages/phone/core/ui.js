// 화면을 만드는 부품과 화면 옮기기. 무슨 도구인지는 모른다.
import { isDay, korean, moveDay, today, weekday } from './day.js';
import { comma, read } from './money.js';

// h('button.btn', { type: 'button', onclick }, '저장'). 적은 글은 늘 글자로만 넣는다(HTML 로 읽지 않는다)
// 글자인 값은 속성으로, 그 밖의 값은 el[이름] 으로 넣는다. 속(kids)에 든 빈 것은 건너뛴다
export function h(tag, props, ...kids) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name);
  if (classes.length) {
    el.className = classes.join(' ');
  }
  if (!props || typeof props !== 'object' || Array.isArray(props) || props instanceof Node) {
    kids.unshift(props);
    props = {};
  }
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) {
      el.addEventListener(key.slice(2), value);
    }
    else if (typeof value === 'string' && key !== 'value') {
      el.setAttribute(key, value);
    }
    else if (value !== undefined) {
      el[key] = value;
    }
  }
  el.append(...kids.flat().filter(kid => kid || kid === 0));
  return el;
}

export const button = (look, text, onclick, props) => h(look, { type: 'button', onclick, ...props }, text);

// ---- 화면 옮기기. 휴대폰의 뒤로 가기가 한 화면씩 뒤로 간다
// 화면은 history.state 에 { screen: 이름, params: 값, depth: 몇 번째, shared } 로 적는다. 주소에는 아무것도 적지 않는다
let root, screens, first, paths, base;
let notice; // 알림 자리
let now; // 지금 화면의 history.state
let leave; // 지금 화면을 떠날 때 부를 것
let leaving = false; // 뒤로 가라고 했고, 아직 화면이 바뀌지 않았다
let stuck; // 뒤로 가라고 했는데 끝내 바뀌지 않을 때를 위한 시계
let onto; // 뒤로 간 다음 이어서 열 화면
let turned = false; // 마지막으로 누른 뒤에 화면이 바뀌었다
const spots = []; // 화면마다 보던 자리와 눌렀던 단추
export const shared = {}; // 모든 화면이 함께 쓰는 값. 새로 고쳐도 남는다

const controls = () => [...root.querySelectorAll('button, input')];
const typing = () => document.activeElement.matches('input:not([type=radio]):not([type=checkbox]), textarea, select'); // 글자판이 올라와 있다
const mark = (name, on) => document.documentElement.classList.toggle(name, on);
// 맨 위 줄의 높이를 CSS 에 알려 준다. 글자를 크게 해 두거나 휴대폰을 돌리면 달라진다
const measure = () => document.documentElement.style.setProperty('--bar', `${root.querySelector('.bar')?.offsetHeight ?? 0}px`);

function remember() {
  const on = document.activeElement;
  spots[history.state.depth] = { y: scrollY, at: controls().indexOf(on), kind: on.type };
}

function show(forward) {
  leaving = false;
  clearTimeout(stuck);
  now = history.state;
  const { screen, params, depth } = now;
  const view = screens[screen](params);
  leave = view.leave;
  root.replaceChildren(view);
  mark('inner', screen !== first);
  mark('docked', Boolean(view.querySelector('.dock'))); // 아래에 늘 보이는 단추가 있다
  measure();
  const { y = 0, at = -1, kind } = (!forward && spots[depth]) || {};
  scrollTo(0, y);
  // 앞으로 갈 때는 적을 칸(data-focus)에, 뒤로 올 때는 눌렀던 단추에 커서를 둔다. 누른 그 자리에서 해야 아이폰에서 자판이 올라온다
  // 그사이에 화면이 달라져서 그 차례에 적는 칸이 있으면 두지 않는다. 단추를 눌렀는데 자판이 올라온다
  const target = forward ? view.querySelector('[data-focus]') : [controls()[at]].find(x => x?.type === kind);
  (target ?? view.querySelector('h1, h2'))?.focus({ preventScroll: true });
  if (forward) {
    target?.scrollIntoView?.({ block: 'center' });
  }
  mark('typing', typing());
}

export function go(screen, params = {}) {
  if (leaving) {
    return;
  }
  if (!notice.querySelector('button')) { // 읽기만 하는 알림은 거둔다. 새 화면의 첫 글을 가리지 않게
    notice.replaceChildren();
  }
  const said = notice.firstChild;
  remember();
  leave?.();
  history.pushState({ screen, params, depth: history.state.depth + 1, shared }, '', paths[screen] && base + paths[screen]);
  turned = true;
  show(true);
  if (said?.brief && document.documentElement.matches('.docked, .typing')) { // 위로 올라가 새 화면의 첫 글을 가린다
    said.remove();
  }
}

// 지금 화면을 다른 화면으로 바꾼다. 뒤로 가기에는 남지 않는다
export function replace(screen, params = {}) {
  history.replaceState({ ...history.state, screen, params }, '');
  turned = true;
  show(true);
}

export function back(steps = 1) {
  const { depth } = history.state;
  if (leaving) {
    return;
  }
  if (!depth) {
    home();
    return;
  }
  leaving = true;
  history.go(-Math.min(steps, depth));
  stuck = setTimeout(home, 1000); // 앞 화면의 기록이 없어 움직이지 않으면 첫 화면으로 간다
}
function home() {
  replace(first);
  arrive();
}

// 다 적은 화면을 접고 결과를 연다. 뒤로 가면 적던 화면이 아니라 그 앞의 화면이 나온다. after 는 결과가 나온 다음 할 일
// 결과로 가는 것은 replace 와 달리 앞으로 가는 것이라서, 따로 정한 주소가 있으면 주소도 바뀐다
// steps: 접을 화면 수. 무엇을 적을지 고르는 화면을 거쳐 왔으면 그것까지 접는다
export function finish(screen, params, after, steps = 1) {
  onto = [screen, params, after];
  back(steps);
}
function arrive() {
  if (onto) {
    const [screen, params, after] = onto;
    onto = null;
    go(screen, params);
    after?.();
  }
}

// 쪽 안의 다른 곳으로 내려간다. 뒤로 가면 보던 자리로 돌아온다
export function jump(place) {
  remember();
  history.pushState({ ...now, depth: now.depth + 1 }, '');
  now = history.state;
  place.tabIndex = -1;
  place.focus({ preventScroll: true });
  place.scrollIntoView();
}

// 자료가 통째로 바뀌었다. 보던 자리를 잊어서, 뒤로 간 화면을 맨 위부터 보인다
export const forget = () => spots.splice(0);

export function setShared(values) {
  Object.assign(shared, values);
  history.replaceState({ ...history.state, shared }, '');
}

// 자료가 바뀌었을 때 지금 화면을 다시 그린다. 보던 자리와 커서는 그대로 두고, 적는 중이면 건드리지 않는다
export function refresh() {
  if (typing()) {
    return;
  }
  remember();
  show(false);
}

// 버릇대로 두 번 톡톡 누르면 둘째 누름이 새로 나온 화면의 엉뚱한 단추에 닿는다. 화면이 바뀌자마자 같은 자리를 또 누른 것은 없던 일로 한다
let last = { at: 0, x: 0, y: 0 };
function skipDouble(event) {
  const { timeStamp: at, clientX: x, clientY: y, detail } = event;
  if (!detail) { // 자판이나 코드로 누른 것이다
    return;
  }
  if (turned && at - last.at < 500 && Math.hypot(x - last.x, y - last.y) < 40) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  last = { at, x, y };
  turned = false;
}

// root: 화면을 넣을 곳, screens: { 이름: (값) => 화면 }, first: 첫 화면
// paths: 주소가 달라야 하는 화면 { sheet: '/sheet' }. 그 주소를 바로 열거나 새로 고치면 첫 화면이 나온다
export function start(options) {
  ({ root, screens, first, paths = {} } = options);
  const own = Object.values(paths).find(path => location.pathname.endsWith(path)) ?? '';
  base = location.pathname.slice(0, location.pathname.length - own.length);
  const at = history.state;
  Object.assign(shared, at?.shared);
  if (own || !screens[at?.screen]) {
    history.replaceState({ screen: first, params: {}, depth: at?.depth ?? 0, shared }, '', base);
  }
  history.scrollRestoration = 'manual';
  addEventListener('popstate', () => {
    if (!history.state) { // 쪽 안의 # 링크를 눌렀다. 화면은 그대로다
      history.replaceState({ ...now, depth: now.depth + 1 }, '');
      return;
    }
    leave?.();
    turned = true;
    show(false);
    arrive();
  });
  addEventListener('resize', measure);
  addEventListener('click', skipDouble, true);
  addEventListener('focusin', () => typing() && mark('typing', true)); // 화면이 바뀔 때까지 켜 둔다. 단추를 누르는 사이에 알림이 내려와 덮으면 안 된다
  notice = h('div', { role: 'status' });
  root.before(notice); // 화면 글보다 앞에 두어 자판으로도 되돌리기가 가깝다
  show(false);
}

// ---- 잠깐 나오는 알림. 묻지 않고 하고, 되돌릴 수 있게 한다. 되돌릴 수 있는 알림은 화면이 바뀌어도 남아 있다
// (위로 올라가는 화면으로 갈 때는 거둔다. go 를 보라). stay 면 닫을 때까지 둔다
let timer;
export const hush = () => notice.replaceChildren(); // 남아 있는 알림을 거둔다. 휴대폰을 고객에게 건네는 화면에는 앞의 일이 보이면 안 된다
export function toast(text, undo, stay = false) {
  const close = () => notice.replaceChildren();
  const hold = () => clearTimeout(timer);
  const fade = () => {
    timer = stay ? 0 : setTimeout(close, undo ? 8000 : 4500);
  };
  const back = undo && button('button', '되돌리기', () => {
    close();
    hold();
    turned = true;
    document.activeElement.blur(); // 단추를 눌러도 커서가 적던 칸에 남는 브라우저에서는 refresh() 가 화면을 다시 그리지 않는다
    undo();
  });
  hold();
  notice.replaceChildren(h('div.toast', { brief: !stay, onfocusin: hold, onfocusout: fade }, // 커서가 알림 안에 있는 동안에는 사라지지 않는다
    h('p', text), h('div', back, stay && button('button', '닫기', close))));
  fade();
}

// ---- 적는 칸. 표의 한 줄처럼 왼쪽은 이름, 오른쪽은 노란 칸이다
let count = 0;

// 칸 아래에 말을 보이는 함수를 만든다. say(할 말, true) 의 true 는 잘못 적었다는 뜻이다. 할 말은 글이거나 [글, 단추] 다
function speaker(row, note, input) {
  return (text, wrong = false) => {
    note.replaceChildren(...[text].flat());
    row.classList.toggle('wrong', wrong);
    input.setAttribute('aria-invalid', String(wrong));
    if (wrong) {
      input.focus();
    }
  };
}

// 이름과 칸 하나. row.say 로 말을 보이고, 잘못 적었다는 말은 고쳐 적으면 사라진다
export function field(label, input, { side, hint = '' } = {}) {
  input.id = `f${++count}`;
  const note = h('p.hint', { id: `${input.id}n`, role: 'status' }, hint);
  input.setAttribute('aria-describedby', note.id);
  const row = h('div.field', h('label', { for: input.id }, label), h('div.in', input, side), note);
  const say = speaker(row, note, input);
  input.addEventListener('input', () => row.classList.contains('wrong') && say(hint));
  return Object.assign(row, { input, say });
}

export const textInput = (value, props) => h('input', { type: 'text', autocomplete: 'off', enterkeyhint: 'next', ...props, value });

// 적는 만큼 아래로 늘어나게 한다. 글을 바꿔 넣었으면 fit()을 부른다
// 아래 여백은 투명한 테두리라서(phone.css) 그 몫을 더한다. 여백으로 두면 사파리가 예시 글 밑의 여백을 빼고 재어 둘째 줄이 칸 끝에 붙는다
export function growing(input) {
  input.fit = () => {
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight + input.offsetHeight - input.clientHeight}px`;
  };
  input.addEventListener('input', input.fit);
  requestAnimationFrame(input.fit); // 화면에 붙은 다음에야 높이를 잴 수 있다
  return input;
}

// 길어지면 늘어나는 글 칸. 계좌나 주소처럼 다 보고 확인해야 하는 글에 쓴다. 엔터를 눌러도 줄을 바꾸지 않는다
export function longInput(value, props) {
  const input = growing(h('textarea', { rows: 1, autocomplete: 'off', enterkeyhint: 'done', ...props, value }));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      input.blur();
    }
  });
  return input;
}

// 숫자 칸. 적는 동안에는 쉼표를 떼고, 떠날 때 넣는다(적는 중에 넣으면 커서가 튄다)
export function numberInput(value, props) {
  const input = textInput(value, { inputmode: 'decimal', ...props });
  input.addEventListener('focus', () => {
    input.value = input.value.replace(/,/g, '');
    input.select();
  });
  input.addEventListener('blur', () => {
    const n = read(input.value);
    if (n !== null && !Number.isNaN(n)) {
      input.value = comma(n);
    }
  });
  return input;
}

// 날짜 칸. 하루씩 옮기는 단추가 있다. 브라우저마다 날짜를 다르게 보여 주어서, 우리말로 적고 그 위에 투명한 날짜 칸을 둔다
// ask 면 오늘이 아닌 날일 때 알리고 오늘로 바꾸는 단추를 준다. hint 는 오늘일 때 보일 말
export function dayField(label, value, { ask = false, hint = '' } = {}) {
  const input = h('input', { type: 'date', required: true, value });
  const shown = h('b', { 'aria-hidden': 'true' });
  const tag = h('small');
  const row = field([label, tag], input);
  const set = (day) => {
    input.value = day;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const move = n => () => set(moveDay(isDay(input.value) ? input.value : today(), n));
  row.querySelector('.in').replaceChildren(
    button('button', '‹', move(-1), { 'aria-label': '하루 전' }),
    h('div.day', shown, input),
    button('button', '›', move(1), { 'aria-label': '하루 뒤' }));

  const show = () => {
    const [day, now] = [input.value, today()];
    const real = isDay(day);
    shown.replaceChildren(...real ? [h('span', korean(day)), ' ', h('span', `(${weekday(day)})`)] : ['날짜 고르기']);
    tag.textContent = day === now ? '오늘' : real && day.slice(0, 4) !== now.slice(0, 4) ? `${day.slice(0, 4)}년` : '';
    row.say(ask && real && day !== now ? ['오늘이 아닙니다. ', button('button', '오늘로 바꾸기', () => set(today()))] : hint);
  };
  input.addEventListener('input', show);
  input.addEventListener('click', () => { // 컴퓨터에서는 달력 그림을 눌러야만 달력이 열려서 대신 열어 준다
    if (matchMedia('(pointer: fine)').matches) {
      input.showPicker?.();
    }
  });
  show();
  return row;
}

// 몇 가지 가운데 하나 고르기. options: [[값, 이름, 고르면 보일 설명], …]. value 가 없으면 아무것도 고르지 않은 채로 나온다
export function choice(label, options, value, pick) {
  const name = `c${++count}`;
  const note = h('p.hint', { id: `${name}n`, role: 'status' });
  const explain = now => options.find(([key]) => key === now)?.[2] ?? '';
  const row = h('div.field.choice', { 'role': 'radiogroup', 'aria-label': label, 'aria-describedby': note.id }, h('span.label', label), h('div.in', options.map(([key, text]) => h('label', h('input', {
    type: 'radio',
    name,
    checked: key === value,
    onchange() {
      row.say(explain(key));
      pick(key);
    },
  }), h('span', text)))), note);
  row.say = speaker(row, note, row.querySelector('input'));
  row.say(explain(value));
  return row;
}

// 껐다 켜는 것 하나
export function check(text, value, pick) {
  const input = h('input', { type: 'checkbox', checked: value, onchange: () => pick(input.checked) });
  return h('label.check', input, h('span', text));
}

// 양식. 엔터(다음)를 누르면 다음 칸으로 가고, 마지막 칸에서는 저장 단추로 간다. 칸이 하나뿐이면 바로 저장한다
// 고르는 칸은 아직 고르지 않았을 때만 들르고, 곁에 딸린 칸(data-side)은 건너뛴다
export function form(submit, ...kids) {
  return h('form', {
    noValidate: true,
    onsubmit(event) {
      event.preventDefault();
      if (!leaving) { // 저장하고 뒤로 가는 사이에 또 눌러도 한 번만 저장한다
        submit();
      }
    },
    onkeydown(event) {
      const { target, key, isComposing } = event;
      const stops = [...event.currentTarget.querySelectorAll('input[type=text]:not([data-side]), input[type=radio], button[type=submit]')]
        .filter(el => el.offsetParent && !el.closest('details:not([open])') && !el.closest('.choice')?.querySelector(':checked'));
      if (key === 'Enter' && !isComposing && target.type === 'text' && stops.length > 2) {
        event.preventDefault();
        const next = stops.find(el => target.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
        next ? next.focus() : target.blur(); // 적는 대로 저장되는 화면에는 저장 단추가 없다
      }
    },
  }, ...kids);
}

// 화면 맨 위의 줄: 뒤로 가기와 제목
export function bar(title, side) {
  return h('header.bar', button('button', '‹ 뒤로', () => back()), h('h1', { tabIndex: -1 }, title), side);
}
