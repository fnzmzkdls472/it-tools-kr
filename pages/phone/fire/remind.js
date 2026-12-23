// 석 달마다 잊지 않게 휴대폰 달력에 넣는 화면. 넣는 것은 날짜와 이 쪽의 주소뿐이고, 가게 정보는 넣지 않는다
import { inApp, isIPhone } from '../core/send.js';
import { h } from '../core/ui.js';
import { screen } from './parts.js';

export const FILE = '/s/files/fire-check.ics'; // 첫 알림은 2027년 3월 10일. pages/assets/files 에 있다
export const GOOGLE = `https://calendar.google.com/calendar/render?${new URLSearchParams({
  action: 'TEMPLATE',
  text: '안전시설등 세부점검 (이번 분기)',
  dates: '20270310/20270311',
  recur: 'RRULE:FREQ=MONTHLY;INTERVAL=3',
  details: '분기마다 한 번 점검하고 점검표를 1년 동안 보관합니다.\nhttps://too-liz.com/phone/fire-check',
})}`;

export function remind() {
  const file = ['아이폰 달력에 넣기', FILE];
  const google = ['구글 캘린더에 넣기', GOOGLE];
  const [first, second] = isIPhone() ? [file, google] : [google, ['다른 달력에 넣기', FILE]];
  const go = (look, [text, href]) => h(look, { href, target: '_blank', rel: 'noopener' }, text);
  return screen('달력에 알림 넣기', '',
    h('p.say', '3월, 6월, 9월, 12월의 10일에 "안전시설등 세부점검"이 달력에 나옵니다. 분기가 끝나기 스무 날쯤 전입니다.'),
    inApp() && h('div.notice.tip', h('p', '이 앱 안에서는 안 될 수 있습니다. 크롬이나 사파리에서 여세요.')),
    go('a.btn', first),
    go('a.btn.line', second),
    h('p.small', '누르면 달력 앱이 열립니다. 거기서 저장을 누르세요. 날짜는 바꾸셔도 됩니다. 가게 정보는 넘어가지 않습니다.'));
}
