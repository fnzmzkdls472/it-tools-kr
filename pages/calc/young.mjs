// 중소기업 취업자 소득세 감면 계산 쪽: 언제까지, 얼마를 덜 내는지. 칸의 움직임은 young.js, 셈은 young-calc.js, 시·군·구의 권역은 zones.js 에 있다
// 근거: 조세특례제한법 제30조(2027-01-01 시행)와 부칙 제12조, 시행령 제27조, 별지 제11호서식(감면신청서), 행정안전부고시 제2026-66호의 별표, '2027년부터 이렇게 달라집니다' 17쪽
// 2026년 12월 31일에는 시행령의 새 조문(권역, 일하는 곳을 옮겼을 때)이 아직 나오지 않았다. 나오면(2027년 2월쯤) 글과 zones.js 를 맞춰 본다
import { soldNote } from '../excel-tools.mjs';
import { CALCS } from '../calcs.mjs';
import { crumbLd, esc, faq, faqLd, shell } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';
import { law, table, won } from '../wage/pay.mjs';
import { keepWords } from './shared.js';
import { LONG, NOW, RATE, saving } from './young-calc.js';
import { ZONES } from './zones.js';

const PATH = '/calc/young-worker-tax';
const NAME = '중소기업 취업자 소득세 감면 계산기';
const GUIDE = '/guide/young-worker-tax-cut';
const BOOK = 'https://www.korea.kr/briefing/pressReleaseView.do?newsId=156796205';
const PAYS = [2500000, 3000000, 3500000, 4000000];
const NAMES = ['1권역', '2권역', '3권역', '4권역'];

const questions = [
  ['회사를 옮기면 기간이 다시 시작하나요?', '아니요. 처음 감면받은 곳에 취업한 날부터 이어서 셉니다. 중간에 쉬었어도 멈추지 않습니다. 위에는 처음 감면받은 회사에 들어간 날을 적으세요. 새 회사에는 신청서를 다시 냅니다.'],
  ['지금 35세인데 받을 수 있나요?', '근로계약을 한 날에 34세까지였으면 그 뒤에 나이가 들어도 기간이 끝날 때까지 받습니다. 군대에 다녀왔으면 그 기간을 6년까지 나이에서 뺍니다. 2년 복무했으면 계약한 날에 36세까지입니다.'],
  ['그동안 신청을 안 했어요', '늦게 신청해도 됩니다. 회사에 감면신청서를 내면 되고, 이미 연말정산이 끝난 해의 세금은 5년 안에 경정청구로 돌려받습니다. 그만둔 회사의 것은 주소지 세무서에 직접 신청합니다.'],
  ['4대보험료도 줄어드나요?', '아니요. 소득세와 거기에 붙는 지방소득세만 줄어듭니다. 국민연금과 건강보험료, 고용보험료는 그대로 냅니다.'],
  ['카페나 미용실에서 일해도 되나요?', '카페와 술집은 안 됩니다. 음식점은 됩니다. 미용실, 병원, 일반 학원도 법에 적힌 업종에 없습니다. 업종은 사업자등록증으로 봅니다.'],
  ['일용직이나 사장님의 가족도 되나요?', '안 됩니다. 일용직, 개인 가게 사장님의 배우자와 부모, 자녀 같은 친족, 법인의 임원은 빠집니다. 국민연금이나 건강보험료를 낸 기록이 없는 직원도 빠집니다.'],
  ['사는 곳과 일하는 곳 가운데 어디로 보나요?', '일하는 곳입니다. 본사가 서울이어도 일하는 사업장이 통영이면 통영으로 봅니다. 중간에 일하는 곳을 옮겼을 때 어떻게 하는지는 시행령에서 정하기로 했고 아직 나오지 않았습니다.'],
];

const calc = `<div class="calc float">
<div class="ask">
<fieldset class="kind"><legend>누구인가요?</legend><div><label><input type="radio" name="kind" value="young" checked><span>청년(34세까지)</span></label><label><input type="radio" name="kind" value="other"><span>60세 이상, 장애인, 경력단절</span></label></div></fieldset>
<div><label class="line" for="area"><span>일하는 곳</span><span class="cell"><select id="area">${ZONES.map(([name], i) => `<option value="${i || ''}">${name}</option>`).join('')}</select></span></label></div>
<div id="town-field" hidden><label class="line" for="town"><span>시·군·구</span><span class="cell"><select id="town"></select></span></label></div>
<div><label class="line" for="start"><span>취업한 날</span><span class="cell date"><b id="start-text" aria-hidden="true"></b><input id="start" type="date" min="2012-01-01" max="2029-12-31"></span></label></div>
<div><label class="line" for="pay"><span>월급(세전)</span><span class="cell"><input id="pay" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="2,500,000" aria-describedby="pay-say"></span></label><p class="say" id="pay-say" role="status"></p></div>
</div>
<p class="wait" id="wait" hidden></p>
<div id="out" aria-live="polite">
<dl class="answer"><div><dt>감면</dt><dd id="o-end"></dd></div><div><dt>한 해 덜 내는 세금 <small id="example">(예시)</small></dt><dd id="o-year"></dd></div></dl>
<div class="why" id="why"></div>
<dl class="few"><dt>권역</dt><dd id="o-zone"></dd><dt>깎아 주는 비율</dt><dd id="o-rate"></dd><dt>달마다 떼는 소득세</dt><dd id="o-month"></dd><dt>남은 기간 모두</dt><dd id="o-all"></dd></dl>
</div>
</div>
<p class="note">식대처럼 세금이 안 붙는 돈은 월급에서 빼고 적으세요. ${NOW}년 요율로 본인 공제와 4대보험료만 넣은 어림이고, 다른 공제가 많으면 덜 내는 세금은 이보다 적습니다. 적은 것은 저장하지 않습니다.</p>`;

const side = `<h2>신청하는 법</h2>
<ul class="ticks"><li><b>직원이 회사에</b><br><a href="https://www.law.go.kr/LSW/flDownload.do?flSeq=153609253">중소기업 취업자 소득세 감면신청서</a>를 냅니다. 취업한 달의 다음 달 말일까지입니다. 군대에 다녀왔으면 병적증명서도 붙입니다.</li><li><b>회사가 세무서에</b><br>신청서를 받은 달의 다음 달 10일까지 감면 대상 명세서를 냅니다.</li><li><b>그다음 달 급여부터</b><br>깎은 소득세만 뗍니다. 연말정산에서 한 해 것을 다시 맞춥니다.</li></ul>
<p class="note">사장님이 할 일은 <a href="${GUIDE}">중소기업 취업자 소득세 감면, 사장님이 할 일</a>에 차례대로 적었습니다.</p>`;

const zoneRows = ZONES.map(([name, groups]) => [`<b>${name}</b>`, Object.entries(groups).map(([zone, towns]) => `<b>${zone}권역</b> ${towns.length ? towns.join(', ') : '모두'}`).join('<br>')]);

const text = `<h2 id="new">2027년부터 일하는 곳마다 다릅니다</h2>
<p>2026년까지는 어디에서 일하든 청년은 5년 동안 90%, 60세 이상과 장애인, 경력단절 근로자는 3년 동안 70%였습니다. 2027년에 번 돈부터는 일하는 곳의 권역에 따라 늘어납니다.</p>
${table(['일하는 곳', '청년', '60세 이상, 장애인, 경력단절'], NAMES.map((name, i) => [`<b>${name}</b>`, `${LONG.young[i]}년, ${RATE.young[i]}%`, `${LONG.other[i]}년, ${RATE.other[i]}%`]), `한 해에 깎아 주는 소득세는 모두 200만 원까지입니다. 2029년 12월 31일까지 취업한 분이 받습니다. <a href="${BOOK}">2027년부터 이렇게 달라집니다</a>의 17쪽입니다.`, 9)}
<p>이미 다니고 있는 분도 새 기간을 씁니다. 2025년 12월 31일에 감면 기간이 남아 있었으면 됩니다. 2021년 6월에 춘천(2권역)에서 취업한 청년은 2026년 6월에 끝났다가, 2027년 1월 급여부터 6월까지 다시 받습니다.</p>
<h2 id="money">월급마다 얼마를 덜 내나요?</h2>
${table(['월급', '90%', '80%', '70%'], PAYS.map(pay => [`${pay / 1e4}만 원`, ...[90, 80, 70].map(rate => won(saving(pay, rate).saved))]), `${NOW}년 열두 달을 일했을 때 덜 내는 소득세와 지방소득세입니다. 가족과 카드값 공제가 없는 직원으로 셌습니다.`)}
<p>월급이 적으면 원래 낼 소득세가 적어서 아끼는 돈도 적습니다. 월급이 오르면 커지다가 한도에 걸립니다.</p>
<h2 id="zones">우리 동네는 몇 권역인가요?</h2>
<p>행정안전부가 ${law('행정규칙/지방우대지수운영및관리규정', '지방우대지수 운영 및 관리 규정')}(2026년 11월 3일)에서 전국 229곳을 네 권역으로 나누었습니다. 숫자가 클수록 더 도와주는 곳입니다.</p>
<div class="zones">${table(['곳', '권역'], zoneRows, '고향사랑기부금을 깎아 주는 비율과 창업한 가게의 세금 감면도 2027년부터 이 권역을 씁니다.', 9)}</div>
${soldNote(['payroll'])}<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keepWords(a)]))}`;

export async function page() {
  const [script, css] = await Promise.all([bundle('../calc/young.js'), bundle('../calc/young.css')]);
  return shell({
    title: `중소기업 취업자 소득세 감면 계산기 ${NOW}, 권역별 기간`,
    desc: '일하는 곳과 취업한 날, 월급을 고르면 소득세 감면을 언제까지 받고 한 해에 얼마를 덜 내는지 나옵니다. 2027년부터 바뀐 1~4권역과 전국 시·군·구 표도 있습니다.',
    path: PATH,
    og: 'young-tax',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>중소기업 취업자 소득세 감면, 언제까지 얼마일까요?</h1>
<p class="lead">2027년부터 일하는 곳에 따라 청년은 5년에서 10년까지 소득세를 90% 덜 냅니다. 시·군·구를 고르면 나옵니다.</p>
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
<div class="links"><a href="${GUIDE}">감면, 사장님이 할 일</a><a href="/guide/year-end-settlement-for-shops">직원 연말정산</a>${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css}</style>\n</head>`);
}
