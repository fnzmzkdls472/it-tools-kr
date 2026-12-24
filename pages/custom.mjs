// 돈을 받고 맡는 일. config.mjs 의 BUSINESS 가 채워졌을 때만 만들어진다.
// 값이나 약속을 바꾸면 terms.mjs 와 메일 틀도 같이 바꾼다. check.mjs 가 서로 다른 곳을 찾아 준다.
import { existsSync, readFileSync } from 'node:fs';
import { askForm } from './ask/ask.mjs';
import { BUSINESS, EXCEL_PRICE, LINKED_PRICE, MAIL, MERGED_PRICE, PRICE } from './config.mjs';
import { crumbLd, esc, faq, faqLd, mailto, shell, who, won } from './lib.mjs';

// 눌러 보는 본보기 쪽. 그 쪽을 만드는 파일이 있을 때만 단추가 나온다.
const SAMPLE = existsSync(new URL('./phone/sample.mjs', import.meta.url)) ? '/custom/phone' : '';
const SIGN = '/custom/sign'; // 손님에게 건네 서명까지 받는 본보기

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
  ['서류 하나', PRICE, '', '견적서, 주문서, 접수증, 작업 확인서, 서명받는 동의서처럼 종이 한 장에 들어가는 양식 하나입니다.'],
  ['같은 양식의 엑셀도 함께', PRICE + 30000, '', '서류 하나에 30,000원을 더한 값입니다.'],
];
export const EXCEL = [
  ['양식 하나', EXCEL_PRICE, '부터', '견적서, 신청서, 작업 일지처럼 종이 한 장으로 뽑는 양식 하나입니다.'],
  ['서로 이어지는 시트', LINKED_PRICE, '부터', '날마다 적는 장, 뽑는 장, 모아 보는 장이 이어져서 한 번만 적으시면 됩니다. 엑셀에서는 이 장을 시트라고 부릅니다.'],
  ['파일 합치기, 맞춰 보기', MERGED_PRICE, '부터', '여러 파일을 하나로 합치거나, 우리 장부와 거래처 장부를 견주어 다른 곳을 찾아 주는 파일입니다.'],
];
const BIG = [
  ['여러 서류나 파일을 서로 잇는 일', 190000, '부터', `한 번 적은 것이 다른 서류에도 들어가게 만드는 일입니다. 양식을 보고 값을 먼저 말씀드립니다. 서로 잇지 않는 휴대폰 서류는 몇 개든 하나에 ${won(PRICE)}원씩입니다.`],
];

// 떡집 주문서 전과 후. 두 그림이 assets/img 에 모두 있을 때만 그 구역이 나온다.
const PICS = [
  ['order-before.png', '합계를 손으로 더한 떡집 주문서', '<b>전</b> 합계를 손으로 더하던 주문서입니다. 298,000원으로 적혀 3,000원이 모자랍니다.'],
  ['order-after.png', '칸만 적어서 나온 떡집 주문서', '<b>후</b> 칸만 적어서 나온 같은 모양의 주문서입니다. 합계가 301,000원으로 맞게 나옵니다.'],
];

const FAQ = [
  ['카카오톡이나 문자로 보내도 되나요?', '양식은 이 화면의 보내는 칸이나 메일로 받습니다. 답은 문자와 메일 가운데 고르신 곳으로 알려 드립니다. 보내신 것과 답이 한곳에 남아서 다시 보실 수 있습니다.'],
  ['양식지(NCR지)를 다시 찍는 것보다 싼가요?', '조금만 쓰시면 양식지가 더 쌉니다. 10권에 2만 원대부터 맞출 수 있습니다. 휴대폰 서류는 다시 맞출 일이 없고, 합계가 저절로 나오고, 손님에게 카카오톡이나 문자로 바로 보냅니다. <a href="/guide/ncr-forms-or-phone">양식지와 휴대폰을 견준 글</a>을 먼저 보셔도 좋습니다.'],
  ['사진이나 손님 서명 칸도 되나요?', '네. 휴대폰 서류에는 사진을 넣는 칸과 손가락으로 서명하는 칸을 만들 수 있습니다. 서명한 서류는 그림과 PDF로 나옵니다. 손님에게 휴대폰이나 태블릿을 건네 적게 하는 것은 <a href="/custom/sign">회원가입서 본보기</a>에서 해 보실 수 있습니다. 누가 서명했는지 확인해 주지는 않으니, 앞에 계신 분께 직접 받으세요.'],
  ['보낸 양식은 어떻게 되나요?', '맡기신 일에만 씁니다. 손님 이름, 전화번호, 주소, 주민등록번호가 남아 있으면 저희가 먼저 지웁니다. 그다음에, 동의하신 것만 AI 도구(미국 회사 Anthropic)에 넣어 만듭니다. 일이 끝나고 30일 뒤에 양식을 지웁니다. 그 전에 신청 확인 화면에서 직접 지우실 수도 있습니다. 다른 곳에 보여 주거나 견본으로 쓰지 않습니다. 자세한 것은 <a href="/privacy">개인정보처리방침</a>에 있습니다.'],
  ['휴대폰에 적은 내용은 어디에 남나요?', '쓰시는 휴대폰 안에만 남습니다. 저희에게 오지 않고, 인터넷 주소를 아는 다른 사람에게도 보이지 않습니다. 휴대폰을 바꾸거나 인터넷 기록을 지우면 없어질 수 있습니다. 아이폰은 한동안 열지 않기만 해도 없어질 수 있습니다. 나온 서류는 그림이나 PDF로 저장해 두세요.'],
  ['휴대폰 서류는 언제까지 열리나요?', '적어도 1년 동안 열립니다. 그동안 더 내실 돈은 없습니다. 그만둘 때는 한 달 전에 문자나 메일로 알려 드립니다. 저장해 두신 그림과 PDF는 그 뒤에도 그대로 쓰실 수 있습니다.'],
  ['어떤 컴퓨터와 휴대폰에서 되나요?', '엑셀은 컴퓨터의 엑셀 2010 이상에서 쓰도록 만듭니다. 휴대폰 서류가 쓰시는 휴대폰에서 되는지는 답으로 알려 드립니다. 아이폰인지 갤럭시인지 함께 적어 주세요.'],
  ['돈은 어떻게 내나요?', '만든 화면을 먼저 보시고, 마음에 들면 계좌로 보내시면 됩니다. 계좌번호는 그때 보내 드리는 주문 확인서에 있습니다. 값과 약속도 거기에 적혀 있습니다. 지금은 계좌이체로만 받습니다.'],
  ['세금계산서나 현금영수증을 받을 수 있나요?', esc(BUSINESS?.receipt)],
  ['환불은 어떻게 되나요?', '받으신 날부터 7일 안에는 까닭을 묻지 않고 돈을 돌려 드립니다. 7일이 지났어도 약속과 다르면 취소하실 수 있습니다. 받으신 날부터 3개월 안, 그 사실을 아신 날부터 30일 안에 취소하시면 됩니다. 취소한다고 신청 확인 화면이나 메일로 보내시면 됩니다. 돈은 취소하신 날부터 3영업일 안에 돌려 드립니다. 돈을 돌려 드리면 휴대폰 서류는 더 열리지 않습니다. 엑셀 파일은 지우고 더 쓰지 말아 주세요. 자세한 것은 <a href="/terms">이용약관</a>에 있습니다.'],
  ['직원과 함께 쓰거나 고쳐 써도 되나요?', '네. 만든 파일은 가게나 회사 안에서 마음대로 고치고 복사해 쓰셔도 됩니다. 휴대폰 서류는 직원에게 인터넷 주소를 알려 주시면 됩니다. 다만 적은 내용은 저마다의 휴대폰에만 남습니다. 직원이 적은 것을 사장님 휴대폰에서 함께 볼 수는 없습니다. 다른 곳에 파는 것은 안 됩니다. 보내 주신 양식의 권리는 맡기신 분에게 있습니다.'],
  ['누가 만드나요?', 'AI 도구로 만들고, 운영자가 확인한 뒤에 보내 드립니다.'],
];

const price = ([, n, from]) => `${won(n)}원${from}`;
// 줄 번호는 세 표를 이어서 붙인다. 물어보실 때 '4번이요' 하고 말하실 수 있다.
const rows = (list, before) => `<ul class="rows" style="counter-reset:n ${before}">${list.map(x => `<li><div class="row"><div><h3>${esc(x[0])}</h3><p>${esc(x[3])}</p></div><p class="price num"><b>${price(x).replace('원부', '원<wbr>부')}</b></p></div></li>`).join('')}</ul>`;
// 신청 칸(#ask)으로 내려간다. 이 단추가 있는 쪽에는 askSection 이 있어야 한다
export const ask = label => `<a class="btn" href="#ask">${label}</a>`;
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

// 신청 칸이 든 구역. 맞춤 제작 쪽과 엑셀 예시 쪽에 같은 것이 들어간다. more 는 왼쪽에 더 적을 글
export function askSection(form, more = '') {
  return `<section class="sec desk" id="ask"><div class="wrap two">
<div><h2>양식 보내고 값 물어보기</h2>
<p>사진 한 장이면 됩니다. 물어보시는 데는 돈이 들지 않습니다. 되는 일, 값, 걸리는 날을 늦어도 3영업일 안에 알려 드립니다. 영업일은 토요일, 일요일, 공휴일을 뺀 날입니다.</p>${more}</div>
<div>${form.html}</div>
</div></section>`;
}

export async function custom() {
  const b = BUSINESS;
  const empty = Object.keys(NEED).filter(key => !b[key]).map(key => `${NEED[key]}(${key})`);
  if (empty.length) {
    throw new Error(`pages/config.mjs 의 BUSINESS 에 빠진 것이 있습니다: ${empty.join(', ')}`);
  }
  const form = await askForm();
  return shell({
    title: '쓰던 종이 양식을 휴대폰이나 엑셀로 쓰게 해 드립니다 | too-liz',
    desc: `쓰던 양식을 사진으로 보내 주세요. 휴대폰 서류 하나에 ${price(PHONE[0])}, 엑셀은 ${price(EXCEL[0])}이고 칸과 계산이 많으면 더해집니다. 만든 화면을 먼저 보고 정하시면 됩니다.`,
    path: '/custom',
    og: 'custom',
    current: 'custom',
    jsonld: [crumbLd('맞춤 제작', '/custom'), faqLd(FAQ)],
    script: form.script,
    body: `<section class="hero"><div class="wrap">
<div>
<h1><span class="cell">쓰던 종이 양식</span> <span class="out">휴대폰이나 엑셀로<br>쓰게 해 드립니다</span></h1>
<p class="lead" style="margin-top:20px">견적서, 주문서, 접수증, 작업 확인서, 동의서나 회원가입서를 찍어서 보내 주세요. 모양은 되도록 그대로 두고, 칸만 적으면 되게 만들어 드립니다.</p>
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
<ul class="ticks"><li>앱을 깔거나 가입하지 않습니다.</li><li>적은 내용은 쓰시는 휴대폰 안에만 남습니다.</li>${SAMPLE ? `<li><a href="${SAMPLE}">떡집 주문서</a>와 <a href="${SIGN}">손님이 서명하는 회원가입서</a>를 본보기로 먼저 눌러 보실 수 있습니다.</li>` : ''}</ul>
${rows(PHONE, 0)}</div>
<div id="excel" style="scroll-margin-top:24px"><h2>컴퓨터에서 쓰는 엑셀</h2>
<p>사무실에서 적고 뽑으실 때 좋습니다. 종이 양식도, 지금 쓰시는 엑셀도 됩니다. 모양은 되도록 그대로 두고, 노란 칸만 적으면 나머지가 채워지는 파일로 만들어 드립니다.</p>
${rows(EXCEL, PHONE.length)}
<div class="links" style="margin-top:20px;grid-template-columns:1fr"><a href="/custom/excel">만들어 본 엑셀 예시 세 가지 보기</a><a href="/#files">무료 엑셀 먼저 써 보기</a></div></div>
</div>
<div style="margin-top:44px">${rows(BIG, PHONE.length + EXCEL.length)}
<p style="margin-top:22px;max-width:42em">모두 부가세가 들어 있고, 한 번만 내시는 값입니다. '부터'라고 적은 값에는 칸과 계산이 많을 때 더해지는 돈이 들어 있지 않습니다. 양식마다 칸 수와 계산이 달라서 한 값으로 적지 못합니다. 만들기 전에 정한 값을 먼저 알려 드립니다. 그 밖에 더 내실 돈은 없습니다.</p></div>
</div></section>

<section class="sec"><div class="wrap two">
<div><h2>순서</h2><ol class="steps">
<li><span><a href="#ask">아래의 보내는 칸</a>에 양식 사진이나 파일을 올립니다.</span></li>
<li><span>되는 일, 값, 걸리는 날을 문자나 메일로 받습니다. 늦어도 3영업일 안에 답을 드립니다.</span></li>
<li><span>만들어 달라고 답하고, 만든 화면을 사진으로 먼저 봅니다. 고칠 곳이 있으면 말씀해 주세요. 여기까지는 돈이 들지 않습니다.</span></li>
<li><span>마음에 들면 주문 확인서를 받습니다. 읽어 보고, 거기 적힌 계좌로 돈을 보냅니다. 마음에 들지 않으면 돈을 내지 않고 그만두셔도 됩니다.</span></li>
<li><span>입금하신 날부터 3영업일 안에 엑셀 파일이나 인터넷 주소를 받습니다. 영업일은 토요일, 일요일, 공휴일을 뺀 날입니다.</span></li>
</ol></div>
<div><h2>약속</h2><ul class="ticks">
<li>받으신 날부터 <b>7일 안에는 까닭을 묻지 않고</b> 돈을 돌려 드립니다.</li>
<li>받으신 날부터 <b>3개월 안에</b> 약속한 대로 되지 않는 곳은 <b>돈을 더 받지 않고</b> 고칩니다.</li>
<li>휴대폰 서류는 <b>적어도 1년</b> 동안 열립니다. 그만둘 때는 한 달 전에 문자나 메일로 알려 드립니다.</li>
<li>보내신 양식은 일이 끝나고 <b>30일 뒤에</b> 지웁니다. 다른 곳에 보여 주거나 견본으로 쓰지 않습니다.</li>
</ul>
<h3 style="margin-top:38px">안 되는 일</h3><ul class="ticks no">
<li>홈택스나 은행에 들어가 저절로 가져오는 일</li>
<li>여러 사람이 같은 자료를 함께 보는 일</li>
<li>세금 신고를 대신하는 일</li>
</ul></div>
</div></section>

${askSection(form)}

<section class="sec"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(FAQ)}
</div></section>

<section class="sec desk" id="seller"><div class="wrap">
<h2>파는 사람</h2>
<dl class="io" style="max-width:640px;margin-top:22px;background:#fff;overflow-wrap:anywhere">${[['상호', esc(b.name)], ['대표자', who('owner')], ['사업자등록번호', esc(b.number)], ['통신판매업', esc(b.report)], ['주소', esc(b.address)], ['전화', who('phone')], ['이메일', `<a href="${mailto('맞춤 제작 문의')}">${esc(MAIL)}</a>`]].map(([k, v]) => `<dt class="to">${k}</dt><dd>${v}</dd>`).join('')}</dl>
<p style="margin-top:16px">맡기시기 전에 <a href="/terms">이용약관</a>과 <a href="/privacy">개인정보처리방침</a>을 볼 수 있습니다.</p>
</div></section>`,
  });
}
