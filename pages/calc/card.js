// 카드 수수료 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { COMMON, cardFee } from './card-calc.js';
import { $, countField, decimal, examplesOf, keepChoices, moneyField, won } from './shared.js';

const tiers = [...document.querySelectorAll('input[name=tier]')];
const keep = keepChoices([...tiers, $('person')]);
const typedCard = moneyField($('card'), $('card-say'), 1e10, run);
const typedCheck = moneyField($('check'), $('check-say'), 1e10, run);
const examples = examplesOf([$('card'), $('check')]);
const typedRate = countField($('rate'), $('rate-say'), 10, run, text => decimal(text.replace(/\s*[%％]\s*$/, '')));

function run() {
  keep();
  const tier = tiers.find(x => x.checked).value;
  $('rate-field').hidden = tier !== 'etc';
  const big = tier === 'd';
  $('person-field').hidden = big;
  const [card, check, rate] = [typedCard(), typedCheck(), typedRate()];
  const touched = [card, check].map(x => x.own || x.bad);
  const own = touched.some(Boolean);
  examples(own, touched);
  $('out').hidden = card.bad || check.bad || (tier === 'etc' && rate.bad);
  if ($('out').hidden) {
    return;
  }
  const p = cardFee({ card: own && !card.own ? 0 : card.amount, check: own && !check.own ? 0 : check.amount, tier, rate: rate.own ? rate.n : COMMON, person: !big && $('person').checked });
  $('example').hidden = own;
  $('o-month').textContent = won(p.month);
  $('o-back').textContent = won(p.back);
  const lines = [
    p.a && [`신용카드 ${p.rates.card}%`, won(p.a)],
    p.b && [`체크카드 ${p.rates.check}%`, won(p.b)],
    ['통장에 들어오는 돈', won(p.sales - p.month)],
    ['수수료 1년치', won(p.year)],
  ];
  $('few').innerHTML = lines.filter(Boolean).map(([name, text]) => `<dt>${name}</dt><dd>${text}</dd>`).join('');
  $('why').textContent = why(p, big);
}

function why(p, big) {
  if (!p.back) {
    return big ? '한 해 매출이 10억 원을 넘으면 부가세 공제는 없습니다.' : '법인이거나 사업자에게 파는 곳은 부가세 공제가 없습니다.';
  }
  return p.back >= p.year
    ? `1년 수수료 ${won(p.year)}보다 부가세에서 깎아 주는 돈이 많습니다. 신고할 때 빠뜨리지 마세요.`
    : `1년 수수료 ${won(p.year)} 가운데 ${won(p.back)}은 부가세를 신고할 때 돌려받는 셈입니다.`;
}

for (const input of [...tiers, $('person')]) {
  input.addEventListener('change', run);
}
run();
