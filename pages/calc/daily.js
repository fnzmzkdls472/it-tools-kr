// 일당 계산 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { comma } from '../phone/core/money.js';
import { full, korean, weekday } from '../phone/core/day.js';
import { FREE, FROM, LIMIT, TO, dues, pay } from './daily-calc.js';
import { $, closeOnEnter, countField, dayField, keepChoices, letterButtons, moneyField, won } from './shared.js';

const ways = [...document.querySelectorAll('input[name=way]')];
const keep = keepChoices([$('day'), ...ways]);
const pickedDay = dayField($('day'), $('day-text'), run);
const typedWage = moneyField($('amount'), $('amount-say'), LIMIT, run);
const typedDays = countField($('days'), $('days-say'), 32, run);
const clear = letterButtons({ sendButton: $('send'), copyButton: $('copy'), said: $('said'), area: $('by-hand') }, () => $('letter').textContent);

function run() {
  const { amount: wage, own, bad } = typedWage();
  const count = typedDays();
  const { day, moved } = pickedDay(own ? wage : 0);
  keep();
  const days = count.n || 1;
  const out = day < FROM || day > TO; // 덜 적은 날도 여기에 걸린다
  const stop = out || bad || count.bad;
  $('day-say').textContent = day && out
    ? `${full(FROM)}부터 ${full(TO)}까지 준 돈만 계산합니다.`
    : moved ? '날이 바뀌어 오늘 날짜로 다시 계산했습니다. 이미 준 돈이면 준 날을 고르세요.' : '';
  $('ways').hidden = days < 2;
  $('out').hidden = stop;
  $('mine').hidden = stop || !own;
  $('wait').hidden = stop || own;
  if (stop) {
    return;
  }

  const together = $('together').checked || days < 2;
  const year = Number(day.slice(0, 4));
  const { gross, tax, local, job, sum, net, spared } = pay({ wage, days, together, year });
  $('example').hidden = own;
  $('o-top').textContent = won(net);
  $('o-sum').textContent = won(sum);
  $('o-gross').textContent = won(gross);
  $('o-tax').textContent = won(tax);
  $('o-local').textContent = won(local);
  $('o-job').textContent = won(job);
  $('l-gross').textContent = days > 1 ? `일당 ${days}일치` : '일당';
  $('l-job').textContent = `고용보험료 ${year === 2026 ? '0.9%' : '1%'}`;
  $('why').textContent = tax
    ? `하루 15만 원을 넘은 ${won(wage - FREE)}의 2.7%가 소득세입니다.${days > 1 ? ' 날마다 셈해서 더했습니다.' : ''}`
    : spared
      ? '소득세가 한 번에 1,000원이 안 되어 떼지 않습니다. 며칠치를 모아서 주면 뗄 수도 있습니다.'
      : '일당이 15만 원까지라 소득세가 없습니다. 고용보험료만 뗍니다.';

  const name = $('memo').value.trim();
  const letter = [
    '임금명세서',
    name && `받는 사람: ${name}`,
    `준 날: ${full(day)}`,
    `일당: ${won(wage)} × ${days}일 = ${won(gross)}`,
    tax > 0 && `소득세: ${won(tax)}`,
    local > 0 && `지방소득세: ${won(local)}`,
    `고용보험료: ${won(job)}`,
    `뗀 돈 합계: ${won(sum)}`,
    `받으실 돈: ${won(net)}`,
  ].filter(Boolean).join('\n');
  if (letter !== $('letter').textContent) {
    $('letter').textContent = letter;
    clear();
  }
  const last = dues(day);
  const until = x => `${korean(x)}(${weekday(x)})까지`;
  $('tax-day').textContent = until(last.tax);
  $('work-day').textContent = until(last.work);
  $('slip-day').textContent = until(last.slip);
  $('tax-do').textContent = tax
    ? `소득세 ${comma(tax)}원은 홈택스, 지방소득세 ${comma(local)}원은 위택스(서울은 이택스)에 신고하고 냅니다.`
    : '뗀 소득세가 0원이어도 홈택스 원천세 신고의 일용근로(A03) 칸에 사람 수와 준 돈을 적습니다.';
}

for (const input of ways) {
  input.addEventListener('change', run);
}
$('memo').addEventListener('input', run);
closeOnEnter($('memo'));
run();
