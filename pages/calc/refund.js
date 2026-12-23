// 회원권 환불금 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { full, korean, weekday } from '../phone/core/day.js';
import { $, countField, dayField, emptyDay, keepWords, letterButtons, moneyField, openFilled, today, won } from './shared.js';
import { LIMIT, MOST, business, lastDay, membership, span } from './refund-calc.js';

const FILE = 'https://too-liz.com/calc/refund';
const kinds = [$('days'), $('times')];
const sides = [$('theirs'), $('ours')];
const money = id => moneyField($(id), $(`${id}-say`), LIMIT, run);
const paid = money('paid');
const extras = { gift: money('gift'), deposit: money('deposit') };
const counts = { all: countField($('all'), $('all-say'), MOST, run), used: countField($('used'), $('used-say'), MOST, run), rest: countField($('rest'), $('rest-say'), MOST, run) };
const start = emptyDay($('start'), $('start-text'), run);
const end = emptyDay($('end'), $('end-text'), run);
const quit = dayField($('quit'), $('quit-text'), run); // 고르지 않으면 오늘이다
const clear = letterButtons({ sendButton: $('send'), copyButton: $('copy'), said: $('said'), area: $('by-hand') }, () => $('letter').textContent);
const months = [...document.querySelectorAll('.months button')];

const dated = day => `${korean(day)}(${weekday(day)})`;

// 기간제에서 적을 것. 다 적지 않았으면 { wait: 무엇을 적을지 } 를 준다
function byDays() {
  const [from, to, stop] = [start(), end(), quit(0).day];
  const rest = counts.rest();
  for (const button of months) {
    button.setAttribute('aria-pressed', Boolean(from) && to === lastDay(from, Number(button.dataset.months)));
  }
  if (!from || !to || !stop) {
    return { wait: `${!from ? '시작한 날을' : !to ? '끝나는 날을' : '그만두는 날을'} 골라 주세요.` };
  }
  const all = span(from, to);
  if (all < 1) {
    return { wait: '끝나는 날이 시작한 날보다 앞섭니다. 두 날을 다시 보세요.' };
  }
  const gone = Math.max(0, Math.min(span(from, stop), all + rest.n)); // 쉰 날만큼은 끝나는 날이 지난 뒤에도 쓴다
  if (rest.n > gone) {
    return { wait: '쉰 날이 지난 날보다 많습니다. 쉰 날을 다시 적어 주세요.' };
  }
  return { bad: rest.bad, unit: '일', all, used: gone - rest.n, stop, before: stop < from, brief: to < lastDay(from, 1), about: `${full(from)}부터 ${full(to)}까지`, rest: rest.n };
}

// 횟수제에서 적을 것. 그만두는 날은 묻지 않고 오늘로 본다
function byTimes() {
  const [all, used] = [counts.all(), counts.used()];
  if (all.bad || used.bad) {
    return { bad: true };
  }
  if (!all.n || !used.own) {
    return { wait: all.n ? '지금까지 쓴 횟수를 적어 주세요. 안 썼으면 0을 적으세요.' : '모두 몇 번인지 적어 주세요.' };
  }
  if (used.n > all.n) {
    return { wait: '쓴 횟수가 모두 합친 횟수보다 많습니다. 두 칸을 다시 보세요.' };
  }
  return { unit: '회', all: all.n, used: used.n, stop: today(), before: !used.n, rest: 0 };
}

function run() {
  const kind = kinds.find(x => x.checked)?.id;
  const isDays = kind === 'days';
  const ours = $('ours').checked;
  $('kind-help').hidden = Boolean(kind);
  $('rest-of').hidden = !kind;
  $('days-ask').hidden = $('rest-field').hidden = !isDays;
  $('times-ask').hidden = isDays;
  $('ours-help').hidden = !ours;
  $('gift-field').hidden = ours;

  const price = paid();
  const more = { gift: extras.gift(), deposit: extras.deposit() };
  const n = isDays ? byDays() : byTimes();
  const bad = price.bad || n.bad || more.deposit.bad || (more.gift.bad && !ours);
  const wait = !kind
    ? '위에서 하나를 고르면 적을 칸이 나옵니다.'
    : bad
      ? '숫자를 다시 적어 주세요.'
      : !price.own || !price.amount ? '실제로 낸 돈을 적어 주세요.' : n.wait ?? '';
  $('wait').textContent = wait;
  $('wait').hidden = !wait;
  $('out').hidden = $('mine').hidden = Boolean(wait);
  $('example').hidden = !wait;
  if (wait) {
    return;
  }

  const x = membership({ paid: price.amount, all: n.all, used: n.used, ours, gift: more.gift.amount, deposit: more.deposit.amount });
  const due = business(n.stop, 3);
  $('o-top').textContent = won(x.refund);
  $('when').hidden = !x.refund;
  $('when-name').textContent = isDays ? '언제까지' : '오늘 그만두면';
  $('o-when').textContent = due ? `${dated(due)}까지` : '3영업일 안';
  const formula = `${won(price.amount)} ÷ ${n.all}${n.unit} × ${n.used}${n.unit}`;
  const percent = ours ? '가게 사정이라 더하는 10%' : '위약금 10%';

  $('why').innerHTML = [
    x.over && '모두 쓴 회원권이라 돌려줄 것이 없습니다.',
    n.before && !ours && '아직 쓰지 않았으면 위약금만 뺍니다. 인터넷으로 산 지 7일이 지나지 않았으면 위약금 없이 모두 돌려줍니다.',
    n.brief && !ours && !x.over && '한 달보다 짧은 회원권입니다. 요가와 필라테스는 계약서에 적힌 것을 먼저 보세요.',
    x.short && '이용한 만큼과 위약금을 더하면 낸 돈보다 많아서 돌려줄 회원권 값이 없습니다.',
    ours && !x.over && '헬스장과 태권도장의 기준입니다. 요가와 필라테스는 계약서에 적힌 것을 먼저 보세요.',
    x.refund > 0 && due && due < today() && '돌려줄 날이 지났습니다. 늦은 날만큼 이자를 더해야 합니다.',
  ].filter(Boolean).map(line => `<p>${keepWords(line)}</p>`).join('');
  $('why').hidden = !$('why').innerHTML;

  const lines = [
    ['실제로 낸 돈', price.amount],
    [`이용한 만큼<small>${formula}</small>`, -x.spent],
    [percent, ours ? x.fee : -x.fee],
    ['돌려주지 않은 사은품', -x.gift],
    ['보증금', more.deposit.amount],
  ].filter(([, amount], i) => i < 2 || amount);
  $('lines').innerHTML = lines.map(([label, amount]) => `<dt><span>${label}</span></dt><dd>${won(amount)}</dd>`).join('');

  const letter = [
    '회원권 환불금 계산입니다.',
    '',
    n.about && `기간: ${n.about}`,
    n.about && `그만두는 날: ${full(n.stop)}`,
    n.rest > 0 && `쉰 날: ${n.rest}일`,
    `실제로 낸 돈: ${won(price.amount)}`,
    `이용한 만큼: ${formula} = ${won(x.spent)}`,
    x.fee > 0 && `${percent}: ${won(x.fee)}`,
    x.gift > 0 && `돌려주지 않은 사은품: ${won(x.gift)}`,
    more.deposit.amount > 0 && `보증금: ${won(more.deposit.amount)}`,
    `환불금: ${won(x.refund)}`,
    '',
    x.refund > 0 && `3영업일 안에 돌려줍니다.${due ? ` ${isDays ? '' : '오늘 그만두면 '}${dated(due)}까지입니다.` : ''}`,
    '기준: 방문판매 등에 관한 법률 제32조, 공정거래위원회 고시 제2019-9호, 체육시설법 시행령 별표 3의2',
    FILE,
  ].filter(line => line !== false && line !== undefined).join('\n');
  if (letter !== $('letter').textContent) {
    $('letter').textContent = letter;
    clear();
  }
}

for (const input of [...kinds, ...sides]) {
  input.addEventListener('change', run);
}
// '6개월'을 누르면 끝나는 날이 적힌다. 시작한 날을 고르지 않았으면 그것부터 고르게 한다
for (const button of months) {
  button.addEventListener('click', () => {
    const from = start();
    $('start-say').textContent = from ? '' : '시작한 날을 먼저 골라 주세요.';
    if (from) {
      $('end').value = lastDay(from, Number(button.dataset.months));
      run();
    }
  });
}
$('start').addEventListener('input', () => ($('start-say').textContent = ''));
openFilled($('more'));
run();
