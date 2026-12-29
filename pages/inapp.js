// 다른 앱 안에서 연 창을 알아보고, 거기서 밖으로 나가는 길을 찾는다
// 파일을 받는 쪽에는 이 글이 통째로 들어간다(lib.mjs 의 OUT). 그래서 다른 파일을 부르지 않고, 옛 브라우저가 못 읽는 ?. 과 ?? 를 쓰지 않는다
// 앱마다 되는 길은 기기로 해 본 표를 따랐다: https://github.com/shalanah/inapp-debugger (아이폰 2026-12-27, 안드로이드 2024-11-07)

const pass = scheme => url => `${scheme}?url=${encodeURIComponent(url)}`;
const safari = url => url.replace(/^https:/, 'x-safari-https:');

// [알아보는 말, 이름, 아이폰에서 밖으로 여는 주소]. 앞에서부터 맞춰 본다
// 주소가 있는 앱은 그 안에서 파일이 받아지지 않는다고 알려진 앱이고, 없는 앱은 해 본 사람을 찾지 못한 앱이다
const APPS = [
  [/KAKAOTALK/i, '카카오톡', pass('kakaotalk://web/openExternal')],
  [/Barcelona/, '스레드', pass('barcelona://extbrowser/')],
  [/Instagram/, '인스타그램', pass('instagram://extbrowser/')],
  [/Messenger|Orca-Android/, '페이스북 메신저', pass('fb-messenger://extbrowser/')],
  [/FBA[NV]\/|FB_IAB/, '페이스북', safari],
  [/\bLine\//, '라인', safari],
  [/NAVER\(inapp/, '네이버 앱'],
  [/DaumApps/, '다음 앱'],
  [/\bBAND\//, '밴드'],
];
const appOf = ua => APPS.find(([mark]) => mark.test(ua));

// 앱 안에서 열린 브라우저인지. 이런 곳에서는 적은 것이 남지 않거나 파일을 못 보낼 수 있다
// 'kakao' 카카오톡, 'android' 안드로이드의 다른 앱, 'iphone' 아이폰의 다른 앱, '' 보통 브라우저
export function inApp(ua = navigator.userAgent, standalone = navigator.standalone) {
  if (/KAKAOTALK/i.test(ua)) {
    return 'kakao';
  }
  const named = Boolean(appOf(ua)) || /; wv\)/.test(ua);
  if (/Android/.test(ua)) {
    return named ? 'android' : '';
  }
  // 아이폰의 앱 안 브라우저에는 Safari 라는 말이 없다. 홈 화면에 추가해서 연 것도 없지만 그것은 괜찮다
  const bare = /(iPhone|iPad|iPod|Macintosh).*AppleWebKit/.test(ua) && !/Safari\//.test(ua) && !standalone;
  return named || bare ? 'iphone' : '';
}

// 화면에 보일 앱 이름
export function appName(ua = navigator.userAgent) {
  const app = appOf(ua);
  return app ? app[1] : '다른 앱';
}

// 앱 밖으로 나가는 길. 보통 브라우저에서는 null 이다
// name: 앱 이름, here: '○○ 안에서는'이라고 말할 때의 이름, place: 어디에서 열라고 말할지, open: 단추의 말
// to(url): 밖에서 여는 주소(없으면 null 이고 단추도 없다), sure: 파일이 받아지지 않는다고 알려진 앱인지
export function wayOut(ua = navigator.userAgent, standalone = navigator.standalone) {
  const kind = inApp(ua, standalone);
  if (!kind) {
    return null;
  }
  const app = appOf(ua);
  const name = appName(ua);
  const here = app ? name : '이 앱';
  const known = app ? app[2] : undefined;
  if (known) {
    // 안드로이드에서는 늘 쓰던 브라우저가 열린다
    const to = kind === 'android' ? url => `intent://${url.replace(/^https?:\/\//, '')}#Intent;scheme=https;end` : known;
    return { name, here, place: `${name} 밖`, open: `${name} 밖에서 열기`, to, sure: true };
  }
  // 네이버 앱처럼 스스로 브라우저 노릇을 하는 앱이 있어서, 크롬이라고 못 박아야 그 앱으로 되돌아오지 않는다
  return kind === 'android'
    ? { name, here, place: '크롬', open: '크롬으로 열기', to: url => `intent://${url.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;end`, sure: false }
    : { name, here, place: '사파리', open: '', to: null, sure: false };
}
