// 적은 것을 localStorage(store.js)에 두는 도구의 화면들이 함께 쓰는 부품. 무엇을 적는 도구인지는 모른다.
import { eul } from './josa.js';
import { appName, copy, inApp, isIPhone, outside } from './send.js';
import { back, bar, button, field, h, refresh, textInput, toast } from './ui.js';

// 사장님이 적은 글. 사이트 글꼴에 없는 글자가 섞이면 들쭉날쭉해서 휴대폰 글꼴로 보인다
export const mine = (...text) => h('span.mine', ...text);
export const doing = (name, what) => [mine(name), ' ', h('small', what)]; // 누구의 무슨 일인지 적은 제목

// 다른 화면으로 가는 줄. small 은 아래에 작게 적을 말
export const link = (text, small, onclick) => button('button.link', [h('b', text), small && h('small', small)], onclick);

export const autoSaved = () => h('p.say.autosave', '적는 대로 저장됩니다.');

// ---- 꺼내기
// 글을 복사하는 단추. what() 은 복사할 글, done 은 복사한 다음 할 일. 복사가 막힌 앱에서는 글을 보여 준다
export function copyButton(look, text, what, done) {
  const area = h('textarea.copy', { 'readOnly': true, 'hidden': true, 'rows': 4, 'aria-label': '복사할 글' });
  const say = h('p.small', { role: 'status' });
  return h('div', button(look, text, async () => {
    say.textContent = await copy(what(), area) ? done : '여기서는 저절로 복사되지 않습니다. 아래 글을 길게 눌러 모두 고른 다음 복사하세요.';
  }), say, area);
}

// 휴대폰에 저장한 뒤 어디에 있는지. result 는 save() 가 준 값이다. 아이폰의 공유창에서 무엇을 골랐는지는 알 수 없다
export function whereSaved(result, photo) {
  if (result === 'kept') {
    return photo ? '\'이미지 저장\'을 골랐으면 사진 앱에 있습니다.' : '\'파일에 저장\'을 골랐으면 파일 앱에 있습니다.';
  }
  return `저장했습니다. ${isIPhone() ? '파일 앱의 ' : ''}다운로드 폴더에 있습니다.`;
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

// store: 자료, used(): 적은 것이 있는지, spare: 자리가 모자랄 때 지우면 되는 것('쓰지 않는 거래처')
export function frame({ store, used, spare }) {
  // ---- 저장이 안 될 때. 화면마다 맨 위에 알리고, 적는 도중에 막히면 그 자리에서 바로 알린다
  const TROUBLE = {
    blocked: '이 브라우저는 저장이 막혀 있습니다. 창을 닫으면 적은 것이 사라집니다. 시크릿 창이면 보통 창에서, 아니면 다른 브라우저에서 열어 주세요.',
    full: `이 도구에 적을 수 있는 양이 찼습니다. 방금 적은 것은 창을 닫으면 사라집니다. 적은 것을 파일로 보관한 다음, ${eul(spare)} 지워 주세요.`,
    newer: '이 화면이 옛 판입니다. 새로 고친 다음 적어 주세요. 지금 적으면 저장되지 않습니다.',
  };
  const alarm = () => h('p.notice.alarm', { role: 'alert', hidden: !store.trouble }, TROUBLE[store.trouble]);
  function worried() {
    document.querySelector('.alarm')?.replaceWith(alarm());
    if (store.trouble) {
      toast(TROUBLE[store.trouble], null, true);
    }
  }

  // 한 일을 알린다. 휴대폰에 저장하지 못했으면 그 말도 함께 한다
  function tell(text, undo, stay) {
    toast(store.trouble ? `${text} 하지만 저장되지 않아서, 창을 닫으면 사라집니다.` : text, undo && (() => {
      undo();
      refresh();
    }), stay);
  }

  const screen = (title, side, ...kids) => h('section.screen', bar(title, side), alarm(), ...kids);
  function gone() {
    return screen('지워진 내용입니다', '', h('p.say', '이 내용은 지워졌습니다. 목록에서 다시 골라 주세요.'), button('button.btn', '목록으로', () => back(Number.POSITIVE_INFINITY)));
  }

  // 이름 하나만 묻는 칸. 저장하지 않고 떠나도 key 라는 이름으로 남겨 두었다가 다시 채워 준다
  function nameField(label, key, props) {
    return field(label, textInput(store.drafts[key]?.name ?? '', {
      'data-focus': '',
      'enterkeyhint': 'done',
      'oninput': event => store.setDraft(key, event.target.value && { name: event.target.value }),
      ...props,
    }));
  }

  // 다른 앱 안에서 연 창은 적은 것이 남지 않거나 보내기가 안 될 수 있어서, 보통 브라우저로 옮기게 한다
  // 적은 것은 저절로 따라가지 않아서, 적은 것이 있으면 복사해 가게 한다
  // at: 옮겨 간 곳에서 바로 열 것('#laundry')
  function moveOut(at = '') {
    const app = inApp();
    if (!app) {
      return '';
    }
    const url = location.origin + location.pathname + at;
    const some = used();
    const [place, open] = {
      kakao: ['카카오톡 밖', '카카오톡 밖에서 열기'],
      android: ['크롬', '크롬으로 열기'],
      iphone: ['사파리'], // 바로 여는 주소가 없다
    }[app];

    const how = !some
      ? `여기서는 적은 것이 남지 않거나 보내기가 안 될 수 있습니다. 적기 전에 ${place}에서 여세요. 전에 ${place}에서 적은 것은 여기서 보이지 않습니다.`
      : open
        ? `여기에 적은 것은 저절로 옮겨지지 않습니다. 먼저 적은 것을 복사하고, ${place}에서 연 다음 붙여 넣으세요.`
        : `여기에 적은 것은 저절로 옮겨지지 않습니다. 먼저 주소를 복사해 ${place}에서 열어 두고, 여기로 돌아와 적은 것을 복사해 가세요.`;
    const copyRows = some && copyButton('button.btn', '적은 것 복사하기', store.text, `복사했습니다. ${place}에서 연 다음 '전에 쓰던 자료 불러오기'를 누르고 붙여 넣으세요.`);
    const copyUrl = copyButton(open ? 'button.plain' : 'button.btn.line', open ? '열리지 않으면 주소 복사하기' : '주소 복사하기', () => url,
      `주소를 복사했습니다. ${isIPhone() ? '사파리를' : '크롬이나 삼성 인터넷을'} 열고 주소 칸에 붙여 넣으세요.${some ? ' 적은 것은 그다음에 여기서 복사하세요.' : ''}`);
    return h('div.notice', h('p', h('b', `${appName()} 안에서 보고 계십니다. `), how),
      open ? [copyRows, h('a.btn.line', { href: outside(app, url) }, open), copyUrl] : [copyUrl, copyRows]);
  }

  // 목록 아래에 두는 줄. 누르면 펼쳐진다
  function comeBack() {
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

  return { alarm, worried, tell, screen, gone, nameField, moveOut, comeBack };
}
