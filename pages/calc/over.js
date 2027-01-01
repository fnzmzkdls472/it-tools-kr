// 연장, 야간, 휴일수당 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { YEARS } from '../wage/numbers.js';
import { LIMIT, dayPay, minutes, restFor } from './over-calc.js';
import { $, countField, keepChoices, moneyField, today, tooSmall, won } from './shared.js';

const ways = [...document.querySelectorAll('input[name=way]')];
const kinds = [...document.querySelectorAll('input[name=kind]')];
const keep = keepChoices([...ways, ...kinds, $('five'), $('more'), $('from'), $('to'), $('rest')]);
const hourly = moneyField($('wage'), $('wage-say'), LIMIT, run);
const monthly = moneyField($('salary'), $('salary-say'), LIMIT, run);
const typedDays = countField($('days'), $('days-say'), 32, run);
const NAMES = { plain: '여덟 시간까지', over: '연장', red1: '휴일 (8시간까지)', red2: '휴일 (8시간 넘은 것)', night: '밤 10시~6시' };

const time = n => [Math.floor(n / 60) && `${Math.floor(n / 60)}시간`, n % 60 && `${n % 60}분`].filter(Boolean).join(' ') || '0시간';

function run() {
  keep();
  const salary = ways[1].checked;
  $('wage-field').hidden = salary;
  $('salary-field').hidden = !salary;
  const red = kinds[1].checked;
  $('more-field').hidden = red;
  const pay = (salary ? monthly : hourly)();
  const small = salary && tooSmall(pay, $('salary-say'), 2500000);
  const year = today().slice(0, 4);
  const least = YEARS[year]?.wage;
  if (!salary && pay.own && pay.amount < least) {
    $('wage-say').textContent = `${year}년 최저시급 ${won(least)}보다 적습니다.`;
  }
  const count = typedDays();
  const [from, to] = [minutes($('from').value || '09:00'), minutes($('to').value || '22:00')];
  const rest = Number($('rest').value || 60);
  const days = count.n || 1;
  const five = $('five').checked;
  const p = dayPay({ pay: pay.amount, salary, five, days, from, to, rest, red, more: !red && $('more').checked });
  const wrong = p.work <= 0 ? '일한 시간보다 쉰 시간이 깁니다. 시간을 다시 골라 주세요.' : '';
  $('wrong').textContent = wrong;
  $('out').hidden = Boolean(wrong) || small || pay.bad || count.bad;
  if ($('out').hidden) {
    return;
  }
  $('example').hidden = pay.own;
  $('l-top').textContent = salary ? '월급에 더할 수당' : days > 1 ? `${days}일치 줄 돈` : '그날 줄 돈';
  $('o-top').textContent = won(p.give);
  $('o-work').textContent = time(p.work);
  $('few').innerHTML = Object.entries(NAMES).filter(([key]) => p[key] > 0 && (p.lines[key] > 0 || (key === 'plain' && salary))).map(([key, name]) => {
    const rate = { plain: '', over: five ? ' × 1.5' : '', red1: five ? ' × 1.5' : '', red2: five ? ' × 2' : '', night: ' × 0.5' }[key];
    return `<dt>${name}<small>${time(p[key])}${rate}</small></dt><dd>${key === 'plain' && salary ? '월급에 있음' : won(p.lines[key])}</dd>`;
  }).join('');
  $('why').textContent = [
    salary && `월급 ${won(pay.amount)}을 209시간으로 나눈 시급 ${won(p.hour)}으로 셌습니다.`,
    !five && '4명까지인 가게는 더 얹지 않고 일한 시간만큼만 줍니다.',
    five && p.night > 0 && '밤에 일한 시간은 다른 수당에 절반을 한 번 더 얹습니다.',
    five && !p.night && !p.over && !red && '하루 8시간까지의 낮 근무라 더 얹을 것이 없습니다.',
  ].filter(Boolean).join(' ');
  $('why').hidden = !$('why').textContent;
  const need = restFor(p.work);
  $('rest-say').textContent = rest < need ? `${time(p.work)}을 일하면 쉬는 시간을 ${need}분 이상 줘야 합니다.` : '';
}

for (const input of [...ways, ...kinds, $('five'), $('more'), $('rest')]) {
  input.addEventListener('change', run);
}
for (const input of [$('from'), $('to')]) {
  input.addEventListener('input', run);
}
run();
