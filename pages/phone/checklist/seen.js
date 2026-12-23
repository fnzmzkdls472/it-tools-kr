// 점검 한 번: 무엇을 보았고 어떻게 했는지. 사장님이나 단체방에 글로 알린다
import { back, button, go, h } from '../core/ui.js';
import { dayText, dueOf, isBad, lateText, markText, problems, reportText, spanOf, stateText } from './model.js';
import { copyButton, gone, mine, screen, tell } from './parts.js';
import { dropRuns, listOf, runOf, store } from './state.js';

export function seen({ id }) {
  const run = runOf(id);
  const list = run && listOf(run.list);
  if (!list) {
    return gone();
  }
  const { marks, says } = run;
  const bad = problems(list, run).length > 0;
  return screen([mine(list.name), h('small', dayText(run.day))], '',
    h('div.block',
      h(`p.verdict${bad ? '.minus' : ''}`, h('b', stateText(list, run)), h('small', mine([run.at, run.who, list.place].filter(Boolean).join(', ')))),
      h('ul.results', dueOf(list, run).map((item) => {
        const wrong = isBad(item, marks[item.id]);
        return h(`li${wrong ? '.bad' : ''}`, h('span', mine(item.name)), h('b', { 'aria-label': { o: '이상 없음', x: '이상 있음' }[marks[item.id]] ?? (markText(item, marks[item.id]) || '안 봄') }, markText(item, marks[item.id])), wrong && says[item.id] && h('p', mine(says[item.id])));
      })),
      run.memo && h('p.memo', mine(run.memo)),
      lateText(run) && h('p.memo', lateText(run))),
    copyButton('button.btn', '알리는 글 복사하기', () => reportText(list, run, store.data.shop), '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.'),
    h('div.acts',
      button('button.btn.line', '고치기', () => go('check', { list: list.id, run: id })),
      button('button.btn.line', '표 보기', () => go('paper', { list: list.id, span: spanOf(list, run.day) }))),
    button('button.btn.line.del', '이 점검 지우기', () => {
      const undo = dropRuns([id]);
      back();
      tell('지웠습니다.', undo);
    }));
}
