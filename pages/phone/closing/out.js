// 하루 마감 그림과 한 달 모음표를 보여 주고 보낸다
import { clock, korean, moveMonth, parts, today } from '../core/day.js';
import { papers, sending, zoomer } from '../core/out.js';
import { fileName, save, send } from '../core/send.js';
import { back, button, go, h, replace } from '../core/ui.js';
import { WIDE, WIDTH, monthly, report } from './draw.js';
import { dayText, message, monthOf } from './model.js';
import { copyButton, gone, link, screen, tell } from './parts.js';
import { dayOf, dropDay, store } from './state.js';

export const dayPaper = (one, { shop, foot }) => papers(JSON.stringify(['day', one, shop, foot]), WIDTH, p => report(p, one, { shop, foot }), `${dayText(one.day)} 마감 정산표`);
export const monthPaper = (data, month, when) => papers(JSON.stringify(['month', monthOf(data, month).rows, data.shop, data.foot, data.ways, when]), WIDE, p => monthly(p, data, month, { when }), `${parts(month)[1]}월 마감 모음`);

export const zoom = zoomer(screen);

const nameTip = () => !store.data.shop && h('div.notice.tip', h('p', '가게 이름이 없습니다. ', button('button', '적어 넣기', () => go('shop'))));

export function sheet({ id }) {
  const one = dayOf(id);
  if (!one) {
    return gone();
  }
  const { data } = store;
  const picture = dayPaper(one, data);
  return screen([dayText(one.day), h('small', '마감 정산표')], '',
    nameTip(),
    h('p.small', '그림을 누르면 크게 보입니다. 보내기 전에 확인하세요.'),
    picture,
    copyButton('button.plain', '글로 복사하기', () => message(one, data.shop), '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.'),
    h('div.more',
      link('고치기', '', () => go('write', { id })),
      link('한 달 모음', `${parts(one.day)[1]}월 매출과 모자란 돈을 한 장에 모읍니다`, () => go('month', { month: one.day.slice(0, 7) }))),
    button('button.btn.line.del', '이 마감 지우기', () => {
      const undo = dropDay(id);
      back();
      tell(`${dayText(one.day)} 마감을 지웠습니다.`, undo);
    }),
    sending(picture, fileName(`${data.shop} 마감 ${korean(one.day)}`), [
      ['button.btn', '그림으로 보내기', send, 'png'],
      ['button.btn.line', '휴대폰에 저장', save, 'png'],
    ]));
}

export function month({ month }) {
  const { data } = store;
  const some = month && monthOf(data, month).rows.length;
  if (!some) {
    return gone();
  }
  const [y, m] = parts(month);
  const near = n => data.days.some(({ day }) => day.startsWith(moveMonth(month, n))) && link(`${parts(moveMonth(month, n))[1]}월 모음`, '', () => replace('month', { month: moveMonth(month, n) }));
  const picture = monthPaper(data, month, `${korean(today())} ${clock()}`);
  return screen([`${y}년 ${m}월`, h('small', '마감 모음')], '',
    nameTip(),
    picture,
    h('div.more', near(-1), near(1)),
    sending(picture, fileName(`${data.shop} 마감 모음 ${y}년 ${m}월`), [
      ['button.btn', 'A4 PDF로 보내기', send, 'pdf'],
      ['button.btn.line', '그림으로 보내기', send, 'png'],
      ['button.btn.line', '휴대폰에 저장', save, 'pdf'],
    ]));
}
