// 첫 화면: 처음 온 사람에게는 예시를, 적은 것이 있는 사람에게는 아이들의 목록을 보여 준다
import { korean } from '../core/day.js';
import { comma } from '../core/money.js';
import { button, choice, forget, go, h, jump, refresh, textInput } from '../core/ui.js';
import { examples } from './example.js';
import { FIRST, byName, hasShop, split, sumOf, twins, whenText, yearOf } from './model.js';
import { alarm, called, cells, comeBack, link, make, moveOut, sentText } from './parts.js';
import { paperView } from './sheet.js';
import { addKid, dropBlank, lastYear, setYear, store, year } from './state.js';

const MANY = 12; // 아이가 이보다 많으면 이름으로 찾는 칸이 나온다
export const begin = () => go('paste');
const write = () => go('kid', { id: addKid() });

export function home() {
  dropBlank();
  const used = store.data.kids.length > 0 || hasShop(store.data.shop);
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
    h('p.small', '이름과 번호, 금액은 지어낸 것입니다. 그림을 누르면 크게 보입니다.'),
    button('button.btn', '명단으로 만들기', begin),
    button('button.btn.line', '한 명만 만들기', write),
    h('div.more',
      link('빈 서식 뽑기', '손으로 적을 교육비납입증명서', () => go('blank')),
      link('전에 쓰던 자료 불러오기', '보관해 둔 파일이나 복사한 글을 다시 넣습니다', () => go('keep'))),
    h('p.small', '전에 적은 것이 보이지 않으면, 그때 쓴 브라우저(크롬, 삼성 인터넷, 사파리)에서 다시 여세요.'));
}

function yearNav(y) {
  const move = n => () => {
    setYear(y + n);
    refresh();
  };
  return h('div.month',
    button('button', '‹', move(-1), { 'aria-label': '한 해 전', 'disabled': y <= FIRST - 5 }),
    h('p', h('b', `${y}년에 낸 돈`)),
    button('button', '›', move(1), { 'aria-label': '한 해 뒤', 'disabled': y >= lastYear() }));
}

function board() {
  const { data, changes, filed } = store;
  const y = year();
  const offer = document.querySelector('.about a[href="/custom"]'); // 맞춤 제작을 받을 때만 쪽에 있다
  const [ready, rest] = split(data.kids, y);
  const same = twins(data.kids);
  const sent = ready.filter(kid => yearOf(kid, y).sent).length;
  const line = (kid) => {
    const { look } = yearOf(kid, y);
    const name = called(kid, same);
    const sum = sumOf(kid, y);
    return button('button.line', cells(name, [
      ['small', [whenText(kid, y), sentText(yearOf(kid, y))].filter(Boolean).join(', ')],
      look.length > 0 && ['small.minus', `살펴볼 것 ${look.length}가지`],
    ], sum ? comma(sum) : ''), () => (sum && kid.name ? make('sheet', { id: kid.id }) : go('kid', { id: kid.id })), { 'data-name': name });
  };
  const rows = ready.map(line);
  const find = data.kids.length > MANY && textInput('', { 'placeholder': '이름으로 찾기', 'aria-label': '이름으로 찾기', 'enterkeyhint': 'search', 'type': 'search' });
  find && find.addEventListener('input', () => {
    const word = find.value.replace(/\s/g, '');
    document.querySelectorAll('.t-list .line').forEach(el => (el.hidden = Boolean(word) && !el.dataset.name.includes(word)));
  });
  const others = rest.length > 0 && h('details.block.t-rest', h('summary', `${y}년에 낸 돈이나 이름이 없는 아이 ${rest.length}명`), h('div.list.t-list', [...rest].sort(byName).map(line)));
  return h('section.screen', h('h1.sr', { tabIndex: -1 }, '교육비납입증명서 목록'), moveOut(), alarm(),
    !hasShop(data.shop) && data.kids.length > 0 && h('div.notice.tip', h('p', '증명서 위쪽에 나올 학원 정보를 아직 적지 않았습니다. ', button('button', '적어 넣기', () => go('shop')))),
    h('div.block.list.t-list',
      yearNav(y),
      h('dl.total', h('dt', sent ? `증명서 ${ready.length}장 가운데` : '만들 증명서'), h('dd', sent ? `${sent}장 보냄` : `${ready.length}장`)),
      find && h('div.t-find', find),
      ready.length > 0 ? rows : h('p.t-none', `${y}년에 낸 돈을 적은 아이가 없습니다. 아래의 단추를 눌러 명단을 넣으세요.`),
      button('button.add', '＋ 아이 한 명 적기', write)),
    others,
    changes >= 10 && h('div.notice.tip.t-gap', h('p', filed
      ? `${korean(filed)}에 보관한 뒤 ${comma(changes)}번 더 적었습니다. 새로 보관해 두세요.`
      : '적은 것은 이 휴대폰에만 있습니다. 잃어버리지 않게 보관해 두세요.'), button('button.btn.line', '적은 것 보관하기', () => go('keep'))),
    h('div.more',
      link('학부모에게 보낼 말', '신청을 받을 때, 증명서를 보낼 때, 대상이 아닐 때', () => go('letters')),
      link('우리 학원', data.shop.number ? '' : '상호, 사업자등록번호, 도장이나 서명', () => go('shop')),
      link('빈 서식 뽑기', '손으로 적을 교육비납입증명서', () => go('blank')),
      link('적은 것 보관하기', '파일로 저장하기, 다시 불러오기, 되돌리기', () => go('keep')),
      link('쓰는 순서와 자주 묻는 것', '', () => jump(document.querySelector('.about'))),
      offer && link('쓰던 양식 그대로 만들기', '맞춤 제작입니다. 값은 무료로 알려 드립니다', () => offer.click()),
      comeBack()),
    h('div.dock', ready.length > 1
      ? h('div.acts', button('button.btn', `모두 한 파일로 ${ready.length}장`, () => make('all', {})), button('button.btn.line', '명단 넣기', begin))
      : button('button.btn', '명단 넣기', begin)));
}
