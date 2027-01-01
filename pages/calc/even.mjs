// 한 달에 남는 돈과 손익분기점을 셈하는 쪽. 칸의 움직임은 even.js, 셈은 even-calc.js 에 있다
import { CALCS } from '../calcs.mjs';
import { menuNote, profitNote } from '../excel-tools.mjs';
import { crumbLd, esc, faq, faqLd, shell } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';
import { table, won } from '../wage/pay.mjs';
import { AVERAGE, DAYS, month, salesFor } from './even-calc.js';
import { yes } from './parts.mjs';
import { keepWords as keep } from './shared.js';

const PATH = '/calc/break-even';
const NAME = '손익분기점 계산기 (한 달에 남는 돈)';
const n = x => x.toLocaleString('ko-KR');
const SURVEY = '<a href="https://www.korea.kr/briefing/pressReleaseView.do?newsId=156751549">농림축산식품부, 2025년 외식업체 경영실태조사</a>';
// 지어낸 식당의 한 달
export const SHOP = { sales: 22e6, food: 8e6, fee: 6e5, staff: 3e6, rent: 18e5, etc: 14e5 };
const now = month(SHOP);
const man = x => `${n(Math.ceil(x / 1e4))}만 원`;
const GOALS = [0, 2e6, 3e6, 4e6, 5e6].map(goal => [goal, salesFor(goal, now)]);
// 하나씩 바꿔 보면
const TRY = [
  ['재료비를 5% 아끼면', month({ ...SHOP, food: SHOP.food * 0.95 })],
  ['값을 5% 올리면 (손님 수는 그대로)', month({ ...SHOP, sales: SHOP.sales * 1.05, fee: SHOP.fee * 1.05 })],
  ['손님이 5% 늘면', month({ ...SHOP, sales: SHOP.sales * 1.05, food: SHOP.food * 1.05, fee: SHOP.fee * 1.05 })],
  ['월세를 5% 깎으면', month({ ...SHOP, rent: SHOP.rent * 0.95 })],
];

const questions = [
  ['손익분기점은 무엇인가요?', '남지도 모자라지도 않는 매출입니다. 이만큼을 팔면 재료비와 인건비, 월세를 모두 내고 0원이 남습니다. 그보다 더 파는 만큼이 사장님 몫이 됩니다.'],
  ['사장님 월급은 어디에 넣나요?', '넣지 않았습니다. 여기에 나온 남는 돈에서 사장님이 가져갑니다. 내 월급까지 본전에 넣어 보려면 직원 인건비에 더해 적으세요.'],
  ['대출 이자와 원금은요?', '이자는 \'그 밖\'에 넣으세요. 원금은 비용이 아니지만 통장에서는 나갑니다. 매달 나갈 돈을 보려는 것이면 원금도 함께 넣어 보세요.'],
  ['산 것의 부가세는 빼고 적나요?', '일반과세자라면 세금계산서나 카드 영수증에 따로 적힌 부가세는 신고할 때 돌려받으니 빼고 적는 것이 맞습니다. 쌀, 채소, 고기처럼 부가세가 없는 것은 산 값 그대로 적으세요. 어림으로 볼 때는 낸 돈을 그대로 적어도 됩니다. 그러면 남는 돈이 조금 적게 나옵니다.'],
  ['간이과세자는 어떻게 하나요?', '\'매출에 부가세 10%가 들어 있어요\'를 끄세요. 낼 부가세가 있으면 \'그 밖\'에 더하세요.'],
  ['냉장고나 인테리어에 쓴 돈은요?', '한 번에 나간 큰돈은 쓸 달수로 나누어 \'그 밖\'에 적으세요. 600만 원짜리를 5년 쓸 것이면 한 달에 10만 원입니다.'],
  ['소득세도 빠졌나요?', '아니요. 남는 돈에서 5월에 종합소득세를 냅니다. 얼마인지는 가게마다 크게 달라서 넣지 않았습니다.'],
  ['적은 것이 이 사이트로 넘어오나요?', '아니요. 계산은 지금 쓰는 휴대폰이나 컴퓨터 안에서만 하고, 저장하지 않습니다.'],
];

const line = (id, name, value, small = '', more = '') => `<div><label class="line" for="${id}"><span>${name}${small && `<small>${small}</small>`}</span><span class="cell"><input id="${id}" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off"${value ? ` value="${n(value)}"` : ''}${more} aria-describedby="${id}-say"></span></label><p class="say" id="${id}-say" role="status"></p></div>`;
const calc = `<div class="calc float">
<div class="ask">
${line('sales', '한 달 매출', SHOP.sales)}
${line('food', '재료비', SHOP.food)}
${line('staff', '인건비', SHOP.staff)}
${line('rent', '월세', SHOP.rent)}
${line('etc', '그 밖', SHOP.etc)}
<p class="help">그 밖에는 전기, 가스, 통신비, 보험료, 광고비, 이자를 더해 적으세요.</p>
<div class="faq"><details id="more"><summary>수수료, 영업일, 객단가, 부가세</summary>
${line('fee', '수수료', SHOP.fee)}
<p class="help">카드와 배달앱이 뗀 돈입니다.</p>
${line('days', '영업일', '', '', ` placeholder="${DAYS}일"`)}
${line('each', '객단가', '', '', ' placeholder="예: 12,000"')}
<p class="help">객단가는 손님 한 분이 쓰는 돈입니다. 적으면 본전이 되는 손님 수도 나옵니다.</p>
${yes('taxed', '매출에 부가세 10%가 들어 있어요').replace('id="taxed"', 'id="taxed" checked')}
</details></div>
</div>
<div id="out" aria-live="polite">
<dl class="answer"><div><dt><span id="l-top"></span> <small id="example">(예시)</small></dt><dd id="o-top"></dd></div><div><dt>본전이 되는 매출</dt><dd id="o-even"></dd></div></dl>
<p class="why" id="why"></p>
<dl class="few" id="few"></dl>
</div>
</div>
<p class="note">처음에 나온 숫자는 지어낸 식당의 것입니다. 남는 돈은 사장님 월급과 소득세를 빼기 전입니다. 괄호 안은 음식점의 평균입니다. 적은 것은 저장하지 않습니다.</p>`;

const side = `<h2>이렇게 셈합니다</h2>
<ul class="ticks"><li><b>매출을 따라가는 돈</b><br>재료비와 수수료입니다. 많이 팔면 함께 늘어납니다.</li><li><b>똑같이 나가는 돈</b><br>인건비, 월세, 그 밖입니다. 한 그릇도 못 팔아도 나갑니다.</li><li><b>본전이 되는 매출</b><br>똑같이 나가는 돈 ÷ (1 - 매출을 따라가는 몫)입니다.</li></ul>
<h2>숫자를 모르겠으면</h2>
<p>한 달 재료비는 <a href="/guide/restaurant-food-cost#mine">쓴 재료 세는 법</a>, 직원에게 드는 돈은 <a href="/calc/staff-cost">직원 인건비 계산기</a>, 배달앱이 떼는 돈은 <a href="/calc/delivery-app-fee">배달앱 수수료 계산기</a>에서 봅니다.</p>
${profitNote()}${menuNote()}`;

const text = `<h2 id="average">다른 음식점은 어디에 얼마를 쓰나요?</h2>
${table(['나가는 곳', '평균', '예시 식당'], [
  ['재료비', `${AVERAGE.food}%`, `${(SHOP.food / now.base * 100).toFixed(1)}%`],
  ['직원 인건비', `${AVERAGE.staff}%`, `${(SHOP.staff / now.base * 100).toFixed(1)}%`],
  ['월세', `${AVERAGE.rent}%`, `${(SHOP.rent / now.base * 100).toFixed(1)}%`],
  ['그 밖(수수료, 관리비, 세금)', `${AVERAGE.etc}%`, `${((SHOP.fee + SHOP.etc) / now.base * 100).toFixed(1)}%`],
  ['<b>사장님 몫을 빼기 전에 남는 돈</b>', '<b>25%쯤</b>', `<b>${(now.rate * 100).toFixed(1)}%</b>`],
], `매출에서 차지하는 몫입니다. 평균은 음식점과 카페 3,138곳의 2024년 실적입니다(${SURVEY}).`)}
<p>같은 조사에서 사장님과 가족의 인건비 16.6%까지 빼면 남는 돈은 매출의 8.7%였습니다.</p>
<h2 id="goal">얼마를 남기려면 얼마를 팔아야 하나요?</h2>
<p>예시 식당은 매출의 ${(now.moving * 100).toFixed(0)}%가 재료비와 수수료로 나가고, 달마다 ${man(now.fixed)}이 똑같이 나갑니다.</p>
${table(['한 달에 남길 돈', '한 달 매출', `하루 매출(${DAYS}일)`], GOALS.map(([goal, sales]) => [goal ? man(goal) : '0원 (본전)', `<b>${man(sales)}</b>`, man(sales / DAYS)]), '매출은 부가세를 넣은 금액입니다.')}
<h2 id="try">무엇을 바꾸면 가장 많이 남나요?</h2>
<p>예시 식당은 한 달에 ${won(now.left)}이 남습니다. 하나씩만 5% 바꾸어 보면 이렇습니다.</p>
${table(['바꾼 것', '남는 돈', '늘어난 돈'], TRY.map(([name, x]) => [name, won(x.left), `<b>${won(x.left - now.left)}</b>`]))}
<p>손님 수가 그대로라면 값을 올리는 것이 가장 크게 남습니다. 값을 올리면 손님이 얼마나 줄어도 되는지는 <a href="/guide/restaurant-food-cost#raise">메뉴 값 정하는 법</a>에 적었습니다. 메뉴 하나하나는 <a href="/calc/menu-cost">메뉴 원가 계산기</a>에서 보세요.</p>
<h2>달마다 적어 두려면</h2>
<p>판 돈과 나간 돈을 날마다 적으면 달마다 얼마가 남았는지 보여 주는 <a href="/excel/ledger">무료 매출과 지출 장부</a>가 있습니다.</p>
<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keep(a)]))}`;

export async function page() {
  const [script, css] = await Promise.all([bundle('../calc/even.js'), bundle('../calc/even.css')]);
  return shell({
    title: '손익분기점 계산기, 우리 가게 한 달에 얼마 남나',
    desc: '한 달 매출과 재료비, 인건비, 월세를 적으면 남는 돈과 본전이 되는 매출, 하루에 팔 돈이 나옵니다. 음식점 평균과도 견줍니다.',
    path: PATH,
    og: 'break-even',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>우리 가게, 한 달에 얼마 남나요?</h1>
<p class="lead">매출과 나간 돈을 적으면 남는 돈과 본전이 되는 매출이 나옵니다.</p>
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
<div class="links"><a href="/excel/ledger">매출과 지출 장부</a><a href="/excel/daily-sales">하루 매출 엑셀</a><a href="/excel/monthly-profit">월별 손익계산서 엑셀 (무료)</a><a href="/excel/margin-calculator">마진 계산기 엑셀 (무료)</a><a href="/guide/monthly-sales-profit">월매출별 남는 돈</a><a href="/guide/rent-to-sales-ratio">월세는 매출의 몇 %가 맞나</a><a href="/guide/labor-cost-ratio">인건비는 매출의 몇 %가 맞나</a><a href="/guide/restaurant-food-cost">음식점 원가율 평균</a>${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css}</style>\n</head>`);
}
