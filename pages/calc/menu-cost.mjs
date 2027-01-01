// 메뉴 원가 계산 쪽: 적는 칸과, 검색으로 온 사람이 읽을 글. 칸의 움직임은 menu-cost.js, 셈은 menu/cost.js 와 menu/lines.js 에 있다
// 규칙의 근거는 menu/cost.js 의 맨 위에 적었다. 글에 나오는 금액은 여기서 셈하고 menu-cost.test.mjs 가 다시 맞춰 본다
import { CALCS } from '../calcs.mjs';
import { MENU } from '../config.mjs';
import { asset, crumbLd, esc, faq, faqLd, shell, tables } from '../lib.mjs';
import { UNITS, priceFor, sell } from '../menu/cost.js';
import { NAME as DISH, PRICE } from '../menu/sample.js';
import { WAY } from '../menu/words.js';
import { bundle } from '../phone/build.mjs';
import { size } from '../shelf/parts.mjs';
import { law, table, won } from '../wage/pay.mjs';
import { yes } from './parts.mjs';
import { keepWords as keep } from './shared.js';

const PATH = '/calc/menu-cost';
const NAME = '메뉴 원가 계산기 (원가율, 남는 돈)';
const VAT_LAW = '부가가치세법';

// 농림축산식품부가 든 보기: 2만 원 주문, 중개 7.8%, 결제 3%, 배달료 3,400원, 부가세 10%
const OFFICIAL = '<a href="https://www.mafra.go.kr/bbs/home/793/587683/download.do">농림축산식품부 설명자료(2025년 5월 7일)</a>';
const CASE = { price: 20000, cut: 7.8, pay: 3, fee: 3400 };
const TAKEN = sell(CASE.price, 0, 'ride', { tax: 'none', ...CASE }); // 부가세까지 내는 돈
const BARE = sell(CASE.price, 0, 'ride', { tax: 'plain', ...CASE }); // 부가세를 돌려받는 일반과세자

const ASKS = [1000, 1500, 2000, 3000, 4000, 5000, 7000].map(cost => [cost, ...[25, 30, 35, 40].map(share => priceFor(cost, 'hall', { tax: 'plain' }, { share }))]);

const questions = [
  ['원가율은 몇 %가 알맞나요?', '가게마다 다릅니다. 공식으로 정해 둔 기준은 찾지 못했습니다. 원가율이 낮아도 월세가 비싸면 모자랄 수 있고, 원가율이 높아도 하나를 팔 때 남는 돈이 크면 괜찮을 수 있습니다. 원가율과 남는 돈을 함께 보고 정하세요.'],
  ['제가 계산한 원가율보다 높게 나와요.', '부가세 때문입니다. 판매가 11,000원에는 부가세 1,000원이 들어 있습니다. 원가가 3,300원이면 11,000원으로 나눌 때는 30%, 부가세를 뺀 10,000원으로 나눌 때는 33%입니다. 이 계산기는 가게에 남는 돈을 보려고 부가세를 빼고 나눕니다.'],
  ['육수나 양념처럼 한꺼번에 만든 것은 어떻게 적나요?', '들어간 재료값을 모두 더해서 \'산 값\'에, 만든 양을 \'산 양\'에 적으세요. 재료값이 모두 12,000원이고 2kg이 나왔으면 1g에 6원입니다.'],
  ['버리는 몫은 어떻게 재나요?', '손질하기 전과 뒤의 무게를 한 번 재 보세요. 1kg을 손질해서 850g이 남으면 150g을 버린 것이라 15%입니다.'],
  ['큰술이나 컵으로 쓰는 것은요?', '저울로 재서 g으로 적는 것이 맞습니다. 물이나 간장처럼 흐르는 것은 계량스푼 한 큰술을 15ml, 한 작은술을 5ml, 계량컵 한 컵을 200ml로 보고 적으세요. 집에서 쓰는 수저는 크기가 저마다 다릅니다.'],
  ['간이과세자도 부가세를 빼나요?', `음식점을 하는 간이과세자는 판매가의 1.5%를 부가세로 봅니다(${law(`${VAT_LAW}/제63조`, '부가가치세법 제63조')}). 한 해 매출이 4,800만 원이 안 되는 간이과세자는 부가세를 내지 않으니 '안 냄'을 고르세요(${law(`${VAT_LAW}/제69조`, '제69조')}).`],
  ['산 값에 부가세가 들어 있는지 어떻게 아나요?', '영수증이나 세금계산서에 부가세가 따로 적혀 있으면 들어 있는 것입니다. 채소, 고기, 쌀처럼 가공하지 않은 것에는 대개 부가세가 없고, 음료나 포장 용기에는 대개 있습니다. 일반과세자는 이 부가세를 신고할 때 돌려받으니 원가에서 뺍니다.'],
  ['배달 수수료는 어디에서 보나요?', '배달앱의 사장님 화면에 있는 정산 내역에 나옵니다. 요율은 앱과 가게마다 다르고 자주 바뀌어서 미리 적어 두지 않았습니다. 주문 한 건에 얼마가 떼이는지만 보려면 <a href="/calc/delivery-app-fee">배달앱 수수료 계산기</a>가 빠릅니다.'],
  ['손님에게 받은 배달팁은 어떻게 하나요?', '\'배달비\'에는 가게가 내는 돈만 적으세요. 손님이 낸 배달팁은 넣지 않습니다.'],
  ['여기에 적은 내용이 이 사이트로 넘어오나요?', '아니요. 지금 쓰는 휴대폰이나 컴퓨터 안에서만 계산합니다. 다음에 이어서 쓰시게 그 브라우저에만 남겨 두고, \'모두 지우기\'를 누르면 지워집니다.'],
  ['헷갈리면 어디에 물어보나요?', '여기 나온 금액은 어림이고 세무 상담이 아닙니다. 부가세는 국세상담센터(국번 없이 126)에 물어보세요.'],
];

const chip = (type, id, text, more = '') => `<label><input type="${type}" id="${id}"${more}><span>${text}</span></label>`;
const cell = (id, unit, keys, more = '') => `<span class="cell${unit && ' unit'}"><input id="${id}" type="text" inputmode="${keys}" enterkeyhint="done" autocomplete="off"${more}>${unit && `<i>${unit}</i>`}</span>`;
// 이름과 칸이 한 줄인 자리. 못 읽었을 때의 말은 바로 아래에 나온다
const line = (id, name, unit, keys, more = '', small = '') => `<div id="${id}-line"><label class="line" for="${id}"><span>${name}${small && `<small>${small}</small>`}</span>${cell(id, unit, keys, `${more} aria-describedby="${id}-say"`)}</label><p class="say" id="${id}-say" role="status"></p></div>`;
const eg = text => ` placeholder="예: ${text}"`;

const edit = `<div id="shelf" hidden><div class="edit" id="edit">
<label class="line" for="g-name"><span>이름</span>${cell('g-name', '', 'text', `${eg('두부')} maxlength="30"`)}</label>
<div class="knew" id="knew" hidden></div>
${line('g-paid', '<span id="g-paid-name">산 값</span>', '원', 'numeric', eg('9,800'))}
<div id="g-buy">
<div id="g-amount-line"><div class="line"><label for="g-amount">산 양</label><span class="pair">${cell('g-amount', '', 'decimal', `${eg('1')} aria-describedby="g-amount-say"`)}<span class="cell pull"><select id="g-unit" aria-label="산 양의 단위">${Object.keys(UNITS).map(x => `<option>${x}</option>`).join('')}</select></span></span></div><p class="say" id="g-amount-say" role="status"></p></div>
<div id="g-use-line"><label class="line" for="g-use"><span>쓰는 양<small>메뉴 하나에</small></span><span class="cell unit"><input id="g-use" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off"${eg('150')} aria-describedby="g-use-say"><i id="g-base">g</i></span></label><p class="say" id="g-use-say" role="status"></p></div>
</div>
<p class="got" id="g-got" role="status"></p>
<details id="g-more"><summary>버리는 몫, 부가세, 포장할 때만 쓰는 것</summary>
<div id="g-buy-more">${line('g-waste', '버리는 몫', '%', 'decimal', eg('10'))}
<p class="help">손질해서 버리는 만큼입니다. 1kg을 다듬어 900g이 남으면 10입니다.</p>
<div id="g-taxed-ask">${yes('g-taxed', '산 값에 부가세가 들어 있어요')}
<p class="help">영수증에 부가세가 따로 적혀 있으면 누르세요. 신고할 때 돌려받는 돈이라 원가에서 뺍니다.</p></div></div>
${yes('g-out', '포장하거나 배달할 때만 써요')}
${yes('g-known', '메뉴 하나에 드는 돈을 이미 알아요')}
</details>
<div class="go"><button type="button" class="btn" id="g-next">다음 재료</button><button type="button" class="btn line" id="g-drop">지우기</button></div>
</div></div>`;

const calc = `<div class="calc vat dish">
<p class="emptied" id="bar" role="status"><span id="bar-text">지어낸 예시입니다.</span><button type="button" id="bar-go">지우고 내 메뉴 적기</button></p>
<div class="ask">
<label class="line" for="name"><span>메뉴</span>${cell('name', '', 'text', ` maxlength="30" value="${DISH}"${eg('김치찌개')}`)}</label>
${line('price', '판매가', '원', 'numeric', ` value="${PRICE}" data-example="${PRICE}"${eg('9,000')}`)}
</div>
<p class="heads"><b>재료</b><span>메뉴 하나에 드는 돈</span></p>
<ul class="goods" id="goods"></ul>
<p class="emptied" id="gone" role="status" hidden><span id="gone-text"></span><button type="button" id="undo">되돌리기</button></p>
<button type="button" class="add" id="add">+ 재료 더하기</button>
${edit}
<div class="ask">
<fieldset class="kind"><legend>어디서 파나요?</legend><div>${chip('checkbox', 'hall', WAY.hall, ' checked')}${chip('checkbox', 'take', WAY.take, ' checked')}${chip('checkbox', 'ride', '배달앱')}</div></fieldset>
<div id="ride-ask" hidden>
<p class="help">배달앱의 정산 내역을 보고, 부가세를 넣지 않은 요율과 금액을 적으세요.</p>
${line('cut', '중개 이용료', '%', 'decimal', eg('7.8'))}
${line('pay', '결제 수수료', '%', 'decimal', eg('3'))}
${line('fee', '배달비', '원', 'numeric', eg('3,400'), '가게가 내는 돈')}
${line('mean', '평균 주문', '원', 'numeric', eg('20,000'), '한 번에 시키는 금액')}
<p class="help">평균 주문을 적으면 배달비를 이 메뉴의 값만큼만 나누어 뺍니다.</p>
</div>
<div class="faq"><details id="more"><summary id="more-name">포장 값이 다르거나 카드 수수료를 빼려면</summary>
${line('price-take', '포장 판매가', '원', 'numeric', eg('8,500'))}
${line('price-ride', '배달 판매가', '원', 'numeric', eg('10,000'))}
<p class="help" id="same-price">비워 두면 위의 판매가와 같습니다.</p>
<div id="card-ask">${line('card', '카드 수수료', '%', 'decimal', eg('0.4'))}
<p class="help">카드사 입금 내역에 나옵니다. 매장과 포장에서 뺍니다.</p></div>
</details></div>
<fieldset class="kind tax"><legend>부가세</legend><div>${chip('radio', 'plain', '일반과세자', ' name="tax" checked')}${chip('radio', 'easy', '간이과세자', ' name="tax"')}${chip('radio', 'none', '안 냄', ' name="tax"')}</div></fieldset>
<p class="help" id="tax-help"></p>
</div>
<dl class="answer" aria-live="polite"><div><dt><span id="l-cost">원가</span> <small id="example">(예시)</small></dt><dd id="o-cost"></dd></div><div class="under"><dt id="o-share"></dt><dd id="o-left"></dd></div></dl>
</div>`;

const mine = `<p class="wait" id="wait" hidden>재료를 적으면 여기에 남는 돈과 받아야 할 판매가가 나옵니다.</p>
<div id="made">
<h2><span id="made-name"></span> 하나를 팔면</h2>
<table class="ways"><thead><tr id="heads"></tr></thead><tbody id="rows"></tbody></table>
<div id="notes"></div>
</div>
<div id="aim">
<h2>얼마를 받아야 하나요?</h2>
<div class="calc vat dish"><div class="ask">
<fieldset class="kind"><legend>무엇에 맞출까요?</legend><div>${chip('radio', 'by-share', '원가율', ' name="aim" checked')}${chip('radio', 'by-left', '남길 돈', ' name="aim"')}</div></fieldset>
${line('share', '바라는 원가율', '%', 'decimal', eg('30'))}
${line('left', '남길 돈', '원', 'numeric', eg('5,000'), '하나를 팔아서')}
</div>
<dl class="few" id="asks" hidden></dl>
<p class="why" id="ask-say" role="status"></p>
</div>
</div>
<div id="after">
<h2>다음 메뉴</h2>
<p class="wait">지금 적은 재료는 남겨 둡니다. 다음 메뉴에서 이름만 누르면 산 값이 채워집니다.</p>
<div class="go"><button class="btn" id="anew" type="button">다른 메뉴 계산하기</button></div>
<div id="send-ask"><p class="note">동업자나 직원에게 알리거나 적어 두려면 계산한 것을 글로 보내세요.</p>
<div class="go"><button class="btn line" id="send" type="button" hidden>글로 보내기</button><button class="btn line" id="copy" type="button">글 복사하기</button></div>
<p class="say" id="said" role="status"></p>
<textarea class="letter" id="by-hand" rows="12" readonly hidden aria-label="보낼 글"></textarea></div>
<p class="note">적은 것은 이 브라우저에만 남고 이 사이트로 넘어오지 않습니다. <button type="button" class="wipe" id="wipe">모두 지우기</button></p>
</div>`;

const rules = [
  ['재료 하나의 값', '산 값을 산 양으로 나눕니다. 1kg에 9,800원이면 1g에 9.8원이고, 150g을 쓰면 1,470원입니다. 버리는 몫이 10%면 남는 90%로 나눕니다.'],
  ['부가세', `판매가에는 부가세가 들어 있습니다. 일반과세자는 판매가의 11분의 1을(${law(`${VAT_LAW}/제29조`, '부가가치세법 제29조')}), 간이과세자인 음식점은 1.5%를(${law(`${VAT_LAW}/제63조`, '제63조')}, ${law('부가가치세법시행령/제111조', '시행령 제111조')}) 뺍니다.`],
  ['원가율', '원가를 부가세 뺀 판매가로 나눕니다.'],
  ['카드 수수료', '매장과 포장에서 파는 값에 곱합니다. 카드사 수수료에는 부가세가 따로 붙지 않습니다.'],
  ['배달앱 수수료와 배달비', '중개 이용료와 결제 수수료는 배달로 파는 값에 곱하고, 배달비는 한 건마다 뺍니다. 여기에는 부가세 10%가 따로 붙습니다. 일반과세자는 그 부가세를 신고할 때 돌려받으니 세지 않고, 간이과세자와 부가세를 안 내는 분은 더해서 뺍니다.'],
  ['남는 돈', '판매가에서 부가세, 원가, 수수료, 배달비를 뺀 돈입니다.'],
];
const limits = [
  ['인건비, 월세, 전기와 가스 요금', '메뉴마다 나눌 수 없어서 넣지 않았습니다. 남는 돈에서 냅니다.'],
  ['세금을 신고할 때 더 빼 주는 것', `채소나 고기처럼 부가세 없이 산 재료의 값 일부를 빼 주는 의제매입세액공제(${law(`${VAT_LAW}/제42조`, '부가가치세법 제42조')})와 카드 매출 공제(${law(`${VAT_LAW}/제46조`, '제46조')})는 넣지 않았습니다. 받는 가게는 여기 나온 것보다 조금 더 남습니다.`],
  ['할인 쿠폰', '가게가 부담하는 할인이 있으면 할인한 값을 판매가에 적으세요.'],
  ['팔지 못하고 버린 음식', '재고와 버린 양은 세지 않습니다.'],
];

const text = `<h2>이렇게 계산합니다</h2>
<ul class="ticks">${rules.map(([name, how]) => `<li><b>${name}</b><br>${keep(how)}</li>`).join('')}</ul>
<h2>원가가 이만큼이면 얼마를 받아야 하나요?</h2>
<p>원가율에 맞춘 판매가입니다. 일반과세자가 받을 값이고 부가세가 들어 있습니다. 100원 단위로 올렸습니다.</p>
${table(['원가', '25%', '30%', '35%', '40%'], ASKS.map(([cost, ...prices]) => [won(cost), ...prices.map(x => x.toLocaleString('ko-KR'))]))}
<h2>배달앱으로 2만 원어치를 팔면 얼마가 빠지나요?</h2>
<p>${OFFICIAL}에 나온 보기입니다. 서울에서 매출이 많은 쪽 35%에 드는 가게의 요율로 계산했습니다.</p>
${table(['빠지는 것', '금액'], [
  [`중개 이용료 ${CASE.cut}%`, won(CASE.price * CASE.cut / 100)],
  [`결제 수수료 ${CASE.pay}%`, won(CASE.price * CASE.pay / 100)],
  ['배달비', won(CASE.fee)],
  ['여기에 붙는 부가세 10%', won(TAKEN.fee + TAKEN.ride - BARE.fee - BARE.ride)],
  ['<b>모두</b>', `<b>${won(TAKEN.fee + TAKEN.ride)}</b>`],
])}
<p>${keep(`주문 금액의 ${((TAKEN.fee + TAKEN.ride) / CASE.price * 100).toFixed(1)}%입니다. 재료값과 음식값에 든 부가세는 따로 나갑니다. 요율은 앱과 가게마다 다르고 자주 바뀌니, 우리 가게의 정산 내역을 보고 위에 적으세요.`)}</p>
<h2>넣지 않은 것</h2>
<ul class="ticks no">${limits.map(([name, how]) => `<li><b>${name}</b><br>${keep(how)}</li>`).join('')}</ul>
<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keep(a)]))}`;

// 파는 메뉴 원가 엑셀로 가는 자리. 파는 동안에만 나온다
const PIC = 'menu-all.png';
const many = MENU
  ? `<div class="probe">
<div><p><b>메뉴가 여러 개인가요?</b></p>
<p>이 계산기는 메뉴를 하나씩 봅니다. 메뉴 원가 엑셀은 재료 300개와 메뉴 100개까지 한 파일에 적고, 원가율과 남는 돈을 한 표로 봅니다. 재료값이 오르면 새 값만 적어도 그 재료를 쓰는 메뉴가 모두 바뀝니다.</p>
<p>저희가 파는 파일이고 ${won(MENU.price)}입니다. 재료 30개, 메뉴 5개까지 적어 볼 수 있는 맛보기 파일은 무료입니다.</p>
<p class="go"><a class="btn" href="${MENU.path}">메뉴 원가 엑셀 보기</a></p></div>
<figure><img src="${asset(`img/${PIC}`)}" ${size(PIC)} alt="메뉴 여덟 가지의 판매가, 원가율, 남는 돈을 매장과 배달로 나눠 한 표에 모은 엑셀 화면" loading="lazy"><figcaption>엑셀의 모아 보기에서 칸 몇 개만 옮긴 그림입니다. 메뉴와 값은 지어낸 것입니다.</figcaption></figure>
</div>
`
  : '';

export async function page() {
  const [script, ...css] = await Promise.all([bundle('../calc/menu-cost.js'), ...['calc', 'vat', 'refund', 'menu-cost'].map(x => bundle(`../calc/${x}.css`))]);
  return shell({
    title: '메뉴 원가 계산기, 식당·카페 식자재 원가계산과 배달 남는 돈',
    desc: '재료를 산 값과 쓰는 양을 적으면 메뉴 하나의 원가와 원가율이 나옵니다. 매장, 포장, 배달마다 부가세와 수수료, 배달비를 뺀 남는 돈과 바라는 원가율에 맞는 판매가도 계산합니다.',
    path: PATH,
    og: 'menu-cost',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>메뉴 원가 계산기</h1>
<p class="lead">재료를 산 값과 쓰는 양을 적으면 메뉴 하나의 원가와 원가율, 남는 돈이 나옵니다.</p>
<noscript><p class="tip">이 도구는 자바스크립트를 켜야 쓸 수 있습니다.</p></noscript>
<div class="two"><div>
${calc}
</div><div>
${mine}
</div></div>
</div>
</div>

<section class="sec desk"><div class="wrap"><div class="text">
${many}${tables(text)}
</div></div></section>

<section class="sec"><div class="wrap">
<h2>함께 쓰는 도구</h2>
<div class="links"><a href="/guide/restaurant-food-cost">음식점 원가율 평균</a><a href="/guide/americano-cost">아메리카노 원가</a><a href="/guide/popular-menu-cost">김밥, 떡볶이, 치킨 원가</a><a href="/guide/monthly-sales-profit">월매출별 남는 돈</a><a href="/guide/labor-cost-ratio">인건비는 매출의 몇 %가 맞나</a><a href="/excel/recipe">레시피표 엑셀 (무료)</a><a href="/excel/stock">재고 엑셀 (무료)</a><a href="/excel/stocktake">재고 조사표 엑셀 (무료)</a><a href="/excel/monthly-profit">월별 손익계산서 엑셀 (무료)</a><a href="/excel/daily-sales">매일 매출 적는 엑셀 (무료)</a><a href="/excel/ledger">매출과 지출 장부 (무료 엑셀)</a><a href="/excel/delivery-settlement">배달앱 정산표 (무료 엑셀)</a><a href="/phone/closing-report">하루 마감 정산</a>${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/korean-vat-calculator">금액 하나에 든 부가세 계산기</a><a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css.join('')}</style>\n</head>`);
}
