// 가산세 계산 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { full, korean, moveDay, weekday } from '../phone/core/day.js';
import { FROM, LIMIT, late, monthsAfter, steps } from './late-calc.js';
import { $, dayField, emptyDay, keepChoices, moneyField, won } from './shared.js';

const whats = [...document.querySelectorAll('input[name=what]')];
const which = $('which');
const keep = keepChoices([which, ...whats, $('due'), $('day')]);
const otherDue = emptyDay($('due'), $('due-text'), run);
const pickedDay = dayField($('day'), $('day-text'), run);
const typed = moneyField($('amount'), $('amount-say'), LIMIT, run);
const dated = day => `${korean(day)}(${weekday(day)})`;

function run() {
  const { amount, own, bad } = typed();
  const { day } = pickedDay(0);
  keep();
  const picked = which.selectedOptions[0].dataset;
  const staff = picked.kind === 'staff';
  $('what-field').hidden = staff;
  $('due-field').hidden = Boolean(picked.due);
  const chosen = otherDue();
  const due = picked.due || chosen;
  const old = Boolean(due) && due < FROM;
  $('due-say').textContent = old ? `${full(FROM)}부터의 마감만 계산합니다. 더 오래된 것은 세무서에서 고지서를 받으셨을 수 있습니다.` : '';
  const stop = bad || !due || old || !day;
  $('out').hidden = stop;
  $('plan').hidden = stop;
  if (stop) {
    return;
  }
  const what = staff ? 'staff' : whats.find(x => x.checked).value;
  const early = day <= due;
  const r = late({ what, amount, due, day });
  $('example').hidden = own;
  $('early').hidden = !early;
  $('early').textContent = early ? `마감이 ${dated(due)}이라 아직 늦지 않았습니다. 그날까지 신고하고 내면 가산세가 없습니다.` : '';
  $('late').hidden = early;
  $('o-sum').textContent = won(r.sum);
  $('o-total').textContent = won(r.total);
  $('l-fine').textContent = { none: '무신고 가산세', less: '과소신고 가산세', pay: '신고 가산세', staff: '늦게 낸 가산세 3%' }[what];
  $('o-fine').textContent = won(r.fine);
  $('l-day').textContent = `이자처럼 붙는 것 (${r.days}일)`;
  $('o-day').textContent = won(r.interest);
  $('why').textContent = what === 'pay'
    ? '신고를 제때 해서 신고 가산세는 없습니다. 늦은 날만큼만 붙습니다.'
    : what === 'staff'
      ? '원천세는 신고가 아니라 돈을 늦게 낸 것에 붙습니다. 둘을 합쳐 낼 세금의 10%까지입니다.'
      : `원래 ${won(r.base)}인데 ${r.cut ? `빨리 해서 ${r.cut}% 깎였습니다.` : '늦어서 깎이지 않습니다.'}`;

  // 언제 하면 얼마인지
  const last = what === 'none' || what === 'less'
    ? steps(what, due)
    : [[moveDay(due, 7)], [monthsAfter(due, 1)], [monthsAfter(due, 3)], [monthsAfter(due, 6)], [monthsAfter(due, 12)]];
  $('rows').replaceChildren(...last.map(([end]) => {
    const row = document.createElement('tr');
    const passed = !early && day > end;
    [`${end.slice(0, 4) === due.slice(0, 4) ? '' : `${end.slice(0, 4)}년 `}${dated(end)}까지`, passed ? '지남' : won(late({ what, amount, due, day: end }).sum)].forEach((text, i) => {
      const cell = document.createElement('td');
      cell.textContent = text;
      cell.className = i ? 'r' : '';
      row.append(cell);
    });
    return row;
  }));
}

for (const input of [which, ...whats]) {
  input.addEventListener('change', run);
}
run();
