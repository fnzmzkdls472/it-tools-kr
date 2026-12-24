// 첫 화면: 처음 온 사람에게는 예시를, 적은 것이 있는 사람에게는 보낼 주문을 보여 준다
import { korean } from '../core/day.js';
import { comma } from '../core/money.js';
import { button, choice, forget, go, h, jump } from '../core/ui.js';
import { LETTERS, PRODUCTS } from './example.js';
import { gather } from './gather.js';
import { fromReading, isBlank, isUnsure, toPack } from './model.js';
import { alarm, card, comeBack, head, line, link, mine, moveOut } from './parts.js';
import { store, waiting } from './state.js';

const MOST = 100; // 한 번에 보일 줄
export const begin = () => go('paste');

export function home() {
  // '글 없이 직접 적기'를 눌렀다가 그냥 나온 것은 버린다. 그것밖에 없었으면 처음 온 사람의 화면으로 돌아간다
  store.data.orders.some(isBlank) && store.change((now) => {
    const count = now.orders.length;
    now.orders = now.orders.filter(x => !isBlank(x));
    now.made = !now.orders.length && now.made.count === count ? { day: '', count: 0 } : now.made;
  }, 0);
  const { orders, made, shop } = store.data;
  const used = orders.length > 0 || made.count > 0 || shop.products.length > 0;
  const { classList } = document.documentElement;
  if (used !== classList.contains('used')) {
    classList.toggle('used');
    forget(); // 예시와 목록은 딴 화면이라, 보던 자리로 돌아가면 엉뚱한 글이 나온다
  }
  return used ? board() : landing();
}

function landing() {
  const letter = h('p.p-raw');
  const read = h('div.p-cards');
  const draw = (what) => {
    letter.replaceChildren(mine(LETTERS[what]));
    read.replaceChildren(...gather(LETTERS[what], { products: PRODUCTS }).orders.map(x => card(fromReading(x))));
  };
  draw('one');
  return h('section.screen', moveOut(), alarm(),
    store.broken && h('div.notice',
      h('p', h('b', '적어 둔 것이 망가져서 읽지 못했습니다. '), '보관해 둔 것이 있으면 불러오세요. 망가진 글도 버리지 않고 남겨 두었습니다.'),
      button('button.btn.line', '보관해 둔 것 불러오기', () => go('keep'))),
    h('div.block.example', choice('예시입니다. 눌러 보세요', [['one', '문자 한 통'], ['gift', '두 곳에 선물'], ['chat', '카톡 대화']], 'one', draw), letter),
    h('p.p-down', '이렇게 나누어 적습니다'),
    read,
    h('p.small', '이름과 번호는 지어낸 것입니다.'),
    button('button.btn', '주문 글 넣어 보기', begin),
    h('div.more',
      link('손님에게 보낼 주문 양식', '이 글을 보내고 채워 달라고 하면 빠지는 것이 줄어듭니다', () => go('ask')),
      link('전에 쓰던 자료 불러오기', '보관해 둔 파일이나 복사한 글을 다시 넣습니다', () => go('keep'))),
    h('p.small', '전에 적은 것이 보이지 않으면, 그때 쓴 브라우저(크롬, 삼성 인터넷, 사파리)에서 다시 여세요.'));
}

// 줄이 많으면 앞의 것만 보이고, 누르면 다 보인다
export function lines(list) {
  const rest = list.slice(MOST);
  const more = rest.length > 0 && button('button.p-rest', `나머지 ${comma(rest.length)}건 보기`, () => more.replaceWith(...rest.map(line)));
  return [...list.slice(0, MOST).map(line), more];
}

function board() {
  const { data: { orders, shop }, changes, filed } = store;
  const open = waiting().reverse(); // 방금 넣은 것이 위로 온다
  const [unsure, ready] = [open.filter(isUnsure), open.filter(x => !isUnsure(x))];
  const sent = orders.filter(x => x.sent);
  const [untold, untracked] = [sent.filter(x => x.track && !x.told), sent.filter(x => !x.track)];
  const pack = toPack(open);
  const offer = document.querySelector('.about a[href="/custom"]'); // 맞춤 제작을 받을 때만 쪽에 있다
  return h('section.screen', h('h1.sr', { tabIndex: -1 }, '택배 주문 목록'), moveOut(), alarm(),
    unsure.length > 0 && h('div.block.p-lines.p-look', head('살펴볼 주문', unsure.length, '눌러서 고치거나 맞는지 확인해 주세요'), ...lines(unsure)),
    h('div.block.p-lines', ready.length || !unsure.length
      ? [head('보낼 주문', ready.length), ...ready.length ? lines(ready) : [h('p.p-none', '보낼 주문이 없습니다. 아래의 단추를 눌러 주문 글을 넣으세요.')]]
      : [head('보낼 주문', 0, '살펴볼 주문을 확인하면 여기로 옵니다')]),
    pack.length > 0 && open.length > 1 && h('details.block.p-pack', h('summary', '포장할 것'), h('dl.four', pack.flatMap(({ name, qty }) => [h('dt', mine(name)), h('dd', `${comma(qty)}개`)]))),
    changes >= 30 && h('div.notice.tip', h('p', filed
      ? `${korean(filed)}에 보관한 뒤 ${comma(changes)}번 더 적었습니다. 새로 보관해 두세요.`
      : '적은 것은 이 휴대폰에만 있습니다. 잃어버리지 않게 보관해 두세요.'), button('button.btn.line', '적은 것 보관하기', () => go('keep'))),
    h('div.more',
      untold.length > 0 && link('송장번호를 알릴 분', `${comma(untold.length)}분에게 아직 알리지 않았습니다`, () => go('tell')),
      sent.length > 0 && link('송장번호 넣기', untracked.length ? `번호가 없는 주문이 ${comma(untracked.length)}건 있습니다` : '택배사에서 받은 파일이나 글로 넣습니다', () => go('tracks')),
      link('보낸 주문과 찾기', '이름이나 번호로 찾고, 오래된 것을 지웁니다', () => go('sent')),
      link('손님에게 보낼 주문 양식', '이 글을 보내고 채워 달라고 하면 빠지는 것이 줄어듭니다', () => go('ask')),
      link('우리 가게와 상품', shop.products.length ? `상품 ${comma(shop.products.length)}가지, 보내는 분, 택배사` : '상품을 적어 두면 ‘5키로 두 개’만 와도 알아봅니다', () => go('shop')),
      link('적은 것 보관하기', '파일로 저장하기, 다시 불러오기, 되돌리기', () => go('keep')),
      link('쓰는 순서와 자주 묻는 것', '', () => jump(document.querySelector('.about'))),
      offer && link('쓰던 양식 그대로 만들기', '맞춤 제작입니다. 값은 무료로 알려 드립니다', () => offer.click()),
      comeBack()),
    h('div.dock', ready.length
      ? h('div.acts', button('button.btn', '주문 글 넣기', begin), button('button.btn.line', `택배로 보내기 ${comma(ready.length)}건`, () => go('sheet')))
      : button('button.btn', '주문 글 넣기', begin)));
}
