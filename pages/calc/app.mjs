// 배달앱 수수료 계산 쪽. 칸의 움직임은 app.js, 셈과 요율의 근거는 app-calc.js 에 있다. 재료부터 적어 메뉴 하나를 보는 것은 메뉴 원가 계산기(menu-cost.mjs)다
// 요율은 2028년 2월까지로 정해져 있지만 재협상과 상한제 이야기가 있다. 소식이 나오면 TIERS 와 이 글을 고친다
import { CALCS } from '../calcs.mjs';
import { menuNote, profitNote } from '../excel-tools.mjs';
import { crumbLd, esc, faq, faqLd, shell } from '../lib.mjs';
import { priceFor, sell } from '../menu/cost.js';
import { bundle } from '../phone/build.mjs';
import { YEAR, table, won } from '../wage/pay.mjs';
import { PAY, TIERS, order } from './app-calc.js';
import { yes } from './parts.mjs';
import { keepWords as keep } from './shared.js';

const PATH = '/calc/delivery-app-fee';
const NAME = '배달앱 수수료 계산기 (배민, 쿠팡이츠)';
const BAEMIN = '<a href="https://ceo.baemin.com/guide/12699">배민외식업광장</a>';
const OFFICIAL = '<a href="https://www.mafra.go.kr/bbs/home/793/587683/download.do">농림축산식품부 설명자료</a>';
const n = x => x.toLocaleString('ko-KR');
const top = { cut: TIERS[0][1], fee: TIERS[0][3] };
const at = (price, more) => order({ price, ...top, ...more });
const pct = x => `${(x * 100).toFixed(1)}%`;
const main = at(20000);
const twin = at(40000);

// 매장에서 받는 값과 똑같이 남기려면. 일반과세자이고 재료비는 같다
const shop = { tax: 'plain', cut: top.cut, pay: PAY, fee: top.fee };
export const SAME = [15000, 20000, 30000].map(price => [price, priceFor(0, 'ride', shop, { left: sell(price, 0, 'hall', shop).left })]);

const questions = [
  ['우리 가게가 어느 구간인지 어떻게 아나요?', '배민은 배민셀프서비스의 사업자 정보에 나옵니다. 최근 석 달의 배민배달 매출로 정하고 석 달마다 바뀝니다. 쿠팡이츠는 달마다 매출을 봅니다. 먼저 7.8%로 떼고, 구간이 낮으면 다음 달에 차이를 돌려준다고 알려져 있습니다.'],
  ['결제 수수료가 3%보다 낮게 나와요.', '매출이 작은 가게는 결제 수수료를 깎아 줍니다. 배민은 1.5%~3%라고 안내합니다. 정산 내역에 나온 요율을 적으면 그대로 셈합니다.'],
  ['손님이 낸 배달팁은 어떻게 하나요?', '음식값에 넣지 마세요. 배민배달과 쿠팡이츠처럼 앱이 배달까지 맡는 주문은 가게가 정해진 배달비만 냅니다. 가게가 배달대행을 따로 부르면 \'직접 적기\'를 고르고, 대행비에서 받은 배달팁을 뺀 금액을 배달비에 적으세요.'],
  ['할인 쿠폰은 어떻게 셈하나요?', '가게가 낸 할인만 적으세요. 배민은 가게가 낸 음식값 할인을 빼고 수수료를 셈합니다. 할인하기 전 금액으로 떼는 앱도 있으니 정산 내역을 보고 고르세요.'],
  ['광고비도 들어 있나요?', '아니요. 클릭마다 나가는 광고비는 주문마다 달라서 넣지 않았습니다. 한 달 광고비를 앱 주문 수로 나누면 한 건에 얼마인지 나옵니다. 그만큼 더 빼고 보세요.'],
  ['통장에 들어온 돈을 매출로 신고하면 되나요?', '아니요. 부가세를 신고할 때는 수수료를 떼기 전 금액이 매출입니다. 뗀 수수료는 산 것으로 따로 적습니다. <a href="/guide/delivery-app-vat">배달앱 매출을 신고서에 적는 법</a>에 칸까지 적어 두었습니다.'],
  ['포장 주문도 되나요?', '\'직접 적기\'를 고르고 정산 내역에 나온 포장 중개 이용료를 적은 다음, 배달비에 0을 적으세요.'],
  ['적은 것이 이 사이트로 넘어오나요?', '아니요. 계산은 지금 쓰는 휴대폰이나 컴퓨터 안에서만 하고, 저장하지 않습니다.'],
];

const line = (id, name, value, more = '', small = '') => `<div id="${id}-field"><label class="line" for="${id}"><span>${name}${small && `<small>${small}</small>`}</span><span class="cell"><input id="${id}" type="text" inputmode="${['cut', 'pay'].includes(id) ? 'decimal' : 'numeric'}" enterkeyhint="done" autocomplete="off"${value ? ` value="${value}"` : ''}${more} aria-describedby="${id}-say"></span></label><p class="say" id="${id}-say" role="status"></p></div>`;
const eg = text => ` placeholder="${text}"`;
const calc = `<div class="calc float">
<div class="ask">
${line('price', '음식값', n(20000))}
<div><label class="tier" for="tier">앱 매출이 어느 쪽인가요?<span class="cell"><select id="tier">${TIERS.map(([name, cut], i) => `<option value="${i || ''}">${name} · ${cut}%</option>`).join('')}<option value="9">직접 적기</option></select></span></label></div>
${line('cut', '중개 이용료', '', eg('7.8%')).replace('<div id="cut-field">', '<div id="cut-field" hidden>')}
${line('fee', '배달비', '', eg(n(top.fee)))}
<p class="help" id="fee-help"></p>
${line('cost', '재료비', '', eg('안 적어도 돼요'))}
<div class="faq"><details id="more"><summary>할인, 결제 수수료, 부가세</summary>
${line('off', '가게가 내는 할인', '', eg('0원'))}
<div id="before-field" hidden>${yes('before', '할인하기 전 금액으로 수수료를 떼는 앱이에요')}</div>
${line('pay', '결제 수수료', '', eg(`${PAY}%`))}
<fieldset class="kind"><legend>부가세</legend><div>${[['plain', '일반과세자'], ['easy', '간이과세자'], ['none', '안 냄']].map(([value, name], i) => `<label><input type="radio" name="tax" value="${value}"${i ? '' : ' checked'}><span>${name}</span></label>`).join('')}</div></fieldset>
</details></div>
<p class="say bad" id="wrong" role="status"></p>
</div>
<div id="out" aria-live="polite">
<dl class="answer"><div><dt>통장에 들어올 돈 <small id="example">(예시)</small></dt><dd id="o-bank"></dd></div><div><dt>앱이 떼는 돈</dt><dd id="o-taken"></dd></div></dl>
<dl class="few" id="few"></dl>
<div class="left" id="left-box" hidden><b>남는 돈 <span id="o-left"></span></b><p id="left-why"></p></div>
</div>
</div>
<p class="note">앱이 배달까지 맡는 주문(배민배달, 쿠팡이츠)의 셈입니다. 요율은 바뀔 수 있으니 앱의 정산 내역과 견주어 보세요. 적은 것은 저장하지 않습니다.</p>`;

const side = `<h2>주문 한 건에서 넷이 빠집니다</h2>
<ul class="ticks"><li><b>중개 이용료</b><br>음식값의 2.0%~7.8%입니다. 앱 매출이 적은 가게일수록 낮습니다.</li><li><b>결제 수수료</b><br>${keep('음식값의 3%쯤입니다. 매출이 작은 가게는 1.5%까지 내려갑니다.')}</li><li><b>배달비</b><br>한 건마다 1,900원~3,400원입니다. 구간과 지역에 따라 다릅니다.</li><li><b>부가세</b><br>위 셋에 10%가 더 붙습니다. 일반과세자는 부가세를 신고할 때 돌려받습니다.</li></ul>
<h2>재료부터 적어 보려면</h2>
<p><a href="/calc/menu-cost">메뉴 원가 계산기</a>에 산 값과 쓰는 양을 적으면 한 그릇의 재료비가 나옵니다. 그 금액을 여기의 재료비에 적으세요.</p>
<p>정산 내역과 통장에 들어온 돈이 맞는지는 <a href="/excel/delivery-settlement">배달앱 정산표 엑셀</a>에서 맞춰 봅니다. 무료입니다.</p>
<p>가게에서 받는 카드는 <a href="/calc/card-fee">카드 수수료 계산기</a>에서 봅니다.</p>
${profitNote()}${menuNote()}`;

const text = `<h2 id="amount">얼마어치를 시키면 몇 %가 빠지나요?</h2>
${table(['음식값', '앱이 떼는 돈', '들어올 돈', '떼이는 몫'], [12000, 15000, 20000, 30000, 40000].map((price) => {
  const x = at(price);
  return [won(price), n(x.taken), `<b>${n(x.bank)}</b>`, pct(x.share)];
}), `중개 이용료 ${top.cut}%, 결제 수수료 ${PAY}%, 배달비 ${won(top.fee)}인 가게입니다. 부가세 10%까지 넣었습니다.`)}
<p>${keep(`배달비는 얼마를 시켜도 한 건에 한 번 나갑니다. 그래서 2만 원 주문은 ${pct(main.share)}가 빠지고, 4만 원 주문은 ${pct(twin.share)}가 빠집니다. 최소 주문 금액을 올리거나 함께 시킬 것을 두면 떼이는 몫이 줄어듭니다.`)}</p>
<h2 id="tier-table">구간마다 얼마나 다른가요?</h2>
${table(['앱 매출 순위', '중개', '배달비', '2만 원 주문'], TIERS.map(([name, cut, low, high], i) => [i ? name : '35%까지', `${cut}%`, `${n(low)}~${n(high)}`, `<b>${n(order({ price: 20000, cut, fee: high }).bank)}</b>`]), '맨 오른쪽은 배달비가 가장 많을 때 통장에 들어올 돈입니다. 새로 시작한 가게는 첫 줄입니다. 단위는 원입니다.')}
<p>배민이 안내하는 표입니다(${BAEMIN}). ${keep('2025년 2월 26일부터 2028년 2월 25일까지입니다.')} 쿠팡이츠도 구간과 요율이 같다고 보도되었습니다. 저희가 쿠팡이츠의 안내를 직접 확인하지는 못했습니다.</p>
<h2 id="same">매장과 똑같이 남기려면 배달은 얼마를 받아야 하나요?</h2>
${table(['매장에서 받는 값', '배달에서 받을 값', '더 받는 돈'], SAME.map(([price, ride]) => [won(price), `<b>${won(ride)}</b>`, won(ride - price)]), '일반과세자이고 재료비가 같을 때입니다. 포장 용기 값과 광고비는 넣지 않았습니다. 100원 단위로 올렸습니다.')}
<p>이만큼 올리면 손님이 줄 수 있습니다. 값을 다 올리기 어려우면 배달에서는 남는 돈이 큰 메뉴를 앞에 두세요. 무엇이 많이 남는지는 <a href="/guide/restaurant-food-cost">원가율과 메뉴 값 정하는 법</a>에 적었습니다.</p>
<h2 id="official">셈이 맞는지는 이렇게 봤습니다</h2>
<p>${OFFICIAL}(2025년 5월 7일)에 2만 원 주문의 보기가 나옵니다. 중개 ${won(main.cut)}, 결제 ${won(main.pay)}, 배달비 ${won(main.fee)}, 부가세 ${won(main.vat)}을 더해 ${won(main.taken)}입니다. 이 계산기의 답과 같습니다.</p>
<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keep(a)]))}`;

export async function page() {
  const [script, css] = await Promise.all([bundle('../calc/app.js'), bundle('../calc/app.css')]);
  return shell({
    title: `배달앱 수수료 계산기 ${YEAR}, 배민·쿠팡이츠 입금액`,
    desc: '음식값만 적으면 중개 이용료, 결제 수수료, 배달비, 부가세를 뺀 입금액이 나옵니다. 재료비를 적으면 남는 돈까지 보입니다.',
    path: PATH,
    og: 'delivery-app-fee',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>배달앱으로 팔면 통장에 얼마가 들어오나요?</h1>
<p class="lead">음식값을 적으면 중개 이용료, 결제 수수료, 배달비를 뺀 돈이 나옵니다.</p>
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
<div class="links"><a href="/calc/menu-cost">메뉴 원가 계산기</a><a href="/guide/restaurant-food-cost">음식점 원가율 평균</a><a href="/guide/delivery-app-vat">배달앱 부가세 신고</a>${CALCS.filter(c => ![PATH, '/calc/menu-cost'].includes(c.path)).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css}</style>\n</head>`);
}
