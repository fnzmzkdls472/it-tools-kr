// 첫 화면: 처음 온 사람에게는 예시를, 적은 것이 있는 사람에게는 적은 것을 보여 준다
import { button, choice, forget, go, h } from '../core/ui.js';
import { loadImage } from '../form/photo.js';
import { board } from './board.js';
import { crew, diner, meet, photos, sheet } from './example.js';
import { hoursView, meetView, monthView, riskView } from './out.js';
import { alarm, isRisk, link, moveOut } from './parts.js';
import { store } from './state.js';

export const begin = () => go(isRisk() ? 'pick' : 'write');

export function home() {
  const used = store.data.meets.length + store.data.sheets.length > 0;
  const { classList } = document.documentElement;
  if (used !== classList.contains('used')) {
    classList.toggle('used');
    forget(); // 예시와 목록은 딴 화면이라, 보던 자리로 돌아가면 엉뚱한 글이 나온다
  }
  return used ? board() : landing();
}

const EXAMPLES = {
  day: ['하루 일지', () => meetView(meet, crew.site, id => loadImage(photos[id]))],
  month: ['한 달 기록', () => monthView(crew, '2027-01')],
  hours: ['사람마다 시간', () => hoursView(crew, '2027-1')],
};

function landing() {
  const picture = h('div');
  const draw = key => picture.replaceChildren(EXAMPLES[key][1]());
  isRisk() ? picture.append(riskView(sheet, diner)) : draw('day');
  return h('section.screen', moveOut(), alarm(),
    store.broken && h('div.notice',
      h('p', h('b', '적어 둔 것이 망가져서 읽지 못했습니다. '), '보관해 둔 것이 있으면 불러오세요. 망가진 글도 버리지 않고 남겨 두었습니다.'),
      button('button.btn.line', '보관해 둔 것 불러오기', () => go('keep'))),
    isRisk()
      ? h('p.say', '예시입니다. 작은 식당의 주방을 평가한 표입니다.')
      : h('div.block.example', choice('예시입니다. 눌러 보세요', Object.entries(EXAMPLES).map(([key, [name]]) => [key, name]), 'day', draw)),
    picture,
    h('p.small', `사업장과 사람은 지어낸 것${isRisk() ? '입니다' : '이고, 서명과 사진은 그린 것입니다'}. 그림을 누르면 크게 보입니다.`),
    button('button.btn', '바로 시작하기', begin),
    h('div.more', link('전에 쓰던 자료 불러오기', '보관해 둔 파일이나 복사한 글을 다시 넣습니다', () => go('keep'))),
    h('p.small', '전에 적은 것이 보이지 않으면, 그때 쓴 브라우저(크롬, 삼성 인터넷, 사파리)에서 다시 여세요.'));
}
