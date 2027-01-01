// 회원권 환불금 쪽: 적는 칸과, 검색으로 온 사람이 읽을 글. 칸의 움직임은 refund.js, 계산은 refund-calc.js 에 있다
// 읽고 쓴 것(2026년 12월): 방문판매 등에 관한 법률 제2조 제10호, 제30·31·32·52조, 시행규칙 제22조, 공정거래위원회 고시 제2019-9호, 체육시설의 설치·이용에 관한 법률 시행령 제21조의3,
// 여신전문금융업법 제19조 ④, 전자상거래법 제17조. 별표 3의2 와 고시의 별표는 원문이 열리지 않아 생활법령정보와 소비자24, 한국소비자원의 글을 검색으로 읽었다
import { CALCS } from '../calcs.mjs';
import { customerNote } from '../excel-tools.mjs';
import { crumbLd, esc, faq, faqLd, shell } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';
import { count, day, money } from './parts.mjs';
import { keepWords as keep } from './shared.js';

const PATH = '/calc/refund';
const NAME = '회원권 환불금 계산기';

const law = (name, article, text = `제${article}조`) => `<a href="https://www.law.go.kr/법령/${name}/제${article}조">${text}</a>`;
const visit = (article, text) => law('방문판매등에관한법률', article, text);
const RULE = '<a href="https://www.law.go.kr/행정규칙/계속거래등의해지·해제에따른위약금및대금의환급에관한산정기준">공정거래위원회 고시</a>';
const LIFE = '<a href="https://easylaw.go.kr/CSP/CnpClsMain.laf?ccfNo=4&amp;cciNo=1&amp;cnpClsNo=2&amp;csmSeq=1453&amp;popMenu=ov">생활법령정보</a>';

const notFor = [
  ['학원과 교습소', '기준이 다르고 위약금이 없습니다. <a href="/calc/academy-refund">학원비 환불금 계산기</a>를 쓰세요.'],
  ['한 달보다 짧은 요가, 필라테스 이용권', '위의 법은 한 달 이상인 회원권에 맞춘 것입니다. 더 짧으면 계약서를 먼저 보세요.'],
  ['골프장, 콘도 회원권', '돈을 맡겨 두는 회원권이라 돌려받는 규칙이 다릅니다.'],
];

const questions = [
  ['위약금은 꼭 10%인가요?', `10%까지라는 뜻입니다. 헬스, 요가, 필라테스는 위약금이 전체 요금의 10%를 넘을 수 없습니다(${RULE}). 계약서에 더 적게 적혀 있으면 그대로 합니다.`],
  ['나오지 않은 날도 쓴 것으로 보나요?', '기간제는 그렇습니다. 나올 수 있었던 날이면 나오지 않았어도 지난 날로 셉니다. 횟수제는 나온 횟수만 셉니다. 가게에 말하고 쉰 날은 \'쉰 날\'에 적으면 빼고 계산합니다.'],
  ['싸게 산 회원권인데 원래 값으로 빼겠다고 하면요?', '실제로 낸 돈으로 계산하는 것이 원칙입니다(<a href="https://consumer.go.kr/user/bbs/consumer/380/940/bbsDataView/2902.do">소비자24의 답변</a>). 2026년 7월에 나온 요가·필라테스 표준약관도 그렇습니다(<a href="https://segye.com/newsView/20260720510834">세계일보</a>). 다만 원래 값으로 뺀다고 계약서에 적고 분명히 설명했으면 인정되는 때도 있어서 다툼이 많습니다.'],
  ['\'환불 불가\'라고 적힌 회원권은요?', `그래도 돌려받을 수 있습니다. 한 달 이상 쓰는 회원권은 기간 중에 언제든지 그만둘 수 있고(${visit('31', '방문판매법 제31조')}), 손님에게 불리하게 정한 것은 효력이 없습니다(${visit('52')}).`],
  ['카드 수수료도 빼나요?', `빼지 못합니다. 카드 수수료는 가게가 내는 돈이고 손님에게 넘기면 안 됩니다(${law('여신전문금융업법', '19', '여신전문금융업법 제19조')}).`],
  ['인터넷으로 사고 아직 안 썼어요.', `산 지 7일이 지나지 않았고 시작하지 않았으면 위약금 없이 모두 돌려받을 수 있습니다(${law('전자상거래등에서의소비자보호에관한법률', '17', '전자상거래법 제17조')}).`],
  ['피부관리나 네일 회원권에도 맞나요?', '횟수로 산 것이면 맞습니다. 이때도 위약금은 전체 요금의 10%까지입니다(<a href="https://www.kca.go.kr/odr/bj/br/osBjDecisionExamDetW.do?dataStts=Y&amp;brdId=00000007&amp;seq=1003163823">한국소비자원 분쟁조정 사례</a>).'],
  ['서비스로 받은 달은 어떻게 하나요?', '계약서에 어떻게 적혀 있는지에 따라 다릅니다. 계약서의 끝나는 날로 계산해 보고, 서로 말이 다르면 1372에 물어보세요.'],
  ['돈을 언제까지 돌려주나요?', `3영업일 안입니다. 토요일, 일요일, 공휴일은 빼고 셉니다. 그보다 늦으면 늦은 날만큼 이자를 더해야 합니다(${visit('32', '방문판매법 제32조')}, <a href="https://www.law.go.kr/법령/체육시설의설치ㆍ이용에관한법률시행령/제21조의3">체육시설법 시행령 제21조의3</a>).`],
  ['이 금액대로 꼭 받을 수 있나요?', '법과 고시의 기준으로 계산한 금액이고 법률 상담은 아닙니다. 계약서에 손님에게 더 좋은 약속이 있으면 그것을 따릅니다. 이야기가 되지 않으면 1372 소비자상담센터(국번 없이)에 물어보세요.'],
  ['여기에 적은 내용이 이 사이트로 넘어오나요?', '아니요. 계산도 글도 지금 쓰는 휴대폰이나 컴퓨터 안에서만 만들고, 저장하지 않습니다. 화면을 닫으면 사라집니다.'],
];

const months = `<div class="months" role="group" aria-label="몇 개월짜리인지">${[1, 3, 6, 12].map(n => `<button type="button" data-months="${n}" aria-pressed="false">${n}개월</button>`).join('')}</div>`;

const calc = `<div class="calc vat float">
<div class="ask">
<fieldset class="kind"><legend>어떤 회원권인가요?</legend><div><label><input type="radio" name="kind" id="days"><span>기간제</span></label><label><input type="radio" name="kind" id="times"><span>횟수제</span></label></div></fieldset>
<p class="help" id="kind-help">헬스장, 태권도장처럼 언제까지 쓰는 것은 기간제, PT나 필라테스처럼 몇 번 쓰는 것은 횟수제입니다.</p>
<div id="rest-of" hidden>
${money('paid', '실제로 낸 돈', '가입비를 더하고, 할인받았으면 할인한 값으로 적으세요. 락커 보증금은 빼세요.', '360,000')}
<div id="days-ask" hidden>
${day('start', '시작한 날', '계약서에 적힌 첫날입니다.', '<p class="say bad" id="start-say" role="status"></p>')}
${day('end', '끝나는 날', '처음 계약한 날입니다. 쉬어서 뒤로 미룬 날은 넣지 마세요.', months)}
${day('quit', '그만두는 날', '그만두겠다고 가게에 알린 날입니다.')}
</div>
<div id="times-ask" hidden>
${count('all', '모두 몇 번', '회', '덤으로 받은 횟수도 계약서에 적혀 있으면 넣으세요.', '30')}
${count('used', '지금까지 쓴 횟수', '회', '한 번도 안 썼으면 0을 적으세요.', '8')}
</div>
<fieldset class="kind ours"><legend>누구 사정으로 그만두나요?</legend><div><label><input type="radio" name="side" id="theirs" checked><span>손님 사정</span></label><label><input type="radio" name="side" id="ours"><span>가게 사정</span></label></div></fieldset>
<p class="help" id="ours-help" hidden>가게가 쉬거나 문을 닫아서 그만두는 때입니다. 위약금을 빼지 않고 더합니다.</p>
<div class="faq"><details id="more"><summary>쉰 날, 사은품, 보증금이 있나요?</summary>
${count('rest', '쉰 날', '일', '가게에 말하고 쉰 날만 적으세요.', '14')}
<div id="gift-field">${money('gift', '돌려주지 않은 사은품의 값', '가입할 때 값을 적고 서명한 것만 뺄 수 있습니다.', '30,000')}</div>
${money('deposit', '보증금', '락커나 열쇠 보증금은 모두 돌려줍니다.', '10,000')}</details></div>
</div>
</div>
<div id="result" aria-live="polite">
<p class="wait" id="wait"></p>
<div id="out" hidden>
<dl class="answer"><div><dt>환불금</dt><dd id="o-top"></dd></div><div id="when"><dt id="when-name">언제까지</dt><dd id="o-when"></dd></div></dl>
<div class="why" id="why"></div>
<dl class="few" id="lines"></dl>
<p class="why">계약서에 손님에게 더 좋은 약속이 있으면 그것을 따릅니다. <a class="keep" href="#not">이 계산기가 안 맞는 때</a></p>
</div>
</div>
</div>
<p class="note">법과 고시의 기준으로 계산한 금액이며 법률 상담이 아닙니다. 적은 것은 저장하지 않고, 이 사이트로 넘어오지도 않습니다.</p>`;

const row = (name, amount) => `<dt><span>${name}</span></dt><dd>${amount}원</dd>`;
const side = `<div id="mine" hidden>
<h2>상대에게 보낼 글</h2>
<p class="letter" id="letter"></p>
<div class="go"><button class="btn" id="send" type="button" hidden>글로 보내기</button><button class="btn" id="copy" type="button">글 복사하기</button></div>
<p class="say" id="said" role="status"></p>
<textarea class="letter" id="by-hand" rows="9" readonly hidden aria-label="보낼 글"></textarea>
<h2>다음에 할 일</h2>
<ul class="ticks"><li>말로만 하지 말고 <a href="/guide/membership-contract-forms">해지·환불 신청서</a>에 적어 한 장씩 나누어 가지세요.</li><li>이야기가 되지 않으면 1372 소비자상담센터(국번 없이)에 물어보세요.</li></ul>
</div>
<div id="example">
<h2>이렇게 계산합니다</h2>
<p>지어낸 헬스장입니다. 6개월(180일)에 36만 원을 내고 60일이 지나 그만둡니다.</p>
<div class="calc vat"><dl class="few">${row('실제로 낸 돈', '360,000')}${row('이용한 만큼<small>360,000원 ÷ 180일 × 60일</small>', '-120,000')}${row('위약금 10%', '-36,000')}${row('<b>환불금</b>', '204,000')}</dl></div>
</div>`;

const text = `<h2>환불금은 이렇게 정해집니다</h2>
<p>${keep(`낸 돈에서 이용한 만큼과 위약금을 뺍니다(${visit('32', '방문판매 등에 관한 법률 제32조')}). 헬스, 요가, 필라테스의 위약금은 전체 요금의 10%까지입니다(${RULE}).`)}</p>
<p>${keep(`가게가 쉬거나 문을 닫아서 그만두는 것이면 위약금을 빼지 않고 오히려 10%를 더합니다. 헬스장과 태권도장은 따로 정해 둔 것이 없으면 이것이 기준입니다(${LIFE}).`)}</p>
<h2 id="not">이 계산기가 안 맞는 때</h2>
<ul class="ticks no">${notFor.map(([when, why]) => `<li><b>${when}</b><br>${keep(why)}</li>`).join('')}</ul>
<h2>회원권을 파는 가게라면</h2>
<p>환불 기준을 적은 계약서에 서명을 받아 두면 그만두실 때 말이 달라지지 않습니다. ${keep(`석 달 이상, 10만 원 이상인 회원권은 계약서를 꼭 드려야 합니다(${visit('30', '방문판매법 제30조')}).`)}</p>
<p class="go"><a class="btn" href="/guide/membership-contract-forms">회원가입서 양식 받기</a> <a class="btn line" href="/custom/sign">태블릿으로 받는 본보기</a></p>
<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keep(a)]))}`;

export async function page() {
  const [script, css, more, own] = await Promise.all([bundle('../calc/refund.js'), bundle('../calc/calc.css'), bundle('../calc/vat.css'), bundle('../calc/refund.css')]);
  return shell({
    title: '헬스장·PT·필라테스 환불 계산기, 위약금 10%와 환불금',
    desc: '낸 돈과 기간이나 횟수를 적으면 이용한 만큼과 위약금 10%를 뺀 환불금이 나옵니다. 언제까지 돌려주는지와 상대에게 보낼 글까지 만들어 줍니다.',
    path: PATH,
    og: 'refund',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>회원권 환불금 계산기</h1>
<p class="lead">헬스장, PT, 필라테스, 태권도장을 중간에 그만둘 때 돌려줄 돈입니다. 상대에게 보낼 글도 나옵니다.</p>
<noscript><p class="tip">이 도구는 자바스크립트를 켜야 쓸 수 있습니다.</p></noscript>
<div class="two"><div>
${calc}
</div><div>
${side}
</div></div>
</div>
</div>

<section class="sec desk"><div class="wrap"><div class="text">
${text}
</div></div></section>

<section class="sec"><div class="wrap">
${customerNote()}<h2>함께 쓰는 도구</h2>
<div class="links"><a href="/excel/member-list">회원관리 엑셀 (무료)</a><a href="/excel/customer-list">고객관리 엑셀 (무료)</a><a href="/guide/membership-contract-forms">회원가입서와 PT 계약서 양식</a><a href="/guide/price-notice-for-gyms">가게 안에 붙일 가격표시제 양식</a><a href="/calc/academy-refund">학원비 환불금 계산기</a><a href="/phone/consent-form">동의서 만들고 서명받기</a><a href="/guide/closing-notice-for-shops">휴무 안내문 양식과 문구</a>${CALCS.filter(c => ![PATH, '/calc/academy-refund'].includes(c.path)).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css}${more}${own}</style>\n</head>`);
}
