// 적은 것이 있을 때의 첫 화면: 달마다 모인 회의와 위험성평가표. 어느 쪽에서 열었는지에 따라 먼저 보이는 것이 다르다
import { full, korean, moveMonth, parts, today, weekday } from '../core/day.js';
import { button, go, h, jump, refresh } from '../core/ui.js';
import { HOLIDAYS } from '../core/holidays.js';
import { KINDS, halfOf, headText, meetsOf, present, sheetText, spanText, sumOf, timeText, unsigned } from './model.js';
import { alarm, comeBack, isRisk, link, mine, moveOut } from './parts.js';
import { store } from './state.js';

let month = ''; // 보고 있는 달. 비어 있으면 이번 달
export const showMonth = next => (month = next);

function meeting(meet) {
  const [left, all] = [unsigned(meet).length, present(meet).length];
  const [, , d] = parts(meet.day);
  const week = weekday(meet.day);
  return button('button.meeting', [
    h(`span.at${week === '일' || HOLIDAYS[meet.day] ? '.sun' : week === '토' ? '.sat' : ''}`, h('b', String(d)), h('small', week)),
    h('span.doing', h('b', mine(meet.work)), h('small', `${spanText(meet)}, ${headText(meet)}`), left < all && h(left ? 'small.minus' : 'small.done', left ? `서명 ${left}명 남음` : '서명 다 받음')),
  ], () => go('log', { id: meet.id }));
}

function meetPart(now) {
  const { data } = store;
  if (!data.meets.length) {
    return [h('h2', '작업 전 안전회의(TBM)'), h('div.more', link('오늘 회의 시작하기', '평가표의 위험을 골라 알리고, 온 사람의 서명을 받습니다', () => go('write')))];
  }
  const at = month || now.slice(0, 7);
  const [y, m] = parts(at);
  const meets = meetsOf(data, at).reverse();
  const move = n => () => {
    showMonth(moveMonth(at, n));
    refresh();
  };
  return [
    isRisk() && h('h2', '작업 전 안전회의(TBM)'),
    h('div.block',
      h('div.month', button('button', '‹', move(-1), { 'aria-label': '한 달 전' }), h('p', h('b', `${y}년 ${m}월`), h('small', meets.length ? `${meets.length}번 모여 ${timeText(sumOf(meets))}` : '모인 날이 없습니다')), button('button', '›', move(1), { 'aria-label': '한 달 뒤' })),
      meets.map(meeting)),
    h('div.more',
      meets.length > 0 && link('한 달 모으기', 'A4 한 장에 모으거나, 일지까지 PDF 한 파일로 만듭니다', () => go('month', { month: at })),
      link('사람마다 모인 시간', '안전보건 정기교육 시간으로 남길 때 봅니다', () => go('hours', { half: halfOf(`${at}-01`) }))),
  ];
}

function sheetPart(now) {
  const sheets = [...store.data.sheets].reverse();
  return [
    !isRisk() && h('h2', '위험성평가표'),
    sheets.length > 0 && h('div.block', sheets.map(sheet => button('button.entry', [
      h('b', mine(sheet.title || '이름 없는 표')),
      h('small', [sheet.day && full(sheet.day), KINDS[sheet.kind]].filter(Boolean).join(', ')),
      h('small', sheetText(sheet, now)),
    ], () => go('risk', { id: sheet.id })))),
    !isRisk() && h('div.more', link('위험성평가표 만들기', '업종을 고르면 흔한 위험과 막는 방법이 나옵니다', () => go('pick'))),
  ];
}

export function board() {
  const now = today();
  const { data, changes, filed, drafts } = store;
  const offer = document.querySelector('.about a[href="/custom"]'); // 맞춤 제작을 받을 때만 쪽에 있다
  const [first, second] = isRisk() ? [sheetPart, meetPart] : [meetPart, sheetPart];
  return h('section.screen', h('h1.sr', { tabIndex: -1 }, isRisk() ? '위험성평가표' : 'TBM 일지'), moveOut(), alarm(),
    first(now).flat(),
    second(now).flat(),
    changes >= 30 && h('div.notice.tip', h('p', filed
      ? `${korean(filed)}에 보관한 뒤 ${changes}번 더 적었습니다. 새로 보관해 두세요.`
      : '적은 것은 이 휴대폰에만 있습니다. 잃어버리지 않게 보관해 두세요.'), button('button.btn.line', '적은 것 보관하기', () => go('keep'))),
    h('h2', '더 보기'),
    h('div.more',
      link('사업장 정보', data.site.name ? '서류에 나올 이름, 상·중·하의 뜻' : '이름을 적으면 일지와 표에 나옵니다', () => go('site')),
      link('적은 것 보관하기', '파일로 저장하기, 다시 불러오기, 되돌리기', () => go('keep')),
      link('쓰는 순서와 자주 묻는 것', '', () => jump(document.querySelector('.about'))),
      offer && link('쓰던 양식 그대로 만들기', '맞춤 제작입니다. 값은 무료로 알려 드립니다', () => offer.click()),
      comeBack()),
    h('div.dock', isRisk()
      ? button('button.btn', '＋ 위험성평가표 만들기', () => go('pick'))
      : button('button.btn', drafts.new ? '적던 회의 이어 적기' : data.meets.some(({ day }) => day === now) ? '＋ 회의 하나 더 하기' : '오늘 회의 시작하기', () => go('write'))));
}
