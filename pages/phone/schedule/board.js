// 한 주의 근무표. 칸을 고르고 아래의 단추를 누르면 채워지고, 다음 칸으로 넘어간다
import { dateText, korean, moveDay, weekday } from '../core/day.js';
import { HOLIDAYS, isRed } from '../core/holidays.js';
import { button, go, h, jump, refresh } from '../core/ui.js';
import { TINTS } from './draw.js';
import { OFF, clearWeek, copyWeek, hoursText, isUsed, lastWeek, markOf, put, read, timeText, week, weekName } from './model.js';
import { alarm, comeBack, link, mine, moveOut, tell } from './parts.js';
import { edit, now, setWeek, store, thisWeek, weekWord } from './state.js';

let picked = null; // 고른 칸 { id: 사람, day }. 주를 옮기거나 닫으면 놓는다
const LONG = 15 * 60; // 한 주에 15시간

// 다음 칸으로 간다. 줄 끝이면 다음 사람의 첫날이고, 마지막 칸이면 놓는다
export function step() {
  const { rows, days } = week(store.data, now());
  const at = rows.findIndex(({ person }) => person.id === picked?.id) * 7 + days.indexOf(picked?.day) + 1;
  const row = rows[Math.floor(at / 7)];
  picked = picked && row ? { id: row.person.id, day: days[at % 7] } : null;
}

const tone = day => (isRed(day) ? '.sun' : weekday(day) === '토' ? '.sat' : '');
const nameOf = day => `${korean(day)} ${weekday(day)}요일`;

function table(w, choose) {
  const cell = (person, day, value) => {
    const shift = read(store.data, value);
    const time = shift && timeText(shift);
    const on = picked?.id === person.id && picked.day === day;
    const look = shift?.off ? '.off' : shift && !shift.name ? '.own' : '';
    return h('td', button(`button.cellet${look}${on ? '.on' : ''}`, shift?.name || (time ? time.split('~').map((text, i) => h('span', i ? text : `${text}~`)) : ''), event => choose({ id: person.id, day }, event), {
      'style': shift?.name && !shift.off ? `background:${TINTS[shift.color]}` : '',
      'aria-pressed': String(on),
      'aria-label': `${person.name}, ${nameOf(day)}, ${shift ? [shift.name, time].filter(Boolean).join(' ') : '비어 있음'}`,
    }));
  };
  const some = w.days.map((_, i) => w.shifts.some(({ counts }) => counts[i])); // 그날 누구라도 나오는지
  const counted = w.shifts.filter(({ counts }) => w.from >= thisWeek() || counts.some(Boolean)); // 지난주에는 그때 쓴 근무만 센다
  return h('table.week',
    h('thead', h('tr', h('th', { scope: 'col' }, h('span.sr', '이름')), w.days.map(day => h(`th${tone(day)}`, { scope: 'col' }, h('b', weekday(day)), h('small', dateText(day)))))),
    h('tbody', w.rows.map(({ person, cells }) => h('tr',
      h('th', { scope: 'row' }, person.gone ? mine(person.name) : button('button', [mine(person.name)], () => go('person', { id: person.id }))),
      cells.map((value, i) => cell(person, w.days[i], value))))),
    w.some && h('tfoot', counted.map(({ name, counts }) => h('tr',
      h('th', { scope: 'row' }, mine(name)),
      counts.map((n, i) => h('td', n || (some[i] ? h('b.minus', '0') : '')))))));
}

function weekNav(from) {
  const move = n => () => {
    picked = null;
    setWeek(moveDay(from, n * 7));
    refresh();
  };
  return h('div.month',
    button('button', '‹', move(-1), { 'aria-label': '한 주 전' }),
    h('p', h('b', weekName(from)), h('small', weekWord(from))),
    button('button', '›', move(1), { 'aria-label': '한 주 뒤' }));
}

// 비어 있는 주에는 앞의 주를 그대로 가져오게 한다
function fromLast(from) {
  const last = lastWeek(store.data, from);
  return last && h('div.notice.tip',
    h('p', '아직 비어 있습니다. 앞의 근무표를 가져와서 바뀐 칸만 고치면 됩니다.'),
    button('button.btn', `${weekName(last)} 그대로 가져오기`, () => {
      const undo = edit(['days'], data => copyWeek(data, last, from));
      tell(`${weekName(last)} 근무표를 가져왔습니다. 바뀐 칸만 고치세요.`, undo);
      refresh();
    }));
}

// 사람마다 주 시간
function sums({ rows, some }) {
  const long = rows.some(({ minutes }) => minutes >= LONG);
  return some && [
    h('h2', '사람마다 주 시간'),
    h('dl.four', rows.flatMap(({ person, minutes, count }) => [
      h('dt', mine(person.name), ' ', h('small', `${count}일`)),
      h('dd', minutes ? hoursText(minutes) : count ? '시간 없음' : '0시간'),
    ])),
    long && h('p.small', '한 주에 15시간 이상 일하기로 정한 사람에게는 주휴수당을 줘야 합니다. 근무표가 아니라 근로계약으로 정한 시간으로 봅니다.'),
  ];
}

// 보낸 뒤에 고쳤는지 알려 주는 말
function sentWord(from) {
  const sent = store.data.sent[from];
  if (!sent) {
    return '';
  }
  return from < thisWeek() || sent.mark === markOf(store.data, from)
    ? `${korean(sent.day)}에 ${sent.saved ? '저장했습니다' : '보냈습니다'}.`
    : h('b.minus', `${korean(sent.day)}에 ${sent.saved ? '저장한' : '보낸'} 뒤로 바뀐 곳이 있습니다. 다시 보내세요.`);
}

export function board() {
  const from = now();
  const { data } = store;
  const start = week(data, from);
  if (!Object.keys(data.days).length && start.rows.length) { // 처음 만든 근무표다. 첫 칸부터 고르게 한다
    picked = { id: start.rows[0].person.id, day: start.days[0] };
  }
  if (picked && !(start.days.includes(picked.day) && start.rows.some(({ person }) => person.id === picked.id))) {
    picked = null;
  }

  const [grid, info, status] = [h('div'), h('div'), h('p.small')];
  const where = h('p', { role: 'status' });
  const set = value => () => {
    store.change(data => put(data, picked.day, picked.id, value));
    step();
    paint();
    grid.querySelector('.on')?.scrollIntoView?.({ block: 'nearest' });
  };
  const key = (name, time, value, style = '') => button('button.key', [h('b', name), time && h('small', time.replace('~', '~\u200B'))], set(value), { style });
  const keys = [
    h('div.keys', data.shifts.filter(isUsed).map(shift => key(shift.name, timeText(shift), shift.id, `background:${TINTS[shift.color]}`))),
    h('div.keys', key('휴무', '', OFF), key('비우기', '', ''), button('button.key', h('b', '다른 시간'), () => go('own', picked))),
  ];
  const pad = h('div.pad', h('div.where', where, button('button', '닫기', () => {
    picked = null;
    paint();
  })), keys);
  const send = h('div', status, button('button.btn', '근무표 보내기', () => go('sheet', { from })));
  const dock = h('div.dock', pad, send);
  const tip = fromLast(from) || h('p.small', start.rows.length ? '칸을 누르고 아래에서 고르세요. 고르면 다음 칸으로 넘어갑니다.' : '함께 일하는 사람을 더하세요.');
  const clear = link('이 주 모두 비우기', '', () => {
    const undo = edit(['days', 'notes', 'sent'], data => clearWeek(data, from));
    tell(`${weekName(from)} 근무표를 비웠습니다.`, undo);
    refresh();
  });

  function choose(cell, event) {
    picked = picked?.id === cell.id && picked.day === cell.day ? null : cell;
    paint();
    if (picked && !event.detail) { // 자판으로 골랐으면 커서를 단추로 옮긴다
      keys[0].querySelector('button').focus();
    }
  }

  function paint() {
    const w = week(store.data, from);
    grid.replaceChildren(table(w, choose));
    info.replaceChildren(...[
      w.days.some(day => HOLIDAYS[day]) && h('p.small', w.days.filter(day => HOLIDAYS[day]).map(day => `${korean(day)}(${weekday(day)}) ${HOLIDAYS[day]}`).join(', ')),
      sums(w),
    ].flat().filter(Boolean));
    pad.hidden = !picked;
    send.hidden = Boolean(picked) || !w.some;
    dock.hidden = pad.hidden && send.hidden;
    dock.classList.toggle('on', !pad.hidden);
    tip.hidden = w.some;
    clear.hidden = !w.some;
    const { name } = w.rows.find(({ person }) => person.id === picked?.id)?.person ?? {};
    where.replaceChildren(...picked ? [mine(name), ` ${korean(picked.day)}(${weekday(picked.day)})`] : []);
    status.replaceChildren(sentWord(from));
  }
  paint();

  const offer = document.querySelector('.about a[href="/custom"]'); // 맞춤 제작을 받을 때만 쪽에 있다
  return h('section.screen', h('h1.sr', { tabIndex: -1 }, '근무표'), moveOut(), alarm(),
    h('div.block.wide', weekNav(from), grid, button('button.add', '＋ 사람 더하기', () => go('names'))),
    tip,
    info,
    h('div.more',
      link('근무 시간', '이름과 시간을 고치거나 더합니다', () => go('times')),
      link('한 달 시간과 급여', '한 달 동안 일한 시간을 더하고, 급여까지 계산합니다', () => go('month')),
      clear,
      link('가게 이름과 모양', '가게 이름, 한 주의 시작, 맨 아래 글씨', () => go('look')),
      link('적은 것 보관하기', '파일로 저장하기, 다시 불러오기, 되돌리기', () => go('keep')),
      link('쓰는 순서와 자주 묻는 것', '', () => jump(document.querySelector('.about'))),
      offer && link('쓰던 양식 그대로 만들기', '맞춤 제작입니다. 값은 무료로 알려 드립니다', () => offer.click()),
      comeBack()),
    dock);
}
