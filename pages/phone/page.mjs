// 서류 틀(form/)로 만든 도구의 쪽이 함께 쓰는 껍데기. 글은 쪽마다 따로 있고, 여기에는 자리와 모양만 있다
import { BUSINESS } from '../config.mjs';
import { OWN, OWN_SIGN, crumbLd, faq, faqLd, shell } from '../lib.mjs';

const ticks = (list, more = '') => `<ul class="ticks${more}">${list.map(s => `<li>${s}</li>`).join('')}</ul>`;

export function order(steps) {
  return `<h2>쓰는 순서</h2>
<ol class="steps">${steps.map(s => `<li><span>${s}</span></li>`).join('')}</ol>`;
}
export function able(does, not) {
  return `<h2>되는 일</h2>
${ticks(does)}
<h3 style="margin-top:38px">안 되는 일</h3>
${ticks(not, ' no')}`;
}
export function asked(questions) {
  return `<h2>자주 묻는 것</h2>
${faq(questions)}`;
}
// 맞춤 제작을 알리는 자리. 돈을 받고 맡는 일이 열렸을 때만 나온다
export function own(text = OWN) {
  return BUSINESS
    ? `<h2>쓰던 양식이 따로 있나요?</h2>
<p>${text}</p>
<div class="links" style="grid-template-columns:1fr"><a href="${text === OWN_SIGN ? '/custom/sign' : '/custom/phone'}">본보기 눌러 보기</a><a href="/custom">값과 순서 보기</a></div>`
    : '';
}
export function beside(links, text) {
  return `${BUSINESS ? `${own(text)}\n<h3 style="margin-top:44px">함께 쓰면 좋은 것</h3>` : '<h2>함께 쓰면 좋은 것</h2>'}
<div class="links" style="grid-template-columns:1fr">${links.map(([path, name]) => `<a href="${path}">${name}</a>`).join('')}</div>`;
}
// 적은 것이 그 휴대폰에만 있어서 못 하는 일과, 그 답
export const onePhone = [
  '여러 사람이 함께 쓸 수 없습니다. 적은 내용은 적은 휴대폰에만 있습니다.',
  '휴대폰을 바꿀 때 저절로 옮겨지지 않습니다. 파일로 보관해서 새 휴대폰에서 불러와야 합니다.',
];
export const elsewhere = [
  ['휴대폰을 바꾸면 어떻게 하나요?', '쓰던 휴대폰에서 \'적은 서류 보관하기\'를 눌러 파일을 메일로 나에게 보내세요. 새 휴대폰에서 그 파일을 저장하고, too-liz.com의 이 화면을 열어 \'전에 쓰던 자료 불러오기\'에서 고르면 됩니다. 사진과 서명까지 옮겨집니다.'],
  ['컴퓨터에서도 되나요?', '네. 컴퓨터에서 같은 주소를 열면 됩니다. 다만 휴대폰에 적은 것이 컴퓨터에 저절로 나오지는 않습니다. 휴대폰을 바꿀 때처럼 파일로 옮기세요.'],
];
export const ourForm = BUSINESS ? [['쓰던 우리 회사 양식으로도 되나요?', '네. 쓰던 종이 양식을 사진으로 보내 주시면 모양은 되도록 그대로 두고 만들어 드립니다. 이것은 돈을 받고 하는 일입니다. <a href="/custom">맞춤 제작</a>에서 값을 보세요.']] : [];

// key: 적은 것을 두는 자리의 이름(form/run-*.js 에 적은 것과 같다), app: 홈 화면에 담았을 때의 이름
// used: 적은 것이 있는지 알아보는 법. [localStorage 의 이름, 거기에 있으면 쓰던 사람인 글(정규식)]
// main: 두 쪽이 도구 하나를 함께 쓸 때, 어느 쪽인지 도구에 알려 줄 이름
// h1, crumb: 첫머리의 큰 제목과 검색에 보일 자리 이름. 없으면 '휴대폰으로 만드는 ○○'
// free: 값을 알리는 말. 모두 무료가 아닌 도구만 적는다
// pics: 첫머리에 넣을 그림. sections: 도구 아래에 차례로 놓을 글. 하나 건너 하나씩 바탕을 칠한다. script: 묶은 자바스크립트, css: form.css
export function formPage({ path, key, used = [`too-liz.form.${key}`, '^[1-9]'], main = '', app, h1 = `휴대폰으로 만드는 <span class="cell">${app}</span>`, crumb = `휴대폰으로 만드는 ${app}`, title, desc, og, lead, free = '무료입니다.', pics = '', questions, sections }, { script, css }) {
  // 적은 것이 있는 사람에게 처음 온 사람의 화면이 잠깐 비치지 않게, 그리기 전에 가린다
  const early = `try{var c=document.documentElement.classList,s=history.state||{};/${used[1]}/.test(localStorage.getItem("${used[0]}"))&&c.add("used");s.depth&&s.screen!="home"&&s.screen!="sheet"&&c.add("inner")}catch(e){}`;
  return shell({
    title,
    desc,
    path,
    og,
    jsonld: [crumbLd(crumb, path), faqLd(questions)],
    script,
    body: `<section class="hero first"><div class="wrap">
<h1>${h1}</h1>
<p class="lead">${lead}</p>
${pics}<button class="btn" type="button" data-start>바로 시작하기</button>
<p class="small">${free} 가입도 앱 설치도 없습니다.</p>
</div></section>
<div id="app"${main && ` data-main="${main}"`}><noscript><p class="wrap">이 도구는 자바스크립트를 켜야 쓸 수 있습니다.</p></noscript></div>
<div class="about">
${sections.map((html, i) => `<section class="sec${i % 2 ? '' : ' desk'}"><div class="wrap">
${html}
</div></section>`).join('\n')}
</div>`,
  })
    .replace('</head>', () => `<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="${app}">\n<style>${css}</style>\n<script>${early}</script>\n</head>`);
}
