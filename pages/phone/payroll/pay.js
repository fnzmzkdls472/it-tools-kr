// 이체할 돈: 은행 앱에 붙여 넣을 계좌와 금액을 하나씩 복사하고, 보낸 분은 보냈다고 표시한다
import { full, korean, today } from '../core/day.js';
import { copy } from '../core/send.js';
import { button, go, h, refresh, toast } from '../core/ui.js';
import { monthOf, setEntry } from './model.js';
import { bigWon, called, copyButton, mine, monthText, nameOf, screen, tell, won } from './parts.js';
import { settleTip } from './settle.js';
import { edit, month, store } from './state.js';

// 목록을 글로 적은 것. 컴퓨터 뱅킹을 쓰거나 다른 사람에게 맡길 때 쓴다
export function listText(rows, when) {
  return [
  `${monthText(when)} 급여 이체 목록`,
  ...rows.map(({ person, rest }) => [called(person), won(rest), person.bank].filter(Boolean).join(' ')),
  `합계 ${won(rows.reduce((sum, { rest }) => sum + rest, 0))}`,
  ].join('\n');
}

export function pay() {
  const when = month();
  const { rows, payday, left } = monthOf(store.data, when);
  const todo = rows.filter(({ rest }) => rest > 0);
  const done = rows.filter(({ entry, rest }) => entry.paid && rest <= 0);
  const area = h('textarea.copy', { 'readOnly': true, 'hidden': true, 'rows': 2, 'aria-label': '복사할 글' });
  const take = (text, said) => async () => toast(await copy(text, area) ? said : '여기서는 저절로 복사되지 않습니다. 맨 아래의 글을 길게 눌러 복사하세요.');
  const mark = (some, paid, said) => {
    const undo = edit(['months'], data => some.forEach(({ person, now }) => setEntry(data, person.id, when, { paid: paid && { at: today(), won: now.net } })));
    refresh();
    tell(said, undo);
  };

  const line = (row) => {
    const { person, rest, entry } = row;
    const name = called(person);
    const tip = settleTip(person, when);
    return h('div.p-pay',
      h('p.p-who', mine(name), h('b', won(rest))),
      entry.paid && h('p.small', `${nameOf(when)} 급여 ${won(row.now.net)}에서 이미 보낸 ${won(entry.paid.won)}을 뺀 돈입니다.`),
      tip && h('p.small', tip),
      person.bank ? h('p', mine(person.bank)) : h('p.small', '계좌를 적지 않았습니다. ', button('button', '적기', () => go('person', { id: person.id }), { 'aria-label': `${name} 님의 계좌 적기` })),
      h('div.p-do',
        person.bank && button('button', '계좌 복사', take(person.bank, `${name} 님의 계좌를 복사했습니다.`), { 'aria-label': `${name} 님의 계좌 복사` }),
        button('button', '금액 복사', take(String(rest), `${won(rest)}을 복사했습니다.`), { 'aria-label': `${name} 님의 금액 복사` }),
        button('button.p-sent', '보냄', () => mark([row], true, `${name} 님에게 보낸 것으로 적었습니다.`), { 'aria-label': `${name} 님에게 보냄` })));
  };

  return screen(`${nameOf(when)} 이체할 돈`, '',
    h('p.say', `급여 주는 날은 ${full(payday)}입니다. 이 화면에서 돈이 나가지는 않습니다. 복사해서 은행 앱에 붙여 넣으세요.`),
    todo.length > 0
      ? h('div.block', h('dl.total', h('dt', `${left.many}명에게 보낼 돈`), h('dd', bigWon(left.won))), todo.map(line))
      : h('p.block.none', done.length ? '모두 보냈습니다.' : `${nameOf(when)}에 보낼 돈이 없습니다.`),
    area,
    todo.length > 1 && [
      copyButton('button.btn.line', '목록을 글로 복사하기', () => listText(todo, when), '복사했습니다.'),
      button('button.plain', `${todo.length}명 모두 보낸 것으로 적기`, () => mark(todo, true, `${todo.length}명에게 보낸 것으로 적었습니다.`)),
    ],
    done.length > 0 && h('details.p-fold', { open: !todo.length }, h('summary', `보낸 분 ${done.length}명`), h('div.block', done.map(row => h('div.p-pay',
      h('p.p-who', mine(called(row.person)), h('b', won(row.entry.paid.won))),
      h('p.small', `${korean(row.entry.paid.at)}에 이체함. `, row.rest < 0 && `그 뒤에 급여가 줄어서 ${won(-row.rest)}을 더 보낸 것이 됩니다. `, button('button', '안 보낸 것으로', () => mark([row], null, `${called(row.person)} 님에게 아직 보내지 않은 것으로 적었습니다.`), { 'aria-label': `${called(row.person)} 님에게 안 보낸 것으로` })))))));
}
