// 직원 연말정산 계산 쪽: 적는 칸과, 검색으로 온 사람이 읽을 글. 칸의 움직임은 settlement.js, 계산은 settle-calc.js, 계산한 차례와 보낼 글은 settle-words.js 에 있다
// 그만두는 달의 것(중도퇴사)과, 2월에 하는 지난해 것(공제신고서를 내지 않은 직원) 두 가지다
// 읽고 쓴 것(2026년 12월 31일): 소득세법 제47·50·51조의3·52·55·59·59조의2·59조의4·86·134·137·138·140·143·164조, 시행령 제197·198·201조, 법률 제21548호 부칙 제2조(자녀의 나이), 제22151호 부칙(가족의 소득),
// 시행규칙 별지 제24호서식(1)의 작성방법(앞 직장의 결정세액, 1원 미만), 지방세법 제103조의15, 국고금관리법 제47조. 글에 나오는 금액은 여기서 계산하고 settlement.test.mjs 가 다시 맞춰 본다
import { CALCS } from '../calcs.mjs';
import { SHELF } from '../config.mjs';
import { SOLD, soldNote } from '../excel-tools.mjs';
import { crumbLd, esc, faq, faqLd, shell, tables } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';
import { FULL, YEAR, law, table, won } from '../wage/pay.mjs';
import { count, day, money, two, yes } from './parts.mjs';
import { differ, monthly, yearTax } from './settle-calc.js';
import { does, size } from './settle-words.js';
import { keepWords as keep } from './shared.js';

const PATH = '/calc/year-end-settlement';
const NAME = '중도퇴사 연말정산 계산기';
const tax = article => law(`소득세법/제${article}`, `소득세법 제${article}`);

// 달마다 같은 급여를 간이세액표대로 떼고 준 직원. filed 면 국민연금과 보험료만 적은 공제신고서를 냈을 때다
function back(pay, many, year = YEAR, filed = false) {
  const paid = monthly({ pay, many, year });
  const { due } = yearTax(paid.won, filed ? paid : undefined);
  const r = differ(due, paid);
  return { ...paid, ...r, taken: paid.tax, due, sum: r.tax + r.local };
}

const notFor = [
  ['의료비, 카드값, 월세 공제를 받을 직원', '여기에는 본인, 가족, 자녀, 국민연금, 건강·장기요양·고용보험료만 있습니다. 다른 공제가 있으면 홈택스에서 계산하세요. 그만두는 직원은 빠진 공제를 다음 해 5월에 종합소득세를 신고하면서 받을 수 있습니다.'],
  ['중소기업 취업자 소득세 감면을 받는 직원', `감면은 넣지 않았습니다(${law('조세특례제한법/제30조', '조세특례제한법 제30조')}). <a href="/calc/young-worker-tax">감면 계산기</a>를 보세요.`],
  ['하루씩 계약해서 일한 분', `일용직은 연말정산을 하지 않습니다. 급여를 줄 때 뗀 것으로 끝납니다(${tax('134조')}).`],
  ['3.3%나 2.2%를 떼던 프리랜서', '직원이 아니어서 이 계산을 하지 않습니다. 본인이 다음 해 5월에 종합소득세를 신고합니다.'],
  ['같은 때에 두 곳에서 급여를 받은 직원', `직원이 한 곳을 정하고, 그곳에서 두 급여를 더해 계산합니다(${tax('137조의2')}). 모르는 것은 126에 물어보세요.`],
];

const questions = [
  ['직원이 한 명뿐인데도 하나요?', `합니다. 직원 수와 상관없이 급여에서 소득세를 떼는 곳은 모두 합니다(${tax('137조')}).`],
  ['소득세를 떼지 않던 알바도 하나요?', '일용직이 아니면 합니다. 급여가 적어서 뗀 세금이 없으면 돌려줄 돈도 없습니다. 원천세 신고의 중도퇴사(A02)에는 사람 수와 급여를 적습니다.'],
  ['한 달만 일하고 그만둔 직원은요?', `똑같이 합니다. 월급 2,500,000원을 한 번 주었으면 뗀 소득세 ${won(back(2500000, 1).taken)}과 지방소득세를 모두 돌려줍니다. 한 해 급여가 적어서 낼 세금이 없기 때문입니다.`],
  ['1월에 그만둔 직원은 어떻게 하나요?', `두 번 계산합니다. 1월 급여는 위에서 '그만둘 때'로 하고, 지난해 급여는 '2월에, 지난해 것'으로 합니다. 지난해 것은 2월에 줄 급여가 없어도 2월 말일에 한 것으로 봅니다(${tax('134조')}).`],
  ['세무사가 알려 준 금액과 다른데요?', '가족이나 보험료를 넣었는지에 따라 달라집니다. \'직원이 공제신고서를 냈어요\'를 누르고 다시 보세요. 뗀 세금도 급여대장과 맞는지 보세요. 그래도 다르면 세무사에게 무엇을 넣었는지 물어보세요.'],
  ['직원인데 제가 계산해 봐도 되나요?', '됩니다. 급여명세서에 적힌 소득세를 더해서 적으면 더 정확합니다. 마지막 급여에 돌려받을 세금이 들어 있는지 견주어 보세요. 가족, 보험료, 카드값 같은 공제는 다음 해 5월에 종합소득세를 신고하면서 받습니다.'],
  ['직원이 다른 곳에 취직하면 어떻게 되나요?', `새로 간 곳에서 두 곳의 급여를 더해 다시 계산합니다(${tax('138조')}). 그때 쓰라고 근로소득 원천징수영수증을 줍니다.`],
  ['돌려줄 돈을 안 주면 안 되나요?', `주어야 합니다. 더 뗀 세금은 직원의 돈입니다(${tax('137조')}). 가게는 그만큼 원천세를 덜 내서 돌려받습니다.`],
  ['여기에 적은 내용이 이 사이트로 넘어오나요?', '아니요. 계산도 글도 지금 쓰는 휴대폰이나 컴퓨터 안에서만 만들고, 저장하지 않습니다. 화면을 닫으면 사라집니다.'],
  ['헷갈리면 어디에 물어보나요?', '국세상담센터(국번 없이 126)에 물어보세요. 지방소득세는 가게가 있는 시·군·구청의 세무과에 물어보세요.'],
];

const calc = `<div class="calc vat float">
<div class="ask">
<div class="pair">${two('언제 하는 연말정산인가요?', 'when', ['leaving', '그만둘 때'], ['february', '2월에, 지난해 것'])}</div>
<div id="last-field">${day('last', '마지막으로 일한 날', '고르지 않으면 오늘입니다.', '', '2026-01-01')}</div>
<p class="help" id="about" hidden></p>
<div class="pair">${two('급여가 달마다 같았나요?', 'way', ['same', '같아요'], ['varied', '달라요'])}</div>
<div id="same-fields">${money('month', '월급', '세금과 보험료를 떼기 전 금액입니다. 식대처럼 세금이 안 붙는 돈은 빼세요.', '2,500,000')}
${count('many', '몇 달치인가요?', '달', '적지 않으면 1월부터 세어서 넣습니다.', '6')}
<div class="faq"><details id="real"><summary>마지막 달 급여나 뗀 세금이 다르면</summary>
<div id="end-field">${money('end', '마지막 달에 준 급여', '한 달을 다 채우지 못해서 적게 준 때에만 적으세요. 식대는 빼세요.', '1,250,000')}</div>
${money('tax', '그동안 뗀 소득세', '달마다 뗀 소득세를 모두 더한 금액입니다. 떼지 않았으면 0을 적으세요. 비워 두면 간이세액표대로 가족 1명으로 뗀 것으로 계산합니다.', '213,600')}
${money('local', '그동안 뗀 지방소득세', '적지 않으면 소득세의 10%입니다.', '21,360')}
</details></div></div>
<div id="varied-fields" hidden>${money('sum', '모두 더한 급여', '1월에 일한 몫부터 마지막 급여까지, 세금과 보험료를 떼기 전 금액입니다. 식대처럼 세금이 안 붙는 돈은 빼세요.', '15,000,000')}
${money('sum-tax', '그동안 뗀 소득세', '달마다 뗀 소득세를 모두 더하세요. 떼지 않았으면 0을 적으세요.', '213,600')}
${money('sum-local', '그동안 뗀 지방소득세', '적지 않으면 소득세의 10%입니다.', '21,360')}</div>
${yes('filed', '직원이 공제신고서를 냈어요')}
<div id="filed-fields" hidden>${money('pension', '그동안 뗀 국민연금', '직원의 급여에서 뗀 것만 더하세요.', '712,500')}
${money('dues', '그동안 뗀 건강·장기요양·고용보험료', '셋을 모두 더하세요. 직원의 급여에서 뗀 것만 넣습니다.', '745,080')}
${count('family', '공제받을 가족 수', '명', '본인은 빼세요.', '2')}
<div id="kids-box" hidden>${count('kids', '그 가운데 자녀세액공제를 받는 자녀', '명', '2016년까지 태어난 자녀입니다.', '1')}</div></div>
<div class="faq"><details id="other"><summary>그해에 다른 곳에서도 일했나요?</summary>
<p class="lead2">앞 직장에서 받은 근로소득 원천징수영수증을 보고 적으세요. 거기에 적힌 급여와 결정세액을 더해서 계산합니다.</p>
${money('old', '앞 직장의 급여', '비과세 소득은 빼고, 급여와 상여를 모두 더한 금액(계)입니다.', '9,000,000')}
${money('old-tax', '앞 직장의 소득세 결정세액', '뗀 세금이 아니라 결정세액 칸의 금액입니다.', '0')}
${money('old-local', '앞 직장의 지방소득세 결정세액', '적지 않으면 소득세의 10%입니다.', '0')}
</details></div>
</div>
<div id="result" aria-live="polite">
<p class="wait" id="wait"></p>
<div id="out" hidden>
<dl class="answer"><div><dt id="o-name"></dt><dd id="o-sum"></dd></div><div><dt id="o-tax-name"></dt><dd id="o-tax"></dd></div><div><dt id="o-local-name"></dt><dd id="o-local"></dd></div></dl>
<div class="why" id="why"></div>
<dl class="few" id="lines"></dl>
<p class="why"><a class="keep" href="#not">이 계산기가 안 맞는 때</a></p>
</div>
</div>
</div>
<p class="note">소득세법으로 계산한 것이며 세무 상담이 아닙니다. 홈택스에서 계산한 금액과 다르면 홈택스의 것이 맞습니다. 적은 것은 저장하지 않고, 이 사이트로 넘어오지도 않습니다.</p>`;

// 지어낸 직원. 아직 적지 않은 사람에게 보여 준다
const some = { pay: 2500000, many: 6 };
const one = back(some.pay, some.many);
const row = (name, value) => `<dt><span>${name}</span></dt><dd>${value}</dd>`;
const side = `<div id="mine" hidden>
<h2>직원에게 보낼 글</h2>
<p class="letter" id="letter"></p>
<div class="go"><button class="btn" id="send" type="button" hidden>글로 보내기</button><button class="btn" id="copy" type="button">글 복사하기</button></div>
<p class="say" id="said" role="status"></p>
<textarea class="letter" id="by-hand" rows="10" readonly hidden aria-label="보낼 글"></textarea>
<h2>신고에 적을 것</h2>
<table class="sums"><tbody id="report"></tbody></table>
<p class="help" id="until"></p>
<h2>이렇게 계산했습니다</h2>
<table class="sums"><tbody id="steps"></tbody></table>
</div>
<div id="example">
<h2>이렇게 나옵니다</h2>
<p>지어낸 직원입니다. 월급 ${won(some.pay)}을 1월부터 6월까지 받고 그만두었습니다. 공제신고서는 내지 않았습니다.</p>
<div class="calc vat"><dl class="few">${row(`${YEAR}년 급여`, won(one.won))}${row('낼 소득세<small>결정세액</small>', won(one.due))}${row(`그동안 뗀 소득세<small>${won(one.taken / some.many)} × ${some.many}달</small>`, won(one.taken))}${row('<b>돌려줄 세금</b><small>소득세와 지방소득세</small>', won(-one.sum))}</dl></div>
</div>`;

// 월급과 달수마다 돌려줄 세금. 시급과 간이세액표가 바뀌면 저절로 바뀐다
const PAYS = [FULL, 2500000, 3000000, 3500000, 4000000];
const rows = PAYS.map(pay => [won(pay), ...[3, 6, 9].map(many => won(-back(pay, many).sum))]);
const [last, whole, eased] = [back(3000000, 11), back(3000000, 12, YEAR - 1), back(3000000, 12, YEAR - 1, true)];

const text = `<h2>그만두는 달에 왜 연말정산을 하나요?</h2>
<p>${keep(`달마다 떼는 소득세는 간이세액표를 보고 어림해서 미리 뗀 돈입니다(${tax('134조')}). 중간에 그만두면 한 해 급여가 적어지고, 급여가 적으면 세금은 더 많이 줄어듭니다. 그래서 미리 뗀 세금이 낼 세금보다 많은 때가 많습니다.`)}</p>
<p>${keep(`가게는 마지막 급여를 줄 때 1월에 일한 몫부터 더한 급여로 세금을 다시 계산합니다. 더 뗀 세금은 급여에 더해 돌려주고, 덜 뗀 세금은 급여에서 뺍니다(${tax('137조')}). 직원이 한 명이어도 합니다.`)}</p>
<h2>월급과 달수로 보면 얼마인가요?</h2>
${table(['월급', '3달', '6달', '9달'], rows, `${YEAR}년 1월부터 일하고 그만둔 직원에게 돌려줄 소득세와 지방소득세입니다. 달마다 간이세액표대로 가족 1명으로 떼었고 공제신고서를 내지 않은 때의 금액입니다.`)}
<p>${keep(`한 해를 거의 채우고 그만두면 거꾸로 더 뗄 세금이 나오기도 합니다. 월급 3,000,000원으로 11월까지 일했으면 ${size(last.sum)}을 ${does(last.sum, '돌려줍니다', '더 뗍니다')}. 직원이 공제신고서를 내면 이 돈이 줄어듭니다.`)}</p>
<h2>공제신고서를 내면 무엇이 달라지나요?</h2>
<p>${keep(`직원이 마지막 급여를 받기 전에 '근로소득자 소득·세액 공제신고서'를 내면 가족, 국민연금, 건강보험료 같은 공제를 넣어 계산합니다(${tax('140조')}). 내지 않으면 본인 공제 150만 원과 표준세액공제 13만 원만 넣습니다(${tax('137조')}).`)}</p>
<p>${keep(`건강·장기요양·고용보험료를 넣으면 표준세액공제는 받지 못합니다(${tax('59조의4')}). 이 계산기는 둘을 견주어 세금이 적은 쪽으로 계산합니다. 돌려받을 세금은 그동안 뗀 세금보다 많을 수 없으니, 낼 소득세가 이미 0원이면 신고서를 내도 금액이 같습니다.`)}</p>
<h2>언제 무엇을 하나요?</h2>
<ol class="ticks"><li><b>마지막 급여를 주기 전</b><br>${keep('공제신고서를 낼지 직원에게 물어봅니다. 그해에 다른 곳에서 일했으면 그곳의 근로소득 원천징수영수증도 받습니다.')}</li>
<li><b>마지막 급여를 줄 때</b><br>${keep('돌려줄 세금을 더하거나 더 뗄 세금을 뺍니다. 명세서에는 급여와 따로 한 줄로 적습니다.')}</li>
<li><b>다음 달 10일까지</b><br>${keep('원천세 신고의 중도퇴사(A02)에 적습니다. 지방소득세도 같은 날까지 신고합니다.')} <a href="/guide/withholding-tax-return#leaver">그만둔 직원이 있을 때 신고서에 적는 법</a></li>
<li><b>다음 달 말일까지</b><br>${keep(`직원에게 근로소득 원천징수영수증을 줍니다(${tax('143조')}).`)}</li>
<li><b>다음 해 3월 10일까지</b><br>${keep(`그해에 급여를 준 직원 모두의 지급명세서를 홈택스에 냅니다. 그만둔 직원 것도 이때 냅니다(${tax('164조')}).`)}</li></ol>
<h2>돌려줄 돈은 어디서 나오나요?</h2>
<p>${keep(`먼저 가게 돈으로 직원에게 주고, 그달에 낼 원천세에서 그만큼 뺍니다(${law('소득세법시행령/제201조', '소득세법 시행령 제201조')}). 낼 원천세보다 돌려준 돈이 많으면 남은 돈을 다음 달로 넘기거나 세무서에 환급을 신청합니다.`)}</p>
<h2 id="february">2월에 하는 연말정산은 무엇이 다른가요?</h2>
<p>${keep('계속 다니는 직원은 다음 해 2월분 급여를 줄 때 지난해 급여로 계산합니다. 직원이 공제신고서와 서류를 냈으면 홈택스에서 하는 것이 정확합니다. 이 계산기는 내지 않은 직원이나, 보험료와 가족만 적어 낸 직원에게 맞습니다.')}</p>
<p>${keep(`한 해를 모두 일한 직원이 신고서를 내지 않으면 더 뗄 세금이 큽니다. ${YEAR - 1}년에 월급 3,000,000원을 열두 달 받았으면 ${size(whole.sum)}입니다. 국민연금과 건강·장기요양·고용보험료만 적어 내도 ${size(eased.sum)}으로 줄어듭니다. 그래서 신고서를 꼭 받으세요.`)}</p>
<p>${keep(`더 뗄 소득세가 10만 원을 넘으면 2월분부터 4월분 급여까지 나누어 뗄 수 있습니다(${tax('137조')}).`)}</p>
<h2 id="not">이 계산기가 안 맞는 때</h2>
<ul class="ticks no">${notFor.map(([when, why]) => `<li><b>${when}</b><br>${keep(why)}</li>`).join('')}</ul>
<h2 id="book">급여대장에 적어 두었으면</h2>
<p><a href="/phone/payroll">휴대폰 급여대장</a>에 적은 직원은 마지막 날만 고르세요. 달마다 준 급여와 뗀 세금으로 저절로 계산하고, 누르면 마지막 급여와 명세서에 넣습니다. 원천세 신고에 적을 숫자, 퇴직금, 4대보험 상실 신고를 언제까지 하는지도 함께 나옵니다.${SHELF ? ' 두 명까지 무료입니다.' : ''}</p>
<p class="go"><a class="btn line" href="/phone/payroll">휴대폰 급여대장 열기</a></p>
${soldNote(['payroll'])}<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keep(a)]))}`;

export async function page() {
  const [script, ...css] = await Promise.all([bundle('../calc/settlement.js'), ...['calc', 'vat', 'refund', 'severance', 'settlement'].map(x => bundle(`../calc/${x}.css`))]);
  return shell({
    title: '중도퇴사 연말정산 계산기: 그만둔 직원에게 돌려줄 세금',
    desc: '직원이 그만두는 달의 연말정산입니다. 마지막 날과 월급만 적으면 돌려줄 소득세와 지방소득세, 원천세 신고의 중도퇴사(A02)에 적을 숫자, 직원에게 보낼 글이 나옵니다. 2월에 공제신고서를 내지 않은 직원의 것도 됩니다.',
    path: PATH,
    og: 'year-end-settlement',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>중도퇴사 연말정산 계산기</h1>
<p class="lead">직원이 그만두면 마지막 급여를 줄 때 세금을 다시 계산합니다. 마지막 날과 월급만 적으세요. 얼마를 돌려주고 신고에 무엇을 적는지 나옵니다.</p>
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
<div class="links"><a href="/phone/payroll">휴대폰 급여대장</a>${SOLD.map(([to, name]) => `<a href="${to}">${name}</a>`).join('')}<a href="/guide/withholding-tax-return">원천세 직접 신고하기</a><a href="/guide/monthly-wage-statement">간이지급명세서 내기</a><a href="/guide/year-end-settlement-for-shops">직원 연말정산, 사장님이 하는 일</a><a href="/guide/insurance-when-staff-leaves">4대보험 상실신고와 이직확인서</a>${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css.join('')}</style>\n</head>`);
}
