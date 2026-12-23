// 학원비 환불금 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { korean, weekday } from '../phone/core/day.js';
import { $, countField, keepWords, letterButtons, moneyField, openFilled, today, won } from './shared.js';
import { LIMIT, MOST, academy, within } from './refund-calc.js';

const FILE = 'https://too-liz.com/calc/academy-refund';
const price = moneyField($('fee'), $('fee-say'), LIMIT, run);
const counts = { all: countField($('all'), $('all-say'), MOST, run), passed: countField($('passed'), $('passed-say'), MOST, run), ahead: countField($('ahead'), $('ahead-say'), 100, run) };
const clear = letterButtons({ sendButton: $('send'), copyButton: $('copy'), said: $('said'), area: $('by-hand') }, () => $('letter').textContent);

const dated = day => `${korean(day)}(${weekday(day)})`;

function run() {
  const fee = price();
  const [all, passed, ahead] = [counts.all(), counts.passed(), counts.ahead()];
  const wait = fee.bad || all.bad || passed.bad || ahead.bad
    ? '숫자를 다시 적어 주세요.'
    : !fee.own || !fee.amount
        ? '한 달 교습비와 수업 횟수를 적으면 환불금이 여기에 나옵니다.'
        : !all.n
            ? '한 달에 수업이 모두 몇 번인지 적어 주세요.'
            : !passed.own
                ? '지나간 수업을 적어 주세요. 아직 시작하지 않았으면 0을 적으세요.'
                : passed.n > all.n ? '지나간 수업이 한 달 수업보다 많습니다. 두 칸을 다시 보세요.' : '';
  $('wait').textContent = wait;
  $('wait').hidden = !wait;
  $('out').hidden = $('mine').hidden = Boolean(wait);
  $('example').hidden = !wait;
  if (wait) {
    return;
  }

  const x = academy({ fee: fee.amount, all: all.n, passed: passed.n, ahead: ahead.n });
  const due = within(today(), 5);
  $('o-top').textContent = won(x.refund);
  $('when').hidden = !x.refund;
  $('o-when').textContent = due ? `${dated(due)}까지` : '5일 안';

  const part = x.top === x.bottom ? '모두' : x.top ? `${x.bottom}분의 ${x.top}` : '없음';
  const [third, half] = [Math.floor(all.n / 3), Math.floor(all.n / 2)];
  $('why').innerHTML = [
    !passed.n && '아직 시작하지 않은 수업이라 모두 돌려줍니다.',
    x.bottom === 3 && (passed.n * 3 === all.n ? '수업이 딱 3분의 1 지났습니다. 이때까지는 이번 달 교습비의 3분의 2를 돌려줍니다.' : '아직 수업의 3분의 1이 지나지 않아서 이번 달 교습비의 3분의 2를 돌려줍니다.'),
    x.bottom === 2 && (passed.n * 2 === all.n ? '수업이 딱 2분의 1 지났습니다. 이때까지는 이번 달 교습비의 2분의 1을 돌려줍니다.' : '수업의 3분의 1은 지났고 2분의 1은 지나지 않아서 이번 달 교습비의 2분의 1을 돌려줍니다.'),
    !x.top && '수업의 2분의 1이 지나서 이번 달 교습비는 돌려주지 않습니다.',
    third > 0 && half > third && `한 달 ${all.n}번이면 ${third}번까지 3분의 2, ${half}번까지 2분의 1입니다.`,
  ].filter(Boolean).map(line => `<p>${keepWords(line)}</p>`).join('');

  const name = x.top === x.bottom ? '이번 달 교습비' : `이번 달 교습비의 ${part}`;
  $('lines').innerHTML = [
    [x.top ? name : '이번 달 교습비', x.now],
    [`시작하지 않은 ${ahead.n}달 치`, x.rest],
  ].filter(([, amount], i) => !i || amount).map(([label, amount]) => `<dt><span>${keepWords(label)}</span></dt><dd>${won(amount)}</dd>`).join('');

  const letter = [
    '학원비 환불금 계산입니다.',
    '',
    `한 달 교습비: ${won(fee.amount)}`,
    `이번 달 수업: ${all.n}번 가운데 ${passed.n}번 지남`,
    `이번 달에서 돌려줄 돈: ${x.top === x.bottom ? won(x.now) : x.top ? `${won(fee.amount)}의 ${part} = ${won(x.now)}` : '없음'}`,
    x.rest > 0 && `시작하지 않은 ${ahead.n}달 치: ${won(x.rest)}`,
    `환불금: ${won(x.refund)}`,
    '',
    x.refund > 0 && `그만둔 날부터 5일 안에 돌려줍니다.${due ? ` 오늘 그만두면 ${dated(due)}까지입니다.` : ''}`,
    '기준: 학원의 설립·운영 및 과외교습에 관한 법률 시행령 별표 4',
    FILE,
  ].filter(line => line !== false).join('\n');
  if (letter !== $('letter').textContent) {
    $('letter').textContent = letter;
    clear();
  }
}

document.addEventListener('visibilitychange', () => !document.hidden && run());
openFilled($('more'));
run();
