// 작업확인서 쪽: 검색으로 온 사람이 읽을 글과, 도구가 들어갈 자리
import { BUSINESS } from '../config.mjs';
import { crumbLd, faq, faqLd, shell } from '../lib.mjs';

const PATH = '/phone/work-report';
const NAME = '휴대폰으로 만드는 작업확인서';

const steps = [
  '<b>고객 이름</b>과 <b>작업 내용</b>을 적습니다. 전에 쓴 작업은 눌러서 고릅니다.',
  '작업 전과 후의 <b>사진</b>을 찍거나 앨범에서 고릅니다. 없어도 됩니다.',
  '고객에게 확인서를 보여 주고 <b>손가락 서명</b>을 받습니다.',
  '그림이나 PDF로 바로 보냅니다.',
];

const does = [
  '작업 전후 사진을 두 장씩, 둘째 장에 나란히 놓습니다. 사진에 든 위치 정보는 지웁니다.',
  '수량과 단가를 적으면 합계가 나오고, 받은 돈을 빼서 남은 돈을 보여 줍니다.',
  '부가세를 따로 더할지, 금액에 포함할지, 적지 않을지 고릅니다. 금액 칸을 모두 뺄 수도 있습니다.',
  '서명을 받으면 그 날짜와 시각이 함께 적힙니다. 그 뒤에 내용을 고치면 서명이 지워집니다.',
  '제목을 공사완료확인서나 AS 확인서로, 확인하는 글을 우리 일에 맞게 바꿉니다.',
  '로고와 도장, 계좌를 한 번 넣어 두면 확인서마다 들어갑니다.',
  '전에 쓴 확인서를 본떠 새로 씁니다.',
  '빈 종이로 뽑아 손으로 적을 수 있습니다.',
];

const not = [
  '서명한 사람이 누구인지 확인해 주지 않습니다. 큰 계약에는 본인 확인이 되는 전자서명을 쓰세요.',
  '세금계산서나 현금영수증은 발행하지 않습니다.',
  '여러 사람이 함께 쓸 수 없습니다. 적은 내용은 적은 휴대폰에만 있습니다.',
  '휴대폰을 바꿀 때 저절로 옮겨지지 않습니다. 파일로 보관해서 새 휴대폰에서 불러와야 합니다.',
];

const questions = [
  ['정말 무료인가요?', '네. 돈을 받지 않고, 가입이나 앱 설치도 없습니다. 확인서 맨 아래에 too-liz.com이라는 작은 글씨가 들어가는데, 우리 정보에서 뺄 수 있습니다.'],
  ['공사완료확인서나 AS 확인서로 써도 되나요?', '네. 설치, 시공, 수리, AS, 청소처럼 일을 마치고 고객에게 확인받는 서류면 됩니다. 우리 정보에서 제목과 확인하는 글을 바꾸세요. 관공서나 지원사업에 내는 공사완료확인서는 그쪽이 준 서식을 쓰세요.'],
  ['손가락 서명은 누가 했는지 확인해 주나요?', '아니요. 누가 그렸는지는 확인해 주지 않습니다. 작업이 끝난 것을 고객과 함께 보고 남겨 두는 서류로 쓰세요. 큰 공사의 계약처럼 중요한 것에는 휴대폰 인증 같은 본인 확인이 되는 전자서명을 쓰는 것이 좋습니다.'],
  ['적은 내용과 사진은 어디에 있나요?', '이 휴대폰의 브라우저 안에만 있습니다. 고객 이름과 주소, 사진, 서명은 저희에게 오지 않습니다. 인터넷 기록을 지우면 함께 지워질 수 있고, 시크릿 창에서 적은 것은 창을 닫으면 사라집니다. 가끔 파일로 보관해 두세요.'],
  ['인터넷이 안 되는 현장에서도 되나요?', '이 화면을 열어 둔 다음이면 됩니다. 인터넷이 끊겨도 적고, 사진을 넣고, 서명을 받을 수 있습니다. 화면을 새로 열 때와 보낼 때는 인터넷이 있어야 하니, 신호가 없는 곳이면 들어가기 전에 열어 두세요.'],
  ['휴대폰을 바꾸면 어떻게 하나요?', '쓰던 휴대폰에서 \'적은 서류 보관하기\'를 눌러 파일을 메일로 나에게 보내세요. 새 휴대폰에서 그 파일을 저장하고, too-liz.com의 이 화면을 열어 \'전에 쓰던 자료 불러오기\'에서 고르면 됩니다. 사진과 서명까지 옮겨집니다.'],
  ['컴퓨터에서도 되나요?', '네. 컴퓨터에서 같은 주소를 열면 됩니다. 다만 휴대폰에 적은 것이 컴퓨터에 저절로 나오지는 않습니다. 휴대폰을 바꿀 때처럼 파일로 옮기세요.'],
  ...(BUSINESS ? [['쓰던 우리 회사 양식으로도 되나요?', '네. 쓰던 종이 양식을 사진으로 보내 주시면 같은 모양으로 나오게 만들어 드립니다. 이것은 돈을 받고 하는 일입니다. <a href="/custom">맞춤 제작</a>에서 값을 보세요.']] : []),
];

// script: 묶은 자바스크립트, css: form.css
export function workReport({ script, css }) {
  // 적은 것이 있는 사람에게 처음 온 사람의 화면이 잠깐 비치지 않게, 그리기 전에 가린다
  const early = 'try{var c=document.documentElement.classList,s=history.state||{};/^[1-9]/.test(localStorage.getItem("too-liz.form.work-report"))&&c.add("used");s.depth&&s.screen!="home"&&s.screen!="sheet"&&c.add("inner")}catch(e){}';
  return shell({
    title: '작업확인서, 공사완료확인서 양식, 사진과 서명까지 휴대폰으로 | too-liz',
    desc: '작업 내용과 전후 사진을 넣고 고객 서명을 받아 작업확인서를 그림이나 PDF로 보냅니다. 공사완료확인서, AS 확인서로도 쓰는 무료 도구입니다.',
    path: PATH,
    og: 'work-report',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<section class="hero first"><div class="wrap">
<h1>휴대폰으로 만드는 <span class="cell">작업확인서</span></h1>
<p class="lead">작업 내용을 적고 전후 사진과 고객 서명을 넣으면 확인서가 나옵니다. 그 자리에서 바로 보내세요.</p>
<button class="btn" type="button" data-start>바로 시작하기</button>
<p class="small">무료입니다. 가입도 앱 설치도 없습니다.</p>
</div></section>
<div id="app"><noscript><p class="wrap">이 도구는 자바스크립트를 켜야 쓸 수 있습니다.</p></noscript></div>
<div class="about">
<section class="sec desk"><div class="wrap">
<h2>쓰는 순서</h2>
<ol class="steps">${steps.map(s => `<li><span>${s}</span></li>`).join('')}</ol>
</div></section>
<section class="sec"><div class="wrap">
<h2>되는 일</h2>
<ul class="ticks">${does.map(s => `<li>${s}</li>`).join('')}</ul>
<h3 style="margin-top:38px">안 되는 일</h3>
<ul class="ticks no">${not.map(s => `<li>${s}</li>`).join('')}</ul>
</div></section>
<section class="sec desk"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(questions)}
</div></section>
<section class="sec"><div class="wrap">
${BUSINESS
  ? `<h2>우리 회사 양식으로 쓰기</h2>
<p>쓰던 종이 양식을 사진으로 보내 주시면, 같은 모양으로 나오는 휴대폰 서류를 만들어 드립니다.</p>
<div class="links" style="grid-template-columns:1fr"><a href="/custom/phone">본보기 눌러 보기</a><a href="/custom">값과 순서 보기</a></div>`
  : `<h2>함께 쓰면 좋은 것</h2>
<div class="links" style="grid-template-columns:1fr"><a href="/phone/monthly-statement">휴대폰 월말 거래명세서</a><a href="/excel/quote">견적서와 거래명세서 엑셀</a></div>`}
</div></section>
</div>`,
  })
    .replace('</head>', () => `<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="작업확인서">\n<style>${css}</style>\n<script>${early}</script>\n</head>`);
}
