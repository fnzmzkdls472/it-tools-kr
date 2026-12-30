// 돈을 받고 파는 엑셀을 알리는 쪽. config.mjs 의 STAFF_PAY.url 이 비어 있으면 사는 단추 없이 '아직 팔지 않습니다' 라고 적힌다.
// 파는 파일과 그것을 만드는 코드는 저장소 밖에 있다. 여기에 있는 것은 맛보기 파일(staff-pay-trial.xlsx)뿐이다.
// 되는 것과 하지 않는 것을 고칠 때는 엑셀의 '쓰는 법' 시트와 말이 같은지 본다.
import { readFileSync } from 'node:fs';
import { MAIL, SHELF, SITE, SOON } from './config.mjs';
import { asset, crumbLd, esc, faq, faqLd, mailto, shell, won } from './lib.mjs';

const app = readFileSync(new URL('./app.js', import.meta.url), 'utf-8');
const TRIAL = 'files/staff-pay-trial.xlsx';
const kb = Math.round(readFileSync(new URL(`./assets/${TRIAL}`, import.meta.url)).length / 1024);

const PICS = [
  ['paid-jan.png', '1월 출퇴근표. 세 사람이 날마다 출근한 시각, 퇴근한 시각, 쉰 분을 적는 칸 아래에 일한 시간이 나온다. 이하늘은 12일에 결근이라고 적혀 있다', '<b>출퇴근표</b> 달마다 적는 곳입니다. 정한 시간대로 일하는 분은 다르게 일한 날만 적으면 됩니다. 나머지는 파란 글로 채워 셉니다.'],
  ['paid-week.png', '주마다 주휴수당으로 셀 시간이 나오는 표. 이하늘은 3.6시간이고, 결근한 1월 11일 주에는 결근이라고 나온다. 박구름은 한 주에 15시간이 안 된다고 나온다', '<b>주휴수당</b> 붙는 주를 고르고, 붙지 않는 주는 까닭을 적어 줍니다. 다르게 하기로 한 주만 손으로 고칩니다.'],
  ['paid-book.png', '1월 급여대장의 일부. 김보기는 지급 합계 3,077,514원에서 305,940원을 빼고 2,771,574원, 이하늘은 714,940원, 박구름은 651,470원을 받는다', '<b>급여대장</b> 달을 고르면 그달 급여가 한 표로 모입니다. 그림에는 칸 몇 개만 옮겼습니다.'],
  ['paid-send.png', '은행, 계좌번호, 받는 분, 보낼 금액이 네 줄로 나오고 모두 보낼 금액이 4,724,784원인 표', '<b>이체 목록</b> 누구에게 얼마를 보낼지 은행, 계좌와 함께 나옵니다. 보내는 일은 은행 앱에서 직접 하시면 됩니다.'],
];
const WIDE = [ // 컴퓨터에서 두 칸을 다 쓰는 그림
  ['paid-slip.png', '김보기의 2027년 1월 급여명세서. 기본급 2,400,000원, 연장수당 77,514원 옆에 6시간 × 12,919원이라고 적혀 있고, 공제 여섯 가지와 실지급액 2,771,574원이 나온다', '<b>급여명세서</b> 계산방법까지 적혀 나옵니다. 한 분씩, 또는 모두 한꺼번에 인쇄하거나 PDF로 저장합니다.', 'paid-slip-small.png'],
];
const FIRST = ['paid-home.png', '파일의 첫 시트. 1월 급여가 준비되었습니다, 4명, 실지급액 4,724,784원이라고 나오고 그 아래에 여는 곳 열한 가지와 지금 어떤지가 한 줄씩 나온다', '<b>처음</b> 파일을 열면 나오는 시트입니다. 무엇을 적었고 무엇이 남았는지 알려 주고, 누르면 그 시트로 갑니다.'];

const STEPS = [
  '<b>처음 한 번</b> 가게 이름, 직원, 일하기로 정한 시간표를 적습니다.',
  '<b>달마다</b> 출근과 퇴근을 적습니다. 상여금이나 가불금이 있으면 함께 적습니다.',
  '<b>급여 주는 날</b> 급여대장의 합계를 보고, 이체 목록대로 보내고, 명세서를 나눠 줍니다.',
];

const DOES = [
  '일한 시간을 1분 단위로 세고 연장, 밤, 휴일로 나눕니다. 밤 12시를 넘겨 끝난 날도 됩니다.',
  '주휴수당이 붙는 주를 고릅니다. 한 주에 15시간 이상 일하기로 했고, 정한 날에 모두 나온 주입니다.',
  '국민연금, 건강보험, 장기요양보험, 고용보험의 직원 몫을 셈합니다. 고지서와 다르면 그달만 고지서 금액으로 바꿉니다.',
  '소득세는 근로소득 간이세액표에서 찾습니다. 프리랜서는 소득세 2%와 지방소득세를 뗍니다.',
  '식대는 한 달 20만 원까지 세금을 떼지 않습니다.',
  '달 중간에 들어오거나 그만둔 분, 시급이 오른 달, 시간표가 바뀐 달도 셈합니다.',
  '1일부터 세는 가게도, 16일부터 다음 달 15일까지 세는 가게도 됩니다.',
  '쓴 연차와 남은 연차가 명세서에 나옵니다.',
];
const NOT = [
  '월급인 분의 결근과 지각을 저절로 빼지 않습니다. 빼기로 했으면 금액을 직접 적습니다.',
  '연말정산, 퇴직금, 보험료 정산은 하지 않습니다. 나온 금액을 더하거나 빼는 칸은 있습니다.',
  '홈택스나 공단에 신고하거나 은행으로 돈을 보내지 않습니다.',
  '누가 어떤 수당을 받아야 하는지 정해 드리지 않습니다. 적은 대로 셈합니다.',
  '하루 15만 원 넘게 받는 일용직의 세금은 따로 셈해서 적어야 합니다.',
];

const FIT = [
  '시급으로 일하는 알바가 있어서 주휴수당을 달마다 따져야 하는 가게',
  '4대보험을 떼는 직원과 프리랜서가 함께 있는 가게',
  '일하는 시간이 주마다 조금씩 달라지는 가게',
];
const SKIP = [
  '세무사 사무실에서 급여대장과 명세서까지 받고 계시면 필요하지 않습니다.',
  '보험료와 세금을 고지서에서 보고 적으셔도 되면 무료 <a href="/excel/payroll">급여대장 엑셀</a>로도 명세서가 나옵니다.',
  '쓰던 급여대장이 있고 명세서만 필요하시면 <a href="/excel/payslips">급여대장으로 임금명세서 만들기</a>가 무료입니다.',
  '일한 시간만 세면 되시면 <a href="/excel/attendance">출퇴근 기록부 엑셀</a>이나 <a href="/excel/work-hours">출퇴근 기록 세기</a>가 무료입니다.',
];

// 파일의 '설정' 시트에 들어 있는 값. 파는 파일을 고치면 여기도 고친다
const RATES = [
  ['최저임금', '한 시간 10,700원. 이보다 적으면 알려 줍니다'],
  ['국민연금', '5%'],
  ['건강보험', '3.595%'],
  ['장기요양보험', '건강보험료의 13.90%'],
  ['고용보험', '1%'],
  ['프리랜서', '소득세 2%, 지방소득세는 그 10%'],
  ['근로소득', '2026년 3월부터 쓰는 간이세액표'],
];

// 이용약관에도 같은 글이 들어간다
export const BACK = [
  '파일을 받으시기 전에는 까닭을 묻지 않고 돌려드립니다.',
  '파일을 받기 시작하시면 마음이 바뀐 것만으로는 돌려받으실 수 없습니다. 내려받는 파일이라 그렇습니다(전자상거래법 제17조 제2항 제5호). 그래서 맛보기 파일을 따로 드립니다. 먼저 열어 보고 정하세요.',
  '파일이 여기 적은 것과 다르거나 컴퓨터의 엑셀 2010 이상에서 열리지 않으면, 받으신 뒤에도 모두 돌려드립니다. 받으신 날부터 3개월 안, 그 사실을 아신 날부터 30일 안에 알려 주세요.',
];

const FAQ = [
  ['직원이 5명이 안 되는데 쓸 수 있나요?', '네. 처음에 5명 미만인지 이상인지를 고릅니다. 5명 미만이면 연장, 밤, 휴일에 더 얹지 않고, 주휴수당은 그대로 셉니다. 곱하는 값은 직접 정하실 수도 있습니다.'],
  ['맛보기는 무엇이 다른가요?', '두 사람, 1월 한 달까지만 적을 수 있습니다. 셈하는 방법과 나오는 서류는 파는 파일과 같습니다. 예시가 들어 있어서 바로 보실 수 있고, 지우고 가게의 것을 적어 보셔도 됩니다.'],
  ['어떤 프로그램에서 열리나요?', '컴퓨터의 엑셀 2010 이상에서 쓰도록 만들었습니다. 매크로는 없습니다. 한셀, 구글 시트, 휴대폰의 엑셀에서는 모양이 다르거나 일부가 다르게 움직일 수 있습니다. 쓰시는 엑셀에서 맛보기를 먼저 열어 보세요.'],
  ['해가 바뀐 뒤 중간부터 써도 되나요?', '네. 쓰기 시작하는 달의 출퇴근표부터 적으면 됩니다. 월급인 분은 앞의 달도 적은 월급으로 미리 셈해 둡니다. 한 해를 모은 표를 쓰실 때는 앞의 달이 실제로 준 금액과 맞는지 봐 주세요.'],
  ['보험료율이나 세액표가 바뀌면 어떻게 하나요?', '설정에 몇 월부터 바뀌는지와 새 요율을 적으면 그달부터 새 요율로 셉니다. 간이세액표는 새 표를 붙여 넣어 바꿀 수 있고, 하는 법이 파일에 적혀 있습니다. 저희가 고친 파일을 내면, 사신 뒤에 받으신 주소에서 다시 받으실 수 있습니다.'],
  ['직원의 이름과 계좌가 밖으로 나가나요?', '아니요. 인터넷에 이어지지 않는 보통 엑셀 파일입니다. 적은 것은 그 파일 안에만 있고 저희에게도 오지 않습니다.'],
  ['명세서를 카톡으로 보낼 수 있나요?', '네. 명세서 시트에서 이름을 고르고 PDF로 저장해 그분의 것만 보내세요. 종이로 주셔도 됩니다. 엑셀 파일에는 모든 분의 급여가 들어 있으니 파일째 보내지는 마세요.'],
  ['세무사나 노무사 대신 쓸 수 있나요?', '아니요. 적은 대로 셈하는 계산기입니다. 고지서나 홈택스의 금액과 다르면 그쪽이 맞습니다. 누가 어떤 수당을 받아야 하는지는 고용노동부 1350, 세금은 국세청 126에 물어보세요.'],
  ['직원이 20명이 넘으면요?', '이 파일에는 20명까지 적을 수 있습니다. 더 많으면 <a href="/custom/excel">엑셀 제작</a>으로 물어봐 주세요.'],
  ['2028년에도 쓸 수 있나요?', '2027년의 달력과 공휴일, 요율에 맞춘 파일이라 2028년 급여에는 맞지 않습니다. 2027년 파일은 지우지 말고 남겨 두세요. 급여대장은 3년 동안 두어야 합니다.'],
];

// 결제를 맡는 곳의 상품 쪽에도 같은 글을 쓴다. 글을 고치면 그쪽도 고친다
export const PARTS = { PICS, WIDE, STEPS, DOES, NOT, FIT, SKIP, FAQ };

// 그림의 너비와 높이는 PNG 파일 머리에서 읽는다
function size(name) {
  const b = readFileSync(new URL(`./assets/img/${name}`, import.meta.url));
  return `width="${b.readUInt32BE(16)}" height="${b.readUInt32BE(20)}"`;
}
// small: 휴대폰에서 대신 보일, 몇 칸만 크게 자른 그림. 누르면 어디서나 큰 그림이 열린다
function figure([name, alt, cap, small], cls = '') {
  const source = small ? `<source media="(max-width:640px)" srcset="${asset(`img/${small}`)}" ${size(small)}>` : '';
  return `<figure${cls}><a class="shot" href="${asset(`img/${name}`)}"><picture>${source}<img src="${asset(`img/${name}`)}" ${size(name)} alt="${esc(alt)}" loading="lazy"></picture></a><figcaption>${cap}</figcaption></figure>`;
}
const ticks = (list, more = '') => `<ul class="ticks${more}">${list.map(s => `<li>${s}</li>`).join('')}</ul>`;
const table = rows => `<dl class="io" style="max-width:760px;margin-top:22px;background:#fff">${rows.map(([k, v]) => `<dt class="to">${k}</dt><dd style="font-weight:500">${v}</dd>`).join('')}</dl>`;

export function staffPay() {
  const { path, name, price, where, url } = SHELF ?? SOON;
  const buy = SHELF
    ? `<a class="btn" href="${esc(url)}">${won(price)}원에 사러 가기</a>
<p>결제는 ${esc(where)}에서 합니다. 휴대폰에서 사셔도 되고, 파일은 컴퓨터의 엑셀에서 여시면 됩니다.</p>`
    : '<p><b>아직 팔지 않습니다.</b> 맛보기 파일은 지금 받아 보실 수 있습니다.</p>';
  const trial = `<a class="btn${SHELF ? ' line' : ''}" href="${asset(TRIAL)}" download="직원알바급여_2027_맛보기.xlsx">맛보기 파일 먼저 받기 (${kb}KB)</a>`;
  return shell({
    title: '알바·직원 급여 계산 엑셀 2027, 주휴수당부터 급여명세서까지 | too-liz',
    desc: '출근과 퇴근만 적으면 연장과 밤 시간, 주휴수당, 4대보험, 세금을 셈해 급여대장과 급여명세서, 이체 목록까지 나오는 엑셀입니다. 2027년 요율이 들어 있습니다. 맛보기 파일을 먼저 열어 보고 정하세요.',
    path,
    og: 'staff-pay',
    current: 'files',
    noindex: !SHELF,
    jsonld: !SHELF
      ? []
      : [
          crumbLd(name, path),
          { '@context': 'https://schema.org', '@type': 'Product', name, 'description': '출근과 퇴근만 적으면 급여대장과 급여명세서까지 나오는 2027년 급여 엑셀', 'image': ['paid-thumb.png', 'og-staff-pay.png'].map(file => SITE + asset(`img/${file}`)), 'offers': { '@type': 'Offer', 'price': String(price), 'priceCurrency': 'KRW', 'availability': 'https://schema.org/InStock', 'url': SITE + path } },
          faqLd(FAQ),
        ],
    script: app,
    body: `<section class="hero"><div class="wrap">
<div>
<h1><span class="cell">출퇴근만 적으면</span> <span class="out">급여명세서까지<br>나옵니다</span></h1>
<p class="lead" style="margin-top:20px">직원과 알바의 급여를 셈하는 엑셀입니다. 주휴수당, 4대보험, 세금을 셈하고 급여대장, 급여명세서, 이체 목록이 이어서 나옵니다.</p>
</div>
<div class="get" style="margin-top:0" id="buy">
<div><b style="font-size:18px">${esc(name)}</b><br><b class="num" style="font-size:36px;line-height:1.3;letter-spacing:-.02em">${won(price)}원</b></div>
<p>부가세가 들어 있고 한 번만 내십니다. 빈 파일과 예시가 든 파일을 함께 드립니다. 직원은 20명까지 적습니다. <a href="#phone">휴대폰 급여대장</a>도 함께 쓰실 수 있습니다.</p>
${buy}
${trial}
<p>맛보기는 두 사람, 1월 한 달까지 적을 수 있습니다. 쓰시는 엑셀에서 잘 열리는지 먼저 보세요.</p>
<div class="send"><button class="btn line" type="button" data-share>이 화면을 컴퓨터로 보내기</button></div>
</div>
</div></section>

<section class="sec desk"><div class="wrap">
<h2>이렇게 나옵니다</h2>
<p>예시가 든 파일의 1월 화면입니다. 이름과 금액은 지어낸 것입니다. 그림을 누르면 크게 보입니다.</p>
<div class="pics">${PICS.map(p => figure(p)).join('')}${WIDE.map(p => figure(p, ' style="grid-column:1/-1"')).join('')}${figure(FIRST, ' class="long"')}</div>
</div></section>

<section class="sec"><div class="wrap two">
<div><h2>쓰는 순서</h2><ol class="steps">${STEPS.map(s => `<li><span>${s}</span></li>`).join('')}</ol>
<h3 style="margin-top:44px">2027년 숫자가 들어 있습니다</h3>
${table(RATES)}
<p class="note">보험료율은 직원에게서 떼는 몫입니다. 해 중간에 바뀌면 몇 월부터인지와 새 값을 적어 바꿉니다. <a href="/guide/january-2027-changes">2027년에 바뀐 것 보기</a></p></div>
<div><h2>셈해 주는 것</h2>${ticks(DOES)}
<h3 style="margin-top:38px">하지 않는 것</h3>${ticks(NOT, ' no')}</div>
</div></section>

<section class="sec desk" id="phone"><div class="wrap"><div class="text">
<h2>휴대폰 급여대장도 함께 쓰실 수 있습니다</h2>
<p>엑셀을 사신 분은 <a href="/phone/payroll">휴대폰 급여대장</a>에도 직원을 20명까지 적으실 수 있습니다. 달력에서 결근한 날을 고치고, 명세서를 카톡으로 보내고, 이체할 계좌와 금액을 복사합니다. 파일을 받는 주소에서 '휴대폰 급여대장 열기'를 누르시면 됩니다.</p>
<p>두 명까지는 사지 않으셔도 무료입니다. 엑셀과 휴대폰은 따로 쓰는 것이라, 한쪽에 적은 것이 다른 쪽으로 옮겨지지는 않습니다.</p>
</div></div></section>

<section class="sec"><div class="wrap two">
<div><h2>이런 가게에 맞습니다</h2>${ticks(FIT)}</div>
<div><h2>이런 분은 사지 않으셔도 됩니다</h2>${ticks(SKIP, ' no')}</div>
</div></section>

<section class="sec desk"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(FAQ)}
</div></section>

<section class="sec" id="before"><div class="wrap">
<h2>사시기 전에 보실 것</h2>
${table([
  ['파는 곳', '오토플로우(too-liz). <a href="/custom#seller">대표자, 주소, 전화번호 보기</a>'],
  ['받으시는 것', '엑셀 파일(.xlsx) 두 개. 빈 파일과 예시가 든 파일입니다. 휴대폰 급여대장에도 2027년 12월 급여까지 한 달에 20명을 적으실 수 있습니다.'],
  ['받는 방법', '결제하시면 파일 받는 주소를 바로 드립니다. 그 주소를 컴퓨터에서 여세요. 배송비는 없습니다.'],
  ['필요한 것', '컴퓨터와 엑셀 2010 이상'],
  ['쓰는 기간', '정해 두지 않았습니다. 2027년 1월부터 12월까지의 급여에 맞춘 파일입니다.'],
  ['쓰는 곳', '사신 분의 가게와 회사. 가게가 여럿이면 복사해서 쓰셔도 됩니다. 다른 사람에게 주거나 다시 파는 것은 안 됩니다.'],
  ['취소와 환불', BACK.join('<br>')],
  ['물어볼 곳', `<a href="${mailto('급여 엑셀에 대해')}">${esc(MAIL)}</a>`],
])}
<p style="margin-top:16px">돈을 돌려드리는 날과 다툼이 생겼을 때 물어볼 곳은 <a href="/terms">이용약관</a>에 있습니다.</p>
<div class="go"><a class="btn" href="#buy">${SHELF ? '사는 곳으로 가기' : '맛보기 받는 곳으로 가기'}</a></div>
</div></section>`,
  });
}
