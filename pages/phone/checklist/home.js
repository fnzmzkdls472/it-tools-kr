// 첫 화면: 처음 온 사람에게는 예시를, 점검표가 있는 사람에게는 점검표들을 보여 준다
import { button, choice, forget, go, h } from '../core/ui.js';
import { board } from './board.js';
import { examples } from './example.js';
import { paperView } from './out.js';
import { alarm, link, moveOut } from './parts.js';
import { store } from './state.js';

export const begin = () => go('pick');

export function home() {
  const used = store.data.lists.length > 0;
  const { classList } = document.documentElement;
  if (used !== classList.contains('used')) {
    classList.toggle('used');
    forget(); // 예시와 목록은 딴 화면이라, 보던 자리로 돌아가면 엉뚱한 글이 나온다
  }
  return used ? board() : landing();
}

function landing() {
  const picture = h('div');
  const draw = key => picture.replaceChildren(paperView(examples[key][1]));
  const [first] = Object.keys(examples);
  draw(first);
  return h('section.screen', moveOut(), alarm(),
    store.broken && h('div.notice',
      h('p', h('b', '적어 둔 것이 망가져서 읽지 못했습니다. '), '보관해 둔 것이 있으면 불러오세요. 망가진 글도 버리지 않고 남겨 두었습니다.'),
      button('button.btn.line', '보관해 둔 것 불러오기', () => go('keep'))),
    h('div.block.example', choice('예시입니다. 눌러 보세요', Object.entries(examples).map(([key, [name]]) => [key, name]), first, draw)),
    picture,
    h('p.small', '가게와 사람은 지어낸 것입니다. 그림을 누르면 크게 보입니다.'),
    button('button.btn', '점검표 만들기', begin),
    button('button.btn.line', '종이에 뽑을 빈 표 만들기', () => go('pick', { blank: true })),
    h('div.more', link('전에 쓰던 자료 불러오기', '보관해 둔 파일이나 복사한 글을 다시 넣습니다', () => go('keep'))),
    h('p.small', '전에 적은 것이 보이지 않으면, 그때 쓴 브라우저(크롬, 삼성 인터넷, 사파리)에서 다시 여세요.'));
}
