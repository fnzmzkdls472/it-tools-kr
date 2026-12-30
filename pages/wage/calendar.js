// 한 사람의 한 달 달력. 한 줄이 한 주이고 맨 오른쪽이 그 주의 주휴수당이다. 칸을 누르면 그 줄 아래에 고르는 자리가 열린다
// 알바 급여 계산기(calc/wage.js)와 휴대폰 급여대장(phone/payroll)이 함께 쓴다. 적은 것을 어디에 두는지는 모른다. 모양은 calendar.css 에 있다
import { closeOnEnter } from '../calc/shared.js';
import { korean, weekday } from '../phone/core/day.js';
import { button, h } from '../phone/core/ui.js';
import { readTime, short, timeText } from './month.js';
import { dayName, nameOf, whyRest, won } from './words.js';

const [STEP, LONG] = [30, 1440]; // 단추 한 번에 30분, 하루는 24시간까지
const WORDS = { gone: '결근', off: '쉼', paid: '유급' };

// 시간 칸. 누르면 통째로 골라져서 바로 새로 적을 수 있고, 나갈 때 '4:30' 을 '4.5' 로 고쳐 적는다
export function timeField(input, most) {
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

const pick = (name, list, value, onpick) => h('fieldset.kind', h('legend.quiet', name), h('div', ...list.map(([key, text]) => h('label', h('input', { type: 'radio', name: 'pane', checked: key === value, onchange: () => onpick(key) }), h('span', text)))));
const tick = (text, checked, ontick) => h('label.yes', h('input', { type: 'checkbox', checked, onchange: event => ontick(event.target.checked) }), h('span', text));
const without = (list, key) => Object.fromEntries(Object.entries(list).filter(([x]) => x !== key));

// body: 줄을 넣을 tbody
// read(): 지금 적힌 것과 셈 { marks, gives, first, last, often, now }. 앞의 넷은 month.js 의 count 가 받는 모양이고, often 은 달력에 마지막으로 적은 시간,
//   now 는 { month, packed, five, pay 이달 급여, who, sums, wage } 다
// write(바뀐 것): { marks }, { gives }, { first, last } 처럼 바뀐 것만 준다. 받은 쪽은 적어 두고 다시 셈한 다음 draw() 를 부른다
// payIf(바뀐 것): 그렇게 바꾸면 이달 급여가 얼마인지. 고친 것 하나 때문에 얼마가 달라졌는지 알릴 때 쓴다
export function calendar({ body, read, write, payIf }) {
  let cells = new Map(); // 날짜마다의 단추. 주휴 칸은 'w' 와 그 일요일이다
  let lines = [];
  let drawn = ''; // 지금 그려 둔 달
  let opened = ''; // 눌러서 연 칸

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

  // ---- 칸
  function make({ weeks }) {
    cells = new Map();
    const cell = (key) => {
      cells.set(key, h('button', { 'type': 'button', 'aria-expanded': 'false', 'onclick': () => open(opened === key ? '' : key) }, h('i'), h('b')));
      return h('td', cells.get(key));
    };
    lines = weeks.map(({ days, sunday }) => h('tr', ...days.map(x => cell(x.day)), cell(`w${sunday}`)));
    body.replaceChildren(...lines);
  }

  function look(key, day, text, label, looks) {
    const one = cells.get(key);
    one.firstChild.textContent = day;
    one.lastChild.replaceChildren(...text.split(':').flatMap((part, i) => (i ? [h('wbr'), ':', h('wbr'), part] : [part]))); // 글씨를 키워서 '10:48' 이 칸보다 넓어지면 시와 분을 두 줄로
    one.setAttribute('aria-label', label);
    one.className = Object.entries({ ...looks, long: text.length > 4 }).filter(([, on]) => on).map(([name]) => name).join(' '); // '10:48' 은 칸에 꽉 차서 작게 적는다
  }

  function fill({ marks, first, last, now: { sums: { weeks }, packed, way } }) {
    weeks.forEach((week) => {
      week.days.forEach((x) => {
        const word = x.kind === 'off' && !x.agreed ? '' : WORDS[x.kind] ?? (x.red && !x.kind ? WORDS.paid : ''); // 출퇴근 기록에서 옮긴 것에는 나오기로 하지 않은 날에 안 나온 것도 적혀 있다
        look(x.day, String(Number(x.day.slice(8))), word || (x.work ? short(x.work) : ''), `${dayName(x.day)}${x.name && ` ${x.name}`}, ${word || (x.work ? timeText(x.work) : '안 나옴')}`, {
          red: x.name || weekday(x.day) === '일',
          far: !x.mine || !x.here,
          word,
          miss: x.kind === 'gone',
          fixed: (x.day in marks && !marks[x.day].plan && !marks[x.day].clock) || [first, last].includes(x.day), // 근무표나 출퇴근 기록에서 옮긴 것은 손으로 고친 것이 아니다
        });
      });
      const month = nameOf(week.sunday);
      const [text, label] = packed ? ['포함', `${way === 'month' ? '월급' : '시급'}에 들어 있음`] : !week.mine ? [month, `${month} 급여에 넣음`] : week.rest ? [short(week.rest), timeText(week.rest)] : ['-', '붙지 않음'];
      look(`w${week.sunday}`, '', text, `${korean(week.monday)}부터 한 주의 주휴수당, ${label}`, {
        sun: true,
        no: packed || !week.mine || !week.rest,
        word: packed || !week.mine,
        far: !week.mine,
        fixed: week.set !== undefined,
      });
    });
  }

  // ---- 열린 자리
  function setMark(day, kind, minutes) {
    const marks = without(read().marks, day);
    if (kind) {
      marks[day] = kind === 'work' ? { kind, minutes } : { kind };
    }
    write(kind === 'work' ? { marks, often: minutes } : { marks });
  }

  function dayPane(x) {
    const { marks, often, now, ...edges } = read();
    const mark = marks[x.day];
    const kind = !x.agreed && mark?.kind === 'off' ? '' : mark?.kind ?? '';
    const minutes = mark?.minutes ?? (x.agreed || often || Math.max(...now.who.hours) || 300);
    title.textContent = `${dayName(x.day)}${x.name && ` ${x.name}`}`;
    const list = !x.agreed
      ? [['', '안 나옴'], ['work', '일함']]
      : x.red
        ? [['', '쉬고 돈을 줌'], ['work', '일함']]
        : [['', `정한 대로 ${timeText(x.agreed)}`], ['work', mark?.clock ? '일한 시간' : '다른 시간'], ['gone', '결근'], ['off', kind !== 'off' ? '가게가 쉼' : mark.plan ? '근무표에 없음' : mark.clock ? '쉬기로 함' : '가게가 쉼'], ['paid', now.five ? '연차' : '돈 주고 쉼']];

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
    const edge = (key, other, text) => tick(text, edges[key] === x.day, (on) => {
      const next = { first: edges.first, last: edges.last, [key]: on ? x.day : '' };
      write(next.first && next.last && next.first > next.last ? { ...next, [other]: '' } : next);
      fillPane();
    });
    inside.replaceChildren(...[
      x.here && pick('이날 어땠나요?', list, kind, (to) => {
        setMark(x.day, to, minutes);
        fillPane();
      }),
      now.way === 'month' && kind === 'gone' && h('p', '결근해도 월급은 저절로 줄지 않습니다. 빼기로 한 금액이 있으면 아래의 뺄 돈에 적으세요.'),
      x.here && kind === 'work' && h('div.step', step('-30분', -STEP), h('span.cell.unit', input, h('i', '시간')), step('+30분', STEP)),
      h('div.edges', edge('first', 'last', '처음 나온 날'), edge('last', 'first', '마지막 날')),
    ].filter(Boolean));
  }

  function weekPane(week) {
    const { gives, now } = read();
    title.textContent = `${korean(week.monday)}~${korean(week.sunday)} 주휴수당`;
    const value = week.set === undefined ? '' : String(week.set);
    inside.replaceChildren(...[
      h('p', whyRest(week, now)),
      !now.packed && week.why !== 'away' && pick('이 주의 주휴수당', [['', '규칙대로'], ['true', '주기'], ['false', '안 주기']], value, (to) => {
        write({ gives: { ...without(gives, week.sunday), ...(to && { [week.sunday]: to === 'true' }) } });
        fillPane();
      }),
    ].filter(Boolean));
  }

  function fillPane() {
    const controls = () => [...inside.querySelectorAll('input')];
    const at = controls().indexOf(document.activeElement);
    const { weeks } = read().now.sums;
    opened[0] === 'w' ? weekPane(weeks.find(x => x.sunday === opened.slice(1))) : dayPane(weeks.flatMap(x => x.days).find(x => x.day === opened));
    controls()[at]?.focus({ preventScroll: true });
    sayChange();
  }

  // 고친 것 하나 때문에 급여가 얼마나 달라졌는지
  function sayChange() {
    const { marks, gives, first, last, now } = read();
    const sunday = opened[0] === 'w' && opened.slice(1);
    const before = sunday
      ? sunday in gives && { gives: without(gives, sunday) }
      : opened in marks
        ? { marks: without(marks, opened) }
        : first === opened ? { first: '' } : last === opened && { last: '' };
    const gap = before ? now.pay - payIf(before) : 0;
    const words = gap ? `${nameOf(now.month)} 급여가 ${won(Math.abs(gap))} ${gap > 0 ? '늘었습니다' : '줄었습니다'}.` : '';
    if (change.textContent !== words) {
      change.textContent = words;
    }
  }

  return {
    draw() {
      const all = read();
      if (drawn !== all.now.month) {
        open('');
        make(all.now.sums);
        drawn = all.now.month;
      }
      fill(all);
      opened && sayChange();
    },
    close: () => open(''),
    refill: () => opened && fillPane(),
  };
}
