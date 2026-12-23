// 눌러 보는 본보기(/custom/phone): 가게에서 쓰던 종이가 휴대폰 서류가 되어 같은 모양으로 나오는 것을 보여 준다
import { PRICE } from '../config.mjs';
import { crumbLd, shell, won } from '../lib.mjs';

const PATH = '/custom/phone';

// 돈을 내면 받는 것. custom.mjs 의 순서와 약속에 적은 것과 같아야 한다
const GETS = [
  '누르면 바로 열리는 <b>인터넷 주소</b>를 문자나 메일로 보내 드립니다. 앱을 깔거나 가입하지 않습니다.',
  '돈을 보내신 날부터 <b>3영업일 안에</b> 보내 드립니다. 토요일, 일요일, 공휴일은 빼고 셉니다.',
  '값이 오르면 <b>직접 고쳐 적으시면</b> 됩니다. 다음 서류부터 그 값이 채워지고, 돈은 더 들지 않습니다.',
  '주문서처럼 날짜가 중요한 서류는 <b>날이 가까운 것부터</b> 보이게 해 드립니다.',
  '적은 내용은 <b>적은 휴대폰 안에만</b> 남습니다. 다른 휴대폰에서 함께 보지는 못합니다.',
];

// script: 묶은 자바스크립트, css: form.css
export function sample({ script, css }) {
  return shell({
    title: '쓰던 종이 양식이 휴대폰 서류로, 눌러 보는 본보기 | too-liz',
    desc: `떡집에서 쓰던 종이 주문서를 휴대폰에서 칸만 채워 같은 모양으로 뽑는 본보기입니다. 쓰던 양식 하나에 ${won(PRICE)}원입니다.`,
    path: PATH,
    og: 'custom',
    current: 'custom',
    jsonld: [crumbLd('휴대폰 서류 본보기', PATH)],
    script,
    body: `<section class="hero first"><div class="wrap">
<p class="lead"><b>예시</b> 가게와 이름, 전화, 금액은 지어냈습니다.</p>
<h1>쓰던 종이가 <span class="cell">휴대폰 서류로</span></h1>
<p class="lead">쓰던 종이를 사진으로 보내 주시면 이렇게 만들어 드립니다. 하나에 <b>${won(PRICE)}원</b>입니다.</p>
<p class="lead">떡집에서 쓰던 주문서입니다. 아래에서 칸을 고쳐 보시면, 같은 모양의 서류가 바로 바뀝니다.</p>
</div></section>
<section class="first screen">
<h2 class="step">1. 쓰던 종이</h2>
<p class="say">합계를 손으로 더해 <b>298,000원</b>으로 적었습니다. 3,000원이 모자랍니다.</p>
<a class="shot" href="/s/img/order-before.png"><img src="/s/img/order-before.png" width="1406" height="1988" alt="합계를 손으로 더한 떡집 주문서"></a>
</section>
<div id="app"><noscript><p class="wrap">자바스크립트를 켜야 눌러 볼 수 있습니다.</p></noscript></div>
<div class="about"><section class="sec desk"><div class="wrap">
<h2>우리 가게 양식으로 만들려면</h2>
<p>쓰던 종이 양식을 사진으로 보내 주세요. 서류 하나에 <b>${won(PRICE)}원</b>입니다. 부가세가 들어 있고, 한 번만 냅니다. 만든 화면을 먼저 보고 정하시면 됩니다.</p>
<ul class="ticks">${GETS.map(s => `<li>${s}</li>`).join('')}</ul>
<div class="go"><a class="btn" href="/custom#phone">값과 맡기는 순서 보기</a></div>
<p style="margin-top:22px">쓰던 종이와 모양이 달라도 괜찮으시면 무료 <a href="/phone/order-form">예약 주문서</a>를 먼저 써 보세요. 주문이 찾는 날 순서로 모입니다.</p>
<p>손님께 서명을 받는 종이라면 <a href="/custom/sign">회원가입서 본보기</a>를 눌러 보세요. 손님에게 건네 적고 서명받는 데까지 해 볼 수 있습니다.</p>
</div></section></div>`,
  }).replace('</head>', () => `<style>${css}</style>\n</head>`);
}
