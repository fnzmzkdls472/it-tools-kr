// 카드 수수료 쪽. 칸의 움직임은 card.js, 셈과 근거는 card-calc.js 에 있다
// 요율은 반기마다(2월과 8월 중순) 금융위원회가 새로 알린다. 그때 card-calc.js 의 TIERS 와 이 글의 날짜를 본다
import { CALCS } from '../calcs.mjs';
import { menuNote, profitNote } from '../excel-tools.mjs';
import { crumbLd, esc, faq, faqLd, shell } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';
import { law, table, won } from '../wage/pay.mjs';
import { BACK, COMMON, TIERS, cardFee } from './card-calc.js';
import { yes } from './parts.mjs';
import { keepWords as keep } from './shared.js';

const PATH = '/calc/card-fee';
const NAME = '카드 수수료 계산기 (영세·중소 가맹점)';
const n = x => x.toLocaleString('ko-KR');
const NEWS = '<a href="https://www.korea.kr/briefing/pressReleaseView.do?newsId=156744524">금융위원회 보도자료</a>';
const LAW = law('부가가치세법/제46조', '부가가치세법 제46조');
const [CARD, CHECK] = [1e7, 5e6];
// 한 해에 카드로 받은 돈. 신용카드와 체크카드가 2 대 1 일 때
const YEARS = [[1e8, 'a'], [2e8, 'a'], [4e8, 'b'], [7e8, 'c']].map(([sales, tier]) => {
  const p = cardFee({ card: sales * 2 / 3, check: sales / 3, tier }); // 한 해치를 한꺼번에 넣는다
  return [`${sales / 1e8}억 원`, won(p.month), `<b>${won(Math.min(sales * BACK.rate / 100, BACK.most))}</b>`];
});
const late = Math.round(5e7 * (COMMON - TIERS[0].card) / 100);

const questions = [
  ['우대 수수료는 따로 신청하나요?', '아니요. 카드사가 국세청 자료로 매출을 확인해서 반기마다 저절로 정합니다. 2월 중순과 8월 중순에 바뀝니다.'],
  ['내 가게 요율은 어디서 보나요?', '여신금융협회의 \'가맹점 매출거래정보 통합조회 시스템\'(cardsales.or.kr)이나 \'카드매출조회\' 앱에 들어가서 마이페이지의 가맹점 수수료율을 보세요.'],
  ['한 해 매출은 카드로 받은 것만 세나요?', '아니요. 현금까지 넣은 가게 전체의 매출입니다. 카드사는 국세청에 신고된 매출을 봅니다.'],
  ['배달앱이나 온라인몰로 받은 돈도 이 요율인가요?', '카드사의 몫은 같은 구간을 씁니다. 그런데 배달앱과 결제대행사(PG)는 자기 몫을 더해서 떼니 정산 내역의 요율을 보셔야 합니다. 배달앱은 배달앱 수수료 계산기에서 따로 봅니다.'],
  ['현금영수증을 끊은 것도 부가세에서 깎아 주나요?', '네. 카드와 현금영수증을 더해서 1.3%이고, 둘을 더한 것이 한 해 1,000만 원까지입니다. 이 계산기는 카드로 받은 것만 셉니다.'],
  ['낼 부가세가 적으면 남는 공제는 돌려주나요?', '아니요. 낼 부가세가 0원이 될 때까지만 깎아 줍니다.'],
  ['손님에게 카드 수수료를 더 받아도 되나요?', `안 됩니다. 카드로 낸다고 값을 더 받거나 거절하면 안 되고, 수수료를 손님에게 넘기는 것도 안 됩니다(${law('여신전문금융업법/제19조', '여신전문금융업법 제19조')}).`],
];

const line = (id, name, value, more = '', mode = 'numeric') => `<div id="${id}-field"><label class="line" for="${id}"><span>${name}</span><span class="cell"><input id="${id}" type="text" inputmode="${mode}" enterkeyhint="done" autocomplete="off"${value ? ` value="${value}"` : ''}${more} aria-describedby="${id}-say"></span></label><p class="say" id="${id}-say" role="status"></p></div>`;
const calc = `<div class="calc float">
<div class="ask">
<fieldset class="kind tiers"><legend>가게의 한 해 매출은요?</legend><div>${[...TIERS.map(x => [x.key, x.name]), ['etc', '30억 넘음, 새로 연 가게']].map(([value, name], i) => `<label><input type="radio" name="tier" value="${value}"${i ? '' : ' checked'}><span>${name}</span></label>`).join('')}</div></fieldset>
${line('rate', '내 카드 수수료율', '', ` placeholder="${COMMON}%"`, 'decimal').replace('<div id="rate-field">', '<div id="rate-field" hidden>')}
${line('card', '한 달 신용카드 매출', n(CARD))}
${line('check', '한 달 체크카드 매출', n(CHECK))}
<div id="person-field">${yes('person', '개인사업자이고 주로 손님에게 팔아요').replace('id="person"', 'id="person" checked')}</div>
</div>
<div id="out" aria-live="polite">
<dl class="answer"><div><dt>한 달 카드 수수료 <small id="example">(예시)</small></dt><dd id="o-month"></dd></div><div><dt>부가세에서 깎아 주는 돈 (1년)</dt><dd id="o-back"></dd></div></dl>
<p class="why" id="why"></p>
<dl class="few" id="few"></dl>
</div>
</div>
<p class="note">카드 매출은 부가세를 넣은 금액으로 적으세요. 카드사는 한 건마다 셈해서 몇십 원쯤 다를 수 있습니다. 적은 것은 저장하지 않습니다.</p>`;

const side = `<h2>이렇게 셈합니다</h2>
<ul class="ticks"><li><b>수수료</b><br>카드로 받은 돈에 <a href="#rates">가게 매출에 맞는 요율</a>을 곱합니다. 신용카드와 체크카드의 요율이 다릅니다.</li><li><b>부가세에서 깎아 주는 돈</b><br>카드로 받은 돈의 ${BACK.rate}%입니다. 한 해에 1,000만 원까지이고, 낼 부가세보다 많이 깎아 주지는 않습니다(${LAW}).</li></ul>`;

const text = `<h2 id="rates">2027년 카드 수수료율</h2>
${table(['한 해 매출', '신용카드', '체크카드'], TIERS.map(x => [x.name, `<b>${x.card.toFixed(2)}%</b>`, `${x.check.toFixed(2)}%`]), `${NEWS}의 요율입니다. 2026년 8월 14일에 다시 정할 때도 같았고, 다음은 2027년 2월 중순입니다.`)}
<p>30억 원이 넘거나 새로 연 가게는 이 표를 쓰지 않습니다. 카드사와 정한 요율을 적으세요. 처음 숫자 ${COMMON}%는 금융위원회가 자료에서 보기로 든 것입니다.</p>
<h2 id="back">카드로 받으면 부가세를 깎아 줍니다</h2>
<p>손님에게 파는 개인사업자는 카드와 현금영수증으로 받은 돈의 ${BACK.rate}%를 낼 부가세에서 뺍니다. 한 해에 1,000만 원까지입니다. 2027년 12월 31일까지 이 요율이고 그 뒤에는 1%, 500만 원으로 줄어들 예정입니다(${LAW}).</p>
${table(['한 해 카드 매출', '1년 수수료', '부가세에서 빼는 돈'], YEARS, '신용카드와 체크카드가 2 대 1이고, 한 해 매출이 카드 매출과 같은 구간일 때입니다.')}
<p>한 해 매출이 3억 원까지인 가게는 수수료보다 깎아 주는 돈이 훨씬 많습니다.</p>
<ul>
<li><b>되는 곳</b><br>음식점, 카페, 소매점, 미용실, 숙박업처럼 주로 손님에게 파는 개인사업자입니다. 지난해 매출이 부가세를 빼고 10억 원까지여야 합니다. 간이과세자도 됩니다.</li>
<li><b>안 되는 곳</b><br>법인, 지난해 매출이 10억 원을 넘은 곳, 주로 사업자에게 파는 도매와 제조업입니다.</li>
<li><b>받는 법</b><br>부가세 신고서의 '신용카드매출전표등 발행공제' 칸에 적습니다. 저절로 빠지지 않으니 신고할 때 꼭 보세요.</li>
</ul>
<p>이번 1월에 낼 부가세가 얼마인지는 <a href="/calc/vat">부가세 계산기</a>에서 봅니다.</p>
<h2 id="new">새로 연 가게는 나중에 돌려받습니다</h2>
<p>문을 연 지 얼마 안 된 가게는 매출을 몰라서 처음에는 높은 요율로 뗍니다. 카드사가 매출을 확인한 뒤 우대 요율에 들면, 그동안 더 뗀 수수료를 돌려줍니다.</p>
<ul>
<li><b>언제</b><br>2025년 하반기에 연 가게는 2026년 2월에 우대 요율이 정해지고 3월 31일까지 돌려주기로 했습니다(${NEWS}). 2026년 7월부터 12월 사이에 열었다면 올해 2월과 3월에 같은 차례가 돌아옵니다. 정확한 날짜는 2월에 나옵니다.</li>
<li><b>얼마나</b><br>신용카드로 5,000만 원을 받는 동안 ${COMMON}%를 떼였고 3억 원까지의 가게로 정해지면 ${won(late)}입니다.</li>
<li><b>확인하는 곳</b><br>cardsales.or.kr의 '수수료 환급액 조회'에서 봅니다. 돈은 카드 대금을 받는 통장으로 들어옵니다. 그사이에 문을 닫았어도 대상입니다.</li>
</ul>
<h2 id="book">통장에 들어온 돈이 맞는지 보려면</h2>
<p>카드 대금은 수수료를 뗀 뒤에 며칠 늦게 들어와서 판 돈과 들어온 돈이 늘 다릅니다. 날마다 판 돈을 카드와 현금으로 나눠 적어 두면 맞춰 보기가 쉽습니다. <a href="/excel/daily-sales">무료 일일 매출 엑셀</a>을 쓰시면 됩니다.</p>
${profitNote()}${menuNote()}<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keep(a)]))}`;

export async function page() {
  const [script, css] = await Promise.all([bundle('../calc/card.js'), bundle('../calc/card.css')]);
  return shell({
    title: '카드 수수료 계산기 2027, 영세·중소 가맹점 수수료율',
    desc: '한 달 카드 매출을 적으면 카드사가 떼는 수수료와 부가세에서 깎아 주는 1.3%가 나옵니다. 매출 3억, 5억, 10억, 30억 원 구간의 요율과 새 가게가 돌려받는 돈도 정리했습니다.',
    path: PATH,
    og: 'card-fee',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>카드 수수료, 한 달에 얼마나 떼나요?</h1>
<p class="lead">가게 매출을 고르고 카드로 받은 돈을 적으세요. 부가세를 신고할 때 돌려받는 몫도 함께 나옵니다.</p>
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
<div class="links"><a href="/excel/daily-sales">일일 매출 엑셀</a><a href="/guide/vat-input-tax">부가세에서 빼는 매입세액</a><a href="/excel/margin-calculator">마진 계산기 엑셀 (무료)</a>${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css}</style>\n</head>`);
}
