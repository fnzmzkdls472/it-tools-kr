// 엑셀 파일 검사(/excel/check). 파일은 이 쪽 안에서만 읽는다. 검사는 pages/check 폴더에 있다.
// 여기서 찾은 것이 많으면 엑셀 고치기(/custom/excel)로 이어진다
import { BUSINESS, EXCEL_PRICE } from './config.mjs';
import { FILES } from './files.mjs';
import { asset, crumbLd, esc, faq, faqLd, shell, won } from './lib.mjs';
import { bundle } from './phone/build.mjs';

export const PATH = '/excel/check';

const FINDS = [
  ['합계가 안 맞을 때', '합계 범위에서 빠진 줄, 글자로 들어간 숫자, 소계까지 두 번 더한 합계, 식 위에 손으로 적은 숫자, 눈에 안 보이는 소수점을 찾습니다.', 'excel-total-is-wrong'],
  ['#N/A, #REF! 가 뜰 때', '오류가 처음 시작된 칸과 까닭을 찾습니다. 그 칸만 고치면 나머지는 함께 사라집니다. #VALUE!, #DIV/0!, #NAME? 도 같습니다.', 'excel-error-meanings'],
  ['VLOOKUP이 엉뚱할 때', '$ 가 빠져서 밀린 범위, 비슷한 것을 찾게 된 식, 띄어쓰기만 다른 이름, 표에 두 번 적힌 이름을 찾습니다.', 'vlookup-na-error'],
  ['순환 참조라고 나올 때', '식이 어느 칸에서 어느 칸으로 도는지 차례대로 보여 드립니다.', 'excel-circular-reference'],
  ['느리거나 용량이 클 때', '빈 줄에 남은 모양, 안 보이는 그림, 잘게 쪼개진 조건부 서식, 오래 걸리는 식을 찾습니다.', 'excel-file-slow-or-large'],
  ['연결이 안 끊길 때', '다른 파일과의 연결이 어느 칸, 어느 이름, 어느 조건부 서식에 남아 있는지 찾습니다.', 'excel-break-links'],
];
const NOT = [
  '단가나 세율을 잘못 적은 것. 숫자가 맞는지는 적은 분만 압니다.',
  '모든 줄이 똑같이 잘못된 식. 서로 다르지 않으면 틀렸다는 것을 알 수 없습니다.',
  '매크로(VBA)가 하는 일',
  '옛 형식(.xls) 파일. 엑셀에서 .xlsx로 저장한 뒤 고르시면 됩니다.',
];
const FAQ = [
  ['파일이 인터넷으로 올라가나요?', '아니요. 파일을 읽고 살피는 일은 모두 이 화면 안에서 합니다. 이 쪽을 연 다음에 인터넷을 끊고 하셔도 됩니다.'],
  ['고르면 제 파일이 바뀌나요?', '아니요. 읽기만 합니다. 어느 칸을 어떻게 고치면 되는지 보여 드리고, 고치는 일은 엑셀에서 직접 하시면 됩니다.'],
  ['틀렸다고 나온 것이 일부러 한 것이면요?', '그대로 두셔도 됩니다. 이 검사는 앞뒤 칸과 다른 곳, 계산이 안 되는 곳을 알려 줄 뿐 까닭까지는 모릅니다.'],
  ['아무것도 안 나왔는데 숫자가 안 맞아요', '숫자를 잘못 적었거나, 모든 줄이 같은 방법으로 틀린 때입니다. 거래처에서 받은 표가 있으면 두 표를 한 줄씩 맞춰 보는 것이 가장 빠릅니다.'],
  ['구글 시트나 한셀에서 만든 것도 되나요?', '구글 시트는 파일 > 다운로드 > Microsoft Excel(.xlsx)로 받아서 고르세요. 한셀은 .xlsx로 저장한 파일을 고르시면 됩니다. 한셀에서 저장한 파일로는 아직 확인해 보지 못했습니다.'],
  ['휴대폰에서도 되나요?', '네. 휴대폰에 저장한 엑셀 파일을 고르면 됩니다. 몇만 줄짜리 큰 파일은 컴퓨터에서 하시는 편이 빠릅니다.'],
];

export async function excelCheck() {
  const [script, css] = await Promise.all([bundle('../check/app.js'), bundle('../check/check.css')]);
  return shell({
    title: '엑셀 오류 찾기, 틀린 칸과 바꿀 식까지 보여 주는 파일 검사 | too-liz',
    desc: '합계가 안 맞거나, #N/A가 뜨거나, 순환 참조라고 나오거나, 파일이 느려졌나요? 엑셀 파일을 고르면 어느 칸에서 시작되었는지 찾아 바꿀 식까지 보여 드립니다. 무료이고, 파일은 어디로도 올라가지 않습니다.',
    path: PATH,
    og: 'excel-check',
    current: 'files',
    jsonld: [crumbLd('엑셀 파일 검사', PATH), faqLd(FAQ)],
    script,
    body: `<style>${css}</style>
<section class="hero"><div class="wrap">
<div>
<h1><span class="cell">엑셀 파일</span> <span class="out">어디가 틀렸는지<br>찾아 드립니다</span></h1>
<p class="lead" style="margin-top:20px">합계가 안 맞거나, #N/A가 뜨거나, 파일이 느려졌나요? 파일을 고르면 틀린 칸과 까닭, 바꿀 식까지 보여 드립니다. 무료입니다.</p>
</div>
<div class="drop" id="drop">
<button class="btn" type="button" id="pick">엑셀 파일 고르기</button>
<input class="sr" type="file" id="file" tabindex="-1" aria-hidden="true" accept=".xlsx,.xlsm,.xltx,.xltm,.xls,.xlsb,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel.sheet.macroEnabled.12,application/vnd.ms-excel">
<p class="on-pc">여기로 끌어다 놓으셔도 됩니다.</p>
<p><b>파일은 어디로도 올라가지 않습니다.</b> 이 화면 안에서만 읽고, 고치지도 않습니다.</p>
<button type="button" id="try" data-file="${asset('files/check-sample.xlsx')}">파일이 없으면 본보기로 해 보기</button>
<p id="said" role="status"></p>
<noscript><p>자바스크립트를 켜야 파일을 볼 수 있습니다.</p></noscript>
</div>
</div></section>

<section class="sec" id="result" hidden></section>
${BUSINESS
? `<template id="fix"><div class="fixit"><h3>직접 고치기 어려우면 맡기세요</h3>
<p>파일을 보고 되는지와 값을 먼저 알려 드립니다. 물어보시는 데는 돈이 들지 않고, 고친 화면을 보신 뒤에 정하시면 됩니다. 값은 ${won(EXCEL_PRICE)}원부터입니다.</p>
<p>찾은 것은 신청 칸에 적어 두겠습니다. 파일은 거기서 다시 고르실 때만 보내집니다.</p>
<a class="btn" href="/custom/excel#ask">이 파일 고쳐 달라고 하기</a></div></template>`
: ''}

<section class="sec desk"><div class="wrap">
<h2>이런 것을 찾습니다</h2>
<div class="finds">${FINDS.map(([name, text, slug]) => `<div><h3>${esc(name)}</h3><p>${esc(text)}</p><a href="/guide/${slug}">직접 찾아 고치는 법</a></div>`).join('')}</div>
</div></section>

<section class="sec"><div class="wrap two">
<div><h2>찾지 못하는 것</h2><ul class="ticks no">${NOT.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>
<div>${BUSINESS
? '<h2>고치는 일도 합니다</h2><p>식이 너무 얽혀 있거나 시간이 없으면 보내 주세요. 틀린 곳을 고치고, 적을 칸만 남기고 잠가 드립니다.</p><div class="go"><a class="btn" href="/custom/excel">엑셀 맡기는 값 보기</a></div>'
: ''}
<h3 style="margin-top:38px">남에게 보내실 거면</h3>
<div class="links" style="grid-template-columns:1fr"><a href="/excel/mask">엑셀 속 이름과 전화번호 가리기</a></div>
<h3 style="margin-top:38px">새로 시작하실 거면</h3>
<div class="links" style="grid-template-columns:1fr">${FILES.map(f => `<a href="${f.path}">${esc(f.name)} 엑셀</a>`).join('')}</div></div>
</div></section>

<section class="sec desk"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(FAQ)}
</div></section>`,
  });
}
