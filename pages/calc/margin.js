// 마진 계산 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { margin, priceOf } from './margin-calc.js';
import { $, countField, decimal, keepChoices, moneyField, won } from './shared.js';

const ways = [...document.querySelectorAll('input[name=way]')];
const taxes = [...document.querySelectorAll('input[name=tax]')];
const keep = keepChoices([...ways, ...taxes, $('taxed')]);
const percent = text => decimal(text.replace(/\s*[%％]\s*$/, ''));
const typedPaid = moneyField($('paid'), $('paid-say'), 1e9, run);
const typedPrice = moneyField($('price'), $('price-say'), 1e9, run);
const typedShip = moneyField($('ship'), $('ship-say'), 1e8, run);
const typedWant = countField($('want'), $('want-say'), 100, run, percent);
const typedFee = countField($('fee'), $('fee-say'), 100, run, percent);
const minus = n => (n < 0 ? `-${won(-n)}` : won(n));
const show = x => `${(Math.round(x * 1000) / 10).toLocaleString('ko-KR')}%`;

function run() {
  keep();
  const back = ways[1].checked; // 마진율로 판매가를 찾는다
  $('price-field').hidden = back;
  $('want-field').hidden = !back;
  const tax = taxes.find(x => x.checked).value;
  $('taxed-field').hidden = tax !== 'plain';
  const [paid, ship, fee] = [typedPaid(), typedShip(), typedFee()];
  const goal = back ? typedWant() : typedPrice();
  const all = { paid: paid.amount, ship: ship.amount, fee: fee.n, tax, taxed: $('taxed').checked };
  const want = back && goal.own ? goal.n : 30;
  const price = back ? priceOf({ ...all, want }) : goal.amount;
  const bad = [paid, ship, fee, goal].some(x => x.bad);
  $('wrong').textContent = !bad && price === null ? '바라는 마진율과 수수료를 더하면 100%가 넘습니다. 하나를 낮춰 주세요.' : '';
  $('out').hidden = bad || !price;
  if ($('out').hidden) {
    return;
  }
  const p = margin({ ...all, price });
  $('example').hidden = paid.own || goal.own;
  $('l-top').textContent = back ? '받을 판매가' : '하나 팔면 남는 돈';
  $('o-top').textContent = back ? won(price) : minus(p.left);
  $('l-next').textContent = back ? '하나 팔면 남는 돈' : '마진율';
  $('o-next').textContent = back ? minus(p.left) : show(p.rate);
  const lines = [
    ['판매가', won(price)],
    [tax === 'easy' ? '낼 부가세 1.5%' : '판매가에 든 부가세', p.vat && `-${won(p.vat)}`],
    [tax === 'plain' ? '물건값, 배송비 (부가세 뺌)' : '물건값, 배송비', `-${won(p.spent)}`],
    [tax === 'plain' ? '수수료 (부가세 뺌)' : '수수료', p.cut && `-${won(p.cut)}`],
    ['남는 돈', minus(p.left)],
  ];
  $('few').innerHTML = lines.filter(([, text]) => text).map(([name, text]) => `<dt>${name}</dt><dd>${text}</dd>`).join('');
  $('why').textContent = p.left < 0
    ? '팔수록 손해입니다. 판매가를 올리거나 사 오는 값을 낮춰야 합니다.'
    : `마진율은 판매가에서 남는 몫 ${show(p.rate)}, 원가에 얹은 몫(마크업)은 ${show(p.on)}입니다.`;
}

for (const input of [...ways, ...taxes, $('taxed')]) {
  input.addEventListener('change', run);
}
run();
