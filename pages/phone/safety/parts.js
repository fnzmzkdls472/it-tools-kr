// 안전 서류 화면들이 함께 쓰는 부품
import { isDay } from '../core/day.js';
import { frame, mine } from '../core/local.js';
import { button, choice, dayField, h } from '../core/ui.js';
import { GRADES, TRADES, gradeText, meanings } from './model.js';
import { store } from './state.js';

export { autoSaved, copyButton, link, mine } from '../core/local.js';
export const { alarm, worried, tell, screen, gone, moveOut, comeBack } = frame({
  store,
  used: () => store.data.meets.length + store.data.sheets.length > 0,
  spare: '지난 회의',
});

// 위험성평가표 쪽(/phone/risk-assessment)에서 열었는지. 두 쪽이 같은 자료를 쓰고, 첫 화면만 다르다
export const isRisk = () => document.getElementById('app').dataset.main === 'risk';

// 전에 적은 것을 눌러서 넣는 단추들. list: [글, …]
export const chips = (say, list, pick) => [list.length > 0 && h('p', say), ...list.map(text => button('button', mine(text), () => pick(text)))].filter(Boolean);

// 글 칸 하나와, 눌러서 넣는 단추들. list(): 지금 보일 글들. 누르면 칸의 글이 그것으로 바뀐다. took(글): 넣은 다음 할 일
export function withChips(row, say, list, took = () => {}) {
  const box = h('div.known');
  const paint = () => box.replaceChildren(...chips(say, list().filter(text => text !== row.input.value.trim()).slice(0, 4), (text) => {
    row.input.value = text;
    took(text);
    row.input.dispatchEvent(new Event('input', { bubbles: true }));
  }));
  row.input.addEventListener('input', paint);
  paint();
  return [row, box];
}

// 비워 둘 수 있는 날짜 칸. offers: 눌러서 넣는 날 [[날, 글], …], put(날 또는 ''): 바뀔 때마다 부른다
export function maybeDay(label, value, put, offers, hint = '') {
  const row = dayField(label, value);
  const box = h('div.known');
  const set = (day) => {
    row.input.value = day;
    row.input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const now = () => (isDay(row.input.value) ? row.input.value : '');
  function paint() {
    row.say(now() ? '' : hint);
    box.replaceChildren(...offers.filter(([day]) => day !== now()).map(([day, text]) => button('button', text, () => set(day))), ...now() ? [button('button', '비우기', () => set(''))] : []);
  }
  row.input.addEventListener('input', () => {
    put(now());
    paint();
  });
  paint();
  return [row, box];
}

// 상·중·하 가운데 하나. 고르면 그 뜻이 아래에 나온다
export function gradeChoice(label, value, pick) {
  const mean = meanings(store.data.site);
  return choice(label, Object.keys(GRADES).map(key => [key, gradeText(key), mean[key]]), value || undefined, pick);
}

// 눌러서 넣고 빼는 줄들. list: [{ name, small }], has(하나): 들어 있는지, flip(하나): 넣거나 뺀다
export function toggles(list, has, flip) {
  const rows = list.map(one => button('button', [h('b', mine(one.name)), one.small && h('small', mine(one.small))], () => {
    flip(one);
    show();
  }));
  function show() {
    rows.forEach((row, i) => row.setAttribute('aria-pressed', String(has(list[i]))));
  }
  show();
  return Object.assign(h('div.toggles', rows), { show });
}
// 업종 고르기에 넣을 [값, 이름]
export const trades = () => TRADES.map(({ key, name }) => [key, name]);
