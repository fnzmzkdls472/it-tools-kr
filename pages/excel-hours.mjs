// 출퇴근 기록에서 일한 시간 세기(/excel/work-hours). 파일은 쪽 안에서만 읽는다. 하는 일은 pages/clock 폴더에 있다
// 적은 근거: 근로기준법 제50조, 제53조, 제54조, 제56조, 시행령 별표 1(상시 4명 이하), 대법원 2023. 12. 7. 선고 2020도15393 판결(1주 12시간은 한 주 40시간을 넘은 시간으로 본다)
// 시간만 센다. 돈을 셈하지 않고 법에 맞는지 말하지 않는다. 분을 버리는 단추도 두지 않는다. 급여는 센 시간을 휴대폰 급여대장(/phone/payroll)으로 넘겨 거기서 셈한다
import { BUSINESS, EXCEL_PRICE, LINKED_PRICE, MERGED_PRICE, SHELF } from './config.mjs';
import { BOOK, SOLD, excelTools } from './excel-tools.mjs';
import { asset, crumbLd, esc, faq, faqLd, shell, won } from './lib.mjs';
import { bundle } from './phone/build.mjs';
import { FREE } from './phone/payroll.mjs';

const PATH = '/excel/work-hours';
const SAMPLE = [['보기식당 12월 출입기록.xlsx', asset('files/work-hours-punches.xlsx')]];

// 결과 아래에 붙는 것
function template() {
  return BUSINESS
    ? `<template id="fix"><div class="fixit"><h3>다음 달부터는 붙여 넣기만 하시게 해 드립니다</h3>
<p>받으시는 기록을 붙여 넣으면 쓰시던 급여대장의 칸에 일한 시간, 연장, 밤 시간이 들어가는 엑셀을 만들어 드립니다. 지금 고르신 규칙대로 넣습니다. ${won(LINKED_PRICE)}원부터이고, 되는지와 값을 먼저 알려 드립니다.</p>
<a class="btn" href="/custom/excel#ask">어떤 엑셀이 필요한지 적기</a></div></template>`
    : '';
}

// [무엇, 흔히 하는 대로 하면, 여기서는]
const MISSES = [
  ['자정을 넘긴 퇴근', '퇴근에서 출근을 빼면 음수가 되거나 ####이 나옵니다.', '다음 날 새벽의 퇴근을 찾아 출근한 날에 잇습니다.'],
  ['퇴근을 안 찍은 날', '0시간이 되거나, 예정 시각으로 저절로 채워집니다.', '세지 않고 ‘확인할 곳’에 모아 드립니다. 시각을 적으시면 그때 셉니다.'],
  ['두 번 찍은 날', '처음과 마지막만 보면 나갔다 온 시간까지 일한 시간이 됩니다.', '출근, 퇴근, 외출을 구분해서 읽습니다. 적혀 있지 않으면 어떻게 볼지 여쭙니다.'],
  ['연장', '하루 8시간 넘은 것과 한 주 40시간 넘은 것을 두 번 셉니다.', '겹치지 않게 한 번만 셉니다.'],
  ['밤에 쉰 시간', '밤 10시부터 아침 6시까지를 모두 밤 시간으로 셉니다.', '언제 쉬었는지 알면 밤에서도 빼고, 모르면 모른다고 알려 드립니다.'],
];
const DOES = [
  '한 줄에 하나씩 찍힌 기록, 하루에 한 줄씩 적은 출근부, 날짜나 이름이 옆으로 놓인 표, 사람마다 시트가 다른 파일을 읽습니다. 엑셀(.xlsx, .xls)과 CSV를 받고, 비밀번호가 걸린 파일도 엽니다.',
  '사람마다 나온 날, 일한 시간, 연장, 밤 10시부터 아침 6시까지의 시간, 휴일에 일한 시간을 따로 셉니다. 이름을 누르면 하루하루를 어떻게 셌는지 나옵니다.',
  '쉬는 시간은 파일에 적힌 대로, 머문 시간에 따라, 날마다 똑같이, 정해진 시각에 가운데서 고르십니다. 하루하루 따로 고치실 수도 있습니다.',
  '하루 기준, 한 주 기준, 한 주의 첫날, 휴일로 볼 날을 바꾸실 수 있습니다. 고르신 규칙만 이 브라우저에 남아 다음 달에 다시 쓰입니다.',
  '엑셀로 받거나, 급여대장에 붙일 차례로 복사하십니다. 앞 달 파일을 함께 넣으면 달을 걸친 주도 이어서 셉니다.',
  '센 시간을 <a href="/phone/payroll">휴대폰 급여대장</a>에 넣어 드립니다. 거기서 시급을 적으시면 실수령액과 임금명세서까지 이어집니다.',
];
const NOT = [
  '급여를 셈하는 일. 여기서는 시간만 셉니다. 금액은 센 시간을 휴대폰 급여대장에 넘기시거나 <a href="/excel/payroll">급여대장 엑셀</a>에 옮겨서 셈하세요.',
  '법에 맞는지, 한 주 52시간을 넘었는지, 주휴수당이 생기는지 말해 주는 일. 한 주에 40시간을 넘은 시간은 숫자로만 보여 드립니다.',
  '15분이나 30분 단위로 자르는 일. 찍힌 대로 1분씩 셉니다.',
  '시간제 직원이 일하기로 한 시간보다 더 일한 시간을 따로 세는 일. 하루와 한 주의 기준은 모두에게 똑같이 씁니다.',
  '찍히지 않은 시각을 짐작해서 채우는 일. 그분께 물어보고 적어 주세요.',
  '사진, PDF, 종이 카드를 읽는 일. 종이에 적힌 것은 ‘붙여 넣기’에 ‘4일 이하늘 22-8’처럼 한 줄씩 적으시면 됩니다.',
];
const FAQ = [
  ['지문인식기에서 받은 엑셀도 되나요?', '됩니다. 다만 지어낸 기록으로만 시험했고, 실제 가게의 파일로는 해 보지 못했습니다. 첫 달에는 한두 분을 손으로 센 것과 견주어 보세요. 읽지 못하는 모양이면 이름, 날짜, 출근, 퇴근이 든 칸만 복사해서 붙여 넣으시면 됩니다.'],
  ['파일이 인터넷으로 올라가나요?', '아니요. 이 화면 안에서만 읽습니다. 쪽을 연 다음에 인터넷을 끊고 하셔도 됩니다. 이름과 시각은 남기지 않고, 화면을 닫으면 사라집니다. 이 브라우저에 남는 것은 고르신 세는 규칙뿐이고, ‘남긴 규칙 지우기’로 지우실 수 있습니다. ‘이 시간으로 급여 계산하기’를 누르시면 이름과 날마다 일한 시간이 이 브라우저의 휴대폰 급여대장으로 넘어가고, 그때도 인터넷으로는 나가지 않습니다.'],
  ['자정을 넘겨 퇴근하면 어느 날로 세나요?', '출근한 날로 셉니다. 12월 3일 저녁에 나와 4일 새벽 2시에 가셨으면 모두 3일의 시간입니다. 휴일과 평일을 걸친 밤 근무는 밤 12시에서 나누어 셀 수도 있습니다.'],
  ['연장은 하루 8시간으로 세나요, 한 주 40시간으로 세나요?', '둘 다 봅니다. 하루 8시간을 넘은 시간에, 하루 8시간까지만 쌓아서 한 주 40시간을 넘은 시간을 더합니다. 같은 시간을 두 번 세지 않습니다. 한 주 52시간을 볼 때는 세는 법이 달라서, 그 주에 일한 시간을 모두 더해 40시간을 넘은 시간을 엑셀의 ‘주마다’에 따로 적어 드립니다.'],
  ['쉬는 시간은 저절로 빠지나요?', '아니요. 기록에 쉰 시간이 적혀 있으면 적힌 대로 빼고, 없으면 고르시기 전에는 빼지 않습니다. 규칙으로 뺀 시간은 쉰 것으로 보고 뺀 것이니, 바빠서 쉬지 못한 날은 그날의 쉰 시간을 0으로 고쳐 주세요. 손님을 기다리느라 자리를 비우지 못한 시간은 쉬는 시간이 아니라 일한 시간입니다.'],
  ['직원이 네 명인데 연장도 봐야 하나요?', '늘 일하는 사람이 4명 이하인 곳에는 연장, 밤, 휴일에 더 얹어 주는 조항(<a href="https://www.law.go.kr/법령/근로기준법/제56조" rel="noopener" target="_blank">근로기준법 제56조</a>)이 적용되지 않습니다. 더 주기로 약속하셨으면 약속대로 하시면 됩니다. 나누지 않은 시간은 ‘일한 시간’ 칸에 있습니다. 우리 가게가 몇 명으로 세어지는지는 <a href="/guide/under-five-employees#count">사람 수 세는 법</a>을 보시고, 헷갈리면 고용노동부 1350에 물어보세요.'],
  ['센 시간으로 급여까지 셈할 수 있나요?', `네. 센 시간 아래의 ‘이 시간으로 급여 계산하기’를 누르시면 <a href="/phone/payroll">휴대폰 급여대장</a>의 달력에 사람마다 날마다의 시간이 들어갑니다. 거기서 시급이나 월급을 적으시면 주휴수당과 떼는 돈, 실수령액이 나오고 임금명세서를 보내실 수 있습니다.${SHELF ? ` 한 달에 ${FREE}까지 무료입니다.` : ''} 기록에 없는 날은 쉬기로 한 날인지 결근인지 사람마다 여쭙니다.`],
  ['센 시간을 급여대장 엑셀에 어떻게 옮기나요?', '‘급여대장에 옮길 차례로 복사하기’를 누르시고 <a href="/excel/payroll">무료 급여대장 엑셀</a>의 첫 이름 칸에 붙여 넣으세요. 쓰시던 급여대장이면 그 이름들을 먼저 붙여 넣어 차례를 맞추실 수 있습니다. 대장을 다 적으셨으면 <a href="/excel/payslips">직원마다 임금명세서 한 장씩</a> 만드실 수 있습니다.'],
  ['엑셀 식으로 직접 세고 싶은데요', '식은 <a href="/guide/work-hours-in-excel">엑셀 근무시간 계산 수식</a>에, 기기에서 받은 기록을 하루 한 줄로 모으는 법은 <a href="/guide/fingerprint-attendance-excel">지문인식기 출퇴근 엑셀 정리하는 법</a>에 적어 두었습니다.'],
];
const PAID = [
  ['쓰시던 출근부에 일한 시간, 연장, 밤 시간 식 넣기', EXCEL_PRICE],
  ['기록을 붙여 넣으면 쓰시던 급여대장 칸에 들어가게 하기', LINKED_PRICE],
  ['지점 여러 곳이나 기기 여러 대의 기록을 하나로 모으기', MERGED_PRICE],
];
const NEAR = [
  ['/guide/work-hours-in-excel', '엑셀 근무시간 계산 수식'],
  ['/guide/fingerprint-attendance-excel', '지문인식기 출퇴근 엑셀 정리하는 법'],
  BOOK,
  ...SOLD,
  ['/excel/payroll', '명세서까지 나오는 급여대장 엑셀'],
  ['/excel/payslips', '급여대장으로 임금명세서 만들기'],
  ['/excel/attendance', '날마다 적는 출퇴근 기록부 엑셀'],
  ['/excel/schedule', '앞으로 일할 시간을 짜는 근무표 엑셀'],
];

const ticks = (list, more = '') => `<ul class="ticks${more}">${list.map(s => `<li>${s}</li>`).join('')}</ul>`;

export async function excelHours() {
  const [script, css] = await Promise.all([bundle('../clock/app.js'), bundle('../clock/clock.css')]);
  return shell({
    title: '출퇴근 기록 엑셀로 근무시간 계산, 여러 명의 연장·야간 시간까지 한 번에 (무료) | too-liz',
    desc: '지문인식기나 출퇴근 앱에서 받은 엑셀을 넣으면 사람마다 며칠, 몇 시간 일했는지와 연장, 야간 시간을 세어 드립니다. 퇴근이 빠진 날은 따로 알려 드립니다. 가입 없이 무료이고, 파일은 어디로도 올라가지 않습니다.',
    path: PATH,
    og: 'excel-hours',
    current: 'files',
    jsonld: [crumbLd('출퇴근 기록에서 일한 시간 세기', PATH), faqLd(FAQ)],
    script,
    body: `<style>${css}</style>
<section class="hero"><div class="wrap">
<div>
<h1><span class="cell">출퇴근 기록 하나로</span> <span class="out">사람마다<br>일한 시간</span></h1>
<p class="lead" style="margin-top:20px">지문인식기나 앱에서 받은 출퇴근 기록을 그대로 넣으세요. 사람마다 며칠, 몇 시간 일했는지 세어 드립니다. 가입 없이 무료입니다.</p>
</div>
<div class="drop" id="drop">
<button class="btn" type="button" id="pick">출퇴근 파일 고르기</button>
<input class="sr" type="file" id="file" multiple tabindex="-1" aria-hidden="true">
<p class="on-pc">여기로 끌어다 놓으셔도 됩니다.</p>
<p class="on-phone">카톡으로 받으신 파일은 먼저 휴대폰에 저장한 다음 고르세요.</p>
<p><b>파일은 어디로도 올라가지 않습니다.</b> 이 화면 안에서만 읽습니다.</p>
<button type="button" id="paste">표를 복사해 붙여 넣거나 직접 적기</button>
<button type="button" id="try" data-files="${esc(JSON.stringify(SAMPLE))}">파일이 없으면 본보기로 해 보기</button>
<p id="said" role="status"></p>
<noscript><p>자바스크립트를 켜야 파일을 볼 수 있습니다.</p></noscript>
</div>
</div></section>

<section class="sec" id="result" hidden${SHELF ? ` data-free="${FREE}"` : ''}></section>
${template()}
<section class="sec desk"><div class="wrap">
<h2>지문인식기에서 받은 엑셀도 그대로 넣으세요</h2>
<p>칸을 고치거나 줄을 정리하지 않으셔도 됩니다. 손으로 빼고 더할 때 틀리기 쉬운 곳을 이렇게 셉니다.</p>
<ul class="s-versus">${MISSES.map(([name, usual, here]) => `<li><h3>${esc(name)}</h3><p><b>그냥 빼면</b>${esc(usual)}</p><p><b>여기서는</b>${esc(here)}</p></li>`).join('')}</ul>
</div></section>

<section class="sec"><div class="wrap two">
<div><h2>되는 것</h2>${ticks(DOES)}</div>
<div><h2>안 하는 것</h2>${ticks(NOT, ' no')}</div>
</div></section>

<section class="sec desk"><div class="wrap${BUSINESS ? ' two' : ''}">
${BUSINESS
  ? `<div><h2>달마다 하시는 일이라면</h2><p>기록을 붙여 넣으면 쓰시던 급여대장이 채워지는 엑셀로 만들어 드립니다. 계산 규칙은 사장님이 정하신 대로 넣습니다. 이름은 <a href="/excel/mask">가린 파일</a>로 보내 주시면 됩니다.</p><ul class="ticks">${PAID.map(([name, price]) => `<li>${name}: ${won(price)}원부터</li>`).join('')}</ul><div class="go"><a class="btn" href="/custom/excel">엑셀 예시와 값 보기</a></div></div>
`
  : ''}<div><h3>함께 보실 것</h3><div class="links" style="grid-template-columns:1fr">${NEAR.map(([path, name]) => `<a href="${path}">${name}</a>`).join('')}</div><h3 style="margin-top:38px">다른 엑셀 도구</h3>${excelTools(PATH)}</div>
</div></section>

<section class="sec"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(FAQ)}
<p style="margin-top:28px;color:var(--sub)">여기 적은 것은 노무 상담이 아닙니다. 우리 가게에 어떻게 맞는지는 고용노동부 고객상담센터 1350에 물어보세요. 국번 없이 누르면 됩니다.</p>
</div></section>`,
  });
}
