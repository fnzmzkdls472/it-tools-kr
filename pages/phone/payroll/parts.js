// 급여대장 화면들이 함께 쓰는 부품
import { korean, moveMonth, weekday } from '../core/day.js';
import { frame } from '../core/local.js';
import { comma, read } from '../core/money.js';
import { button, choice, field, h, numberInput, refresh } from '../core/ui.js';
import { leastWage, short, timeText } from '../../wage/month.js';
import { lowWage, monthOf as monthText, nameOf, won } from '../../wage/words.js';
import { CUTS, FIRST, LAST, at, raise, since } from './model.js';
import { store } from './state.js';

export { autoSaved, beforeWriting, copyButton, doing, link, mine } from '../core/local.js';
export { monthText, nameOf, won };
// 합계 줄의 큰 금액. 글자를 키워서 한 줄에 안 들어가면 숫자 가운데가 아니라 쉼표 뒤에서 나뉜다
export const bigWon = n => won(n).split(',').flatMap((piece, i) => (i ? [',', h('wbr'), piece] : [piece]));
export const { alarm, worried, tell, screen, gone, moveOut, comeBack } = frame({
  store,
  used: () => store.data.people.length > 0,
  spare: '그만둔 지 오래된 분',
});

// 단추를 눌러 자료를 바꾼 다음 화면을 다시 그린다. 커서가 적던 칸에 남아 있으면 refresh() 가 그리지 않는다
export function redraw() {
  document.activeElement.blur();
  refresh();
}

export const called = ({ name }) => name || '이름 없음';
export const until = day => `${korean(day)} ${weekday(day)}요일까지`;
export const tel = number => h('a.p-tel', { href: `tel:${number}` }, number); // 누르면 전화가 걸린다
export const DAYS = [...'월화수목금토일'];

// '화·목·토 5시간', '월~금 8시간, 토 4시간'. 이어진 요일이 셋 넘으면 줄여 적는다
export function weekText(hours) {
  const groups = [...new Set(hours.filter(Boolean))].map(n => [n, DAYS.map((_, k) => k).filter(k => hours[k] === n)]);
  return groups.map(([n, days]) => {
    const row = days.length > 2 && days[days.length - 1] - days[0] === days.length - 1;
    return `${row ? `${DAYS[days[0]]}~${DAYS[days[days.length - 1]]}` : days.map(k => DAYS[k]).join('·')} ${n % 60 && n % 15 ? timeText(n) : `${short(n)}시간`}`;
  }).join(', ');
}
const oldText = (cut, age) => ['all', 'job'].includes(cut) && { 60: '60세 넘음', 65: '65세 넘어 새로 옴' }[age];
export const termsText = ({ way, pay, hours, cut, age }) => [way === 'sum' ? '금액을 직접 적음' : `${way === 'hour' ? '시급' : '월급'} ${won(pay)}`, way !== 'sum' && weekText(hours), CUTS[cut], oldText(cut, age)].filter(Boolean).join(', ');

// 달을 넘기는 줄. move(달) 은 그 달로 다시 보인다
export function monthNav(when, move, small) {
  const turn = (text, n, name) => button('button', text, () => move(moveMonth(when, n)), { 'aria-label': name, 'disabled': n < 0 ? when <= FIRST : when >= LAST });
  return h('div.month', turn('‹', -1, '한 달 전'), h('p', h('b', monthText(when)), small && h('small', small)), turn('›', 1, '한 달 뒤'));
}

// 금액 한 칸. 적는 대로 save(금액, 적었는지) 를 부른다. 빈칸은 0 이다. 못 읽으면 알리고 저장하지 않는다
export function moneyRow(label, value, save, { hint = '', most = 1e8, ...props } = {}) {
  const row = field(label, numberInput(value === undefined || value === '' ? '' : comma(value), { inputmode: 'numeric', ...props }), { side: h('span.p-unit', '원'), hint });
  row.input.addEventListener('input', ({ isComposing }) => {
    const n = read(row.input.value);
    if (n === null || (Number.isInteger(n) && n >= 0 && n < most)) {
      row.say(hint);
      save(n ?? 0, n !== null);
    }
    else if (!isComposing) { // 한글을 한 글자씩 만드는 동안에는 아직 틀렸다고 하지 않는다
      row.say(n >= most ? `${most / 1e8}억 원보다 적은 금액을 적으세요.` : '금액만 적으세요. 예: 100,000', true);
    }
  });
  return row;
}

export const tick = (text, checked, ontick, props) => h('label.yes', h('input', { type: 'checkbox', checked, onchange: ({ target }) => ontick(target.checked), ...props }), h('span', text));
export const picker = (list, value, pick) => h('select', { onchange: ({ target }) => pick(target.value) }, list.map(([key, text]) => h('option', { value: String(key), selected: String(key) === String(value) }, text)));

// 몇 월부터의 것(약속이나 가게 규칙)을 고치는 화면이 쓴다. 지난달에도 쓰던 것이면 이달부터 바뀌는지, 전부터 잘못 적었는지 묻는다
// save(새 목록) 은 저장하는 일이다. { ask 묻는 칸, put(바뀐 것) } 을 준다
export function sinceMonth(base, when, save) {
  const now = at(base, when);
  const changes = {};
  let back = false;
  const put = (change) => {
    Object.assign(changes, change);
    save(since(base, when, changes, back));
  };
  const ask = now.from < when && choice('언제부터', [
    [false, `${nameOf(when)}부터 바뀜`, '지난달까지의 급여는 그대로입니다.'],
    [true, '전부터 잘못 적음', `${monthText(now.from)}부터의 급여를 모두 다시 계산합니다.`],
  ], back, (value) => {
    back = value;
    put({});
  });
  return { ask, put };
}

// 최저임금보다 적으면 할 말
export function lowText(now) {
  const need = raise(now);
  return !need
    ? ''
    : now.way === 'hour'
      ? lowWage(now)
      : `최저임금보다 적습니다. 한 달 ${now.full}시간이면 ${now.year}년에는 ${won(leastWage(now.month) * now.full)} 이상이어야 합니다${now.monthly ? `(식대 ${won(now.monthly)}을 넣은 금액)` : ''}.`;
}

// '2월 10일에 명세서 보냄', '2월 10일에 명세서 저장함'
export const doneText = (what, { at, saved }) => `${korean(at)}에 ${what} ${saved ? '저장함' : '보냄'}`;
