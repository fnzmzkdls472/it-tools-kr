// 퇴직금 계산 쪽: 적는 칸과, 검색으로 온 사람이 읽을 글. 칸의 움직임은 severance.js, 계산은 severance-calc.js 에 있다
// 읽고 쓴 것(2026년 12월 30일): 근로자퇴직급여 보장법 제4·8·9·10·20조와 부칙 제8조, 시행령 제3조의2, 근로기준법 제2·36·37조, 시행령 제2·6·17조와 별표 2, 소득세법 제48·55·86·146·164조와 시행령 제202조의3.
// 고용노동부와 국세청의 답변은 검색으로 읽었다. 글에 나오는 금액은 여기서 계산하고 severance.test.mjs 가 다시 맞춰 본다
import { CALCS } from '../calcs.mjs';
import { SHELF } from '../config.mjs';
import { SOLD, soldNote } from '../excel-tools.mjs';
import { full } from '../phone/core/day.js';
import { crumbLd, esc, faq, faqLd, shell, tables } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';
import { WAGE, YEAR, answer, law, table, won } from '../wage/pay.mjs';
import { count, day, money, two, yes } from './parts.mjs';
import { severance } from './severance-calc.js';
import { keepWords as keep } from './shared.js';

const PATH = '/calc/severance-pay';
const NAME = '퇴직금 계산기';

const quit = (article, text = `퇴직급여법 제${article}조`) => law(`근로자퇴직급여보장법/제${article}조`, text);
const easy = (part, text) => `<a href="https://easylaw.go.kr/CSP/CnpClsMain.laf?popMenu=ov&amp;csmSeq=999&amp;ccfNo=3&amp;${part}">${text}</a>`;

const notFor = [
  ['퇴직연금에 든 가게', `은행이나 보험사의 퇴직연금에 들었으면 그 약속대로 줍니다. DC형은 해마다 급여의 12분의 1 이상을 직원 앞으로 넣어 둔 돈이 퇴직금이 됩니다(${quit(20)}).`],
  ['시간이 한 주 15시간 위아래로 바뀐 분', `그만둔 날부터 거꾸로 네 주씩 묶어서, 한 주 평균이 15시간 이상인 네 주만 더합니다. 더한 것이 1년이 되면 퇴직금이 있고 그 날수만 셉니다(${answer('202405080427098010785', '노동부 답변')}).`],
  ['마지막 석 달에 쉰 기간이 있는 분', `육아휴직, 출산휴가, 일하다 다쳐서 쉰 기간, 가게 사정으로 쉰 기간, 허락받고 쉰 기간은 그 날수와 그때 준 돈을 빼고 평균을 냅니다(${law('근로기준법시행령/제2조', '시행령 제2조')}).`],
  ['퇴직금을 미리 정산한 분', `집을 사는 것처럼 법으로 정한 까닭이 있어서 미리 정산했으면 그 뒤부터 다시 셉니다(${quit(8)}). 정산한 기간의 다음 날을 처음 나온 날로 고르세요.`],
  ['월급에 퇴직금을 나눠 넣어 준 분', `그렇게 준 돈은 퇴직금을 준 것으로 보지 않습니다(${answer('202501161141546600732', '노동부 답변')}). 이미 준 돈을 어떻게 할지는 계약서를 보고 따져야 하니 1350에 물어보세요.`],
];

const questions = [
  ['알바도 퇴직금이 있나요?', `있습니다. 한 주에 15시간 이상 일하기로 하고 1년을 채웠으면 직원과 같습니다(${quit(4)}). 짧게 일하면 하루치가 그만큼 작아집니다. 1년을 나눠 계약한 때와 시간별 금액은 <a href="/guide/part-time-severance">알바 퇴직금 조건</a>에 있습니다.`],
  ['직원이 5명이 안 되는 가게도 주나요?', `줍니다. 직원이 한 명이어도 같습니다. 5명이 안 되는 가게는 2010년 12월 1일부터이고, 2012년까지의 몫은 절반, 2013년부터는 모두입니다(${law('근로자퇴직급여보장법', '퇴직급여법 부칙 제8조')}). 2012년이나 그보다 먼저 나온 분을 고르면 묻는 칸이 하나 더 나옵니다.`],
  ['1년에서 며칠 모자라면 없나요?', `법으로는 없습니다. 4월 1일에 처음 나왔으면 다음 해 3월 31일까지 일해야 1년입니다. 3월 31일까지 일하고 그만두면 퇴직금이 있습니다(${answer('202502170249596320337', '노동부 답변')}).`],
  ['계약서를 해마다 새로 썼는데요?', `쉬지 않고 이어서 일했으면 모두 더합니다. 처음 나온 날을 그대로 고르세요(${answer('202401101402526091000', '노동부 답변')}). 수습으로 일한 기간도 들어갑니다(${easy('cciNo=1&amp;cnpClsNo=2', '생활법령정보')}).`],
  ['상여금은 어떻게 들어가나요?', '지난 열두 달에 준 상여금의 12분의 3을 석 달 급여에 더합니다. 정해 놓고 주는 상여금은 달마다의 몫으로 나눠 통상임금에도 넣습니다(<a href="https://www.moel.go.kr/news/notice/noticeView.do?bbs_seq=20250200285">노동부 지침</a>). 실적에 따라 달라지는 상여금은 평균임금에만 넣습니다.'],
  ['못 쓴 연차는요?', '직원이 5명 이상인 곳이면 못 쓴 연차도 같은 날까지 돈으로 줍니다. <a href="/calc/annual-leave">연차 계산기</a>에서 \'그만둘 때 연차\'를 고르면 금액이 나옵니다.'],
  ['나눠 주거나 늦게 줘도 되나요?', `사정이 있어서 서로 합의하면 날을 늦출 수 있습니다(${quit(9)}). 합의했어도 14일이 지난 다음 날부터 연 20% 이자는 붙는다는 것이 ${answer('202404291041218450435', '노동부 답변')}입니다.`],
  ['3.3%만 떼던 분도 퇴직금이 있나요?', '계약서의 이름이 아니라 실제로 어떻게 일했는지로 따집니다. 정한 시간에 나와서 시키는 일을 했으면 직원으로 볼 수 있습니다. <a href="/guide/part-time-monthly-pay#free">직원인지 가르는 기준</a>'],
  ['퇴직금은 언제까지 달라고 할 수 있나요?', `받을 날부터 3년입니다(${quit(10)}).`],
  ['여기에 적은 내용이 이 사이트로 넘어오나요?', '아니요. 계산도 글도 지금 쓰는 휴대폰이나 컴퓨터 안에서만 만들고, 저장하지 않습니다. 화면을 닫으면 사라집니다.'],
  ['헷갈리면 어디에 물어보나요?', '퇴직금은 고용노동부(국번 없이 1350), 세금은 국세상담센터(국번 없이 126)에 물어보세요. 고용노동부에도 <a href="https://www.moel.go.kr/retirementpayCal.do">퇴직금 계산기</a>가 있습니다.'],
];

const calc = `<div class="calc vat float">
<div class="ask">
${day('first', '처음 나온 날', '수습으로 일한 날부터 셉니다.', '', '1950-01-01')}
${day('last', '마지막으로 일한 날', '고르지 않으면 오늘입니다.')}
<div class="pair">${two('급여를 어떻게 정했나요?', 'way', ['by-month', '월급'], ['by-hour', '시급'])}</div>
<div id="month-field">${money('month', '월급', '세금과 보험료를 떼기 전 금액입니다. 달마다 똑같이 주는 식대와 수당도 더하세요.', '2,500,000')}</div>
<div id="hour-field" hidden>${money('hour', '시급', '그만둘 때의 시급입니다.', WAGE.toLocaleString('ko-KR'))}
${yes('packed', '시급에 주휴수당이 들어 있어요')}</div>
${count('week', '한 주에 일하는 시간', '시간', '쉬는 시간은 빼세요.', '20', 'decimal')}
<div class="pair">${two('한 주에 며칠 나오나요?', 'days', ['usual-days', '5일까지'], ['six', '6일 이상'])}</div>
<div class="pair" id="size" hidden>${two('직원이 몇 명인가요? <small>(사장님은 빼고)</small>', 'size', ['few', '5명 미만'], ['many', '5명 이상'])}</div>
<div id="old" hidden>${yes('small', '2012년까지 직원이 5명이 안 됐어요')}</div>
<div class="faq"><details id="more"><summary>연장수당이나 상여금이 있나요?</summary>
<p class="lead2">마지막 석 달에 일한 몫으로 준 급여입니다. 세금을 떼기 전 금액이고, 적지 않은 칸은 정한 대로 준 것으로 계산합니다.<span id="part" hidden> 달의 일부만 드는 칸에는 그 날짜에 일한 몫만 적으세요.</span></p>
${[0, 1, 2, 3].map(i => `<div class="field" id="p${i}-field" hidden><label for="p${i}" id="p${i}-name"></label><span class="cell"><input id="p${i}" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" aria-describedby="p${i}-say"></span><p class="say" id="p${i}-say" role="status"></p></div>`).join('\n')}
${money('bonus', '지난 1년 동안 준 상여금', '주기로 정해 둔 것만 더하세요. 명절에 마음으로 준 돈은 넣지 않습니다.', '1,000,000')}
<div id="loose-line" hidden>${yes('loose', '실적에 따라 달라지는 상여금이에요')}</div>
${money('leave', '지난 1년 동안 준 연차수당', '지난해에 못 쓴 연차를 돈으로 준 것입니다. 그만두면서 주는 연차수당은 넣지 않습니다.', '300,000')}
</details></div>
</div>
<div id="result" aria-live="polite">
<p class="wait" id="wait"></p>
<div id="out" hidden>
<dl class="answer"><div><dt>퇴직금</dt><dd id="o-pay"></dd></div><div><dt>늦어도</dt><dd id="o-when"></dd></div></dl>
<div class="why" id="why"></div>
<dl class="few" id="lines"></dl>
<p class="why"><a class="keep" href="#not">이 계산기가 안 맞는 때</a></p>
</div>
</div>
</div>
<p class="note">근로자퇴직급여 보장법과 근로기준법으로 계산한 것이며 법률 상담이 아닙니다. 적은 것은 저장하지 않고, 이 사이트로 넘어오지도 않습니다.</p>`;

// 지어낸 직원. 아직 적지 않은 사람에게 보여 준다
const some = { first: '2025-12-01', last: '2027-01-31', way: 'hour', wage: WAGE, week: 20 };
const one = severance(some);
const row = (name, value) => `<dt><span>${name}</span></dt><dd>${value}</dd>`;
const side = `<div id="mine" hidden>
<h2>직원에게 보낼 글</h2>
<p class="letter" id="letter"></p>
<div class="go"><button class="btn" id="send" type="button" hidden>글로 보내기</button><button class="btn" id="copy" type="button">글 복사하기</button></div>
<p class="say" id="said" role="status"></p>
<textarea class="letter" id="by-hand" rows="12" readonly hidden aria-label="보낼 글"></textarea>
<h2>평균임금에 넣은 석 달 급여</h2>
<table class="sums"><tbody id="sums"></tbody></table>
</div>
<div id="example">
<h2>이렇게 나옵니다</h2>
<p>지어낸 알바입니다. ${full(some.first)}에 처음 나와서 ${full(some.last)}까지, 한 주에 ${some.week}시간씩 시급 ${won(some.wage)}으로 일했습니다.</p>
<div class="calc vat"><dl class="few">${row('다닌 날', `${one.days}일`)}${row(`하루치 통상임금<small>${won(some.wage)} × 4시간</small>`, won(one.usual))}${row('<b>퇴직금</b>', won(one.pay))}${row('늦어도', `${full(one.until)}까지`)}</dl></div>
</div>`;

// 꼭 1년과 2년을 다닌 분의 퇴직금. 해가 바뀌면 시급(pay.mjs)만 바꾸면 된다
const HOURS = [15, 20, 25, 30, 35, 40];
const worked = HOURS.map((week) => {
  const [first, second] = ['2027-12-31', '2028-12-30'].map(last => severance({ first: '2027-01-01', last, way: 'hour', wage: WAGE, week })); // 365일과 730일
  return [`${week}시간`, won(first.usual), `<b>${won(first.pay)}</b>`, `<b>${won(second.pay)}</b>`];
});

const text = `<h2>퇴직금은 이렇게 계산합니다</h2>
<p>${keep(`한 주에 15시간 이상 일하기로 하고 1년 이상 다닌 분이 그만두면 줍니다. 1년마다 30일치 임금입니다(${quit(8)}).`)}</p>
<p class="formula">하루치 × 30일 × 다닌 날 ÷ 365일</p>
<p>${keep(`하루치는 두 가지로 계산해서 많은 쪽을 씁니다(${law('근로기준법/제2조', '근로기준법 제2조')}).`)}</p>
<ul class="ticks"><li><b>평균임금</b><br>${keep('그만두기 앞의 석 달에 준 급여를 그 석 달의 날수로 나눈 것입니다. 지난 1년의 상여금과 연차수당은 12분의 3만 넣습니다.')}</li>
<li><b>통상임금</b><br>${keep(`한 시간 값에 하루에 일하기로 한 시간을 곱한 것입니다. 한 주 40시간인 월급이면 월급 ÷ 209시간 × 8시간입니다. 짧게 일하면 한 주 시간을 닷새로 나눈 것을 하루로 봅니다(${law('근로기준법시행령', '시행령 제6조와 별표 2')}).`)}</li></ul>
<p>${keep('연장수당이나 상여금이 거의 없으면 통상임금이 더 많습니다. 평균임금은 쉬는 날까지 넣은 날수로 나누기 때문입니다. 그래서 1년치 퇴직금은 한 달 급여보다 15%쯤 많습니다. 석 달 평균만 보고 주면 모자랄 수 있습니다.')}</p>
<h2>${YEAR}년 최저시급이면 얼마인가요?</h2>
${table(['한 주 시간', '하루치', '1년 일하면', '2년 일하면'], worked, `시급 ${won(WAGE)}이고 연장수당과 상여금이 없을 때입니다. 주휴수당을 받는 분도 이 금액입니다.`)}
<h2>언제까지 어디로 보내나요?</h2>
<p>${keep(`퇴직금은 14일 안에 보냅니다(${quit(9)}). 1월 31일까지 일했으면 2월 1일이 첫날이라 2월 14일까지입니다. 마지막 급여와 남은 연차수당도 같은 날까지입니다(${law('근로기준법/제36조', '근로기준법 제36조')}). 늦으면 그다음 날부터 연 20%로 이자가 붙습니다(${law('근로기준법/제37조', '제37조')}).`)}</p>
<p>${keep(`퇴직금은 직원 이름으로 만든 IRP(개인형 퇴직연금) 계좌로 보냅니다. 퇴직금이 300만 원까지이거나 55세가 지나서 그만두면 보통 통장으로 보내도 됩니다(${answer('202511251031005300220', '노동부 답변')}). 위의 '보낼 글'에 계좌를 알려 달라는 말을 넣어 두었습니다.`)}</p>
<p>${keep(`직원이 계좌를 알려 주지 않으면 전화와 글로 여러 번 청하고 그 기록을 남기세요. 그렇게 했는데도 안 되어 급여를 보내던 통장으로 14일 안에 보냈다면, 퇴직금을 안 준 것으로 보기는 어렵다는 ${answer('202504150450592210231', '노동부 답변')}이 있습니다. 보내기 앞서 1350에 물어보세요.`)}</p>
<h2>세금과 신고</h2>
<p>${keep(`IRP 계좌로 보내면 세금을 떼지 않고 모두 보냅니다(${law('소득세법/제146조', '소득세법 제146조')}). 직원이 나중에 그 계좌에서 찾을 때 냅니다. 보통 통장으로 보내면 퇴직소득세와 지방소득세를 떼고 보냅니다. 오래 다닐수록 적게 뗍니다.`)}</p>
<p>${keep('퇴직금을 준 달의 다음 달 10일까지 홈택스에서 원천세를 신고합니다. \'퇴직소득\'의 \'그 외(A22)\'에 사람 수와 퇴직금을 적고, IRP 계좌로 보냈으면 소득세는 0원으로 적습니다(<a href="https://call.nts.go.kr/call/qna/selectHomeQnaInfo.do?mi=12937">국세상담센터</a>). 지급명세서는 다음 해 3월 10일까지 냅니다. IRP 계좌로 보냈으면 그 은행이나 증권사에도 지급명세서를 바로 보냅니다(소득세법 시행령 제202조의3).')} <a href="/guide/withholding-tax-return">원천세를 직접 신고하는 법</a></p>
<p>${keep('마지막 급여에서는 그동안 뗀 소득세도 다시 계산합니다. 그해에 받은 급여가 적어서 돌려줄 때가 많습니다.')} <a href="/calc/year-end-settlement">중도퇴사 연말정산 계산기</a></p>
<h2 id="not">이 계산기가 안 맞는 때</h2>
<ul class="ticks no">${notFor.map(([when, why]) => `<li><b>${when}</b><br>${keep(why)}</li>`).join('')}</ul>
<h2 id="book">급여대장에 적어 두었으면</h2>
<p><a href="/phone/payroll">휴대폰 급여대장</a>에 적은 직원은 마지막 날만 고르세요. 마지막 석 달의 급여가 저절로 들어가 퇴직금이 나옵니다. 보냈다고 적으면 원천세 신고에 적을 숫자에도 들어가고, 마지막 급여와 4대보험 상실 신고를 언제까지 하는지도 함께 보입니다. 마지막 급여를 줄 때 하는 연말정산도 계산해서, 돌려줄 세금을 급여에 넣을 수 있습니다.${SHELF ? ' 두 명까지 무료입니다.' : ''}</p>
<p class="go"><a class="btn line" href="/phone/payroll">휴대폰 급여대장 열기</a></p>
${soldNote(['payroll'])}<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keep(a)]))}`;

export async function page() {
  const [script, ...css] = await Promise.all([bundle('../calc/severance.js'), ...['calc', 'vat', 'refund', 'severance'].map(x => bundle(`../calc/${x}.css`))]);
  return shell({
    title: '퇴직금 계산기: 알바와 직원 퇴직금, 언제까지 어디로 보내는지',
    desc: '처음 나온 날과 마지막 날, 월급이나 시급만 적으면 퇴직금이 나옵니다. 평균임금과 통상임금을 모두 계산해 많은 쪽을 쓰고, 14일이 되는 날, IRP 계좌로 보내야 하는지, 뗄 세금, 직원에게 보낼 글까지 만듭니다.',
    path: PATH,
    og: 'severance-pay',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>퇴직금 계산기</h1>
<p class="lead">처음 나온 날과 마지막 날, 급여만 적으세요. 퇴직금이 얼마이고 언제까지 어디로 보내는지 나옵니다. 알바도 됩니다.</p>
<noscript><p class="tip">이 도구는 자바스크립트를 켜야 쓸 수 있습니다.</p></noscript>
<div class="two"><div>
${calc}
</div><div>
${side}
</div></div>
</div>
</div>

<section class="sec desk"><div class="wrap"><div class="text">
${tables(text)}
</div></div></section>

<section class="sec"><div class="wrap">
<h2>함께 쓰는 도구</h2>
<div class="links"><a href="/phone/payroll">휴대폰 급여대장</a>${SOLD.map(([to, name]) => `<a href="${to}">${name}</a>`).join('')}<a href="/guide/withholding-tax-return">원천세 직접 신고하기</a><a href="/guide/insurance-when-staff-leaves">4대보험 상실신고와 이직확인서</a><a href="/guide/under-five-employees">5명이 안 되는 가게가 줄 것</a>${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css.join('')}</style>\n</head>`);
}
