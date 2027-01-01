// 원천징수 계산 쪽: 계산하는 칸과, 검색으로 온 사람이 읽을 글. 칸의 움직임은 withholding.js 에 있다
import { soldNote } from '../excel-tools.mjs';
import { CALCS } from '../calcs.mjs';
import { crumbLd, esc, faq, faqLd, shell } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';

const PATH = '/calc/withholding';
const NAME = '프리랜서 3.3%, 2.2% 계산기';

// '3.3%' 와 '로', '1월' 과 '1일부터', '126)' 과 '에', '이택스)' 와 '에서' 사이에서 줄이 갈라지지 않게 한다
const keep = html => html.replace(/[\d.]+%[가-힣]+|\d+월 \d+일[가-힣]*|[\d가-힣]+\)[가-힣]+/g, '<span class="keep">$&</span>');

// 규칙의 근거는 법 조문이다: 소득세법 제127조부터 제129조, 제144조의5, 제156조, 제164조의3, 같은 법 시행령 제149조의3과 제184조
const notFor = [
  ['직원처럼 일하는 분', '정한 시간에 나와 사장님이 시키는 대로 일하면, 계약서에 프리랜서라고 적고 3.3%를 떼어도 직원으로 볼 수 있습니다. 그러면 4대 보험료와 수당을 나중에 한꺼번에 내야 할 수 있습니다. 맞는 일과 틀린 일은 <a href="/guide/part-time-freelancer-tax">알바를 3.3%로 하면</a>에 나누어 두었습니다. 헷갈리면 고용노동부(국번 없이 1350)에 물어보세요.'],
  ['직원 월급과 일용직 일당', '계산이 다릅니다. 하루만 부른 분은 <a href="/calc/daily-wage">일용직 일당 계산기</a>를 쓰세요. 시급으로 일하는 직원은 <a href="/calc/part-time-pay">알바 급여 계산기</a>를, 월급이거나 여러 분이면 <a href="/phone/payroll">휴대폰 급여대장</a>을 쓰세요.'],
  ['세금계산서를 받는 거래', '부가세 10%가 붙은 세금계산서를 받으면 떼지 않습니다. 부가세가 없는 계산서를 주는 강사나 프리랜서에게는 사업자등록이 있어도 뗍니다.'],
  ['세금계산서를 줄 수 없는 간이과세자', '부가세가 붙는 일을 해 준 것이면 떼지 않습니다. 어느 쪽인지 헷갈리면 126에 물어보세요.'],
  ['해외에 사는 분', '한국에서 일하면 보통 22%를 떼고, 해외에서만 일하면 떼지 않는 때가 많습니다. 보내기 전에 126에 물어보세요.'],
  ['어쩌다 한 번 강연이나 원고를 맡은 분', '8.8%를 떼는 때가 있습니다. 받는 분이 그 일을 늘 하는 강사나 작가면, 사장님이 한 번만 맡겼어도 이 계산대로 뗍니다.'],
  ['고용보험이나 산재보험에 드는 일', '배달 기사, 방문 강사, 예술인처럼 보험료를 따로 떼는 때가 있습니다. 그 돈은 이 계산에 들어 있지 않습니다.'],
  ['사업을 하지 않는 개인이 줄 때', '떼지 않습니다.'],
];

const questions = [
  ['2.2%는 무엇인가요?', '소득세 2%와 지방소득세를 더한 것입니다. 지방소득세는 소득세의 10%입니다. 이 계산기는 둘을 따로 계산하고, 각각 10원이 안 되는 끝수를 버립니다. 그래서 2.2%를 한 번에 곱한 값보다 20원 안쪽으로 적게 나올 수 있습니다.'],
  ['홈택스에 나온 금액과 다르면요?', '몇십 원 차이는 끝수 때문이니 홈택스 금액을 따르세요. 준 돈의 1%쯤 다르면 홈택스의 세율이 2%인지 3%인지 먼저 보고, 헷갈리면 126에 물어본 뒤 내세요.'],
  ['손에 쥐는 돈으로 약속했으면요?', '\'세후 100만 원\'처럼 약속했다면 손에 쥐는 돈을 고르세요. 세금 떼기 전 금액을 거꾸로 계산합니다. 2026년에 주면 1,034,120원, 2027년에 주면 1,022,480원입니다. 세전 100만 원으로 약속했다면 사장님이 쓰는 돈은 그대로이고, 받는 사람이 손에 쥐는 돈이 967,000원에서 978,000원으로 늘어납니다.'],
  ['금액이 적어도 떼나요?', '네, 뗍니다. 2027년에 3만 원을 주면 660원을 뗍니다. 세금이 1,000원이 안 되면 떼지 않던 것은 예전 규칙입니다. 프리랜서에게 주는 돈은 2024년 7월 1일부터 적은 금액도 뗍니다. 의료보건 일은 다릅니다. 소득세가 1,000원이 안 되면 떼지 않습니다.'],
  ['뗀 세금은 언제, 어디에 내나요?', '돈을 준 달의 다음 달 10일까지입니다. 소득세는 홈택스, 지방소득세는 위택스(서울은 이택스)에서 신고하고 냅니다. 간이지급명세서는 다음 달 말일까지 홈택스에 냅니다. 쉬는 날이면 쉬는 날이 끝난 다음 날까지입니다. 12월에 준 돈은 1월에 신고해도 3.3%입니다. 반기마다 내기로 승인받은 곳은 세금 내는 날이 다릅니다. 그래도 간이지급명세서는 달마다 냅니다. 신고서의 어느 칸에 적는지는 <a href="/guide/withholding-tax-return">원천세 신고하는 법</a>에 적었습니다.'],
  ['받는 사람 세금이 깎이는 건가요?', '아닙니다. 미리 떼는 돈이 줄어드는 것입니다. 받는 사람은 보통 일을 마친 해의 다음 해 5월에 종합소득세를 신고하면서 맞춥니다. 2026년 12월에 마친 일이면 돈을 2027년 1월에 받아도 2027년 5월에 신고합니다. 미리 낸 돈이 적으면 5월에 돌려받는 돈도 적어질 수 있습니다.'],
  ['보낸 글이 영수증이 되나요?', '아닙니다. 원천징수영수증은 따로 주어야 합니다. 여기서 만드는 글은 얼마를 떼고 보냈는지 알려 주는 글입니다.'],
  ['여기에 적은 내용이 이 사이트로 넘어오나요?', '아니요. 계산도 글도 지금 쓰는 휴대폰이나 컴퓨터 안에서만 만들고, 저장하지 않습니다. 화면을 닫으면 사라집니다.'],
  ['헷갈리면 어디에 물어보나요?', '여기 나온 금액은 어림이고 세무 상담이 아닙니다. 세금은 국세상담센터(국번 없이 126), 직원인지 아닌지는 고용노동부(국번 없이 1350)에 물어보세요.'],
];

const calc = `<div class="calc">
<div class="ask">
<div><label class="line" for="day"><span>돈을 주는 날</span><span class="cell date"><b id="day-text" aria-hidden="true"></b><input id="day" type="date" min="2024-07-01" max="2099-12-31" aria-describedby="day-note"></span></label><span id="day-note" hidden>일한 날이 아니라 돈을 보내는 날입니다.</span><p class="say bad" id="day-say" role="status"></p></div>
<fieldset class="kind"><legend>약속한 금액은 어느 쪽인가요?</legend><div><label><input type="radio" name="side" checked><span>세금 떼기 전 (세전)</span></label><label><input type="radio" name="side" id="after"><span>손에 쥐는 돈 (세후)</span></label></div></fieldset>
<div><label class="line" for="amount"><span>약속한 금액</span><span class="cell"><input id="amount" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="1,000,000" aria-describedby="amount-say"></span></label><p class="say" id="amount-say" role="status"></p></div>
</div>
<div id="out" aria-live="polite">
<dl class="answer"><div><dt><span id="l-top">보낼 돈</span> <small id="example">(예시)</small></dt><dd id="o-top"></dd></div><div><dt id="l-sum">뗄 세금</dt><dd id="o-sum"></dd></div></dl>
<p class="why"><b id="same"></b>${keep('<span id="why-old">2026년 12월 31일까지 주면 3.3%, 2027년 1월 1일부터 주면 2.2%를 뗍니다. 3.3% 그대로인 일도 있습니다.</span><span id="why-new" hidden>2027년 1월 1일부터 주는 돈은 2.2%를 뗍니다. 일은 2026년에 했어도 같습니다.</span><span id="why-kept" hidden>3.3% 그대로인 일로 고르셔서 3.3%를 뗍니다.</span><span id="why-small" hidden> 의료보건 일이면 이 금액은 떼지 않습니다.</span>')}</p>
<dl class="few"><dt id="l-income">소득세</dt><dd id="o-income"></dd><dt>지방소득세</dt><dd id="o-local"></dd><dt id="l-low">세금 떼기 전</dt><dd id="o-low"></dd></dl>
</div>
<div class="faq"><details><summary id="kept-ask">3.3% 그대로인 일인가요?</summary>
<label id="kept-pick"><input type="checkbox" id="kept"><span>네, 3.3%를 뗍니다</span></label>
<p>${keep('보험 모집, 방문판매, 음료품 배달 판매는 2027년에도 3.3%입니다. 의료보건 일도 정부가 정하는 범위에서 3.3%입니다. 해당할 것 같으면 국번 없이 126에 물어보세요. 음식 배달은 여기에 들지 않습니다.')}</p></details></div>
<p class="why">직원, 일용직, 해외에 사는 분, 세금계산서를 받는 거래는 계산이 다릅니다. <a class="keep" href="#not">쓰면 안 되는 때</a></p>
</div>
<p class="note">어림으로 계산한 금액이며 세무 상담이 아닙니다. 헷갈리면 국세상담센터(국번 없이 126)에 물어보세요. 적은 것은 저장하지 않고, 이 사이트로 넘어오지도 않습니다.</p>`;

const mine = `<p class="wait" id="wait">금액을 적으면 받는 사람에게 보낼 글이 여기에 나옵니다.</p>
<div id="mine" hidden>
<h2>받는 사람에게 보낼 글</h2>
<label for="memo">무슨 돈인가요? <small>(안 적어도 됩니다)</small></label>
<input id="memo" type="text" maxlength="40" placeholder="예: 12월 수업 8회" enterkeyhint="done" autocomplete="off" aria-describedby="memo-note">
<p class="note" id="memo-note">주민등록번호와 계좌번호는 적지 마세요.</p>
<p class="letter" id="letter"></p>
<div class="go"><button class="btn" id="send" type="button" hidden>받는 사람에게 보내기</button><button class="btn" id="copy" type="button">글 복사하기</button></div>
<p class="say" id="said" role="status"></p>
<textarea class="letter" id="by-hand" rows="9" readonly hidden aria-label="보낼 글"></textarea>
<h2>보낸 다음에 할 일</h2>
<ul class="ticks"><li><b id="tax-day"></b> <span id="tax-do"></span></li><li><b id="report-day"></b> 홈택스에 간이지급명세서를 냅니다. 누구에게 얼마를 주었는지 적는 서류입니다.</li><li id="kept-do" hidden>보험 모집, 방문판매, 음료품 배달은 지난해에 한 일의 돈이면 간이지급명세서를 1월 말일까지 냅니다. 세금 내는 날도 더 빠를 수 있습니다.</li></ul>
<p class="note">10일이나 말일이 쉬는 날이면 그다음 날로 옮겨 적은 날짜입니다.</p>
</div>`;

const text = `<h2 id="not">이 계산기를 쓰면 안 되는 때</h2>
<ul class="ticks no">${notFor.map(([when, why]) => `<li><b>${when}</b><br>${keep(why)}</li>`).join('')}</ul>
<h2>3.3%인가요, 2.2%인가요?</h2>
<p>${keep('돈을 주는 날로 갈립니다. 2026년 12월 31일까지 주면 3.3%, 2027년 1월 1일부터 주면 2.2%입니다. 일은 12월에 했어도 1월에 주면 2.2%입니다.')}</p>
<p>${keep('선금과 잔금을 나누어 주면 줄 때마다 그날의 비율로 뗍니다. 12월에 준 선금은 3.3%, 1월에 주는 잔금은 2.2%입니다. 두 번 따로 계산하세요.')}</p>
<h2>2027년에도 3.3%를 떼는 일</h2>
<p>${keep('보험 모집, 방문판매, 음료품 배달 판매는 3.3%로 남습니다. 의료보건 일도 정부가 정하는 범위에서 3.3%로 남습니다. 해당할 것 같으면 126에 물어보세요. 음식 배달은 여기에 들지 않습니다.')}</p>
<p>보험 모집, 방문판매, 음료품 배달은 지난해에 한 일의 돈을 해가 바뀐 뒤에 주어도 간이지급명세서를 1월 말일까지 냅니다.</p>
<p class="when">${keep('근거: <a href="https://www.law.go.kr/법령/소득세법/제129조">소득세법 제129조</a>와 부칙 제16조(2026년 12월 22일 공포). 2026년 안에 눌러 보면 바뀌기 전 글(100분의 3)이 나올 수 있습니다.')}</p>
${soldNote(['payroll'])}<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keep(a)]))}`;

export async function page() {
  const [script, css] = await Promise.all([bundle('../calc/withholding.js'), bundle('../calc/calc.css')]);
  return shell({
    title: '3.3%, 2.2% 원천징수 계산기, 프리랜서에게 보낼 돈',
    desc: '프리랜서, 강사에게 돈을 주는 날과 금액을 적으면 뗄 세금과 보낼 돈이 나옵니다. 받는 사람에게 보낼 글도 만들어 줍니다.',
    path: PATH,
    og: 'withholding',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>3.3%, 2.2% 떼고 보낼 돈</h1>
<p class="lead">강사, 프리랜서에게 돈을 줄 때 쓰세요. 받는 사람에게 보낼 글도 나옵니다.</p>
<noscript><p class="tip">이 도구는 자바스크립트를 켜야 쓸 수 있습니다.</p></noscript>
<div class="two"><div>
${calc}
</div><div>
${mine}
</div></div>
</div>
</div>

<section class="sec desk"><div class="wrap"><div class="text">
${text}
</div></div></section>

<section class="sec"><div class="wrap">
<h2>함께 쓰는 도구</h2>
<div class="links">${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/excel/freelancer-payslip">프리랜서 급여명세서 엑셀 (무료)</a><a href="/excel/simple-ledger">간편장부 엑셀 (무료)</a><a href="/guide/simple-ledger-rules">간편장부 대상자 기준</a><a href="/guide/withholding-tax-return">원천세 신고, 직접 할 때 적는 것</a><a href="/guide/monthly-wage-statement">간이지급명세서 내는 날과 적는 법</a><a href="/guide/january-2027-changes">2027년 1월에 작은 가게가 바꿀 것</a><a href="/phone/staff-schedule">알바 근무표 만들기</a><a href="/excel/numbers">신고하기 전에 주민등록번호 한꺼번에 검사하기</a><a href="/excel/ledger">준 돈을 적어 두는 장부 (무료 엑셀)</a><a href="/korean-vat-calculator">부가세 계산기</a><a href="/korean-salary-calculator">연봉 실수령액 계산기</a><a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css}</style>\n</head>`);
}
