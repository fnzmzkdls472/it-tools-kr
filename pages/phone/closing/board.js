// 적은 마감들. 달마다 모아, 새것부터 보인다
import { korean, moveMonth, parts, today, weekday } from '../core/day.js';
import { isRed } from '../core/holidays.js';
import { comma } from '../core/money.js';
import { button, go, h, jump, refresh } from '../core/ui.js';
import { dayText, gapText, gapWord, monthOf, won } from './model.js';
import { alarm, comeBack, link, mine, moveOut } from './parts.js';
import { store } from './state.js';

let month = ''; // 보고 있는 달. 비어 있으면 이번 달
export const thisMonth = () => (month = '');

// 목록의 한 줄: 날짜, 매출과 마감한 사람, 맞는지
function line({ id, day, at, who, sold, all, gap }, again) {
  const [big, small] = gapWord(gap);
  const tone = isRed(day) ? '.sun' : weekday(day) === '토' ? '.sat' : '';
  const money = sold !== null ? `매출 ${won(sold)}` : `금고 ${won(all)}`;
  return button('button.shut', [
    h(`span.at${tone}`, h('b', parts(day)[2]), h('small', weekday(day))),
    h('span.what', h('b', money), (who || again) && h('small', mine(who), again && at && ` ${at}`)),
    h(`span.gap${gap < 0 ? '.minus' : ''}`, big && h('b', gap ? comma(Math.abs(gap)) : big), small && h('small', small)),
  ], () => go('sheet', { id }), { 'aria-label': [dayText(day), money, who, gapText(gap)].filter(Boolean).join(', ') });
}

export function board() {
  const { data, changes, filed } = store;
  const now = month || today().slice(0, 7);
  const { rows, sold, short, over } = monthOf(data, now);
  const [y, m] = parts(now);
  const count = day => rows.filter(row => row.day === day).length;
  const move = n => () => {
    const next = moveMonth(now, n);
    month = next === today().slice(0, 7) ? '' : next;
    refresh();
  };
  const offer = document.querySelector('.about a[href="/custom"]'); // 맞춤 제작을 받을 때만 쪽에 있다
  return h('section.screen', h('h1.sr', { tabIndex: -1 }, '마감 목록'), moveOut(), alarm(),
    h('div.block',
      h('div.month',
        button('button', '‹', move(-1), { 'aria-label': '한 달 전' }),
        h('p', h('b', `${y}년 ${m}월`), h('small', rows.length ? `마감 ${rows.length}번` : '마감 없음')),
        button('button', '›', move(1), { 'aria-label': '한 달 뒤' })),
      sold > 0 && h('dl.total', h('dt', '매출 합계'), h('dd', won(sold))),
      (short > 0 || over > 0) && h('p.sofar', short > 0 && h('span.minus', `모자란 돈 ${won(short)}`), over > 0 && h('span', `남은 돈 ${won(over)}`)),
      rows.length ? [...rows].reverse().map(row => line(row, count(row.day) > 1)) : h('p.none', '이달에 적은 마감이 없습니다.')),
    rows.length > 0 && button('button.btn.line', `${m}월 모음표 만들기`, () => go('month', { month: now })),
    changes >= 30 && h('div.notice.tip', h('p', filed
      ? `${korean(filed)}에 보관한 뒤 ${changes}번 더 적었습니다. 새로 보관해 두세요.`
      : '적은 것은 이 휴대폰에만 있습니다. 잃어버리지 않게 보관해 두세요.'), button('button.btn.line', '적은 것 보관하기', () => go('keep'))),
    h('div.more',
      link('가게 이름과 결제 방법', data.shop ? '' : '가게 이름을 적으면 그림 맨 위에 나옵니다', () => go('shop')),
      link('적은 것 보관하기', '파일로 저장하기, 다시 불러오기, 되돌리기', () => go('keep')),
      link('쓰는 순서와 자주 묻는 것', '', () => jump(document.querySelector('.about'))),
      offer && link('쓰던 양식 그대로 만들기', '맞춤 제작입니다. 값은 무료로 알려 드립니다', () => offer.click()),
      comeBack()),
    h('div.dock', button('button.btn', '＋ 마감 적기', () => go('write'))));
}
