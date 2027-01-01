// 주문 파일을 택배사 양식으로(/excel/orders), 송장번호 붙이기(/excel/tracking). 두 쪽이 도구 하나를 함께 쓴다. 파일은 쪽 안에서만 읽는다. 하는 일은 pages/ship 폴더에 있다
import { BUSINESS, LINKED_PRICE, MERGED_PRICE } from './config.mjs';
import { excelTools, onlineNote } from './excel-tools.mjs';
import { asset, crumbLd, esc, faq, faqLd, shell, won } from './lib.mjs';
import { bundle } from './phone/build.mjs';

export const ORDERS = '/excel/orders';
export const TRACKING = '/excel/tracking';
const MATCHING = '/guide/match-tracking-numbers-in-excel';
const BY_HAND = '/guide/order-file-to-courier-form';

const SMART = ['스마트스토어 주문.xlsx', 'orders-smart.xlsx', '1234'];
const COUPANG = ['쿠팡 주문.xlsx', 'orders-coupang.xlsx'];
const FORM = ['어제 올린 택배 양식.xlsx', 'courier-form.xlsx'];
const RESULT = ['택배사 접수 결과.xlsx', 'courier-result.xlsx'];

// 결과 아래에 붙는 것
function template() {
  return BUSINESS
    ? `<template id="fix"><div class="fixit"><h3>공급처마다 나누거나 정산까지 하려면</h3>
<p>주문을 붙여 넣으면 공급처별 발주서와 하루 정산표, 남은 재고까지 나오는 엑셀을 만들어 드립니다. ${won(LINKED_PRICE)}원부터이고, 되는지와 값을 먼저 알려 드립니다.</p>
<a class="btn" href="/custom/excel#ask">어떤 엑셀이 필요한지 적기</a></div></template>`
    : '';
}

const LOCAL = '아니요. 파일을 읽고 채우는 일은 모두 이 화면 안에서 합니다. 이 쪽을 연 다음에 인터넷을 끊고 하셔도 됩니다. 비밀번호도 이 화면을 닫으면 사라집니다.';
const SAFE = '손님의 이름과 주소가 든 파일이니, 여기서 받은 파일은 다 올린 다음 지우세요. 비밀번호가 걸려 있던 파일도 여기서 받은 것은 비밀번호 없이 열립니다.';
const PHONE = '네. 쇼핑몰에서 받은 파일이 휴대폰에 있으면 됩니다. 만든 파일은 저장하거나 카카오톡으로 컴퓨터에 보내세요.';
const WHERE = ['어느 쇼핑몰 파일이 되나요?', '쇼핑몰을 가리지 않습니다. 파일의 칸 이름을 보고 받는 분, 전화, 주소, 상품을 찾습니다. 스마트스토어, 쿠팡, 지마켓과 옥션, 11번가, 카페24 주문 파일에 쓰이는 칸 이름으로 맞춰 보았습니다. 못 알아본 칸이 있으면 그 자리에서 직접 고르시면 됩니다. .xlsx, 옛 엑셀 .xls, CSV를 읽습니다.'];

async function page({ path, og, name, title, desc, h1, lead, pick, samples, body, questions }) {
  const [script, css] = await Promise.all([bundle('../ship/app.js'), bundle('../ship/ship.css')]);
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
<input class="sr" type="file" id="file" multiple tabindex="-1" aria-hidden="true">
<p class="on-pc">여러 파일을 한꺼번에 여기로 끌어다 놓으셔도 됩니다.</p>
<p><b>파일은 어디로도 올라가지 않습니다.</b> 이 화면 안에서만 읽고, 원래 파일은 그대로 둡니다.</p>
<button type="button" id="try" data-files="${esc(JSON.stringify(samples.map(([shown, file, ...word]) => [shown, asset(`files/${file}`), ...word])))}">파일이 없으면 본보기로 해 보기</button>
<p id="said" role="status"></p>
<noscript><p>자바스크립트를 켜야 파일을 볼 수 있습니다.</p></noscript>
</div>
</div></section>

<section class="sec" id="result" hidden></section>
${template()}
${body}
<section class="sec desk"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(questions)}
</div></section>`,
  });
}
const ticks = (list, more = '') => `<ul class="ticks${more}">${list.map(s => `<li>${s}</li>`).join('')}</ul>`;
// [있는 것, 흔히 하는 대로, 여기서는]. before: 흔히 하는 것의 이름
function versus(before, rows) {
  return `<ul class="s-versus">${rows.map(([name, old, now]) => `<li><h3>${esc(name)}</h3><p><b>${before}</b>${esc(old)}</p><p><b>여기서는</b>${esc(now)}</p></li>`).join('')}</ul>`;
}
// 유료 쪽과 다른 도구. 두 쪽의 아래에 같은 모양으로 붙는다
function last(path) {
  return `<section class="sec">${onlineNote() && `<div class="wrap" style="margin-bottom:44px">${onlineNote()}</div>`}<div class="wrap${BUSINESS ? ' two' : ''}">
${BUSINESS
  ? `<div><h2>날마다 손으로 하는 일이 더 있다면</h2><p>공급처마다 나누어 보내는 발주서, 쇼핑몰마다 다른 수수료를 뺀 정산표, 주문이 들어올 때마다 줄어드는 재고표처럼 가게마다 다른 일은 엑셀로 만들어 드립니다. 서로 이어지는 시트는 ${won(LINKED_PRICE)}원부터, 여러 파일을 합치고 맞춰 보는 일은 ${won(MERGED_PRICE)}원부터입니다. 물어보시는 데는 돈이 들지 않습니다.</p><div class="go"><a class="btn" href="/custom/excel">엑셀 예시와 값 보기</a></div></div>
`
  : ''}<div><h3>다른 엑셀 도구</h3>${excelTools(path)}</div>
</div></section>
`;
}

// ---- 주문 파일을 택배사 양식으로. [손으로 옮길 때, 여기서는]
const SLIPS = [
  ['비밀번호가 걸린 주문 파일', '열어서 비밀번호를 없애고 다시 저장합니다', '비밀번호만 적으면 바로 읽습니다'],
  ['010으로 시작하는 전화번호', '붙여 넣다가 앞의 0이 사라지기도 합니다', '사라진 0을 채우고 010-0000-0000 모양으로 적습니다'],
  ['같은 분이 시킨 두 가지', '송장이 두 장 나와 운임을 두 번 내기 쉽습니다', '한 줄로 묶고 상품을 나란히 적습니다'],
  ['취소한 주문', '섞여 있는 줄 모르고 보내기 쉽습니다', '따로 빼 두고 몇 줄인지 알려 드립니다'],
  ['번지가 없는 주소', '반품으로 돌아온 다음에 압니다', '받기 전에 누구인지 알려 드립니다'],
];
const ORDER_DOES = [
  '쇼핑몰 여러 곳의 주문 파일을 한꺼번에 읽습니다. 칸 이름과 차례가 서로 달라도 됩니다.',
  '택배사 양식의 칸 이름을 보고 받는 분, 전화, 우편번호, 주소, 상품, 배송 메시지를 제 칸에 적습니다.',
  '지난번에 올린 파일을 양식으로 넣으면 보내는 분과 운임처럼 늘 같은 칸까지 따라 적습니다.',
  '상품 이름을 짧게 줄여 적고, 상품마다 몇 개를 포장할지 셉니다.',
  '양식과 줄인 이름은 이 브라우저에 남겨 두어 다음에는 주문 파일만 넣으면 됩니다.',
];
const ORDER_NOT = [
  '쇼핑몰이나 택배사 누리집에 들어가서 받고 올리는 일. 파일은 직접 받아서 넣고, 만든 파일을 직접 올리셔야 합니다.',
  '택배사가 정한 대로인지 확인하는 일. 처음 한 번은 두세 건만 올려 보세요.',
  '제주와 울릉도가 아닌 섬을 가려내는 일',
];
const ORDER_FAQ = [
  ['파일이 인터넷으로 올라가나요?', LOCAL],
  WHERE,
  ['택배사 양식은 어디서 구하나요?', '이미 쓰시던 파일이면 됩니다. 어제 택배사에 올린 파일을 그대로 넣으시는 것이 가장 좋습니다. 보내는 분과 운임, 상자 크기처럼 줄마다 똑같은 칸을 보고 따라 적습니다. 처음이면 택배사 프로그램에서 받은 빈 양식을 넣고, 보내는 분은 화면에서 한 번 적으세요.'],
  ['카톡이나 문자로 받은 주문은 어떻게 하나요?', '글로 받은 주문은 <a href="/phone/parcel-orders">카톡 주문을 택배 엑셀로</a>에 붙여 넣으세요. 이름, 전화, 주소, 상품을 나누어 적고, 여기에 넣은 택배사 양식을 그대로 씁니다.'],
  ['같은 분인데 두 줄로 나왔습니다', '이름과 주소, 전화가 조금 다르게 적히면 따로 두고 ‘같은 분일 수도 있습니다’에 적어 드립니다. 틀리게 묶는 것이 더 큰 일이라서 그렇습니다.'],
  ['묶지 않고 주문마다 한 줄로 받을 수 있나요?', '네. ‘같은 분, 같은 주소로 가는 주문은 한 줄로 묶기’의 표시를 빼면 됩니다. 다음에도 그대로 기억합니다.'],
  ['받은 파일을 그대로 두어도 되나요?', SAFE],
  ['휴대폰에서도 되나요?', PHONE],
];

export function excelOrders() {
  return page({
    path: ORDERS,
    og: 'excel-orders',
    name: '주문 파일을 택배사 양식으로 바꾸기',
    title: '쇼핑몰 주문 엑셀을 택배사 양식으로 바꾸기, 비밀번호 걸린 파일도 바로 | too-liz',
    desc: '스마트스토어, 쿠팡, 자사몰에서 받은 주문 엑셀을 택배사에 올리는 양식으로 옮겨 적습니다. 비밀번호가 걸린 파일도 바로 열고, 같은 분에게 가는 주문은 한 줄로 묶습니다. 무료이고, 파일은 어디로도 올라가지 않습니다.',
    h1: '<span class="cell">쇼핑몰 주문 파일</span> <span class="out">택배사 양식으로<br>옮겨 드립니다</span>',
    lead: '주문 엑셀과 택배사 양식을 함께 고르면 이름, 전화, 주소, 상품을 제 칸에 채운 파일을 만들어 드립니다. 쇼핑몰이 여러 곳이어도 됩니다. 무료입니다.',
    pick: '주문 파일과 택배사 양식 고르기',
    samples: [SMART, COUPANG, FORM],
    questions: ORDER_FAQ,
    body: `<section class="sec desk"><div class="wrap">
<h2>손으로 옮기면 이런 데서 틀립니다</h2>
${versus('손으로 옮기면', SLIPS)}
<div class="go"><a class="btn line" href="${BY_HAND}">엑셀 식으로 직접 옮기는 법 보기</a></div>
</div></section>

<section class="sec"><div class="wrap">
<h2>이렇게 하시면 됩니다</h2>
<ol class="steps">
<li><span><b>쇼핑몰에서 주문 파일을 받아 모두 고릅니다.</b> 받을 때 비밀번호를 정했으면 여기서 한 번만 적으세요.</span></li>
<li><span><b>택배사 양식을 함께 고릅니다.</b> 지난번에 택배사에 올린 파일이면 됩니다. 한 번 넣으면 다음부터는 안 넣으셔도 됩니다.</span></li>
<li><span><b>알려 드린 것을 보고 파일을 받습니다.</b> 전화번호가 이상한 분, 번지가 없는 주소, 같은 분일 수도 있는 주문이 있으면 먼저 보여 드립니다.</span></li>
<li><span><b>송장번호가 나오면 그 파일도 넣습니다.</b> 주문마다 번호를 붙여 쇼핑몰에 올릴 파일로 만들어 드립니다.</span></li>
</ol>
<div class="go"><a class="btn line" href="${TRACKING}">송장번호 붙이기</a></div>
</div></section>

<section class="sec desk"><div class="wrap two">
<div><h2>되는 것</h2>${ticks(ORDER_DOES)}</div>
<div><h2>못 하는 것</h2>${ticks(ORDER_NOT, ' no')}</div>
</div></section>

${last(ORDERS)}`,
  });
}

// ---- 송장번호 붙이기. [파일에 있는 것, VLOOKUP 으로 하면, 여기서는]
const MISSES = [
  ['이름이 같은 두 분', '두 분 모두 첫 번째 분의 번호가 붙습니다', '전화와 주소까지 보고, 그래도 모르면 물어봅니다'],
  ['010-0000-1111과 01000001111', '다른 글자라서 #N/A가 나옵니다', '같은 번호로 봅니다'],
  ['홍*동, 010-****-1111처럼 가린 것', '찾지 못합니다', '가리지 않은 글자와 주소로 견주어 봅니다'],
  ['한 분이 시킨 두 가지를 한 상자로', '주문번호로 찾으면 둘째 줄에서 #N/A가 나옵니다', '두 줄에 같은 번호를 적습니다'],
  ['숫자로 적힌 열두 자리 송장번호', '5.68012E+11처럼 보입니다', '글자로 적어 열두 자리가 그대로 보입니다'],
];
const TRACK_DOES = [
  '주문번호가 있으면 주문번호로, 없으면 이름과 전화, 주소를 견주어 찾습니다.',
  '받은 주문 파일의 송장번호 칸에 번호를 적습니다. 다른 칸과 모양은 건드리지 않습니다.',
  '상품주문번호가 있는 스마트스토어 주문이면 상품주문번호, 배송방법, 택배사, 송장번호 네 칸짜리 파일도 만듭니다.',
  '쇼핑몰에서 받은 빈 송장 양식을 함께 넣으면 그 모양대로 채웁니다.',
  '번호를 찾지 못한 주문과, 주문에 없는 송장을 따로 적어 드립니다.',
];
const TRACK_NOT = [
  '쇼핑몰에 들어가서 올리는 일. 올리기 전에 쇼핑몰의 양식과 칸 이름이 같은지 한 번 보세요.',
  '이름만 있고 전화도 주소도 없는 송장 파일을 저절로 붙이는 일. 이름이 맞는 분을 보여 드리니 한 번씩 눌러 주셔야 합니다.',
  '5.68E+11처럼 줄어든 채로 저장된 번호를 되살리는 일. 뒷자리가 파일에 남아 있지 않습니다.',
];
const TRACK_FAQ = [
  ['파일이 인터넷으로 올라가나요?', LOCAL],
  ['틀린 분에게 번호가 붙지는 않나요?', '조금이라도 헷갈리면 붙이지 않고 물어봅니다. 지어낸 주문 1만 3천여 줄을 송장 파일 일곱 가지 모양으로 시험했을 때 다른 분의 번호가 적힌 줄은 없었습니다. 그래도 올리기 전에 몇 줄은 직접 견주어 보세요.'],
  ['송장번호 파일은 어떤 것을 넣나요?', '택배사 프로그램에서 접수한 다음에 받는 엑셀 파일입니다. 송장번호와 받는 분 이름이 들어 있으면 되고, 전화나 주소, 주문번호까지 있으면 거의 저절로 붙습니다.'],
  WHERE,
  ['택배사 이름은 무엇이라고 적나요?', '쇼핑몰마다 정해 둔 이름이 있어서 그 이름과 똑같아야 올라갑니다. 쇼핑몰에서 받은 빈 양식이나 전에 올린 파일에 적힌 이름을 그대로 적으세요. 한 번 적으면 다음에도 그대로 들어갑니다.'],
  ['이미 번호가 적힌 주문은 어떻게 되나요?', '보낸 것으로 보고 따로 빼 둡니다. 번호를 바꿔 적으려면 ‘빼 둔 주문’에서 다시 넣으세요.'],
  ['받은 파일을 그대로 두어도 되나요?', SAFE],
  ['휴대폰에서도 되나요?', PHONE],
];

export function excelTracking() {
  return page({
    path: TRACKING,
    og: 'excel-tracking',
    name: '송장번호를 주문 파일에 붙이기',
    title: '송장번호를 쇼핑몰 주문 엑셀에 한꺼번에 붙이기, 일괄발송 파일 만들기 | too-liz',
    desc: '택배사에서 받은 송장번호를 쇼핑몰 주문 엑셀의 제 줄에 붙입니다. 주문번호, 이름, 전화, 주소를 견주고 헷갈리면 물어봅니다. 스마트스토어 일괄발송에 쓰는 네 칸짜리 파일도 만듭니다. 무료이고, 파일은 어디로도 올라가지 않습니다.',
    h1: '<span class="cell">택배사 송장번호</span> <span class="out">주문마다 제 줄에<br>붙여 드립니다</span>',
    lead: '쇼핑몰 주문 파일과 택배사에서 받은 송장번호 파일을 함께 고르면, 이름과 전화, 주소를 견주어 번호를 적은 파일을 만들어 드립니다. 헷갈리는 분은 물어봅니다. 무료입니다.',
    pick: '주문 파일과 송장번호 파일 고르기',
    samples: [SMART, COUPANG, RESULT],
    questions: TRACK_FAQ,
    body: `<section class="sec desk"><div class="wrap">
<h2>VLOOKUP으로 붙이면 이런 데서 어긋납니다</h2>
${versus('VLOOKUP으로 하면', MISSES)}
<div class="go"><a class="btn line" href="${MATCHING}">엑셀에서 직접 붙이는 법 보기</a></div>
</div></section>

<section class="sec"><div class="wrap two">
<div><h2>이렇게 붙입니다</h2>${ticks(TRACK_DOES)}</div>
<div><h2>못 하는 것</h2>${ticks(TRACK_NOT, ' no')}
<h3 style="margin-top:38px">아직 택배사에 올리기 전이라면</h3><p style="margin-top:8px">주문 파일을 택배사 양식으로 옮기는 것부터 하세요. 같은 도구에서 이어서 하실 수 있습니다.</p><div class="go"><a class="btn line" href="${ORDERS}">주문을 택배사 양식으로</a></div></div>
</div></section>

${last(TRACKING)}`,
  });
}
