// 거래처 한 곳: 네 숫자와 날짜순 장부. 그리고 거래처 정보
import { korean, moveDay, moveMonth, parts, today, weekday } from '../core/day.js';
import { comma, read } from '../core/money.js';
import { back, button, field, go, h, numberInput } from '../core/ui.js';
import { unfinished } from './draft.js';
import { BIG, already, isPaid, lastTime } from './model.js';
import { autoField, autoSaved, dueWord, gone, link, mine, monthNav, monthWord, numberField, screen, tell } from './parts.js';
import { dropCustomer, month, reviveCustomer, store, sumOf, thisMonth } from './state.js';

export function customer({ who }) {
  const s = sumOf(who);
  if (!s) {
    return gone();
  }
  const { data } = store;
  const { name, first } = s.customer;
  const fresh = !first && !data.rows.some(row => row.who === who && row.day < s.from); // 이 도구에 적기 시작한 달
  const last = lastTime(data, who, today());

  // 월말 명세서는 다음 달 초에 쓰는 일이 많다. 열흘 동안은, 이번 달 납품이 아직 없으면 단추가 지난달 것을 만들고 있으면 줄을 따로 둔다.
  // 열흘이 지나면 납품이 없어도 이번 달 것을 만든다. 밀린 돈만 남은 곳에도 이번 달 명세서를 보내야 한다
  const make = when => go(data.me.name ? 'sheet' : 'ask', { who, month: when });
  const old = month() === thisMonth() && sumOf(who, moveMonth(month(), -1));
  const oldWord = old && `${parts(old.month)[1]}월 명세서 만들기`;
  const early = old && old.sales.length > 0 && today() <= moveDay(old.to, 10);
  const instead = early && !s.sales.length;
  const beside = early && !instead;

  const more = [
    ...unfinished(who).map(({ what, open }) => link(`적다 만 것: ${what}`, '아직 저장하지 않았습니다. 눌러서 이어 적으세요', open)),
    beside && link(oldWord, `${korean(old.from)}부터 ${korean(old.to)}까지 납품한 것을 모읍니다`, () => make(old.month)),
    last.some(row => !already(data, row, today())) && link('지난번과 똑같이 적기', `${last[0].day.slice(5)} ${weekday(last[0].day)}요일: ${last[0].item}${last.length > 1 ? ` 말고도 ${last.length - 1}가지` : ''}`, () => go('again', { who })),
    fresh && link('전에 못 받은 돈이 있나요?', '있으면 적어 두세요. 명세서에 함께 더해집니다', () => go('info', { who, owed: true })),
  ].filter(Boolean);

  return screen(mine(name), button('button', '거래처 정보', () => go('info', { who })),
    h('div.block', monthNav(), h('dl.four',
      h('dt', s.before < 0 ? '－ 전에 더 받은 돈' : '전에 못 받은 돈'), h('dd', comma(Math.abs(s.before))),
      h('dt', `＋ ${monthWord()} 합계`), h('dd', comma(s.total)),
      h('dt', `－ ${monthWord()}에 받은 돈`), h('dd', comma(s.paid)),
      s.late !== 0 && [h('dt', '－ 그 뒤에 받은 돈'), h('dd', comma(s.late))],
      h('dt.due', `＝ ${dueWord(s.due)}`), h('dd.due', comma(Math.abs(s.due))))),
    h('div.acts',
      button('button.btn', '납품 적기', () => go('sale', { who })),
      button('button.btn.line', '받은 돈 적기', () => go('paid', { who })),
      instead
        ? button('button.btn.line', oldWord, () => make(old.month))
        : button('button.btn.line', '명세서 만들기', () => make(month()))),
    more.length > 0 && h('div.more', more),
    ledger(s));
}

// 납품과 받은 돈을 날짜대로 늘어놓는다. 새 날짜가 위로 오고, 같은 날은 적은 순서대로다
function ledger(s) {
  const days = new Map();
  for (const row of [...s.sales, ...s.got].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0))) {
    days.set(row.day, [...days.get(row.day) ?? [], row]);
  }
  if (!days.size) {
    return h('p.small', `${monthWord()}에 적은 것이 없습니다.`);
  }
  const entry = row => (isPaid(row)
    ? button('button.entry.got', [
      h('b', '받은 돈'),
      h('b.won', `－${comma(row.got)}`),
      row.memo && h('small', mine(row.memo)),
    ], () => go('paid', { who: row.who, id: row.id }))
    : button('button.entry', [
      h('b', mine(row.item), ' ', row.spec && h('small', mine(row.spec))),
      h(row.total < 0 ? 'b.won.minus' : 'b.won', comma(row.total)),
      h('span.times', `${row.qty < 0 ? '반품 ' : ''}${comma(Math.abs(row.qty))} × ${comma(row.price)}${row.free && store.data.me.vat !== 'none' ? ', 면세' : ''}`),
      row.memo && h('small', mine(row.memo)),
    ], () => go('sale', { who: row.who, id: row.id })));
  return [
    h('p.small', '줄을 누르면 고치거나 지울 수 있습니다.'),
    h('div.block.book', [...days].map(([day, rows]) => h('section', h('h2', h('b', day.slice(5)), h('small', weekday(day))), h('div', rows.map(entry))))),
  ];
}

export function info({ who, owed }) {
  const find = data => data.customers.find(c => c.id === who);
  const customer = find(store.data);
  if (!customer) {
    return gone();
  }
  const text = (label, key, props) => autoField(label, key, find, props);
  const put = (key, value) => store.change((data) => {
    find(data)[key] = value;
  }, 0);

  const before = { ...customer }; // 이 화면을 열 때의 값. 못 쓸 것을 적으면 이것으로 되돌려 둔다
  const name = text('이름', 'name');
  name.input.addEventListener('input', () => {
    if (!name.input.value.trim()) {
      put('name', before.name);
      name.say('이름은 비워 둘 수 없습니다.', true);
    }
  });

  const first = field('처음 못 받은 돈', numberInput(before.first ? comma(before.first) : '', { 'data-focus': owed ? '' : undefined }), { hint: '이 도구에 적기 전부터 못 받은 돈입니다. 없으면 비워 두세요.' });
  first.input.addEventListener('input', () => {
    const n = read(first.input.value);
    const wrong = Number.isNaN(n) ? '숫자로 적으세요. 예: 186000 또는 18만원' : Math.abs(n) >= BIG ? '금액이 너무 큽니다. 다시 보세요.' : '';
    put('first', wrong ? before.first : Math.round(n ?? 0));
    if (wrong) {
      first.say(wrong, true);
    }
  });

  const remove = () => {
    const now = find(store.data);
    const lines = store.data.rows.filter(row => row.who === who).length;
    const at = dropCustomer(who);
    tell(`${now.name} 지웠습니다.${lines ? ` 적은 것 ${lines}줄도 함께 지웠습니다.` : ''}`, () => reviveCustomer(at), true);
    back(Number.POSITIVE_INFINITY);
  };

  const view = screen('거래처 정보', '',
    autoSaved(),
    h('div.block', name, first),
    h('p.say', '아래는 명세서의 받는 곳에 나옵니다. 비워 두면 빠집니다.'),
    h('div.block',
      text('대표자', 'owner'),
      numberField(find),
      text('주소', 'address'),
      text('업태', 'trade'),
      text('종목', 'goods'),
      text('전화', 'phone', { type: 'tel' })),
    button('button.btn.line.del', '이 거래처 지우기', remove));
  view.leave = () => first.classList.contains('wrong') && tell('처음 못 받은 돈은 저장하지 않았습니다. 숫자로 적어 주세요.');
  return view;
}
