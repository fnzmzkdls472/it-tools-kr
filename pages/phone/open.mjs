// 손님의 양식을 여는 쪽(/f/번호). 무엇을 열지는 주소에 든 번호와 열쇠로 알기 때문에 쪽은 하나뿐이다.
// 사이트의 머리와 메뉴가 없고, manifest 도 연결하지 않는다. 그래야 홈 화면에 추가했을 때 열쇠가 든 주소로 열린다
import { createHash } from 'node:crypto';

// 주소에 열쇠가 있고 화면에 손님의 정보가 있는 쪽이다. 바깥으로는 아무것도 보내지 못하게 막는다
// 스크립트는 우리 것 하나만 돈다. 방문자를 세는 코드처럼 중간에 끼워 넣은 것은 돌지 않는다. 만든 뒤에 HTML 을 고치면 우리 것도 돌지 않는다
const rule = script => `default-src 'none'; script-src 'sha256-${createHash('sha256').update(script).digest('base64')}'; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'`;

export function open({ script, css }) {
  // 사이트 글꼴은 뺀다. 양식마다 칸 이름이 달라서 거기에 없는 글자가 섞이므로, 모두 휴대폰의 글꼴로 보인다
  const style = css.replace(/@font-face\{[^}]*\}/g, '');
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${rule(script)}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>양식 열기</title>
<meta name="robots" content="noindex">
<meta name="referrer" content="no-referrer">
<meta name="format-detection" content="telephone=no">
<meta name="theme-color" content="#ffffff">
<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes">
<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>${style}</style>
</head>
<body>
<main id="app"><div class="screen"><p class="say">양식을 열고 있습니다.</p><noscript><p>이 양식은 자바스크립트를 켜야 쓸 수 있습니다.</p></noscript></div></main>
<script>${script}</script>
</body>
</html>
`;
}
