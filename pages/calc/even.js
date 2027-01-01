// 한 달 손익 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { AVERAGE, DAYS, month } from './even-calc.js';
import { $, countField, examplesOf, keepChoices, moneyField, tooSmall, won } from './shared.js';

const keep = keepChoices([$('taxed')]);
const KEYS = ['sales', 'food', 'staff', 'rent', 'etc', 'fee', 'each'];
const typed = Object.fromEntries(KEYS.map(key => [key, moneyField($(key), $(`${key}-say`), 1e11, run)]));
const typedDays = countField($('days'), $('days-say'), 32, run);
const examples = examplesOf(KEYS.map(key => $(key)));
const NAMES = { food: '재료비', fee: '카드, 배달앱 수수료', staff: '직원 인건비', rent: '월세', etc: '그 밖' };
const minus = n => (n < 0 ? `-${won(-n)}` : won(n));
const show = x => `${(Math.round(x * 1000) / 10).toLocaleString('ko-KR')}%`;

// 손님이 매출을 적으면 예시를 섞지 않는다. 적지 않은 칸은 비우고 0 으로 센다
function run() {
  keep();
  const read = Object.fromEntries(KEYS.map(key => [key, typed[key]()]));
  const days = typedDays();
  const own = read.sales.own;
  const small = tooSmall(read.sales, $('sales-say'), 22e6);
  examples(own || read.sales.bad, KEYS.map(key => read[key].own || read[key].bad));
  const amounts = Object.fromEntries(KEYS.map(key => [key, own && !read[key].own ? 0 : read[key].amount]));
  $('out').hidden = small || days.bad || KEYS.some(key => read[key].bad);
  if ($('out').hidden) {
    return;
  }
  const p = month({ ...amounts, taxed: $('taxed').checked, days: days.n || DAYS });
  $('example').hidden = own;
  $('l-top').textContent = p.left < 0 ? '한 달에 모자란 돈' : '한 달에 남는 돈';
  $('o-top').textContent = won(Math.abs(p.left));
  $('o-even').textContent = p.even === null ? '없음' : won(p.even);
  $('why').textContent = p.even === null
    ? '재료비와 수수료가 매출보다 많습니다. 많이 팔아도 본전이 되지 않으니 값이나 재료비부터 보세요.'
    : p.even === 0
      ? '달마다 똑같이 나가는 돈을 적으면 본전이 되는 매출이 나옵니다.'
      : `하루에 ${won(p.day)}${p.heads ? `, 손님 ${p.heads.toLocaleString('ko-KR')}명` : ''}이면 본전입니다(한 달 ${days.n || DAYS}일).${amounts.sales > p.even ? ` 지금은 본전보다 ${won(amounts.sales - p.even)} 더 팔고 있습니다.` : ` 지금보다 ${won(p.even - amounts.sales)} 더 팔아야 합니다.`}`;
  const lines = [
    ['매출', '', won(amounts.sales)],
    ['매출에 든 부가세', '', p.vat && `-${won(p.vat)}`],
    ...Object.entries(NAMES).map(([key, name]) => [name, `매출의 ${show(amounts[key] / p.base)}${AVERAGE[key] ? ` (평균 ${AVERAGE[key]}%)` : ''}`, amounts[key] && `-${won(amounts[key])}`]),
    ['남는 돈', `매출의 ${show(p.rate)}`, minus(p.left)],
  ];
  $('few').innerHTML = lines.filter(([, , text]) => text).map(([name, small, text]) => `<dt>${name}${small && `<small>${small}</small>`}</dt><dd>${text}</dd>`).join('');
}

$('taxed').addEventListener('change', run);
run();
