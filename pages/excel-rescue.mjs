// 안 열리는 엑셀(/excel/repair)과 한글이 깨진 CSV(/excel/csv). 두 쪽이 도구 하나를 함께 쓴다. 파일은 쪽 안에서만 읽는다. 하는 일은 pages/rescue 폴더에 있다
import { BUSINESS, EXCEL_PRICE, LINKED_PRICE } from './config.mjs';
import { excelTools } from './excel-tools.mjs';
import { asset, crumbLd, esc, faq, faqLd, shell, won } from './lib.mjs';
import { bundle } from './phone/build.mjs';
import { fromKorean } from './rescue/letters.js';

export const REPAIR = '/excel/repair';
export const CSV = '/excel/csv';
const OPENING = '/guide/excel-file-does-not-open';
const UNSAVED = '/guide/recover-unsaved-excel-file';
const GARBLED = '/guide/csv-korean-garbled';

// 결과 아래에 붙는 것. 도구가 까닭에 맞는 것을 골라 보인다
function templates() {
  return `${BUSINESS
  ? `<template id="fix"><div class="fixit"><h3>쓰던 모양까지 되찾아야 하면</h3>
<p>여기서 살린 파일을 보내 주시면 쓰던 양식을 다시 만들어 드립니다. ${won(EXCEL_PRICE)}원부터이고, 되는지와 값을 먼저 알려 드립니다. 손님 이름과 전화번호는 신청 칸에서 가리고 보내시면 됩니다.</p>
<a class="btn" href="/custom/excel#ask">다시 만들어 달라고 하기</a></div></template>
<template id="sheet"><div class="fixit"><h3>이런 파일을 날마다 받으시면</h3>
<p>쇼핑몰 주문이면 <a href="/excel/orders">택배사 양식으로 옮기기</a>를 써 보세요. 무료입니다. 받은 파일을 붙여 넣으면 정산표나 장부로 바뀌는 엑셀은 ${won(LINKED_PRICE)}원부터 만들어 드립니다. 되는지와 값을 먼저 알려 드립니다.</p>
<a class="btn" href="/custom/excel#ask">엑셀 만들어 달라고 하기</a></div></template>
`
  : ''}<template id="elsewhere"><div class="fixit v-calm"><h3>예전에 저장된 것이 남아 있는지 보세요</h3>
<p>원드라이브의 버전 기록, 윈도우의 이전 버전, 엑셀이 따로 남겨 둔 파일, 메일의 보낸 편지함에 있을 수 있습니다.</p>
<a class="btn line" href="${UNSAVED}">어디를 볼지 보기</a></div></template>
<template id="others"><div class="fixit v-calm"><h3>파일은 멀쩡한데 안 열릴 때</h3>
<ul class="v-list"><li>인터넷이나 메일에서 받은 파일이면 윈도우가 막아 두었을 수 있습니다. 파일을 마우스 오른쪽 단추로 눌러 속성을 열고, 아래쪽의 ‘차단 해제’에 표시한 다음 확인을 누르세요.</li>
<li>폴더 이름까지 더한 길이가 218자를 넘거나 이름에 [ ] ? * 가 들어 있으면 엑셀이 열지 못합니다. 이름을 짧게 고쳐 바탕 화면에 두고 열어 보세요.</li>
<li>USB나 회사 공유 폴더에 있는 파일이면 컴퓨터로 복사한 다음에 여세요.</li></ul>
<a class="btn line" href="${OPENING}">안 열릴 때 볼 것 모두 보기</a></div></template>`;
}

const LOCAL = '아니요. 파일을 읽고 고치는 일은 모두 이 화면 안에서 합니다. 이 쪽을 연 다음에 인터넷을 끊고 하셔도 됩니다.';
const PHONE = '네. 휴대폰에 저장한 파일을 고르면 됩니다. 몇만 줄짜리 큰 파일은 컴퓨터에서 하시는 편이 빠릅니다.';

async function page({ path, og, name, title, desc, h1, lead, pick, sample, body, questions }) {
  const [script, css] = await Promise.all([bundle('../rescue/app.js'), bundle('../rescue/rescue.css')]);
  return shell({
    title,
    desc,
    path,
    og,
    current: 'files',
    jsonld: [crumbLd(name, path), faqLd(questions)],
    script,
    body: `<style>${css}</style>
<section class="hero"><div class="wrap">
<div>
<h1>${h1}</h1>
<p class="lead" style="margin-top:20px">${lead}</p>
</div>
<div class="drop" id="drop">
<button class="btn" type="button" id="pick">${pick}</button>
<input class="sr" type="file" id="file" tabindex="-1" aria-hidden="true">
<p class="on-pc">여기로 끌어다 놓으셔도 됩니다.</p>
<p><b>파일은 어디로도 올라가지 않습니다.</b> 이 화면 안에서만 읽고, 원래 파일은 그대로 둡니다.</p>
<button type="button" id="try" data-file="${asset(`files/${sample[0]}`)}" data-name="${sample[1]}">파일이 없으면 본보기로 해 보기</button>
<p id="said" role="status"></p>
<noscript><p>자바스크립트를 켜야 파일을 볼 수 있습니다.</p></noscript>
</div>
</div></section>

<section class="sec" id="result" hidden></section>
${templates()}
${body}
<section class="sec desk"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(questions)}
</div></section>`,
  });
}
const ticks = (list, more = '') => `<ul class="ticks${more}">${list.map(s => `<li>${s}</li>`).join('')}</ul>`;

// ---- 안 열리는 엑셀. [엑셀이 하는 말, 까닭과 할 일]
const SAYS = [
  ['파일 형식 또는 파일 확장명이 잘못되어 열 수 없습니다', '이름은 .xlsx 인데 속은 다른 것이거나, 내려받다 끊겨 뒷부분이 없는 파일입니다. 이름만 고치면 되는 파일은 그 자리에서 이름을 고쳐 드리고, 끊긴 파일은 남은 데까지 꺼냅니다.'],
  ['내용에 문제가 있습니다. 이 통합 문서의 내용을 최대한 복구하시겠습니까?', '일부가 엑셀의 규칙에 맞지 않는 파일입니다. 먼저 ‘예’를 눌러 보세요. 그래도 안 열리거나 너무 많이 지워졌으면 여기서 해 보세요. 무엇을 바로잡고 무엇을 뺐는지 적어 드립니다.'],
  ['파일 형식 및 확장명이 일치하지 않습니다. 그래도 파일을 여시겠습니까?', '쇼핑몰이나 관리 프로그램에서 받은 .xls 파일에서 볼 수 있습니다. 속은 엑셀이 아니라 웹 화면의 표나 CSV입니다. 표를 읽어 진짜 엑셀 파일로 바꿔 드립니다.'],
];
const REPAIR_DOES = [
  '끝이 잘리거나 가운데가 상한 .xlsx, .xlsm 파일에서 남은 시트와 값, 계산식을 꺼냅니다.',
  '셀 병합, 표, 이름 정의, 드롭다운 목록이 어긋나 엑셀이 거절하는 파일을 바로잡습니다.',
  '이름만 엑셀인 CSV와 웹 화면의 표, 옛 XML 파일을 진짜 엑셀 파일로 바꿉니다.',
  '문서 보안이나 비밀번호처럼 깨진 것이 아닌 까닭을 가려냅니다.',
];
const REPAIR_NOT = [
  '파일에 남아 있지 않은 부분. 끊긴 뒤쪽은 그 파일로는 되찾을 수 없습니다.',
  '옛 엑셀(.xls)과 바이너리(.xlsb) 파일의 속. 무슨 파일인지까지만 알려 드립니다.',
  '비밀번호나 문서 보안을 푸는 일',
  '지운 파일이나 고장 난 USB, 하드 디스크에서 파일을 찾아내는 일',
];
const REPAIR_FAQ = [
  ['파일이 인터넷으로 올라가나요?', LOCAL],
  ['원래 파일이 바뀌나요?', '아니요. 고르신 파일은 그대로 두고 고친 파일을 따로 만들어 드립니다. 이름 끝에 ‘(고침)’이 붙습니다.'],
  ['다 살아나나요?', '파일에 남아 있는 만큼 살아납니다. 끊긴 파일은 앞쪽 시트가 온전하고 뒤쪽 시트가 중간에서 끝나기 쉽습니다. 무엇을 되살리지 못했는지도 함께 적어 드리니, 받은 파일을 열어 합계 몇 개를 예전 자료와 견주어 보세요.'],
  ['〔글자 12〕 같은 것이 적혀 있습니다. 무엇인가요?', '엑셀 파일은 글자를 한곳에 모아 두고 칸에는 몇 번째 글자인지만 적습니다. 그 모음이 사라진 파일이라 번호로 적은 것입니다. 번호가 같으면 같은 글자이니, 엑셀에서 Ctrl+H를 눌러 ‘모두 바꾸기’를 하면 한 번에 채울 수 있습니다.'],
  ['엑셀에 든 복구 기능과 무엇이 다른가요?', '엑셀은 파일의 차례표가 사라지면 열지 못합니다. 여기서는 파일 속의 조각을 하나씩 따로 읽어 남은 것을 모읍니다. 어느 쪽이 더 많이 살리는지는 파일마다 다르니 둘 다 해 보세요.'],
  ['받은 파일도 엑셀에서 안 열립니다', '앞 화면에서 ‘값만 담은 파일’을 받아 보세요. 계산식과 색, 그림을 빼고 마지막에 계산된 값만 새 파일에 옮겨 담은 것입니다. 그것도 안 열리면 엑셀이 무어라고 하는지 메일로 알려 주세요. 파일은 보내지 않으셔도 됩니다.'],
  ['매크로가 든 파일도 되나요?', '네. 매크로 조각이 온전하면 그대로 옮겨 담고, 이름 끝은 .xlsm 이 됩니다. 매크로가 상했으면 빼고 담습니다.'],
  ['휴대폰에서도 되나요?', PHONE],
];

export function excelRepair() {
  return page({
    path: REPAIR,
    og: 'excel-repair',
    name: '안 열리는 엑셀 파일 살리기',
    title: '안 열리는 엑셀 파일 살리기, 깨진 파일에서 값과 계산식 꺼내기 | too-liz',
    desc: '‘파일 형식 또는 파일 확장명이 잘못되어’ 열 수 없는 엑셀, 내려받다 끊긴 엑셀을 고르면 왜 안 열리는지 보고 남아 있는 시트와 값, 계산식을 새 파일에 담습니다. 무료이고, 파일은 어디로도 올라가지 않습니다.',
    h1: '<span class="cell">안 열리는 엑셀</span> <span class="out">남아 있는 것부터<br>꺼내 봅니다</span>',
    lead: '깨진 엑셀 파일을 고르면 왜 안 열리는지 알려 드리고, 남아 있는 시트와 값, 계산식을 새 파일에 담아 드립니다. 무료입니다.',
    pick: '안 열리는 파일 고르기',
    sample: ['torn.xlsx', '매출 장부.xlsx'],
    questions: REPAIR_FAQ,
    body: `<section class="sec desk"><div class="wrap">
<h2>엑셀이 이렇게 말하나요?</h2>
<p>같은 말이라도 까닭이 여럿입니다. 파일을 고르면 어느 것인지 가려 드립니다.</p>
<ul class="v-says">${SAYS.map(([say, text]) => `<li><h3>“${esc(say)}”</h3><p>${esc(text)}</p></li>`).join('')}
<li><h3>파일이 손상되어 열 수 없다고 합니다</h3><p>끊긴 파일이거나, 인터넷에서 받은 파일이라 윈도우가 막아 둔 것입니다. 깨진 데가 없으면 없다고 알려 드립니다.</p></li>
<li><h3>열리는데 한글만 이상한 글자로 보입니다</h3><p>CSV 파일에서 생기는 일입니다. <a href="${CSV}">CSV 한글 깨짐 고치기</a>에서 엑셀 파일로 바꾸세요.</p></li></ul>
</div></section>

<section class="sec"><div class="wrap">
<h2>고치기 전에 이것부터</h2>
<p>더 온전한 것을 되찾을 수 있으면 그쪽이 낫습니다.</p>
<ol class="steps">
<li><span><b>다시 받기.</b> 메일이나 사이트에서 받은 파일이면 한 번 더 받아 보세요. 받다가 끊긴 파일은 다시 받으면 열립니다.</span></li>
<li><span><b>예전에 저장된 것 찾기.</b> 원드라이브의 버전 기록이나 윈도우의 이전 버전에 남아 있을 수 있습니다.</span></li>
<li><span><b>엑셀의 ‘열기 및 복구’.</b> 파일 &gt; 열기 &gt; 찾아보기에서 파일을 한 번만 누르고, 열기 단추 옆의 화살표를 누르면 나옵니다.</span></li>
</ol>
<div class="go"><a class="btn line" href="${OPENING}">안 열릴 때 볼 것</a><a class="btn line" href="${UNSAVED}">예전 파일 찾는 법</a></div>
</div></section>

<section class="sec desk"><div class="wrap two">
<div><h2>되는 것</h2>${ticks(REPAIR_DOES)}</div>
<div><h2>못 하는 것</h2>${ticks(REPAIR_NOT, ' no')}</div>
</div></section>

<section class="sec"><div class="wrap${BUSINESS ? ' two' : ''}">
${BUSINESS
? `<div><h2>값만 남았다면</h2><p>살린 값을 넣어 쓰던 양식을 다시 만들어 드립니다. 쓰던 것을 뽑아 둔 종이나 화면 사진이 있으면 그 모양에 맞춥니다. ${won(EXCEL_PRICE)}원부터이고, 물어보시는 데는 돈이 들지 않습니다.</p><div class="go"><a class="btn" href="/custom/excel">엑셀 예시와 값 보기</a></div></div>
`
: ''}<div><h3>다른 엑셀 도구</h3>${excelTools(REPAIR)}</div>
</div></section>
`,
  });
}

// ---- 한글이 깨진 CSV. [칸, 파일에 적힌 것, 엑셀에서 바로 열면]. 도구가 정말 이렇게 보는지는 rescue/page.test.mjs 가 본다
export const SPOILT = [
  ['휴대폰', '01012345678', '1012345678'],
  ['우편번호', '05510', '5510'],
  ['송장번호', '568012345678', '5.68012E+11'],
  ['옵션', '1-2', '01월 02일'],
  ['상품 코드', '12E10', '1.20E+11'],
];
const NAME = '홍길동';
export const GARBLED_NAME = fromKorean(new TextEncoder().encode(NAME)).replaceAll('\uFFFD', '?'); // UTF-8 을 옛 방식으로 읽으면 보이는 글자: ?띻만?? (글꼴에 담을 글자를 여기서 모은다)
const CSV_DOES = [
  '한글을 어떤 방식으로 적었는지 알아보고 읽습니다. UTF-8, CP949(EUC-KR), <span class="keep">UTF-16</span>을 압니다.',
  '전화번호, 우편번호, 송장번호, 상품 코드는 글자로 넣어 0과 뒷자리를 지킵니다. 금액과 수량, 날짜는 계산할 수 있게 넣습니다.',
  '주소에 든 쉼표 때문에 칸이 밀린 줄을 바로잡습니다.',
  '깨진 채로 저장된 한글도 남은 만큼 되찾습니다.',
  '이름만 .xls 인 웹 화면의 표도 엑셀 파일로 바꿉니다.',
];
const CSV_NOT = [
  '엑셀에서 열었다가 저장해 5.68E+11 이 된 번호. 뒷자리가 파일에 남아 있지 않습니다.',
  '한글이 깨져 보이는 것을 엑셀에서 그대로 저장한 파일은 글자의 절반쯤이 이미 사라졌습니다. 처음 받은 파일로 하세요.',
  '시트가 여럿인 엑셀 파일을 CSV로 바꾸는 일은 엑셀에서 하시는 편이 빠릅니다.',
];
const CSV_FAQ = [
  ['한글이 왜 깨지나요?', '한글을 파일에 적는 방식이 두 가지라서 그렇습니다. 요즘 사이트는 UTF-8로 적어 주는데, 윈도우 엑셀은 UTF-8이라는 표시가 파일 앞에 없으면 옛 방식(CP949)으로 읽습니다. 파일이 상한 것은 아닙니다.'],
  ['파일이 인터넷으로 올라가나요?', LOCAL],
  ['전화번호가 이미 1012345678 로 되어 있습니다', '휴대폰 번호가 든 열이 뚜렷하면 0을 붙여 01012345678 로 넣습니다. 다른 열에서 0이 빠졌으면 표 위의 고르는 칸에서 ‘앞에 0 붙이기’를 고르세요.'],
  ['금액이 글자로 들어가서 더해지지 않습니다', '표 위의 고르는 칸에서 그 열을 ‘숫자’로 바꾸고 다시 만드세요. 만든 엑셀에서도 바꿀 수 있지만 여기서 하는 편이 쉽습니다.'],
  ['CSV로도 다시 받을 수 있나요?', '네. 엑셀에서 바로 열어도 한글이 깨지지 않는 CSV로 만들어 드립니다. 옛 프로그램에 넣어야 하면 CP949 방식의 CSV도 만들 수 있습니다.'],
  ['줄이 아주 많아도 되나요?', '30만 줄짜리 파일로 해 보았습니다. 시트 하나에 다 담기지 않는 백만 줄이 넘는 파일은 시트를 나누어 담습니다. 큰 파일은 컴퓨터에서 하세요.'],
  ['휴대폰에서도 되나요?', PHONE],
];

export function excelCsv() {
  return page({
    path: CSV,
    og: 'excel-csv',
    name: 'CSV 한글 깨짐 고치기',
    title: 'CSV 한글 깨짐 고치기, 앞자리 0까지 지켜 엑셀 파일로 바꾸기 | too-liz',
    desc: '엑셀에서 열면 한글이 깨지고 전화번호 앞의 0이 사라지는 CSV를 엑셀 파일로 바꿉니다. UTF-8과 CP949를 알아서 가려 읽고, 긴 송장번호와 우편번호도 그대로 지킵니다. 무료이고, 파일은 어디로도 올라가지 않습니다.',
    h1: '<span class="cell">한글이 깨진 CSV</span> <span class="out">엑셀 파일로<br>바꿔 드립니다</span>',
    lead: '쇼핑몰이나 카드사에서 받은 CSV를 고르면 한글을 바로 읽고, 전화번호 앞의 0과 긴 송장번호를 그대로 둔 엑셀 파일로 만들어 드립니다. 무료입니다.',
    pick: 'CSV 파일 고르기',
    sample: ['orders.csv', '주문내역.csv'],
    questions: CSV_FAQ,
    body: `<section class="sec desk"><div class="wrap">
<h2>엑셀에서 바로 열면 이렇게 바뀝니다</h2>
<p>CSV를 두 번 눌러 열면 엑셀이 숫자처럼 생긴 것을 모두 숫자로 바꿉니다. 그대로 저장하면 파일에서도 사라집니다.</p>
<div class="table"><table class="v-swap"><thead><tr><th scope="col">칸</th><th scope="col">파일에 적힌 것</th><th scope="col">엑셀에서 바로 열면</th></tr></thead>
<tbody>${[['받는 분', NAME, GARBLED_NAME], ...SPOILT].map(([name, from, to]) => `<tr><th scope="row">${esc(name)}</th><td>${esc(from)}</td><td>${esc(to)}</td></tr>`).join('')}</tbody></table></div>
<p class="v-small" style="margin-top:14px">여기서 만든 엑셀 파일에는 가운데 칸에 적힌 그대로 들어갑니다.</p>
</div></section>

<section class="sec"><div class="wrap two">
<div><h2>이렇게 바꿉니다</h2>${ticks(CSV_DOES)}</div>
<div><h2>못 하는 것</h2>${ticks(CSV_NOT, ' no')}
<h3 style="margin-top:38px">엑셀에서 직접 하려면</h3><p style="margin-top:8px">데이터 메뉴의 ‘텍스트/CSV에서’로 가져오면 한글 방식과 열의 종류를 고를 수 있습니다. 누르는 차례를 적어 두었습니다.</p><div class="go"><a class="btn line" href="${GARBLED}">직접 여는 법 보기</a></div></div>
</div></section>

<section class="sec desk"><div class="wrap${BUSINESS ? ' two' : ''}">
${BUSINESS
? `<div><h2>날마다 받는 파일이라면</h2><p>쇼핑몰 주문을 <a href="/excel/orders">택배사 양식으로 옮기고</a> <a href="/excel/tracking">송장번호를 붙이는 것</a>은 무료 도구로 하실 수 있습니다. 받은 파일을 붙여 넣으면 하루 정산표나 공급처별 발주서로 바뀌는 엑셀은 ${won(LINKED_PRICE)}원부터 만들어 드립니다. 물어보시는 데는 돈이 들지 않습니다.</p><div class="go"><a class="btn" href="/custom/excel">엑셀 예시와 값 보기</a></div></div>
`
: ''}<div><h3>다른 엑셀 도구</h3>${excelTools(CSV)}</div>
</div></section>
`,
  });
}
