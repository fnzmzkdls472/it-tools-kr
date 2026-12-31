// 배달앱 수수료 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { PAY, TIERS, order } from './app-calc.js';
import { $, countField, decimal, keepChoices, moneyField, won } from './shared.js';

const taxes = [...document.querySelectorAll('input[name=tax]')];
const keep = keepChoices([$('tier'), $('before'), ...taxes]);
const LIMIT = 1e7;
const typedPrice = moneyField($('price'), $('price-say'), LIMIT, run);
const typedFee = moneyField($('fee'), $('fee-say'), 1e5, run);
const typedOff = moneyField($('off'), $('off-say'), LIMIT, run);
const typedCost = moneyField($('cost'), $('cost-say'), LIMIT, run);
const percent = text => decimal(text.replace(/\s*[%％]\s*$/, ''));
const typedPay = countField($('pay'), $('pay-say'), 30, run, percent);
const typedCut = countField($('cut'), $('cut-say'), 50, run, percent);

function run() {
  keep();
  const tier = TIERS[Number($('tier').value || 0)];
  $('cut-field').hidden = Boolean(tier);
  // 배달비를 적지 않으면 고른 구간의 가장 많은 금액으로 셈한다. 0원도 적을 수 있어야 해서(포장) 처음 값이 아니라 흐린 글자로 보인다
  const usual = (tier ?? TIERS[0])[3];
  $('fee').placeholder = usual.toLocaleString('ko-KR');
  $('fee-help').textContent = tier ? `가게가 내는 돈입니다. 이 구간은 지역에 따라 ${won(tier[2])}에서 ${won(tier[3])}까지입니다.` : '가게가 내는 돈을 부가세는 빼고 적으세요.';
  const [price, fee, off, cost, pay, cut] = [typedPrice, typedFee, typedOff, typedCost, typedPay, typedCut].map(read => read());
  const over = !off.bad && !price.bad && off.amount >= price.amount;
  $('wrong').textContent = over ? '할인이 음식값보다 큽니다. 금액을 다시 봐 주세요.' : '';
  $('before-field').hidden = !off.amount;
  $('out').hidden = over || [price, fee, off, cost, pay, cut].some(x => x.bad);
  if ($('out').hidden) {
    return;
  }
  const tax = taxes.find(x => x.checked).value;
  const rate = { cut: tier ? tier[1] : cut.n, pay: pay.own ? pay.n : PAY };
  const p = order({ price: price.amount, off: off.amount, before: $('before').checked, ...rate, fee: fee.own ? fee.amount : usual, cost: cost.amount, tax });
  $('example').hidden = price.own;
  $('o-bank').textContent = won(p.bank);
  $('o-taken').textContent = `${won(p.taken)} (${(p.share * 100).toFixed(1)}%)`;
  const lines = [
    [`중개 이용료 ${rate.cut}%`, p.cut],
    [`결제 수수료 ${rate.pay}%`, p.pay],
    ['배달비', p.fee],
    ['위 셋의 부가세 10%', p.vat],
  ];
  $('few').innerHTML = lines.map(([name, amount]) => `<dt>${name}</dt><dd>${won(amount)}</dd>`).join('');
  $('left-box').hidden = !cost.amount;
  $('o-left').textContent = p.left < 0 ? `-${won(-p.left)}` : won(p.left);
  $('left-why').textContent = [
    `통장에 들어올 ${won(p.bank)}에서 재료비 ${won(cost.amount)}`,
    p.own ? `과 음식값의 부가세 ${won(p.own)}을 뺐습니다.` : '을 뺐습니다.',
    p.back ? ` 앱 수수료에 붙은 부가세 ${won(p.back)}은 신고할 때 돌려받아 더했습니다.` : '',
    ' 여기에서 인건비와 월세를 냅니다.',
  ].join('');
  $('left-box').classList.toggle('minus', p.left < 0);
}

for (const input of [$('tier'), $('before'), ...taxes]) {
  input.addEventListener('change', run);
}
run();
