// 연차 계산 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { date, full, korean, moveDay, parts } from '../phone/core/day.js';
import { $, countField, dayField, decimal, emptyDay, keepWords, letterButtons, moneyField, openFilled, tooSmall, won } from './shared.js';
import { FULL, LIMIT, after, leave, monthHours, pay, pools, push, total, yearly } from './leave-calc.js';

const FILE = 'https://too-liz.com/calc/annual-leave';
const hire = emptyDay($('hire'), $('hire-text'), run, true);
const at = dayField($('at'), $('at-text'), run); // 고르지 않으면 오늘이다
const spent = countField($('used'), $('used-say'), 1000, run, decimal);
const hours = { day: countField($('dh'), $('dh-say'), 25, run, decimal), week: countField($('wh'), $('wh-say'), 169, run, decimal) };
const wages = { month: moneyField($('month'), $('month-say'), LIMIT, run), hour: moneyField($('hour'), $('hour-say'), LIMIT, run) };
const clear = letterButtons({ sendButton: $('send'), copyButton: $('copy'), said: $('said'), area: $('by-hand') }, () => $('letter').textContent);

const days = n => `${n}일`;
// 같은 해면 해를 한 번만 적는다. '2027년 9월 4일 ~ 13일'
function span(from, to) {
  const [[y, m], [toYear, toMonth, d]] = [parts(from), parts(to)];
  return `${full(from)} ~ ${y !== toYear ? full(to) : m !== toMonth ? korean(to) : `${d}일`}`;
}
const pairs = list => list.filter(Boolean).map(([name, value, small]) => `<dt><span>${name}${small ? `<small>${keepWords(small)}</small>` : ''}</span></dt><dd>${value}</dd>`).join('');

// 생긴 연차가 왜 그만큼인지. 짧게 일하는 사람은 시간으로 보여 준다
function why({ live }, who, day) {
  const short = who.hours.week < FULL.week;
  const sum = pool => pool.some.reduce((n, [on, x]) => n + (on <= day ? x : 0), 0);
  const one = (pool) => {
    if (short) {
      return `${sum(pool)}시간`;
    }
    if (!pool.yearly) {
      return `한 달에 1일씩 ${pool.some.filter(([on]) => on <= day).length}번`;
    }
    if (pool.part) {
      return `15일 × ${pool.part.days}일 ÷ ${pool.part.all}일`;
    }
    return `${pool.n}년을 채워 ${pool.n < 3 ? '15일' : `15일 + ${yearly(pool.n) - 15}일`}`;
  };
  return `${live.map(one).join(', ')}${short ? ` ÷ 하루 ${who.hours.day}시간` : ''}`;
}

// 해마다 생기는 연차의 줄. 그만둘 때는 그날까지 생긴 것만, 아니면 두 번 뒤의 것까지 보여 준다
function grants(who, day, quit) {
  const list = pools(who, quit ? day : date(parts(day)[0] + 3, 12, 31));
  const last = list.filter(x => x.from <= day).length + (quit ? 0 : 2);
  return list.slice(0, last).map((pool) => {
    const some = quit ? pool.some.filter(([on]) => on <= day) : pool.some;
    const each = Math.round((pool.some[0][1] / who.hours.day) * 1000) / 1000;
    const when = keepWords(pool.yearly ? full(pool.from) : `${full(after(who.hire, 1))}부터 달마다`);
    return some.length ? `<tr${pool.from <= day && day <= pool.to ? ' class="now"' : pool.to < day ? ' class="gone"' : ''}><td>${when}</td><td>${pool.yearly ? days(each) : `${days(each)}씩 ${some.length}번`}</td><td>${keepWords(full(pool.to))}</td></tr>` : '';
  }).join('');
}

// 사용 촉진을 하는 때. 먼저 닥치는 것부터 적는다
function pushes(who, day, { live, both }) {
  const list = live.flatMap(pool => push(who, pool).flatMap((x, i, { length }) => {
    const name = length > 1 ? ['1년이 되기 석 달 전까지 생긴 것', '그 뒤에 생긴 것'][i] : both ? '1월 1일에 생긴 것' : '';
    return [['1차 통지', span(x.from, x.to), name, x.to], ['2차 통지', `${full(x.until)}까지`, name, x.until]];
  }));
  return list.sort((a, b) => (a[3] < b[3] ? -1 : 1)).map(([title, when, name, last]) => [title, when, [name, last < day && '지났습니다'].filter(Boolean).join('. ')]);
}

function run() {
  const quit = $('quit').checked;
  const fiscal = $('january').checked;
  $('at-name').textContent = quit ? '마지막 근무일' : '언제로 볼까요?';
  $('at-help').textContent = quit ? '일하는 마지막 날입니다. 고르지 않으면 오늘입니다.' : '고르지 않으면 오늘입니다.';
  $('basis-help').hidden = !fiscal;

  const [from, { day }] = [hire(), at(0)];
  const own = { day: hours.day(), week: hours.week() };
  const used = spent();
  const wage = { month: wages.month(), hour: wages.hour() };
  wage.month.bad ||= tooSmall(wage.month, $('month-say'), 2500000);
  // 한 칸만 적었으면 하루는 8시간, 한 주는 닷새로 본다
  const time = { day: own.day.n || FULL.day, week: own.week.n || (own.day.n ? own.day.n * 5 : FULL.week) };
  const who = { hire: from, fiscal, hours: time };
  const r = from && day ? leave(who, day, used.n) : undefined;
  if (r) {
    const since = `${full(r.since)}부터 쓴 날만 적으세요.`;
    $('used-help').innerHTML = keepWords(`${since} 반차는 0.5입니다.${r.late ? ' 그 전에 11일보다 많이 썼으면 넘은 만큼 더하세요.' : ''}`);
  }
  else {
    $('used-help').textContent = '입사일을 고르면 언제부터 쓴 날을 적는지 나옵니다.';
  }

  const bad = used.bad || own.day.bad || own.week.bad || wage.month.bad || wage.hour.bad;
  const wait = !from
    ? '입사일을 골라 주세요.'
    : !day
        ? '날짜를 마저 골라 주세요.'
        : bad
          ? '숫자를 다시 적어 주세요.'
          : !r
              ? `${quit ? '마지막 근무일이 입사일보다 앞섭니다.' : '입사일이 볼 날보다 뒤입니다.'} 두 날을 다시 보세요.`
              : time.week < 15 ? '한 주 15시간보다 적게 일하면 법으로 정한 연차가 없습니다.' : '';
  $('wait').textContent = wait;
  $('wait').hidden = !wait;
  $('out').hidden = $('mine').hidden = Boolean(wait);
  $('example').hidden = !wait;
  if (wait) {
    return;
  }

  // 1월 1일에 맞추는 회사가 입사일로 센 것보다 적게 주었으면, 그만둘 때 모자란 만큼 더한다
  const [given, right] = [total(who, day), total({ ...who, fiscal: false }, day)];
  const more = quit && fiscal ? Math.max(0, Math.round((right - given) * 1000) / 1000) : 0;
  const left = Math.round((r.left + more) * 1000) / 1000;
  const paid = wage.hour.own ? { hour: wage.hour.amount } : wage.month.own ? { month: wage.month.amount } : undefined;
  const money = paid && left > 0 ? pay({ ...paid, hours: time }, left) : undefined;
  const formula = paid && (paid.hour ? `${won(paid.hour)} × ${time.day}시간` : `${won(paid.month)} ÷ ${monthHours(time.week)}시간 × ${time.day}시간`);
  const known = used.own || quit;
  const until = r.both ? `${korean(r.live[0].to)}, ${korean(r.to)}` : full(r.to);

  $('top-name').textContent = quit && money ? '연차수당' : known ? '남은 연차' : '지금까지 생긴 연차';
  $('o-top').textContent = quit && money ? won(money.sum) : days(known ? left : r.got);
  $('o-when').textContent = quit ? '그만둔 날부터 14일 안' : `${until}까지`;
  $('why').innerHTML = [
    left < 0 && `생긴 날보다 ${days(-left)} 더 썼습니다. 미리 당겨 쓴 것입니다.`,
    quit && !used.own && '쓴 연차를 적지 않아서 모두 남은 것으로 계산했습니다.',
    quit && pools(who, day).some(x => x.to < r.since) && `${full(r.since)}보다 먼저 생긴 연차는 여기에 없습니다. 못 쓰고 돈으로도 못 받은 것이 있으면 따로 받습니다.`,
    r.both && `달마다 생긴 연차는 ${full(r.live[0].to)}까지, 1월 1일에 생긴 연차는 ${korean(r.to)}까지 씁니다.`,
    r.late && `달마다 생긴 연차는 ${full(moveDay(r.turn, -1))}에 끝났습니다. 1월 1일에 생긴 것만 남았습니다.`,
    r.live[r.live.length - 1].part && '들어온 해에 다닌 날만큼 준 연차는 반날(0.5일) 자리로 올렸습니다.',
    more > 0 && `1월 1일로 모두 ${days(given)}, 입사일로 세면 ${days(right)}입니다. 모자란 ${days(more)}도 수당으로 줍니다.`,
    quit && fiscal && given > right && `1월 1일로 준 것이 입사일로 센 것보다 ${days(Math.round((given - right) * 1000) / 1000)} 많습니다. 회사 규칙에 '그만둘 때 입사일로 다시 센다'는 말이 없으면 그대로 둡니다.`,
    quit && r.next.day === moveDay(day, 1) && `${korean(day)}까지만 일하면 다음 연차 ${days(r.next.days)}은 생기지 않습니다. 생기는 날에도 다니고 있어야 합니다.`,
  ].filter(Boolean).map(line => `<p>${keepWords(line)}</p>`).join('');
  $('why').hidden = !$('why').innerHTML;
  $('lines').innerHTML = pairs([
    ['생긴 연차', days(r.got), why(r, who, day)],
    used.own && ['쓴 연차', days(used.n)],
    more > 0 && ['입사일로 세면 더 줄 날', days(more)],
    known && (used.own || more > 0 || money) && ['남은 연차', days(left)],
    money && ['하루치 통상임금', won(money.one), formula],
    money && !quit && ['남은 연차를 돈으로 주면', won(money.sum)],
    !quit && ['다음에 생기는 연차', days(r.next.days), `${full(r.next.day)}에`],
  ]);

  $('grants').innerHTML = grants(who, day, quit);
  $('push').hidden = quit;
  $('push-lines').innerHTML = pairs(pushes(who, day, r));

  const letter = [
    quit ? '그만둘 때 남은 연차 계산입니다.' : '연차 계산입니다.',
    '',
    `입사일: ${full(from)}`,
    `${quit ? '마지막 근무일' : '계산한 날'}: ${full(day)}`,
    `연차를 세는 기준: ${fiscal ? '1월 1일(회계연도)' : '입사일'}`,
    !quit && `연차 기간: ${full(r.live[0].from)}부터 ${full(r.to)}까지`,
    `생긴 연차: ${days(r.got)}`,
    used.own && `쓴 연차: ${days(used.n)}`,
    more > 0 && `입사일로 세면 더 줄 날: ${days(more)}`,
    known && `남은 연차: ${days(left)}`,
    money && `${quit ? '연차수당' : '남은 연차를 돈으로 주면'}: ${formula} × ${days(left)} = ${won(money.sum)}`,
    !quit && `다음에 생기는 연차: ${full(r.next.day)}에 ${days(r.next.days)}`,
    '',
    quit && left > 0 && '못 쓴 연차는 그만둔 날부터 14일 안에 수당으로 줍니다(근로기준법 제36조).',
    '근로기준법 제60조로 계산했습니다. 회사 규칙이 더 좋으면 그것을 따릅니다.',
    FILE,
  ].filter(line => line !== false && line !== undefined).join('\n');
  if (letter !== $('letter').textContent) {
    $('letter').textContent = letter;
    clear();
  }
}

for (const id of ['now', 'quit', 'hired', 'january']) {
  $(id).addEventListener('change', run);
}
openFilled($('more'));
run();
