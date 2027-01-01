// 중소기업 취업자 소득세 감면 계산 쪽의 움직임. 적은 것은 어디에도 저장하거나 보내지 않는다
import { FROM, period, saving } from './young-calc.js';
import { $, emptyDay, keepChoices, keepWords, moneyField, today, tooSmall, won } from './shared.js';
import { ZONES, townsOf, zoneOf } from './zones.js';

const kinds = [...document.querySelectorAll('input[name=kind]')];
const keep = keepChoices([...kinds, $('area'), $('town'), $('start')]); // 목록의 첫 줄은 값이 비어 있다. 서울이다
const start = emptyDay($('start'), $('start-text'), run, true);
const typed = moneyField($('pay'), $('pay-say'), 1e8, run);
const month = text => `${Number(text.slice(0, 4))}년 ${Number(text.slice(5))}월`;
const count = text => Number(text.slice(0, 4)) * 12 + Number(text.slice(5, 7));

function towns() {
  const list = townsOf(Number($('area').value || 0));
  $('town').innerHTML = `<option value="">고르기</option>${list.map(([name]) => `<option>${name}</option>`).join('')}`;
  $('town-field').hidden = !list.length;
}

function run() {
  keep();
  const area = Number($('area').value || 0);
  const pay = typed();
  pay.bad ||= tooSmall(pay, $('pay-say'), 2500000);
  const picked = start();
  const wait = !$('town-field').hidden && !$('town').value ? '일하는 곳의 시·군·구를 골라 주세요.' : pay.bad ? '월급을 다시 적어 주세요.' : '';
  $('wait').textContent = wait;
  $('wait').hidden = !wait;
  $('out').hidden = Boolean(wait);
  if (wait) {
    return;
  }
  const kind = kinds.find(x => x.checked).value;
  const zone = zoneOf(area, $('town').value);
  const day = picked || today();
  const p = period({ kind, start: day, zone });
  const s = saving(pay.amount, p.rate);
  $('example').hidden = pay.own;
  $('o-end').textContent = p.over ? '끝남' : `${month(p.end)}까지`;
  $('o-year').textContent = p.over ? '0원' : won(s.saved);
  $('o-zone').textContent = `${ZONES[area][0]}${$('town').value ? ` ${$('town').value}` : ''}, ${zone}권역`;
  $('o-rate').textContent = `${p.rate}%`;
  $('o-month').textContent = p.over ? won(s.month) : `${won(s.month)}에서 ${won(s.lighter)}`;
  const from = day.slice(0, 7) > FROM ? day.slice(0, 7) : FROM;
  const left = count(p.end) - count(from) + 1;
  $('o-all').textContent = p.over ? '0원' : `${left}달, ${Math.round(s.saved * left / 12 / 1e4).toLocaleString('ko-KR')}만 원쯤`;
  $('why').innerHTML = [
    !picked && '취업한 날을 고르지 않아서 오늘 취업한 것으로 셌습니다.',
    p.over && `감면이 ${month(p.end)}에 끝났습니다. 그동안 신청하지 않았으면 지난 5년 안의 세금은 지금도 돌려받을 수 있습니다.`,
    p.revived && `전의 법으로는 ${month(p.before)}에 끝났습니다. 2027년부터 기간이 늘어 2027년 1월 급여부터 ${month(p.end)}까지 다시 받습니다.`,
    !p.over && !p.revived && p.before && p.before !== p.end && `전의 법으로는 ${month(p.before)}까지였는데, 2027년부터 ${month(p.end)}까지로 늘었습니다.`,
    !p.over && s.saved === 0 && '월급이 적어 낼 소득세가 없습니다. 감면을 신청해도 달라지는 돈이 없습니다.',
    !p.over && s.capped && '한 해에 깎아 주는 소득세는 200만 원까지라 거기에서 멈춥니다.',
  ].filter(Boolean).map(line => `<p>${keepWords(line)}</p>`).join('');
  $('why').hidden = !$('why').innerHTML;
}

for (const input of [...kinds, $('town')]) {
  input.addEventListener('change', run);
}
$('area').addEventListener('change', () => {
  towns();
  run();
});
window.addEventListener('pageshow', () => { // 뒤로 가기로 돌아오면 시·도에 맞는 목록을 다시 채운다
  const town = $('town').value;
  towns();
  $('town').value = town;
  if ($('town').selectedIndex < 0) {
    $('town').value = '';
  }
  run();
});
towns();
run();
