// 학원비 환불금 쪽: 적는 칸과, 검색으로 온 사람이 읽을 글. 칸의 움직임은 academy.js, 계산은 refund-calc.js 에 있다
// 읽고 쓴 것(2026년 12월): 학원의 설립·운영 및 과외교습에 관한 법률 제2·18·23조, 시행령 제18조와 별표 4(2020. 3. 31. 개정본).
// 별표 4 는 국가법령정보센터의 글을 검색으로 읽었다. 딱 3분의 1이 지난 때는 강남서초교육지원청의 답변(한국소비자원 질의회신 2009-10-15), 인터넷 강의는 법제처의 해석을 따랐다
import { CALCS } from '../calcs.mjs';
import { crumbLd, esc, faq, faqLd, shell } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';
import { count, money } from './parts.mjs';
import { keepWords as keep } from './shared.js';

const PATH = '/calc/academy-refund';
const NAME = '학원비 환불금 계산기';

const school = (article, text = `제${article}조`) => `<a href="https://www.law.go.kr/법령/학원의설립ㆍ운영및과외교습에관한법률/제${article}조">${text}</a>`;
const TABLE = '<a href="https://www.law.go.kr/lsBylInfoPLinkR.do?bylBrNo=00&amp;bylCls=BE&amp;bylNo=0004&amp;lsNm=%ED%95%99%EC%9B%90%EC%9D%98+%EC%84%A4%EB%A6%BD%E3%86%8D%EC%9A%B4%EC%98%81+%EB%B0%8F+%EA%B3%BC%EC%99%B8%EA%B5%90%EC%8A%B5%EC%97%90+%EA%B4%80%ED%95%9C+%EB%B2%95%EB%A5%A0+%EC%8B%9C%ED%96%89%EB%A0%B9">학원법 시행령 별표 4</a>';

const notFor = [
  ['태권도장, 수영장, 헬스장', '학원이 아니라 체육시설입니다. <a href="/calc/refund">회원권 환불금 계산기</a>를 쓰세요.'],
  ['학원이 문을 닫거나 수업을 할 수 없게 된 때', '지난 날만큼만 빼고 모두 돌려줍니다. 30일 가운데 10일이 지났으면 3분의 2입니다.'],
  ['인터넷 강의', '실제로 들은 만큼만 빼고 돌려줍니다(<a href="https://www.moleg.go.kr/lawinfo/nwLwAnInfo.mo?mid=a10106020000&amp;cs_seq=352082&amp;rowIdx=1983">법제처의 해석</a>).'],
  ['독서실', '붙여 둔 하루 값에 지난 날을 곱해서 뺍니다.'],
  ['문화센터, 평생교육원, 자동차운전학원', '학원법의 학원이 아니어서 기준이 따로 있습니다.'],
];

const questions = [
  ['빠진 날도 지나간 수업인가요?', `네. 나온 횟수가 아니라 그만두는 날까지 지나간 수업 시간으로 계산합니다(${TABLE}). 한 번 수업이 모두 같은 길이면 횟수로 세어도 같습니다. 길이가 다르면 시간으로 적으세요.`],
  ['딱 3분의 1이 지났으면요?', '그때까지는 3분의 2를 돌려줍니다. 12번 가운데 4번이 지났으면 3분의 2, 5번째 수업이 시작된 뒤면 2분의 1입니다(<a href="https://gnscedu.sen.go.kr/CMS/civilapp/civilapp0a/civilapp0a03/civilapp0a0301/1290703_4489.html">강남서초교육지원청 답변</a>).'],
  ['위약금도 내나요?', '아니요. 학원은 위약금을 따로 빼지 않습니다. 위의 표대로 돌려주면 됩니다.'],
  ['\'환불 불가\'라고 적혀 있으면요?', `그래도 법에 정한 만큼 돌려줘야 합니다(${school('18', '학원법 제18조')}). 돌려주지 않으면 300만 원 이하의 과태료를 물 수 있습니다(${school('23')}).`],
  ['교습소나 개인 과외도 같나요?', `네. 학원, 교습소, 개인과외 모두 같은 기준입니다(${school('18', '학원법 제18조')}).`],
  ['차량비와 재료비도 돌려받나요?', `교습비와 함께 낸 돈이면 같이 계산합니다. 학원에 내는 모든 돈을 한데 묶어 정해 두었기 때문입니다(${school('2', '학원법 제2조')} 제6호). 이미 받아서 쓴 교재의 값은 학원에 물어보세요.`],
  ['학원이 돌려주지 않으면요?', '학원이 있는 곳의 교육지원청에 말씀하세요. 1372 소비자상담센터(국번 없이)에도 물어볼 수 있습니다.'],
  ['여기에 적은 내용이 이 사이트로 넘어오나요?', '아니요. 계산도 글도 지금 쓰는 휴대폰이나 컴퓨터 안에서만 만들고, 저장하지 않습니다. 화면을 닫으면 사라집니다.'],
];

const calc = `<div class="calc vat float">
<div class="ask">
${money('fee', '한 달 교습비', '재료비, 차량비처럼 함께 낸 돈도 더하세요.', '240,000')}
${count('all', '그만두는 달의 수업', '번', '한 달에 모두 몇 번인지 적으세요. 수업마다 길이가 다르면 시간으로 적으세요.', '12')}
${count('passed', '그 가운데 지나간 수업', '번', '빠진 날도 넣어서 세세요. 아직 시작하지 않았으면 0입니다.', '3')}
<div class="faq"><details id="more"><summary>여러 달 치를 미리 냈나요?</summary>
${count('ahead', '아직 시작하지 않은 달', '달', '석 달 치를 내고 첫 달에 그만두면 2입니다.', '2')}</details></div>
</div>
<div id="result" aria-live="polite">
<p class="wait" id="wait"></p>
<div id="out" hidden>
<dl class="answer"><div><dt>환불금</dt><dd id="o-top"></dd></div><div id="when"><dt>오늘 그만두면</dt><dd id="o-when"></dd></div></dl>
<div class="why" id="why"></div>
<dl class="few" id="lines"></dl>
<p class="why">학원과 교습소, 개인과외에 맞는 계산입니다. <a class="keep" href="#not">이 계산기가 안 맞는 때</a></p>
</div>
</div>
</div>
<p class="note">학원법의 기준으로 계산한 금액이며 법률 상담이 아닙니다. 적은 것은 저장하지 않고, 이 사이트로 넘어오지도 않습니다.</p>`;

const row = (name, amount) => `<dt><span>${name}</span></dt><dd>${amount}원</dd>`;
const side = `<div id="mine" hidden>
<h2>상대에게 보낼 글</h2>
<p class="letter" id="letter"></p>
<div class="go"><button class="btn" id="send" type="button" hidden>글로 보내기</button><button class="btn" id="copy" type="button">글 복사하기</button></div>
<p class="say" id="said" role="status"></p>
<textarea class="letter" id="by-hand" rows="9" readonly hidden aria-label="보낼 글"></textarea>
</div>
<div id="example">
<h2>이렇게 계산합니다</h2>
<p>${keep('지어낸 영어 학원입니다. 한 달 12번에 24만 원이고 석 달 치를 미리 냈습니다. 첫 달에 3번이 지나 그만둡니다.')}</p>
<div class="calc vat"><dl class="few">${row(keep('이번 달 교습비의 3분의 2'), '160,000')}${row('시작하지 않은 2달 치', '480,000')}${row('<b>환불금</b>', '640,000')}</dl></div>
</div>`;

const text = `<h2>학원비는 이렇게 돌려줍니다</h2>
<p>${keep(`법에 정해 둔 표가 있습니다(${TABLE}). 그만둔 날부터 5일 안에 돌려줘야 합니다(${school('18', '학원법 제18조')}).`)}</p>
<div class="table"><table>
<thead><tr><th>그만두는 때</th><th>돌려주는 이번 달 교습비</th></tr></thead>
<tbody>
<tr><td>수업을 시작하기 전</td><td class="to">모두</td></tr>
<tr><td>${keep('수업의 3분의 1이 지나기 전')}</td><td class="to">${keep('3분의 2')}</td></tr>
<tr><td>${keep('수업의 2분의 1이 지나기 전')}</td><td class="to">${keep('2분의 1')}</td></tr>
<tr><td>${keep('수업의 2분의 1이 지난 뒤')}</td><td class="to">없음</td></tr>
</tbody>
</table></div>
<p>여러 달 치를 미리 냈으면 이번 달만 이 표대로 하고, 시작하지 않은 달은 모두 돌려줍니다.</p>
<h2 id="not">이 계산기가 안 맞는 때</h2>
<ul class="ticks no">${notFor.map(([when, why]) => `<li><b>${when}</b><br>${keep(why)}</li>`).join('')}</ul>
<h2>학원을 하시면</h2>
<p>등록할 때 돌려주는 기준을 적은 종이에 서명을 받아 두면 그만둘 때 말이 달라지지 않습니다. 이 표가 그대로 적힌 수강신청서 빈 양식이 있습니다.</p>
<p class="go"><a class="btn" href="/guide/enrollment-forms-for-academies">수강신청서 양식 받기</a> <a class="btn line" href="/custom/sign">태블릿으로 받는 본보기</a></p>
<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keep(a)]))}`;

export async function page() {
  const [script, css, more, own] = await Promise.all([bundle('../calc/academy.js'), bundle('../calc/calc.css'), bundle('../calc/vat.css'), bundle('../calc/refund.css')]);
  return shell({
    title: '학원비 환불 계산기, 학원 환불 규정대로 돌려받는 돈',
    desc: '한 달 교습비와 지나간 수업을 적으면 돌려받을 돈이 나옵니다. 3분의 2인지 2분의 1인지, 언제까지 돌려주는지와 학원에 보낼 글까지 알려 줍니다.',
    path: PATH,
    og: 'academy-refund',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>학원비 환불금 계산기</h1>
<p class="lead">학원을 중간에 그만둘 때 돌려받는 돈입니다. 한 달 교습비와 지나간 수업만 적으세요.</p>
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
<h2>함께 쓰는 도구</h2>
<div class="links"><a href="/excel/member-list">회원관리 엑셀 (무료)</a><a href="/guide/enrollment-forms-for-academies">학원 수강신청서와 태권도 입관원서 양식</a><a href="/guide/tuition-payment-certificate">연말정산에 내는 교육비납입증명서</a><a href="/guide/business-status-report">학원이 2월에 하는 사업장 현황신고</a><a href="/guide/price-change-notice-for-shops#academy">교습비 변경 안내 양식과 문구</a><a href="/calc/refund">회원권 환불금 계산기</a><a href="/guide/photo-and-privacy-consent-forms">초상권 동의서와 개인정보 동의서 양식</a><a href="/phone/consent-form">동의서 만들고 서명받기</a>${CALCS.filter(c => ![PATH, '/calc/refund'].includes(c.path)).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css}${more}${own}</style>\n</head>`);
}
