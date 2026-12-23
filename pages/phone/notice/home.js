// 첫 화면: 처음 온 사람에게는 무엇을 만들지 고르는 단추를, 만든 것이 있는 사람에게는 그 목록을 보여 준다
import { korean, today } from '../core/day.js';
import { button, forget, go, h, jump } from '../core/ui.js';
import { COLORS } from './looks.js';
import { posterOf, titleOf } from './model.js';
import { alarm, comeBack, link, mine, moveOut, screen, signOf, tiles } from './parts.js';
import { SCENES } from './scenes.js';
import { store } from './state.js';

export const begin = () => go('pick');
export const pick = () => screen('무엇을 만들까요?', '', moveOut(), ...tiles(2)); // 다 만들고 뒤로 가면 여기가 아니라 목록이 나온다

export function home() {
  const used = store.data.notes.length > 0;
  const { classList } = document.documentElement;
  if (used !== classList.contains('used')) {
    classList.toggle('used');
    forget(); // 고르는 화면과 목록은 딴 화면이라, 보던 자리로 돌아가면 엉뚱한 글이 나온다
  }
  return used ? board() : landing();
}

function landing() {
  return h('section.screen.front', moveOut(), alarm(),
    store.broken && h('div.notice',
      h('p', h('b', '적어 둔 것이 망가져서 읽지 못했습니다. '), '보관해 둔 것이 있으면 불러오세요. 망가진 글도 버리지 않고 남겨 두었습니다.'),
      button('button.btn.line', '보관해 둔 것 불러오기', () => go('keep'))),
    ...tiles(),
    h('div.more', link('전에 쓰던 자료 불러오기', '보관해 둔 파일이나 복사한 글을 다시 넣습니다', () => go('keep'))));
}

// 목록의 한 줄: 그 안내문의 색으로 칠한 작은 네모, 제목, 언제 쉬는지
function line(note) {
  const { bg, accent } = note.scene ? SCENES[note.scene] : COLORS[note.look.color];
  const { lead, to } = posterOf(note, store.data);
  return button('button.made', [
    h('span.mini', { style: `--bg:${bg};--accent:${accent}` }, signOf(note.what)),
    h('span.what', h('b', mine(titleOf(note))), h('small', mine(to || lead || note.text.split('\n')[0])), h('small.when', `${korean(today(new Date(note.wrote)))}에 만듦`)),
  ], () => go('sheet', { id: note.id }));
}

function board() {
  const { data, changes } = store;
  const offer = document.querySelector('.about a[href="/custom"]'); // 맞춤 제작을 받을 때만 쪽에 있다
  return h('section.screen', h('h1.sr', { tabIndex: -1 }, '만든 안내문'), moveOut(), alarm(),
    h('p.say', '만든 안내문입니다. 누르면 고치거나 다시 보낼 수 있습니다.'),
    h('div.block', [...data.notes].reverse().map(line)),
    changes >= 30 && h('div.notice.tip', h('p', '적은 것은 이 휴대폰에만 있습니다. 잃어버리지 않게 보관해 두세요.'), button('button.btn.line', '적은 것 보관하기', () => go('keep'))),
    h('div.more',
      link('적은 것 보관하기', '파일로 저장하기, 다시 불러오기, 되돌리기', () => go('keep')),
      link('쓰는 순서와 자주 묻는 것', '', () => jump(document.querySelector('.about'))),
      offer && link('쓰던 종이 양식을 휴대폰에서', '맞춤 제작입니다. 값은 무료로 알려 드립니다', () => offer.click()),
      comeBack()),
    h('div.dock', button('button.btn', '＋ 안내문 만들기', begin)));
}
