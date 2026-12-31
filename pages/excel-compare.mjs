// 두 엑셀 비교하기(/excel/compare). 파일은 쪽 안에서만 읽는다. 하는 일은 pages/compare 폴더에 있다
// '스프레드시트 비교' 가 어느 엑셀에 있는지는 2026년 12월에 마이크로소프트 도움말(support.microsoft.com)에서 보았다: 기업용(Microsoft 365 Apps for enterprise)과 Professional Plus 뿐이다
import { f, help } from './check/probe.mjs';
import { BUSINESS, MERGED_PRICE } from './config.mjs';
import { excelTools } from './excel-tools.mjs';
import { asset, crumbLd, esc, faq, faqLd, shell, won } from './lib.mjs';
import { bundle } from './phone/build.mjs';

const PATH = '/excel/compare';
const SAMPLES = [['지난달 상품 목록.xlsx', 'compare-before.xlsx'], ['이번 달 상품 목록.xlsx', 'compare-after.xlsx']];

// 결과 아래에 붙는 것
function template() {
  return BUSINESS
    ? `<template id="fix"><div class="fixit"><h3>달마다 맞춰 보시는 일이면 엑셀로 만들어 드립니다</h3>
<p>두 표를 붙여 넣으면 빠진 것과 금액이 다른 것이 저절로 나오는 파일입니다. ${won(MERGED_PRICE)}원부터이고, 되는지와 값을 먼저 알려 드립니다.</p>
<a class="btn" href="/custom/excel#ask">어떤 엑셀이 필요한지 적기</a></div></template>`
    : '';
}

// [이럴 때, 같은 자리끼리 견주면, 여기서는]
const MISSES = [
  ['중간에 한 줄이 새로 생겼을 때', '그 아래의 모든 줄이 다르다고 나옵니다', '새로 생긴 한 줄만 알려 드립니다'],
  ['정렬을 바꾸어 줄의 순서가 다를 때', '거의 모든 줄이 다르다고 나옵니다', '번호나 이름이 같은 줄을 찾아 짝지은 다음에 견줍니다'],
  ['칸의 순서가 다를 때', '단가와 재고를 서로 견주게 됩니다', '제목이 같은 칸끼리 견줍니다'],
  ['6500과 6,500처럼 모양만 다를 때', '숫자와 글자라서 다르다고 나옵니다', '같은 것으로 보고, 그런 칸이 몇 개인지만 알려 드립니다'],
];
const DOES = [
  '새로 생긴 줄, 빠진 줄, 달라진 칸을 나누어 보여 드립니다. 숫자가 바뀌었으면 얼마가 늘고 줄었는지도 적습니다.',
  '상품 목록, 거래처 명단, 회원 명부, 재고표, 단가표, 견적서처럼 한 줄에 하나씩 적힌 표면 됩니다.',
  '시트가 여럿인 파일이면 하나만 넣어도 시트끼리 견줍니다. 1월 시트와 2월 시트처럼요.',
  '달라진 곳만 모은 엑셀을 받으실 수 있습니다. 원래 파일의 몇 번째 줄인지 함께 적혀 있습니다.',
];
const NOT = [
  '글자색, 칸 색, 테두리처럼 꾸민 것이 달라졌는지 보는 일',
  '계산식이 어떻게 바뀌었는지 보는 일. 식의 답만 견줍니다.',
  '한 줄에 하나씩 적히지 않은 신청서나 계약서 양식',
  '두 파일을 하나로 합치거나 원래 파일을 고치는 일',
];
const FAQ = [
  ['파일이 인터넷으로 올라가나요?', '아니요. 파일을 읽고 견주는 일은 모두 이 화면 안에서 합니다. 이 쪽을 연 다음에 인터넷을 끊고 하셔도 됩니다. 파일과 비밀번호는 이 화면을 닫으면 사라집니다.'],
  ['어떤 파일이 되나요?', '.xlsx, 옛 엑셀 .xls, CSV를 읽습니다. 두 파일의 종류가 서로 달라도 됩니다. 비밀번호가 걸린 파일은 비밀번호를 적으시면 엽니다. 구글 스프레드시트는 엑셀 파일로 내려받아서 넣으세요.'],
  ['어느 줄끼리 짝지었는지 어떻게 아나요?', '품번, 전화번호, 이름처럼 줄마다 다른 글이 든 칸을 찾아서 짝짓고, 어느 칸을 썼는지 결과 위에 적어 드립니다. 다른 칸으로 하고 싶으시면 ‘짝지을 칸 바꾸기’에서 고르세요. 이름이 같은 분이 여럿이면 이름과 전화처럼 두 칸을 함께 고르시면 됩니다.'],
  ['어느 것이 먼저 것인가요?', '파일을 마지막으로 고친 때가 이른 것을 먼저 것으로 봅니다. 거꾸로 되었으면 ‘먼저 것과 나중 것 바꾸기’를 누르세요.'],
  ['순번이나 조회한 날짜 때문에 모든 줄이 달라졌다고 나옵니다', '‘견주지 않을 칸 고르기’에서 그 칸을 고르세요. 그 칸은 빼고 다시 견줍니다.'],
  ['세금계산서 목록과 우리 장부도 견줄 수 있나요?', '승인번호나 사업자번호처럼 두 표에 함께 있는 칸이 있고 칸 제목이 같으면 됩니다. 제목이 다르면 한쪽의 제목을 똑같이 고쳐서 넣으세요. 통장에 들어온 돈과 명단을 맞추시려면 <a href="/excel/deposits">통장 입금내역과 명단 맞춰 보기</a>가 낫습니다.'],
  ['휴대폰에서도 되나요?', '네. 휴대폰에 있는 두 파일을 함께 고르시면 됩니다. 결과 파일은 저장하거나 카카오톡으로 보내실 수 있습니다.'],
];

const ticks = (list, more = '') => `<ul class="ticks${more}">${list.map(s => `<li>${s}</li>`).join('')}</ul>`;
const code = text => f(esc(text));

export async function excelCompare() {
  const [script, css] = await Promise.all([bundle('../compare/app.js'), bundle('../compare/compare.css')]);
  return shell({
    title: '엑셀 파일 비교: 두 엑셀에서 다른 부분 찾기 | too-liz',
    desc: '두 엑셀 파일이나 시트를 넣으면 새로 생긴 줄, 빠진 줄, 달라진 칸을 찾아 드립니다. 줄 순서가 달라도 번호나 이름으로 짝을 맞춥니다. 무료이고, 파일은 어디로도 올라가지 않습니다.',
    path: PATH,
    og: 'excel-compare',
    current: 'files',
    jsonld: [crumbLd('두 엑셀 비교하기', PATH), faqLd(FAQ)],
    script,
    body: `<style>${css}</style>
<section class="hero"><div class="wrap">
<div>
<h1><span class="cell">두 엑셀 비교</span> <span class="out">달라진 곳만<br>찾아 드립니다</span></h1>
<p class="lead" style="margin-top:20px">고치기 전 파일과 고친 다음 파일을 함께 고르세요. 새로 생긴 줄, 빠진 줄, 달라진 칸이 나옵니다. 줄 순서가 달라도 됩니다. 무료입니다.</p>
</div>
<div class="drop" id="drop">
<button class="btn" type="button" id="pick">엑셀 파일 두 개 고르기</button>
<input class="sr" type="file" id="file" multiple tabindex="-1" aria-hidden="true">
<p class="on-pc">두 파일을 한꺼번에 여기로 끌어다 놓으셔도 됩니다.</p>
<p><b>파일은 어디로도 올라가지 않습니다.</b> 이 화면 안에서만 읽습니다. 한 파일의 두 시트를 견주시려면 그 파일만 넣으세요.</p>
<button type="button" id="try" data-files="${esc(JSON.stringify(SAMPLES.map(([name, file]) => [name, asset(`files/${file}`)])))}">파일이 없으면 본보기로 해 보기</button>
<p id="said" role="status"></p>
<noscript><p>자바스크립트를 켜야 파일을 볼 수 있습니다.</p></noscript>
</div>
</div></section>

<section class="sec" id="result" hidden></section>
${template()}
<section class="sec desk"><div class="wrap">
<h2>같은 자리끼리 견주면 이렇게 틀립니다</h2>
<ul class="s-versus">${MISSES.map(([name, old, now]) => `<li><h3>${esc(name)}</h3><p><b>같은 자리끼리 견주면</b>${esc(old)}</p><p><b>여기서는</b>${esc(now)}</p></li>`).join('')}</ul>
</div></section>

<section class="sec" id="formula"><div class="wrap">
<h2>엑셀 식으로 직접 하시려면</h2>
<div class="text">
<p>두 표를 한 파일의 <b>먼저</b> 시트와 <b>나중</b> 시트에 넣습니다. A열이 품번이나 이름이고 D열이 단가라면, 나중 시트의 빈 칸에 이렇게 적고 아래로 채우세요.</p>
<ul>
<li><b>새로 생긴 줄 찾기</b><br>${code('=IF(COUNTIF(먼저!$A$2:$A$1000,A2)=0,"새로 생김","")')}</li>
<li><b>단가가 달라진 줄 찾기</b><br>${code('=IF(COUNTIF(먼저!$A$2:$A$1000,A2)=0,"",IF(VLOOKUP(A2,먼저!$A$2:$D$1000,4,FALSE)=D2,"","달라짐"))')}</li>
</ul>
<p>빠진 줄은 먼저 시트에서 거꾸로 세어야 나옵니다. 첫 번째 식의 '먼저'를 '나중'으로 바꾸어 적으세요. 견줄 칸이 여럿이면 칸마다 식을 하나씩 더 적어야 합니다.</p>
<p>기업용 엑셀에는 '스프레드시트 비교'라는 프로그램이 따로 들어 있습니다. 집에서 쓰는 Microsoft 365에는 없습니다. 어느 엑셀에 있는지는 ${help('basic-tasks-in-spreadsheet-compare', '마이크로소프트 도움말')}에 나옵니다.</p>
</div>
</div></section>

<section class="sec desk"><div class="wrap two">
<div><h2>되는 것</h2>${ticks(DOES)}</div>
<div><h2>못 하는 것</h2>${ticks(NOT, ' no')}</div>
</div></section>

<section class="sec"><div class="wrap${BUSINESS ? ' two' : ''}">
${BUSINESS
  ? `<div><h2>달마다 하는 일이라면</h2><p>두 장부를 붙여 넣으면 빠진 거래와 금액이 다른 거래가 바로 나오는 엑셀을 만들어 드립니다. 여러 파일을 합치고 맞춰 보는 일은 ${won(MERGED_PRICE)}원부터입니다. 물어보시는 데는 돈이 들지 않습니다.</p><div class="go"><a class="btn" href="/custom/excel">엑셀 예시와 값 보기</a></div></div>
`
  : ''}<div><h3>다른 엑셀 도구</h3>${excelTools(PATH)}</div>
</div></section>

<section class="sec desk"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(FAQ)}
</div></section>`,
  });
}
