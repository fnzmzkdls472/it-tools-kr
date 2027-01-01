// 알바 급여 계산 쪽: 적는 칸과 달력, 명세서를 만드는 자리, 검색으로 온 사람이 읽을 글. 칸의 움직임은 wage.js, 셈은 wage/month.js 와 wage/rates.js 에 있다
// 규칙의 근거는 wage/month.js 와 wage/rates.js 의 맨 위에 적었다. 글에 나오는 금액은 여기서 셈하고 wage-page.test.mjs 가 다시 맞춰 본다
import { CALCS } from '../calcs.mjs';
import { SHELF } from '../config.mjs';
import { asset, crumbLd, esc, faq, faqLd, shell, tables } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';
import { average, count } from '../wage/month.js';
import { YEARS } from '../wage/numbers.js';
import { LAST, WAGE, YEAR, box, law, table, won } from '../wage/pay.mjs';
import { cuts } from '../wage/rates.js';
import { money, yes } from './parts.mjs';
import { keepWords as keep } from './shared.js';

const PATH = '/calc/part-time-pay';
const NAME = '알바 급여 계산기 (주휴수당, 4대보험)';
const DAYS = [...'월화수목금토일'];

// 한 주에 이만큼 일하기로 한 사람의 한 달 평균. 닷새에 나누어 나오는 것으로 셈한다
const MONTHLY = [15, 20, 25, 30, 35, 40].map((hours) => {
  const pay = average({ hours: [...Array.from({ length: 5 }, () => hours * 12), 0, 0] }, { wage: WAGE });
  const { sum } = cuts({ year: YEAR, told: pay, paid: pay });
  return { hours, pay, sum, net: pay - sum };
});
// 화, 목, 토요일에 나오는 사람이 그달에 며칠 나오는지. 달마다 금액이 다른 까닭을 말할 때 쓴다
const daysIn = month => count(month, { hours: [0, 300, 0, 300, 0, 300, 0] }).days;
const packedWage = WAGE * 6 / 5; // 시급에 주휴수당을 넣어 주기로 했을 때의 최저

const questions = [
  ['주휴수당은 누구에게 붙나요?', `한 주에 15시간 이상 일하기로 했고 그 주에 정한 날을 모두 나온 분입니다. 직원이 한 명인 가게도 줍니다. 결근한 주에는 붙지 않지만, 지각하거나 일찍 간 것은 결근이 아닙니다. 가게가 쉰 날이 있어도 나머지 날에 모두 나왔으면 붙습니다(${law('근로기준법/제55조', '근로기준법 제55조')}).`],
  ['달마다 금액이 왜 다른가요?', `시급이면 그달에 나온 시간을 세어 주기 때문입니다. 화, 목, 토요일에 나오면 ${YEAR}년 1월은 ${daysIn('2027-01')}일이고 2월은 ${daysIn('2027-02')}일입니다. 주휴수당도 일요일이 네 번인 달과 다섯 번인 달이 다릅니다.`],
  ['12월에 일한 돈을 1월에 주면 어느 시급인가요?', `일한 날의 시급입니다. 12월 31일까지 일한 시간은 ${won(LAST)} 이상, 1월 1일부터는 ${won(WAGE)} 이상입니다. 보험료도 일한 달의 요율로 계산하고, 고지서에 나온 금액이 맞습니다. 달력 위에서 12월을 누르면 12월 시급과 요율로 바뀝니다.`],
  ['4대보험은 꼭 다 떼야 하나요?', '한 달에 60시간 이상 일하기로 한 분은 국민연금과 건강보험에 듭니다. 한 주로는 14시간쯤입니다. 그보다 짧게 일해도 3개월 이상 계속 일하면 고용보험은 듭니다. 산재보험은 모두 들고 보험료는 사장님이 다 냅니다. 만 60세가 넘은 분에게서는 국민연금을 떼지 않고, 65세가 넘어서 새로 온 분에게서는 고용보험료도 떼지 않습니다. 자세한 것은 <a href="/guide/part-time-monthly-pay#insurance">4대보험은 누가 드나요?</a>와 <a href="/guide/insurance-over-60">60세, 65세가 넘은 직원의 4대보험</a>에 적어 두었습니다.'],
  ['3.3%만 떼고 주면 안 되나요?', '3.3%는 직원이 아니라 프리랜서에게 돈을 줄 때 떼는 세금이고, 2027년 1월 1일에 보내는 돈부터는 2.2%입니다. 정한 시간에 나와서 시키는 일을 하면 계약서에 프리랜서라고 적었어도 직원으로 볼 수 있습니다. <a href="/guide/part-time-monthly-pay#free">알바에게 3.3%만 떼면 안 되는 까닭</a>을 먼저 읽어 보세요.'],
  ['공단 고지서와 금액이 달라요', '고지서에 나온 금액이 맞습니다. 공단은 신고한 급여로 계산하고, 나이나 들어온 날에 따라 빠지는 보험도 있습니다. \'가게와 일하는 분에 맞추기\'를 펴서 공단에 신고한 한 달 급여를 적으면 더 가깝게 나옵니다.'],
  ['직원이 5명이 안 되는데 밤이나 휴일에 일하면 더 주나요?', '법으로는 더 얹지 않아도 됩니다. 일한 시간만큼 시급대로 줍니다. 5월 1일 노동절은 5명이 안 되어도 유급으로 쉬는 날입니다. <a href="/guide/under-five-employees">5명이 안 되는 가게가 지킬 것</a>에 모아 두었습니다.'],
  ['수습 기간에는 시급을 90%만 줘도 되나요?', `1년 이상 일하기로 계약한 분만, 처음 3개월까지입니다. ${YEAR}년이면 한 시간에 9,630원입니다. 주방 보조나 청소처럼 고용노동부가 정한 단순노무는 처음부터 ${won(WAGE)} 이상을 줍니다(${law('최저임금법/제5조', '최저임금법 제5조')}). 하는 일마다 되는지는 <a href="/guide/probation-pay">수습 급여 90%</a>에 있습니다.`],
  ['여기에 적은 내용이 이 사이트로 넘어오나요?', '아니요. 계산도 명세서도 지금 쓰는 휴대폰이나 컴퓨터 안에서만 만듭니다. 적은 것은 이 창에만 남아 있어서, 창을 닫으면 사라집니다. 급여대장에 넣은 것은 그 휴대폰이나 컴퓨터의 브라우저에 남습니다.'],
  ['헷갈리면 어디에 물어보나요?', '여기 나온 금액은 어림이고 노무 상담이나 세무 상담이 아닙니다. 급여와 수당은 고용노동부(국번 없이 1350), 세금은 국세상담센터(국번 없이 126)에 물어보세요.'],
];

const chip = (type, id, text, more = '') => `<label><input type="${type}" id="${id}"${more}><span>${text}</span></label>`;
const pull = (id, name, help, options) => `<div class="field"><label for="${id}">${name}</label>${help && `<p class="help" id="${id}-help">${help}</p>`}<span class="cell pull"><select id="${id}"${help && ` aria-describedby="${id}-help"`}>${options.map(([value, text]) => `<option value="${value}">${text}</option>`).join('')}</select></span></div>`;

const calc = `<div class="calc vat wage">
<p class="emptied" id="emptied" role="status" hidden><span>앞 분의 달력과 이름을 비웠습니다.</span><button type="button" id="undo">되돌리기</button></p>
<div class="ask">
<div><label class="line" for="wage"><span>시급</span><span class="cell unit"><input id="wage" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${WAGE.toLocaleString('ko-KR')}" aria-describedby="wage-say"><i>원</i></span></label><p class="say" id="wage-say" role="status"></p></div>
<fieldset class="kind week"><legend>나오는 요일</legend><div>${DAYS.map((x, k) => chip('checkbox', `on${k}`, x, ` aria-label="${x}요일"${[1, 3, 5].includes(k) ? ' checked' : ''}`)).join('')}</div>
<div id="each" hidden>${DAYS.map((x, k) => `<span class="cell"><input id="h${k}" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" aria-label="${x}요일에 일하는 시간"></span>`).join('')}</div></fieldset>
<div><label class="line" for="hours" id="same"><span>하루에<small>쉬는 시간 빼고</small></span><span class="cell unit"><input id="hours" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="5" aria-describedby="hours-say"><i>시간</i></span></label><p class="say" id="hours-say" role="status"></p><p class="say" id="week-say"></p></div>
${yes('vary', '요일마다 시간이 달라요')}
<fieldset class="kind cut"><legend>무엇을 떼나요?</legend><div>${chip('radio', 'all', '4대보험과 세금', ' name="cut" checked')}${chip('radio', 'job', '고용보험과 세금', ' name="cut"')}${chip('radio', 'free', '프리랜서 2.2%', ' name="cut"')}${chip('radio', 'none', '안 떼기', ' name="cut"')}</div></fieldset>
<p class="say" id="cut-say" role="status"></p>
${yes('over60', '만 60세가 넘은 분이에요', ' id="over60-ask"')}
${yes('over65', '65세가 넘어서 새로 온 분이에요', ' id="over65-ask" hidden')}
<p class="say" id="old-say" role="status"></p>
${yes('early', '12월 31일까지 보내는 돈이에요', ' id="early-ask" hidden')}
</div>
<div class="turn"><button type="button" id="before" aria-label="앞 달"></button><b id="month" role="status"></b><button type="button" id="after" aria-label="다음 달"></button></div>
<p class="hint">결근이나 더 나온 날은 날짜를 눌러 고치세요.</p>
<table class="cal" aria-labelledby="month"><thead><tr>${DAYS.map(x => `<th scope="col">${x}</th>`).join('')}<th scope="col">주휴</th></tr></thead><tbody id="weeks"></tbody></table>
<div class="faq">
<details id="fit"><summary>가게와 일하는 분에 맞추기</summary>
<fieldset class="kind"><legend>직원이 몇 명인가요? <small>(사장님은 빼고)</small></legend><div>${chip('radio', 'few', '5명 미만', ' name="size" checked')}${chip('radio', 'five', '5명 이상', ' name="size"')}</div></fieldset>
<p class="help">5명 이상이면 연장, 밤, 휴일에 일한 시간에 절반을 더 얹고, 공휴일에 쉬어도 돈을 줍니다.</p>
<div id="night-field" class="field" hidden><label for="night">밤에 일한 시간</label><p class="help" id="night-help">밤 10시부터 아침 6시 사이에 일한 시간을 이 달 것 모두 더해 적으세요.</p><span class="cell unit"><input id="night" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="예: 12" aria-describedby="night-help night-say"><i>시간</i></span><p class="say" id="night-say" role="status"></p></div>
${yes('packed', '시급에 주휴수당이 들어 있어요')}
<div id="six-field" hidden><fieldset class="kind"><legend>엿새 나오는 분의 주휴 하루치</legend><div>${chip('radio', 'by6', '6으로 나누기', ' name="split" checked')}${chip('radio', 'by5', '5로 나누기', ' name="split"')}</div></fieldset>
<p class="help">대법원은 나오기로 한 날 수로 나누는 것이 원칙이라고 했습니다. 5로 나누면 조금 더 주게 됩니다. 정해서 모두에게 똑같이 하세요.</p></div>
<div id="in-field">
<fieldset class="kind lacks"><legend>이분이 들지 않은 보험</legend><div>${chip('checkbox', 'no-pension', '국민연금')}${chip('checkbox', 'no-health', '건강보험')}${chip('checkbox', 'no-job', '고용보험')}</div></fieldset>
<p class="help">18세가 안 된 분은 본인이 원하지 않으면 국민연금에 들지 않아도 됩니다.</p>
${money('told', '공단에 신고한 한 달 급여', '국민연금과 건강보험은 이 금액으로 계산합니다. 비워 두면 <span id="usual">한 달 평균</span>으로 합니다.', '1,000,000')}
</div>
<div id="home-field">
${pull('family', '소득세를 계산할 가족 수', '본인을 넣은 수입니다. 함께 사는 배우자나 자녀처럼 소득이 없는 가족을 더합니다.', Array.from({ length: 11 }, (_, i) => [i ? i + 1 : '', i ? `${i + 1}명` : '본인만 (1명)']))}
${pull('kids', '그 가운데 8세부터 20세까지인 자녀', '', Array.from({ length: 11 }, (_, i) => [i || '', i ? `${i}명` : '없음']))}
</div>
</details>
<details id="extra"><summary>더 주거나 미리 준 돈</summary>
${money('meal', '식대', '밥 대신 돈으로 주는 것입니다. 한 달 20만 원까지는 보험료와 세금을 떼지 않습니다.', '100,000')}
${money('plus', '그 밖에 더 줄 돈', '교통비나 보너스처럼 급여에 더하는 돈입니다.', '50,000')}
${money('minus', '미리 준 돈', '가불한 돈만 적으세요. 깬 그릇값이나 모자란 계산대 돈은 급여에서 마음대로 뺄 수 없습니다.', '100,000')}
</details>
</div>
<dl class="answer" id="out" aria-live="polite"><div><dt><span id="l-net">실수령액</span> <small id="example">(예시)</small></dt><dd id="o-net"></dd></div><div class="under"><dt id="o-gross"></dt><dd id="o-rest"></dd></div></dl>
</div>`;

const mine = `<div id="made">
<h2 id="how">급여 계산</h2>
<table class="sums"><tbody id="rows"></tbody></table>
<p class="note" id="boss"></p>
<p class="note">어림으로 계산한 금액입니다. 공단 고지서나 홈택스의 금액과 다르면 그쪽이 맞습니다. 적은 것은 이 사이트로 넘어오지 않습니다.</p>
</div>
<div id="slip">
<h2>급여명세서 보내기</h2>
<p class="wait">이름을 적고 단추를 누르면 위의 계산을 옮긴 명세서가 PDF와 그림으로 나옵니다.</p>
<div class="put"><label for="name">일하는 분 이름</label><input id="name" type="text" maxlength="40" enterkeyhint="done" autocomplete="off" placeholder="예: 정바다"></div>
<div class="put"><label for="shop">가게 이름</label><input id="shop" type="text" maxlength="40" enterkeyhint="done" autocomplete="off" placeholder="예: 별빛국밥"></div>
<div class="put"><label for="payday">급여 주는 날</label><span class="cell date"><b id="payday-text" aria-hidden="true"></b><input id="payday" type="date" min="2026-12-01" max="2028-12-31"></span></div>
<div class="go"><button class="btn" id="make" type="button">명세서 만들기</button></div>
<p class="say" id="make-say" role="status"></p>
<div id="sheet" hidden><div id="paper"></div>
<div class="go"><button class="btn" id="send" type="button" hidden>명세서 보내기</button><button class="btn line" id="save" type="button">저장하기</button><button class="btn line" id="picture" type="button">그림으로</button><button class="btn line" id="copy" type="button">글로 복사하기</button></div>
<p class="say" id="said" role="status"></p>
<textarea class="letter" id="by-hand" rows="14" readonly hidden aria-label="보낼 글"></textarea></div>
</div>
<div id="not-slip" hidden>
<h2>프리랜서에게 보낼 글</h2>
<p class="wait">프리랜서에게는 급여명세서 대신 얼마를 떼고 보냈는지 알려 줍니다. <a href="/calc/withholding">3.3%, 2.2% 계산기</a>에 금액을 적으면 보낼 글이 나옵니다.</p>
</div>
<div id="again" hidden>
<h2>달마다 모아 두려면</h2>
<p class="wait">이분을 휴대폰 급여대장에 넣으면 다음 달에는 다르게 일한 날만 고치면 됩니다. 이체할 돈도 함께 나옵니다.</p>
<div class="go"><a class="btn" id="to-book" href="/phone/payroll#calc">급여대장에 넣기</a><button class="btn line" id="anew" type="button">다른 분 계산하기</button></div>
<p class="note">다른 분을 계산하면 달력에 고친 것과 이름을 비웁니다. 시급과 요일, 가게 이름은 그대로 둡니다.</p>
</div>
${SHELF ? `<p class="tip">직원이 여럿이면 출근과 퇴근만 적어 20명까지 급여대장과 명세서가 나오는 <a href="${SHELF.path}">${SHELF.name}</a>(${won(SHELF.price)})도 있습니다. 맛보기 파일은 무료입니다.</p>` : ''}`;

const rules = [
  ['일한 몫', '그달 달력에서 나오는 요일을 세어 시간과 시급을 곱합니다. 고친 날은 고친 시간으로 셉니다.'],
  ['주휴수당', '한 주에 15시간 이상 일하기로 했고 정한 날에 모두 나온 주마다 하루치를 더합니다. 하루치는 한 주 시간을 5로 나눈 것이고 8시간까지입니다. <a href="/guide/weekly-holiday-pay">시간별 표와 주지 않아도 되는 주</a>'],
  ['달을 걸치는 주', '주휴수당을 그 주 일요일이 든 달에 넣습니다. 어느 달에 넣으라고 적힌 법은 찾지 못해서 저희가 정한 방법입니다. 이렇게 정해 두면 한 주를 두 번 세거나 빠뜨리지 않습니다.'],
  ['4대보험', `국민연금 ${percent('pension')}, 건강보험 ${percent('health')}, 장기요양보험(건강보험료의 ${percent('care')}), 고용보험 ${percent('job')}입니다. 국민연금과 건강보험은 공단에 신고한 한 달 급여에, 고용보험은 그달 급여에 곱하고 10원 아래를 버립니다. 달 중간에 처음 나온 달에는 국민연금과 건강보험을 떼지 않습니다.`],
  ['소득세', '2026년 3월부터 쓰는 근로소득 간이세액표에서 찾습니다. 지방소득세는 그 10%입니다.'],
  ['직원이 5명 이상인 가게', '정한 시간을 넘긴 시간과 밤, 휴일에 일한 시간에 절반을 더 얹습니다. 휴일에 8시간을 넘긴 시간은 두 배로 셉니다. 5명이 안 되는 가게는 얹지 않습니다.'],
];
const limits = [
  ['주마다 시간이 다른 분', '날짜마다 시간을 고치면 일한 몫은 맞게 나옵니다. 주휴수당은 위에서 고른 한 주 시간으로 보므로, 넉 주를 더해 60시간 이상인지 <a href="/guide/weekly-holiday-pay#shift">따로 세어 보고</a> 주휴 칸을 눌러 고치세요.'],
  ['월급이나 일당으로 정한 분', '시급으로 주는 분만 계산합니다. 월급은 <a href="/phone/payroll">휴대폰 급여대장</a>에서 계산합니다.'],
  ['하루나 며칠만 쓰는 일용직', '세금을 떼는 방법이 다릅니다. 하루 15만 원까지는 소득세가 없고 고용보험료만 뗍니다. <a href="/calc/daily-wage">일용직 일당 계산기</a>'],
  ['산재보험료와 퇴직금', '산재보험료는 사장님이 내고 업종마다 달라서 넣지 않았습니다. 1년 이상 일하고 그만두면 <a href="/calc/severance-pay">퇴직금 계산기</a>에서 따로 계산하세요.'],
  ['연말정산', '달마다 떼는 소득세는 어림한 금액이라 그만두는 달이나 다음 해 2월에 다시 계산합니다. 얼마를 돌려줄지는 <a href="/calc/year-end-settlement">중도퇴사 연말정산 계산기</a>에서 나옵니다.'],
];

function percent(key) {
  const [times, by] = YEARS[YEAR][key];
  return `${Number((times / by * 100).toFixed(3))}%`;
}

const text = `<h2>이렇게 계산합니다</h2>
<ul class="ticks">${rules.map(([name, how]) => `<li><b>${name}</b><br>${keep(how)}</li>`).join('')}</ul>
<h2>시급 ${won(WAGE)}이면 한 달에 얼마인가요?</h2>
<p>${YEAR}년 최저시급으로 한 해를 고르게 나눈 평균입니다. 그달에 실제로 줄 돈은 위의 달력에서 보세요.</p>
${table(['한 주 시간', '한 달 급여', '떼는 돈', '실수령액'], MONTHLY.map(x => [`${x.hours}시간`, `<b>${won(x.pay)}</b>`, won(x.sum), `<b>${won(x.net)}</b>`]))}
<p>떼는 돈은 4대보험과 소득세(가족은 본인만)입니다. 급여에는 주휴수당이 들어 있습니다. 시급에 주휴수당을 넣어 주기로 했으면 한 시간에 ${won(packedWage)} 이상입니다.</p>
<h2>계산하지 못하는 것</h2>
<ul class="ticks no">${limits.map(([name, how]) => `<li><b>${name}</b><br>${keep(how)}</li>`).join('')}</ul>
<h2 id="book">직원이 여럿이고 달마다 모아 두려면</h2>
<p>이 계산기는 한 번에 한 분씩 계산하고 남겨 두지 않습니다. <a href="/phone/payroll">휴대폰 급여대장</a>은 계산하는 방법이 같고, 직원마다 달력을 달마다 남깁니다. 명세서를 보냈는지, 이체했는지도 적어 둡니다.${SHELF ? ' 두 명까지 무료입니다.' : ''}</p>
<p class="go"><a class="btn line" href="/phone/payroll">휴대폰 급여대장 열기</a></p>
${box({
  title: '컴퓨터에서 엑셀로 하시려면',
  text: '출근과 퇴근만 적으면 직원 20명까지 급여대장과 급여명세서, 이체 목록이 이어서 나오는 엑셀을 따로 만들었습니다. 이 엑셀을 사시면 휴대폰 급여대장도 20명까지 쓰실 수 있습니다.',
  img: 'paid-book.png',
  size: [1062, 390],
  alt: '1월 급여대장의 일부. 김보기는 지급 합계 3,077,514원에서 305,940원을 빼고 2,771,574원, 이하늘은 714,940원, 박구름은 651,470원을 받는다',
  note: '지어낸 가게의 1월 급여대장입니다.',
})}
<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keep(a)]))}`.replace(/(src|srcset)="(img\/[^"]+)"/g, (_, name, file) => `${name}="${asset(file)}"`);

export async function page() {
  const [script, ...css] = await Promise.all([bundle('../calc/wage.js'), ...['calc', 'vat', 'refund', 'wage'].map(x => bundle(`../calc/${x}.css`))]);
  return shell({
    title: `주휴수당·알바 급여 계산기 ${YEAR}, 4대보험 뗀 실수령액`,
    desc: `시급과 나오는 요일, 하루 시간을 고르면 그달 주휴수당과 알바 급여가 나옵니다. ${YEAR}년 최저시급 ${won(WAGE)}, 4대보험, 소득세까지 계산하고 결근한 날은 날짜를 눌러 뺍니다. 급여명세서도 휴대폰에서 바로 보냅니다.`,
    path: PATH,
    og: 'part-time-pay',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>알바 급여 계산기</h1>
<p class="lead">요일과 시간을 고르면 그달 급여가 나옵니다. 주휴수당과 4대보험, 세금까지 계산합니다.</p>
<noscript><p class="tip">이 도구는 자바스크립트를 켜야 쓸 수 있습니다.</p></noscript>
<div class="two"><div>
${calc}
</div><div>
${mine}
</div></div>
</div>
</div>

<section class="sec desk"><div class="wrap"><div class="text">
${tables(text)}
</div></div></section>

<section class="sec"><div class="wrap">
<h2>함께 쓰는 도구</h2>
<div class="links"><a href="/phone/payroll">휴대폰 급여대장</a><a href="/guide/weekly-holiday-pay">주휴수당 시간별 표</a><a href="/guide/part-time-monthly-pay">알바 월급과 4대보험 표</a><a href="/guide/withholding-tax-return">뗀 세금 신고하는 법</a><a href="/guide/under-five-employees">5명이 안 되는 가게가 지킬 것</a><a href="/guide/no-contract-fine">근로계약서를 안 썼을 때</a><a href="/guide/temporary-closing-pay">손님이 없어 쉬게 할 때 휴업수당</a><a href="/guide/holiday-pay-seollal">설날에 일한 수당</a><a href="/phone/staff-schedule">알바 근무표 만들기</a><a href="/excel/work-hours">출퇴근 기록에서 일한 시간 세기</a><a href="/excel/payslips">급여대장으로 명세서 한꺼번에 만들기</a><a href="/excel/payslip-form">급여명세서 (무료 엑셀)</a><a href="/excel/payroll">급여대장 (무료 엑셀)</a><a href="/guide/part-time-no-insurance">알바 4대보험 안 들면</a>${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/korean-salary-calculator">연봉 실수령액 계산기</a><a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css.join('')}</style>\n</head>`);
}
