// 번호 한꺼번에 검사하기(/excel/numbers). 파일은 쪽 안에서만 읽는다. 하는 일은 pages/ids 폴더에 있다
// 적은 근거: 주민등록법 시행규칙 제2조(2020. 10. 5. 개정), 법인 및 재외국민의 부동산등기용등록번호 부여에 관한 규칙 제2조와 부칙 제3173호(2025. 1. 31. 시행), 개인정보 보호법 제24조의2
// 맞는 끝자리를 알려 주거나 번호를 만들어 주지 않는다(주민등록법 제37조 제1항 제4호, 출입국관리법 제33조의3 제3호)
import { BUSINESS, EXCEL_PRICE, LINKED_PRICE, MERGED_PRICE } from './config.mjs';
import { excelTools } from './excel-tools.mjs';
import { asset, crumbLd, esc, faq, faqLd, shell, won } from './lib.mjs';
import { bundle } from './phone/build.mjs';

const PATH = '/excel/numbers';
const SAMPLE = [['거래처 명단.xlsx', asset('files/number-list.xlsx')]];

// 결과 아래에 붙는 것
function template() {
  return BUSINESS
    ? `<template id="fix"><div class="fixit"><h3>적을 때 바로 걸러지게 해 드립니다</h3>
<p>쓰시는 명단 엑셀을 고쳐서, 틀린 번호를 적으면 그 칸이 바로 붉어지고 같은 번호를 또 적으면 알려 주게 해 드립니다. 직접 넣으시려면 <a href="/guide/check-id-numbers-in-excel">식을 복사해 쓰세요 (무료)</a>. ${won(EXCEL_PRICE)}원부터이고, 되는지와 값을 먼저 알려 드립니다.</p>
<a class="btn" href="/custom/excel#ask">어떤 엑셀이 필요한지 적기</a></div></template>`
    : '';
}

// [번호, 무엇을 보는지]
const LOOKS = [
  ['사업자등록번호', '숫자 10자리인지, 마지막 숫자가 앞의 아홉 숫자와 맞는지 봅니다. 숫자 하나를 잘못 적은 것은 모두 걸립니다.'],
  ['주민등록번호', '숫자 13자리인지, 앞의 여섯 숫자가 있는 날짜인지, 검사 숫자가 맞는지 봅니다. 검사 숫자는 맨 끝 숫자입니다. 앞의 숫자들로 셈해서 정하므로, 어디를 잘못 적어도 대부분 맞지 않게 나옵니다. 2020년 10월 5일부터 태어난 분의 번호에는 검사 숫자가 없어서 날짜와 자릿수까지만 봅니다.'],
  ['외국인등록번호', '주민등록번호와 셈하는 방법이 달라서 따로 봅니다. 맞지 않으면 외국인등록증과 견주어 보시라고 알립니다.'],
  ['법인등록번호', '숫자 13자리인지, 검사 숫자가 맞는지 봅니다. 2025년 1월 31일부터 받은 번호에는 검사 숫자가 없어서, 맞지 않으면 등기부와 견주어 보시라고 알립니다.'],
  ['맨 앞의 0', '2000년부터 2009년까지 태어난 분의 주민등록번호는 0으로 시작해서 엑셀이 지우는 일이 많습니다. 0을 넣으면 맞는 번호인지까지 보고 알려 드립니다.'],
  ['같은 번호와 빈칸', '같은 번호가 여러 줄에 있는지, 이름이 다른데 번호가 같은지, 번호가 빠진 줄이 있는지 함께 봅니다.'],
];
const DOES = [
  '엑셀(.xlsx, .xls)과 CSV를 읽습니다. 비밀번호가 걸린 파일도 엽니다. 번호가 든 칸은 제목을 보고 스스로 찾고, 틀리게 찾았으면 바꾸실 수 있습니다.',
  '넣으신 파일의 표 옆 빈 칸에 줄마다 결과를 적어 돌려드립니다. 원래 있던 칸은 그대로 둡니다. .xls와 CSV는 값만 옮긴 새 엑셀로 드립니다.',
  '하이픈을 넣은 번호나 숫자만 남긴 번호로 모양을 하나로 맞춘 칸도 함께 받을 수 있습니다.',
  '번호 칸만 복사해서 붙여 넣으셔도 됩니다. 결과도 칸째로 복사해 가실 수 있습니다.',
];
const NOT = [
  '정말 등록된 번호인지, 그분의 번호인지 확인하는 일. 여기서 맞다고 나온 번호도 신고할 때 걸릴 수 있습니다.',
  '휴업이나 폐업을 했는지 보는 일. 번호를 밖으로 보내야 알 수 있어서 하지 않습니다. <a href="https://hometax.go.kr" rel="noopener" target="_blank">홈택스</a>에서 ‘사업자상태 조회’를 찾아보세요.',
  '맞는 마지막 숫자를 알려 주거나 번호를 만들어 주는 일. 틀린 번호는 받은 서류를 다시 보고 고치셔야 합니다.',
  '사진이나 PDF에 적힌 번호를 읽는 일.',
];
const FAQ = [
  ['파일이 인터넷으로 올라가나요?', '아니요. 이 화면 안에서만 읽습니다. 쪽을 연 다음에 인터넷을 끊고 하셔도 됩니다. 이름과 번호는 어디에도 남기지 않고, 화면을 닫으면 사라집니다. 주민등록번호로 보이는 번호는 화면에서도 뒷자리를 가립니다.'],
  ['맞는 번호인데 다시 보라고 나와요', '바른 번호여도 그럴 수 있습니다. 2020년 10월 뒤에 주민등록번호를 새로 받거나 바꾼 분, 2025년 1월 31일 뒤에 법인등록번호를 받은 회사, 외국인등록번호가 그렇습니다. 신분증이나 등기부와 똑같으면 그대로 두세요. 까닭은 <a href="/guide/resident-number-looks-wrong">맞는 주민등록번호인데 오류가 날 때</a>에 적어 두었습니다.'],
  ['모두 맞다고 나왔는데 홈택스에서 오류가 나요', '여기서는 번호의 모양만 봅니다. 모양이 맞아도 이름과 번호가 다른 분의 것이거나, 외국인인데 내국인으로 적으면 신고할 때 걸릴 수 있습니다. 하이픈을 넣지 말라고 하는 곳도 있으니, 결과를 받을 때 ‘숫자만 남긴 번호’를 골라 그 칸을 옮겨 보세요.'],
  ['몇 줄까지 되나요?', '글이 든 줄이 6만 줄을 넘지 않으면 읽습니다. 그보다 크면 나누어 넣어 주세요.'],
  ['엑셀 식으로 직접 검사할 수는 없나요?', '됩니다. <a href="/guide/check-id-numbers-in-excel">엑셀에서 번호를 검사하는 식</a>에 복사해서 쓰는 식을 모아 두었습니다. 틀린 번호를 아예 적지 못하게 막는 방법도 있습니다.'],
  ['명단을 다른 사람에게 보내야 하는데요', '주민등록번호가 든 파일을 그대로 보내지 마세요. <a href="/excel/mask">보내기 전에 이름과 번호 가리기</a>에서 가린 파일을 만들 수 있습니다.'],
  ['회원 명단에 주민등록번호를 받아도 되나요?', '법에서 받으라고 하거나 받아도 된다고 정한 때에만 됩니다(<a href="https://www.law.go.kr/법령/개인정보보호법/제24조의2" rel="noopener" target="_blank">개인정보 보호법 제24조의2</a>). 급여나 프리랜서 대금에서 세금을 떼어 신고할 때가 그렇습니다. 회원이나 손님의 동의를 받아도 안 되니, 나이가 필요하면 생년월일만 받으세요.'],
];
const PAID = [
  ['쓰시는 명단에 번호 검사와 중복 표시 넣기', EXCEL_PRICE],
  ['지급 내역에서 신고할 때 올릴 엑셀로 다달이 옮기기', LINKED_PRICE],
  ['여러 지점의 명단을 하나로 모으고 달라진 것 찾기', MERGED_PRICE],
];
const NEAR = [
  ['/guide/resident-number-looks-wrong', '맞는 주민등록번호인데 오류가 날 때'],
  ['/guide/check-id-numbers-in-excel', '엑셀에서 번호를 검사하는 식'],
  ['/korean-business-number', '사업자등록번호 하나만 보기'],
  ['/korean-rrn-validator', '주민등록번호 하나만 보기'],
];

const ticks = (list, more = '') => `<ul class="ticks${more}">${list.map(s => `<li>${s}</li>`).join('')}</ul>`;

export async function excelNumbers() {
  const [script, css] = await Promise.all([bundle('../ids/app.js'), bundle('../ids/ids.css')]);
  return shell({
    title: '사업자등록번호·주민등록번호 엑셀로 한꺼번에 검사 (오류 번호 찾기, 무료) | too-liz',
    desc: '거래처 명단이나 인건비 신고 명단 엑셀을 넣으면 사업자등록번호, 주민등록번호, 외국인등록번호, 법인등록번호를 줄마다 검사해서 다시 볼 줄을 알려 드립니다. 가입 없이 무료이고, 파일은 어디로도 올라가지 않습니다.',
    path: PATH,
    og: 'excel-numbers',
    current: 'files',
    jsonld: [crumbLd('번호 한꺼번에 검사하기', PATH), faqLd(FAQ)],
    script,
    body: `<style>${css}</style>
<section class="hero"><div class="wrap">
<div>
<h1><span class="cell">사업자·주민등록번호</span> <span class="out">엑셀째로 넣으면<br>잘못 적은 줄을 찾습니다</span></h1>
<p class="lead" style="margin-top:20px">거래처 명단의 사업자등록번호, 신고할 명단의 주민등록번호와 외국인등록번호를 엑셀째로 한 번에 검사합니다. 가입 없이 무료입니다.</p>
</div>
<div class="drop" id="drop">
<button class="btn" type="button" id="pick">엑셀 파일 고르기</button>
<input class="sr" type="file" id="file" tabindex="-1" aria-hidden="true">
<p class="on-pc">여기로 끌어다 놓으셔도 됩니다.</p>
<p class="on-phone">카톡으로 받으신 파일은 먼저 휴대폰에 저장한 다음 고르세요.</p>
<p><b>파일은 어디로도 올라가지 않습니다.</b> 이 화면 안에서만 읽습니다.</p>
<button type="button" id="paste">번호를 복사해 붙여 넣기</button>
<button type="button" id="try" data-files="${esc(JSON.stringify(SAMPLE))}">파일이 없으면 본보기로 해 보기</button>
<p id="said" role="status"></p>
<noscript><p>자바스크립트를 켜야 파일을 볼 수 있습니다.</p></noscript>
</div>
</div></section>

<section class="sec" id="result" hidden></section>
${template()}
<section class="sec desk"><div class="wrap">
<h2>번호마다 이런 것을 봅니다</h2>
<ul class="s-versus k-looks">${LOOKS.map(([name, how]) => `<li><h3>${esc(name)}</h3><p>${esc(how)}</p></li>`).join('')}</ul>
</div></section>

<section class="sec"><div class="wrap two">
<div><h2>되는 것</h2>${ticks(DOES)}</div>
<div><h2>못 하는 것</h2>${ticks(NOT, ' no')}</div>
</div></section>

<section class="sec desk"><div class="wrap${BUSINESS ? ' two' : ''}">
${BUSINESS
  ? `<div><h2>달마다 하는 일이라면</h2><p>쓰시는 엑셀을 고쳐서 다달이 하시던 일을 줄여 드립니다. 이름과 번호는 <a href="/excel/mask">가린 파일</a>로 보내 주시면 됩니다.</p><ul class="ticks">${PAID.map(([name, price]) => `<li>${name}: ${won(price)}원부터</li>`).join('')}</ul><div class="go"><a class="btn" href="/custom/excel">엑셀 예시와 값 보기</a></div></div>
`
  : ''}<div><h3>함께 보실 것</h3><div class="links" style="grid-template-columns:1fr">${NEAR.map(([path, name]) => `<a href="${path}">${name}</a>`).join('')}</div><h3 style="margin-top:38px">다른 엑셀 도구</h3>${excelTools(PATH)}</div>
</div></section>

<section class="sec"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(FAQ)}
</div></section>`,
  });
}
