// 거래명세서 화면들이 함께 쓰는 부품
import { korean, moveMonth, parts } from '../core/day.js';
import { comma } from '../core/money.js';
import { copy, isIPhone } from '../core/send.js';
import { back, bar, button, field, h, longInput, refresh, textInput, toast } from '../core/ui.js';
import { MAX, period } from './model.js';
import { month, setMonth, store, thisMonth } from './state.js';

// 사장님이 적은 글. 사이트 글꼴에 없는 글자가 섞이면 들쭉날쭉해서 휴대폰 글꼴로 보인다
export const mine = (...text) => h('span.mine', ...text);
export const won = n => `${comma(n)}원`;

// 이번 달이면 '이번 달', 아니면 '11월'
export const monthWord = (when = month()) => (when === thisMonth() ? '이번 달' : `${parts(when)[1]}월`);

export function dueWord(due, when = month()) {
  if (due < 0) {
    return '더 받은 돈';
  }
  return when === thisMonth() ? '지금 받을 돈' : `${parts(when)[1]}월까지 받을 돈`;
}

// ---- 저장이 안 될 때. 화면마다 맨 위에 알리고, 적는 도중에 막히면 그 자리에서 바로 알린다
const TROUBLE = {
  blocked: '이 브라우저는 저장이 막혀 있습니다. 창을 닫으면 적은 것이 사라집니다. 시크릿 창이면 보통 창에서, 아니면 다른 브라우저에서 열어 주세요.',
  full: '이 도구에 적을 수 있는 양이 찼습니다. 방금 적은 것은 창을 닫으면 사라집니다. 적은 것을 파일로 보관한 다음, 쓰지 않는 거래처를 지워 주세요.',
  newer: '이 화면이 옛 판입니다. 새로 고친 다음 적어 주세요. 지금 적으면 저장되지 않습니다.',
};
export const alarm = () => h('p.notice.alarm', { role: 'alert', hidden: !store.trouble }, TROUBLE[store.trouble]);
export function worried() {
  document.querySelector('.alarm')?.replaceWith(alarm());
  if (store.trouble) {
    toast(TROUBLE[store.trouble], null, true);
  }
}

// 한 일을 알린다. 휴대폰에 저장하지 못했으면 그 말도 함께 한다
export function tell(text, undo, stay) {
  toast(store.trouble ? `${text} 하지만 저장되지 않아서, 창을 닫으면 사라집니다.` : text, undo && (() => {
    undo();
    refresh();
  }), stay);
}

export const screen = (title, side, ...kids) => h('section.screen', bar(title, side), alarm(), ...kids);
export const doing = (name, what) => [mine(name), ' ', h('small', what)]; // 어느 거래처의 무슨 일인지 적은 제목

export function gone() {
  return screen('지워진 내용입니다', '', h('p.say', '이 내용은 지워졌습니다. 목록에서 다시 골라 주세요.'), button('button.btn', '목록으로', () => back(Number.POSITIVE_INFINITY)));
}

export function monthNav() {
  const [y, m] = parts(month());
  const { from, to } = period(month(), store.data.me.close);
  const move = n => () => {
    setMonth(moveMonth(month(), n));
    refresh();
  };
  return h('div.month',
    button('button', '‹', move(-1), { 'aria-label': '한 달 전' }),
    h('p', h('b', `${y}년 ${m}월`), store.data.me.close > 0 && h('small', `${korean(from)}부터 ${korean(to)}까지`)),
    button('button', '›', move(1), { 'aria-label': '한 달 뒤' }));
}

// 다른 화면으로 가는 줄. small 은 아래에 작게 적을 말
export const link = (text, small, onclick) => button('button.link', [h('b', text), small && h('small', small)], onclick);

// ---- 적는 칸
export const autoSaved = () => h('p.say.autosave', '적는 대로 저장됩니다.');

// 적는 대로 저장되는 칸. find(자료) 는 고칠 것(내 정보나 거래처)을 찾아 준다
export function autoField(label, key, find, props) {
  const input = (MAX[key] > 40 ? longInput : textInput)(find(store.data)[key], { maxLength: MAX[key], ...props });
  input.addEventListener('input', () => store.change((data) => {
    const at = find(data);
    if (at) {
      at[key] = input.value.trim();
    }
  }, 0));
  return field(label, input);
}

// 이름 하나만 묻는 칸. 저장하지 않고 떠나도 key 라는 이름으로 남겨 두었다가 다시 채워 준다
export function nameField(label, key, props) {
  return field(label, textInput(store.drafts[key]?.name ?? '', {
    'maxLength': MAX.name,
    'data-focus': '',
    'enterkeyhint': 'done',
    'oninput': event => store.setDraft(key, event.target.value && { name: event.target.value }),
    ...props,
  }));
}

// 등록번호는 숫자만 적어도 000-00-00000 꼴로 바꾼다
export function numberField(find) {
  const row = autoField('등록번호', 'number', find, { inputmode: 'numeric' });
  row.input.addEventListener('blur', () => {
    row.input.value = row.input.value.replace(/^\s*(\d{3})-?(\d{2})-?(\d{5})\s*$/, '$1-$2-$3');
    row.input.dispatchEvent(new Event('input'));
  });
  return row;
}

// ---- 꺼내기
// 글을 복사하는 단추. what() 은 복사할 글, done 은 복사한 다음 할 일. 복사가 막힌 앱에서는 글을 보여 준다
export function copyButton(look, text, what, done) {
  const area = h('textarea.copy', { 'readOnly': true, 'hidden': true, 'rows': 4, 'aria-label': '복사할 글' });
  const say = h('p.small', { role: 'status' });
  return h('div', button(look, text, async () => {
    say.textContent = await copy(what(), area) ? done : '여기서는 저절로 복사되지 않습니다. 아래 글을 길게 눌러 모두 고른 다음 복사하세요.';
  }), say, area);
}

// 휴대폰에 저장한 뒤 어디에 있는지. result 는 save() 가 준 값이다. 아이폰의 공유창에서 무엇을 골랐는지는 알 수 없다
export function whereSaved(result, photo) {
  if (result === 'kept') {
    return photo ? '\'이미지 저장\'을 골랐으면 사진 앱에 있습니다.' : '\'파일에 저장\'을 골랐으면 파일 앱에 있습니다.';
  }
  return `저장했습니다. ${isIPhone() ? '파일 앱의 ' : ''}다운로드 폴더에 있습니다.`;
}
