// 임금명세서와 급여대장의 빈 양식
// 임금명세서에 적을 것은 근로기준법 시행령 제27조의2 에 있다. 서식을 늘어놓은 시행규칙 제16조에 임금명세서는 없어서 모양은 우리가 잡았다
// 급여대장은 첫 쪽이 한 달에 여러 사람, 둘째 쪽이 법정 서식인 임금대장(시행규칙 별지 제17호서식)이다. 대장에 적을 것은 시행령 제27조에 있다
// 보험료와 세금을 얼마로 적으라는 말은 넣지 않는다. 주민등록번호를 적는 칸도 두지 않는다
import { own } from './blank-own.mjs';

export const PAY_CSS = `
.pay{--c:#24375c;--w:#eef2f8}
.pay th{font-size:9.4pt}
.pay td{font-size:10pt}
.pay i{display:inline-block}
.pay .head{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:5mm}
.pay .head h1{font-size:27pt;letter-spacing:.2em;text-indent:0;text-align:left}
.pay .month{font-size:14pt;font-weight:700;white-space:nowrap}
.pay .month i,.pay .top i{border-bottom:.3mm solid #555;height:6mm}
.pay .soft{color:#6b6b6b}
.pay .ends{display:flex;justify-content:space-between;align-items:center}
.pay .net th{font-size:11pt}
.pay .net td{font-size:11pt}
.pay .small{font-size:8.6pt;line-height:1.5;color:#4c4c4c;word-break:keep-all}
.pay .mid{text-align:center;font-size:11pt}
.pay .top h1{letter-spacing:.16em}
.pay .top span{white-space:nowrap}
.pay .two,.pay.law table{border-width:.6mm}
.pay .two th{font-size:8.6pt;padding:0;white-space:nowrap}
.pay .two .up>*{border-top:.6mm solid var(--c);border-bottom:.2mm solid #a9b4c8}
.pay .two .low>*{border-top:.2mm solid #a9b4c8;border-bottom:.6mm solid var(--c)}
.pay .two .up>.both{border-bottom:.6mm solid var(--c)}
.pay.law{--c:#1a1a1a;--w:#fff}
.pay.law .top{height:9mm;margin:1mm 0 2.4mm;align-items:flex-end}
.pay.law .top h1{font-size:19pt;letter-spacing:.5em;text-indent:.5em}
.pay.law .top span{width:62mm;font-size:10pt}
.pay.law .rule{font-size:7.8pt;line-height:1.2}
.pay.law th{background:none;font-weight:400;font-size:8.4pt;line-height:1.35;padding:0}
.pay.law table+table{margin-top:-.6mm}
.pay.law .split{position:relative}
.pay.law .split svg{position:absolute;left:0;top:0;width:100%;height:100%}
.pay.law .split span{position:absolute;top:1.4mm;right:.8mm}
.pay.law .split span+span{top:auto;right:auto;bottom:1.4mm;left:.8mm}
.pay.law .kind{text-align:right;font-size:7pt;color:#5b5b5b;margin-top:1mm}
`;

const cols = list => `<colgroup>${list.map(w => `<col style="width:${w}mm">`).join('')}</colgroup>`;
const gap = mm => `<i style="width:${mm}mm"></i>`;
const day = (y = 14, m = 9, d = 9) => `<span style="white-space:nowrap">${gap(y)}년${gap(m)}월${gap(d)}일</span>`;
const table = (widths, rows, more = '') => `<table${more}>${cols(widths)}\n${rows.join('\n')}\n</table>`;
const tr = (mm, ...cells) => `<tr style="height:${mm}mm">${cells.join('')}</tr>`;
const th = (text, more = '') => `<th${more}>${text}</th>`;
const td = (text = '', more = '') => `<td${more}>${text}</td>`;
const soft = (text = '', more = '') => td(text, ` class="soft${more}"`); // 옅게 미리 적어 두는 것. 다른 항목이면 빈 줄에 적는다
const unit = word => td(word, ' class="r soft"');
const numbers = n => Array.from({ length: n }, (_, i) => i);

// ---- 임금명세서
const PAID = ['기본급', '주휴수당', '연장근로수당', '야간근로수당', '휴일근로수당', '식대', '상여금'];
const TAKEN = ['국민연금', '건강보험', '장기요양보험', '고용보험', '소득세', '지방소득세'];
const BY_HOUR = ['연장근로수당', '야간근로수당', '휴일근로수당']; // 시간 수를 꼭 적어야 하는 것
const HOURS = [['근로일수', '일'], ['근로시간', '시간'], ['연장근로', '시간'], ['야간근로', '시간'], ['휴일근로', '시간']];
const how = (a, b, c) => `${gap(a)}시간 ×${gap(b)}원 ×${gap(c)}`;
const NET = '<span class="ends"><span class="hint">지급액 계 − 공제액 계</span><span>원</span></span>';
const SAY = '계산방법은 일한 날이나 시간에 따라 금액이 달라지는 항목에 적습니다. 보기: 16시간 × 12,000원 × 1.5';

const one = `<div class="page pay">
<div class="head"><h1>임금명세서</h1><span class="month">${gap(22)} 년 ${gap(13)} 월분</span></div>
${table([22, 66, 34, 62], [
  tr(9.4, th('회사'), td('', own('name', { pt: 12 })), th('급여를 준 날'), td(day())),
  tr(9.4, th('성명'), td(), th('생년월일 또는 사번'), td()),
  tr(9.4, th('부서'), td(), th('직급'), td()),
])}
<div class="gap" style="height:3.6mm"></div>
${table([50, 42, 50, 42], [
  tr(7, th('지급 항목'), th('금액(원)'), th('공제 항목', ' class="go"'), th('금액(원)')),
  ...numbers(12).map(i => tr(7.8, soft(PAID[i]), td(), soft(TAKEN[i], ' go'), td())),
  tr(9, th('지급액 계'), td(), th('공제액 계', ' class="go"'), td()),
  `<tr class="net" style="height:12mm">${th('실제로 받는 금액')}${td(NET, ' colspan="3"')}</tr>`,
])}
<div class="gap" style="height:3.6mm"></div>
${table(HOURS.map(() => 36.8), [tr(6.6, ...HOURS.map(([name]) => th(name))), tr(9, ...HOURS.map(([, word]) => unit(word)))])}
<div class="gap" style="height:3.6mm"></div>
${table([44, 98, 42], [
  tr(6.6, th('항목'), th('계산방법'), th('금액(원)')),
  ...numbers(6).map(i => tr(7.8, soft(BY_HOUR[i]), soft(BY_HOUR[i] && how(17, 28, 14)), td())),
])}
<p class="small" style="margin-top:1.6mm">${SAY}</p>
<div class="mid" style="margin-top:7mm">한 달 동안 수고하셨습니다.</div>
<p class="foot">too-liz.com</p></div>`;

// 반으로 잘라 두 사람에게 주는 것. 자르는 줄이 종이 한가운데(148.5mm)에 온다. 계산방법을 지급 항목 바로 옆에 적는다
const half = `<section style="height:135.5mm">
<div class="head" style="margin-bottom:2.4mm"><h1 style="font-size:18pt">임금명세서</h1><span class="month" style="font-size:12pt">${gap(18)} 년 ${gap(11)} 월분</span></div>
${table([17, 45, 32, 30, 22, 38], [
  tr(7.6, th('회사'), td('', ` colspan="3"${own('name', { pt: 11 })}`), th('급여를 준 날'), td(day(11, 6.5, 6.5))),
  tr(7.6, th('성명'), td(), th('생년월일 또는 사번'), td(), th('부서, 직급'), td()),
])}
<div class="gap"></div>
${table([30, 61, 31, 31, 31], [
  tr(6, th('지급 항목'), th('계산방법'), th('금액(원)'), th('공제 항목', ' class="go"'), th('금액(원)')),
  ...numbers(9).map(i => tr(7.4, soft(PAID[i]), soft(BY_HOUR.includes(PAID[i]) ? how(9, 17, 8) : ''), td(), soft(TAKEN[i], ' go'), td())),
  tr(7.6, th('지급액 계', ' colspan="2"'), td(), th('공제액 계', ' class="go"'), td()),
  `<tr class="net" style="height:9.4mm">${th('실제로 받는 금액', ' colspan="2"')}${td(NET, ' colspan="3"')}</tr>`,
])}
<div class="gap"></div>
${table(HOURS.flatMap(() => [17, 19.8]), [tr(7.4, ...HOURS.map(([name, word]) => th(name) + unit(word)))])}
<p class="small" style="margin-top:1mm">${SAY}</p>
</section>`;
const halves = `<div class="page pay" style="padding-top:9mm">${half}
<div style="height:8mm;display:flex;align-items:center;gap:3mm;color:#8a8a8a;font-size:7.6pt"><i style="flex:1;border-top:.25mm dashed #9a9a9a"></i>자르는 곳<i style="flex:1;border-top:.25mm dashed #9a9a9a"></i></div>
${half}
<p class="foot" style="bottom:5mm">too-liz.com</p></div>`;
export const payslip = () => one + halves;

// ---- 급여대장. 눕힌 A4 한 장에 한 달치를 한 사람 한 줄로 적는다
// 한 줄을 위아래로 나누어 위에는 지급을, 아래에는 공제를 적는다. 옆으로 모두 늘어놓으면 금액 칸이 14mm 도 안 되어 손으로 쓰기 어렵다
const UP = ['기본급', '연장수당', '야간수당', '휴일수당', '식대', '', ''];
const LOW = ['국민연금', '건강보험', '장기요양', '고용보험', '소득세', '지방소득세', ''];
const BAND = 7; // 위아래 한 칸의 높이(mm)
const band = (up, low) => `<tr class="up" style="height:${BAND}mm">${up.join('')}</tr>\n<tr class="low" style="height:${BAND}mm">${low.join('')}</tr>`;
const go = ' class="go"';
const LITTLE = ' style="font-size:8pt"'; // 칸보다 긴 이름
const name = text => (text ? th(text) : td()); // 이름이 없는 칸은 비워 두어 적게 한다
const foot = '<p class="foot" style="left:12mm;right:12mm;bottom:5mm">too-liz.com</p>';
const monthly = `<div class="page wide pay"><div class="top"><h1>급여대장</h1><span class="month">${gap(20)} 년 ${gap(12)} 월</span><span>급여를 준 날 ${gap(11)} 월 ${gap(11)} 일</span><span>회사 <i${own('name', { pt: 11 })} style="width:70mm"></i></span></div>
${table([7, 24, 19.5, 12.5, 12.5, 14, 7, 23, 17.5, 17.5, 17.5, 17.5, 17.5, 17.5, 24, 24.5], [
  band(
    [th('번호', ` rowspan="2" class="both"${LITTLE}`), ...['성명', '입사일', '근로일수', '근로시간', '시급'].map(text => th(text)), th('지급', go), ...UP.map(name), th('지급액 계'), th('실제로 받는 금액', go)],
    [th('생년월일 또는 사번', LITTLE), ...['하는 일', '연장시간', '야간시간', '휴일시간'].map(text => th(text)), th('공제', go), ...LOW.map(name), th('공제액 계'), th('명세서 준 날', go)],
  ),
  ...numbers(10).map(i => band(
    [td(i + 1, ' rowspan="2" class="c soft both" style="padding:0"'), td().repeat(5), th('지급', go), td().repeat(UP.length + 1), td('', go)],
    [td().repeat(5), th('공제', go), td().repeat(LOW.length + 1), td('', go)],
  )),
  band(
    [th('합계', ' colspan="6" rowspan="2" class="both" style="font-size:11pt"'), th('지급', go), td().repeat(UP.length + 1), td('', ' rowspan="2" class="go both"')],
    [th('공제', go), td().repeat(LOW.length + 1)],
  ),
], ' class="two"')}
<p class="small" style="margin-top:1.4mm">한 사람이 한 줄입니다. 위에는 지급을, 아래에는 공제를 적습니다. 실제로 받는 금액은 지급액 계에서 공제액 계를 뺀 것입니다.</p>
${foot}</div>`;

// 법정 서식. 칸의 이름과 차례, 열다섯 줄이 모두 서식 그대로다. 본디 420mm×297mm(A3 가로)인 것을 A4 가로에 맞춰 줄였다
const FACTS = ['성&emsp;명', '생 년 월 일', '기능 및 자격', '고용연월일', '종사업무'];
const BASIS = ['기본시간급', '기본일급', '기본월급', '부양가족수', '1인당 지급액', '계산시간'];
const TIMES = ['근로<br>일수', '근로<br>시간수', '연장<br>근로<br>시간수', '휴일<br>근로<br>시간수', '야간<br>근로<br>시간수', '기본급'];
const EXTRA = ['가족<br>수당', '연장근로<br>수당', '휴일근로<br>수당', '야간근로<br>수당'];
const LAST = ['총액', '공제액', '영수액', '영수인'];
const MONTHS = [9.2, 8, 9.2, 9.2, 9.2, 9.2, 18.5, 13, 15.6, 15.6, 15.6, 15.6, 15.6, 18.5, 12, 14, 18.5, 16, 18.5, 12];
const tall = ' rowspan="3"';
const ledger = `<div class="page wide pay law">
<p class="rule">근로기준법 시행규칙 [별지 제17호서식]</p>
<div class="top"><span></span><h1>임금대장</h1><span>관리번호 :</span></div>
${table([26, 27, 26, 27, 34, 22, 19, 25, 20, 24, 23], [
  tr(6.4, ...FACTS.map(text => th(text)), th('임금계산기초사항', ' colspan="3"'), th('가족수당계산기초사항', ' colspan="3"')),
  tr(6, ...FACTS.map(() => td('', ' rowspan="2"')), ...BASIS.map(text => th(text))),
  tr(9, td().repeat(BASIS.length)),
])}
${table(MONTHS, [
  tr(5.6, th('<svg viewBox="0 0 1 1" preserveAspectRatio="none"><path d="M0 0 1 1" stroke="#1a1a1a" stroke-width=".28mm" vector-effect="non-scaling-stroke"/></svg><span>구분</span><span>월별</span>', `${tall} class="split"`), ...TIMES.map(text => th(text, tall)), th('여러 가지 수당', ' colspan="6"'), th('현&ensp;금', tall), th('그 밖의 임금', ' colspan="2"'), ...LAST.map(text => th(text, tall))),
  tr(5.6, ...EXTRA.map(text => th(text, ' rowspan="2"')), td('', ' rowspan="2"').repeat(2), th('현&emsp;물', ' colspan="2"')),
  tr(9, th('품명'), th('수량<br>평가액')),
  ...numbers(15).map(() => tr(8.5, td().repeat(MONTHS.length))),
])}
<p class="kind">법정 서식은 420mm×297mm(A3 가로)입니다. A4 가로에 맞게 줄였습니다. A3 용지에 키워서 인쇄하면 칸이 넓어집니다.</p>
${foot}</div>`;
export const payroll = () => monthly + ledger;
