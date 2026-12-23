// 돈을 받고 맡는 일. config.mjs 의 BUSINESS 가 채워졌을 때만 만들어진다.
// 값이나 약속을 바꾸면 terms.mjs 와 메일 틀도 같이 바꾼다. check.mjs 가 서로 다른 곳을 찾아 준다.
import { existsSync, readFileSync } from 'node:fs';
import { BUSINESS, MAIL, PRICE } from './config.mjs';
import { crumbLd, esc, faq, faqLd, mailto, shell, who, won } from './lib.mjs';

// 눌러 보는 본보기 쪽. 그 쪽을 만드는 파일이 있을 때만 단추가 나온다.
const SAMPLE = existsSync(new URL('./phone/sample.mjs', import.meta.url)) ? '/custom/phone' : '';

// 돈을 받고 팔 때 법에 따라 모두 보여야 하는 것들. 하나라도 비어 있으면 사이트를 만들지 않고 멈춘다.
const NEED = {
  name: '상호',
  owner: '대표자',
  number: '사업자등록번호',
  address: '주소',
  phone: '전화',
  report: '통신판매업 신고번호나 신고 면제인 까닭',
  from: '약관을 시작하는 날',
  receipt: '세금계산서나 현금영수증을 받을 수 있는지 답하는 글',
};

// 이름, 값(부가세 포함), 값 뒤에 붙는 말, 설명
const PHONE = [
  ['서류 하나', PRICE, '', '견적서, 주문서, 작업 확인서처럼 종이 한 장에 들어가는 양식 하나입니다.'],
  ['같은 양식의 엑셀도 함께', PRICE + 30000, '', '서류 하나에 30,000원을 더한 값입니다.'],
];
export const EXCEL = [
  ['양식 하나', 30000, '부터', '견적서, 신청서, 작업 일지처럼 종이 한 장으로 뽑는 양식 하나입니다.'],
  ['서로 이어지는 시트', 55000, '부터', '날마다 적는 장, 뽑는 장, 모아 보는 장이 이어져서 한 번만 적으시면 됩니다. 엑셀에서는 이 장을 시트라고 부릅니다.'],
  ['파일 합치기, 맞춰 보기', 99000, '부터', '여러 파일을 하나로 합치거나, 우리 장부와 거래처 장부를 견주어 다른 곳을 찾아 주는 파일입니다.'],
];
const BIG = [
  ['여러 서류나 파일을 서로 잇는 일', 190000, '부터', `한 번 적은 것이 다른 서류에도 들어가게 만드는 일입니다. 양식을 보고 값을 먼저 말씀드립니다. 서로 잇지 않는 휴대폰 서류는 몇 개든 하나에 ${won(PRICE)}원씩입니다.`],
];

// 메일에 적어 달라고 하는 다섯. 화면과 메일 틀이 같은 글을 쓴다.
// 다섯째는 양식을 나라 밖으로 보내도 되는지 묻는 것이다. 답이 있는 메일만 AI 도구에 넣는다.
const ASK = [
  ['양식 사진이나 파일', '메일의 클립이나 사진 모양을 누르면 붙습니다'],
  ['쓸 때마다 바뀌는 칸', '예: 날짜, 이름, 품목, 수량'],
  ['누가 어디서 쓰는지', '예: 저 혼자 갤럭시 휴대폰으로'],
  ['언제까지 필요한지', '예: 다음 주 금요일'],
  ['양식을 AI 도구(미국 회사 Anthropic)에 넣는 데 동의하는지', '예: 동의합니다'],
];
const TEMPLATE = `다섯 가지를 짧게 적어 주세요.

${ASK.map(([q, a], i) => `${i + 1}. ${q} (${a})\n\n`).join('')}보내시는 분 이름이나 상호:

손님 이름, 전화번호, 주소, 주민등록번호는 가려 주세요. 엑셀 파일이면 지어낸 것으로 바꿔 주세요. 5번 설명: too-liz.com/custom#ai
`;

// 나라 밖으로 보내는 데 동의를 받을 때 알릴 것(개인정보 보호법 제28조의8 제2항). 처리방침의 Anthropic 자리, 메일 틀의 '동의를 받을 때'와 같아야 한다
const ABROAD = [
  ['받는 곳', 'Anthropic PBC, privacy@anthropic.com'],
  ['나가는 것', '보내신 메일과 양식입니다. 이름이나 상호, 메일 주소, 적으신 글이 들어 있고, 양식에 찍힌 상호, 대표자 이름, 주소, 전화번호, 계좌번호도 함께 갑니다. 손님 이름, 전화번호, 주소, 주민등록번호는 지우고 넣습니다.'],
  ['나라와 때', '미국입니다. 양식을 살펴볼 때와 만들 때 인터넷으로 보냅니다.'],
  ['쓰는 일', '양식을 읽고, 답장과 서류, 파일을 만드는 일입니다.'],
  ['기간', '일이 끝나고 30일 뒤에 저희가 지웁니다. 그 회사 서버에서 없어지는 데 30일까지 더 걸릴 수 있습니다. 그 회사의 안전 규칙에 걸린 내용은 더 오래 남거나, 그 회사가 AI를 고치는 데 쓸 수 있습니다.'],
];

// 떡집 주문서 전과 후. 두 그림이 assets/img 에 모두 있을 때만 그 구역이 나온다.
const PICS = [
  ['order-before.png', '합계를 손으로 더한 떡집 주문서', '<b>전</b> 합계를 손으로 더하던 주문서입니다. 298,000원으로 적혀 3,000원이 모자랍니다.'],
  ['order-after.png', '칸만 적어서 나온 떡집 주문서', '<b>후</b> 칸만 적어서 나온 같은 모양의 주문서입니다. 합계가 301,000원으로 맞게 나옵니다.'],
];

const FAQ = [
  ['카카오톡이나 문자로 보내도 되나요?', '양식은 지금 메일로만 받습니다. 사진과 값, 약속이 글로 남아서 나중에 다시 보실 수 있습니다.'],
  ['사진이나 손님 서명 칸도 되나요?', '필요한 칸을 메일에 적어 주세요. 되는지 답장으로 알려 드립니다.'],
  ['보낸 양식은 어떻게 되나요?', '맡기신 일에만 씁니다. 손님 이름, 전화번호, 주소, 주민등록번호가 남아 있으면 저희가 먼저 지웁니다. 그다음에, 동의하신 것만 AI 도구(미국 회사 Anthropic)에 넣어 만듭니다. 일이 끝나고 30일 뒤에 양식을 지웁니다. 다른 곳에 보여 주거나 견본으로 쓰지 않습니다. 자세한 것은 <a href="/privacy">개인정보처리방침</a>에 있습니다.'],
  ['휴대폰에 적은 내용은 어디에 남나요?', '쓰시는 휴대폰 안에만 남습니다. 저희에게 오지 않고, 인터넷 주소를 아는 다른 사람에게도 보이지 않습니다. 휴대폰을 바꾸거나 인터넷 기록을 지우면 없어질 수 있습니다. 아이폰은 한동안 열지 않기만 해도 없어질 수 있습니다. 나온 서류는 그림이나 PDF로 저장해 두세요.'],
  ['휴대폰 서류는 언제까지 열리나요?', '적어도 1년 동안 열립니다. 그동안 더 내실 돈은 없습니다. 그만둘 때는 한 달 전에 메일로 알려 드립니다. 저장해 두신 그림과 PDF는 그 뒤에도 그대로 쓰실 수 있습니다.'],
  ['어떤 컴퓨터와 휴대폰에서 되나요?', '엑셀은 컴퓨터의 엑셀 2010 이상에서 쓰도록 만듭니다. 휴대폰 서류가 쓰시는 휴대폰에서 되는지는 답장으로 알려 드립니다. 아이폰인지 갤럭시인지 메일에 함께 적어 주세요.'],
  ['돈은 어떻게 내나요?', '만든 화면을 먼저 보시고, 마음에 들면 계좌로 보내시면 됩니다. 계좌번호는 그때 메일로 보내 드리는 주문 확인서에 있습니다. 값과 약속도 거기에 적혀 있습니다. 지금은 계좌이체로만 받습니다.'],
  ['세금계산서나 현금영수증을 받을 수 있나요?', esc(BUSINESS?.receipt)],
  ['환불은 어떻게 되나요?', '받으신 날부터 7일 안에는 까닭을 묻지 않고 돈을 돌려 드립니다. 7일이 지났어도 약속과 다르면 취소하실 수 있습니다. 받으신 날부터 3개월 안, 그 사실을 아신 날부터 30일 안에 취소하시면 됩니다. 취소한다고 메일로 보내시면 됩니다. 돈은 취소하신 날부터 3영업일 안에 돌려 드립니다. 돈을 돌려 드리면 휴대폰 서류는 더 열리지 않습니다. 엑셀 파일은 지우고 더 쓰지 말아 주세요. 자세한 것은 <a href="/terms">이용약관</a>에 있습니다.'],
  ['직원과 함께 쓰거나 고쳐 써도 되나요?', '네. 만든 파일은 가게나 회사 안에서 마음대로 고치고 복사해 쓰셔도 됩니다. 휴대폰 서류는 직원에게 인터넷 주소를 알려 주시면 됩니다. 다만 적은 내용은 저마다의 휴대폰에만 남습니다. 직원이 적은 것을 사장님 휴대폰에서 함께 볼 수는 없습니다. 다른 곳에 파는 것은 안 됩니다. 보내 주신 양식의 권리는 맡기신 분에게 있습니다.'],
  ['누가 만드나요?', 'AI 도구로 만들고, 운영자가 확인한 뒤에 보내 드립니다.'],
];

const price = ([, n, from]) => `${won(n)}원${from}`;
// 줄 번호는 세 표를 이어서 붙인다. 물어보실 때 '4번이요' 하고 말하실 수 있다.
const rows = (list, before) => `<ul class="rows" style="counter-reset:n ${before}">${list.map(x => `<li><div class="row"><div><h3>${esc(x[0])}</h3><p>${esc(x[3])}</p></div><p class="price num"><b>${price(x).replace('원부', '원<wbr>부')}</b></p></div></li>`).join('')}</ul>`;
export const ask = label => `<a class="btn" href="${mailto('쓰던 양식을 보냅니다', TEMPLATE)}">${label}</a>`;
const sample = SAMPLE ? `<a class="btn line" href="${SAMPLE}">휴대폰 서류 눌러 보기</a>` : '';

function pics() {
  const file = name => new URL(`./assets/img/${name}`, import.meta.url);
  if (!PICS.every(([name]) => existsSync(file(name)))) {
    return '';
  }
  // 그림의 너비와 높이는 PNG 파일 머리에서 읽는다
  const figure = ([name, alt, cap]) => {
    const b = readFileSync(file(name));
    return `<figure><figcaption style="margin:0 0 10px">${cap}</figcaption><a class="shot" href="/s/img/${name}"><img src="/s/img/${name}" width="${b.readUInt32BE(16)}" height="${b.readUInt32BE(20)}" alt="${esc(alt)}" loading="lazy"></a></figure>`;
  };
  return `<section class="sec"><div class="wrap">
<h2>이렇게 나옵니다</h2>
<p>지어낸 떡집 주문서입니다. 가게와 이름, 금액은 실제가 아닙니다. 그림을 누르면 크게 보입니다.</p>
<div class="pics" style="align-items:end">${PICS.map(figure).join('')}</div>
</div></section>`;
}

export function custom() {
  const b = BUSINESS;
  const empty = Object.keys(NEED).filter(key => !b[key]).map(key => `${NEED[key]}(${key})`);
  if (empty.length) {
    throw new Error(`pages/config.mjs 의 BUSINESS 에 빠진 것이 있습니다: ${empty.join(', ')}`);
  }
  return shell({
    title: '쓰던 종이 양식을 휴대폰이나 엑셀로 쓰게 해 드립니다 | too-liz',
    desc: `쓰던 양식을 사진으로 보내 주세요. 휴대폰 서류 하나에 ${price(PHONE[0])}, 엑셀은 ${price(EXCEL[0])}이고 칸과 계산이 많으면 더해집니다. 만든 화면을 먼저 보고 정하시면 됩니다.`,
    path: '/custom',
    og: 'custom',
    current: 'custom',
    jsonld: [crumbLd('맞춤 제작', '/custom'), faqLd(FAQ)],
    body: `<section class="hero"><div class="wrap">
<div>
<h1><span class="cell">쓰던 종이 양식</span> <span class="out">휴대폰이나 엑셀로<br>쓰게 해 드립니다</span></h1>
<p class="lead" style="margin-top:20px">견적서, 작업 확인서, 주문서를 찍어서 메일로 보내 주세요. 모양은 되도록 그대로 두고, 칸만 적으면 되게 만들어 드립니다.</p>
</div>
<div class="get" style="margin-top:0">
<div class="links" style="margin-top:0;grid-template-columns:1fr">
<a href="#phone" style="flex-wrap:wrap"><span>휴대폰에서 쓰는 서류</span><b class="num" style="margin-left:auto">${price(PHONE[0])}</b></a>
<a href="#excel" style="flex-wrap:wrap"><span>컴퓨터에서 쓰는 엑셀</span><b class="num" style="margin-left:auto">${price(EXCEL[0])}</b></a>
</div>
${ask('양식 보내고 값 물어보기')}
${sample}
<p>부가세가 들어 있고, 한 번만 내시는 값입니다. 달마다 내는 돈은 없습니다. 엑셀은 칸과 계산이 많으면 돈이 더해집니다. 양식마다 달라서 한 값으로 적지 못합니다. 양식을 보고 정한 값을 먼저 알려 드립니다. 돈은 만든 화면을 보시고 마음에 들 때만 내시면 됩니다.</p>
</div>
</div></section>

${pics()}

<section class="sec desk"><div class="wrap">
<div class="two">
<div id="phone" style="scroll-margin-top:24px"><h2>휴대폰에서 쓰는 서류</h2>
<p>일하는 곳에서 바로 적어 보내실 때 좋습니다. 누르면 바로 열리는 인터넷 주소를 하나 보내 드립니다. 맡기신 분께만 알려 드립니다. 열어서 칸만 채우면, 쓰던 양식의 모양을 되도록 그대로 살린 서류가 그림과 PDF로 나옵니다. 카카오톡이나 문자로 손님께 보내시면 됩니다.</p>
<ul class="ticks"><li>앱을 깔거나 가입하지 않습니다.</li><li>적은 내용은 쓰시는 휴대폰 안에만 남습니다.</li>${SAMPLE ? `<li><a href="${SAMPLE}">본보기를 먼저 눌러 보실 수 있습니다.</a></li>` : ''}</ul>
${rows(PHONE, 0)}</div>
<div id="excel" style="scroll-margin-top:24px"><h2>컴퓨터에서 쓰는 엑셀</h2>
<p>사무실에서 적고 뽑으실 때 좋습니다. 종이 양식도, 지금 쓰시는 엑셀도 됩니다. 모양은 되도록 그대로 두고, 노란 칸만 적으면 나머지가 채워지는 파일로 만들어 드립니다.</p>
${rows(EXCEL, PHONE.length)}
<div class="links" style="margin-top:20px;grid-template-columns:1fr"><a href="/custom/excel">만들어 본 엑셀 예시 세 가지 보기</a><a href="/#files">무료 엑셀 먼저 써 보기</a></div></div>
</div>
<div style="margin-top:44px">${rows(BIG, PHONE.length + EXCEL.length)}
<p style="margin-top:22px;max-width:42em">모두 부가세가 들어 있고, 한 번만 내시는 값입니다. '부터'라고 적은 값에는 칸과 계산이 많을 때 더해지는 돈이 들어 있지 않습니다. 양식마다 칸 수와 계산이 달라서 한 값으로 적지 못합니다. 만들기 전에 정한 값을 답장으로 알려 드립니다. 그 밖에 더 내실 돈은 없습니다.</p></div>
</div></section>

<section class="sec"><div class="wrap two">
<div><h2>순서</h2><ol class="steps">
<li><span>양식 사진이나 파일을 메일로 보냅니다.</span></li>
<li><span>되는 일, 값, 걸리는 날을 답장으로 받습니다.</span></li>
<li><span>만들어 달라고 답장하고, 만든 화면을 사진으로 먼저 봅니다. 고칠 곳이 있으면 말씀해 주세요. 여기까지는 돈이 들지 않습니다.</span></li>
<li><span>마음에 들면 주문 확인서를 메일로 받습니다. 읽어 보고, 거기 적힌 계좌로 돈을 보냅니다. 마음에 들지 않으면 돈을 내지 않고 그만두셔도 됩니다.</span></li>
<li><span>입금하신 날부터 3영업일 안에 엑셀 파일이나 인터넷 주소를 메일로 받습니다. 영업일은 토요일, 일요일, 공휴일을 뺀 날입니다.</span></li>
</ol></div>
<div><h2>약속</h2><ul class="ticks">
<li>받으신 날부터 <b>7일 안에는 까닭을 묻지 않고</b> 돈을 돌려 드립니다.</li>
<li>받으신 날부터 <b>3개월 안에</b> 약속한 대로 되지 않는 곳은 <b>돈을 더 받지 않고</b> 고칩니다.</li>
<li>휴대폰 서류는 <b>적어도 1년</b> 동안 열립니다. 그만둘 때는 한 달 전에 메일로 알려 드립니다.</li>
<li>보내신 양식은 일이 끝나고 <b>30일 뒤에</b> 지웁니다. 다른 곳에 보여 주거나 견본으로 쓰지 않습니다.</li>
</ul>
<h3 style="margin-top:38px">안 되는 일</h3><ul class="ticks no">
<li>홈택스나 은행에 들어가 저절로 가져오는 일</li>
<li>여러 사람이 같은 자료를 함께 보는 일</li>
<li>세금 신고를 대신하는 일</li>
</ul></div>
</div></section>

<section class="sec desk"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(FAQ)}
</div></section>

<section class="sec"><div class="wrap two">
<div><h2>다섯 가지만 적어 주세요</h2>
<p>짧게 적으셔도 됩니다. 적지 않은 빈 양식을 찍어 보내시면 가장 좋습니다.</p>
<p style="margin-top:10px">적힌 종이면 손님 이름, 전화번호, 주소, 주민등록번호를 다른 종이로 덮고 찍어 주세요. 엑셀 파일이면 지어낸 것으로 바꿔 주세요. 그래도 남아 있으면 저희가 먼저 지웁니다. 지우기 어려우면 다시 보내 달라고 말씀드립니다.</p>
<p style="margin-top:10px">5번은 양식이 나라 밖으로 나가서 여쭙는 것입니다. <a href="#ai">무엇이 어디로 나가는지</a> 보고 적어 주세요.</p>
<div class="go">${ask('메일 쓰기')}</div>
<p style="margin-top:16px">단추를 눌러도 메일이 열리지 않으면 이 메일 주소로 보내 주세요. 주소를 꾹 누르고 복사를 고르시면 됩니다.<br><b style="user-select:all;-webkit-user-select:all">${esc(MAIL)}</b></p></div>
<div><ol class="steps" style="margin-top:0">${ASK.map(([q, a]) => `<li><span><b>${esc(q)}</b><br>${esc(a)}</span></li>`).join('')}</ol></div>
</div></section>

<section class="sec desk" id="ai"><div class="wrap">
<h2>AI 도구에 넣는 것에 대한 동의</h2>
<p>양식은 AI 도구에 넣어 만듭니다. 미국 회사의 도구라서 보내신 것이 나라 밖으로 나갑니다. 메일에 동의한다고 적어 주시면 그때 넣습니다.</p>
<dl class="io" style="max-width:720px;margin-top:22px;background:#fff;overflow-wrap:anywhere">${ABROAD.map(([k, v]) => `<dt class="to">${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
<p style="margin-top:16px;max-width:42em">동의하지 않으셔도 됩니다. 그때는 만들어 드릴 수 없고, 보내 주신 양식은 바로 지웁니다.</p>
</div></section>

<section class="sec" id="seller"><div class="wrap">
<h2>파는 사람</h2>
<dl class="io" style="max-width:640px;margin-top:22px;overflow-wrap:anywhere">${[['상호', esc(b.name)], ['대표자', who('owner')], ['사업자등록번호', esc(b.number)], ['통신판매업', esc(b.report)], ['주소', esc(b.address)], ['전화', who('phone')], ['이메일', `<a href="${mailto('맞춤 제작 문의')}">${esc(MAIL)}</a>`]].map(([k, v]) => `<dt class="to">${k}</dt><dd>${v}</dd>`).join('')}</dl>
<p style="margin-top:16px">맡기시기 전에 <a href="/terms">이용약관</a>과 <a href="/privacy">개인정보처리방침</a>을 볼 수 있습니다.</p>
</div></section>`,
  });
}
