// 연차 계산 쪽: 적는 칸과, 검색으로 온 사람이 읽을 글. 칸의 움직임은 leave.js, 계산은 leave-calc.js 에 있다
// 읽고 쓴 것(2026년 12월 24일): 근로기준법 제11·18·36·42·49·55·60·61조(법률 제21784호), 시행령 제6조와 별표 1·2(대통령령 제36906호), 대법원 2021다227100(2021. 10. 14.).
// 노동부의 해석은 빠른인터넷상담 답변과 보도자료를 검색으로 읽었다. 시행령 가운데 나눠 쓰는 단위(반일, 연 5일)는 입법예고안이다. 2026-12-29 국무회의에서 정한 시행령에 이 내용이 들어 있는지는 찾지 못했다
import { CALCS } from '../calcs.mjs';
import { BUSINESS } from '../config.mjs';
import { crumbLd, esc, faq, faqLd, shell } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';
import { yearly } from './leave-calc.js';
import { count, day, money } from './parts.mjs';
import { keepWords as keep } from './shared.js';

const PATH = '/calc/annual-leave';
const NAME = '연차 계산기';

const law = (article, text = `제${article}조`) => `<a href="https://www.law.go.kr/법령/근로기준법/제${article}조">${text}</a>`;
const ask = id => `https://www.moel.go.kr/minwon/fastcounsel/fastcounselView.do?inetDcssMngId=${id}`;

const notFor = [
  ['늘 일하는 사람이 다섯 명이 안 되는 곳', '연차를 꼭 주지 않아도 됩니다(<a href="https://www.law.go.kr/법령/근로기준법시행령/제7조">시행령 제7조</a>의 별표 1). 주기로 약속했으면 약속대로 줍니다. 몇 명으로 세는지는 <a href="/guide/under-five-employees#count">사람 수 세는 법</a>에 있습니다.'],
  ['빠진 날이 많은 사람', `1년에 80%보다 적게 나왔으면 15일이 아니라, 빠지지 않고 나온 달마다 하루가 생깁니다(${law('60', '근로기준법 제60조')}). 첫해에 빠진 달이 있으면 그달의 하루가 생기지 않습니다.`],
  ['개인 사정으로 오래 쉰 사람', `회사의 허락을 받고 쉰 기간은 빼고 다시 세어서 15일보다 적어질 수 있습니다(<a href="${ask('202512110524193150657')}">노동부 답변</a>). 육아휴직, 출산휴가, 일하다 다쳐서 쉰 날은 나온 날로 보므로 그대로 맞습니다.`],
  ['회사 규칙이 더 좋은 곳', '첫해부터 15일을 주거나 해마다 하루씩 늘려 주는 회사는 그 규칙을 따릅니다.'],
];

const questions = [
  ['1년만 일하고 그만두면 연차가 며칠인가요?', '11일입니다. 달마다 생긴 것이 전부입니다. 15일은 1년을 채운 다음 날에도 다니고 있어야 생깁니다. 2021년 10월에 대법원이 그렇게 정했고(2021다227100), 노동부도 따릅니다(<a href="https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=13052">고용노동부</a>).'],
  ['아르바이트도 연차가 있나요?', `한 주에 15시간 이상 일하고, 늘 일하는 사람이 다섯 명 이상인 곳이면 있습니다(${law('18', '근로기준법 제18조')}). 짧게 일하면 시간에 맞춰 줄어듭니다. 하루 4시간씩 닷새를 일하면 60시간, 그 사람의 하루로 15일입니다.`],
  ['지각이나 조퇴를 하면 그달 연차가 안 생기나요?', `생깁니다. 늦게 오거나 일찍 가도 나온 날이라서 결근이 아닙니다(<a href="${ask('202407290324408500901')}">노동부 답변</a>).`],
  ['수습 기간도 들어가나요?', `네. 수습으로 일한 첫날부터 셉니다(<a href="${ask('202310160924426071000')}">노동부 답변</a>).`],
  ['빨간 날에 쉰 것을 연차로 빼도 되나요?', `다섯 명 이상이 일하는 곳에서는 안 됩니다. 공휴일은 원래 돈을 받고 쉬는 날입니다(${law('55', '근로기준법 제55조')}).`],
  ['통상임금에는 무엇이 들어가나요?', '일한 값으로 정기적으로, 모두에게 주기로 정한 돈입니다(<a href="https://www.law.go.kr/법령/근로기준법시행령/제6조">시행령 제6조</a>). 기본급과 달마다 주는 직책수당이 그렇습니다. 정기 상여금도 달마다의 몫으로 나눠 더합니다(<a href="https://www.moel.go.kr/news/notice/noticeView.do?bbs_seq=20250200254">2025년에 바뀐 노동부 지침</a>). 야근수당은 넣지 않습니다. 회사 규칙에 평균임금으로 준다고 적혀 있으면 그것으로 계산합니다.'],
  ['연차수당은 언제까지 달라고 할 수 있나요?', `받을 날부터 3년입니다(${law('49', '근로기준법 제49조')}). 그만둘 때는 14일 안에 주어야 합니다(${law('36', '제36조')}).`],
  ['반차나 시간으로 쪼개 쓸 수 있나요?', `2027년 6월 9일까지는 회사가 정한 대로입니다. 6월 10일부터는 직원이 나눠 쓰겠다고 하면 회사가 주어야 합니다(${law('60', '근로기준법 제60조')}). 얼마씩 며칠까지인지는 시행령으로 정하는데, 2026년 7월에 나온 안은 반나절씩 한 해에 5일까지이고, 확정됐다는 발표는 아직 찾지 못했습니다.`],
  ['회사가 1월 1일로 세는데 손해 아닌가요?', `다니는 동안에는 회사 규칙대로 하고, 그만둘 때 입사일로 센 것보다 적으면 모자란 만큼 돈으로 받습니다(<a href="${ask('202312131054528681000')}">노동부 답변</a>). 위에서 '그만둘 때'와 '1월 1일'을 고르면 견주어 줍니다.`],
  ['여기에 적은 내용이 이 사이트로 넘어오나요?', '아니요. 계산도 글도 지금 쓰는 휴대폰이나 컴퓨터 안에서만 만들고, 저장하지 않습니다. 화면을 닫으면 사라집니다.'],
];

const two = (legend, name, [a, first], [b, second]) => `<fieldset class="kind"><legend>${legend}</legend><div><label><input type="radio" name="${name}" id="${a}" checked><span>${first}</span></label><label><input type="radio" name="${name}" id="${b}"><span>${second}</span></label></div></fieldset>`;

const calc = `<div class="calc vat">
<div class="ask">
${two('무엇을 볼까요?', 'kind', ['now', '지금 남은 연차'], ['quit', '그만둘 때 연차'])}
${day('hire', '입사일', '처음 일한 날입니다. 수습으로 일한 날부터 셉니다.', '', '1950-01-01')}
${day('at', '<span id="at-name">언제로 볼까요?</span>', '고르지 않으면 오늘입니다.')}
<div class="basis">${two('연차를 세는 기준', 'basis', ['hired', '입사일'], ['january', '1월 1일'])}
<p class="help" id="basis-help" hidden>회계연도 기준이라고도 합니다. 모두 한날에 맞추기로 회사 규칙에 정한 곳만 고르세요.</p></div>
${count('used', '쓴 연차', '일', '입사일을 고르면 언제부터 쓴 날을 적는지 나옵니다.', '3.5', 'decimal')}
${money('month', '한 달 통상임금', '적으면 남은 연차가 얼마인지도 나옵니다. 기본급에 달마다 똑같이 받는 수당을 더하세요.', '3,000,000')}
<div class="faq"><details id="more"><summary>짧게 일하거나 시급으로 받나요?</summary>
${count('dh', '하루에 일하는 시간', '시간', '쉬는 시간은 빼세요. 적지 않으면 8시간입니다.', '4', 'decimal')}
${count('wh', '한 주에 일하는 시간', '시간', '적지 않으면 하루 시간의 다섯 배입니다.', '20', 'decimal')}
${money('hour', '시급', '적으면 월급 대신 시급으로 계산합니다.', '10,700')}</details></div>
</div>
<div id="result" aria-live="polite">
<p class="wait" id="wait"></p>
<div id="out" hidden>
<dl class="answer"><div><dt id="top-name"></dt><dd id="o-top"></dd></div><div><dt>언제까지</dt><dd id="o-when"></dd></div></dl>
<div class="why" id="why"></div>
<dl class="few" id="lines"></dl>
<p class="why">늘 다섯 명 이상이 일하는 곳에서 빠지지 않고 나온 사람을 기준으로 계산했습니다. <a class="keep" href="#not">이 계산기가 안 맞는 때</a></p>
</div>
</div>
</div>
<p class="note">근로기준법으로 계산한 것이며 법률 상담이 아닙니다. 적은 것은 저장하지 않고, 이 사이트로 넘어오지도 않습니다.</p>`;

const row = (name, value) => `<dt><span>${name}</span></dt><dd>${value}</dd>`;
const side = `<div id="mine" hidden>
<h2>생기는 날과 끝나는 날</h2>
<div class="scroll"><table class="grants"><thead><tr><th>생기는 날</th><th>며칠</th><th>언제까지 쓰나</th></tr></thead><tbody id="grants"></tbody></table></div>
<div id="push">
<h2>사용 촉진을 하려면</h2>
<p>회사가 이때 두 번 종이로 알렸는데도 쓰지 않은 연차는 수당을 주지 않아도 됩니다(${law('61', '근로기준법 제61조')}). 정한 때를 지켜야 합니다.</p>
<div class="calc vat"><dl class="few" id="push-lines"></dl></div>
<p class="go"><a class="btn line" href="/guide/annual-leave-for-small-companies#push">통지서 양식과 주는 법</a></p>
</div>
<h2>보낼 글</h2>
<p class="letter" id="letter"></p>
<div class="go"><button class="btn" id="send" type="button" hidden>글로 보내기</button><button class="btn" id="copy" type="button">글 복사하기</button></div>
<p class="say" id="said" role="status"></p>
<textarea class="letter" id="by-hand" rows="9" readonly hidden aria-label="보낼 글"></textarea>
</div>
<div id="example">
<h2>이렇게 계산합니다</h2>
<p>지어낸 직원입니다. 2024년 3월 4일에 들어왔고 2027년 5월 18일에 봅니다.</p>
<div class="calc vat"><dl class="few">${row('생긴 연차<small>3년을 채워 15일 + 1일</small>', '16일')}${row('쓴 연차<small>2027년 3월 4일부터</small>', '3.5일')}${row('<b>남은 연차</b>', '12.5일')}${row('언제까지', '2028년 3월 3일')}</dl></div>
</div>`;

// 몇 년째에 며칠인지. 같은 날 수끼리 묶는다
const steps = [];
for (let n = 1; n <= 21; n++) {
  const last = steps[steps.length - 1];
  if (last?.days === yearly(n)) {
    last.to = n;
  }
  else {
    steps.push({ from: n, to: n, days: yearly(n) });
  }
}
const table = `<div class="table"><table><thead><tr><th>꽉 채운 햇수</th><th>연차</th></tr></thead><tbody><tr><td>1년이 될 때까지</td><td>한 달에 1일씩, 모두 11일</td></tr>${steps.map(x => `<tr><td>${x.days === 25 ? '21년부터' : `${x.from}년, ${x.to}년`}</td><td>${x.days}일</td></tr>`).join('')}</tbody></table></div>`;

const text = `<h2>연차는 이렇게 생깁니다</h2>
<p>${keep(`들어온 지 1년이 될 때까지는 한 달을 빠지지 않고 나올 때마다 하루씩 생깁니다. 1년을 채우고 그 사이에 80% 이상 나왔으면 15일이 한꺼번에 생기고, 3년째부터 두 해마다 하루씩 늘어 25일까지 갑니다(${law('60', '근로기준법 제60조')}).`)}</p>
${table}
<p>${keep('달마다 생긴 것은 들어온 지 1년이 되면 끝납니다. 1년을 채워 생긴 것은 생긴 날부터 1년 동안 씁니다. 그때까지 못 쓴 것은 돈으로 받습니다.')}</p>
<h2>입사일로 세는 것과 1월 1일로 세는 것</h2>
<p>${keep('법은 직원마다 입사일을 기준으로 합니다. 직원이 많으면 끝나는 날이 모두 달라서, 회사 규칙으로 1월 1일에 맞추기도 합니다. 그러면 들어온 다음 해 1월 1일에 지난해 다닌 날만큼 먼저 줍니다. 7월 1일에 들어왔으면 15일 × 184일 ÷ 365일로 7.56일입니다.')}</p>
<p>${keep('소수점을 어느 자리에서 올릴지는 법에 없습니다. 이 계산기는 반날(0.5일) 자리로 올립니다.')}</p>
<h2 id="not">이 계산기가 안 맞는 때</h2>
<ul class="ticks no">${notFor.map(([when, why]) => `<li><b>${when}</b><br>${keep(why)}</li>`).join('')}</ul>
<h2>직원이 여럿이면</h2>
<p>이름과 입사일만 적으면 모두의 남은 연차와 통지서를 줄 때가 한 장에 나오는 엑셀이 있습니다. 무료입니다.</p>
<p class="go"><a class="btn" href="/excel/annual-leave">연차 관리대장 받기</a>${BUSINESS ? ' <a class="btn line" href="/custom/excel">우리 회사 규칙에 맞춰 맡기기</a>' : ''}</p>
<h2>자주 묻는 것</h2>
${faq(questions.map(([q, a]) => [q, keep(a)]))}`;

export async function page() {
  const [script, css, more, unit, own] = await Promise.all([bundle('../calc/leave.js'), bundle('../calc/calc.css'), bundle('../calc/vat.css'), bundle('../calc/refund.css'), bundle('../calc/leave.css')]);
  return shell({
    title: '연차 계산기: 입사일로 연차 개수, 남은 연차와 퇴사 연차수당',
    desc: '입사일만 고르면 지금까지 생긴 연차와 없어지는 날이 나옵니다. 1년 미만, 회계연도 기준, 짧게 일하는 직원도 되고, 그만둘 때 연차수당과 사용 촉진 날짜까지 계산합니다.',
    path: PATH,
    og: 'annual-leave',
    current: 'calc',
    jsonld: [crumbLd(NAME, PATH), faqLd(questions)],
    script,
    body: `<div class="wrap tool">
<p class="crumb"><a href="/#calc">‹ 계산기</a></p>
<div class="head">
<h1>연차 계산기</h1>
<p class="lead">입사일만 고르면 연차가 며칠 생겼고 언제 끝나는지 나옵니다. 그만둘 때 받을 연차수당도 계산합니다.</p>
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
<div class="links"><a href="/guide/annual-leave-for-small-companies">연차 신청서와 사용 촉진 통지서 양식</a><a href="/excel/annual-leave">연차 관리대장 엑셀</a><a href="/phone/staff-schedule">알바 근무표</a><a href="/guide/january-2027-changes">2027년 1월에 바뀌는 것</a>${CALCS.filter(c => c.path !== PATH).map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}<a href="/tools">도구 모두 보기</a></div>
</div></section>`,
  }).replace('</head>', () => `<style>${css}${more}${unit}${own}</style>\n</head>`);
}
