// 알바 급여 계산 쪽의 움직임. 적은 것은 이 창에만 남겨 둔다(새로 고쳐도 남고, 창을 닫으면 사라진다). 어디에도 보내지 않는다
import { korean, moveDay, moveMonth, weekday } from '../phone/core/day.js';
import { comma } from '../phone/core/money.js';
import { canShare, copy, save, send } from '../phone/core/send.js';
import { button, h } from '../phone/core/ui.js';
import { fileOf, oneOf, picturesOf } from '../payslip/make.js';
import { average, count, earn, leastWage, readTime, short, timeText } from '../wage/month.js';
import { cuts } from '../wage/rates.js';
import { FREE_MEAL, dayName, letterOf, linesOf, lowWage, monthOf, nameOf, slipOf, whyRest, won } from '../wage/words.js';
import { $, closeOnEnter, emptyDay, keepChoices, moneyField, today } from './shared.js';

const [FIRST, LAST] = ['2026-12', '2027-12']; // 요율과 공휴일이 들어 있는 달
const KEY = 'too-liz.wage';
const WEEK = [0, 1, 2, 3, 4, 5, 6];
const CUTS = ['all', 'job', 'free', 'none'];
const INSURED = 3600; // 한 달 60시간. 국민연금과 건강보험에 드는 기준이다
const [STEP, LONG] = [30, 1440]; // 단추 한 번에 30분, 하루는 24시간까지
const total = list => list.reduce((a, b) => a + b, 0);

// 1월까지는 새 시급을 보러 온 분이 많아 1월을 연다. 그다음부터는 15일까지 지난달, 그 뒤로는 이번 달
function firstMonth() {
  const now = today();
  const month = now < '2027-02' ? '2027-01' : moveMonth(now.slice(0, 7), now.slice(8) > '15' ? 0 : -1);
  return month > LAST ? LAST : month;
}

// first, last: 처음 나온 날과 마지막으로 나온 날. cut: 무엇을 뗄지 직접 골랐으면 그것. payday: 급여 주는 날을 직접 골랐으면 그날
// often: 달력에 마지막으로 적은 시간. 요일을 정하지 않은 날을 누르면 이 시간부터 나온다
const state = { month: firstMonth(), marks: {}, gives: {}, first: '', last: '', cut: '', payday: '', often: 0, touched: false };
let ready = false; // 다 만들어지고, 남겨 둔 것을 되살린 뒤
let now; // 지금 화면의 셈

// ---- 적는 칸
const texts = ['hours', ...WEEK.map(k => `h${k}`), 'night', 'told', 'meal', 'plus', 'minus', 'name', 'shop'].map($);
const choices = [...document.querySelectorAll('.wage input[type=radio], .wage input[type=checkbox], .wage select'), $('payday')];
const keep = keepChoices(choices);
const fields = {
  wage: moneyField($('wage'), $('wage-say'), 500000, run, () => ''),
  told: moneyField($('told'), $('told-say'), 1e8, run),
  meal: moneyField($('meal'), $('meal-say'), 1e7, run),
  plus: moneyField($('plus'), $('plus-say'), 1e8, run),
  minus: moneyField($('minus'), $('minus-say'), 1e8, run),
};
const showPayday = emptyDay($('payday'), $('payday-text'), () => {
  state.payday = $('payday').value;
  run();
});

// 시간 칸. 누르면 통째로 골라져서 바로 새로 적을 수 있고, 나갈 때 '4:30' 을 '4.5' 로 고쳐 적는다
function timeField(input, most) {
  input.addEventListener('focus', () => setTimeout(() => {
    if (document.activeElement === input) {
      input.setSelectionRange(0, input.value.length);
    }
  }));
  input.addEventListener('blur', () => {
    const n = readTime(input.value, most);
    if (n) {
      input.value = short(n);
    }
  });
  closeOnEnter(input);
}
const nightTime = () => readTime($('night').value, 744 * 60);
texts.slice(0, 8).forEach(x => timeField(x));
timeField($('night'), 744 * 60);

// 정한 한 주. 요일마다 분으로 적는다. 못 읽는 칸이 있으면 마지막으로 읽은 것을 둔다
let hours = [0, 300, 0, 300, 0, 300, 0];
function readWeek() {
  const list = WEEK.map(k => ($(`on${k}`).checked ? readTime($($('vary').checked ? `h${k}` : 'hours').value) : 0));
  const wrong = list.some(x => Number.isNaN(x));
  hours = wrong ? hours : list;
  return wrong;
}

// ---- 셈
let typed; // 금액 칸에 적힌 것. 읽을 때마다 칸 아래의 말이 바뀌어서 한 번에 한 번만 읽는다
// 지금 적힌 것으로 한 달을 셈한다. but 에는 다르게 해 볼 것(고친 날이나 처음 나온 날)을 적는다
function reckon(but) {
  const { month, marks, gives, first, last } = { ...state, ...but };
  const year = Number(month.slice(0, 4));
  const wage = typed.wage.amount;
  const [five, packed] = [$('five').checked, $('packed').checked];
  const who = { hours, five, split: $('by5').checked ? 5 : 6, first, last };
  const sums = count(month, who, marks, gives);
  const night = five ? Math.min(nightTime() || 0, sums.work) : 0;
  const items = earn(sums, { wage, five, packed, night });
  const [meal, plus, minus] = ['meal', 'plus', 'minus'].map(x => (typed[x].own ? typed[x].amount : 0));
  const pay = total(items.map(x => x.won));
  const gross = pay + meal + plus;
  const taxed = gross - Math.min(meal, FREE_MEAL);
  const usual = average(who, { wage, packed }) || taxed;
  const told = typed.told.own ? typed.told.amount : usual;
  const kind = CUTS.find(id => $(id).checked);
  const late = first > `${month}-01`; // 1일 뒤에 처음 나온 달에는 국민연금과 건강보험을 떼지 않는다
  const off = ['pension', 'health', 'job'].filter(x => $(`no-${x}`).checked || (late && x !== 'job'));
  const rate = month === FIRST && $('early').checked ? 3 : 2; // 프리랜서의 세율은 돈을 주는 날로 갈린다
  const [family, kids] = [Number($('family').value) || 1, Number($('kids').value)]; // 첫 줄은 빈 값이다
  const out = cuts({ year, kind, off, told, paid: taxed, total: gross, family, kids, percent: rate });
  return { month, year, wage, five, packed, who, sums, night, items, meal, plus, minus, pay, gross, taxed, usual, told, kind, late, rate, family, out, net: gross - out.sum - minus };
}

// ---- 달력
let cells = new Map(); // 날짜마다의 단추. 주휴 칸은 'w' 와 그 일요일이다
let lines = [];
let drawn = ''; // 지금 그려 둔 달
let opened = ''; // 눌러서 연 칸

function drawMonth({ weeks }) {
  cells = new Map();
  const cell = (key) => {
    cells.set(key, h('button', { 'type': 'button', 'aria-expanded': 'false', 'onclick': () => open(opened === key ? '' : key) }, h('i'), h('b')));
    return h('td', cells.get(key));
  };
  lines = weeks.map(({ days, sunday }) => h('tr', ...days.map(x => cell(x.day)), cell(`w${sunday}`)));
  $('weeks').replaceChildren(...lines);
}

function look(key, day, text, label, looks) {
  const one = cells.get(key);
  one.firstChild.textContent = day;
  one.lastChild.textContent = text;
  one.setAttribute('aria-label', label);
  one.className = Object.keys(looks).filter(x => looks[x]).join(' ');
}

const WORDS = { gone: '결근', off: '쉼', paid: '유급' };
function fillMonth({ sums: { weeks }, packed }) {
  weeks.forEach((week) => {
    week.days.forEach((x) => {
      const word = WORDS[x.kind] ?? (x.red && !x.kind ? WORDS.paid : '');
      look(x.day, String(Number(x.day.slice(8))), word || (x.work ? short(x.work) : ''), `${dayName(x.day)}${x.name && ` ${x.name}`}, ${word || (x.work ? timeText(x.work) : '안 나옴')}`, {
        red: x.name || weekday(x.day) === '일',
        far: !x.mine || !x.here,
        word,
        miss: x.kind === 'gone',
        fixed: x.day in state.marks || [state.first, state.last].includes(x.day),
      });
    });
    const month = nameOf(week.sunday);
    const [text, label] = packed ? ['포함', '시급에 들어 있음'] : !week.mine ? [month, `${month} 급여에 넣음`] : week.rest ? [short(week.rest), timeText(week.rest)] : ['-', '붙지 않음'];
    look(`w${week.sunday}`, '', text, `${korean(week.monday)}부터 한 주의 주휴수당, ${label}`, {
      sun: true,
      no: packed || !week.mine || !week.rest,
      word: packed || !week.mine,
      far: !week.mine,
      fixed: week.set !== undefined,
    });
  });
}

// ---- 칸을 누르면 그 줄 아래에 열리는 자리. 한 번 만들어 두고 옮겨 쓴다
const title = h('span');
const inside = h('div');
const change = h('p.say', { role: 'status' });
const pane = h('tr', h('td', { colSpan: 8 }, h('div.pane', h('div.top-line', title, button('button.shut', '닫기', () => open(''))), inside, change)));

function open(key) {
  const before = cells.get(opened);
  before?.setAttribute('aria-expanded', 'false');
  opened = key;
  if (!key) {
    const back = pane.contains(document.activeElement);
    pane.remove();
    back && before?.focus({ preventScroll: true });
    return;
  }
  cells.get(key).setAttribute('aria-expanded', 'true');
  lines.find(x => x.contains(cells.get(key))).after(pane);
  fillPane();
  pane.firstChild.firstChild.scrollIntoView?.({ block: 'nearest' });
}

const pick = (name, list, value, onpick) => h('fieldset.kind', h('legend.quiet', name), h('div', ...list.map(([key, text]) => h('label', h('input', { type: 'radio', name: 'pane', checked: key === value, onchange: () => onpick(key) }), h('span', text)))));
const tick = (text, checked, ontick) => h('label.yes', h('input', { type: 'checkbox', checked, onchange: event => ontick(event.target.checked) }), h('span', text));
const without = (list, key) => Object.fromEntries(Object.entries(list).filter(([x]) => x !== key));

function setMark(day, kind, minutes) {
  state.marks = without(state.marks, day);
  if (kind) {
    state.marks[day] = kind === 'work' ? { kind, minutes } : { kind };
  }
  state.often = kind === 'work' ? minutes : state.often;
  state.touched = true;
  run();
}

function dayPane(x) {
  const mark = state.marks[x.day];
  const kind = mark?.kind ?? '';
  const minutes = mark?.minutes ?? (x.agreed || state.often || Math.max(...hours) || 300);
  title.textContent = `${dayName(x.day)}${x.name && ` ${x.name}`}`;
  const list = !x.agreed
    ? [['', '안 나옴'], ['work', '일함']]
    : x.red
      ? [['', '쉬고 돈을 줌'], ['work', '일함']]
      : [['', `정한 대로 ${timeText(x.agreed)}`], ['work', '다른 시간'], ['gone', '결근'], ['off', '가게가 쉼'], ['paid', now.five ? '연차' : '돈 주고 쉼']];

  const input = h('input', { 'type': 'text', 'inputmode': 'decimal', 'enterkeyhint': 'done', 'autocomplete': 'off', 'value': short(minutes), 'aria-label': '이날 일한 시간' });
  input.addEventListener('input', () => {
    const n = readTime(input.value);
    n && setMark(x.day, 'work', n);
  });
  timeField(input);
  const step = (text, n) => button('button', text, () => {
    const to = Math.min(LONG, Math.max(STEP, (readTime(input.value) || minutes) + n));
    input.value = short(to);
    setMark(x.day, 'work', to);
  });
  const edge = (key, other, text) => tick(text, state[key] === x.day, (on) => {
    state[key] = on ? x.day : '';
    if (state.first && state.last && state.first > state.last) {
      state[other] = '';
    }
    run();
    fillPane();
  });
  inside.replaceChildren(...[
    x.here && pick('이날 어땠나요?', list, kind, (to) => {
      setMark(x.day, to, minutes);
      fillPane();
    }),
    x.here && kind === 'work' && h('div.step', step('-30분', -STEP), h('span.cell.unit', input, h('i', '시간')), step('+30분', STEP)),
    h('div.edges', edge('first', 'last', '처음 나온 날'), edge('last', 'first', '마지막 날')),
  ].filter(Boolean));
}

function weekPane(week) {
  title.textContent = `${korean(week.monday)}~${korean(week.sunday)} 주휴수당`;
  const value = week.set === undefined ? '' : String(week.set);
  inside.replaceChildren(...[
    h('p', whyRest(week, now)),
    !now.packed && week.why !== 'away' && pick('이 주의 주휴수당', [['', '규칙대로'], ['true', '주기'], ['false', '안 주기']], value, (to) => {
      state.gives = without(state.gives, week.sunday);
      if (to) {
        state.gives[week.sunday] = to === 'true';
      }
      run();
      fillPane();
    }),
  ].filter(Boolean));
}

function fillPane() {
  const controls = () => [...inside.querySelectorAll('input')];
  const at = controls().indexOf(document.activeElement);
  opened[0] === 'w' ? weekPane(now.sums.weeks.find(x => x.sunday === opened.slice(1))) : dayPane(now.sums.weeks.flatMap(x => x.days).find(x => x.day === opened));
  controls()[at]?.focus({ preventScroll: true });
  sayChange();
}

// 고친 것 하나 때문에 급여가 얼마나 달라졌는지
function sayChange() {
  const sunday = opened[0] === 'w' && opened.slice(1);
  const before = sunday
    ? sunday in state.gives && { gives: without(state.gives, sunday) }
    : opened in state.marks
      ? { marks: without(state.marks, opened) }
      : state.first === opened ? { first: '' } : state.last === opened && { last: '' };
  const gap = before ? now.pay - reckon(before).pay : 0;
  const words = gap ? `${nameOf(state.month)} 급여가 ${won(Math.abs(gap))} ${gap > 0 ? '늘었습니다' : '줄었습니다'}.` : '';
  if (change.textContent !== words) {
    change.textContent = words;
  }
}

// ---- 급여명세서. 그림과 파일을 미리 만들어 둔다. 누른 그 자리에서 보내야 공유창이 열린다
let files; // { pdf, png, text }
let painted = ''; // 만들어 둔(만들고 있는) 명세서에 적힌 것
let timer;
const acts = ['send', 'save', 'picture', 'copy'].map($);
const TOLD = {
  sent: '보낸 곳에 명세서가 들어갔는지 보세요.',
  kept: '\'파일에 저장\'을 고르셨으면 파일 앱에 있습니다.',
  saved: '내려받았습니다. 다운로드 폴더에 있습니다.',
  hold: '이 앱 안에서는 파일을 보내거나 받을 수 없습니다. 위의 그림을 길게 눌러 저장하거나, 오른쪽 위 메뉴에서 다른 브라우저로 열어 주세요.',
};
const nameNow = () => $('name').value.trim();
const slipNow = () => slipOf(now, { name: nameNow(), shop: $('shop').value.trim(), payday: $('payday').value });
function asUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

function stale() { // 고친 것이 아직 그림에 없다. 옛 것을 보내지 않게 막는다
  files = undefined;
  acts.forEach(x => (x.disabled = true));
  $('sheet').classList.add('old');
  $('said').textContent = '';
  $('by-hand').hidden = true;
}

async function paint() {
  const slip = slipNow();
  const sign = JSON.stringify(slip);
  painted = sign;
  stale();
  try {
    const { pngs, pdf } = await oneOf(slip);
    const called = `${monthOf(slip.month)} 임금명세서`;
    const png = picturesOf(pngs, called, nameNow());
    const images = await Promise.all(png.map(asUrl)); // 앱 안의 창에서 길게 눌러 저장하려면 그림이 글자로 들어 있어야 한다
    if (sign !== painted) {
      return; // 그리는 사이에 또 고쳤다
    }
    files = { pdf: fileOf(pdf, called, nameNow()), png, text: letterOf(slip) };
    $('paper').replaceChildren(...images.map((src, i) => h('img', { src, alt: `${nameNow()} 님의 ${called}${i ? ` ${i + 1}쪽` : ''}. 지급액 계 ${won(slip.gross)}, 공제액 계 ${won(slip.cuts)}, 실지급액 ${won(slip.net)}` })));
    $('send').hidden = !canShare([files.pdf]);
    $('save').classList.toggle('line', !$('send').hidden);
    acts.forEach(x => (x.disabled = false));
    $('sheet').classList.remove('old');
    $('sheet').hidden = false;
    $('make').hidden = true;
  }
  catch {
    if (sign === painted) {
      painted = '';
      $('sheet').hidden = true;
      $('make').hidden = false;
      $('make-say').textContent = '명세서를 그리지 못했습니다. 다른 창을 닫고 다시 눌러 주세요.';
    }
  }
}

function repaint() { // 한 번 만든 뒤에는 고칠 때마다 저절로 다시 그린다
  if (!painted) {
    return;
  }
  clearTimeout(timer);
  if (!nameNow()) {
    painted = '';
    $('sheet').hidden = true;
    $('make').hidden = false;
  }
  else if (JSON.stringify(slipNow()) !== painted) {
    painted = 'old';
    stale();
    timer = setTimeout(paint, 400);
  }
}

$('make').addEventListener('click', () => {
  $('make-say').textContent = nameNow() ? '' : '이름을 먼저 적어 주세요.';
  nameNow() ? paint() : $('name').focus();
});
function give(how, list) {
  return async () => {
    if (files) {
      $('said').textContent = TOLD[await how(list())] ?? '';
    }
  };
}
$('send').addEventListener('click', give(send, () => [files.pdf]));
$('save').addEventListener('click', give(save, () => [files.pdf]));
$('picture').addEventListener('click', give(send, () => files.png));
$('copy').addEventListener('click', async () => {
  $('said').textContent = await copy(files.text, $('by-hand'))
    ? '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.'
    : '여기서는 저절로 복사되지 않습니다. 아래 글을 길게 눌러 모두 고른 다음 복사하세요.';
});

// ---- 화면
const FEW = '한 달에 60시간이 안 되면 보통 국민연금과 건강보험에는 들지 않습니다.';
const SAY = {
  all: isShort => isShort ? FEW : '',
  job: isShort => isShort ? FEW : '한 달에 60시간 이상 일하기로 한 분은 국민연금과 건강보험에도 듭니다.',
  free: () => '정한 시간에 나와서 시키는 일을 하면 계약서에 프리랜서라고 적었어도 직원으로 볼 수 있습니다.',
  none: () => '보험료와 세금을 떼지 않은 금액입니다.',
};

function run() {
  if (!ready) {
    return;
  }
  const { month } = state;
  const wrong = readWeek();
  const least = comma(leastWage(month)); // 시급을 적지 않았으면 그해의 최저시급을 예시로 둔다
  if ($('wage').defaultValue !== least) {
    const own = fields.wage().own;
    $('wage').defaultValue = least;
    $('wage').value = own ? $('wage').value : least;
  }
  typed = Object.fromEntries(Object.entries(fields).map(([key, read]) => [key, read()]));
  const all = total(hours);
  const isShort = all > 0 && all * 365 / 84 < INSURED;
  if (!state.cut) { // 무엇을 떼는지는 고르기 전까지 한 달 시간에 맞춰 둔다
    $(isShort ? 'job' : 'all').checked = true;
  }
  now = reckon();
  const { kind, five, packed, sums, items, out, net, gross, rate, usual } = now;

  if (!typed.wage.bad) {
    $('wage-say').textContent = lowWage(now);
    $('wage-say').classList.toggle('bad', $('wage-say').textContent !== '');
  }
  $('hours-say').textContent = wrong
    ? '시간만 적어 주세요. 예: 4.5 또는 4:30'
    : !all
        ? '요일과 시간을 정하지 않았으면 달력에서 일한 날을 눌러 적으세요.'
        : packed
          ? `한 주 ${timeText(all)}입니다. 주휴수당은 시급에 들어 있습니다.`
          : `한 주 ${timeText(all)}이라 주휴수당이 ${all < 900 ? '붙지 않습니다. 15시간부터 붙습니다.' : '붙습니다.'}`;
  $('hours-say').classList.toggle('bad', wrong);
  $('same').hidden = $('vary').checked;
  $('each').hidden = !$('vary').checked;
  WEEK.forEach(k => $(`h${k}`).parentNode.classList.toggle('rest', !$(`on${k}`).checked));
  $('cut-say').textContent = SAY[kind](isShort);
  $('early-ask').hidden = kind !== 'free' || month !== FIRST;
  $('free').nextSibling.textContent = `프리랜서 ${rate}.${rate}%`;
  $('night-field').hidden = !five;
  const dark = nightTime();
  $('night-say').textContent = dark <= sums.work ? '' : dark ? `이달에 일한 ${timeText(sums.work)}보다 많아서 그만큼만 셉니다.` : '시간만 적어 주세요. 예: 12';
  $('night-say').classList.toggle('bad', !(dark <= sums.work));
  $('six-field').hidden = hours.filter(Boolean).length < 6;
  $('in-field').hidden = kind !== 'all';
  $('home-field').hidden = kind === 'free' || kind === 'none';
  $('usual').textContent = `한 달 평균인 ${won(usual)}`;

  const [before, after] = [moveMonth(month, -1), moveMonth(month, 1)];
  $('month').textContent = monthOf(month);
  $('before').textContent = `‹ ${nameOf(before)}`;
  $('after').textContent = `${nameOf(after)} ›`;
  $('before').disabled = before < FIRST;
  $('after').disabled = after > LAST;
  if (drawn !== month) {
    open('');
    drawMonth(sums);
    drawn = month;
  }
  fillMonth(now);

  const stop = wrong || typed.wage.bad;
  ['out', 'made'].forEach(id => ($(id).hidden = stop));
  $('slip').hidden = stop || kind === 'free';
  $('not-slip').hidden = stop || kind !== 'free';
  const rest = items.find(x => x.key === 'rest');
  $('l-net').textContent = `${nameOf(month)} 실수령액`;
  $('example').hidden = state.touched;
  $('o-net').textContent = won(net);
  $('o-gross').textContent = `떼기 전 ${won(gross)}`;
  $('o-rest').textContent = rest ? `주휴수당 ${won(rest.won)} 포함` : packed ? '주휴수당은 시급에 포함' : '주휴수당 0원';
  $('how').textContent = `${nameOf(month)} 급여 계산`;
  $('rows').replaceChildren(...linesOf(now).map(([name, how, n, isAll]) => h(isAll ? 'tr.all' : 'tr', h('td', name, how && h('small', how)), h('td', won(n)))));
  $('boss').textContent = out.boss ? `급여와 따로 사장님이 내실 보험료가 ${won(out.boss)}이라 모두 ${won(gross + out.boss)}이 듭니다. 산재보험료는 업종마다 달라서 넣지 않았습니다.` : '';
  $('again').hidden = !state.touched;

  if (!state.payday) {
    $('payday').value = `${after}-10`;
  }
  showPayday();
  opened && sayChange();
  repaint();
  keep();
  remember();
}

// ---- 누르고 적을 때
for (const type of ['input', 'change']) { // 손님이 하나라도 고치면 예시가 아니다. 칸마다의 할 일보다 먼저 적어 둔다
  document.querySelector('.tool').addEventListener(type, () => (state.touched = true), true);
}

// 여러 칸을 한꺼번에 고친다. 칸마다 다시 셈하지 않고 마지막에 한 번만 한다
function quietly(work) {
  ready = false;
  work();
  ready = true;
  run();
}
function fill(input, value) {
  if (input.value !== value) {
    input.value = value;
    input.dispatchEvent(new Event('input')); // 손님이 적은 것으로 알게 한다
  }
}

function turn(n) {
  state.month = moveMonth(state.month, n);
  state.touched = true;
  if (state.payday) { // 급여 주는 날도 같은 만큼 옮긴다. 그날이 없는 달이면 말일이다
    const to = moveMonth(state.payday.slice(0, 7), n);
    const end = moveDay(`${moveMonth(to, 1)}-01`, -1);
    const day = to + state.payday.slice(7);
    state.payday = day > end ? end : day;
    $('payday').value = state.payday;
  }
  quietly(() => ['night', 'plus', 'minus'].forEach(id => fill($(id), ''))); // 그달에만 있던 돈과 시간은 다른 달로 가져가지 않는다
}
$('before').addEventListener('click', () => turn(-1));
$('after').addEventListener('click', () => turn(1));

WEEK.forEach((k) => {
  const [on, own] = [$(`on${k}`), $(`h${k}`)];
  on.addEventListener('change', () => {
    own.value = on.checked && !readTime(own.value) ? $('hours').value : own.value;
    run();
  });
  own.addEventListener('input', () => { // 시간을 적으면 그 요일을 고른 것이고, 비우거나 0 을 적으면 뺀 것이다
    on.checked = readTime(own.value) !== 0;
    run();
  });
});
$('vary').addEventListener('change', () => {
  if ($('vary').checked) {
    WEEK.forEach(k => ($(`h${k}`).value = $(`on${k}`).checked ? $('hours').value : ''));
  }
  run();
});
CUTS.forEach(id => $(id).addEventListener('change', () => {
  state.cut = id;
  run();
}));
['hours', 'night', 'name', 'shop'].forEach(id => $(id).addEventListener('input', run));
['name', 'shop'].forEach(id => closeOnEnter($(id)));
// 가족 수에는 본인과 자녀가 들어 있다. 하나를 고르면 다른 하나를 맞춘다
$('family').addEventListener('change', () => ($('kids').value = Math.min($('kids').value, $('family').value - 1) || ''));
$('kids').addEventListener('change', () => ($('family').value = Math.max($('family').value, Number($('kids').value) + 1)));
['early', 'few', 'five', 'packed', 'by6', 'by5', 'no-pension', 'no-health', 'no-job', 'family', 'kids'].forEach(id => $(id).addEventListener('change', () => {
  run();
  opened && fillPane();
}));

// 다음 사람 것을 셈한다. 그 사람에게만 있던 것을 비우고, 잘못 눌렀으면 되돌린다
let before = '';
$('anew').addEventListener('click', () => {
  before = JSON.stringify(pack());
  open('');
  quietly(() => {
    Object.assign(state, { marks: {}, gives: {}, first: '', last: '', cut: '', often: 0 });
    ['night', 'told', 'meal', 'plus', 'minus', 'name'].forEach(id => fill($(id), ''));
    ['no-pension', 'no-health', 'no-job'].forEach(id => ($(id).checked = false));
    ['family', 'kids'].forEach(id => ($(id).value = ''));
  });
  $('emptied').hidden = false;
  document.querySelector('.tool').scrollIntoView?.();
});
$('undo').addEventListener('click', () => {
  $('emptied').hidden = true;
  quietly(() => put(JSON.parse(before)));
});

// ---- 이 창에 남겨 두기. 카톡을 보고 돌아왔더니 달력에 적은 것이 사라지는 일이 없게 한다
function pack() {
  return { state, wage: typed.wage.own ? $('wage').value : '', texts: texts.map(x => x.value), choices: choices.map(x => (['radio', 'checkbox'].includes(x.type) ? x.checked : x.value)) };
}
function put(kept) {
  Object.assign(state, kept.state);
  choices.forEach((x, i) => (typeof kept.choices[i] === 'boolean' ? (x.checked = kept.choices[i]) : (x.value = kept.choices[i])));
  texts.forEach((x, i) => fill(x, kept.texts[i]));
  kept.wage && fill($('wage'), kept.wage);
}
function remember() {
  if (state.touched) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(pack()));
    }
    catch {} // 저장을 막아 둔 브라우저에서도 셈은 된다
  }
}
quietly(() => {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY));
    if (kept && kept.texts.length === texts.length && kept.choices.length === choices.length && kept.state.month >= FIRST && kept.state.month <= LAST) {
      put(kept);
    }
  }
  catch {}
});
