// 증명서 한 장을 보여 주고 보낸다. 손으로 적을 빈 서식도 여기서 뽑는다
import { full, today } from '../core/day.js';
import { papers, sending, zoomer } from '../core/out.js';
import { A4 } from '../core/paper.js';
import { fileName, save, send } from '../core/send.js';
import { button, choice, dayField, go, h, replace, setShared, shared } from '../core/ui.js';
import { loadImage } from '../statement/seal.js';
import { oneOf, pageOf } from './draw.js';
import { handingOver } from './letters.js';
import { empty, hasShop, split, sumOf, twins, yearOf } from './model.js';
import { called, copyButton, doing, gone, link, screen, sentText, won } from './parts.js';
import { kidOf, lastYear, markSent, store, year } from './state.js';

export const zoom = zoomer(screen);
export const PAPER = '교육비납입증명서';

// 도장 사진은 그리기 전에 열어 둔다. 그림이 망가졌어도 증명서는 나가야 한다
export const stampOf = ({ seal, photo }) => (seal === 'photo' && photo ? loadImage(photo).catch(() => null) : null);
export const paperView = (one, data) => papers(JSON.stringify([one, data?.seal === 'photo' && data.photo.length]), A4.w, async () => pageOf(one, data && await stampOf(data)), PAPER);

const three = [
  ['button.btn', 'PDF로 보내기', send, 'pdf'],
  ['button.btn.line', '그림으로 보내기', send, 'png'],
  ['button.btn.line', '휴대폰에 저장', save, 'pdf'],
];
const plenty = 3e6;

// 증명서에 적을 날. 고른 날은 이 창에서만 기억한다
export const dayOf = () => (shared.on === today() && shared.day) || today();

// 아직 보내지 않은 다음 아이. 목록 순서대로 돌아간다
function nextOne(id, y) {
  const [ready] = split(store.data.kids, y);
  const at = ready.findIndex(kid => kid.id === id);
  return [...ready.slice(at + 1), ...ready.slice(0, Math.max(0, at))].find(kid => !yearOf(kid, y).sent);
}

export function sheet({ id }) {
  const kid = kidOf(id);
  if (!kid) {
    return gone();
  }
  const { data } = store;
  const y = year();
  const day = dayOf();
  const same = twins(data.kids);
  const { sent, saved, look } = yearOf(kid, y);
  const picture = paperView(oneOf(data, kid, y, day), data);
  const more = h('div', { role: 'status' });
  const after = (only) => {
    if (!only || !yearOf(kidOf(id), y).sent) {
      markSent([id], y, { day: today(), saved: only });
    }
    const next = nextOne(id, y);
    more.replaceChildren(next ? button('button', `다음 아이: ${called(next, same)}`, () => replace('sheet', { id: next.id })) : h('p', '증명서를 모두 보냈거나 저장했습니다.'));
  };
  const when = dayField('적는 날', day, { hint: '증명서에 적히는 날입니다.' });
  when.input.addEventListener('change', () => {
    setShared({ day: when.input.value === today() ? '' : when.input.value, on: today() });
    replace('sheet', { id });
  });
  const dock = sending(picture, fileName(`${y}년 ${PAPER} ${called(kid, same)}`), three, { done: after });
  dock.prepend(more);
  return screen(doing(called(kid, same), `${y}년 ${PAPER}`), '',
    !hasShop(data.shop) && h('div.notice', h('p', '증명서 위쪽에 들어갈 상호와 사업자등록번호가 없습니다. ', button('button', '적어 넣기', () => go('shop')))),
    look.length > 0 && h('div.notice', h('p', '명단을 읽을 때 헷갈린 것이 남아 있습니다. ', button('button', '보고 고치기', () => go('kid', { id })))),
    y === lastYear() && day < `${y}-12-31` && h('div.notice.tip', h('p', `아직 ${y}년이 다 가지 않았습니다. 이 증명서를 보낸 다음에 돈을 더 받으면, 고쳐서 다시 보내 주세요.`)),
    sumOf(kid, y) > plenty && h('p.small', `공제는 한 아이에 한 해 ${won(plenty)}까지입니다. 증명서에는 낸 돈을 모두 적습니다.`),
    h('p.small', sent ? `${sentText({ sent, saved })}. ` : '', '신청인의 주민등록번호와 주소, 서명은 학부모가 직접 적는 자리라서 비워 두었습니다. 그림을 누르면 크게 보입니다.'),
    picture,
    data.seal === '' && h('p.small', '확인자 자리에 도장을 찍거나 서명해야 합니다. ', button('button', '도장이나 서명 넣어 두기', () => go('shop'))),
    copyButton('button.btn.line', '함께 보낼 말 복사하기', () => handingOver(data, y, kid.name), '복사했습니다. 증명서를 보낸 다음 이어서 붙여 넣으세요.'),
    h('details.t-more', h('summary', `적는 날 바꾸기 (${full(day)})`), h('div.block', when)),
    h('div.more',
      link('이 아이 고치기', '이름, 수강료, 낸 달', () => go('kid', { id })),
      link('우리 학원', '상호, 사업자등록번호, 도장이나 서명', () => go('shop'))),
    dock);
}

// 뽑아서 손으로 적을 빈 서식. 학원 정보는 넣을 수도, 비울 수도 있다
export function blank({ bare }) {
  const { data } = store;
  const some = hasShop(data.shop);
  const full = some && !bare;
  const one = oneOf({ ...empty(), foot: data.foot, ...(full ? { shop: data.shop } : {}) }, { name: '', parent: '', relation: '', years: {} }, year(), '');
  const picture = paperView(one);
  return screen('빈 서식', '',
    some
      ? h('div.block', choice('학원 정보', [[false, '넣기'], [true, '비우기']], Boolean(bare), next => replace('blank', { bare: next })))
      : h('div.notice.tip', h('p', '상호와 사업자등록번호를 적어 두면 넣어서 뽑습니다. ', button('button', '적어 넣기', () => go('shop')))),
    h('p.small', '그림을 누르면 크게 보입니다. PDF로 보내서 A4로 뽑으세요.'),
    picture,
    sending(picture, fileName([PAPER, '빈 서식', full && data.shop.name].filter(Boolean).join(' ')), three));
}
