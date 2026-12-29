// 사신 파일을 받는 쪽(/get/열쇠). 무엇을 줄지는 주소의 열쇠로 알기 때문에 쪽은 하나뿐이다.
// 파는 일을 그만두어도 이 쪽은 남긴다. 이미 사신 분이 다시 받으러 오신다.
// 잠근 파일은 scripts/shelf-pack.mjs 로 만들어 따로 둔 가지에 넣는다(scripts/forms-set.mjs add).
import { MAIL } from '../config.mjs';
import { esc, shell } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';

export async function getPage() {
  const [script, css] = await Promise.all([bundle('../shelf/get.js'), bundle('../shelf/get.css')]);
  return shell({
    title: '사신 파일 받기 | too-liz',
    desc: '사신 엑셀 파일을 받는 화면입니다.',
    path: '/get',
    current: 'files',
    noindex: true,
    quiet: true, // 바깥으로는 아무것도 보내지 못하게 막는다
    script,
    body: `<style>${css}</style><div class="wrap" id="get" data-mail="${esc(MAIL)}"><h1>사신 파일 받기</h1><p>불러오고 있습니다.</p><noscript><p>이 화면은 자바스크립트를 켜야 볼 수 있습니다.</p></noscript></div>`,
  });
}
