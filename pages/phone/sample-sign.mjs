// 눌러 보는 본보기(/custom/sign): 손님이 적고 서명하는 종이를 휴대폰이나 태블릿으로 받는 것을 처음부터 끝까지 해 본다
import { PRICE } from '../config.mjs';
import { crumbLd, faq, faqLd, shell, won } from '../lib.mjs';

const PATH = '/custom/sign';
const law = (name, article, text) => `<a href="https://www.law.go.kr/법령/${name}/${article}">${text}</a>`;

// 맡기는 종이
const KINDS = [
  ['필라테스, 요가, 헬스', '회원가입서, 회원권 계약서'],
  ['피부관리, 왁싱, 속눈썹, 네일', '시술 동의서, 고객 카드'],
  ['애견 미용, 애견 호텔', '미용 동의서, 위탁 계약서'],
  ['공방, 체험, 스튜디오', '체험 신청서, 이용 동의서'],
  ['학원, 교습소', '수강 신청서'],
  ['장비나 의상을 빌려주는 가게', '대여 확인서'],
];
// 돈을 내면 받는 것. custom.mjs 의 순서와 약속에 적은 것과 같아야 한다
const GETS = [
  '누르면 바로 열리는 <b>인터넷 주소</b>를 문자나 메일로 보내 드립니다. 앱을 깔거나 가입하지 않습니다.',
  '돈을 보내신 날부터 <b>3영업일 안에</b> 보내 드립니다. 토요일, 일요일, 공휴일은 빼고 셉니다.',
  '가게의 약속과 개인정보 문장은 <b>쓰시던 종이의 것을 그대로</b> 옮깁니다. 문장을 법률로 검토해 드리지는 않습니다.',
  '받으신 날부터 <b>7일 안에는</b> 까닭을 묻지 않고 돈을 돌려 드립니다.',
];
const DOES = [
  '직원이 적을 것과 손님이 적을 것을 나눕니다. 손님에게는 손님 것만 큰 글씨로 보입니다.',
  '꼭 적을 칸이 비었으면 그 칸으로 데려갑니다. 서명은 종이를 보고 나서 합니다.',
  '미성년자를 고르면 보호자의 이름, 전화번호, 서명을 받습니다.',
  '횟수에 값을 곱하는 것 같은 셈은 저절로 합니다.',
  '손님이 들고 있는 동안에는 그 서류만 보입니다. 직원이 단추를 꾹 눌러야 다른 손님의 기록이 나옵니다.',
];
const NOT = [
  '앞에 계신 손님에게만 받습니다. 손님 휴대폰으로 링크를 보내 받지는 못합니다.',
  '누가 서명했는지 확인해 주지 않습니다.',
  '받은 서류는 받은 기기에만 있습니다. 여러 대가 함께 볼 수 없습니다.',
  '출석, 남은 횟수, 결제를 관리해 주지는 않습니다.',
];
const FAQ = [
  ['무료로 쓸 수 있는 것도 있나요?', '네. 정해진 모양에 우리 가게 문장만 넣어도 괜찮으시면 무료 <a href="/phone/consent-form">동의서 만들고 서명받기</a>를 먼저 써 보세요. 맞춤 제작은 쓰던 종이의 칸과 모양을 되도록 그대로 옮기고, 회원권 값 같은 계산도 넣을 때 맡기시면 됩니다.'],
  ['우리 태블릿에서도 되나요?', '이 본보기를 그 태블릿에서 열어, 서명하고 PDF로 저장하는 데까지 해 보세요. 만들어 드리는 것도 같은 방식입니다. 잘 안 되는 곳이 있으면 기기 이름을 함께 적어 주세요. 답할 때 알려 드립니다.'],
  ['앞뒤 두 장짜리 계약서도 되나요?', '네. 둘째 장의 약관까지 읽고 서명하게 만들 수 있습니다. 한 장짜리보다 돈이 더 듭니다. 종이를 보고 정한 값을 먼저 알려 드립니다.'],
  ['휴대폰에 한 서명도 종이에 한 것과 같나요?', `전자서명이라는 까닭만으로 서명의 효력이 없어지지는 않습니다(${law('전자서명법', '제3조', '전자서명법 제3조')}). 다만 누가 서명했는지는 확인해 주지 않으니, 앞에 계신 분께 직접 받고 한 부를 바로 보내 드리세요. 큰돈이 걸린 계약이면 본인 확인이 되는 전자계약이나 종이 계약서를 쓰세요.`],
  ['손님의 개인정보가 too-liz로 오나요?', '아니요. 손님이 적은 것과 서명은 받은 기기 안에만 남습니다. 저희에게도, 다른 곳에도 보내지 않습니다. 대신 기기를 바꾸거나 인터넷 기록을 지우면 없어질 수 있으니, 받은 날 PDF로 저장해 두세요.'],
  ['다달이 내는 돈이 있나요?', `없습니다. 양식 하나에 ${won(PRICE)}원이고 한 번만 내십니다. 휴대폰 서류는 적어도 1년 동안 열리고, 그만둘 때는 한 달 전에 알려 드립니다.`],
  ['적힌 문장을 우리 가게에 그대로 써도 되나요?', '본보기의 문장은 지어낸 가게의 예시입니다. 그만두실 때 돌려 드릴 돈이나 개인정보를 가지고 있는 기간은 가게마다 다릅니다. 회원권 계약서에 꼭 적을 것과 환불금 계산하는 법은 <a href="/guide/membership-contract-forms">회원가입서와 PT 계약서 안내 글</a>에, 동의서에 적을 것은 <a href="/guide/consent-forms-for-shops">시술, 운동, 체험 동의서 안내 글</a>에 있습니다.'],
];

// script: 묶은 자바스크립트, css: form.css
export function sampleSign({ script, css }) {
  return shell({
    title: '회원가입서와 동의서를 태블릿으로 받기, 쓰던 양식 그대로 | too-liz',
    desc: `쓰던 회원가입서나 동의서를 사진으로 보내 주시면, 손님이 휴대폰이나 태블릿에 적고 서명하게 만들어 드립니다. 양식 하나에 ${won(PRICE)}원, 한 번만 냅니다. 필라테스 가입서로 먼저 눌러 보세요.`,
    path: PATH,
    og: 'custom-sign',
    current: 'custom',
    jsonld: [crumbLd('회원가입서 본보기', PATH), faqLd(FAQ)],
    script,
    body: `<section class="hero first"><div class="wrap">
<p class="lead"><b>예시</b> 가게와 이름, 전화, 금액은 지어냈습니다.</p>
<h1>회원가입서를 <span class="cell">태블릿으로</span> 받기</h1>
<p class="lead">손님이 휴대폰이나 태블릿에 적고 손가락으로 서명하면, 쓰던 종이 모양으로 나옵니다. 쓰던 양식 하나에 <b>${won(PRICE)}원</b>이고 한 번만 냅니다.</p>
<p class="lead">필라테스 가입서로 처음부터 끝까지 해 보세요.</p>
</div></section>
<section class="first screen">
<h2 class="step">1. 쓰던 종이</h2>
<p class="say">손으로 받으면 이런 곳이 남습니다. 전화번호 끝자리를 알아볼 수 없고, 몸 상태에 동의하는지 표시하지 않았고, 서명도 빠졌습니다.</p>
<a class="shot" href="/s/img/signup-before.png"><img src="/s/img/signup-before.png" width="1406" height="1988" alt="손으로 적은 필라테스 회원가입서. 알아볼 수 없는 전화번호, 표시하지 않은 동의, 비어 있는 서명 칸에 빨간 동그라미를 쳤다"></a>
</section>
<div id="app"><noscript><p class="wrap">자바스크립트를 켜야 눌러 볼 수 있습니다.</p></noscript></div>
<div class="about"><section class="sec desk"><div class="wrap">
<h2>우리 가게 양식으로 만들려면</h2>
<p>쓰던 종이를 사진으로 보내 주세요. 종이 한 장에 <b>${won(PRICE)}원</b>입니다. 부가세가 들어 있고, 한 번만 냅니다. 만든 화면을 먼저 보고 정하시면 됩니다.</p>
<ul class="ticks">${GETS.map(s => `<li>${s}</li>`).join('')}</ul>
<div class="go"><a class="btn" href="/custom#ask">양식 보내고 값 물어보기</a><a class="btn line" href="/custom">값과 순서 보기</a></div>
</div></section>
<section class="sec"><div class="wrap">
<h2>이런 종이를 맡기시면 됩니다</h2>
<ul class="ticks">${KINDS.map(([shop, papers]) => `<li><b>${shop}</b><br>${papers}</li>`).join('')}</ul>
<p style="margin-top:18px">손님이 적는 칸과 서명이 있는 종이면 다른 업종도 됩니다.</p>
</div></section>
<section class="sec desk"><div class="wrap">
<h2>되는 일</h2>
<ul class="ticks">${DOES.map(s => `<li>${s}</li>`).join('')}</ul>
<h3 style="margin-top:38px">안 되는 일</h3>
<ul class="ticks no">${NOT.map(s => `<li>${s}</li>`).join('')}</ul>
</div></section>
<section class="sec"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(FAQ)}
</div></section></div>`,
  }).replace('</head>', () => `<style>${css}</style>\n</head>`);
}
