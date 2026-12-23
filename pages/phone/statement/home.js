// 첫 화면: 처음 온 사람에게는 예시를, 적은 것이 있는 사람에게는 거래처 목록을 보여 준다
import { korean, today } from '../core/day.js';
import { beforeWriting } from '../core/local.js';
import { comma } from '../core/money.js';
import { button, choice, forget, form, go, h, jump, replace } from '../core/ui.js';
import { example } from './example.js';
import { newCustomer, sums } from './model.js';
import { papers } from './out.js';
import { alarm, comeBack, dueWord, link, mine, monthNav, monthWord, moveOut, nameField, screen, won } from './parts.js';
import { inOrder, month, store, thisMonth } from './state.js';

export function home() {
  const used = store.data.customers.length > 0;
  const { classList } = document.documentElement;
  if (used !== classList.contains('used')) {
    classList.toggle('used');
    forget(); // 예시와 목록은 딴 화면이라, 보던 자리로 돌아가면 엉뚱한 글이 나온다
  }
  return used ? list() : landing();
}

function landing() {
  const all = sums(example, example.month);
  const picture = h('div');
  const draw = (who) => {
    const s = all.get(who);
    picture.replaceChildren(h('p.owed', '지금 받을 돈 ', h('b', won(s.due))), papers(s, example.me, true));
  };
  draw('0');
  return h('section.screen', moveOut(), alarm(),
    store.broken && h('div.notice',
      h('p', h('b', '적어 둔 것이 망가져서 읽지 못했습니다. '), '보관해 둔 것이 있으면 불러오세요. 망가진 글도 버리지 않고 남겨 두었습니다.'),
      button('button.btn.line', '보관해 둔 것 불러오기', () => go('keep'))),
    h('div.block.example', choice('예시입니다. 거래처를 눌러 보세요', example.customers.map(c => [c.id, c.name]), '0', draw)),
    picture,
    h('p.small', '이름과 번호, 금액은 지어낸 것입니다. 그림을 누르면 크게 보입니다.'),
    button('button.btn', '바로 시작하기', () => go('name')),
    h('div.more', link('전에 쓰던 자료 불러오기', '보관해 둔 파일이나 복사한 글을 다시 넣습니다', () => go('keep'))),
    h('p.small', '전에 적은 것이 보이지 않으면, 그때 쓴 브라우저(크롬, 삼성 인터넷, 사파리)에서 다시 여세요.'));
}

function list() {
  const { data, changes, filed } = store;
  const offer = document.querySelector('.about a[href="/custom"]'); // 맞춤 제작을 받을 때만 쪽에 있다
  const now = month();
  const all = inOrder(now);
  const due = all.reduce((sum, s) => sum + Math.max(0, s.due), 0);
  const wrote = now === thisMonth() ? data.rows.filter(row => row.day === today()).map(row => row.who) : [];

  const line = (s) => {
    const { id, name, sent } = s.customer;
    const mark = sent[now];
    const done = [
      mark && `${mark.day.slice(5)}\u00A0${mark.saved ? '저장' : '보냄'}`,
      wrote.includes(id) && '오늘\u00A0적음',
    ].filter(Boolean).join(', ');
    return button('button.line', [
      h('span.buyer', mine(name), done && h('small', done)),
      h('span.sums', h('span', comma(s.total)), s.due < 0 ? h('b.over', `더 받음 ${comma(-s.due)}`) : h('b', comma(s.due))),
    ], () => go('customer', { who: id }), {
      'aria-label': [name, `${monthWord()} ${won(s.total)}`, `${dueWord(s.due)} ${won(Math.abs(s.due))}`, done].filter(Boolean).join(', '),
    });
  };

  return h('section.screen', h('h1.sr', { tabIndex: -1 }, '거래처 목록'), moveOut(), alarm(),
    h('div.block.list',
      monthNav(),
      h('dl.total', h('dt', dueWord(0)), h('dd', won(due))),
      h('p.line.head', { 'aria-hidden': 'true' }, h('span.buyer', '거래처'), h('span.sums', h('span', monthWord()), h('span', '받을 돈'))),
      all.map(line),
      button('button.add', '＋ 거래처 더하기', () => go('name'))),
    changes >= 30 && h('div.notice.tip', h('p', filed
      ? `${korean(filed)}에 보관한 뒤 ${changes}번 더 적었습니다. 새로 보관해 두세요.`
      : '적은 것은 이 휴대폰에만 있습니다. 잃어버리지 않게 보관해 두세요.'), button('button.btn.line', '적은 것 보관하기', () => go('keep'))),
    h('div.more',
      link('내 정보', data.me.number ? '' : '등록번호, 입금 계좌, 도장을 넣을 수 있습니다', () => go('me')),
      link('적은 것 보관하기', '파일로 저장하기, 다시 불러오기, 되돌리기', () => go('keep')),
      link('쓰는 순서와 자주 묻는 것', '', () => jump(document.querySelector('.about'))),
      offer && link('쓰던 양식 그대로 만들기', '맞춤 제작입니다. 값은 무료로 알려 드립니다', () => offer.click()),
      comeBack()));
}

// 거래처 더하기. 이름 하나만 묻고, 바로 납품을 적으러 간다
export function name() {
  const first = store.data.customers.length === 0;
  const row = nameField('거래처', 'name');
  const save = () => {
    const name = row.input.value.trim();
    if (!name) {
      return row.say('거래처 이름을 적으세요. 예: 가나카페', true);
    }
    if (store.data.customers.some(c => c.name === name)) {
      return row.say('이미 있는 이름입니다. 목록에서 고르거나, 지점 이름을 붙여 적으세요.', true);
    }
    const customer = newCustomer(name);
    store.change(data => data.customers.push(customer));
    store.setDraft('name', null);
    replace('customer', { who: customer.id });
    go('sale', { who: customer.id });
  };
  return screen('거래처 더하기', '', first && [moveOut(), beforeWriting()],
    form(save,
      h('p.say', first ? '어디에 납품하셨나요?' : '새 거래처의 이름을 적으세요.'),
      h('div.block', row),
      h('p.small', '이름만 적으면 됩니다. 등록번호나 주소는 나중에 적어도 됩니다.'),
      h('button.btn', { type: 'submit' }, '다음')));
}
