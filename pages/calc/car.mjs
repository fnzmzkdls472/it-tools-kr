// 자동차세 계산 쪽: 1월에 한꺼번에 내면(연납) 얼마인지. 칸의 움직임은 car.js, 셈은 car-calc.js 에 있다
// 해마다 12월에 car-calc.js 의 YEAR 와 이자율(시행령 제125조 제6항), 아래의 마감을 다시 본다
// 신청하는 곳과 2월 1일까지인 것은 2026년 12월의 구청 안내에서 보았다(부산시, 구로구). 위택스에 직접 들어가 본 것은 아니다
import { CALCS } from '../calcs.mjs';
import { crumbLd, esc, faq, faqLd, shell } from '../lib.mjs';
import { korean, weekday } from '../phone/core/day.js';
import { opened } from '../phone/payroll/filing.js';
import { bundle } from '../phone/build.mjs';
import { law, table, won } from '../wage/pay.mjs';
import { OLDEST, TRUCKS, YEAR, carTax } from './car-calc.js';
import { keepWords } from './shared.js';

const PATH = '/calc/car-tax';
const NAME = '자동차세 연납 계산기';
const n = x => x.toLocaleString('ko-KR');
const due = opened(`${YEAR}-01-31`);
const until = `${korean(due)}(${weekday(due)})`;
const january = car => carTax(car).ways[0];

export const CARS = [['경차', 998], ['1,600cc', 1598], ['2,000cc', 1998], ['2,500cc', 2497], ['3,000cc', 2999]];
const YEARS = [YEAR - 1, YEAR - 5, YEAR - 11];
const cars = CARS.map(([name, cc]) => [name, ...YEARS.map((year) => {
  const { pay } = january({ kind: 'car', cc, year, half: 1 });
  return n(pay);
})]);
const others = [['전기 승용차', { kind: 'electric' }], ['1톤 화물차', { kind: 'truck', ton: 1 }], ['11인승부터의 승합차', { kind: 'van' }]].map(([name, car]) => {
  const { whole, ways } = carTax(car);
  return [name, n(whole), n(ways[0].pay)];
});
const sample = carTax({ kind: 'car', cc: 1998, year: YEAR - 1, half: 1 });

const questions = [
  ['5% 깎아 준다더니 왜 4.6%쯤인가요?', '1월치는 깎아 주지 않기 때문입니다. 2월 1일부터 12월 31일까지 334일치에만 5%를 셉니다. 365일로 나누면 한 해 세금의 4.58%입니다.'],
  ['1월에 내고 차를 팔면요?', '판 날부터의 세금은 돌려받습니다. 차를 사 간 분에게 넘기기로 했으면 그분이 낸 것으로 해 줄 수도 있습니다. 폐차해도 남은 날만큼 돌려받습니다.'],
  ['지난해에 연납했으면 다시 신청하나요?', '보통은 1월에 납부서가 옵니다. 그대로 내면 됩니다. 주소나 차가 바뀌었으면 오지 않을 수 있으니 위택스에서 확인하세요.'],
  ['1월을 놓쳤으면요?', '3월, 6월, 9월에도 남은 기간만큼 깎아 줍니다. 신청하지 않으면 6월과 12월에 고지서가 나옵니다. 연납을 신청만 하고 내지 않아도 벌은 없고, 6월에 원래 금액으로 나옵니다.'],
  ['다른 시로 이사하면 또 내나요?', '아니요. 한꺼번에 낸 해에는 새로 이사한 곳에서 자동차세를 다시 매기지 않습니다.'],
  ['가게 차의 자동차세는 비용이 되나요?', '가게 일에 쓰는 차면 소득세를 신고할 때 비용으로 넣습니다. 승용차는 한 해 한도가 있어 <a href="/guide/how-to-write-vehicle-log">차량 운행일지</a>를 적어 두는 것이 좋습니다. 기름값의 부가세를 뺄 수 있는 차는 <a href="/guide/vat-input-tax#car">매입세액 공제 글</a>에 적었습니다.'],
  ['고지서와 몇십 원 달라요', '10원 아래를 버리는 차례가 달라서 그럴 수 있습니다. 위택스에 나온 금액을 따르세요. 장애인용 차나 여러 자녀를 둔 집의 차처럼 깎아 주는 차는 이 계산에 들어 있지 않습니다.'],
];

const calc = `<div class="calc float">
<div class="ask">
<fieldset class="kind cars"><legend>어떤 차인가요?</legend><div><label><input type="radio" name="kind" value="car" checked><span>승용차</span></label><label><input type="radio" name="kind" value="electric"><span>전기차</span></label><label><input type="radio" name="kind" value="truck"><span>화물차</span></label><label><input type="radio" name="kind" value="van"><span>승합차</span></label></div></fieldset>
<div id="cc-field"><label class="line" for="cc"><span>배기량(cc)</span><span class="cell"><input id="cc" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" placeholder="1998" aria-describedby="cc-say"></span></label><p class="say" id="cc-say" role="status"></p></div>
<div id="when-field"><label class="line" for="year"><span>처음 등록한 해</span><span class="cell"><select id="year">${Array.from({ length: YEAR - OLDEST }, (_, i) => YEAR - 1 - i).map(year => `<option value="${year === YEAR - 1 ? '' : year}">${year}년${year === OLDEST ? '이나 그 앞' : ''}</option>`).join('')}</select></span></label>
<fieldset class="kind"><legend>그해의 언제인가요?</legend><div><label><input type="radio" name="half" checked><span>1월~6월</span></label><label><input type="radio" name="half"><span>7월~12월</span></label></div></fieldset></div>
<div id="ton-field" hidden><label class="line" for="ton"><span>실을 수 있는 무게</span><span class="cell"><select id="ton">${TRUCKS.map(([ton], i) => `<option value="${i ? ton : ''}">${ton}톤까지</option>`).join('')}</select></span></label></div>
</div>
<div id="out" aria-live="polite">
<dl class="answer"><div><dt>1월에 내면 <small id="example">(예시)</small></dt><dd id="o-top"></dd></div><div><dt>아끼는 돈</dt><dd id="o-less"></dd></div></dl>
<p class="why" id="why"></p>
<dl class="few"><dt>그냥 내면</dt><dd id="o-whole"></dd><dt>6월 고지서</dt><dd id="o-june"></dd><dt>12월 고지서</dt><dd id="o-december"></dd></dl>
</div>
</div>
<p class="note">배기량과 처음 등록한 날은 자동차등록증에 있습니다. 어림으로 계산한 금액이라 고지서와 몇십 원 다를 수 있습니다. 적은 것은 저장하지 않습니다.</p>`;

const side = `<h2>1월을 놓치면</h2>
<dl class="later"><div><dt>3월에 한꺼번에</dt><dd><b id="o-3"></b> <small id="less-3"></small></dd></div><div><dt>6월에 한꺼번에</dt><dd><b id="o-6"></b> <small id="less-6"></small></dd></div><div><dt>6월에 내고 9월에 나머지</dt><dd><b id="o-9"></b> <small id="less-9"></small></dd></div></dl>
<h2 id="how">신청하고 내는 법</h2>
<ul class="ticks"><li><b>${YEAR}년은 ${until}까지</b><br>1월 31일이 일요일이라 하루 밀립니다. 법에 적힌 기간은 1월 16일부터이고, 더 일찍 받는 곳도 있습니다.</li><li><b>위택스(wetax.go.kr)</b><br>로그인해서 자동차세 연납을 찾아 신청하고 바로 냅니다. 휴대폰에서는 스마트 위택스 앱입니다.</li><li><b>서울에 등록한 차</b><br>이택스(etax.seoul.go.kr)에서 합니다.</li><li><b>전화로</b><br>차를 등록한 시청, 군청, 구청의 세금 담당 부서에 전화하면 낼 계좌를 알려 줍니다.</li></ul>
<p class="note">신청하고 내지 않으면 깎이지 않습니다. 낸 것까지 확인하세요.</p>`;

const text = `<h2 id="table">배기량과 연식별 ${YEAR}년 연납 금액</h2>
${table(['승용차', ...YEARS.map(year => `${year}년식`)], cars, `1월에 한꺼번에 낼 때이고 단위는 원입니다. 상반기에 등록한 차입니다. ${YEAR - 11}년이나 그 앞에 등록했으면 모두 ${YEAR - 11}년식과 같습니다. 지방교육세가 들어 있습니다.`)}
${table(['다른 차', '그냥 내면', '1월에 내면'], others, '영업용 번호판(노란색)을 단 차는 이보다 적습니다.')}
<h2 id="count">세금은 이렇게 셉니다</h2>
<ol>
<li>배기량에 1cc마다 정한 값을 곱합니다. 1,000cc까지는 80원, 1,600cc까지는 140원, 그보다 크면 200원입니다.</li>
<li>차가 3년째가 되면 5%, 그 뒤로 해마다 5%씩 더 깎습니다. 12년째부터는 50%에서 멈춥니다.</li>
<li>지방교육세로 30%를 더합니다.</li>
<li>1월에 한꺼번에 내면 한 해 세금의 334 ÷ 365에 5%를 곱한 만큼 뺍니다.</li>
</ol>
<p>1,998cc 새 차면 한 해 399,600원에 지방교육세 119,880원을 더해 ${won(sample.whole)}입니다. 1월에 내면 ${won(sample.ways[0].pay)}이라 ${won(sample.ways[0].less)}을 덜 냅니다. 전기차는 배기량이 없어 한 해 10만 원에 지방교육세를 더한 13만 원이고, 오래되어도 깎이지 않습니다. 화물차와 승합차에는 지방교육세가 없습니다.</p>
<p class="when">${keepWords(`근거: ${law('지방세법/제127조', '지방세법 제127조')}, ${law('지방세법/제128조', '제128조')}, ${law('지방세법시행령/제125조', '시행령 제125조')}.`)}</p>
<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keepWords(a)]))}`;

export async function page() {
  const [script, css] = await Promise.all([bundle('../calc/car.js'), bundle('../calc/car.css')]);
  return shell({
    title: `자동차세 계산기 ${YEAR}, 1월 연납 할인 금액과 신청`,
    desc: `배기량과 처음 등록한 해를 고르면 ${YEAR}년 자동차세와 1월에 한꺼번에 낼 때(연납) 아끼는 돈이 나옵니다. 경차, 전기차, 1톤 화물차도 됩니다.`,
    path: PATH,
    og: 'car-tax',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>자동차세, 1월에 내면 얼마일까요?</h1>
<p class="lead">6월과 12월에 나누어 낼 것을 1월에 한꺼번에 내면 4.6%쯤 깎아 줍니다. ${YEAR}년은 ${until}까지입니다.</p>
<noscript><p class="tip">이 도구는 자바스크립트를 켜야 쓸 수 있습니다. 아래 표는 그냥 볼 수 있습니다.</p></noscript>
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
<div class="links"><a href="/guide/how-to-write-vehicle-log">업무용승용차 차량 운행일지 양식</a><a href="/phone/vehicle-log">휴대폰으로 적는 차량 운행일지</a>${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css}</style>\n</head>`);
}
