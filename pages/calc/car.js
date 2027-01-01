// 자동차세 계산 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { YEAR, carTax } from './car-calc.js';
import { $, countField, keepChoices, won } from './shared.js';

const kinds = [...document.querySelectorAll('input[name=kind]')];
const halves = [...document.querySelectorAll('input[name=half]')];
const keep = keepChoices([...kinds, ...halves, $('year'), $('ton')]);
// 목록의 첫 줄은 값이 비어 있다(shared.js 의 keepChoices). 지난해와 1톤이다
const LEAST = 500; // 이보다 작으면 2.0이나 1.6처럼 리터로 적은 것이다
const typed = countField($('cc'), $('cc-say'), 10000, run, text => Number(text.normalize('NFKC').replace(/,|\s|cc|시시/gi, '') || 0));

function run() {
  keep();
  const kind = kinds.find(x => x.checked).value;
  const { n, own, bad: wrong } = typed();
  const litre = own && n < LEAST;
  const bad = wrong || litre;
  if (litre) {
    $('cc-say').textContent = '배기량을 cc로 적어 주세요. 2.0이면 2000입니다.';
    $('cc-say').classList.add('bad');
  }
  const car = kind === 'car';
  $('cc-field').hidden = !car;
  $('when-field').hidden = !car;
  $('ton-field').hidden = kind !== 'truck';
  $('out').hidden = car && bad;
  $('example').hidden = !car || own;
  if (car && bad) {
    return;
  }
  const half = halves[0].checked ? 1 : 2;
  const { june, december, whole, ways, once, cuts } = carTax({ kind, cc: own ? n : 1998, ton: Number($('ton').value || 1), year: Number($('year').value || YEAR - 1), half });
  const [january] = ways;
  $('o-top').textContent = won(january.pay);
  $('o-less').textContent = won(january.less);
  $('o-whole').textContent = won(whole);
  $('o-june').textContent = won(june);
  $('o-december').textContent = won(december);
  for (const { month, pay, less } of ways.slice(1)) {
    $(`o-${month}`).textContent = won(pay);
    $(`less-${month}`).textContent = `${won(less)} 덜 냄`;
  }
  $('why').textContent = [
    car && (cuts[1] ? `오래된 차라 ${cuts[0] === cuts[1] ? `${cuts[1]}%` : `상반기 ${cuts[0]}%, 하반기 ${cuts[1]}%`} 깎은 금액입니다.` : '새 차라 깎이지 않은 금액입니다.'),
    once ? '한 해 세금이 10만 원까지인 차는 6월에 한 해치가 한 번에 나오기도 합니다.' : '',
  ].filter(Boolean).join(' ');
  $('why').hidden = !$('why').textContent;
}

for (const input of [...kinds, ...halves, $('year'), $('ton')]) {
  input.addEventListener('change', run);
}
run();
