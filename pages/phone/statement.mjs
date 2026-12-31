// 휴대폰 월말 거래명세서 쪽: 검색으로 온 사람이 읽을 글과, 도구가 들어갈 자리
import { TRADES } from '../excel-tools.mjs';
import { crumbLd, faq, faqLd, shell } from '../lib.mjs';
import { own } from './page.mjs';

export const PATH = '/phone/monthly-statement';
const NAME = '휴대폰으로 만드는 월말 거래명세서';

const steps = [
  '<b>거래처 이름</b>을 적습니다. 나머지는 나중에 적어도 됩니다.',
  '납품할 때마다 <b>품목, 수량, 단가</b>를 적습니다. 전에 쓴 품목은 눌러서 고릅니다.',
  '돈을 받으면 <b>받은 돈</b>을 적습니다.',
  '월말에 거래처를 열어 <b>명세서 만들기</b>를 누르고, 그림이나 PDF로 보냅니다.',
];

const does = [
  '거래처마다 한 달 치 납품을 모아 더합니다.',
  '전에 못 받은 돈(미수금)을 다음 달로 넘기고 받은 돈을 뺍니다.',
  '지난번 납품을 불러와 달라진 수량과 단가만 고쳐 한 번에 적습니다.',
  '부가세를 따로 더할지, 단가에 포함할지, 적지 않을지 고릅니다. 면세 품목도 함께 적습니다.',
  '반품과 0.5kg 같은 소수 수량도 적습니다.',
  '25일 마감처럼 달 중간에 마감하는 곳에도 맞춥니다.',
  '도장을 넣습니다. 이름으로 만들거나, 찍어 둔 도장 사진을 씁니다.',
  '줄이 많으면 여러 쪽으로 나누고 쪽마다 번호를 넣습니다.',
  '명세서를 보낸 거래처는 목록에 보낸 날이 남습니다.',
];

const not = [
  '견적서는 만들지 못합니다. 견적서와 그날 한 장짜리 거래명세서는 <a href="/phone/quote">휴대폰 견적서</a>에서 만드세요.',
  '세금계산서는 발행하지 않습니다. 홈택스 같은 곳에서 따로 발행해야 합니다.',
  '여러 사람이 함께 쓸 수 없습니다. 적은 내용은 적은 휴대폰에만 있습니다.',
  '휴대폰을 바꿀 때 저절로 옮겨지지 않습니다. 파일로 보관해서 새 휴대폰에서 불러와야 합니다.',
];

const questions = [
  ['정말 무료인가요?', '네. 돈을 받지 않고, 가입이나 앱 설치도 없습니다. 명세서 맨 아래에 too-liz.com이라는 작은 글씨가 들어가는데, 내 정보에서 뺄 수 있습니다.'],
  ['적은 내용은 어디에 있나요?', '이 휴대폰에서 쓰는 브라우저(크롬, 삼성 인터넷, 사파리) 안에만 있습니다. 거래처 이름과 금액은 저희에게 오지 않습니다. 인터넷 방문 기록을 지울 때 함께 지워질 수 있고, 시크릿 창에서 적은 것은 창을 닫으면 사라집니다. 가끔 파일로 보관해 두세요.'],
  ['아이폰에서 조심할 것이 있나요?', '사파리에 적은 것은 일주일 넘게 열지 않으면 지워질 수 있습니다. 처음 적기 전에 이 화면을 홈 화면에 추가하고, 거기서 열어 적으세요. 사파리에 이미 적은 것은 홈 화면에서 연 곳에 나오지 않습니다. 파일로 보관한 다음 거기서 불러오세요.'],
  ['휴대폰을 바꾸면 어떻게 하나요?', '쓰던 휴대폰에서 \'적은 것 보관하기\'를 눌러 파일을 메일로 나에게 보내세요. 새 휴대폰에서 그 파일을 먼저 저장하고, too-liz.com의 이 화면을 열어 \'전에 쓰던 자료 불러오기\'에서 고르면 됩니다. 카카오톡으로 보낸 파일은 시간이 지나면 받을 수 없으니 메일이 낫습니다.'],
  ['세금계산서를 대신하나요?', '아니요. 거래명세서(거래명세표)는 무엇을 얼마에 납품했는지 알려 주는 서류입니다. 세금계산서는 홈택스 같은 곳에서 따로 발행하세요.'],
  ['엑셀은 없나요?', '있습니다. 컴퓨터가 있으면 <a href="/excel/monthly-statement">월말 거래명세서 엑셀</a>을 쓰세요. 계산하는 방법이 같고 명세서 모양도 거의 같습니다.'],
];

// script: 묶은 자바스크립트, css: phone.css
export function statement({ script, css }) {
  // 적은 것이 있는 사람에게 처음 온 사람의 화면이 잠깐 비치지 않게, 그리기 전에 가린다
  const early = 'try{var c=document.documentElement.classList,s=(history.state||{}).screen;/"customers":\\[\\{/.test(localStorage.getItem("too-liz.statement"))&&c.add("used");s&&s!="home"&&s!="sheet"&&c.add("inner")}catch(e){}';
  return shell({
    title: '휴대폰 월말 거래명세서 만들기, 앱 설치 없이 무료 | too-liz',
    desc: '납품한 것을 휴대폰에 적어 두면 거래처마다 한 달 치와 미수금을 더해 월말 거래명세표를 그림이나 PDF로 만듭니다. 앱 설치 없이 무료입니다.',
    path: PATH,
    og: 'phone-statement',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<section class="hero first"><div class="wrap">
<h1>휴대폰으로 만드는 <span class="cell">월말 거래명세서</span></h1>
<p class="lead">납품할 때마다 적어 두면 한 달 치를 모으고, 전에 못 받은 돈까지 더해 바로 보냅니다.</p>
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
${own() ? `${own()}\n<h3 style="margin:44px 0 8px">컴퓨터에서 쓰시나요?</h3>` : '<h2>컴퓨터에서 쓰시나요?</h2>'}
<p>컴퓨터가 있으면 엑셀이 더 편합니다. 같은 명세서를 엑셀에서 뽑고 인쇄할 수 있습니다.</p>
<div class="links" style="grid-template-columns:1fr"><a href="/excel/monthly-statement">월말 거래명세서 엑셀</a><a href="/#files">다른 무료 엑셀</a>${TRADES.map(([to, name]) => `<a href="${to}">${name}</a>`).join('')}</div>
</div></section>
</div>`,
  })
    .replace('</head>', () => `<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="거래명세서">\n<style>${css}</style>\n<script>${early}</script>\n</head>`);
}
