// 달 중간에 들어오거나 그만둔 직원의 월급(일할계산) 쪽. 칸의 움직임은 prorate.js, 셈은 prorate-calc.js 에 있다
// 근거: 노동부 빠른인터넷상담 두 건(아래의 ASKED), 최저임금법 제6조, 근로기준법 제36조, 제55조, 국민연금법 제17조, 국민건강보험법 제69조
import { CALCS } from '../calcs.mjs';
import { SOLD, soldNote } from '../excel-tools.mjs';
import { crumbLd, esc, faq, faqLd, shell } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';
import { FULL, WAGE, YEAR, answer, law, table, won } from '../wage/pay.mjs';
import { FROM, TO, prorate } from './prorate-calc.js';
import { keepWords } from './shared.js';

const PATH = '/calc/prorated-pay';
const NAME = '중간 입사·퇴사 월급 계산기 (일할계산)';
const n = x => x.toLocaleString('ko-KR');
const ASKED = '202605040205516240172';
const M = `${YEAR}-01`; // 31일인 달
const join = (day, monthly) => prorate({ monthly, from: `${M}-${day}`, to: `${M}-31`, works: '월화수목금', hours: 8 });
const PAYS = [2500000, 3000000];
const low = join('18', FULL);
if (!low.low || join('18', PAYS[0]).low) {
  throw new Error('보기로 든 최저시급 월급은 달력 셈이 모자라야 하고, 250만 원은 모자라지 않아야 합니다');
}
const hour = Math.ceil(PAYS[0] / 209);

const questions = [
  ['토요일과 일요일도 날수에 넣나요?', '넣습니다. 월급에는 쉬는 날의 몫도 들어 있어서 달력의 날수로 나누고, 다닌 날도 쉬는 날까지 셉니다. 나눌 때는 31일로 나누면서 곱할 때는 나온 날만 세면 적게 주는 것이 됩니다.'],
  ['금요일까지 일하고 그만두면 주말은요?', '그만둔 날이 금요일이면 금요일까지만 셉니다. 일요일까지 다니는 것으로 하고 나오지 않기로 했으면 일요일까지 셉니다. 사직서에 마지막 날을 적어 두면 서로 헷갈리지 않습니다.'],
  ['30일로 나누면 안 되나요?', '근로계약서나 가게 규칙에 30일로 나눈다고 적어 두었으면 됩니다. 적은 것이 없으면 그달의 날수로 나누는 것이 보통입니다. 어느 쪽이든 최저시급으로 셈한 것보다 적으면 안 됩니다.'],
  ['식대와 직책수당도 나누나요?', '달마다 같은 돈으로 주는 것은 함께 나눕니다. 위의 월급 칸에 더해서 적으세요. 연장근로수당처럼 일한 만큼 주는 것은 나누지 말고 일한 만큼 따로 더합니다.'],
  ['시급으로 주는 알바도 이렇게 하나요?', '아니요. 시급은 일한 시간에 곱하면 되니 나눌 것이 없습니다. <a href="/calc/part-time-pay">알바 급여 계산기</a>를 쓰세요.'],
  ['마지막 월급은 언제까지 주나요?', '그만둔 날부터 14일 안입니다(근로기준법 제36조). 서로 합의하면 월급날에 맞춰 늦출 수 있습니다. 1년을 채웠으면 퇴직금도 같은 때에 줍니다. <a href="/calc/severance-pay">퇴직금 계산기</a>가 있습니다.'],
  ['적은 것이 이 사이트로 넘어오나요?', '아니요. 계산도 글도 지금 쓰는 휴대폰이나 컴퓨터 안에서만 만들고, 저장하지 않습니다.'],
];

const date = (id, name) => `<div id="${id}-field"><label class="line" for="${id}"><span>${name}</span><span class="cell date"><b id="${id}-text" aria-hidden="true"></b><input id="${id}" type="date" min="${FROM}" max="${TO}"></span></label></div>`;
const calc = `<div class="calc float">
<div class="ask">
<fieldset class="kind"><legend>어떤 달인가요?</legend><div><label><input type="radio" name="kind" value="in" checked><span>들어온 달</span></label><label><input type="radio" name="kind" value="out"><span>그만둔 달</span></label><label><input type="radio" name="kind" value="both"><span>둘 다</span></label></div></fieldset>
${date('from', '처음 나온 날')}
${date('to', '마지막 날')}
<div><label class="line" for="pay"><span>한 달 월급</span><span class="cell"><input id="pay" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${n(PAYS[0])}" aria-describedby="pay-say"></span></label><p class="say" id="pay-say" role="status"></p></div>
<fieldset class="kind week"><legend>일하는 요일</legend><div>${[...'월화수목금토일'].map(x => `<label><input type="checkbox" name="work" value="${x}"${'토일'.includes(x) ? '' : ' checked'}><span>${x}</span></label>`).join('')}</div></fieldset>
<div><label class="line" for="hours"><span>하루 일하는 시간</span><span class="cell"><input id="hours" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="8시간" aria-describedby="hours-say"></span></label><p class="say" id="hours-say" role="status"></p></div>
<p class="say bad" id="wrong" role="status"></p>
</div>
<div id="out" aria-live="polite">
<dl class="answer"><div><dt>이달 급여 <small id="example">(예시)</small></dt><dd id="o-top"></dd></div><div><dt>다닌 날</dt><dd id="o-days"></dd></div></dl>
<p class="why" id="why"></p>
<dl class="few"><dt>달력의 날수</dt><dd id="o-calendar"></dd><dt id="l-paid"></dt><dd id="o-paid"></dd><dt>최저시급</dt><dd id="o-least"></dd></dl>
<p class="foot" id="time"></p>
</div>
</div>
<p class="note">세금과 4대보험료를 떼기 전의 금액입니다. 월급에는 달마다 같은 돈으로 주는 식대와 수당을 더해 적으세요. 하루 8시간, 한 주 40시간까지의 월급을 셉니다. 적은 것은 저장하지 않습니다.</p>`;

const mine = `<p class="wait" id="wait">월급을 적으면 직원에게 보낼 글이 여기에 나옵니다.</p>
<div id="mine" hidden>
<h2>직원에게 보낼 글</h2>
<label for="memo">받는 분 이름 <small>(안 적어도 됩니다)</small></label>
<input id="memo" type="text" maxlength="40" placeholder="예: 김보기" enterkeyhint="done" autocomplete="off">
<p class="letter" id="letter"></p>
<div class="go"><button class="btn" id="send" type="button" hidden>직원에게 보내기</button><button class="btn" id="copy" type="button">글 복사하기</button></div>
<p class="say" id="said" role="status"></p>
<textarea class="letter" id="by-hand" rows="8" readonly hidden aria-label="보낼 글"></textarea>
</div>
<h2 class="cuts">이 금액에서 뗄 것</h2>
<ul class="ticks"><li><b>들어온 달</b><br>1일에 들어온 분만 국민연금과 건강보험료를 뗍니다. 2일부터 들어온 분은 다음 달부터 냅니다. 고용보험료는 준 돈의 1%를 뗍니다.</li><li><b>그만둔 달</b><br>며칠만 다녔어도 국민연금과 건강보험료는 한 달 치입니다. 건강보험료는 그해 치를 다시 셈해서 더 떼거나 돌려줍니다.</li><li><b>소득세</b><br>그달에 준 금액으로 간이세액표를 봅니다. 그만둔 분은 마지막 급여에서 <a href="/calc/year-end-settlement">중도퇴사 연말정산</a>을 합니다.</li></ul>`;

const text = `<h2 id="table">들어온 날마다의 첫 월급</h2>
${table(['들어온 날', '다닌 날', ...PAYS.map(pay => `월급 ${pay / 1e4}만 원`)], ['04', '11', '15', '18', '20', '25'].map((day) => {
  const list = PAYS.map(pay => join(day, pay));
  return [`1월 ${Number(day)}일`, `${list[0].days}일`, ...list.map(x => `<b>${n(x.pay)}</b>`)];
}), `${YEAR}년 1월(31일)에 월요일부터 금요일까지 하루 8시간 일하는 분입니다. 단위는 원입니다.`)}
<h2 id="how">셈하는 법은 두 가지입니다</h2>
<p>달 중간에 들어오거나 그만둔 분의 월급을 어떻게 나누는지는 법에 적혀 있지 않습니다. ${answer(ASKED, '고용노동부의 답변')}은 두 가지를 말합니다.</p>
<ol>
<li><b>달력의 날수</b><br>월급 ÷ 그달의 날수 × 다닌 날수. 보통 이렇게 합니다.</li>
<li><b>유급일</b><br>월급 ÷ 그달의 유급일 × 다닌 동안의 유급일. 유급일은 일하기로 한 날과 주휴일을 더한 날수입니다.</li>
</ol>
<p>근로계약서에 어느 쪽인지 적어 두었으면 그대로 합니다. 적은 것이 없으면 한 가지를 정해 모든 직원에게 똑같이 쓰세요. 들어올 때와 그만둘 때 유리한 쪽을 바꿔 가며 쓰면 다투게 됩니다.</p>
<h2 id="least">최저시급보다 적어지는 달이 있습니다</h2>
<p>월급이 최저시급에 가까우면 달력으로 나눈 금액이 모자랄 수 있습니다. ${YEAR}년 최저시급(${won(WAGE)})의 한 달 월급 ${won(FULL)}을 받기로 하고 1월 18일 월요일에 들어온 분을 보겠습니다.</p>
${table(['셈', '금액'], [
  [`달력: ${won(FULL)} ÷ 31일 × ${low.days}일`, n(low.calendar)],
  [`최저시급: ${won(WAGE)} × ${low.time}시간`, `<b>${n(low.least)}</b>`],
], `${low.time}시간은 일한 날 ${low.worked}일과 일요일 ${low.rests}일을 8시간씩 센 것입니다. 단위는 원입니다.`)}
<p>이때는 최저시급으로 셈한 ${won(low.least)}을 줍니다. 위의 계산기는 둘을 견주어 많은 쪽을 보여 줍니다. 근거는 ${law('최저임금법/제6조', '최저임금법 제6조')}입니다.</p>
<h2 id="absent">하루 빠진 날을 빼는 셈은 다릅니다</h2>
<p>다니는 중에 하루 결근한 분은 시급으로 뺍니다. 하루 8시간씩 한 주 40시간 일하는 분이면 월급을 209시간으로 나눈 것이 시급입니다. 월급 ${won(PAYS[0])}이면 한 시간에 ${won(hour)}쯤이고, 하루치는 ${won(hour * 8)}쯤입니다. 그 주의 주휴수당도 주지 않아도 되어 하루치를 더 뺄 수 있습니다. 연차가 남아 있으면 연차로 쓰는 것이 서로 편합니다.</p>
${soldNote(['payroll'])}<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keepWords(a)]))}`;

export async function page() {
  const [script, css] = await Promise.all([bundle('../calc/prorate.js'), bundle('../calc/prorate.css')]);
  return shell({
    title: `월급 일할계산기 ${YEAR}, 중도입사·중도퇴사 급여`,
    desc: '달 중간에 들어오거나 그만둔 직원의 월급을 날수로 나눠 셉니다. 달력 날수, 유급일, 최저시급 세 가지를 견주어 줄 금액과 직원에게 보낼 글이 나옵니다.',
    path: PATH,
    og: 'prorated-pay',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>달 중간에 들어온 직원, 월급은 얼마일까요?</h1>
<p class="lead">들어온 날이나 그만둔 날과 월급을 적으면 이달에 줄 금액이 나옵니다. 최저시급보다 적어지는지도 함께 봅니다.</p>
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
<div class="links"><a href="/phone/payroll">휴대폰 급여대장</a>${SOLD.map(([to, name]) => `<a href="${to}">${name}</a>`).join('')}<a href="/guide/insurance-for-new-staff">새 직원 4대보험 신고</a><a href="/guide/insurance-when-staff-leaves">그만둔 직원 4대보험 상실신고</a>${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css}</style>\n</head>`);
}
