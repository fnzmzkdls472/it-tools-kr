import { readFileSync } from 'node:fs';
import { CALCS } from './calcs.mjs';
import { FILES } from './files.mjs';
import { PHONES } from './phones.mjs';
import { GUIDES } from './guides.mjs';
import { COUNT, card } from './blanks.mjs';
import { BUSINESS, ON_SALE, SHELF, SITE } from './config.mjs';
import { dueTools, fixTools, payTools, sellTools } from './excel-tools.mjs';
import { OWN, asset, esc, faq, faqLd, guideLinks, shell, won } from './lib.mjs';

const D = JSON.parse(readFileSync(new URL('./demo.json', import.meta.url), 'utf-8'));
const SHOW = 6;
const app = readFileSync(new URL('./app.js', import.meta.url), 'utf-8');

function sheet() {
  const c = D.customers[0];
  const row = l => `<tr><td class="num">${l.d}</td><td>${esc(l.i)}</td><td class="r">${won(l.q)}</td><td class="r wide">${won(l.p)}</td><td class="r">${won(l.s)}</td><td class="r wide">${won(l.t)}</td></tr>`;
  const f = (k, t, last) => `<dt${last ? ' class="last"' : ''}>${t}</dt><dd${last ? ' class="last"' : ''} data-f="${k}">${won(c[k])}원</dd>`;
  return `<div class="demo">
<fieldset class="pick"><legend>거래처를 눌러 보세요</legend><div>${D.customers.map((x, i) => `<label><input type="radio" name="cust" value="${i}"${i ? '' : ' checked'}><span>${esc(x.name)}</span></label>`).join('')}</div></fieldset>
<div class="sheet" id="sheet" aria-live="polite">
<header><b>거래명세서</b></header>
<dl class="who"><dt>받는 곳</dt><dd data-f="name">${esc(c.name)} 귀하</dd><dt>기간</dt><dd class="num">${D.from} ~ ${D.to.slice(5)}</dd><dt>보내는 곳</dt><dd>${esc(D.me)}<span class="seal" aria-hidden="true">예시<br>도장</span></dd></dl>
<table><thead><tr><th>날짜</th><th>품목</th><th class="r">수량</th><th class="r wide">단가</th><th class="r">공급가액</th><th class="r wide">세액</th></tr></thead>
<tbody>${c.lines.slice(0, SHOW).map(row).join('')}<tr class="more"><td colspan="6">그 밖에 ${c.lines.length - SHOW}줄이 더 있습니다</td></tr></tbody></table>
<dl class="sum">${f('supply', '공급가액')}${f('tax', '세액')}${f('total', '이번 기간 합계')}${f('before', '이전 잔액')}${f('paid', '이번 기간 입금')}${f('due', '내실 금액', true)}</dl>
</div>
<p class="note">엑셀 파일에 들어 있는 예시와 같은 숫자입니다. 이름과 금액은 지어낸 것입니다.</p>
<script type="application/json" id="demo-data">${JSON.stringify({ show: SHOW, customers: D.customers }).replace(/</g, '\\u003c')}</script>
</div>`;
}

// 첫 화면이 길어서 계산기와 급여는 한참 내려가야 나온다. 철에 맞는 것 몇 개를 단추 바로 아래에 둔다. 철이 바뀌면 고친다
const QUICK = [
  ['/calc/part-time-pay', '알바 급여 계산'],
  ['/calc/vat', '부가세 계산'],
  ['/calc/withholding', '프리랜서 2.2%'],
  ['/calc/car-tax', '자동차세 연납'],
  ['/guide/part-time-contract', '근로계약서'],
  ['/guide/january-2027-changes', '1월에 바뀐 것'],
];
const quick = () => `<nav class="quick" aria-label="바로 가기"><b>바로 가기</b><div>${QUICK.map(([to, name]) => `<a href="${to}">${name}</a>`).join('')}</div></nav>`;

// 스레드, 인스타, 유튜브의 프로필 주소로 온 손님은 급여 글을 보고 온 분이 많다. 그때만 맨 위에 급여 도구 셋을 펴고, 검색으로 온 손님의 화면은 그대로 둔다.
// 어디서 왔는지는 이 화면에서만 보고 어디로도 보내지 않는다. 그리기 전에 정해야 화면이 밀리지 않아서 바로 뒤에 짧은 스크립트를 둔다
const CAME = [
  ['/calc/part-time-pay', '알바 급여 계산기', '요일과 시간만 적으면 한 달 급여'],
  ['/phone/payroll', '휴대폰 급여대장', SHELF ? '명세서까지 바로, 두 명까지 무료' : '명세서까지 휴대폰에서 바로'],
  ON_SALE.some(x => x.path === '/excel/staff-pay') ? ['/excel/staff-pay', '급여 엑셀 맛보기', '무료로 받아 먼저 열어 보세요'] : ['/excel/payroll', '급여대장 엑셀', '무료로 받아 컴퓨터에서'],
];
const SHOW_CAME = '{let h=\'\';try{h=new URL(document.referrer).hostname}catch(e){}if(/(^|\\.)(threads\\.(com|net)|instagram\\.com|youtube\\.com|youtu\\.be)$|^com\\.(instagram|google\\.android\\.youtube)/.test(h)||/Barcelona|Instagram/.test(navigator.userAgent)||/[?&]utm_source=(ig|instagram|threads|youtube)\\b/.test(location.search))document.querySelector(\'.came\').hidden=false}';
function came() {
  return `<nav class="came" aria-label="직원 급여 도구" hidden><b>직원 급여 때문에 오셨나요?</b>${CAME.map(([to, name, line]) => `<a href="${to}"><strong>${name}</strong><span>${line}</span></a>`).join('')}</nav>
<script>${SHOW_CAME}</script>`;
}

// 휴대폰 서류와 엑셀 목록의 한 줄
const row = go => f => `<li><a class="row" href="${f.path}"><div><h3>${esc(f.name)}</h3><p>${esc(f.line)}</p><span class="take">${go}</span></div><dl class="io"><dt class="in">적는 것</dt><dd class="in">${esc(f.input)}</dd><dt class="to">나오는 것</dt><dd class="to">${esc(f.output)}</dd></dl></a></li>`;

// 휴대폰 서류를 하는 일끼리 묶는다. 번호는 묶음이 바뀌어도 이어서 센다
function phones() {
  return [...new Set(PHONES.map(f => f.part))].map((part) => {
    const list = PHONES.filter(f => f.part === part);
    return `<h3 class="part">${esc(part)}</h3>
<ul class="rows brief" style="counter-reset:n ${PHONES.indexOf(list[0])}">${list.map(row('바로 쓰기')).join('')}</ul>`;
  }).join('\n');
}

const FAQ = [
  ['정말 무료인가요?', `네. 가게나 회사에서 쓰는 데 돈을 받지 않습니다. 회원 가입도 없습니다. 파일을 그대로 되파는 것만 하지 말아 주세요.${BUSINESS ? ` 돈을 받는 것은 쓰던 양식을 보내 주시면 만들어 드리는 <a href="/custom">맞춤 제작</a>${ON_SALE.length ? `과 ${ON_SALE.map(({ path, name, price }) => `<a href="${path}">${name}</a>(${won(price)}원)`).join(', ')} 파일` : ''}뿐입니다.${SHELF ? ' <a href="/phone/payroll">휴대폰 급여대장</a>은 한 달에 두 명까지 무료이고, 세 명부터는 급여 엑셀을 산 분이 씁니다.' : ''}` : ''}`],
  ['적은 내용이 이 사이트로 넘어오나요?', PHONES.length
    ? '아니요. 휴대폰에서 적은 것은 그 휴대폰에만 남습니다. 엑셀에 적은 것은 그 파일 안에만 있습니다.'
    : '아니요. 적은 내용은 그 파일 안에만 있습니다. 이 사이트로 오지 않습니다.'],
  ['매크로를 켜야 하나요?', '아니요. 어느 파일에도 매크로가 없습니다. 처음 열 때 맨 위에 노란 띠가 나오면 편집 사용을 누르세요. 그래야 적을 수 있습니다.'],
  ['거래명세서가 세금계산서를 대신하나요?', '아니요. 거래명세서는 무엇을 얼마에 보냈는지 적은 서류입니다. 세금계산서를 발행할 거래라면 따로 발행하세요. 홈택스에서 무료로 할 수 있습니다.'],
];

// 빈 양식은 업종이 다른 넷만 보이고, 나머지는 모음 쪽(/forms)으로 잇는다
const SHOWN = ['delivery', 'laundry', 'join', 'closed'];

// 맞춤 제작을 열었을 때만 나온다. 전과 후 그림은 맞춤 제작 쪽의 것을 작게 줄인 것이다
const PAPERS = [['order-before-small.png', '손으로 적던 떡집 주문서', '전'], ['order-after-small.png', '칸만 적어서 나온 떡집 주문서', '후']];
function own() {
  return `<section class="sec desk" id="own"><div class="wrap two">
<div><h2>쓰던 양식이 따로 있나요?</h2>
<p>${OWN}</p>
<p style="margin-top:10px">만든 화면을 먼저 보고 정하시면 됩니다.</p>
<div class="go"><a class="btn" href="/custom">값과 순서 보기</a><a class="btn line" href="/custom/phone">본보기 눌러 보기</a></div></div>
<div class="duo">${PAPERS.map(([file, alt, name]) => `<figure><a class="shot" href="/custom"><img src="${asset(`img/${file}`)}" width="420" height="594" alt="${alt}" loading="lazy"></a><figcaption><b>${name}</b></figcaption></figure>`).join('')}</div>
</div></section>
`;
}

// 돈을 받고 파는 엑셀. 파는 것만 나온다(config.mjs 의 ON_SALE). 그림은 소개 쪽의 대표 그림이다
const SELLS = {
  '/excel/staff-pay': ['paid-thumb.png', '주휴수당, 4대보험, 명세서까지'],
  '/excel/menu-cost': ['menu-main.png', '매장, 포장, 배달마다 남는 돈'],
  '/excel/trade-book': ['trade-main.png', '거래명세서, 못 받은 돈, 재고'],
  '/excel/shop-profit': ['shop-main.png', '수수료와 부가세까지 빼고 남은 돈'],
  '/excel/online-shop': ['online-main.png', '상품마다 남는 돈, 재고, 받을 정산'],
  '/excel/rent-book': ['rent-main.png', '호실마다 나눈 고지서, 밀린 돈'],
  '/excel/customer-book': ['customer-main.png', '남은 금액권과 횟수권, 다시 올 손님'],
  '/excel/site-book': ['site-main.png', '견적서, 쓴 돈, 덜 받은 돈, 남는 돈'],
};
function sells() {
  const one = ({ path, name, price }) => {
    const [file, line] = SELLS[path];
    return `<li><a href="${path}"><img src="${asset(`img/${file}`)}" width="400" height="300" alt="" loading="lazy"><b>${esc(name)}</b><span>${line}</span><strong>${won(price)}원</strong></a></li>`;
  };
  return `<section class="sec" id="sell"><div class="wrap">
<h2>계산까지 맡기는 엑셀</h2>
<p>무료 엑셀로 모자랄 때 쓰시는 파일입니다. 한 번만 내시고, 맛보기는 무료로 먼저 열어 보실 수 있습니다.</p>
<ul class="shelf sell">${ON_SALE.map(one).join('')}</ul>
</div></section>
`;
}

export function home() {
  return shell({
    title: '거래명세서, 견적서, 급여대장, 근무표, 장부 엑셀 양식 무료 다운로드',
    desc: '납품 내역만 적으면 월말 거래명세서가 나오는 무료 엑셀입니다. 견적서, 장부, 매출 마감표, 차량 운행기록부, 재고장, 근무표도 있습니다. 매크로와 회원 가입이 없습니다.',
    path: '/',
    og: 'home',
    jsonld: [
      { '@context': 'https://schema.org', '@type': 'WebSite', 'name': 'too-liz', 'url': `${SITE}/`, 'inLanguage': 'ko' },
      { '@context': 'https://schema.org', '@type': 'ItemList', 'itemListElement': [...PHONES, ...FILES].map((f, i) => ({ '@type': 'ListItem', 'position': i + 1, 'name': f.name, 'url': SITE + f.path })) },
      faqLd(FAQ),
    ],
    script: app,
    body: `<section class="hero"><div class="wrap">
<div>
${came()}
<h1><span class="cell">노란 칸만 적으세요</span> <span class="out">나머지는 저절로 채워집니다</span></h1>
<p class="lead" style="margin-top:20px">${PHONES.length
  ? '월말마다 거래처별로 나누고, 옮겨 적고, 더하던 일을 대신합니다. 휴대폰에서 바로 쓰거나 엑셀로 받으세요. 가입하지 않고 무료로 쓰실 수 있습니다.'
  : '월말마다 거래처별로 나누고, 옮겨 적고, 더하던 일을 엑셀 파일 하나로 끝냅니다. 무료로 받아 컴퓨터의 엑셀에서 씁니다.'}</p>
${PHONES.length
  ? `<div class="go on-phone"><a class="btn" href="${PHONES[1] ? '#phone' : PHONES[0].path}">휴대폰으로 바로 만들기</a><a class="btn line" href="#files">엑셀 파일로 받기</a></div>
<div class="go on-pc"><a class="btn" href="${FILES[0].path}">월말 거래명세서 엑셀 받기</a><a class="btn line" href="#phone">휴대폰에서 쓰기</a></div>`
  : `<div class="go"><a class="btn" href="${FILES[0].path}">월말 거래명세서 무료로 받기</a><a class="btn line" href="#files">엑셀 모두 보기</a></div>`}
${quick()}
</div>
${sheet()}
</div></section>

${PHONES.length
  ? `<section class="sec" id="phone"><div class="wrap">
<h2>휴대폰에서 바로 쓰는 서류</h2>
<p>앱을 깔거나 가입하지 않습니다. 적은 것은 휴대폰 안에만 남습니다.</p>
${phones()}
</div></section>
`
  : ''}${BUSINESS ? own() : ''}${ON_SALE.length ? sells() : ''}
<section class="sec${PHONES.length && !BUSINESS ? ' after' : ''}" id="files"><div class="wrap">
<h2>무료로 받는 엑셀</h2>
<p>매크로가 없는 보통 엑셀 파일입니다. 예시가 든 파일로 먼저 보고, 빈 파일로 시작하세요.</p>
<ul class="rows brief">${FILES.map(row('파일 받으러 가기')).join('')}</ul>
${ON_SALE.length
? `<h3 style="margin-top:44px">한 파일로 끝내고 싶으시면</h3>
<p style="margin-top:8px">저희가 만들어 파는 엑셀입니다. 맛보기 파일은 무료로 받아 보실 수 있습니다.</p>
<div class="links">${ON_SALE.map(({ path, name, price }) => `<a href="${path}">${name} (${won(price)}원)</a>`).join('')}</div>
`
: ''}<h3 style="margin-top:44px">쓰던 엑셀에 탈이 났나요?</h3>
<p style="margin-top:8px">합계가 안 맞거나, 안 열리거나, 한글이 깨지는 파일을 고르면 그 자리에서 봐 드립니다. 파일은 어디로도 올라가지 않습니다.</p>
${fixTools(true)}
<h3 style="margin-top:44px">직원에게 월급을 주시나요?</h3>
<p style="margin-top:8px">알바가 나오는 요일과 시간을 적으면 한 달 급여와 떼는 돈이 나옵니다. 휴대폰 급여대장은 직원마다 달마다 모아 두고 명세서까지 보냅니다. 출퇴근 기록을 고르면 사람마다 일한 시간과 연장, 밤 시간을 셉니다. 급여대장을 고르면 임금명세서를 직원마다 한 장씩 PDF로 만듭니다.</p>
${payTools(true)}
<h3 style="margin-top:44px">회비나 수강료를 받으시나요?</h3>
<p style="margin-top:8px">통장 입금내역과 명단을 함께 고르면 누가 냈는지 찾습니다. 부모님 이름으로 들어온 돈은 누구의 것인지 여쭙니다.</p>
${dueTools(true)}
<h3 style="margin-top:44px">온라인에서 파시나요?</h3>
<p style="margin-top:8px">쇼핑몰에서 받은 주문 엑셀이나 카톡으로 받은 주문 글을 택배사 양식으로 옮기고, 송장번호를 주문마다 붙여 드립니다.</p>
${sellTools(true)}
</div></section>

<section class="sec desk" id="forms"><div class="wrap">
<h2>인쇄해서 쓰는 빈 양식</h2>
<p>가게 이름과 전화번호를 적으면 양식에 찍혀서 PDF로 나옵니다.</p>
<ul class="shelf">${SHOWN.map(key => card(key, `/forms#${key}`)).join('')}</ul>
<div class="go"><a class="btn line" href="/forms">빈 양식 ${COUNT}가지 모두 보기</a></div>
</div></section>

<section class="sec" id="calc"><div class="wrap two">
<div><h2>계산기</h2>
<div class="links">${CALCS.map(f => `<a href="${f.path}">${esc(f.name)}</a>`).join('')}<a href="/korean-salary-calculator">연봉 실수령액 계산기</a></div>
</div>
<div><h3>부가세 바로 계산하기</h3>
<p style="margin-top:8px">금액만 적으면 공급가액과 부가세를 나눠 보여 줍니다.</p>
<div class="calc"><div class="ask">
<label class="big" for="amount">금액<span class="cell"><input id="amount" type="text" inputmode="numeric" autocomplete="off" value="1,100,000"></span></label>
<fieldset class="kind"><legend>적은 금액에 부가세가 들어 있는지</legend><div><label><input type="radio" name="kind" value="in" checked><span>부가세 포함</span></label><label><input type="radio" name="kind" value="out"><span>부가세 별도</span></label></div></fieldset>
</div><dl aria-live="polite"><dt>공급가액</dt><dd id="o-supply">1,000,000원</dd><dt>부가세</dt><dd id="o-vat">100,000원</dd><dt>합계</dt><dd id="o-total">1,100,000원</dd></dl></div>
<h3 style="margin-top:44px">다른 도구</h3>
<div class="links"><a href="/korean-vat-calculator">부가세 계산기만 따로 열기</a><a href="/korean-business-number">사업자등록번호 형식 확인</a><a href="/percentage-calculator">퍼센트 계산기</a><a href="/korean-dday-calculator">디데이 계산기</a><a href="/image-to-pdf">사진 PDF 변환</a><a href="/qrcode-generator">QR코드 만들기</a><a href="/text-statistics">글자 수 세기</a><a href="/tools">도구 모두 보기</a></div>
</div>
</div></section>

${GUIDES.length ? `<section class="sec desk" id="guide"><div class="wrap"><h2>서류 쓰는 법</h2>${guideLinks(GUIDES)}</div></section>\n` : ''}<section class="sec"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(FAQ)}
</div></section>`,
  });
}
