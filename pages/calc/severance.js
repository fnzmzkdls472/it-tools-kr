// 퇴직금 계산 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { full, korean, parts } from '../phone/core/day.js';
import { timeText } from '../wage/month.js';
import { YEARS } from '../wage/numbers.js';
import { $, countField, dayField, decimal, emptyDay, keepWords, letterButtons, moneyField, openFilled, tooSmall, won } from './shared.js';
import { FULL, LEAST, LIMIT, PLAIN, isOld, quarter, severance } from './severance-calc.js';
import { exact, letterOf, linesOf } from './severance-words.js';

const PAGE = 'https://too-liz.com/calc/severance-pay';
const [WEEK, HOUR] = [169, 1e6]; // 한 주는 168시간까지, 시급은 100만 원보다 적어야 한다
let still = false; // 칸을 옮겨 적는 동안에는 계산하지 않는다

const first = emptyDay($('first'), $('first-text'), run, true);
const last = dayField($('last'), $('last-text'), run); // 고르지 않으면 오늘이다
const wages = { month: moneyField($('month'), $('month-say'), LIMIT, run), hour: moneyField($('hour'), $('hour-say'), HOUR, run) };
const week = countField($('week'), $('week-say'), WEEK, run, decimal);
const boxes = [0, 1, 2, 3].map(i => moneyField($(`p${i}`), $(`p${i}-say`), LIMIT, run));
const [bonus, leave] = ['bonus', 'leave'].map(id => moneyField($(id), $(`${id}-say`), LIMIT, run));
const clear = letterButtons({ sendButton: $('send'), copyButton: $('copy'), said: $('said'), area: $('by-hand') }, () => $('letter').textContent);

const pairs = list => list.map(([name, value, small]) => `<dt><span>${name}${small ? `<small>${keepWords(small)}</small>` : ''}</span></dt><dd>${value}</dd>`).join('');

// '10월 16일부터 31일까지', '11월', '2월 28일'
function span({ from, to, days, of }) {
  const [, m, d] = parts(to);
  return days === of ? `${m}월` : from === to ? korean(to) : `${korean(from)}부터 ${d}일까지`;
}

// ---- 석 달치 급여를 적는 칸. 마지막 날이 바뀌면 칸마다 걸린 달도 바뀐다. 적어 둔 금액은 제 달을 따라간다
let shown = [];
const typed = {};
function months(list) {
  const next = list.map(x => `${x.from}~${x.to}`);
  if (shown.join() !== next.join()) {
    if (shown.length) { // 처음 그릴 때는 뒤로 가기로 되살아난 금액이 칸에 들어 있을 수 있어서 그대로 둔다
      shown.forEach((key, i) => (typed[key] = $(`p${i}`).value));
      still = true;
      boxes.forEach((_, i) => {
        $(`p${i}`).value = typed[next[i]] ?? '';
        $(`p${i}`).dispatchEvent(new Event('input'));
      });
      still = false;
    }
    shown = next;
  }
  boxes.forEach((_, i) => {
    $(`p${i}-field`).hidden = !list[i];
    if (list[i]) {
      $(`p${i}-name`).textContent = `${span(list[i])}${list[i].days === list[i].of ? ' 급여' : ' 일한 몫'}`;
    }
  });
  $('part').hidden = !list.some(x => x.days < x.of);
}

function run() {
  if (still) {
    return;
  }
  const monthly = $('by-month').checked;
  $('month-field').hidden = !monthly;
  $('hour-field').hidden = monthly;
  $('week-help').textContent = `쉬는 시간은 빼세요.${monthly ? ` 적지 않으면 ${FULL}시간입니다.` : ''}`;

  const [from, { day: to }] = [first(), last(0)];
  const hours = week();
  const time = hours.n || (monthly ? FULL : 0);
  const long = time > FULL;
  $('size').hidden = !long;
  $('old').hidden = !from || !isOld(from);
  months(to ? quarter(to) : []);
  const money = { month: wages.month(), hour: wages.hour(), bonus: bonus(), leave: leave() };
  money.month.bad ||= tooSmall(money.month, $('month-say'), 2500000);
  const paid = boxes.map(read => read()).slice(0, shown.length);
  const wage = monthly ? money.month : money.hour;
  $('loose-line').hidden = !money.bonus.amount;

  const who = {
    first: from,
    last: to,
    way: monthly ? 'month' : 'hour',
    wage: wage.amount,
    week: time,
    six: $('six').checked,
    five: long && $('many').checked,
    packed: !monthly && $('packed').checked,
    paid: Object.fromEntries(paid.map((x, i) => x.own && [shown[i].slice(0, 10), x.amount]).filter(Boolean)),
    bonus: money.bonus.amount,
    loose: $('loose').checked,
    leave: money.leave.amount,
    small: !$('old').hidden && $('small').checked,
  };
  const ready = Boolean(from && to && from <= to && wage.own && time);
  const r = ready ? severance(who) : undefined;
  boxes.forEach((_, i) => ($(`p${i}`).placeholder = r?.list[i] ? `정한 대로면 ${won(r.list[i].plain)}` : '적지 않아도 됩니다'));

  const bad = wage.bad || hours.bad || money.bonus.bad || money.leave.bad || paid.some(x => x.bad);
  const early = from && to && from <= to && severance({ ...who, wage: 0, week: time || FULL }).turn;
  const wait = !from
    ? '처음 나온 날을 골라 주세요.'
    : !to
        ? '마지막으로 일한 날을 마저 골라 주세요.'
        : from > to
          ? '마지막으로 일한 날이 처음 나온 날보다 앞섭니다. 두 날을 다시 보세요.'
          : bad
            ? '숫자를 다시 적어 주세요.'
            : time > 0 && time < LEAST
              ? `한 주에 ${LEAST}시간보다 적게 일하기로 했으면 법으로 정한 퇴직금이 없습니다. 시간이 바뀐 적이 있으면 아래의 '이 계산기가 안 맞는 때'를 보세요.`
              : to < early
                ? `아직 1년이 안 됐습니다. ${full(early)}까지 일하면 퇴직금이 생깁니다.${ready ? ` 지금 급여대로면 그때 ${won(severance({ ...who, last: early, paid: {} }).pay)}입니다.` : ''}`
                : !wage.own
                    ? `${monthly ? '월급' : '시급'}을 적어 주세요.`
                    : !time ? '한 주에 일하는 시간을 적어 주세요.' : '';
  $('wait').textContent = wait;
  $('wait').hidden = !wait;
  $('out').hidden = $('mine').hidden = Boolean(wait);
  $('example').hidden = !wait;
  if (wait) {
    return;
  }

  const { byUsual, pay } = r;
  const least = YEARS[to.slice(0, 4)]?.wage;
  const guess = !byUsual && !paid.some(x => x.own);
  const same = Math.abs(r.average - r.usual) < 0.005;

  $('o-pay').textContent = won(pay);
  $('o-when').textContent = `${full(r.until)}까지`;
  $('why').innerHTML = [
    same
      ? '하루치는 통상임금과 평균임금이 같습니다.'
      : byUsual ? '하루치는 통상임금이 평균임금보다 많아서 통상임금으로 계산했습니다.' : '하루치는 평균임금이 통상임금보다 많아서 평균임금으로 계산했습니다.',
    guess && '석 달치 급여는 정한 대로 주었다고 보았습니다. 실제로 준 금액이 다르면 위에서 적어 주세요.',
    who.six && !long && '하루에 일하는 시간은 한 주 시간을 6으로 나눈 것으로 보았습니다. 다른 직원들이 닷새 나오는 가게면 5일까지를 고르세요.',
    monthly && long && `월급에 한 주 ${timeText(time * 60)}의 몫이 모두 들어 있다고 보았습니다.`,
    who.bonus > 0 && !who.loose && '상여금은 열두 달로 나눠 통상임금에도 넣었습니다.',
    who.small && '2010년 12월부터 2012년까지는 절반만 세고, 그 앞은 세지 않았습니다.',
    least && r.own < least - 0.005 && `한 시간에 ${won(Math.floor(r.own))}꼴이라 ${to.slice(0, 4)}년 최저시급 ${won(least)}보다 적습니다. 최저임금으로 다시 계산해 보세요.`,
  ].filter(Boolean).map(line => `<p>${keepWords(line)}</p>`).join('');
  $('lines').innerHTML = pairs([
    ...linesOf(who, r),
    pay > PLAIN
      ? ['보낼 곳', 'IRP 계좌', '300만 원이 넘어서 그렇습니다. 55세가 지나서 그만두면 보통 통장으로 보내도 됩니다.']
      : ['보낼 곳', '통장이나 IRP 계좌', '300만 원까지는 보통 통장으로 보내도 됩니다.'],
    ['통장으로 보낼 때 뗄 세금', won(r.tax + r.local), r.tax > 0 && `퇴직소득세 ${won(r.tax)}, 지방소득세 ${won(r.local)}. IRP 계좌로 보내면 떼지 않습니다.`],
  ]);

  const extra = [['상여금', who.bonus], ['연차수당', who.leave]].filter(([, n]) => n);
  $('sums').innerHTML = `${[
    ...r.list.map((x, i) => [`${span(x)}<small>${paid[i].own ? '적은 금액' : '정한 대로'}</small>`, won(x.won)]),
    ...extra.map(([name, n]) => [`${name}<small>${won(n)}의 12분의 3</small>`, exact(n / 4)]),
  ].map(([name, value]) => `<tr><td>${name}</td><td>${value}</td></tr>`).join('')}<tr class="all"><td>모두</td><td>${exact(r.sum)}</td></tr>`;

  const letter = `${letterOf(who, r)}\n\n${PAGE}`;
  if (letter !== $('letter').textContent) {
    $('letter').textContent = letter;
    clear();
  }
}

for (const id of ['by-month', 'by-hour', 'packed', 'usual-days', 'six', 'few', 'many', 'loose', 'small']) {
  $(id).addEventListener('change', run);
}
openFilled($('more'));
run();
