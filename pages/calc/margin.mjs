// 마진율 계산 쪽. 칸의 움직임은 margin.js, 셈과 근거는 margin-calc.js 에 있다. 재료를 나눠 적는 음식은 메뉴 원가 계산기(menu-cost.mjs)다
// 오픈마켓의 수수료 요율은 자주 바뀌고 공식 안내를 확인하지 못해 적지 않는다. 손님이 정산 내역을 보고 적는다
import { CALCS } from '../calcs.mjs';
import { menuNote, onlineNote, soldNote } from '../excel-tools.mjs';
import { crumbLd, esc, faq, faqLd, shell } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';
import { law, table, won } from '../wage/pay.mjs';
import { margin, priceOf } from './margin-calc.js';
import { yes } from './parts.mjs';
import { keepWords as keep } from './shared.js';

const PATH = '/calc/margin';
const NAME = '마진 계산기 (마진율, 판매가)';
const n = x => x.toLocaleString('ko-KR');
const pct = x => `${Math.round(x * 1000) / 10}%`;
const PAID = 7000;
const WANTS = [10, 15, 20, 25, 30, 35, 40, 50];
const wrong = margin({ paid: 10000, price: 13000 });
const OFFS = [5, 10, 15, 20].map((off) => {
  const x = margin({ paid: PAID, price: 10000 * (1 - off / 100) });
  return [`${off}%`, won(x.price), `${n(x.left)}원`, pct(x.rate)];
});
const start = margin({ paid: PAID, price: 10000 });
const sale = margin({ paid: PAID, price: 9000 });

const questions = [
  ['마진율과 마크업은 어떻게 다른가요?', `나누는 것이 다릅니다. 7,000원에 사서 10,000원에 팔면 차이는 3,000원입니다. 판매가로 나눈 30%가 마진율이고, 원가로 나눈 ${pct(start.on)}가 마크업입니다. 거래처와 이야기할 때는 어느 쪽인지 먼저 맞추세요.`],
  ['부가세 때문에 남는 돈이 생각보다 적어요.', '판매가 10,000원에는 부가세 909원이 들어 있습니다. 7,000원에 사 온 것에도 636원이 들어 있어서 신고할 때 뺍니다. 그래서 일반과세자가 정말로 남기는 돈은 3,000원이 아니라 2,727원입니다. 마진율은 30%로 같습니다.'],
  ['부가세 없는 물건을 떼 와서 파는데요?', '채소, 과일, 고기, 생선처럼 가공하지 않은 먹을거리는 살 때도 팔 때도 부가세가 없습니다. 그대로 파는 가게는 부가세에서 \'안 냄\'을 고르세요. 사 온 것에는 부가세가 없고 파는 것에는 있으면 \'일반과세자\'를 고르고 \'사 온 값에 부가세가 들어 있어요\'를 끄세요.'],
  ['온라인몰 수수료는 몇 %를 적나요?', '판매자 화면의 정산 내역을 보세요. 정산에서 빠진 수수료를 판매가로 나눈 값이 가장 정확합니다. 판매 수수료와 결제 수수료를 더하고, 부가세까지 넣은 요율을 적으세요. 몰마다 다르고 자주 바뀌어서 미리 적어 두지 않았습니다.'],
  ['광고비는 어디에 넣나요?', '한 달 광고비를 판 개수로 나눠서 배송비 칸에 더하세요.'],
  ['간이과세자는 왜 1.5%인가요?', `소매점과 음식점을 하는 간이과세자는 받은 돈의 15%에 10%를 곱한 만큼을 부가세로 봅니다(${law('부가가치세법시행령/제111조', '부가가치세법 시행령 제111조')}). 한 해 매출이 4,800만 원보다 적으면 내지 않으니 '안 냄'을 고르세요. 도매업은 간이과세자가 될 수 없습니다(${law('부가가치세법시행령/제109조', '제109조')}).`],
  ['적은 것이 이 사이트로 넘어오나요?', '아니요. 계산은 지금 쓰는 휴대폰이나 컴퓨터 안에서만 하고, 저장하지 않습니다.'],
];

const line = (id, name, value, more = '', mode = 'numeric') => `<div id="${id}-field"><label class="line" for="${id}"><span>${name}</span><span class="cell"><input id="${id}" type="text" inputmode="${mode}" enterkeyhint="done" autocomplete="off"${value ? ` value="${value}"` : ''}${more} aria-describedby="${id}-say"></span></label><p class="say" id="${id}-say" role="status"></p></div>`;
const eg = text => ` placeholder="${text}"`;
const pick = (legend, name, list) => `<fieldset class="kind"><legend>${legend}</legend><div>${list.map(([value, text], i) => `<label><input type="radio" name="${name}" value="${value}"${i ? '' : ' checked'}><span>${text}</span></label>`).join('')}</div></fieldset>`;
const calc = `<div class="calc float">
<div class="ask">
${pick('무엇을 알고 싶나요?', 'way', [['rate', '마진율'], ['price', '판매가']])}
${line('paid', '사 온 값', n(PAID))}
${line('price', '판매가', n(10000))}
${line('want', '바라는 마진율', '', eg('30%'), 'decimal').replace('<div id="want-field">', '<div id="want-field" hidden>')}
<div class="faq"><details id="more"><summary>수수료, 배송비, 부가세</summary>
${line('fee', '수수료', '', eg('0%'), 'decimal')}
${line('ship', '배송비, 포장비', '', eg('0원'))}
${pick('부가세', 'tax', [['plain', '일반과세자'], ['easy', '간이과세자'], ['none', '안 냄']])}
<div id="taxed-field">${yes('taxed', '사 온 값에 부가세가 들어 있어요').replace('id="taxed"', 'id="taxed" checked')}</div>
</details></div>
<p class="say bad" id="wrong" role="status"></p>
</div>
<div id="out" aria-live="polite">
<dl class="answer"><div><dt><span id="l-top"></span> <small id="example">(예시)</small></dt><dd id="o-top"></dd></div><div><dt id="l-next"></dt><dd id="o-next"></dd></div></dl>
<p class="why" id="why"></p>
<dl class="few" id="few"></dl>
</div>
</div>
<p class="tip">상품이 여럿이면 <a href="/excel/margin-calculator">마진 계산기 엑셀</a>(무료)에 줄줄이 적고, 몰마다 얼마 남는지 견주어 보세요.</p>
<p class="note">금액은 모두 부가세를 넣은 것으로 적으세요. 월세와 인건비는 넣지 않았습니다. 적은 것은 저장하지 않습니다.</p>`;

const side = `<h2>이렇게 셈합니다</h2>
<ul class="ticks"><li><b>마진율</b><br>(판매가 - 원가) ÷ 판매가입니다. 7,000원에 사서 10,000원에 팔면 30%입니다.</li><li><b>판매가</b><br>원가 ÷ (1 - 마진율)입니다. 7,000 ÷ 0.7은 10,000원입니다.</li><li><b>수수료가 있으면</b><br>원가 ÷ (1 - 마진율 - 수수료율)입니다.</li><li><b>부가세</b><br>일반과세자는 판 것의 부가세에서 산 것의 부가세를 빼고 냅니다(${law('부가가치세법/제38조', '부가가치세법 제38조')}). 남는 돈에서는 뺐습니다.</li></ul>
${onlineNote()}<h2>음식을 만들어 판다면</h2>
<p>재료가 여럿이면 <a href="/calc/menu-cost">메뉴 원가 계산기</a>가 맞습니다. 배달앱으로 파는 것은 <a href="/calc/delivery-app-fee">배달앱 수수료 계산기</a>에서 봅니다.</p>
${menuNote()}`;

const text = `<h2 id="table">원가에 얼마를 곱하면 되나요?</h2>
${table(['바라는 마진율', '원가에 곱할 수', '원가 10,000원이면'], WANTS.map(want => [`${want}%`, (1 / (1 - want / 100)).toFixed(3).replace(/0+$/, '').replace(/\.$/, ''), `<b>${won(priceOf({ paid: 10000, want }))}</b>`]), '10원 단위로 올렸습니다. 수수료와 배송비는 넣지 않았습니다.')}
<p>많이 틀리는 것이 30%를 남기려고 1.3을 곱하는 것입니다. 10,000원짜리를 13,000원에 팔면 마진율은 ${pct(wrong.rate)}입니다. 30%를 남기려면 ${won(priceOf({ paid: 10000, want: 30 }))}을 받아야 합니다.</p>
<h2 id="sale">할인하면 마진은 얼마나 줄어드나요?</h2>
<p>7,000원에 사서 10,000원에 팔던 물건입니다. 일반과세자가 하나 팔 때 ${won(start.left)}이 남습니다.</p>
${table(['할인', '판매가', '남는 돈', '마진율'], OFFS)}
<p>10%만 깎아도 남는 돈은 ${won(start.left)}에서 ${won(sale.left)}으로 줄어듭니다. 전과 똑같이 벌려면 100개 팔던 것을 ${Math.ceil(100 * start.left / sale.left)}개 팔아야 합니다.</p>
<h2 id="deal">거래처에 줄 때는</h2>
<p>도매로 넘길 때도 셈은 같습니다. 거래처마다 값이 다르면 견적서와 거래명세서에 적은 단가를 한곳에 모아 두세요. 단가가 부가세를 뺀 값인지 넣은 값인지도 함께 적어야 다툼이 없습니다. <a href="/guide/how-to-write-quote">견적서 쓰는 법</a>과 <a href="/guide/how-to-write-delivery-statement">거래명세서 쓰는 법</a>이 있습니다.</p>
${soldNote(['statement'])}<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keep(a)]))}`;

export async function page() {
  const [script, css] = await Promise.all([bundle('../calc/margin.js'), bundle('../calc/margin.css')]);
  return shell({
    title: '마진 계산기, 마진율로 판매가 구하기 (부가세·수수료 포함)',
    desc: '사 온 값과 판매가를 적으면 마진율과 남는 돈이 나옵니다. 바라는 마진율을 적으면 받을 판매가를 알려 줍니다. 부가세와 수수료도 넣습니다.',
    path: PATH,
    og: 'margin',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>하나 팔면 얼마가 남나요?</h1>
<p class="lead">사 온 값과 판매가를 적으면 마진율이 나옵니다. 마진율을 정하고 판매가를 찾을 수도 있습니다.</p>
<noscript><p class="tip">이 도구는 자바스크립트를 켜야 쓸 수 있습니다.</p></noscript>
<div class="two"><div>
${calc}
</div><div>
${side}
</div></div>
</div>
</div>

<section class="sec desk"><div class="wrap"><div class="text">
${text}
</div></div></section>

<section class="sec"><div class="wrap">
<h2>함께 쓰는 도구</h2>
<div class="links"><a href="/excel/margin-calculator">마진 계산기 엑셀</a><a href="/excel/statement">거래명세서 엑셀</a><a href="/excel/stock">재고 엑셀</a>${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css}</style>\n</head>`);
}
