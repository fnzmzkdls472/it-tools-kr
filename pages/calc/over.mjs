// 연장, 야간, 휴일수당 계산 쪽. 칸의 움직임은 over.js, 셈은 over-calc.js 에 있다. 한 달을 달력으로 세는 것은 알바 급여 계산기(wage.mjs)다
// 근거: 근로기준법 제50조, 제53조, 제54조, 제56조, 제57조, 시행령 제6조, 제30조, 별표 1. 1시간 단위의 배수는 HOUR 에서 셈한다
import { CALCS } from '../calcs.mjs';
import { SOLD, soldNote } from '../excel-tools.mjs';
import { crumbLd, esc, faq, faqLd, shell } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';
import { ASK, WAGE, YEAR, law, table, won } from '../wage/pay.mjs';
import { dayPay } from './over-calc.js';
import { yes } from './parts.mjs';
import { keepWords } from './shared.js';

const PATH = '/calc/overtime-pay';
const NAME = '연장·야간·휴일수당 계산기';
const n = x => x.toLocaleString('ko-KR');
const HOUR = [['낮에 8시간까지', 1], ['연장 (8시간이나 한 주 40시간을 넘음)', 1.5], ['밤 10시~6시에 일한 8시간 안의 시간', 1.5], ['밤의 연장', 2], ['휴일 8시간까지', 1.5], ['휴일 8시간 넘은 것', 2], ['휴일 밤, 8시간까지', 2], ['휴일 밤, 8시간 넘은 것', 2.5]];
const SALARY = [WAGE * 209, 2500000, 3000000, 3500000];
const cafe = dayPay({ pay: WAGE, from: 14 * 60, to: 24 * 60, rest: 60 });
const small = dayPay({ pay: WAGE, from: 14 * 60, to: 24 * 60, rest: 60, five: false });

const questions = [
  ['직원이 4명인데도 줘야 하나요?', '더 얹는 절반은 주지 않아도 됩니다. 일한 시간만큼은 시급대로 줍니다. 사람 수는 하루에 나온 사람의 평균으로 셉니다. <a href="/guide/under-five-employees#count">사람 수 세는 법</a>에 적었습니다.'],
  ['연장이면서 밤이면 어떻게 하나요?', '둘 다 얹습니다. 밤 10시가 넘은 연장근로는 시급의 2배입니다. 휴일의 8시간을 넘은 시간이 밤이면 2.5배입니다.'],
  ['30분만 더 일해도 주나요?', '줍니다. 일한 시간은 분으로 셉니다. 15분이나 30분 단위로 끊어 버리고 주면 그만큼 덜 준 것이 됩니다.'],
  ['토요일에 나오면 휴일수당인가요?', '가게가 정한 쉬는 날이 무엇인지에 따라 다릅니다. 주휴일로 정한 날과 빨간 날에 나오면 휴일근로입니다. 토요일이 그냥 일이 없는 날이면 휴일수당이 아니라, 한 주 40시간을 넘은 만큼 연장수당을 줍니다.'],
  ['월급에 연장수당이 들어 있다고 계약했으면요?', '계약서에 몇 시간 치가 얼마인지 적혀 있고, 실제로 일한 시간이 그보다 적으면 됩니다. 넘게 일한 시간은 따로 줍니다. 금액을 나눠 적지 않은 계약은 다툼이 되기 쉽습니다.'],
  ['돈 대신 쉬게 해도 되나요?', '직원 대표와 글로 합의했으면 됩니다. 연장 2시간이면 쉬는 시간은 3시간입니다. 얹을 몫까지 함께 쉬게 하는 것입니다(근로기준법 제57조).'],
  ['적은 것이 이 사이트로 넘어오나요?', '아니요. 계산은 지금 쓰는 휴대폰이나 컴퓨터 안에서만 하고, 저장하지 않습니다.'],
];

const money = (id, name, value) => `<label class="line" for="${id}"><span>${name}</span><span class="cell"><input id="${id}" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${n(value)}" aria-describedby="${id}-say"></span></label><p class="say" id="${id}-say" role="status"></p>`;
const two = (legend, name, [a, b]) => `<fieldset class="kind"><legend>${legend}</legend><div><label><input type="radio" name="${name}" checked><span>${a}</span></label><label><input type="radio" name="${name}"><span>${b}</span></label></div></fieldset>`;
const calc = `<div class="calc float">
<div class="ask">
${two('무엇으로 주나요?', 'way', ['시급', '월급'])}
<div id="wage-field">${money('wage', '시급', WAGE)}</div>
<div id="salary-field" hidden>${money('salary', '한 달 월급', 2500000)}</div>
${two('어떤 날인가요?', 'kind', ['일하는 날', '쉬는 날'])}
<div class="times"><label>나온 시각<span class="cell"><input id="from" type="time" value="09:00"></span></label><label>끝난 시각<span class="cell"><input id="to" type="time" value="22:00"></span></label></div>
<div><label class="line" for="rest"><span>쉰 시간</span><span class="cell"><select id="rest"><option value="">1시간</option><option value="0">없음</option><option value="30">30분</option><option value="90">1시간 30분</option><option value="120">2시간</option><option value="180">3시간</option></select></span></label><p class="say" id="rest-say" role="status"></p></div>
<div><label class="line" for="days"><span>이런 날이 며칠</span><span class="cell"><input id="days" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" placeholder="1일" aria-describedby="days-say"></span></label><p class="say" id="days-say" role="status"></p></div>
${yes('five', '직원이 5명 이상이에요').replace('id="five"', 'id="five" checked')}
<div id="more-field">${yes('more', '이번 주에 벌써 40시간을 채웠어요')}</div>
<p class="say bad" id="wrong" role="status"></p>
</div>
<div id="out" aria-live="polite">
<dl class="answer"><div><dt><span id="l-top"></span> <small id="example">(예시)</small></dt><dd id="o-top"></dd></div><div><dt>하루에 일한 시간</dt><dd id="o-work"></dd></div></dl>
<p class="why" id="why"></p>
<dl class="few" id="few"></dl>
</div>
</div>
<p class="note">세금과 4대보험료를 떼기 전의 금액입니다. 쉰 시간은 밤 10시 전에 쉰 것으로 봅니다. 월급의 시급은 한 주 40시간 일하는 분의 것입니다. 적은 것은 저장하지 않습니다.</p>`;

const side = `<h2>언제 얼마를 더 얹나요?</h2>
<ul class="ticks"><li><b>연장</b><br>하루 8시간이나 한 주 40시간을 넘은 시간입니다. 절반을 더 얹습니다.</li><li><b>야간</b><br>밤 10시부터 아침 6시까지입니다. 절반을 더 얹습니다. 연장이나 휴일과 겹치면 또 얹습니다.</li><li><b>휴일</b><br>주휴일과 빨간 날입니다. 8시간까지는 절반, 넘은 시간은 한 배를 더 얹습니다.</li><li><b>직원이 4명까지</b><br>세 가지 모두 얹지 않아도 됩니다. 주휴수당은 줍니다.</li></ul>
<p class="note">근거는 ${law('근로기준법/제56조', '근로기준법 제56조')}입니다. 한 주 연장은 12시간까지입니다.</p>
<h2>한 달 치를 세려면</h2>
<p>요일마다 나온 시간을 적으면 주휴수당과 4대보험까지 나오는 <a href="/calc/part-time-pay">알바 급여 계산기</a>가 있습니다. 직원이 여럿이면 <a href="/phone/payroll">휴대폰 급여대장</a>에 달마다 남겨 두세요.</p>`;

const text = `<h2 id="table">${YEAR}년 최저시급으로 한 시간에 얼마인가요?</h2>
${table(['언제', '배수', '한 시간'], HOUR.map(([name, x]) => [name, `${x}배`, `<b>${n(WAGE * x)}</b>`]), `시급 ${won(WAGE)}, 직원이 5명 이상인 가게입니다. 단위는 원입니다.`)}
<h2 id="salary">월급인 분의 연장 한 시간</h2>
${table(['월급', '시급', '연장', '밤의 연장'], SALARY.map((pay) => {
  const at = more => dayPay({ pay, salary: true, more: true, rest: 0, ...more }).give;
  return [n(pay), n(Math.ceil(pay / 209)), n(at({ from: 19 * 60, to: 20 * 60 })), n(at({ from: 22 * 60, to: 23 * 60 }))];
}), '하루 8시간, 한 주 40시간 일하는 분입니다. 월급을 209시간으로 나눈 것이 시급입니다. 단위는 원입니다.')}
<p>달마다 똑같이 주는 식대와 직책수당도 월급에 더해서 나눕니다. 실적에 따라 달라지는 돈은 더하지 않습니다(${law('근로기준법시행령/제6조', '근로기준법 시행령 제6조')}).</p>
<h2 id="example-text">오후 2시부터 밤 12시까지 일한 날</h2>
<p>최저시급을 받는 분이 1시간 쉬고 일하면 일한 시간은 9시간입니다.</p>
<ul>
<li><b>8시간</b><br>${won(cafe.lines.plain)}</li>
<li><b>연장 1시간</b><br>1.5배라 ${won(cafe.lines.over)}</li>
<li><b>밤 10시부터 12시까지 2시간</b><br>절반을 더 얹어 ${won(cafe.lines.night)}</li>
</ul>
<p>모두 ${won(cafe.give)}입니다. 직원이 4명까지인 가게면 9시간 치인 ${won(small.give)}입니다.</p>
<h2 id="mistake">많이 틀리는 것</h2>
<ul>
<li><b>주휴수당과 섞기</b><br>주휴수당은 한 주를 다 나온 분에게 주는 하루치입니다. 연장수당을 주었어도 따로 줍니다. <a href="/guide/weekly-holiday-pay">주휴수당 세는 법</a>을 보세요.</li>
<li><b>지각한 날의 연장</b><br>한 시간 늦게 와서 한 시간 늦게 갔으면 8시간이라 연장이 아닙니다.</li>
<li><b>짧게 일하는 알바</b><br>한 주 20시간 일하기로 한 분이 더 일하면 8시간이 안 되어도 절반을 더 얹습니다. 5명 이상인 가게의 이야기입니다.</li>
<li><b>명세서에 한 줄로 적기</b><br>연장, 야간, 휴일은 시간과 금액을 나눠 적어야 합니다. <a href="/guide/how-to-write-payslips">임금명세서 쓰는 법</a></li>
</ul>
${soldNote(['payroll'])}<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keepWords(a)]))}
${ASK}`;

export async function page() {
  const [script, css] = await Promise.all([bundle('../calc/over.js'), bundle('../calc/over.css')]);
  return shell({
    title: `연장수당 야간수당 휴일수당 계산기 ${YEAR}`,
    desc: '나온 시각과 끝난 시각만 고르면 연장, 야간, 휴일수당이 나옵니다. 시급도 월급도 되고, 5명이 안 되는 가게와 겹치는 시간도 셉니다.',
    path: PATH,
    og: 'overtime-pay',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>연장·야간·휴일수당, 얼마를 더 주나요?</h1>
<p class="lead">나온 시각과 끝난 시각을 고르면 겹치는 시간까지 나눠서 셉니다. 직원이 5명 이상인 가게는 절반이나 한 배를 더 얹습니다.</p>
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
<div class="links"><a href="/phone/payroll">휴대폰 급여대장</a>${SOLD.map(([to, name]) => `<a href="${to}">${name}</a>`).join('')}<a href="/guide/holiday-pay-seollal">설날에 일한 수당</a>${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css}</style>\n</head>`);
}
