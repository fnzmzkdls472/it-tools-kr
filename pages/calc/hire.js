// 직원 인건비 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { WORKS, hire } from './hire-calc.js';
import { $, keepChoices, moneyField, tooSmall, won } from './shared.js';

const keep = keepChoices([$('work'), $('retire')]);
const typedPay = moneyField($('pay'), $('pay-say'), 1e8, run);
const typedMeal = moneyField($('meal'), $('meal-say'), 200001, run);

function run() {
  keep();
  const [pay, meal] = [typedPay(), typedMeal()];
  if (meal.bad && $('meal-say').textContent.includes('적은 금액')) {
    $('meal-say').textContent = '세금이 붙지 않는 식대는 한 달 20만 원까지입니다. 넘는 돈은 월급에 더해 적으세요.';
  }
  $('out').hidden = tooSmall(pay, $('pay-say'), 2500000) || pay.bad || meal.bad;
  if ($('out').hidden) {
    return;
  }
  const work = Number($('work').value || 0);
  const p = hire({ pay: pay.amount, meal: meal.amount, work, retire: $('retire').checked });
  $('example').hidden = pay.own;
  $('o-total').textContent = won(p.total);
  $('o-sent').textContent = won(p.sent);
  const lines = [
    ['월급', pay.amount + meal.amount],
    ['국민연금', p.pension],
    ['건강보험, 장기요양', p.health + p.care],
    ['고용보험', p.job],
    [`산재보험 (${WORKS[work][0]})`, p.hurt],
    ['퇴직금으로 쌓을 돈', p.later],
  ];
  $('few').innerHTML = lines.filter(([, amount]) => amount).map(([name, amount]) => `<dt>${name}</dt><dd>${won(amount)}</dd>`).join('');
  $('why').textContent = `월급의 ${p.times.toFixed(2)}배입니다. 한 해로는 ${won(p.year)}이 듭니다. 직원에게서는 보험료와 세금 ${won(p.cut)}을 떼고 보냅니다.`;
}

for (const input of [$('work'), $('retire')]) {
  input.addEventListener('change', run);
}
run();
