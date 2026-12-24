// 엑셀 속 이름·전화번호 가리기(/excel/mask). 파일은 이 쪽 안에서만 읽고 바꾼다. 하는 일은 pages/mask 폴더에 있다
import { BUSINESS } from './config.mjs';
import { excelTools } from './excel-tools.mjs';
import { asset, crumbLd, esc, faq, faqLd, shell } from './lib.mjs';
import { bundle } from './phone/build.mjs';

export const PATH = '/excel/mask';

// [무엇, 원래, 지어낸 것, 별표]. 도구가 정말 이렇게 바꾸는지는 mask/page.test.mjs 가 본다
export const SWAPS = [
  ['이름', 'name', '홍길동', '김가나', '홍*동'],
  ['전화번호', 'phone', '010-1234-5678', '010-0000-0001', '010-****-5678'],
  ['주민등록번호', 'rrn', '900203-1234567', '900101-1000001', '900203-1******'],
  ['주소', 'address', '서울시 강남구 예시로 12, 3층', '서울시 강남구 가나로 1', '서울시 강남구 예시로 ***'],
  ['생년월일', 'birth', '1990-02-03', '1990-01-01', '1990-**-**'],
  ['계좌번호', 'account', '예시은행 110-234-567890', '예시은행 000-000-000001', '예시은행 ***-***-**7890'],
];
export const PLACES = [
  ['숨긴 시트, 숨긴 줄과 열', '눈에 안 보일 뿐 그대로 들어 있습니다. 받은 사람이 숨기기 취소를 누르면 나옵니다.'],
  ['계산식에 적은 이름', '=SUMIF(A:A,"홍길동",C:C) 처럼 식 안에 적은 것과, 식이 다른 시트에서 가져온 이름입니다.'],
  ['필터와 드롭다운 목록', '칸에서는 지운 이름이 목록에 남아 있기도 합니다.'],
  ['피벗 표', '표를 만들 때 쓴 자료를 통째로 베껴 둡니다. 원래 시트를 지워도 남습니다.'],
  ['메모, 머리글과 바닥글, 차트 제목', '인쇄해 보기 전에는 있는 줄 모르고 지나치기 쉽습니다.'],
  ['시트 이름과 파일 정보', '거래처마다 나눈 시트의 이름, 파일을 만든 사람과 마지막으로 저장한 사람의 이름입니다.'],
];
const NOT = [
  '그림 속의 글자. 그림은 통째로 회색 칸으로 바꾸거나 그대로 두거나 둘 중 하나입니다.',
  '별명, 사연, 특이한 직업처럼 사람만 알아보는 말. 비고 칸은 직접 읽고 고르셔야 합니다.',
  '매크로(VBA) 안에 적힌 이름과 파일 안에 넣은 다른 파일',
  '비밀번호가 걸린 파일과 옛 형식(.xls) 파일. 엑셀에서 .xlsx로 저장한 뒤 고르시면 됩니다.',
  'CSV와 안 열리는 파일. 아래의 다른 도구에서 엑셀 파일로 만든 뒤 고르시면 됩니다.',
];
const FAQ = [
  ['파일이 인터넷으로 올라가나요?', '아니요. 파일을 읽고 바꾸는 일은 모두 이 화면 안에서 합니다. 이 쪽을 연 다음에 인터넷을 끊고 하셔도 됩니다.'],
  ['제 원래 파일이 바뀌나요?', '아니요. 고르신 파일은 그대로 두고, 가린 파일을 따로 만들어 드립니다. 파일 이름 끝에 ‘가림’이 붙습니다.'],
  ['지어낸 것과 별표 가운데 무엇을 고를까요?', '엑셀을 고쳐 달라고 맡기거나 연습 자료로 쓸 때는 지어낸 것이 낫습니다. 같은 이름은 어디에 있든 같은 이름으로 바뀌어서, 이름으로 찾는 식과 합계가 그대로 맞습니다. 화면을 보여 주거나 벽에 붙일 것이면 별표가 알아보기 쉽습니다.'],
  ['별표로 가리면 식이 틀릴 수 있나요?', '홍길동과 홍판동은 둘 다 홍*동이 됩니다. 이름으로 찾거나 세는 식은 두 사람을 한 사람으로 봅니다. 생년월일은 날짜가 아니라 글자가 되어서 나이를 구하는 식에 오류가 납니다. 줄마다 더하는 합계는 달라지지 않습니다.'],
  ['가린 것을 되돌릴 수 있나요?', '가린 파일만으로는 되돌릴 수 없습니다. 무엇이 무엇으로 바뀌었는지는 어디에도 적어 두지 않습니다. 원래 파일을 꼭 가지고 계세요.'],
  ['다 가렸는지 어떻게 아나요?', '만든 뒤에 파일을 처음부터 다시 읽어, 바꾼 이름과 번호가 남아 있으면 알려 드립니다. 다만 찾지 못한 이름은 남은 줄도 모릅니다. 보내기 전에 엑셀에서 한 번 열어 보세요.'],
  ['휴대폰에서도 되나요?', '네. 휴대폰에 저장한 엑셀 파일을 고르면 됩니다. 몇만 줄짜리 큰 파일은 컴퓨터에서 하시는 편이 빠릅니다.'],
];

export async function excelMask() {
  const [script, css] = await Promise.all([bundle('../mask/app.js'), bundle('../mask/mask.css')]);
  return shell({
    title: '엑셀 이름 가운데 별표, 전화번호·주민번호 가리기를 파일째 한 번에 | too-liz',
    desc: '고객 명단이나 장부를 보내기 전에 이름, 전화번호, 주소, 주민등록번호를 지어낸 것으로 바꾸거나 별표로 가립니다. 숨긴 시트와 식, 메모에 남은 것까지 함께 바꿉니다. 무료이고, 파일은 어디로도 올라가지 않습니다.',
    path: PATH,
    og: 'excel-mask',
    current: 'files',
    jsonld: [crumbLd('엑셀 속 이름·전화번호 가리기', PATH), faqLd(FAQ)],
    script,
    body: `<style>${css}</style>
<section class="hero"><div class="wrap">
<div>
<h1><span class="cell">엑셀 속 이름과 번호</span> <span class="out">보내기 전에<br>가려 드립니다</span></h1>
<p class="lead" style="margin-top:20px">고객 명단이나 장부를 남에게 보내야 하나요? 이름, 전화번호, 주소, 주민등록번호가 든 칸을 찾아 지어낸 것으로 바꾸거나 별표로 가립니다. 무료입니다.</p>
</div>
<div class="drop" id="drop">
<button class="btn" type="button" id="pick">엑셀 파일 고르기</button>
<input class="sr" type="file" id="file" tabindex="-1" aria-hidden="true" accept=".xlsx,.xlsm,.xltx,.xltm,.xls,.xlsb,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel.sheet.macroEnabled.12,application/vnd.ms-excel">
<p class="on-pc">여기로 끌어다 놓으셔도 됩니다.</p>
<p><b>파일은 어디로도 올라가지 않습니다.</b> 이 화면 안에서만 읽고, 원래 파일은 그대로 둡니다.</p>
<button type="button" id="try" data-file="${asset('files/mask-sample.xlsx')}">파일이 없으면 본보기로 해 보기</button>
<p id="said" role="status"></p>
<noscript><p>자바스크립트를 켜야 파일을 볼 수 있습니다.</p></noscript>
</div>
</div></section>

<section class="sec" id="result" hidden></section>
${BUSINESS
? `<template id="fix"><div class="fixit"><h3>고칠 엑셀이라 가리셨다면</h3>
<p>틀리거나 느려진 엑셀을 고쳐 드립니다. 되는지와 값을 먼저 알려 드리고, 물어보시는 데는 돈이 들지 않습니다. 방금 만든 가린 파일을 보내시면 됩니다.</p>
<a class="btn" href="/custom/excel#ask">엑셀 고쳐 달라고 하기</a></div></template>`
: ''}

<section class="sec desk"><div class="wrap">
<h2>이렇게 바뀝니다</h2>
<div class="table"><table class="x-swap"><thead><tr><th scope="col">무엇</th><th scope="col">원래</th><th scope="col">지어낸 것</th><th scope="col">별표</th></tr></thead>
<tbody>${SWAPS.map(([what, , old, fake, star]) => `<tr><th scope="row">${esc(what)}</th><td data-name="원래">${esc(old)}</td><td data-name="지어낸 것">${esc(fake)}</td><td data-name="별표">${esc(star)}</td></tr>`).join('')}</tbody></table></div>
<p style="margin-top:16px">같은 이름은 어느 시트에 있든 같은 것으로 바뀝니다. 띄어쓰기를 잘못 넣은 이름은 바뀐 뒤에도 똑같이 띄어 있어서, 식이 틀린 까닭도 그대로 남습니다.</p>
</div></section>

<section class="sec"><div class="wrap">
<h2>직접 지울 때 빠뜨리기 쉬운 곳</h2>
<p>이름이 적힌 열만 지우면 이런 곳에 남습니다. 여기서는 함께 바꿉니다.</p>
<div class="finds">${PLACES.map(([name, text]) => `<div><h3>${esc(name)}</h3><p>${esc(text)}</p></div>`).join('')}</div>
</div></section>

<section class="sec desk"><div class="wrap two">
<div><h2>못 하는 것</h2><ul class="ticks no">${NOT.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>
<div><h2>식으로 직접 가리려면</h2><p>칸 몇 개만 가리면 될 때는 식이 더 빠릅니다. 이름 가운데 별표, 전화번호 가운데 네 자리, 주민등록번호 뒷자리를 가리는 식을 적어 두었습니다.</p><div class="go"><a class="btn line" href="/guide/mask-names-in-excel">가리는 식 보기</a></div>
<h3 style="margin-top:38px">다른 엑셀 도구</h3>
${excelTools(PATH)}</div>
</div></section>

<section class="sec"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(FAQ)}
</div></section>`,
  });
}
