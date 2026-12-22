// 원천징수 계산 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { full, korean, weekday } from '../phone/core/day.js';
import { $, closeOnEnter, dayField, keepChoices, letterButtons, moneyField, won } from './shared.js';
import { CHANGE, FROM, LIMIT, due, pay, small } from './withholding-calc.js';

const choices = [...document.querySelectorAll('input[name=side], #kept')];
const keep = keepChoices([$('day'), ...choices]);
const pickedDay = dayField($('day'), $('day-text'), run);
const typedAmount = moneyField($('amount'), $('amount-say'), LIMIT, run);
const clear = letterButtons({ sendButton: $('send'), copyButton: $('copy'), said: $('said'), area: $('by-hand') }, () => $('letter').textContent);

// 금액을 적는다. 글씨를 크게 해 둔 휴대폰에서 한 줄에 안 들어가면, 숫자 가운데가 아니라 쉼표 뒤나 '원' 앞에서 줄을 바꾼다
// 들어갈 때는 나누지 않는다. 나누면 화면을 읽어 주는 기능이 숫자를 토막 내어 읽는다
const lines = document.createRange();
function put(id, n) {
  $(id).textContent = won(n);
  lines.selectNodeContents($(id));
  if (lines.getClientRects?.().length > 1) {
    $(id).innerHTML = won(n).replace(/,|(?=원)/g, '$&<wbr>');
  }
}

function run() {
  const { amount, own, bad } = typedAmount();
  const { day, moved } = pickedDay(own ? amount : 0);
  keep();
  const after = $('after').checked;
  const changed = day >= CHANGE; // 그 전에는 모두 3.3%라 고를 것이 없다. 어떤 일이 그대로인지만 보여 준다
  const kept = changed && $('kept').checked;
  const early = day < FROM; // 덜 적은 날도 여기에 걸린다

  $('day-say').textContent = day && early
    ? `${full(FROM)}부터 준 돈만 계산합니다.`
    : moved ? '날이 바뀌어 오늘 날짜로 다시 계산했습니다. 이미 보낸 돈이면 보낸 날을 고르세요.' : '';
  $('kept-ask').textContent = changed ? '3.3% 그대로인 일인가요?' : '3.3% 그대로인 일은 무엇인가요?';
  $('kept-pick').hidden = !changed;
  $('out').hidden = early || bad;
  $('mine').hidden = early || !own;
  $('wait').hidden = early || own;
  if (early || bad) {
    return;
  }

  const { percent, gross, income, local, sum, net } = pay({ day, amount, after, kept });
  const rows = [['보낼 돈', net], ['세금 떼기 전', gross]];
  const [top, low] = after ? rows.reverse() : rows; // 모르는 쪽을 크게 보인다
  $('l-top').textContent = top[0];
  put('o-top', top[1]);
  $('example').hidden = own;
  $('l-sum').textContent = `뗄 세금 (${percent === 2 ? '2.2%' : '3.3%'})`;
  put('o-sum', sum);
  $('same').textContent = after ? `손에 쥐는 돈으로 약속했으니 보낼 돈은 ${won(net)} 그대로입니다. ` : '';
  $('why-old').hidden = changed;
  $('why-new').hidden = !changed || kept;
  $('why-kept').hidden = !kept;
  $('why-small').hidden = !kept || !small(amount);
  $('l-income').textContent = `소득세 ${percent}%`;
  put('o-income', income);
  put('o-local', local);
  $('l-low').textContent = low[0];
  put('o-low', low[1]);

  const memo = $('memo').value.trim();
  const letter = [
    `${full(day)} 지급 내역입니다.`,
    memo && `내용: ${memo}`,
    `세금 떼기 전: ${won(gross)}`,
    `소득세(${percent}%): ${won(income)}`,
    `지방소득세(소득세의 10%): ${won(local)}`,
    `받으실 돈: ${won(net)}`,
    percent === 2 && '2027년 1월 1일부터 받는 돈은 3.3%가 아니라 2.2%를 뗍니다.',
    kept && '이 일은 지금도 3.3%를 뗍니다.',
    '이 글은 원천징수영수증이 아닙니다.',
  ].filter(Boolean).join('\n');
  if (letter !== $('letter').textContent) {
    $('letter').textContent = letter;
    clear();
  }

  const last = due(day);
  const until = x => `${korean(x)}(${weekday(x)})까지`;
  $('tax-day').textContent = until(last.tax);
  $('tax-do').innerHTML = sum
    ? `이번에 뗀 소득세 ${won(income)}은 홈택스, 지방소득세 ${won(local)}은 위택스(서울은 <span class="keep">이택스)에</span> 신고하고 냅니다.`
    : '이번에 뗀 세금은 0원입니다. 그래도 홈택스 원천세 신고는 합니다.';
  $('report-day').textContent = until(last.report);
  $('kept-do').hidden = !kept;
}

for (const input of choices) {
  input.addEventListener('change', run);
}
$('memo').addEventListener('input', run);
closeOnEnter($('memo'));
let width = innerWidth;
window.addEventListener('resize', () => { // 휴대폰을 옆으로 돌리면 한 줄에 들어가는 글자 수가 달라진다. 금액의 줄을 다시 나눈다
  if (width !== innerWidth) { // 자판이 올라올 때처럼 높이만 달라진 때는 그대로 둔다
    width = innerWidth;
    run();
  }
});
run();
