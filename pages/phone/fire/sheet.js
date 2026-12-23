// 다 적은 점검표를 보여 주고, 서명하고, 보낸다. 종이에 적을 빈 양식도 여기서 뽑는다
import { full, today } from '../core/day.js';
import { papers, sending, zoomer } from '../core/out.js';
import { A4 } from '../core/paper.js';
import { fileName, save, send } from '../core/send.js';
import { signing } from '../core/signing.js';
import { back, button, choice, go, h, replace } from '../core/ui.js';
import { firePaper } from './draw.js';
import { empty, hasShop, keepUntil, quarterOf, quarterText, sameShop, unseen } from './model.js';
import { gone, mine, screen, tell } from './parts.js';
import { dropSheet, putSheet, sheetOf, store } from './state.js';

export const zoom = zoomer(screen);
// one: { shop, foot, sheet }
export const paperView = one => papers(JSON.stringify(one), A4.w, p => firePaper(p, one), '안전시설등 세부점검표');

const three = [
  ['button.btn', 'PDF로 보내기', send, 'pdf'],
  ['button.btn.line', '그림으로 보내기', send, 'png'],
  ['button.btn.line', '휴대폰에 저장', save, 'pdf'],
];
const named = (shop, ...words) => fileName([shop.name, '안전시설등 세부점검표', ...words].filter(Boolean).join(' '));

export function sheet({ id }) {
  const one = sheetOf(id);
  if (!one) {
    return gone();
  }
  const { shop, foot } = store.data;
  const signed = Boolean(one.ink);
  const left = unseen(one).length;
  const lately = quarterOf(one.day) === quarterOf(today()); // 지난 분기 것은 그때 그대로 두는 것이 맞아서, 바꾸라고 권하지 않는다
  const picture = paperView({ shop: one.shop, foot, sheet: one });
  const swap = () => {
    const undo = putSheet({ ...one, shop: { ...shop }, ink: null });
    replace('sheet', { id });
    tell(signed ? '바꿨습니다. 서명은 다시 하세요.' : '바꿨습니다.', undo);
  };
  return screen(['세부점검표', h('small', quarterText(quarterOf(one.day)))], '',
    !hasShop(one.shop) && !hasShop(shop)
      ? h('div.notice.tip', h('p', '가게 정보가 없습니다. ', button('button', '적어 넣기', () => go('shop'))))
      : lately && !sameShop(one.shop, shop) && h('div.notice.tip', h('p', '가게 정보를 고치셨습니다. 이 점검표에는 전에 적은 것이 나옵니다. ', button('button', '지금 것으로 바꾸기', swap))),
    left > 0 && h('div.notice.tip', h('p', `안 본 것이 ${left}개 있습니다. `, lately && button('button', '마저 점검하기', () => go('check', { id })))),
    !signed && h('p.say', '점검한 사람이 서명하면 끝입니다. 종이에 뽑아서 해도 됩니다.'),
    h('div.acts',
      button(signed ? 'button.btn.line' : 'button.btn', signed ? '서명 다시 하기' : '서명하기', () => go('sign', { id })),
      button('button.btn.line', '고치기', () => go('check', { id }))),
    h('p.small.gap', '그림을 누르면 크게 보입니다.'),
    picture,
    picture.count,
    h('p.small', `법에 1년 동안 보관하라고 되어 있습니다. ${full(keepUntil(one.day))}까지 두세요. 휴대폰을 잃어버릴 수 있으니 PDF로도 저장해 두세요.`),
    button('button.btn.line.del', '이 점검표 지우기', () => {
      const undo = dropSheet(id);
      back();
      tell('지웠습니다.', undo);
    }),
    sending(picture, named(one.shop, one.day), three));
}

export function sign({ id }) {
  const one = sheetOf(id);
  if (!one) {
    return gone();
  }
  return signing([
    h('p.signer', h('b', mine(one.who))),
    h('p', `${full(one.day)}에 안전시설등을 점검했습니다.`),
  ], one.ink, ink => putSheet({ ...one, ink }));
}

// 뽑아서 손으로 적을 빈 양식. 가게 정보는 넣을 수도, 비울 수도 있다
export function blank({ bare }) {
  const { data } = store;
  const some = hasShop(data.shop);
  const shop = some && !bare ? data.shop : empty().shop;
  const picture = paperView({ shop, foot: data.foot, sheet: { day: '', who: '', marks: {}, fixes: {}, until: '', ink: null } });
  return screen('빈 양식', '',
    some
      ? h('div.block', choice('가게 정보', [[false, '넣기'], [true, '비우기']], Boolean(bare), next => replace('blank', { bare: next })))
      : h('div.notice.tip', h('p', '가게 이름과 주소를 적어 두면 넣어서 뽑습니다. ', button('button', '적어 넣기', () => go('shop')))),
    h('p.small.gap', '그림을 누르면 크게 보입니다. PDF로 보내서 컴퓨터나 프린터에서 A4로 뽑으세요.'),
    picture,
    sending(picture, named(shop, '빈 양식'), three));
}
