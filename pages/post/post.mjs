// 블로그에 올릴 글을 꺼내는 쪽(/post). 운영하는 사람만 쓴다. 검색에 나오지 않고 사이트맵에도 없으며, 어디에서도 잇지 않는다.
// 글은 words.mjs 에 있고, 단추의 움직임은 post.js 에 있다.
import { SITE } from '../config.mjs';
import { asset, esc, shell } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';
import { POSTS } from './words.mjs';

export const picture = (key, i) => `img/post-${key}-${i + 1}.png`;

// 미리 보는 글. 복사할 때도 이 자리의 글자를 그대로 쓴다. 그래서 주소를 누르게만 하고 글자는 바꾸지 않는다
const words = text => esc(text).replace(/https:\/\/\S+/g, url => `<a href="${url}">${url}</a>`);

const step = (what, label, how) => `<li><button type="button" class="btn${what === 'done' ? ' line' : ''}" data-do="${what}">${label}</button><p>${how}</p></li>`;

function one(post, i) {
  return `<article class="b-one" id="${post.key}" data-link="${SITE}${post.link}">
<p class="b-nth">${i + 1}번째 글</p>
<h2>${esc(post.title)}</h2>
<ol class="b-do">
${step('pics', `사진 ${post.pics.length}장 저장`, '아래에서 창이 올라오면 \'이미지 저장\'을 누릅니다.')}
${step('title', '제목 복사', '블로그 앱에서 글쓰기를 열고, 제목에 붙여 넣습니다. 저장한 사진도 이때 넣습니다.')}
${step('text', '글 복사', '사진 아래에 붙여 넣습니다.')}
${step('link', '주소 복사', '글 맨 끝에 한 번 더 붙여 넣습니다. 보는 분이 눌러서 들어오시게 하려는 것입니다.')}
${step('done', '발행했습니다', '발행까지 마쳤으면 눌러 주세요. 다음 글이 나옵니다.')}
</ol>
<p class="b-said" role="status"></p>
<textarea class="b-hand" readonly hidden rows="6" aria-label="복사할 글"></textarea>
<details class="b-see"><summary>사진과 글 미리 보기</summary>
<div class="b-pics">${post.pics.map((alt, n) => `<img src="${asset(picture(post.key, n))}" width="1080" height="1080" alt="${esc(alt)}" loading="lazy">`).join('')}</div>
<div class="b-words">${words(post.text)}</div></details>
</article>`;
}

export async function postPage() {
  const [script, css] = await Promise.all([bundle('../post/post.js'), bundle('../post/post.css')]);
  return shell({
    title: '블로그에 올릴 글 | too-liz',
    desc: '운영하는 사람이 블로그에 올릴 글과 사진을 꺼내는 화면입니다.',
    path: '/post',
    noindex: true,
    script,
    body: `<style>${css}</style><div class="wrap b-all" id="posts">
<h1>블로그에 올릴 글</h1>
<p class="lead">단추를 위에서부터 차례로 누르시면 됩니다. 하루에 하나씩 올리는 것이 좋습니다.</p>
${POSTS.map(one).join('\n')}
<p class="b-end" hidden>준비한 글을 모두 올리셨습니다.</p>
<nav class="b-list" aria-label="글 고르기"><h2>글 고르기</h2>${POSTS.map((p, i) => `<a href="#${p.key}"><b>${i + 1}. ${esc(p.title)}</b><small data-of="${p.key}">아직 안 올린 글</small></a>`).join('')}</nav>
</div>`,
  });
}
