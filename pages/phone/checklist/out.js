// 점검표를 그려서 보여 주고 보낸다. 점검한 것이 든 표와, 종이에 뽑아 손으로 적을 빈 표
import { parts, today } from '../core/day.js';
import { papers, sending, zoomer } from '../core/out.js';
import { A4 } from '../core/paper.js';
import { fileName, save, send } from '../core/send.js';
import { back, button, choice, go, h, replace } from '../core/ui.js';
import { checkPaper } from './draw.js';
import { newId, runsOf, spanOf, spanText } from './model.js';
import { gone, link, mine, screen, tell } from './parts.js';
import { mover } from './past.js';
import { dropRuns, listOf, putList, setShop, store } from './state.js';

export const zoom = zoomer(screen);
const FEW = 3; // 여러 달 치를 뽑을 때는 앞에서 이만큼만 보인다
// one: { shop, foot, list, runs, span, blank }
export const paperView = (one, months = 1) => papers(JSON.stringify([one, months]), A4.w, p => ({ ...checkPaper(p, one, months), ...months > FEW && { few: FEW } }), `${one.list.name} ${one.span ? spanText(one.span) : ''}`.trim());

const three = [
  ['button.btn', 'PDF로 보내기', send, 'pdf'],
  ['button.btn.line', '그림으로 보내기', send, 'png'],
  ['button.btn.line', '휴대폰에 저장', save, 'pdf'],
];
const named = (...words) => fileName([store.data.shop, ...words].filter(Boolean).join(' '));
const nameless = () => !store.data.shop && h('div.notice.tip', h('p', '가게 이름이 없습니다. ', button('button', '적어 넣기', () => go('shop'))));

// list: 저장된 점검표의 id 나, 저장하지 않고 뽑기만 하는 점검표(from: 적다 만 것의 이름). dated: 빈 표에 날짜를 넣을지, months: 몇 달 치
export function paper({ list: given, from, span, blank, dated = true, months = 1 }) {
  const { data } = store;
  const saved = typeof given === 'string';
  const list = saved ? listOf(given) : given;
  if (!list) {
    return gone();
  }
  const now = today();
  const at = span ?? spanOf(list, now);
  const show = values => replace('paper', { list: given, from, span: at, blank, dated, months, ...values });
  const base = { shop: data.shop || given.shop || '', foot: data.foot, list };
  const title = [mine(list.name), h('small', blank ? '빈 표' : spanText(at))];

  if (blank) {
    const seldom = list.often === 'some';
    const [, m] = parts(at);
    const picture = paperView({ ...base, runs: [], span: dated ? at : '', blank }, dated && !seldom ? months : 1);
    return screen(title, '',
      h('div.block',
        choice('날짜', [[true, '넣기', list.often === 'day' ? '날마다 요일이 적히고, 쉬는 날은 빨갛습니다.' : '제목 옆에 언제 것인지 적힙니다.'], [false, '비우기', '아무 때나 뽑아 손으로 적습니다.']], dated, next => show({ dated: next })),
        dated && mover(at, months > 1 && !seldom ? `${months}달 치` : '', next => show({ span: next })),
        dated && !seldom && choice('얼마나', [[1, '한 달'], [3, '석 달'], [12, '열두 달']], months, next => show({ months: next }))),
      h('p.small', '그림을 누르면 크게 보입니다. PDF로 보내서 컴퓨터나 프린터에서 A4로 뽑으세요.'),
      picture,
      picture.count,
      !saved && h('div.more', link('종이 대신 휴대폰에서 점검하기', '이 점검표를 저장합니다. 눌러서 점검하면 표가 저절로 채워집니다', () => {
        const { shop, ...rest } = given;
        const undo = putList({ ...rest, id: newId() });
        shop && setShop(shop);
        store.setDraft(from, null);
        back(Number.POSITIVE_INFINITY);
        tell('점검표를 만들었습니다.', undo);
      })),
      sending(picture, named(list.name, list.place, '빈 표', dated && (months > 1 && !seldom ? `${at}부터 ${months}달` : seldom ? at : `${parts(at)[0]}-${m}`)), three));
  }

  const runs = runsOf(data, list.id, at);
  const head = h('div.block', mover(at, runs.length ? `${runs.length}번 점검` : '', next => show({ span: next })));
  if (!runs.length) {
    return screen(title, '', head, h('p.say', `${spanText(at)}에는 점검한 것이 없습니다.`), button('button.btn.line', '빈 표로 뽑기', () => show({ blank: true })));
  }
  const picture = paperView({ ...base, runs, span: at });
  return screen(title, '', nameless(), head,
    h('p.small', '그림을 누르면 크게 보입니다.'),
    picture,
    picture.count,
    at < spanOf(list, now) && h('details', h('summary', `${spanText(at)} 점검 지우기`),
      h('p.small', '적을 자리가 모자랄 때만 지우세요. 먼저 위의 표를 PDF로 저장하고, 열어서 다 있는지 보세요.'),
      button('button.btn.line.del', `점검 ${runs.length}번 지우기`, () => {
        const undo = dropRuns(runs.map(({ id }) => id));
        back();
        tell(`${spanText(at)}의 점검 ${runs.length}번을 지웠습니다.`, undo);
      })),
    sending(picture, named(list.name, list.place, at), three));
}
