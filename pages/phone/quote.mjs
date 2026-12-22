// 견적서 쪽: 검색으로 온 사람이 읽을 글과, 도구가 들어갈 자리
import { BUSINESS } from '../config.mjs';
import { asset, crumbLd, faq, faqLd, shell } from '../lib.mjs';

const PATH = '/phone/quote';
const NAME = '휴대폰으로 만드는 견적서';

const steps = [
  '<b>받는 곳</b>과 <b>품목, 단가, 수량</b>을 적습니다. 한 번 쓴 품목은 다음부터 눌러서 고릅니다.',
  '부가세와 합계는 저절로 나옵니다. 할인과 계약금, 메모는 있을 때만 적습니다.',
  '처음 한 번만 <b>내 상호</b>를 적습니다. 도장과 계좌도 넣어 두면 서류마다 들어갑니다.',
  '나온 견적서를 확인하고 그림이나 PDF로 보냅니다.',
];

const does = [
  '지난번에 쓴 것을 본떠 새로 씁니다. 받는 곳과 품목이 그대로 들어가서, 바뀐 것만 고치면 됩니다.',
  '일이 정해지면 견적서를 거래명세서로 바꿉니다. 이전 잔액과 이미 받은 돈을 넣어 내실 금액을 보여 주고, 받은 사람의 손가락 서명을 받습니다.',
  '부가세를 따로 더할지, 단가에 포함할지, 적지 않을지 고릅니다. 합계는 숫자와 한글로 함께 나옵니다.',
  '할인을 적으면 그만큼 빼고 부가세도 맞춰 줄입니다. 돌려받은 물건은 수량 옆의 \'반품\'을 켜서 뺍니다.',
  '계약금을 적으면 남은 돈까지 나눠 적습니다. "계약할 때 300,000원, 일이 끝난 날 800,000원"처럼 나옵니다.',
  '유효 기간은 마지막 날짜로 적힙니다. 처음에는 14일 뒤로 되어 있고, 바꾸거나 비울 수 있습니다.',
  '1.5평 같은 소수 수량과 롤, 명, 식 같은 단위를 적습니다. 품목이 많으면 다음 장으로 이어집니다.',
  '식자재처럼 부가세 없는 물건도 함께 팔면, 품목마다 과세와 면세를 고릅니다.',
  '빈 견적서 양식을 뽑아 손으로 적을 수도 있습니다.',
];

const not = [
  '세금계산서는 발행하지 않습니다. 홈택스 같은 곳에서 따로 발행해야 합니다.',
  '한 달 치를 모아 한 장으로 만들지는 못합니다. 그럴 때는 <a href="/phone/monthly-statement">월말 거래명세서</a>를 쓰세요.',
  '여러 사람이 함께 쓸 수 없습니다. 적은 내용은 적은 휴대폰에만 있습니다.',
  '휴대폰을 바꿀 때 저절로 옮겨지지 않습니다. 파일로 보관해서 새 휴대폰에서 불러와야 합니다.',
];

const questions = [
  ['정말 무료인가요?', '네. 돈을 받지 않고, 가입이나 앱 설치도 없습니다. 견적서 맨 아래에 too-liz.com이라는 작은 글씨가 들어가는데, 우리 정보에서 뺄 수 있습니다.'],
  ['카카오톡으로는 어떻게 보내나요?', '견적서 아래의 \'그림으로 보내기\'나 \'PDF로 보내기\'를 누르세요. 휴대폰의 공유 창이 열리면 카카오톡이나 문자를 고릅니다. 공유 창이 없는 브라우저에서는 휴대폰에 저장되니, 카카오톡 대화방에서 그 파일을 골라 보내세요.'],
  ['도장은 어떻게 넣나요?', '우리 정보의 도장에 이름을 적으면 도장 그림을 만들어 드립니다. 종이에 찍은 도장을 사진으로 찍어 넣을 수도 있습니다. 비워 두면 그 자리에 (인)이라고 나옵니다.'],
  ['부가세는 어떻게 계산하나요?', '품목마다 10%를 계산해 원 아래를 반올림한 다음 모두 더합니다. 단가 1,000,000원이 별도면 합계는 1,100,000원입니다. 포함이면 합계는 1,000,000원이고, 그 가운데 90,909원이 부가세입니다.'],
  ['거래명세서로 어떻게 바꾸나요?', '보낸 견적서를 열어 \'거래명세서로 바꾸기\'를 누르면 같은 품목으로 거래명세서가 새로 생깁니다. 날짜와 번호는 새로 적히고, 견적서는 목록에 그대로 남습니다. 계약금을 이미 받았으면 \'이번 입금\'에 적으세요.'],
  ['값을 고쳐 다시 보내려면 어떻게 하나요?', '그 견적서를 열어 \'고치기\'를 누르세요. 번호는 그대로 있고, 날짜와 유효 기간은 새로 적으면 됩니다. 메모에 "12월 22일에 보낸 견적을 대신합니다."라고 적으면 어느 값이 마지막인지 서로 알 수 있습니다.'],
  ['적은 내용은 어디에 남나요?', '이 휴대폰의 브라우저 안에만 남습니다. 거래처 이름과 금액, 도장은 저희에게 오지 않습니다. 인터넷 기록을 지우면 함께 지워질 수 있고, 아이폰 사파리에 적은 것은 일주일 넘게 열지 않으면 지워질 수 있습니다. \'적은 서류 보관하기\'를 눌러 파일로 남겨 두세요. 휴대폰을 바꿀 때도 그 파일로 옮깁니다.'],
  ['컴퓨터에서도 되나요?', '네. 컴퓨터에서 같은 주소를 열면 됩니다. 엑셀이 편하시면 <a href="/excel/quote">견적서와 거래명세서 엑셀</a>을 받으세요. 계산하는 방법이 같습니다.'],
  ...(BUSINESS ? [['쓰던 우리 회사 양식으로도 되나요?', '네. 쓰던 종이 양식을 사진으로 보내 주시면 같은 모양으로 나오게 만들어 드립니다. 이것은 돈을 받고 하는 일입니다. <a href="/custom">맞춤 제작</a>에서 값을 보세요.']] : []),
];

// 완성된 종이. 정의의 예시를 make.mjs 로 뽑은 것이라, 종이를 고치면 다시 뽑는다
const picture = (file, name, alt) => `<figure><a class="shot" href="${asset(`img/${file}`)}"><img src="${asset(`img/${file}`)}" width="827" height="1170" loading="lazy" alt="${alt}"></a><figcaption><b>${name}</b></figcaption></figure>`;

// script: 묶은 자바스크립트, css: form.css
export function quote({ script, css }) {
  // 적은 것이 있는 사람에게 처음 온 사람의 화면이 잠깐 비치지 않게, 그리기 전에 가린다
  const early = 'try{var c=document.documentElement.classList,s=history.state||{};/^[1-9]/.test(localStorage.getItem("too-liz.form.quote"))&&c.add("used");s.depth&&s.screen!="home"&&s.screen!="sheet"&&c.add("inner")}catch(e){}';
  return shell({
    title: '휴대폰 견적서 만들기, 가입 없이 쓰는 무료 양식 | too-liz',
    desc: '품목과 단가만 적으면 부가세와 합계가 적힌 견적서가 그림이나 PDF로 나옵니다. 도장을 넣고, 일이 정해지면 거래명세서로 바꿉니다.',
    path: PATH,
    og: 'phone-quote',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<section class="hero first"><div class="wrap">
<h1>휴대폰으로 만드는 <span class="cell">견적서</span></h1>
<p class="lead">품목과 단가만 적으면 부가세와 합계가 맞춰집니다. 그 자리에서 보내고, 일이 정해지면 거래명세서로 바꾸세요.</p>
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
<h2>견적서가 거래명세서로 바뀝니다</h2>
<p>적은 품목이 그대로 넘어가서, 납품할 때 다시 적지 않습니다. 그림을 누르면 크게 보입니다.</p>
<div class="pics" style="grid-template-columns:1fr 1fr;gap:14px">
${picture('phone-quote.png', '견적서', '사무실 도배 견적서. 벽지 10롤, 도배 인건비 2명, 기존 벽지 제거까지 세 줄과 합계 1,100,000원, 유효 기간 2027년 1월 15일까지, 계약금 300,000원이 적혀 있다')}
${picture('phone-statement.png', '거래명세서', '같은 품목으로 만든 거래명세서. 줄마다 공급가액과 부가세가 나뉘어 있고, 이번 입금 300,000원을 뺀 내실 금액 800,000원과 받은 사람의 서명이 있다')}
</div>
</div></section>
<section class="sec desk"><div class="wrap">
<h2>되는 일</h2>
<ul class="ticks">${does.map(s => `<li>${s}</li>`).join('')}</ul>
<h3 style="margin-top:38px">안 되는 일</h3>
<ul class="ticks no">${not.map(s => `<li>${s}</li>`).join('')}</ul>
</div></section>
<section class="sec"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(questions)}
</div></section>
<section class="sec desk"><div class="wrap">
${BUSINESS
  ? `<h2>우리 회사 양식으로 쓰기</h2>
<p>쓰던 종이 양식을 사진으로 보내 주시면, 같은 모양으로 나오는 휴대폰 서류를 만들어 드립니다.</p>
<div class="links" style="grid-template-columns:1fr"><a href="/custom/phone">본보기 눌러 보기</a><a href="/custom">값과 순서 보기</a></div>`
  : `<h2>함께 쓰면 좋은 것</h2>
<div class="links" style="grid-template-columns:1fr"><a href="/guide/how-to-write-quote">견적서 쓰는 법</a><a href="/phone/work-report">휴대폰 작업확인서</a><a href="/phone/monthly-statement">휴대폰 월말 거래명세서</a></div>`}
</div></section>
</div>`,
  })
    .replace('</head>', () => `<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="견적서">\n<style>${css}</style>\n<script>${early}</script>\n</head>`);
}
