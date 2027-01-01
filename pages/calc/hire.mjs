// 직원 한 명을 쓰는 데 드는 돈을 셈하는 쪽. 칸의 움직임은 hire.js, 셈과 산재보험료율의 근거는 hire-calc.js 에 있다. 시간으로 주는 알바는 알바 급여 계산기(wage.mjs)다
import { CALCS } from '../calcs.mjs';
import { SOLD, soldNote } from '../excel-tools.mjs';
import { crumbLd, esc, faq, faqLd, shell } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';
import { ASK, FULL, RATES, YEAR, law, table, won } from '../wage/pay.mjs';
import { HURT, WORKS, hire } from './hire-calc.js';
import { yes } from './parts.mjs';
import { keepWords as keep } from './shared.js';

const PATH = '/calc/staff-cost';
const NAME = '직원 인건비 계산기 (사장님 몫 4대보험)';
const n = x => x.toLocaleString('ko-KR');
const PAY = 2500000;
const main = hire({ pay: PAY });
const PAYS = [FULL, 2500000, 3000000, 3500000, 4000000];
const more = [20, 30, 40, 50].map(food => [food, Math.ceil(main.total / (1 - food / 100) / 1e4)]); // 만 원

const questions = [
  ['식대는 왜 따로 적나요?', '세금이 붙지 않는 식대에는 4대보험료도 붙지 않습니다. 같은 250만 원이라도 그 안에 식대 20만 원이 있으면 사장님과 직원이 내는 보험료가 모두 줄어듭니다. <a href="/guide/meal-allowance-tax-free">식대 비과세</a>에 조건을 적었습니다.'],
  ['퇴직금도 달마다 나가나요?', '아니요. 한 해를 채우고 그만둘 때 한꺼번에 줍니다. 한 주 40시간 일하는 분이면 한 해에 한 달 월급보다 15%쯤 많은 돈이 됩니다. 여기에서는 그 돈을 열두 달로 나누었습니다. 달마다 따로 떼어 두면 그때 놀라지 않습니다. 정확한 금액은 <a href="/calc/severance-pay">퇴직금 계산기</a>에서 나옵니다. 한 해를 채우지 못하고 그만두면 주지 않습니다.'],
  ['알바도 4대보험에 드나요?', '한 달에 60시간 이상 일하면 대개 넷 모두 듭니다. 60시간이 안 되면 산재보험만 들거나 고용보험까지 듭니다. <a href="/guide/insurance-for-new-staff">직원이 들어왔을 때의 신고</a>에서 보세요.'],
  ['3.3%만 떼면 보험료를 안 내도 되나요?', '사장님이 정한 시간과 자리에서 시키는 일을 하는 분은 직원입니다. 프리랜서로 신고했다가 직원으로 밝혀지면 못 낸 보험료를 한꺼번에 냅니다.'],
  ['나라에서 보험료를 도와주나요?', '직원이 10명이 안 되고 월급이 적은 직원을 새로 뽑으면 국민연금과 고용보험료 일부를 도와주는 두루누리 지원이 있습니다. 올해 조건은 근로복지공단(1588-0075)에 물어보세요.'],
  ['보험료 고지서와 몇십 원이 달라요.', '공단은 신고해 둔 월급으로 보험료를 셈합니다. 이달 월급이 신고한 금액과 다르면 고지서도 다릅니다. 산재와 고용보험료도 이듬해 3월에 다시 셈해 맞춥니다.'],
  ['적은 것이 이 사이트로 넘어오나요?', '아니요. 계산은 지금 쓰는 휴대폰이나 컴퓨터 안에서만 하고, 저장하지 않습니다.'],
];

const line = (id, name, value, more = '') => `<div><label class="line" for="${id}"><span>${name}</span><span class="cell"><input id="${id}" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off"${value ? ` value="${value}"` : ''}${more} aria-describedby="${id}-say"></span></label><p class="say" id="${id}-say" role="status"></p></div>`;
const calc = `<div class="calc float">
<div class="ask">
${line('pay', '월급', n(PAY))}
${line('meal', '따로 주는 식대', '', ' placeholder="0"')}
<div><label class="line" for="work"><span>업종</span><span class="cell"><select id="work">${WORKS.map(([name], i) => `<option value="${i || ''}">${name}</option>`).join('')}</select></span></label></div>
${yes('retire', '퇴직금으로 쌓을 돈도 넣기').replace('id="retire"', 'id="retire" checked')}
</div>
<div id="out" aria-live="polite">
<dl class="answer"><div><dt>한 달에 드는 돈 <small id="example">(예시)</small></dt><dd id="o-total"></dd></div><div><dt>직원 통장에 갈 돈</dt><dd id="o-sent"></dd></div></dl>
<p class="why" id="why"></p>
<dl class="few" id="few"></dl>
</div>
</div>
<p class="note">월급은 세금과 보험료를 떼기 전 금액입니다. 한 주 40시간 일하는 만 60세가 안 된 직원이 4대보험에 모두 들었고, 함께 사는 가족 공제는 본인 한 명으로 셈했습니다. 적은 것은 저장하지 않습니다.</p>`;

const side = `<h2>월급 말고 무엇이 더 드나요?</h2>
<ul class="ticks"><li><b>국민연금 ${RATES.pension}%</b><br>직원과 똑같이 냅니다. 2026년에는 4.75%였습니다.</li><li><b>건강보험 ${RATES.health}%와 장기요양</b><br>직원과 똑같이 냅니다. 장기요양은 건강보험료의 ${RATES.care}%입니다.</li><li><b>고용보험 ${RATES.boss}%</b><br>직원은 ${RATES.job}%를 내고 사장님은 0.25%를 더 냅니다(직원 150명 미만).</li><li><b>산재보험</b><br>사장님만 냅니다. 음식점과 가게는 ${((WORKS[0][1] + HURT) / 10).toFixed(2)}%입니다.</li><li><b>퇴직금</b><br>한 해에 30일 치입니다. 한 달 월급보다 15%쯤 많습니다(${law('근로자퇴직급여보장법/제8조', '퇴직급여법 제8조')}).</li></ul>
<h2>이달 급여를 줄 때는</h2>
<p>직원마다 떼는 돈과 명세서는 <a href="/phone/payroll">휴대폰 급여대장</a>에서 만듭니다. 시간으로 주는 알바는 <a href="/calc/part-time-pay">알바 급여 계산기</a>를 쓰세요.</p>`;

const text = `<h2 id="table">월급이 이만큼이면 사장님은 얼마가 드나요?</h2>
${table(['월급', '보험료', '퇴직금 몫', '모두'], PAYS.map((pay) => {
  const x = hire({ pay });
  return [n(pay), n(x.boss), n(x.later), `<b>${n(x.total)}</b>`];
}), `${YEAR}년 1월 요율이고 음식점이나 가게입니다. 보험료는 사장님 몫에 산재보험료를 더한 것입니다. 첫 줄은 최저시급으로 한 주 40시간 일하는 분의 월급입니다. 단위는 원입니다.`)}
<p>${keep(`월급이 ${won(PAY)}이면 보험료로 ${won(main.boss)}, 퇴직금으로 ${won(main.later)}이 더 듭니다. 직원 통장에는 ${won(main.sent)}이 갑니다. 사장님이 쓰는 돈과 직원이 받는 돈이 한 달에 ${won(main.total - main.sent)} 차이 납니다.`)}</p>
<h2 id="sales">한 명을 더 쓰면 얼마를 더 팔아야 하나요?</h2>
<p>월급 ${won(PAY)}인 직원에게 한 달 ${won(main.total)}이 듭니다. 재료비를 뺀 돈으로 이만큼을 벌어야 본전입니다. 부가세를 뺀 매출입니다.</p>
${table(['재료비가 매출의', '한 달에 더 팔 돈', '하루에(26일)'], more.map(([food, x]) => [`${food}%`, `<b>${n(x)}만 원</b>`, `${n(Math.ceil(x / 26))}만 원`]))}
<p>정부 조사에서 음식점의 재료비는 평균 40.7%였습니다. 우리 가게 숫자를 구하는 법은 <a href="/guide/restaurant-food-cost">음식점 원가율</a>에 적었습니다.</p>
<h2 id="work-rate">업종마다 다른 산재보험료율</h2>
${table(['업종', '산재보험료율', '월급 250만 원이면'], WORKS.map(([name, rate], i) => [name, `${((rate + HURT) / 10).toFixed(2)}%`, won(hire({ pay: PAY, work: i }).hurt)]), `${YEAR}년 요율이고, 모든 업종에 똑같이 붙는 출퇴근 재해 0.06%를 더했습니다.`)}
<p>고용노동부가 <a href="https://www.moel.go.kr/info/lawinfo/lawmaking/view.do?bbs_seq=20261200937">2027년도 사업종류별 산재보험료율</a>에 정해 둔 것입니다. 우리 가게가 어느 업종으로 들어 있는지는 근로복지공단(1588-0075)에서 알려 줍니다.</p>
<h2 id="not">넣지 않은 것</h2>
<ul class="ticks no"><li><b>연장, 야간, 휴일수당</b><br><a href="/calc/overtime-pay">연장·야간·휴일수당 계산기</a>에서 따로 봅니다. 수당에도 보험료가 붙습니다.</li><li><b>쓰지 못한 연차의 돈</b><br>직원이 5명 이상인 가게만 해당합니다.</li><li><b>밥값, 옷, 교육</b><br>가게마다 달라서 넣지 않았습니다.</li><li><b>아주 작은 부담금</b><br>산재보험료와 함께 나오는 임금채권부담금 같은 것은 넣지 않았습니다.</li></ul>
${soldNote(['payroll'])}<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keep(a)]))}
${ASK}`;

export async function page() {
  const [script, css] = await Promise.all([bundle('../calc/hire.js'), bundle('../calc/hire.css')]);
  return shell({
    title: `직원 인건비 계산기 ${YEAR}, 4대보험 사업주 부담금`,
    desc: '월급만 적으면 사장님이 내는 4대보험료와 산재보험료, 퇴직금까지 더해 직원 한 명에게 한 달에 드는 돈이 나옵니다.',
    path: PATH,
    og: 'staff-cost',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>직원 한 명, 한 달에 얼마가 드나요?</h1>
<p class="lead">월급을 적으면 사장님이 내는 4대보험료와 퇴직금까지 더해 보여 줍니다.</p>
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
<div class="links"><a href="/phone/payroll">휴대폰 급여대장</a>${SOLD.map(([to, name]) => `<a href="${to}">${name}</a>`).join('')}<a href="/guide/labor-cost-ratio">인건비는 매출의 몇 %가 맞나</a><a href="/guide/no-contract-fine">근로계약서를 안 썼을 때</a><a href="/guide/part-time-no-insurance">4대보험에 안 들었을 때</a><a href="/guide/insurance-for-new-staff">직원이 들어왔을 때 신고</a>${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css}</style>\n</head>`);
}
