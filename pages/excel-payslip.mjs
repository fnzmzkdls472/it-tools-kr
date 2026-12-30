// 급여대장 엑셀로 직원마다 임금명세서 만들기(/excel/payslips). 파일은 쪽 안에서만 읽는다. 하는 일은 pages/payslip 폴더에 있다
// 적은 근거: 근로기준법 제48조 제2항, 시행령 제27조의2(명세서에 적을 여섯 가지), 별표 1(4명 이하에도 적용), 제11조(함께 사는 친족만 쓰는 곳과 가사 사용인 빼고)
// 여기서는 손님이 정한 숫자를 사람마다 나누어 적기만 한다. 급여를 셈하거나 맞는지 보아 주는 것처럼 쓰지 않는다(공인노무사법 제2조, 제27조)
import { BUSINESS, EXCEL_PRICE, LINKED_PRICE, MERGED_PRICE } from './config.mjs';
import { BOOK, PAY, SOLD, WAGE, excelTools } from './excel-tools.mjs';
import { asset, crumbLd, esc, faq, faqLd, shell, won } from './lib.mjs';
import { bundle } from './phone/build.mjs';

const PATH = '/excel/payslips';
const SAMPLE = [['2026년 12월 급여대장.xlsx', asset('files/payslip-ledger.xlsx')]];

// 결과 아래에 붙는 것
function template() {
  return BUSINESS
    ? `<template id="fix"><div class="fixit"><h3>달마다 하시는 일이면 급여대장 안에서 바로 나오게 해 드립니다</h3>
<p>쓰시는 급여대장 엑셀을 고쳐서, 금액을 적으면 직원마다 명세서가 함께 만들어지게 해 드립니다. ${won(EXCEL_PRICE)}원부터이고, 되는지와 값을 먼저 알려 드립니다. 셈하는 규칙은 사장님이 정하신 대로 넣습니다.</p>
<a class="btn" href="/custom/excel#ask">어떤 엑셀이 필요한지 적기</a></div></template>`
    : '';
}

// [적을 것, 어디서 가져오는지]
const SIX = [
  ['성명, 생년월일, 사원번호처럼 누구인지 알 수 있는 것', '대장의 이름, 사번, 생년월일, 부서, 직급. 주민등록번호와 계좌번호는 적지 않습니다'],
  ['임금을 준 날', '대장에 적혀 있으면 가져오고, 없으면 한 번 적으시면 됩니다'],
  ['임금 총액', '지급액 계. 대장의 합계와 항목을 더한 값이 같은지 사람마다 맞춰 봅니다'],
  ['기본급, 수당, 상여금, 성과금처럼 항목마다 금액', '대장의 칸 이름 그대로 나누어 적습니다. 0원인 항목은 뺍니다'],
  ['일한 날이나 시간에 따라 달라지는 항목은 계산방법', '대장에 적힌 시간과 시급, 매출과 비율을 곱해서 금액이 맞으면 채웁니다. 시간이 없으면 금액을 시급으로 나누어 몇 시간인지 적어 둡니다. 시급도 없으면 월급을 209시간으로 나눈 값을 시급으로 보고 셈해 보니, 맞지 않으면 고쳐 적으세요. 나머지는 시간을 적거나 글로 적습니다'],
  ['공제한 항목마다 금액과 총액', '국민연금, 건강보험, 소득세처럼 나누어 적습니다. ‘4대보험’ 한 칸으로 되어 있으면 알려 드립니다'],
];
const DOES = [
  '한 줄에 한 분씩 적은 대장, 한 분을 두세 줄에 적은 대장, 사람이 옆으로 늘어선 대장을 읽습니다. 칸 이름을 바꾸실 필요가 없습니다.',
  '두 줄짜리 제목, 가운데 끼어 있는 소계와 합계 줄, 한 파일에 달마다 나뉜 시트를 알아봅니다. 달이 여럿이면 고르시면 됩니다.',
  '사람마다 지급에서 공제를 뺀 것이 실지급액과 같은지, 모두 더한 것이 대장의 합계 줄과 같은지 봅니다. 맞지 않는 분은 얼마가 다른지 적고 만들지 않은 채로 둡니다.',
  '한 분씩 보내거나, 한 분에 PDF 하나씩 한꺼번에 받거나, 인쇄할 파일 하나로 받습니다. 종이 한 장에 두 분씩 담을 수도 있습니다.',
  '회사 이름과 항목마다 고르신 것은 이 브라우저에 남겨 둡니다. 다음 달에는 급여를 준 날과 달라진 시간만 보시면 됩니다.',
];
const NOT = [
  '급여를 계산하는 일. 보험료와 세금, 수당은 대장에 이미 적힌 숫자를 그대로 옮깁니다.',
  '급여가 맞는지, 법에 맞는지 보아 드리는 일. 급여와 근로시간은 고용노동부 1350, 세금은 국세청 126에 물어보실 수 있습니다.',
  'PDF나 사진으로 받은 급여대장을 읽는 일. 급여를 맡기신 곳에 엑셀로도 보내 달라고 하시면 됩니다.',
  '문자나 메일을 대신 보내는 일. 만든 파일을 휴대폰이나 컴퓨터에서 직접 보내셔야 합니다.',
];
const FAQ = [
  ['파일이 인터넷으로 올라가나요?', '아니요. 급여대장을 읽고 명세서를 그리는 일은 모두 이 화면 안에서 합니다. 이 쪽을 연 다음에 인터넷을 끊고 하셔도 됩니다. 직원 이름과 금액, 일한 시간, 파일의 비밀번호는 이 화면을 닫으면 사라집니다. 다음 달에 다시 묻지 않게 회사 이름과 항목, 칸마다 고르신 것만 이 브라우저에 남겨 둡니다. 글로 적으신 계산방법은 달마다 같은 것만 남기고, 이름이나 시간, 금액이 든 글은 남기지 않습니다. 남은 것은 이 화면의 ‘남긴 것 지우기’로 지우실 수 있습니다.'],
  ['급여대장이 아직 없는데요?', '이름과 일한 시간, 공제할 금액만 적는 <a href="/excel/payroll">무료 급여대장 엑셀</a>을 받으세요. 일한 시간은 <a href="/excel/work-hours">출퇴근 기록에서 세어</a> 옮기실 수 있습니다. 그 파일 안에서도 명세서가 한 장씩 나오고, 여기에 넣으면 직원마다 PDF가 하나씩 나옵니다. 손으로 적으시려면 <a href="/forms#payslip">빈 임금명세서 양식</a>이 있습니다.'],
  ['급여를 세무사 사무실에 맡기고 있는데 필요한가요?', '맡기신 곳에서 직원마다 명세서까지 받고 계시면 이 도구는 필요 없습니다. 급여대장만 받으신다면 그 파일을 그대로 넣으시면 됩니다. 화면 인쇄물이나 PDF로 받으셨으면 엑셀로도 보내 달라고 하세요.'],
  ['급여 계산도 해 주나요?', '아니요. 이미 정해진 금액을 사람마다 나누어 적기만 합니다. 급여 계산부터 하셔야 하면 고용노동부 누리집의 <a href="https://www.moel.go.kr/wageCalMain.do" rel="noopener" target="_blank">임금명세서 만들기</a> 같은 무료 프로그램을 먼저 보세요.'],
  ['직원이 한 명이어도 명세서를 줘야 하나요?', '네. 근로기준법 제48조 제2항의 임금명세서는 직원이 4명 이하인 곳에도 적용됩니다. 함께 사는 친족만 일하는 곳과 가사 사용인은 빠집니다. 급여를 줄 때마다 종이나 전자문서로 줍니다.'],
  ['연장수당은 꼭 1.5배로 적어야 하나요?', '직원이 5명 이상이면 연장과 휴일은 1.5배 이상으로 주는 것이 법입니다(근로기준법 제56조). 4명 이하인 곳에는 이 규칙이 적용되지 않아서 곱하지 않는 가게도 있습니다. 그래서 여기서는 정해 두지 않고, 실제로 주신 대로 고르시게 했습니다. 대장에 적힌 시간과 시급을 곱해 금액이 맞으면 저절로 채웁니다. 우리 가게가 어떤지는 고용노동부 1350에 물어보실 수 있습니다.'],
  ['달마다 같은 금액도 계산방법을 적나요?', '아니요. 일한 날이나 시간에 따라 금액이 달라지는 항목만 적습니다. 기본급과 식대가 달마다 같으면 금액만 적으면 됩니다. 시급이나 일급으로 주는 분은 기본급도 달라지니 시간이나 날수를 적습니다.'],
  ['직원에게 어떻게 보내나요?', '휴대폰에서는 직원 이름을 고르고 ‘보내기’를 누르면 카카오톡이나 문자, 메일로 보낼 수 있습니다. 컴퓨터에서는 한 분에 파일 하나씩 한꺼번에 받아 메일에 붙이시면 됩니다. 다른 직원의 것이 섞이지 않게 파일 이름에 그 직원의 이름을 적어 둡니다.'],
  ['명세서에 주민등록번호가 나오나요?', '아니요. 대장에 주민등록번호가 있으면 앞자리로 생년월일만 적고, 번호는 적지 않습니다. 계좌번호도 적지 않습니다.'],
  ['이름이 같은 직원이 있으면요?', '사번이나 생년월일이 대장에 있으면 명세서와 파일 이름에 함께 적습니다. 둘 다 없으면 구별할 말을 물어보고, 적기 전에는 그분들의 것을 만들지 않습니다.'],
  ['우리 대장도 읽을 수 있을까요?', '모양이 다른 급여대장을 여러 가지로 지어내어 맞춰 보았습니다. 실제 회사의 급여대장으로는 시험하지 못했으니, 첫 달에는 사람 수와 합계, 한두 분의 금액을 대장과 견주어 보고 쓰세요. 잘못 읽은 칸은 ‘읽은 칸 보기’에서 바꾸실 수 있습니다.'],
];
const PAID = [
  ['쓰시는 급여대장에서 명세서가 바로 나오게', EXCEL_PRICE],
  ['출퇴근 기록에서 연장·야간 시간을 세어 급여대장에 넣기', LINKED_PRICE],
  ['여러 매장이나 여러 파일을 하나로 모으기', MERGED_PRICE],
];

const NEAR = [WAGE, BOOK, ...PAY.filter(([path]) => path !== PATH), ['/guide/payslips-from-payroll-excel', '엑셀 식으로 직접 만드는 법'], ...SOLD];

const ticks = (list, more = '') => `<ul class="ticks${more}">${list.map(s => `<li>${s}</li>`).join('')}</ul>`;

export async function excelPayslips() {
  const [script, css] = await Promise.all([bundle('../payslip/app.js'), bundle('../payslip/payslip.css')]);
  return shell({
    title: '급여대장 엑셀로 급여명세서 여러 명 한 번에 만들기 (임금명세서 PDF, 무료) | too-liz',
    desc: '쓰던 급여대장 엑셀을 넣으면 직원마다 임금명세서를 PDF로 한 장씩 만듭니다. 합계가 맞는지 사람마다 맞춰 보고, 계산방법까지 적습니다. 가입 없이 무료이고, 파일은 어디로도 올라가지 않습니다.',
    path: PATH,
    og: 'excel-payslips',
    current: 'files',
    jsonld: [crumbLd('급여대장으로 임금명세서 만들기', PATH), faqLd(FAQ)],
    script,
    body: `<style>${css}</style>
<section class="hero"><div class="wrap">
<div>
<h1><span class="cell">급여대장</span> 엑셀 하나로<br><span class="out">직원마다 임금명세서</span></h1>
<p class="lead" style="margin-top:20px">쓰던 급여대장을 그대로 넣으세요. 직원마다 급여명세서를 한 장씩 만들어 PDF로 드립니다. 가입 없이 무료입니다.</p>
</div>
<div class="drop" id="drop">
<button class="btn" type="button" id="pick">급여대장 고르기</button>
<input class="sr" type="file" id="file" tabindex="-1" aria-hidden="true">
<p class="on-pc">여기로 끌어다 놓으셔도 됩니다.</p>
<p class="on-phone">카톡으로 받으신 파일은 먼저 휴대폰에 저장한 다음 고르세요.</p>
<p><b>파일은 어디로도 올라가지 않습니다.</b> 이 화면 안에서만 읽습니다.</p>
<button type="button" id="paste">엑셀에서 표를 복사해 붙여 넣기</button>
<button type="button" id="try" data-files="${esc(JSON.stringify(SAMPLE))}">파일이 없으면 본보기로 해 보기</button>
<p id="said" role="status"></p>
<noscript><p>자바스크립트를 켜야 파일을 볼 수 있습니다.</p></noscript>
</div>
</div></section>

<section class="sec" id="result" hidden></section>
${template()}
<section class="sec desk"><div class="wrap">
<h2>명세서에 적어야 하는 여섯 가지를 대장에서 이렇게 채웁니다</h2>
<ul class="s-versus w-six">${SIX.map(([name, how]) => `<li><h3>${esc(name)}</h3><p>${esc(how)}</p></li>`).join('')}</ul>
<p style="margin-top:20px">여섯 가지는 근로기준법 시행령 제27조의2에 적혀 있습니다. 계산방법을 어떤 말로 적는지는 <a href="/guide/how-to-write-payslips#ways">항목마다 쓰는 예</a>에 모아 두었습니다.</p>
</div></section>

<section class="sec"><div class="wrap">
<h2>이렇게 하시면 됩니다</h2>
<ol class="steps">
<li><span><b>이번 달 급여대장을 고릅니다.</b> 이름과 기본급, 수당, 공제, 실지급액이 적힌 엑셀이면 됩니다. 비밀번호가 걸린 파일도 엽니다.</span></li>
<li><span><b>사람 수와 합계가 맞는지 봅니다.</b> 맞지 않는 분이 있으면 얼마가 다른지 적혀 있습니다.</span></li>
<li><span><b>급여를 준 날과 달라지는 항목을 확인합니다.</b> 연장수당처럼 달마다 달라지는 것은 몇 시간인지 적습니다.</span></li>
<li><span><b>직원마다 보내거나 한꺼번에 받습니다.</b> 휴대폰에서는 한 분씩 바로 보내고, 컴퓨터에서는 사람마다 따로 된 PDF를 한 번에 받습니다.</span></li>
</ol>
</div></section>

<section class="sec desk"><div class="wrap two">
<div><h2>되는 것</h2>${ticks(DOES)}</div>
<div><h2>못 하는 것</h2>${ticks(NOT, ' no')}</div>
</div></section>

<section class="sec"><div class="wrap${BUSINESS ? ' two' : ''}">
${BUSINESS
  ? `<div><h2>달마다 하는 일이라면</h2><p>사장님이 쓰시는 급여대장 엑셀을 고쳐서 다달이 하시던 일을 줄여 드립니다. 셈하는 규칙은 정하신 대로 넣고, 이름과 주민등록번호는 <a href="/excel/mask">가린 파일</a>로 보내 주시면 됩니다.</p><ul class="ticks">${PAID.map(([name, price]) => `<li>${name}: ${won(price)}원부터</li>`).join('')}</ul><div class="go"><a class="btn" href="/custom/excel">엑셀 예시와 값 보기</a></div></div>
`
  : ''}<div><h3>함께 보실 것</h3><div class="links" style="grid-template-columns:1fr">${NEAR.map(([path, name]) => `<a href="${path}">${name}</a>`).join('')}</div><h3 style="margin-top:38px">다른 엑셀 도구</h3>${excelTools(PATH)}</div>
</div></section>

<section class="sec desk"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(FAQ)}
</div></section>`,
  });
}
