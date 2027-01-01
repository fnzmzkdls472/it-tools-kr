// 부가세 어림 쪽: 적는 칸과, 검색으로 온 사람이 읽을 글. 칸의 움직임은 vat.js, 셈과 기간은 vat-calc.js 에 있다
import { profitNote, soldNote } from '../excel-tools.mjs';
import { CALCS } from '../calcs.mjs';
import { crumbLd, esc, faq, faqLd, shell } from '../lib.mjs';
import { full, korean, weekday } from '../phone/core/day.js';
import { bundle } from '../phone/build.mjs';
import { money, two, yes } from './parts.mjs';
import { keepWords as keep } from './shared.js';
import { JOBS, TERM } from './vat-calc.js';
import { APPS } from './vat-form.js';

const PATH = '/calc/vat';
const NAME = '이번에 낼 부가세 어림하기';
const { year, due, half, whole, notice } = TERM;
const last = `${full(due)} ${weekday(due)}요일`;
const APP_GUIDE = 'delivery-app-vat'; // 배달앱 매출을 적는 법을 쓴 안내 글
const SIMPLE_GUIDE = 'simple-vat-return'; // 간이과세자가 신고하는 차례를 쓴 안내 글

// 규칙의 근거는 법 조문이다. 어느 조문인지는 vat-calc.js 맨 위에 있다
const notFor = [
  ['법인', '신고하는 기간과 빼는 금액이 다릅니다.'],
  ['가게를 닫으신 분', '닫은 달의 다음 달 25일까지 신고합니다. 기간도 닫은 날까지입니다.'],
  ['가게가 둘 이상인 분, 간이과세자인데 두 가지 일을 하시는 분', '나누어 계산해야 합니다.'],
  ['면세 물건을 함께 파는 가게', '과일, 고기, 책처럼 부가세가 없는 것도 팔면 산 것 가운데 일부만 뺄 수 있습니다.'],
  ['7월 뒤에 부가세를 미리 신고하신 분', '그달은 빼고 신고합니다. 부가세를 이미 돌려받으신 분도 같습니다.'],
  [`${year}년에 일반과세자나 간이과세자로 바뀌신 분`, '바뀔 때 가지고 있던 물건 때문에 금액이 달라질 수 있습니다. 7월이 아닌 달에 바뀌었으면 기간도 다릅니다.'],
  ['부동산을 빌려주고 보증금을 받으신 분', '보증금에도 부가세가 붙어 낼 돈이 더 많습니다.'],
  ['빵집이나 떡집처럼 식재료로 만들어 파는 분, 중고차나 고물을 사고파는 분', '빼는 금액이 따로 있습니다.'],
];

const questions = [
  ['부가세 신고기간은 언제까지인가요?', `${last}까지 신고하고 냅니다. 일반과세자는 ${half}, 간이과세자는 ${whole} 판 것의 몫입니다. 내는 날만 늦춰 주는 가게가 있을 수 있습니다. 그때도 신고는 제날짜에 하셔야 합니다.`],
  ['일반과세자인지 간이과세자인지 모르겠어요.', `사업자등록증에 적혀 있습니다. ${year}년 7월에 바뀌었으면 새로 받은 등록증을 보세요. 그래도 모르겠으면 국세상담센터(국번 없이 126)에 물어보세요.`],
  ['매출은 어떤 금액을 적나요?', '손님이 낸 금액을 그대로 더합니다. 카드사나 배달앱이 수수료를 떼고 넣어 준 돈이 아니라 떼기 전 금액입니다. 돈을 받은 날이 아니라 판 날로 셉니다. 아직 못 받은 외상은 넣고, 앞 기간에 판 외상을 이번에 받은 돈은 뺍니다. 세금계산서를 끊고 카드로 받은 것은 한 번만 적으세요. 가게에서 쓰던 차나 기계를 판 돈도 넣습니다.'],
  ['배달앱 매출은 어떻게 적나요?', `위에서 '카드, 배달앱 따로'를 고르면 앱마다 적는 칸이 나옵니다. 앱에서 카드로 결제된 돈은 홈택스의 신용카드 매출에 나오지 않습니다. 앱의 부가세 자료를 보고 더하셔야 합니다. 어느 것이 신고서의 어느 칸으로 가는지는 <a href="/guide/${APP_GUIDE}">배달앱 매출 부가세 신고</a>에 적어 두었습니다.`],
  ['산 것에는 무엇을 넣나요?', '세금계산서, 카드 영수증, 현금영수증이 있고 부가세를 내고 산 것만 넣으세요. 재료, 월세, 배달앱 수수료, 냉장고와 공사비도 넣습니다. 세금계산서를 받고 카드로 낸 것은 한 번만 적으세요. 월급, 보험료, 이자에는 부가세가 없습니다. 집에서 쓴 것, 거래처 접대, 보통 승용차에 쓴 돈, 간이영수증만 있는 것은 빼세요. 경차와 화물차에 쓴 돈은 넣어도 됩니다. 미용실, 목욕탕, 세금계산서를 끊지 못하는 작은 가게에 카드로 낸 돈도 뺄 수 없습니다. 잘 모르겠으면 빼고 적으세요. 그래야 낼 돈을 모자라게 잡지 않습니다.'],
  ['카드와 현금영수증은 왜 따로 적나요?', `음식점, 소매점, 숙박업, 미용실처럼 손님에게 바로 파는 개인 가게는 카드와 현금영수증으로 받은 돈의 1.3%를 세금에서 뺍니다. 한 해 1,000만 원까지이고, 이번에 낼 세금보다 많이 빼지는 않습니다. 배달앱과 온라인 장터에서 카드로 결제된 것도 넣으세요. 거래처에만 파는 도매나 제조는 비워 두세요. ${year - 1}년 매출이 부가세를 빼고 10억 원을 넘은 가게도 비워 두세요. ${year}년에 문을 연 간이과세자는 하는 일과 상관없이 적습니다.`],
  ['음식점 식재료는 왜 따로 적나요?', '쌀, 고기, 채소처럼 부가세 없이 산 식재료도 개인이 하는 음식점이면 일부를 뺍니다. 6개월 매출이 부가세를 빼고 2억 원까지면 식재료 값의 109분의 9, 넘으면 108분의 8입니다. 식재료 1,000만 원이면 약 83만 원입니다. 매출에 견주어 너무 많으면 한도까지만 뺍니다. 간이과세자에게는 없습니다.'],
  [`${notice}에 온 예정고지서는 무엇인가요?`, '상반기 몫으로 낸 세금의 절반을 미리 내라고 보낸 것입니다. 그래서 이번에 낼 돈에서 뺍니다. 그 금액이 50만 원보다 적으면 보내지 않습니다. 아직 안 내셨으면 그 돈은 따로 내셔야 합니다.'],
  ['간이과세자인데 낼 돈이 없다고 나와요.', `1년 매출이 4,800만 원보다 적으면 부가세를 내지 않습니다. 그래도 신고는 하셔야 합니다. ${year}년에 문을 여셨으면 1년 치로 늘려서 봅니다. 7월에 열어 3,000만 원을 파셨으면 1년 치가 6,000만 원이라 낼 돈이 나올 수 있습니다.`],
  ['실제 신고 금액과 왜 다를 수 있나요?', '자주 쓰는 것만 넣었습니다. 임대 보증금, 수출, 끝내 못 받은 외상, 늦게 냈을 때 더 붙는 돈은 넣지 않았습니다. 사장님이 직접 전자신고할 때 빼는 5,000원은 어림에는 넣지 않고 신고서에 적을 칸에만 넣었습니다. 신고할 금액은 홈택스에서 확인하세요.'],
  ['신고서의 어느 칸에 적나요?', '일반과세자는 세금계산서를 끊은 매출을 (1), 카드와 현금영수증 매출을 (3), 그 밖의 매출을 (4)에 부가세를 빼고 적습니다. 세금계산서를 받고 산 것은 (10), 카드로 산 것과 식재료는 (15)입니다. 냉장고나 공사비처럼 오래 쓰는 것은 (12)에 따로 적습니다. 간이과세자는 하는 일에 따라 (5)부터 (9) 가운데 한 칸에 부가세가 든 매출을 적고, 산 것은 (15)에 적습니다. 위에 금액을 적으면 칸마다 적을 숫자가 나옵니다.'],
  ['신고는 어디서 하나요?', '홈택스(hometax.go.kr)에서 직접 하시거나 세무사에게 맡기세요. too-liz는 신고를 대신하지 않습니다.'],
  ['여기에 적은 내용이 이 사이트로 넘어오나요?', '아니요. 계산도 글도 지금 쓰는 휴대폰이나 컴퓨터 안에서만 만듭니다. 홈택스나 배달앱을 보고 돌아와도 이어서 적으시게 이 창에만 남겨 두고, 창을 닫거나 모두 지우기를 누르면 사라집니다.'],
];

const list = (id, name, help, options) => `<div class="field"><label for="${id}">${name}</label>${help && `<p class="help" id="${id}-help">${keep(help)}</p>`}<span class="cell pull"><select id="${id}"${help && ` aria-describedby="${id}-help"`}>${options.map(([value, word]) => `<option value="${value}">${word}</option>`).join('')}</select></span><p class="say" id="${id}-say"></p></div>`;

const card = id => money(id, '그중 카드와 현금영수증으로 받은 것', '손님에게 바로 파는 가게만 적으세요. 배달앱에서 카드로 결제된 것도 넣습니다.', '55,000,000');
const cost = id => money(id, '부가세를 내고 산 것', '같은 기간에 세금계산서, 카드, 현금영수증을 받은 것만 적으세요. 배달앱 수수료도 넣습니다. 월급, 보험료, 면세로 산 것은 빼세요.', '33,000,000');

// 앱 하나에 칸 둘. 앱의 부가세 자료에 나온 '카드'와 '기타'다
const appCell = (id, app, word) => `<label class="cell"><span>${word}</span><input id="${id}" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" aria-label="${app}, ${word}" aria-describedby="${id}-say"></label>`;
const appLine = ([id, app]) => `<div class="app"><b>${app}</b><div>${appCell(`p-${id}-card`, app, '카드')}${appCell(`p-${id}-etc`, app, '기타')}</div><div class="says">${['card', 'etc'].map(key => `<p class="say" id="p-${id}-${key}-say" role="status"></p>`).join('')}</div></div>`;

// 매출을 받은 곳마다 나누어 적는 칸. 배달앱에서 카드로 결제된 돈은 홈택스의 카드 매출에 없어서, 한 금액으로 적으려면 손님이 따로 더해야 한다
const sold = `<div id="parts" hidden>
<p class="help">${keep('<b id="parts-when"></b> 판 것을 적으세요. 모두 부가세가 든 금액이고, 수수료를 떼기 전 금액입니다. 없는 칸은 비워 두세요.')}</p>
${money('p-till', '홈택스에 나온 신용카드 매출', '가게 단말기로 받은 돈입니다. 배달앱과 온라인에서 결제된 돈은 여기에 들어 있지 않습니다.', '22,000,000')}
${money('p-slip', '홈택스에 나온 현금영수증 매출', '배달앱이 가게 이름으로 끊어 준 현금영수증도 여기에 나옵니다.', '3,300,000')}
<fieldset class="apps"><legend>배달앱과 온라인에서 판 것</legend>
<p class="help">앱의 사장님 화면에서 부가세 자료를 찾아 보고 적으세요. 쿠폰이나 포인트처럼 영수증이 없는 것은 기타입니다. <a class="keep" href="/guide/${APP_GUIDE}#data">자료를 찾는 곳</a></p>
${APPS.map(appLine).join('\n')}
<p class="help">앱의 현금영수증과 만나서 카드로 받은 돈은 적지 마세요. 위의 두 칸에 이미 들어 있습니다. 만나서 현금으로 받고 현금영수증을 끊지 않은 돈은 맨 아래 칸에 적으세요.</p>
</fieldset>
${money('p-bill', '세금계산서를 끊어 준 매출', '카드로도 받은 것은 위의 신용카드 매출에서 빼세요.', '2,200,000')}
${money('p-left', '영수증 없이 받은 현금과 계좌이체', '현금영수증을 끊지 않았어도 매출입니다.', '1,100,000')}
${yes('no-credit', '카드 몫 1.3%를 못 빼는 가게예요')}
<p class="help">${keep(`거래처에만 파는 도매나 제조, ${year - 1}년 매출이 부가세를 빼고 10억 원을 넘은 가게입니다.`)}</p>
<p class="added" id="parts-sum" hidden></p>
</div>`;

const calc = `<p class="tip" id="late" hidden>신고 기한인 ${full(due)}이 지났습니다. 아직 안 하셨으면 지금이라도 하세요. 늦으면 더 붙는 돈이 있어 이 금액보다 많이 냅니다. 이 계산기는 ${year}년에 판 것만 맞습니다.</p>
<div class="calc vat float">
<p class="emptied" id="emptied" role="status" hidden><span>모두 지웠습니다.</span><button type="button" id="undo">되돌리기</button></p>
<div class="ask">
<fieldset class="kind"><legend>어느 쪽이세요?</legend><div><label><input type="radio" name="kind" id="general"><span>일반과세자</span></label><label><input type="radio" name="kind" id="simple"><span>간이과세자</span></label></div></fieldset>
<p class="help" id="kind-help">${keep(`사업자등록증에 적혀 있습니다. ${year}년 7월에 바뀌었으면 새로 받은 등록증을 보세요. 법인은 이 계산기가 맞지 않습니다.`)}</p>
<div id="job-ask" hidden>${list('s-job', '하시는 일', '', [['', '골라 주세요'], ...JOBS.map(({ rate, name }) => [rate, name])])}</div>
<div id="way-ask" hidden>${two('매출을 어떻게 적을까요?', 'way', ['way-whole', '모두 더한 금액'], ['way-parts', '카드, 배달앱 따로'])}</div>
${sold}
<div id="general-ask" hidden>
<div id="g-sold">
${money('g-sales', `매출 <small>(${half})</small>`, '부가세가 든 금액입니다. 카드와 배달앱 수수료를 떼기 전 금액을 적고, 모르는 달은 어림해서 더하세요.', '66,000,000')}
${card('g-card')}
</div>
${cost('g-cost')}
${money('g-notice', `${notice}에 온 예정고지서 금액`, '나중에 내셨어도 적으세요. 안 왔으면 비워 두세요.', '800,000')}
<div class="faq"><details><summary>음식점이면 식재료도 적으세요</summary>
${money('g-food', '부가세 없이 산 식재료', '쌀, 고기, 채소처럼 면세로 산 것입니다. 같은 기간에 계산서, 카드, 현금영수증을 받은 것만 적으세요. 개인이 하는 음식점만 됩니다. 카페는 되는지 126에 먼저 물어보고, 모르면 비워 두세요.', '12,000,000')}</details></div>
</div>
<div id="simple-ask" hidden>
<div id="s-sold">
${money('s-sales', `매출 <small>(${whole})</small>`, '1년 치를 모두 적으세요. 부가세가 든 금액이고, 카드와 배달앱 수수료를 떼기 전 금액입니다. 모르는 달은 어림해서 더하세요.', '80,000,000')}
${card('s-card')}
</div>
${cost('s-cost')}
<div class="faq"><details id="s-more"><summary>${year}년에 여셨거나 7월에 부가세가 나온 분</summary>
${list('s-opened', '문을 연 달', '7월에 간이과세자로 바뀌셨으면 7월을 고르고, 매출과 산 것도 7월부터 적으세요.', [['', `${year - 1}년이나 그 전`], ...Array.from({ length: 12 }, (_, i) => [i + 1, `${year}년 ${i + 1}월`])])}
${money('s-paid', `${year}년 7월에 나온 부가세`, '나중에 내셨어도 적으세요. 없으면 비워 두세요.', '600,000')}</details></div>
</div>
</div>
<div id="result" aria-live="polite">
<p class="wait" id="wait"></p>
<div id="out" hidden>
<dl class="answer"><div><dt id="l-top"></dt><dd id="o-top"></dd></div><div id="when"><dt>언제까지</dt><dd>${full(due)} (${weekday(due)})</dd></div></dl>
<div class="why" id="why"></div>
<dl class="few" id="lines"></dl>
<p class="why">비운 칸은 0원으로 보았습니다. 매출을 빠뜨리거나 뺄 수 없는 것을 산 것에 넣으면 실제로 낼 돈은 이보다 많습니다. <a class="keep" href="#not">이 계산기가 안 맞는 분</a></p>
</div>
</div>
</div>
<p class="note">${keep('어림으로 계산한 금액이며 세무 상담이 아닙니다. 헷갈리면 국세상담센터(국번 없이 126)에 물어보세요. 적은 것은 이 창에만 남고, 이 사이트로 넘어오지 않습니다.')} <button type="button" class="wipe" id="wipe">모두 지우기</button></p>`;

const row = (name, amount) => `<dt>${name}</dt><dd>${amount}원</dd>`;
const side = `<div id="mine" hidden>
<h2>신고서에 적을 칸</h2>
<p>사장님이 직접 신고하실 때 보세요. 번호는 부가세 신고서의 칸 번호입니다. 홈택스에서는 칸 이름으로 찾으세요. 금액을 누르면 그 숫자만 복사됩니다.</p>
<div class="calc vat">
<div class="ask" id="split">
<div id="ask-invoice">${money('g-invoice', '매출 가운데 세금계산서를 끊은 것', '없으면 비워 두세요. 부가세가 든 금액입니다.', '11,000,000')}</div>
<div id="ask-paper">${money('g-paper', '산 것 가운데 카드나 현금영수증으로 산 것', '세금계산서를 받은 것은 빼세요. 부가세가 든 금액입니다.', '5,500,000')}
<div class="faq"><details id="long"><summary>냉장고나 공사비처럼 오래 쓰는 것을 사셨으면</summary>
<p class="help">신고서에서 적는 칸이 다릅니다. 위의 산 것에 든 금액 가운데 얼마인지 적으세요.</p>
${money('g-asset', '세금계산서를 받고 산 것', '냉장고, 기계, 인테리어 공사처럼 여러 해 쓰는 것입니다.', '5,500,000')}
${money('g-asset-paper', '카드나 현금영수증으로 산 것', '바로 위의 카드로 산 것에도 들어 있어야 합니다.', '1,100,000')}</details></div></div>
</div>
<p class="wait" id="boxes-wrong" role="status" hidden></p>
<div class="boxes" id="boxes"></div>
<div class="hand" id="hand"><p class="say" id="hand-say" hidden>여기서는 저절로 복사되지 않습니다. 아래 숫자를 길게 눌러 복사하세요.</p><textarea class="letter" id="hand-text" rows="1" readonly hidden aria-label="복사할 숫자"></textarea></div>
<div class="why" id="boxes-help"></div>
<p class="copied" id="copied" role="status"></p>
</div>
<div id="papers-box">
<h2>신고서와 함께 내는 서류</h2>
<ul class="ticks" id="papers"></ul>
</div>
<h2>결과를 글로 남기기</h2>
<p class="letter" id="letter"></p>
<div class="go"><button class="btn" id="send" type="button" hidden>글로 보내기</button><button class="btn" id="copy" type="button">글 복사하기</button></div>
<p class="say" id="said" role="status"></p>
<textarea class="letter" id="by-hand" rows="9" readonly hidden aria-label="결과 글"></textarea>
${profitNote()}<h2>다음에 할 일</h2>
<ul class="ticks"><li id="file"><b>${korean(due)}(${weekday(due)})까지</b> 홈택스에서 직접 신고하고 내거나 세무사에게 맡기세요. 낼 돈이 없어도 신고는 합니다.</li><li>다음부터는 <a href="/excel/ledger">매출과 지출 장부(무료 엑셀)</a>에 적어 두세요. 여기에 적을 숫자를 저절로 더해 줍니다.</li></ul>
</div>
<div id="example">
<h2>이렇게 계산합니다</h2>
<p>${keep(`지어낸 옷가게입니다. 일반과세자이고 ${half} 6,600만 원을 팔았습니다.`)}</p>
<div class="calc vat"><dl class="few">${row('매출에 든 부가세', '6,000,000')}${row('산 것 3,300만 원에 든 부가세', '-3,000,000')}${row('카드로 받은 5,500만 원의 1.3%', '-715,000')}${row(`${notice}에 온 예정고지서`, '-800,000')}${row('<b>이번에 낼 부가세</b>', '1,485,000')}</dl></div>
</div>`;

const text = `<h2 id="not">이 계산기가 안 맞는 분</h2>
<ul class="ticks no">${notFor.map(([who, why]) => `<li><b>${who}</b><br>${keep(why)}</li>`).join('')}</ul>
${soldNote(['statement'])}<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keep(a)]))}
<p class="when">근거: 부가가치세법 <a href="https://www.law.go.kr/법령/부가가치세법/제37조">제37조</a>, <a href="https://www.law.go.kr/법령/부가가치세법/제42조">제42조</a>, <a href="https://www.law.go.kr/법령/부가가치세법/제46조">제46조</a>, <a href="https://www.law.go.kr/법령/부가가치세법/제63조">제63조</a>, <a href="https://www.law.go.kr/법령/부가가치세법/제69조">제69조</a>. 직접 전자신고할 때 빼는 5,000원은 조세특례제한법 <a href="https://www.law.go.kr/법령/조세특례제한법/제104조의8">제104조의8</a>과 시행령 <a href="https://www.law.go.kr/법령/조세특례제한법시행령/제104조의5">제104조의5</a>, 함께 내는 서류는 부가가치세법 시행령 <a href="https://www.law.go.kr/법령/부가가치세법시행령/제91조">제91조</a>와 시행규칙 <a href="https://www.law.go.kr/법령/부가가치세법시행규칙/제74조">제74조</a>. 2026년 12월 31일에 확인했습니다. 칸 번호는 부가가치세법 시행규칙 별지 제21호서식과 제44호서식(2026년 3월 20일 개정)을 보고 적었습니다.</p>`;

export async function page() {
  const [script, css, more, own] = await Promise.all([bundle('../calc/vat.js'), bundle('../calc/calc.css'), bundle('../calc/vat.css'), bundle('../calc/vat-form.css')]);
  return shell({
    title: `부가세 신고 계산기 ${due.slice(0, 4)}년 1월, 일반·간이과세자 낼 금액과 적는 칸`,
    desc: `매출과 산 것을 적으면 ${full(due)}까지 낼 부가세가 대략 나옵니다. 신고서에 적을 칸도 보여 줍니다. 일반·간이과세자 모두 됩니다.`,
    path: PATH,
    og: 'vat-estimate',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>이번에 낼 부가세 어림하기</h1>
<p class="lead">${keep(`매출과 산 것을 적으면 ${full(due)}까지 낼 부가세가 대략 나옵니다.`)}</p>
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
<div class="links"><a href="/excel/simple-ledger">간편장부 엑셀 (무료)</a><a href="/guide/simple-ledger-rules">간편장부 대상자 기준</a><a href="/guide/${SIMPLE_GUIDE}">간이과세자 부가세 신고하는 법, 무실적까지</a><a href="/guide/${APP_GUIDE}">배달앱 매출 부가세 신고, 어느 칸에 적나</a><a href="/guide/vat-input-tax">매입세액 공제 되는 것과 안 되는 것</a><a href="/korean-vat-calculator">금액 하나에 든 부가세 계산기</a><a href="/excel/ledger">매출과 지출 장부 (무료 엑셀)</a>${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/guide/january-2027-changes">2027년 1월에 작은 가게가 바꿀 것</a><a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css}${more}${own}</style>\n</head>`);
}
