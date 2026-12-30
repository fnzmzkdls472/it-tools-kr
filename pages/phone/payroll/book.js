// 한 달 급여대장을 보여 주고, PDF 와 그림과 엑셀로 보낸다
import { full, today } from '../core/day.js';
import { FLAT } from '../core/bind.js';
import { excel, papers, sending } from '../core/out.js';
import { fileName, save, send } from '../core/send.js';
import { button, go, h } from '../core/ui.js';
import { ledger } from './ledger.js';
import { working } from './model.js';
import { monthText, nameOf, screen } from './parts.js';
import { month, store } from './state.js';
import { workbook } from './table.js';

export const bookView = (data, when, made) => papers(JSON.stringify(['book', when, made, data.shop, data.foot, data.payday, data.rules, working(data, when), data.months[when]]), FLAT.w, p => ({ ...ledger(p, data, when, made), small: true }), `${monthText(when)} 급여대장`);

export function book() {
  const { data } = store;
  const when = month();
  const title = `${nameOf(when)} 급여대장`;
  if (!working(data, when).length) {
    return screen(title, '', h('p.say', `${nameOf(when)}에 다닌 분이 없습니다.`));
  }
  const made = full(today());
  const name = fileName([`${monthText(when)} 급여대장`, data.shop].filter(Boolean).join(' '));
  const picture = bookView(data, when, made);
  return screen(title, '',
    !data.shop && h('div.notice.tip', h('p', '가게 이름이 없습니다. ', button('button', '적어 넣기', () => go('shop')))),
    h('p.small', '그림을 누르면 크게 보입니다. 눕힌 A4라서 휴대폰에서는 작게 보입니다.'),
    picture,
    h('h2', '세무사나 회사에 보낼 때'),
    h('p.small', '엑셀에는 날마다 일한 시간도 들어 있습니다. 주민등록번호는 적지 않았으니 물으면 따로 알려 주세요.'),
    excel(name, () => workbook(data, when, made)),
    h('p.small', '직접 신고하면 홈택스에 적을 숫자를 따로 보여 드립니다. ', button('button', '신고할 때 적을 것', () => go('reports'))),
    h('div.notice', h('p', h('b', '직원에게는 보내지 마세요. '), '모든 분의 급여가 들어 있습니다. 급여대장은 3년 동안 보관해야 합니다.')),
    sending(picture, name, [
      ['button.btn', 'PDF로 보내기', send, 'pdf'],
      ['button.btn.line', '그림으로 보내기', send, 'png'],
      ['button.btn.line', '휴대폰에 저장', save, 'pdf'],
    ]));
}
