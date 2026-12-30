// 센 것을 가져가는 자리: 엑셀 받기, 급여대장에 붙일 차례로 복사하기
import { button, h } from '../phone/core/ui.js';
import { fileOf, take } from '../rescue/shown.js';
import { daysOff, offWords } from './choose.js';
import { inOrder } from './desk.js';
import { file, ledgerText, peopleText } from './make.js';
import { comma, dated, long, short } from './words.js';

// 복사하고, 되었는지 그 아래에 알린다. 저절로 복사되지 않는 브라우저에서는 글을 보여 준다
export function copier(ctx, label) {
  const area = h('textarea.copy', { 'readOnly': true, 'hidden': true, 'rows': 5, 'aria-label': label });
  const said = h('p.v-say', { role: 'status' });
  const copying = async (text, words) => {
    said.textContent = await ctx.copy(text, area) ? words : '여기서는 저절로 복사되지 않습니다. 아래 글을 길게 눌러 모두 고른 다음 복사하세요.';
  };
  return { copying, said, area };
}

export function givePart(ctx) {
  const { now, book, rules, has, hourly, names, unfold } = ctx;
  const { people } = now;
  const spot = h('div.s-spot');
  const left = now.sum.look;
  const month = now.span.from.slice(0, 7) === now.span.until.slice(0, 7) ? `${Number(now.span.from.slice(5, 7))}월` : `${now.span.from.slice(5).replace('-', '.')}~${now.span.until.slice(5).replace('-', '.')}`;
  const make = async () => {
    spot.replaceChildren(h('p.v-say', { role: 'status' }, '만들고 있습니다.'));
    const made = await file({ now, book, rules, has, holidays: daysOff(ctx).length ? offWords(rules) : [] }).catch(() => undefined);
    if (!made) {
      spot.replaceChildren(h('p.v-say.s-bad', { role: 'status' }, '파일을 만들지 못했습니다. 다시 눌러 주세요.'));
      return;
    }
    const one = fileOf({ name: `${month} 근무시간.xlsx`, parts: made.parts });
    spot.replaceChildren(h('p.v-small.s-made', one.name), ...take(one, !matchMedia('(hover: none)').matches).filter(Boolean));
  };
  const { copying, said, area } = copier(ctx, '복사할 표');
  const order = names.trim() ? inOrder(people, names) : { lines: people.map(person => ({ name: person.label, person })), left: [], lost: [] };
  const heavy = people.filter(x => x.sum.offMore > 0);
  return [
    h('h3', { id: 'give', tabIndex: -1 }, '센 시간 가져가기'),
    left > 0 && h('p.v-say', `아직 세지 않은 날이 ${comma(left)}일 있습니다. 그대로 받으셔도 되고, 파일의 ‘확인할 곳’에도 적어 드립니다.`),
    h('div.go', button('button.btn', '엑셀 파일로 받기', make, { 'data-key': 'make' })),
    spot,
    h('p.v-small', '사람마다, 날마다, 주마다 센 시간과 세는 규칙이 시트로 나뉘어 있습니다.'),
    h('div.go', button('button.btn.line', '사람마다 센 표 복사하기', () => copying(peopleText(people), '복사했습니다. 엑셀의 빈 칸을 누르고 붙여 넣으세요.'), { 'data-key': 'copypeople' })),
    h('details.n-fold', { open: unfold.has('ledger'), ontoggle: event => ctx.fold('ledger', event.target.open) }, h('summary', '급여대장에 옮길 차례로 복사하기'),
      h('p.v-text', '무료 ', h('a', { href: '/excel/payroll' }, '급여대장 엑셀'), '의 ‘적는 곳’에 맞춘 차례입니다. 이름, 일한 날, 일한 시간, 시간급, 연장, 야간, 휴일을 한꺼번에 붙여 넣습니다.'),
      h('fieldset.n-ask', h('legend', '시급으로 드리는 분을 눌러 주세요'), h('p.v-small', '그분들만 ‘시간급’ 칸에 연장과 휴일을 뺀 시간을 적습니다.'), h('div.n-chips', ...people.slice(0, 200).map(x => h('label.n-chip', h('input', { 'type': 'checkbox', 'checked': hourly.has(x.key), 'data-key': `hour${x.key}`, 'onchange': () => ctx.hour(x.key) }), h('span', short(x.label, 14)))))),
      h('label.n-in.n-names', h('span', '급여대장에 적힌 이름 차례로 맞추려면, 그 이름들을 복사해서 붙여 넣으세요'), h('textarea.s-text', { 'rows': 4, 'spellcheck': false, 'autocomplete': 'off', 'value': names, 'data-key': 'names', 'onchange': event => ctx.name(event.target.value) })),
      order.lost.length > 0 && h('p.v-say.s-bad', `기록에서 찾지 못한 이름은 빈 줄로 둡니다: ${order.lost.slice(0, 8).map(x => short(x.name, 12)).join(', ')}${order.lost.length > 8 ? ' …' : ''}`),
      order.left.length > 0 && h('p.v-say.s-bad', `붙여 넣은 이름에 없는 분: ${order.left.slice(0, 8).map(x => short(x.label, 12)).join(', ')}${order.left.length > 8 ? ' …' : ''}`),
      heavy.length > 0 && h('p.v-say', `휴일에 8시간을 넘게 일한 분이 있습니다(${heavy.slice(0, 5).map(x => `${short(x.label, 12)} ${long(x.sum.offMore)}`).join(', ')}). 휴일 칸에 함께 넣어 드리니, 곱하는 값이 다르면 따로 적으세요.`),
      h('div.go', button('button.btn.line', '급여대장 차례로 복사하기', () => copying(ledgerText(order.lines, hourly), '복사했습니다. 급여대장의 첫 이름 칸을 누르고 붙여 넣으세요.'), { 'data-key': 'copyledger' }))),
    said, area,
  ];
}

// 여기서 고친 날들. 하나씩 되돌릴 수 있다
export function editsPart(ctx) {
  const list = ctx.now.people.flatMap(x => x.days.filter(y => y.read.marks.includes('edited')).map(y => ({ key: x.key, label: x.label, date: y.date })));
  return list.length > 0 && h('details.n-fold', { open: ctx.unfold.has('edits'), ontoggle: event => ctx.fold('edits', event.target.open) }, h('summary', `여기서 고친 날 ${comma(list.length)}일`), h('ul.n-own', ...list.slice(0, 200).map(({ key, label, date }) => h('li', h('span', `${short(label)} ${dated(date)}`), button('button.s-link', '되돌리기', () => ctx.edit(key, date, null), { 'data-key': `back${key}|${date}` })))));
}
