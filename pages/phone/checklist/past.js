// 점검표 하나: 지난 점검을 달력(하루 한 번)이나 줄로 보고, 표로 뽑는다
import { moveDay, parts, today, weekday } from '../core/day.js';
import { isRed } from '../core/holidays.js';
import { back, button, go, h, replace } from '../core/ui.js';
import { stepButton } from './board.js';
import { dayText, daysOf, moveSpan, problems, runsOf, spanOf, spanText, stateText, unseen } from './model.js';
import { gone, link, mine, screen, tell } from './parts.js';
import { dropList, listOf, store } from './state.js';

// 앞뒤로 옮기는 파란 줄. span: '2027-01' 이나 '2027'
export function mover(span, small, show) {
  const word = span.length > 4 ? '달' : '해';
  return h('div.month',
    button('button', '‹', () => show(moveSpan(span, -1)), { 'aria-label': `앞의 ${word}` }),
    h('p', h('b', spanText(span)), small && h('small', small)),
    button('button', '›', () => show(moveSpan(span, 1)), { 'aria-label': `다음 ${word}` }));
}

// 달력의 한 칸. 점검한 날에는 ○ 나 × 가 있고, 빈 날을 누르면 그날 것을 적는다
function cell(list, day, run, now) {
  const [, , d] = parts(day);
  const bad = run && problems(list, run).length;
  const [sign, say] = !run ? ['', '점검하지 않음'] : bad ? [`×${bad > 1 ? bad : ''}`, stateText(list, run)] : unseen(list, run).length ? ['△', stateText(list, run)] : ['○', '이상 없음'];
  const tone = isRed(day) ? '.sun' : weekday(day) === '토' ? '.sat' : '';
  return h('td', button(`button${tone}${bad ? '.bad' : ''}${day === now ? '.today' : ''}`, [h('b', String(d)), h('small', sign)], () => (run ? go('seen', { id: run.id }) : go('check', { list: list.id, day })), {
    'disabled': day > now,
    'aria-label': `${dayText(day)}, ${say}`,
  }));
}
function calendar(list, span, runs, now) {
  const days = daysOf(span);
  const none = '일월화수목금토'.indexOf(weekday(days[0])); // 첫 주에서 비어 있을 칸 수
  const weeks = Array.from({ length: Math.ceil((none + days.length) / 7) }, (_, week) => Array.from({ length: 7 }, (_, i) => {
    const day = days[week * 7 + i - none];
    return day ? cell(list, day, runs.find(run => run.day === day), now) : h('td');
  }));
  return h('table.cal', h('thead', h('tr', [...'일월화수목금토'].map((name, i) => h(`th${['.sun', '', '', '', '', '', '.sat'][i]}`, { scope: 'col' }, name)))), h('tbody', weeks.map(week => h('tr', week))));
}

export function past({ id, span }) {
  const list = listOf(id);
  if (!list) {
    return gone();
  }
  const { data } = store;
  const now = today();
  const at = span ?? spanOf(list, now);
  const runs = runsOf(data, id, at);
  const bad = runs.filter(run => problems(list, run).length).length;
  const daily = list.often === 'day';
  return screen([mine(list.name), list.place && h('small', mine(list.place))], '',
    h('div.block',
      mover(at, runs.length ? `${runs.length}번 점검, ${bad ? `이상 있던 날 ${bad}번` : '이상 없음'}` : '점검한 것이 없습니다', next => replace('past', { id, span: next })),
      daily
        ? calendar(list, at, runs, now)
        : [...runs].reverse().map(run => button('button.entry', [h('b', `${dayText(run.day)} ${run.at}`.trim()), h(problems(list, run).length ? 'small.minus' : 'small', mine(run.who), `, ${stateText(list, run)}`)], () => go('seen', { id: run.id })))),
    daily && h('p.small', '○ 이상 없음, × 이상 있음, △ 안 본 것 있음. 빈 날을 누르면 그날 것을 적습니다. 늦게 적은 것은 표에 적은 날이 함께 나옵니다.'),
    h('div.more',
      !daily && link('지난 날 것 적기', '늦게 적은 것은 표에 적은 날이 함께 나옵니다', () => go('check', { list: id, day: moveDay(now, -1) })),
      link('점검할 것 고치기', '이름, 점검할 것, 얼마나 자주 하는지, 표 모양', () => go('edit', { id })),
      link('종이에 뽑을 빈 표', '이 점검표를 손으로 적을 수 있게 뽑습니다', () => go('paper', { list: id, blank: true }))),
    button('button.btn.line.del', '이 점검표 지우기', () => {
      const undo = dropList(id);
      back();
      tell('점검표와 지난 점검을 지웠습니다.', undo);
    }),
    h('div.dock', h('div.acts', stepButton(list), button('button.btn.line', at.length > 4 ? `${parts(at)[1]}월 표 보기` : `${at}년 표 보기`, () => go('paper', { list: id, span: at }), { disabled: !runs.length }))));
}
