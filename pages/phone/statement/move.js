// 적은 것을 잃지 않게 돕는 말: 다른 앱 안에서 열었을 때 밖으로 옮기는 법, 내일 다시 여는 법
import { appName, inApp, isIPhone, outside } from '../core/send.js';
import { h } from '../core/ui.js';
import { copyButton } from './parts.js';
import { store } from './state.js';

// 다른 앱 안에서 연 창은 적은 것이 남지 않거나 보내기가 안 될 수 있어서, 보통 브라우저로 옮기게 한다
// 적은 것은 저절로 따라가지 않아서, 적은 것이 있으면 복사해 가게 한다
export function moveOut() {
  const app = inApp();
  if (!app) {
    return '';
  }
  const url = location.origin + location.pathname;
  const used = store.data.customers.length > 0;
  const [place, open] = {
    kakao: ['카카오톡 밖', '카카오톡 밖에서 열기'],
    android: ['크롬', '크롬으로 열기'],
    iphone: ['사파리'], // 바로 여는 주소가 없다
  }[app];

  const how = !used
    ? `여기서는 적은 것이 남지 않거나 보내기가 안 될 수 있습니다. 적기 전에 ${place}에서 여세요. 전에 ${place}에서 적은 것은 여기서 보이지 않습니다.`
    : open
      ? `여기에 적은 것은 저절로 옮겨지지 않습니다. 먼저 적은 것을 복사하고, ${place}에서 연 다음 붙여 넣으세요.`
      : `여기에 적은 것은 저절로 옮겨지지 않습니다. 먼저 주소를 복사해 ${place}에서 열어 두고, 여기로 돌아와 적은 것을 복사해 가세요.`;
  const copyRows = used && copyButton('button.btn', '적은 것 복사하기', store.text, `복사했습니다. ${place}에서 연 다음 '전에 쓰던 자료 불러오기'를 누르고 붙여 넣으세요.`);
  const copyUrl = copyButton(open ? 'button.plain' : 'button.btn.line', open ? '열리지 않으면 주소 복사하기' : '주소 복사하기', () => url,
    `주소를 복사했습니다. ${isIPhone() ? '사파리를' : '크롬이나 삼성 인터넷을'} 열고 주소 칸에 붙여 넣으세요.${used ? ' 적은 것은 그다음에 여기서 복사하세요.' : ''}`);
  return h('div.notice', h('p', h('b', `${appName()} 안에서 보고 계십니다. `), how),
    open ? [copyRows, h('a.btn.line', { href: outside(app, url) }, open), copyUrl] : [copyUrl, copyRows]);
}

// 홈 화면에 추가해서 연 것인지
const standalone = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;

// 아이폰에서 홈 화면에 추가하는 법
const addOnIPhone = '공유 단추(네모에서 화살표가 위로 나온 그림)를 누르고 \'홈 화면에 추가\'를 고릅니다. 공유 단추가 안 보이면 점 세 개를 눌러 보세요.';

// 아이폰은 적은 것이 지워질 수 있고, 홈 화면에서 연 것은 자료가 따로다. 그래서 처음 적기 전에 먼저 알린다
export function beforeWriting() {
  return isIPhone() && !inApp() && !standalone() && h('div.notice.tip',
    h('p', h('b', '아이폰에서는 먼저 홈 화면에 추가하고, 거기서 열어 적으세요. '), '사파리에 적은 것은 일주일 넘게 열지 않으면 지워질 수 있습니다.'),
    h('p.small', addOnIPhone));
}

// 거래처 목록 아래에 두는 줄. 누르면 펼쳐진다
export function comeBack() {
  if (inApp() || standalone() || !(isIPhone() || /Android/.test(navigator.userAgent))) {
    return '';
  }
  const steps = isIPhone()
    ? [
        ['적은 것을 파일로 보관합니다. ', '위의 \'적은 것 보관하기\'에서 합니다.'],
        ['홈 화면에 추가합니다. ', addOnIPhone],
        ['홈 화면에서 열고 그 파일을 불러옵니다. ', '홈 화면에서 연 것은 처음에 비어 있습니다. \'전에 쓰던 자료 불러오기\'를 누르세요.'],
      ]
    : [
        ['크롬: ', '오른쪽 위의 점 세 개를 누르고 \'홈 화면에 추가\'를 고릅니다.'],
        ['삼성 인터넷: ', '오른쪽 아래의 줄 세 개를 누르고 \'현재 페이지 추가\', \'홈 화면\'을 차례로 고릅니다.'],
      ];
  return h('details.careful', { open: isIPhone() },
    h('summary', isIPhone() ? '적은 것이 지워지지 않게 하려면' : '내일 다시 여는 법'),
    h('p', isIPhone()
      ? '사파리에 적은 것은 일주일 넘게 열지 않으면 지워질 수 있습니다. 홈 화면에 추가해서 쓰면 더 안전합니다.'
      : '홈 화면에 추가해 두면 앱처럼 눌러서 엽니다. 적은 것은 지금 쓰는 브라우저 안에만 있으니, 늘 같은 브라우저에서 여세요.'),
    h(isIPhone() ? 'ol' : 'ul', steps.map(([what, how]) => h('li', h('b', what), how))));
}
