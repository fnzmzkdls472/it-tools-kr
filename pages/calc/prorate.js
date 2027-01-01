// 달 중간에 들어오거나 그만둔 직원의 월급 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { comma } from '../phone/core/money.js';
import { full, korean, weekday } from '../phone/core/day.js';
import { lastDay } from '../phone/payroll/model.js';
import { FROM, LIMIT, TO, prorate, restDay } from './prorate-calc.js';
import { $, closeOnEnter, countField, decimal, emptyDay, keepChoices, letterButtons, moneyField, today, tooSmall, won } from './shared.js';

const kinds = [...document.querySelectorAll('input[name=kind]')];
const works = [...document.querySelectorAll('input[name=work]')];
const keep = keepChoices([...kinds, ...works, $('from'), $('to')]);
const start = emptyDay($('from'), $('from-text'), run);
const end = emptyDay($('to'), $('to-text'), run);
const typedPay = moneyField($('pay'), $('pay-say'), LIMIT, run);
const typedHours = countField($('hours'), $('hours-say'), 8.001, run, decimal);
const clear = letterButtons({ sendButton: $('send'), copyButton: $('copy'), said: $('said'), area: $('by-hand') }, () => $('letter').textContent);
const good = day => day >= FROM && day <= TO;

// 고른 날이 없으면 이달 16일에 들어왔거나 15일에 그만둔 것으로 보여 준다
function term(kind) {
  const [first, last] = [kind === 'out' ? '' : start(), kind === 'in' ? '' : end()];
  const now = today().slice(0, 7);
  const own = kind === 'both' ? Boolean(first && last) : Boolean(first || last);
  const from = first || (kind === 'out' ? `${(last || now).slice(0, 7)}-01` : `${last && kind === 'both' ? last.slice(0, 7) : now}-16`);
  const to = last || (kind === 'out' ? `${now}-15` : lastDay(from.slice(0, 7)));
  return { from, to, own };
}

function run() {
  keep();
  const kind = kinds.find(x => x.checked).value;
  $('from-field').hidden = kind === 'out';
  $('to-field').hidden = kind === 'in';
  const pay = typedPay();
  const { amount: monthly, own } = pay;
  const bad = tooSmall(pay, $('pay-say'), 2500000) || pay.bad;
  const typed = typedHours();
  const hours = typed.own && typed.n ? typed.n : 8;
  const week = works.filter(x => x.checked).map(x => x.value).join('');
  const { from, to, own: picked } = term(kind);
  const wrong = !good(from) || !good(to)
    ? `${full(FROM)}부터 ${full(TO)}까지만 셉니다.`
    : from.slice(0, 7) !== to.slice(0, 7)
      ? '같은 달의 두 날을 골라 주세요. 온전히 일한 달은 월급을 그대로 줍니다.'
      : from > to
        ? '마지막 날이 첫날보다 앞에 있습니다.'
        : !week ? '일하는 요일을 하나 이상 골라 주세요.' : '';
  const stop = bad || typed.bad || Boolean(wrong);
  $('wrong').textContent = wrong;
  $('out').hidden = stop;
  $('mine').hidden = stop || !own;
  $('wait').hidden = stop || own;
  if (stop) {
    return;
  }

  const p = prorate({ monthly, from, to, works: week, hours });
  $('example').hidden = own && picked;
  $('o-top').textContent = won(p.pay);
  $('o-days').textContent = `${p.all}일 가운데 ${p.days}일`;
  $('o-calendar').textContent = won(p.calendar);
  $('o-paid').textContent = won(p.byPaid);
  $('o-least').textContent = won(p.least);
  const rest = weekday(from) && restDay(week);
  $('l-paid').textContent = `유급일 (${p.paidAll}일 중 ${p.paid}일)`;
  $('why').textContent = p.low
    ? `달력으로 셈하면 ${won(p.calendar)}인데, 그동안 일한 시간을 최저시급으로 셈한 ${won(p.least)}보다 적습니다. 그래서 최저시급으로 셈한 금액을 줍니다.`
    : `월급 ${won(monthly)} ÷ ${p.all}일 × ${p.days}일입니다. 쉬는 날도 날수에 넣습니다.`;
  $('time').textContent = `최저시급은 일한 날 ${p.worked}일${p.rests ? `과 주휴일(${rest}요일) ${p.rests}일` : ''}의 ${comma(Math.round(p.time * 10) / 10)}시간으로 셌습니다.`;

  const name = $('memo').value.trim();
  const range = p.days === 1 ? korean(from) : `${korean(from)}부터 ${korean(to)}까지`;
  const letter = [
    `${Number(from.slice(5, 7))}월 급여 안내`,
    name && `받는 분: ${name}`,
    `일한 기간: ${range} ${p.days}일`,
    `한 달 월급: ${won(monthly)}`,
    p.low
      ? `셈한 법: 최저시급 ${won(p.wage)} × ${comma(p.time)}시간${p.rests ? '(주휴 포함)' : ''}`
      : `셈한 법: ${won(monthly)} ÷ ${p.all}일 × ${p.days}일`,
    `이번 달 급여: ${won(p.pay)}`,
    '여기에서 세금과 4대보험료를 떼고 보내 드립니다.',
  ].filter(Boolean).join('\n');
  if (letter !== $('letter').textContent) {
    $('letter').textContent = letter;
    clear();
  }
}

for (const input of [...kinds, ...works]) {
  input.addEventListener('change', run);
}
$('memo').addEventListener('input', run);
closeOnEnter($('memo'));
run();
