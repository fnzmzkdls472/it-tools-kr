// 한 분의 명세서를 보여 주고 보낸다. 다 보냈으면 다음 분으로 넘어간다
import { today } from '../core/day.js';
import { papers, sending, zoomer } from '../core/out.js';
import { A4 } from '../core/paper.js';
import { fileName, save, send } from '../core/send.js';
import { button, finish, go, h } from '../core/ui.js';
import { pagesOf } from '../../payslip/draw.js';
import { letterOf, slipOf } from '../../wage/words.js';
import { entryOf, isIn, reckon, working } from './model.js';
import { called, copyButton, doing, doneText, gone, monthText, nameOf, screen, won } from './parts.js';
import { settleTip } from './settle.js';
import { month, personOf, store, write } from './state.js';

export const zoom = zoomer(screen);
export const paperName = ({ kind }) => (kind === 'free' ? '지급내역서' : '임금명세서'); // 프리랜서에게 주는 것은 임금명세서가 아니다

// 명세서 한 장에 적을 것(payslip/draw.js 의 모양)
export function paperOf(data, person, when, example = false) {
  const now = reckon(data, person, when);
  return { ...slipOf(now, { name: person.name, shop: data.shop, payday: now.payday, foot: data.foot && '/phone/payroll', example }), called: paperName(now) };
}
export function paperView(one) {
  return papers(JSON.stringify(one), A4.w, p => ({
    height: Number.POSITIVE_INFINITY,
    small: true,
    pages: pagesOf(p, one).map((_, i) => brush => pagesOf(brush, one)[i]()),
  }), `${one.facts[0][1]} 님의 ${monthText(one.month)} ${one.called}. 실지급액 ${won(one.net)}`);
}

// 아직 명세서를 보내지 않은 다음 분. 목록 순서대로 돌아간다
function nextOne(id, when) {
  const rows = working(store.data, when);
  const at = rows.findIndex(one => one.id === id);
  return [...rows.slice(at + 1), ...rows.slice(0, Math.max(0, at))].find(one => one.name && !entryOf(store.data, one.id, when).sent && reckon(store.data, one, when).gross > 0);
}

export function slip({ id }) {
  const one = personOf(id);
  const when = month();
  if (!one || !isIn(one, when)) {
    return gone();
  }
  const { data } = store;
  const paper = paperOf(data, one, when);
  const title = doing(called(one), `${nameOf(when)} ${paper.called}`);
  if (!paper.gross) {
    return screen(title, '', h('p.say', `${nameOf(when)}에 적은 급여가 없습니다. 달력에서 일한 날을 먼저 적으세요.`));
  }
  const picture = paperView(paper);
  const { sent } = entryOf(data, id, when);
  const tip = settleTip(one, when);
  const more = h('div', { role: 'status' });
  const after = (only) => {
    const { sent: old } = entryOf(store.data, id, when);
    if (!only || !old || old.won !== paper.net) { // 이미 보낸 것을 휴대폰에 한 번 더 저장해도 보낸 것은 그대로다
      write(id, when, { sent: { at: today(), won: paper.net, ...(only && { saved: true }) } }, 1);
    }
    const next = nextOne(id, when);
    more.replaceChildren(next
      ? button('button', `다음 분: ${called(next)}`, () => finish('who', { id: next.id }, () => go('sheet', { id: next.id }), 2)) // 뒤로 가면 그분의 달력이 나온다
      : h('p', '명세서를 모두 보냈거나 저장했습니다.'));
  };
  const dock = sending(picture, fileName(`${monthText(when)} ${paper.called} ${called(one)}`), [
    ['button.btn', 'PDF로 보내기', send, 'pdf'],
    ['button.btn.line', '그림으로 보내기', send, 'png'],
    ['button.btn.line', '휴대폰에 저장', save, 'pdf'],
  ], { done: after });
  dock.prepend(more);
  return screen(title, '',
    !one.name && h('div.notice', h('p', '이름이 없습니다. ', button('button', '적어 넣기', () => go('person', { id })))),
    !data.shop && h('div.notice', h('p', '맨 위에 들어갈 가게 이름이 없습니다. ', button('button', '적어 넣기', () => go('shop')))),
    tip && h('div.notice.tip', h('p', tip)),
    paper.net < 0 && h('p.notice', '뺄 돈이 급여보다 많습니다. 달력으로 돌아가 뺄 돈을 확인하세요.'),
    sent && sent.won !== paper.net && h('p.notice.tip', `${doneText(paper.called, sent)}. 그 뒤에 금액이 달라졌으니(그때 ${won(sent.won)}) 다시 보내세요.`),
    h('p.small', sent && sent.won === paper.net && `${doneText(paper.called, sent)}. `, '그림을 누르면 크게 보입니다. 보내기 전에 확인하세요.'),
    picture,
    copyButton('button.btn.line', '글로 복사하기', () => letterOf(paper), '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.'),
    dock);
}
