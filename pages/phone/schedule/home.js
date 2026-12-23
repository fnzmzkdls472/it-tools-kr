// 첫 화면: 처음 온 사람에게는 예시를, 만들고 있는 사람에게는 이번 주 근무표를 보여 준다
import { button, choice, forget, go, h } from '../core/ui.js';
import { board } from './board.js';
import { FROM, example } from './example.js';
import { isUsed } from './model.js';
import { VIEWS, papers } from './out.js';
import { alarm, link, moveOut } from './parts.js';
import { store } from './state.js';

export const begin = () => go(store.data.people.length ? 'times' : 'names'); // 이름까지만 적고 떠났으면 이어서 적는다

export function home() {
  const used = store.data.people.length > 0 && store.data.shifts.some(isUsed);
  const { classList } = document.documentElement;
  if (used !== classList.contains('used')) {
    classList.toggle('used');
    forget(); // 예시와 근무표는 딴 화면이라, 보던 자리로 돌아가면 엉뚱한 글이 나온다
  }
  return used ? board() : landing();
}

function landing() {
  const picture = h('div');
  const draw = view => picture.replaceChildren(papers(example, FROM, { view, when: '12월 23일 14시 40분' }));
  draw('who');
  return h('section.screen', moveOut(), alarm(),
    store.broken && h('div.notice',
      h('p', h('b', '적어 둔 것이 망가져서 읽지 못했습니다. '), '보관해 둔 것이 있으면 불러오세요. 망가진 글도 버리지 않고 남겨 두었습니다.'),
      button('button.btn.line', '보관해 둔 것 불러오기', () => go('keep'))),
    h('div.block.example', choice('예시입니다. 모양을 골라 보세요', VIEWS, 'who', draw)),
    picture,
    h('p.small', '이름과 시간은 지어낸 것입니다. 그림을 누르면 크게 보입니다.'),
    button('button.btn', '바로 시작하기', begin),
    h('div.more', link('전에 쓰던 자료 불러오기', '보관해 둔 파일이나 복사한 글을 다시 넣습니다', () => go('keep'))),
    h('p.small', '전에 적은 것이 보이지 않으면, 그때 쓴 브라우저(크롬, 삼성 인터넷, 사파리)에서 다시 여세요.'));
}
