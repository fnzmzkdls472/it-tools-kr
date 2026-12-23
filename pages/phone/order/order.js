// 주문 하나: 적은 것을 보고, 손님에게 알리고, 드린 것과 받은 돈을 표시한다
import { korean, today } from '../core/day.js';
import { comma } from '../core/money.js';
import { back, button, go, h, refresh } from '../core/ui.js';
import { amount, bill, dayWord, isMobile, message, nameOf, qtyText, whenText } from './model.js';
import { gone, link, mine, screen, tell, won } from './parts.js';
import { dropOrder, edit, orderOf, store } from './state.js';

// 문자 앱을 여는 줄. 확인을 글로 담아 둔다. 누르면 보낸 것으로 적는다
export function byText(order, look, after = () => {}) {
  return isMobile(order.phone) && h(`${look}.on-phone`, {
    href: `sms:${order.phone.replace(/\D/g, '')}?&body=${encodeURIComponent(message(order, store.data.shop))}`,
    onclick() {
      edit(order.id, { told: today() }, 0);
      after();
    },
  }, '문자로 보내기');
}

export function order({ id }) {
  const one = orderOf(id);
  if (!one) {
    return gone();
  }
  const { total, left, priced, missing } = bill(one);
  const did = one.send ? '배달했습니다' : '드렸습니다';
  // 한 가지를 표시하고 다시 그린다. 되돌릴 수 있다
  const mark = (values, said) => () => {
    const undo = edit(id, values);
    refresh();
    tell(said, undo);
  };
  const paid = { got: total };
  const given = { given: today() };

  const tellHim = [
    h('h2', '손님에게 알리기'),
    one.told && h('p.small', `${korean(one.told)}에 보냈습니다. `, button('button', '안 보낸 것으로 하기', mark({ told: '' }, '안 보낸 것으로 했습니다.'))),
    h('div.acts',
      button(one.told ? 'button.btn.line' : 'button.btn', '확인 그림 보내기', () => go('sheet', { id })),
      byText(one, 'a.btn.line', () => setTimeout(refresh, 800))),
  ];
  const handOver = one.given
    ? [
        h('h2', one.send ? '배달' : '드린 것'),
        h('p.small', `${korean(one.given)}에 ${did}. `, button('button', '아직 안 드린 것으로 하기', mark({ given: '' }, '아직 안 드린 것으로 했습니다.'))),
        left > 0 && button('button.btn.line', `남은 돈 ${won(left)} 받음`, mark(paid, '돈을 다 받은 것으로 적었습니다.')),
      ]
    : [
        h('h2', one.send ? '배달하고 나서' : '드릴 때'),
        left > 0
          ? h('div.acts',
            button('button.btn', `남은 돈 ${won(left)} 받고 ${did}`, mark({ ...paid, ...given }, `돈을 받고 ${did}.`)),
            button('button.btn.line', '돈만 받음', mark(paid, '돈을 다 받은 것으로 적었습니다.')),
            button('button.btn.line', one.send ? '배달만 함' : '드리기만 함', mark(given, `${did}. 남은 돈은 ${won(left)}입니다.`)))
          : button('button.btn', did, mark(given, `${did}.`)),
      ];

  return screen([mine(nameOf(one)), h('small', '주문')], '',
    h('div.block.one',
      h('p.big', h('b', whenText(one)), h('small', dayWord(one.day, today()))),
      h('dl.facts', [
        one.send && ['배달', one.place ? mine(one.place) : '배달할 곳을 적지 않았습니다'],
        one.name && one.phone && ['전화', h('a', { href: `tel:${one.phone.replace(/[^\d+]/g, '')}` }, one.phone)],
        one.memo && ['부탁한 말', mine(one.memo)],
      ].filter(Boolean).flatMap(([label, value]) => [h('dt', label), h('dd', value)])),
      h('dl.four',
        one.items.flatMap(item => [h('dt', mine(item.name), ' ', h('small', mine(qtyText(item)))), h('dd', item.price === null ? '' : comma(amount(item)))]),
        one.fee > 0 && [h('dt', '배달비'), h('dd', comma(one.fee))],
        priced && [h('dt', '합계'), h('dd', comma(total))],
        one.got > 0 && [h('dt', '받은 돈'), h('dd', comma(one.got))],
        priced && [h('dt.due', left < 0 ? '더 받은 돈' : '남은 돈'), h('dd.due', left ? comma(Math.abs(left)) : '없음')]),
    ),
    priced && missing && h('p.small', '값을 적지 않은 품목은 합계에 없습니다.'),
    one.day <= today() || one.given ? [...handOver, ...tellHim] : [...tellHim, ...handOver],
    h('div.more',
      link('고치기', '', () => go('write', { id })),
      link('똑같이 새로 적기', '같은 손님이 또 주문했을 때 씁니다', () => go('write', { like: id }))),
    button('button.btn.line.del', '이 주문 지우기', () => {
      const undo = dropOrder(id);
      back();
      tell(`${nameOf(one)} 주문을 지웠습니다.`, undo);
    }));
}
