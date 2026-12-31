// 가산세 계산 쪽: 부가세, 종합소득세, 원천세를 늦게 신고하거나 늦게 냈을 때. 칸의 움직임은 late.js, 셈은 late-calc.js 에 있다
// 해마다 12월과 6월에 WHICH 의 마감을 고친다. 하루 이자(시행령 제27조의4)와 깎는 비율(법 제48조)은 해마다 2월과 12월에 다시 본다
// 홈택스에 직접 들어가 본 것은 아니다. 메뉴는 이름만 적었다
import { CALCS } from '../calcs.mjs';
import { crumbLd, esc, faq, faqLd, shell } from '../lib.mjs';
import { korean, weekday } from '../phone/core/day.js';
import { opened } from '../phone/payroll/filing.js';
import { bundle } from '../phone/build.mjs';
import { YEAR, law, table, won } from '../wage/pay.mjs';
import { FROM, late, steps } from './late-calc.js';
import { keepWords } from './shared.js';

const PATH = '/calc/late-tax';
const NAME = '가산세 계산기 (늦은 부가세, 소득세, 원천세)';
const said = day => `${korean(day)}(${weekday(day)})`;
export const VAT = opened(`${YEAR}-01-25`);
export const WHICH = [
  [`부가세 ${YEAR - 1}년 7~12월`, VAT],
  [`부가세 ${YEAR - 1}년 1~6월`, opened(`${YEAR - 1}-07-25`)],
  [`종합소득세 ${YEAR - 2}년에 번 것`, opened(`${YEAR - 1}-05-31`)],
  [`종합소득세 ${YEAR - 1}년에 번 것`, opened(`${YEAR}-05-31`)],
  [`원천세 ${YEAR - 1}년 12월에 준 돈`, opened(`${YEAR}-01-10`), 'staff'],
  [`원천세 ${YEAR}년 1월에 준 돈`, opened(`${YEAR}-02-10`), 'staff'],
  ['다른 부가세나 소득세', ''],
  ['다른 달의 원천세', '', 'staff'],
];
const MILLION = 1e6;
const vat = steps('none', VAT).map(([end, cut]) => ({ end, cut, ...late({ what: 'none', amount: MILLION, due: VAT, day: end }) }));
const [week, month] = vat;
const paid = late({ what: 'pay', amount: MILLION, due: VAT, day: month.end });
const staff = late({ what: 'staff', amount: 1e5, due: opened(`${YEAR}-01-10`), day: opened(`${YEAR}-02-10`) });

const questions = [
  ['낼 세금이 없는데 신고를 안 했어요', '가산세는 낼 세금에 곱하는 것이라 0원이면 신고 가산세도 0원입니다. 그래도 신고는 하세요. 산 것이 더 많아 돌려받을 돈이 있으면 신고해야 받습니다. 세금계산서를 끊었거나 받았으면 다른 가산세가 붙을 수 있습니다.'],
  ['매출이 적은 간이과세자도 붙나요?', '한 해 매출이 4,800만 원이 안 되어 부가세를 내지 않는 간이과세자는 신고 가산세가 없습니다(국세기본법 제47조의2 제3항). 신고하는 법은 <a href="/guide/simple-vat-return">간이과세자 부가세 신고</a>에 있습니다.'],
  ['돈이 없어서 못 내면 신고도 미룰까요?', '신고는 제때 하세요. 신고 가산세가 20%로 가장 큽니다. 신고만 해 두면 늦은 날만큼 하루 0.022%씩만 붙습니다. 장사가 크게 어려우면 마감 사흘 전까지 세무서에 납부기한을 늦춰 달라고 신청할 수 있습니다.'],
  ['고지서를 받으면 어떻게 되나요?', '고지서에 적힌 날까지 내지 않으면 못 낸 세금의 3%가 더 붙고, 150만 원이 넘으면 달마다 0.67%가 붙습니다. 세무서가 먼저 세금을 정하겠다고 알린 뒤에 하는 신고는 깎아 주지 않습니다.'],
  ['세금계산서를 늦게 끊은 것도 여기서 계산하나요?', '아니요. 세금계산서를 늦게 끊거나 안 끊은 가산세, 장부를 쓰지 않은 가산세, 지급명세서를 늦게 낸 가산세는 들어 있지 않습니다.'],
  ['지방소득세에도 붙나요?', '네. 종합소득세와 원천세에는 10%의 지방소득세가 따로 있고, 늦으면 거기에도 비슷한 가산세가 붙습니다. 위택스에서 함께 신고하세요. 부가세에는 지방소득세가 없습니다.'],
  ['매출을 빼고 신고한 것을 스스로 고치면요?', '위에서 \'적게 신고함\'을 고르세요. 한 달 안에 고치면 90%를 깎아 줍니다. 일부러 숨긴 것이면 가산세가 40%로 커지고 이 계산과 다릅니다.'],
];

const calc = `<div class="calc">
<div class="ask">
<div><label class="line stack" for="which"><span>어느 세금인가요?</span><span class="cell"><select id="which">${WHICH.map(([name, due, kind = ''], i) => `<option value="${i || ''}" data-due="${due}" data-kind="${kind}">${name}</option>`).join('')}</select></span></label></div>
<div id="due-field" hidden><label class="line" for="due"><span>원래 마감</span><span class="cell date"><b id="due-text" aria-hidden="true"></b><input id="due" type="date" min="${FROM}" max="2099-12-31"></span></label><p class="say bad" id="due-say" role="status"></p></div>
<fieldset class="kind" id="what-field"><legend>어떻게 되었나요?</legend><div><label><input type="radio" name="what" value="none" checked><span>신고를 안 함</span></label><label><input type="radio" name="what" value="less"><span>적게 신고함</span></label><label><input type="radio" name="what" value="pay"><span>돈만 못 냄</span></label></div></fieldset>
<div><label class="line" for="amount"><span>못 낸 세금</span><span class="cell"><input id="amount" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="1,000,000" aria-describedby="amount-say"></span></label><p class="say" id="amount-say" role="status"></p></div>
<div><label class="line" for="day"><span>신고하고 낼 날</span><span class="cell date"><b id="day-text" aria-hidden="true"></b><input id="day" type="date" min="${FROM}" max="2099-12-31"></span></label></div>
</div>
<div id="out" aria-live="polite">
<p class="why" id="early" hidden></p>
<div id="late">
<dl class="answer"><div><dt>가산세 <small id="example">(예시)</small></dt><dd id="o-sum"></dd></div><div><dt>세금까지 더하면</dt><dd id="o-total"></dd></div></dl>
<p class="why" id="why"></p>
<dl class="few"><dt id="l-fine"></dt><dd id="o-fine"></dd><dt id="l-day"></dt><dd id="o-day"></dd></dl>
</div>
</div>
</div>
<p class="note">고지서를 받기 전에 스스로 신고하고 낼 때의 어림입니다. 세무 상담이 아닙니다. 적은 것은 저장하지 않습니다.</p>`;

const side = `<div id="plan"><h2>언제 하면 얼마인가요?</h2>
<figure><table><thead><tr><th>신고하고 내는 날</th><th class="r">가산세</th></tr></thead><tbody id="rows"></tbody></table></figure>
<p class="note">단계의 마지막 날이 쉬는 날이면 그 앞에 하는 것이 안전합니다.</p></div>
<h2 id="how">늦었을 때 하는 일</h2>
<ul class="ticks"><li><b>신고를 안 했으면 '기한 후 신고'</b><br>홈택스의 세금신고에서 그 세금을 고르면 정기신고 옆에 있습니다.</li><li><b>적게 했으면 '수정신고'</b><br>빠뜨린 매출을 더하거나 잘못 뺀 것을 고칩니다. 거꾸로 세금을 많이 냈으면 '경정청구'입니다.</li><li><b>신고한 날 바로 냅니다</b><br>신고만 하고 내지 않으면 하루 이자가 계속 붙습니다.</li></ul>`;

const text = `<h2 id="week">${YEAR}년부터 일주일 안이면 75%를 깎아 줍니다</h2>
<p>신고를 놓치면 낼 세금의 20%가 가산세로 붙습니다. 빨리 신고할수록 깎아 주는데, ${YEAR}년 1월 1일부터 하는 신고에는 <b>일주일 안</b>이라는 단계가 새로 생겼습니다. ${YEAR}년 1월의 부가세를 놓쳤을 때 낼 세금이 ${won(MILLION)}이면 이렇습니다.</p>
${table(['신고하고 낸 날', '깎는 비율', '가산세'], [...vat.map(x => [`${said(x.end)}까지`, `${x.cut}%`, `<b>${won(x.sum)}</b>`]), ['그 뒤', '0%', '200,000원에 이자를 더함']], '하루 0.022%씩 붙는 것까지 더한 금액입니다. 마지막 날에 신고하고 낸 것으로 셌습니다.')}
<p>${said(VAT)}의 마감을 하루 넘겼다고 포기하지 마세요. ${said(week.end)}까지 하면 ${won(week.sum)}이고, 그다음 날이면 가산세가 두 배쯤이 됩니다.</p>
<h2 id="kinds">가산세는 두 가지가 더해집니다</h2>
${table(['무엇', '얼마', '빨리 하면'], [
  ['<b>신고를 안 함</b>', '20%', '75%, 50%, 30%, 20% 깎음'],
  ['<b>적게 신고함</b>', '10%', '90%에서 10%까지 깎음'],
  ['<b>돈을 늦게 냄</b>', '하루 0.022%', '깎지 않음'],
  ['<b>원천세를 늦게 냄</b>', '3%와 하루 0.022%', '깎지 않음'],
], '못 낸 세금에 곱합니다. 원천세는 둘을 합쳐 10%까지입니다.', 9)}
<ul>
<li><b>부가세와 소득세</b><br>신고를 안 하고 돈도 안 냈으면 20%와 하루 0.022%가 함께 붙습니다. 신고는 했고 돈만 한 달 늦었으면 ${won(MILLION)}에 ${won(paid.sum)}입니다.</li>
<li><b>직원 급여에서 뗀 원천세</b><br>신고 가산세는 없고 늦게 낸 것에만 붙습니다. ${won(1e5)}을 한 달 늦게 내면 ${won(staff.sum)}입니다. 신고하는 법은 <a href="/guide/withholding-tax-return">원천세 신고</a>에 있습니다.</li>
</ul>
<p>${YEAR}년 1월 1일부터 돌아오는 마감은 낸 날도 하루로 셉니다. 1월 25일이 마감이고 1월 26일에 내면 하루입니다. 그 앞의 마감은 낸 날을 빼고 셉니다.</p>
<h2 id="input">늦게 신고해도 매입세액은 뺍니다</h2>
<p>부가세를 늦게 신고해도 산 것의 부가세를 뺄 수 있습니다. 받은 세금계산서와 카드 영수증의 명세를 함께 내면 됩니다. 그래서 20%를 곱하는 금액은 매출의 부가세가 아니라 뺄 것을 뺀 <b>낼 세금</b>입니다. 얼마인지 모르면 <a href="/calc/vat">부가세 계산기</a>에서 먼저 어림하고, 무엇을 빼는지는 <a href="/guide/vat-input-tax">매입세액 공제</a>에서 보세요.</p>
<p class="when">${keepWords(`근거: ${law('국세기본법/제47조의2', '국세기본법 제47조의2')}부터 ${law('국세기본법/제47조의5', '제47조의5')}, ${law('국세기본법/제48조', '제48조')}, ${law('국세기본법시행령/제27조의4', '시행령 제27조의4')}. 일주일과 낸 날의 셈은 2026년 12월 22일에 공포된 법률 제22143호에 있습니다.`)}</p>
<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keepWords(a)]))}`;

export async function page() {
  const [script, css] = await Promise.all([bundle('../calc/late.js'), bundle('../calc/late.css')]);
  return shell({
    title: `가산세 계산기 ${YEAR}, 부가세 기한 후 신고 무신고·납부지연`,
    desc: '부가세나 종합소득세 신고를 놓쳤거나 늦게 낼 때 붙는 가산세가 나옵니다. 2027년부터 일주일 안에 신고하면 75%를 깎아 줍니다. 원천세도 계산합니다.',
    path: PATH,
    og: 'late-tax',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>세금 신고가 늦었어요. 얼마가 붙나요?</h1>
<p class="lead">부가세나 소득세 신고를 놓쳤으면 일주일 안에 하세요. ${YEAR}년부터 신고 가산세를 75% 깎아 줍니다.</p>
<noscript><p class="tip">이 도구는 자바스크립트를 켜야 쓸 수 있습니다. 아래 표는 그냥 볼 수 있습니다.</p></noscript>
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
<div class="links">${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css}</style>\n</head>`);
}
