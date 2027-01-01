// 일당 계산 쪽: 하루씩 부른 일용직에게 줄 돈과 다음 달에 할 신고. 칸의 움직임은 daily.js, 셈은 daily-calc.js 에 있다
import { soldNote } from '../excel-tools.mjs';
import { CALCS } from '../calcs.mjs';
import { crumbLd, esc, faq, faqLd, shell } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';
import { YEARS } from '../wage/numbers.js';
import { YEAR, law, table, won } from '../wage/pay.mjs';
import { FROM, TO, pay } from './daily-calc.js';
import { keepWords } from './shared.js';

const PATH = '/calc/daily-wage';
const NAME = '일용직 일당 세금 계산기';
const n = x => x.toLocaleString('ko-KR');
export const WAGES = [YEARS[YEAR].wage * 8, 120000, 150000, 180000, 187000, 188000, 200000, 250000, 300000];
const one = wage => pay({ wage, days: 1, together: true, year: YEAR });
const five = pay({ wage: 180000, days: 5, together: true, year: YEAR });
const single = pay({ wage: 180000, days: 5, together: false, year: YEAR });

const questions = [
  ['일용직은 누구인가요?', '하루나 시간으로 돈을 셈해서 받고, 한 가게에서 석 달 넘게 이어서 일하지 않는 분입니다(소득세법 시행령 제20조). 건설 일은 1년입니다. 요일을 정해 놓고 계속 나오는 알바는 시급으로 받아도 일용직이 아닙니다. 그때는 <a href="/calc/part-time-pay">알바 급여 계산기</a>를 쓰세요.'],
  ['3.3%를 떼면 안 되나요?', '안 됩니다. 사장님이 시키는 일을 정해진 시간에 하는 분은 프리랜서가 아니라 직원입니다. 3.3%를 떼면 고용보험을 빠뜨린 것이 되어 나중에 과태료가 나올 수 있습니다.'],
  ['산재보험료도 떼나요?', '떼지 않습니다. 산재보험료는 사장님이 모두 냅니다. 고용보험료도 사장님 몫이 따로 있습니다.'],
  ['국민연금과 건강보험은요?', '한 달이 안 되게 쓰는 분은 들지 않습니다. 한 달 넘게 이어서 부르고 그달에 8일 이상 나오면 들어야 할 수 있습니다. 국민연금공단(국번 없이 1355)과 건강보험공단(1577-1000)에 물어보세요.'],
  ['주휴수당도 주나요?', '하루만 쓰면 없습니다. 한 주에 15시간 이상 일하기로 하고 그 주에 빠지지 않았으면 일용직에게도 줍니다. 이 계산기의 일당에는 들어 있지 않으니, 줄 것이 있으면 일당에 더해서 적으세요.'],
  ['일용직도 연말정산이나 5월 신고를 하나요?', '일용직으로 받은 돈은 줄 때 뗀 것으로 끝납니다. 받은 분이 따로 신고하지 않습니다.'],
  ['적은 것이 이 사이트로 넘어오나요?', '아니요. 계산도 글도 지금 쓰는 휴대폰이나 컴퓨터 안에서만 만들고, 저장하지 않습니다.'],
];

const calc = `<div class="calc">
<div class="ask">
<div><label class="line" for="day"><span>돈을 주는 날</span><span class="cell date"><b id="day-text" aria-hidden="true"></b><input id="day" type="date" min="${FROM}" max="${TO}"></span></label><p class="say bad" id="day-say" role="status"></p></div>
<div><label class="line" for="amount"><span>하루 일당</span><span class="cell"><input id="amount" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="150,000" aria-describedby="amount-say"></span></label><p class="say" id="amount-say" role="status"></p></div>
<div><label class="line" for="days"><span>일한 날</span><span class="cell"><input id="days" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" placeholder="1일" aria-describedby="days-say"></span></label><p class="say" id="days-say" role="status"></p></div>
<fieldset class="kind" id="ways" hidden><legend>돈은 어떻게 주나요?</legend><div><label><input type="radio" name="way" id="together" checked><span>한 번에 모아서</span></label><label><input type="radio" name="way"><span>그날그날</span></label></div></fieldset>
</div>
<div id="out" aria-live="polite">
<dl class="answer"><div><dt>보낼 돈 <small id="example">(예시)</small></dt><dd id="o-top"></dd></div><div><dt>뗄 돈</dt><dd id="o-sum"></dd></div></dl>
<p class="why" id="why"></p>
<dl class="few"><dt id="l-gross"></dt><dd id="o-gross"></dd><dt>소득세</dt><dd id="o-tax"></dd><dt>지방소득세</dt><dd id="o-local"></dd><dt id="l-job"></dt><dd id="o-job"></dd></dl>
</div>
</div>
<p class="note">어림으로 계산한 금액이며 세무 상담이 아닙니다. 홈택스에 나온 금액과 몇십 원 다르면 홈택스를 따르세요. 적은 것은 저장하지 않습니다.</p>`;

const mine = `<p class="wait" id="wait">일당을 적으면 받는 분에게 보낼 명세서와 다음 달에 할 일이 여기에 나옵니다.</p>
<div id="mine" hidden>
<h2>받는 분에게 보낼 명세서</h2>
<label for="memo">받는 분 이름 <small>(안 적어도 됩니다)</small></label>
<input id="memo" type="text" maxlength="40" placeholder="예: 김보기" enterkeyhint="done" autocomplete="off" aria-describedby="memo-note">
<p class="note" id="memo-note">하루만 일해도 임금명세서는 줍니다. 문자나 카카오톡으로 보내도 됩니다.</p>
<p class="letter" id="letter"></p>
<div class="go"><button class="btn" id="send" type="button" hidden>받는 분에게 보내기</button><button class="btn" id="copy" type="button">글 복사하기</button></div>
<p class="say" id="said" role="status"></p>
<textarea class="letter" id="by-hand" rows="9" readonly hidden aria-label="보낼 글"></textarea>
<h2>다음 달에 할 일</h2>
<ul class="ticks"><li><b id="tax-day"></b> <span id="tax-do"></span></li><li><b id="work-day"></b> 근로복지공단에 근로내용 확인신고를 합니다. 일한 달을 기준으로 냅니다.</li><li><b id="slip-day"></b> 홈택스에 일용근로소득 지급명세서를 냅니다. 근로내용 확인신고에 국세청에 낼 칸까지 적었으면 따로 내지 않습니다.</li></ul>
<p class="note">일한 달에 바로 준 때의 날짜이고, 쉬는 날이면 그다음 날로 옮겼습니다. 적는 법은 <a href="/guide/daily-worker-report">일용직 신고하는 법</a>에 있습니다.</p>
</div>`;

const text = `<h2 id="table">일당마다 뗄 돈</h2>
${table(['하루 일당', '소득세와 지방세', '고용보험료', '보낼 돈'], WAGES.map(one).map(x => [n(x.gross), n(x.tax + x.local), n(x.job), `<b>${n(x.net)}</b>`]), `${YEAR}년에 하루치를 그날 줄 때입니다. 단위는 원입니다. ${won(WAGES[0])}은 최저시급으로 8시간 일한 돈입니다.`)}
<h2 id="how">소득세는 이렇게 셉니다</h2>
<ol>
<li>일당에서 15만 원을 뺍니다. 남는 것이 없으면 소득세도 없습니다.</li>
<li>남은 돈에 6%를 곱하고, 거기서 55%를 깎습니다. 한 번에 2.7%를 곱해도 같습니다.</li>
<li>한 번에 주는 돈의 소득세가 1,000원이 안 되면 떼지 않습니다.</li>
<li>지방소득세는 소득세의 10%입니다.</li>
</ol>
<p>일당 200,000원이면 50,000원의 2.7%인 1,350원이 소득세이고 지방소득세가 130원입니다. 근거는 ${law('소득세법/제47조', '소득세법 제47조')}, ${law('소득세법/제59조', '제59조')}, ${law('소득세법/제86조', '제86조')}입니다.</p>
<h2 id="together-text">모아서 주면 세금이 생기기도 합니다</h2>
<p>일당 180,000원의 소득세는 하루 810원입니다. 1,000원이 안 되니 그날그날 주면 떼지 않습니다. 닷새치를 한 번에 주면 4,050원이라 뗍니다. 그래서 닷새 동안 보낼 돈이 ${won(single.net)}에서 ${won(five.net)}으로 달라집니다.</p>
${soldNote(['payroll'])}<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keepWords(a)]))}`;

export async function page() {
  const [script, css] = await Promise.all([bundle('../calc/daily.js'), bundle('../calc/calc.css')]);
  return shell({
    title: `일용직 세금 계산기 ${YEAR}, 일당에서 뗄 소득세와 고용보험`,
    desc: '하루 알바와 일용직의 일당을 적으면 뗄 소득세와 고용보험료, 보낼 돈이 나옵니다. 보낼 명세서와 다음 달 신고 날짜도 알려 줍니다.',
    path: PATH,
    og: 'daily-wage',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>일용직 일당, 얼마 떼고 줄까요?</h1>
<p class="lead">하루나 며칠만 부른 분에게 줄 돈을 셉니다. 요일을 정해 계속 나오는 알바는 <a href="/calc/part-time-pay">알바 급여 계산기</a>를 쓰세요.</p>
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
<div class="links"><a href="/excel/daily-workers">일용직 급여대장 엑셀 (무료)</a><a href="/excel/payslip-form">일용직 급여명세서 엑셀 (무료)</a><a href="/guide/daily-worker-report">일용직 신고하는 법</a><a href="/guide/part-time-contract">알바 근로계약서 양식</a>${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css}</style>\n</head>`);
}
