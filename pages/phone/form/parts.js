// 양식 화면들이 함께 쓰는 부품
import { isIPhone } from '../core/send.js';
import { back, bar, button, h, toast } from '../core/ui.js';
import { now, rowOf } from './state.js';

// 사장님이 적은 글. 사이트 글꼴에 없는 글자가 섞이면 들쭉날쭉해서 휴대폰 글꼴로 보인다
export const mine = (...text) => h('span.mine', ...text);

const TROUBLE = {
  blocked: '이 브라우저는 저장이 막혀 있습니다. 창을 닫으면 적은 내용이 사라집니다. 시크릿 창이면 보통 창에서, 아니면 다른 브라우저에서 열어 주세요. 전에 적은 서류가 보이지 않으면 창을 닫았다가 다시 열어 보세요.',
  full: '방금 적은 것을 저장하지 못했습니다. 휴대폰에 자리가 모자란 것 같습니다. 창을 닫으면 사라지니 이 서류를 먼저 보내고, 다 쓴 서류를 지워 자리를 비워 주세요.',
};

function trouble() {
  const { trouble } = now.keep;
  return h('p.notice.trouble', { role: 'alert', hidden: !trouble }, TROUBLE[trouble]);
}

// 적는 중에 저장이 안 되기 시작하면, 화면을 다시 그리지 않고 알림만 바꾼다. 아래쪽을 적고 있어도 보이게 잠깐 나오는 알림도 띄운다
export function showTrouble() {
  document.querySelectorAll('.trouble').forEach(el => el.replaceWith(trouble()));
  if (now.keep?.trouble) { // 화면을 시작하기 전이면 첫 화면이 알린다
    toast(TROUBLE[now.keep.trouble], null, true);
  }
}

export const plain = (...kids) => h('section.screen', trouble(), ...kids);
export const screen = (title, ...kids) => h('section.screen', bar(title), trouble(), ...kids);
export const home = () => back(Number.POSITIVE_INFINITY);

// 화면 맨 위에 적을 말. 적다가 전화를 받고 와도 누구 것인지 알 수 있게 이름을 함께 적는다
export function titleOf(id, text) {
  const who = rowOf(id)[1];
  return who ? [mine(who), ' ', h('small', text)] : [text];
}

export function gone() {
  return screen('지워진 서류입니다', h('p.say', '이 서류는 지워졌습니다. 목록에서 다시 골라 주세요.'), button('button.btn', '목록으로', home));
}

// 다른 화면으로 가는 줄. small 은 아래에 작게 적을 말
export const link = (text, small, onclick) => button('button.link', [h('b', text), small && h('small', small)], onclick);

// '이름' 뒤에는 '을', '전화' 뒤에는 '를'
export function withJosa(word, closed, open) {
  const code = word.charCodeAt(word.length - 1) - 0xAC00;
  return word + (code >= 0 && code < 11172 && code % 28 ? closed : open);
}

// 비어 있는 칸에 무엇을 하면 되는지
const DO = { date: '고르세요', time: '고르세요', pick: '고르세요', many: '고르세요', photo: '넣으세요', image: '넣으세요', sign: '받으세요' };
export const askFor = ({ label, type }) => `${withJosa(label, '을', '를')} ${DO[type] ?? '적으세요'}.`;

// 휴대폰에 저장한 뒤 어디에 있는지. result 는 core/send.js 의 save() 가 준 것. 아이폰은 공유창에서 무엇을 골랐는지 알 수 없다
export function whereSaved(result, photo = false) {
  if (result === 'saved') {
    return isIPhone() ? '저장했습니다. 파일 앱의 다운로드에 있습니다.' : '저장했습니다. 다운로드 폴더에 있습니다.';
  }
  return photo ? '\'이미지 저장\'을 골랐으면 사진 앱에 있습니다.' : '\'파일에 저장\'을 골랐으면 파일 앱에 있습니다.';
}
