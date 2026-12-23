// 날짜는 휴대폰 접수증과 같은 셈(claim/model.js 의 RESPITE, GRACE)으로 나온다. 문자 글도 도구의 글과 같은지 claim/guide.test.mjs 가 본다
import { GRACE, RESPITE } from '../phone/claim/model.js';
import { korean, moveDay, weekday } from '../phone/core/day.js';
import { comma } from '../phone/core/money.js';
import { wordsOf } from '../phone/notice/words.js';

const TERMS = 'https://easylaw.go.kr/CSP/CnpClsMainBtr.laf?popMenu=ov&amp;csmSeq=716&amp;ccfNo=3&amp;cciNo=1&amp;cnpClsNo=2'; // 생활법령: 매장운영 및 고객관리(보관료)
const CARD = 'https://www.easylaw.go.kr/CSP/EasyLawInfoR.laf?csmSeq=716&amp;easySeq=2081'; // 생활법령 카드뉴스: 찾으러 오지 않은 세탁물
const CLOSED = 'https://easylaw.go.kr/CSP/OnhunqueansInfoRetrieve.laf?onhunqnaAstSeq=91&amp;onhunqueSeq=3769'; // 생활법령 백문백답: 폐업 후 세탁물의 처리
const COIN = 'https://www.korea.kr/news/policyNewsView.do?newsId=148905978'; // 정책뉴스: 셀프빨래방 표준약관

const FEE = 18000;
export const TOLD = '2027-02-16'; // 다 됐다고 알린 날
const CHARGE = moveDay(TOLD, 1 + 7); // 알린 다음 날부터 7일이 지난 날부터 보관료(세탁업 표준약관 제5조 제3항)
export const LAST = moveDay(TOLD, RESPITE + 1); // 30일이 지난 날
const UNTIL = moveDay(LAST, GRACE);
const daily = fee => fee * 3 / 100; // 하루에 세탁 요금의 3%까지

const fill = text => `<mark>${text}</mark>`;
function item(text, link) {
  return `
<li><p>${text}</p><div><button type="button" data-copy>글 복사</button>${link ? `<a href="/phone/shop-notice#${link}">그림으로 만들기</a>` : ''}</div></li>`;
}
const says = list => `<ul class="says">${list.join('')}\n</ul>`;
const when = (name, text) => `<p style="margin-top:22px"><b>${name}</b></p>\n${says([item(text)])}`;
const [SHOP, THING, NO, CALL] = ['[보기세탁소]', '코트', '접수 번호 37', '문의 02-123-4567'].map(fill);

export default {
  slug: 'unclaimed-laundry-notice',
  title: '찾아가지 않는 세탁물 안내문(PDF)과 문자 문구, 처분하는 순서',
  desc: '세탁물을 찾아가지 않는 손님에게 보낼 문자 글과 벽에 붙일 안내문 PDF입니다. 보관료는 얼마까지 받을 수 있는지, 언제부터 처분할 수 있는지 날짜로 풀었습니다.',
  h1: '찾아가지 않는 세탁물, 알리는 글과 처분하는\u00A0순서',
  lead: '다 됐다고 알린 날부터 30일이 지나면, 2주 이상 날을 정해 한 번 더 알립니다. 그날까지 오지 않은 옷은 처분할 수 있습니다. 산 값이 20만 원보다 적은 옷이고, 언제 알렸는지 가게가 밝힐 수 있을 때입니다.',
  blocks: [
    {
      h2: '언제부터 처분할 수 있나요?',
      html: `<p>세탁 요금이 ${comma(FEE)}원인 코트가 다 되어 ${korean(TOLD)}에 알렸다고 하고 날짜를 셌습니다.</p>
<figure>
<table>
<thead><tr><th>날짜</th><th>할 수 있는 일</th></tr></thead>
<tbody>
<tr><td class="in keep">${korean(TOLD)}</td><td>다 됐다고 알립니다. 이날부터 날을 셉니다.</td></tr>
<tr><td class="to keep">${korean(CHARGE)}부터</td><td>보관료를 받을 수 있습니다. 하루에 ${comma(daily(FEE))}원까지입니다.</td></tr>
<tr><td class="to keep">${korean(LAST)}부터</td><td>30일이 지났습니다. 2주 이상 날을 정해, 그때까지 찾아가지 않으면 돌려 드릴 책임을 지지 않는다고 다시 알립니다.</td></tr>
<tr><td class="to keep">${korean(moveDay(UNTIL, 1))}부터</td><td>정한 날(${korean(UNTIL)})까지 오지 않았으면 처분할 수 있습니다.</td></tr>
</tbody>
</table>
<figcaption><a href="${CARD}">세탁업 표준약관</a>의 순서로 셌습니다. 날짜와 금액은 예시입니다.</figcaption>
</figure>
<ul>
<li>다 되기로 한 날의 다음 날부터 <b>3개월</b>이 지나도록 찾아가지 않은 옷도 셋째 줄부터 하면 됩니다.</li>
<li><b>산 값이 20만 원 이상인 옷</b>은 세탁 요금과 보관료를 더한 돈이 그 옷의 남은 값보다 많아졌을 때만 같은 순서로 처분할 수 있습니다. 남은 값은 입은 기간으로 셈하는 표가 따로 있습니다. 처분하기 전에 1372 소비자상담센터에 물어보세요.</li>
<li>이 순서는 표준약관을 따르기로 한 세탁소의 것입니다. 인수증에 '세탁업 표준약관에 따릅니다'라고 적어 두세요. <a href="/guide/laundry-and-repair-receipt-forms">세탁물 인수증 빈 양식</a>에는 적혀 있습니다.</li>
</ul>`,
    },
    {
      h2: '손님에게 보낼 문자 글',
      html: `<p>노란 곳만 우리 가게에 맞게 바꾸세요. <a href="/phone/claim-ticket">휴대폰 세탁·수리 접수증</a>에 적어 두면 첫 글과 마지막으로 알리는 글은 이름과 날짜까지 채워져 나옵니다.</p>
${when('다 됐을 때', `${SHOP} 맡기신 ${THING}, 다 됐습니다. 찾으러 오세요.<br>${NO}<br>내실 돈 ${fill(`${comma(FEE)}원`)}<br>${CALL}`)}
${when('두 주쯤 지났을 때', `${SHOP} ${fill(korean(TOLD))}에 다 된 ${THING}, 잘 맡고 있습니다. 바쁘셔서 잊으셨을까 봐 한 번 더 알려 드립니다. 편하신 날 들러 주세요.<br>${NO}<br>${CALL}`)}
${when('보관료를 받는 가게라면', `${SHOP} ${fill(korean(TOLD))}에 다 됐다고 알려 드린 ${THING}, 아직 맡고 있습니다. ${fill(korean(CHARGE))}부터는 하루에 ${fill(`${comma(daily(FEE))}원`)}씩 보관료가 붙습니다. 그 전에 오시면 보관료는 없습니다.<br>${NO}<br>${CALL}`)}
${when('30일이 지나 마지막으로 알릴 때', `${SHOP} ${fill(korean(TOLD))}에 다 됐다고 알려 드린 ${THING}, 아직 맡고 있습니다.<br>${fill(`${korean(UNTIL)} ${weekday(UNTIL)}요일`)}까지 찾아가지 않으시면 돌려 드릴 책임을 지지 않으며, 처분할 수 있습니다(세탁업 표준약관 제11조).<br>${NO}<br>${CALL}`)}`,
    },
    {
      h2: '보관료는 얼마까지 받을 수 있나요?',
      html: `<p>다 됐다고 알린 다음 날부터 7일이 지나면 받을 수 있습니다. 하루에 세탁 요금의 3%까지입니다(<a href="${TERMS}">세탁업 표준약관 제5조</a>).</p>
<figure>
<table>
<thead><tr><th class="r">세탁 요금</th><th class="r">하루에</th><th class="r">30일이면</th></tr></thead>
<tbody>
${[5000, 10000, FEE, 30000].map(fee => `<tr><td class="in r">${comma(fee)}원</td><td class="to r">${comma(daily(fee))}원</td><td class="to r">${comma(daily(fee) * 30)}원</td></tr>`).join('\n')}
</tbody>
</table>
</figure>
<p>알리지 않았으면 받을 수 없고, 처분한 옷에도 받을 수 없습니다. 받는 가게라면 맡을 때 인수증에 적어 두고 말로도 알려 주세요.</p>`,
    },
    {
      h2: '알린 날은 어떻게 남기나요?',
      html: `<p>알렸는지, 언제 알렸는지는 세탁소가 밝혀야 합니다.</p>
<ul>
<li>문자로 알리고, 보낸 날과 번호가 함께 보이게 화면을 찍어 둡니다.</li>
<li>전화로 알렸으면 그날 문자도 하나 보내 둡니다.</li>
<li>인수증의 '알린 날'에 날짜를 적습니다.</li>
<li>번호가 바뀌어 닿지 않으면 인수증에 적힌 주소로 등기우편을 보내고, 우체국에서 받은 영수증을 붙여 둡니다.</li>
</ul>
<p>휴대폰 접수증에 적으면 알리는 문자를 열 때 알린 날이 함께 남고, 30일이 넘은 것을 따로 알려 줍니다. 무료이고 가입하지 않습니다.</p>
<p class="go"><a class="btn line" href="/phone/claim-ticket">세탁·수리 접수증 열어 보기</a></p>`,
    },
    {
      h2: '벽에 붙이는 안내문은 어떻게 쓰나요?',
      html: `<p>벽에 붙인 것만으로는 손님에게 알린 것이 되기 어렵습니다. 손님마다 따로 알리고, 안내문은 번호가 바뀐 손님을 위해 함께 붙입니다. 누구 옷인지 다른 손님이 알지 못하게 이름과 전화번호는 적지 말고, 접수 번호와 '검정 코트'처럼만 적으세요.</p>
<p>아래의 글은 휴대폰에서 바로 안내문 그림으로 만들 수 있습니다.</p>
${says(wordsOf('pickup').map((text, n) => item(text.replaceAll('\n', '<br>'), `pickup-${n}`)))}`,
    },
    {
      h2: '가게를 옮기거나 문을 닫을 때는 어떻게 하나요?',
      html: `<p>찾아가실 날을 되도록 길게 잡아 알립니다. 찾으러 오신 손님과는 옷을 함께 살피고, 이상 없이 받았다는 서명을 받아 둡니다(<a href="${CLOSED}">생활법령의 답</a>).</p>
${says([item(`${SHOP} 저희 가게가 ${fill('3월 31일')}에 문을 닫습니다. 맡기신 ${THING}, ${fill('3월 28일 일요일')}까지 찾아가 주세요. 그때까지 오기 어려우시면 꼭 전화해 주세요.<br>${NO}<br>${CALL}`)])}`,
    },
    {
      h2: '셀프빨래방은 다른가요?',
      html: `<p>네. 셀프빨래방 이용 표준약관은 기계에 두고 간 빨래를 따로 정했습니다. 14일 이상 날을 정해 '그 안에 찾아가지 않으면 처분할 수 있다'고 가게에 붙여 두고, 그날이 지나면 처분할 수 있습니다(<a href="${COIN}">정부 정책뉴스</a>). 빨래를 옮겨 둔 날과 자리도 함께 적어 붙이세요.</p>`,
    },
  ],
  faq: [
    ['늦게 찾으러 오신 손님에게 무엇을 받을 수 있나요?', '마지막으로 알린 글에 적은 날까지 오시면 옷을 돌려 드리고 세탁 요금과 보관료, 알리는 데 든 돈을 받을 수 있습니다(표준약관 제11조).'],
    ['오래 맡아 둔 옷에 얼룩이 생겼다고 합니다.', '다 됐다고 알린 날부터 30일이 지나도록 찾아가지 않은 옷은 흠이나 늦어진 것을 책임지지 않습니다(표준약관 제10조). 다만 세탁소의 잘못으로 생긴 흠이라고 밝혀지면 책임이 남습니다.'],
    ['수선집이나 수리점도 이 순서로 하면 되나요?', '아닙니다. 세탁업 표준약관은 세탁물에만 맞습니다. 수선품과 수리품은 며칠이 지나면 처분해도 된다는 기준을 찾지 못했습니다. 처분하기 전에 1372 소비자상담센터에 먼저 물어보세요.'],
  ],
  next: { href: '/phone/claim-ticket', text: '세탁·수리 접수증 화면 열어 보기' },
  phone: '/phone/shop-notice',
  make: 'pickup',
};
