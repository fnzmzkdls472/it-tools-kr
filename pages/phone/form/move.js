// 적은 서류를 잃지 않게 돕는 말: 다른 앱 안에서 열었을 때 밖으로 옮기는 법, 다음에 다시 여는 법
import { appName, copy, inApp, isIPhone, outside } from '../core/send.js';
import { button, h } from '../core/ui.js';
import { now } from './state.js';

// 이 양식의 주소를 복사하는 단추. 복사가 막힌 앱에서는 주소를 보여 준다
function copyUrl(look, text) {
  const area = h('textarea.copy', { 'readOnly': true, 'hidden': true, 'rows': 4, 'aria-label': '복사할 주소' });
  const say = h('p.small', { role: 'status' });
  return [button(look, text, async () => {
    say.textContent = await copy(now.url, area)
      ? `주소를 복사했습니다. ${isIPhone() ? '사파리를' : '크롬이나 삼성 인터넷을'} 열고 주소 칸에 붙여 넣으세요.`
      : '여기서는 저절로 복사되지 않습니다. 아래 주소를 길게 눌러 모두 고른 다음 복사하세요.';
  }), say, area];
}

// 다른 앱 안에서 연 창은 적은 것이 남지 않거나 보내기가 안 될 수 있어서, 보통 브라우저로 옮기게 한다
export function moveOut() {
  const app = inApp();
  if (!app) {
    return '';
  }
  const [place, open] = {
    kakao: ['카카오톡 밖', '카카오톡 밖에서 열기'],
    android: ['크롬', '크롬으로 열기'],
    iphone: ['사파리'], // 바로 여는 주소가 없다
  }[app];
  const how = now.keep.docs.size
    ? `여기에 적은 서류는 저절로 옮겨지지 않습니다. 보낼 것을 먼저 보낸 다음, 새 서류는 ${place}에서 열어 적으세요.`
    : `여기서는 적은 것이 남지 않거나 보내기가 안 될 수 있습니다. 적기 전에 ${place}에서 여세요. 전에 ${place}에서 적은 것은 여기서 보이지 않습니다.`;
  return h('div.notice', h('p', h('b', `${appName()} 안에서 보고 계십니다. `), how), open
    ? [h('a.btn.line', { href: outside(app, now.url) }, open), ...copyUrl('button.plain', '열리지 않으면 주소 복사하기')]
    : copyUrl('button.btn.line', '주소 복사하기'));
}

// 홈 화면에 추가해서 연 것인지
const standalone = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;

const addOnIPhone = '공유 단추(네모에서 화살표가 위로 나온 그림)를 누르고 \'홈 화면에 추가\'를 고릅니다. 공유 단추가 안 보이면 점 세 개를 눌러 보세요.';

// 아이폰은 적은 것이 지워질 수 있고, 홈 화면에서 연 것은 자료가 따로다. 그래서 처음 적기 전에 먼저 알린다
export function beforeWriting() {
  return isIPhone() && !inApp() && !standalone() && h('div.notice.tip',
    h('p', h('b', '아이폰에서는 먼저 홈 화면에 추가하고, 거기서 열어 적으세요. '), '사파리에 적은 것은 일주일 넘게 열지 않으면 지워질 수 있습니다.'),
    h('p.small', addOnIPhone));
}

// 다음에 다시 여는 법. 누르면 펼쳐진다. 열쇠가 든 주소로만 열리는 양식이면 주소를 지우지 말라는 말도 한다
export function comeBack() {
  const iphone = isIPhone();
  const locked = now.url.includes('#');
  const phone = iphone || /Android/.test(navigator.userAgent);
  if (inApp() || standalone() || !(phone || locked)) {
    return '';
  }
  const used = now.keep.docs.size > 0;
  const steps = [
    locked && ['받으신 주소를 지우지 마세요. ', '이 양식은 그 주소로만 열립니다.'],
    ...(iphone
      ? [
          used && ['적은 서류를 파일로 보관합니다. ', '\'적은 서류 보관하기\'에서 합니다.'],
          ['홈 화면에 추가합니다. ', addOnIPhone],
          used && ['홈 화면에서 열고 그 파일을 불러옵니다. ', '홈 화면에서 연 것은 처음에 비어 있습니다. \'전에 쓰던 자료 불러오기\'를 누르세요.'],
        ]
      : phone
        ? [
            ['크롬: ', '오른쪽 위의 점 세 개를 누르고 \'홈 화면에 추가\'를 고릅니다.'],
            ['삼성 인터넷: ', '오른쪽 아래의 줄 세 개를 누르고 \'현재 페이지 추가\', \'홈 화면\'을 차례로 고릅니다.'],
          ]
        : []),
  ].filter(Boolean);
  return h('details.careful', { open: iphone || locked },
    h('summary', iphone && used ? '적은 서류가 지워지지 않게 하려면' : '다음에 다시 여는 법'),
    phone && h('p', iphone
      ? '사파리에 적은 것은 일주일 넘게 열지 않으면 지워질 수 있습니다. 홈 화면에 추가해서 쓰면 더 안전합니다.'
      : '홈 화면에 추가해 두면 앱처럼 눌러서 엽니다. 적은 서류는 지금 쓰는 브라우저 안에만 있으니, 늘 같은 브라우저에서 여세요.'),
    h(iphone ? 'ol' : 'ul', steps.map(([what, how]) => h('li', h('b', what), how))));
}
