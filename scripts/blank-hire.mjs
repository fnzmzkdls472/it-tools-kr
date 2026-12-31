// 알바 근로계약서와 친권자 동의서의 빈 양식. 적을 것은 고용노동부의 '단시간근로자 표준근로계약서'를 따르고, 말은 쉽게 풀었다
// 근로기준법 제17조와 시행령 제8조, 별표 2(짧게 일하는 사람의 계약서), 제66조와 제67조(18세 미만), 기간제 및 단시간근로자 보호 등에 관한 법률 제6조(더 일하면 50%), 제17조(요일마다의 시간)
import { own } from './blank-own.mjs';

export const HIRE_CSS = `
.hire h1{letter-spacing:.3em;text-indent:.3em}
.hire .sub{text-align:center;font-size:10pt;color:#4c4c4c;margin-top:1.4mm}
.hire .say{font-size:10.4pt;line-height:1.6;margin:4mm 0 2.6mm}
.hire .say i{border-bottom:.3mm solid #555;height:5.4mm;vertical-align:-1mm}
.hire td{font-size:9.6pt;line-height:1.6}
.hire td.day-of{padding:0}
.hire td i.u{border-bottom:.25mm solid #777;height:4.6mm;vertical-align:-.6mm}
.hire .week{border:0}
.hire .week td,.hire .week th{border-width:0 .2mm .2mm 0;text-align:center;padding:0;font-size:9pt}
.hire .week tr>*:last-child{border-right:0}
.hire .week tr:last-child>*{border-bottom:0}
.hire .tick{margin-right:4.5mm}
.hire .ends{line-height:1.7;font-size:9.4pt;margin-top:2.4mm;word-break:keep-all}
`;

const cols = list => `<colgroup>${list.map(w => `<col style="width:${w}mm">`).join('')}</colgroup>`;
const page = body => `<div class="page leave hire">${body}<p class="foot">too-liz.com</p></div>`;
const gap = mm => `<i style="width:${mm}mm"></i>`;
const u = mm => `<i class="u" style="width:${mm}mm"></i>`;
const day = (y = 14, m = 9, d = 9) => `<span class="day">${gap(y)}년${gap(m)}월${gap(d)}일</span>`;
const box = text => `<span class="tick"><i class="box"></i>${text}</span>`;
const table = (widths, rows, more = '') => `<table${more}>${cols(widths)}\n${rows.join('\n')}\n</table>`;
const tr = (mm, ...cells) => `<tr style="height:${mm}mm">${cells.join('')}</tr>`;
const th = (text, more = '') => `<th${more}>${text}</th>`;
const td = (text = '', more = '') => `<td${more}>${text}</td>`;

const DAYS = [...'월화수목금토일'];
const week = table([22, ...DAYS.map(() => 134 / 7)], [
  tr(6, th('요일'), ...DAYS.map(x => th(x))),
  ...['시작', '끝', '쉬는 시간', '일하는 시간'].map(name => tr(6.6, th(name), ...DAYS.map(() => td()))),
], ' class="week"');

const contract = page(`<h1>근로계약서</h1>
<p class="sub">시간제, 알바 (단시간근로자)</p>
<div class="say"><i style="width:46mm"></i>(아래 '사업주')와<i style="width:36mm"></i>(아래 '근로자')은(는) 아래와 같이 근로계약을 맺습니다.</div>
${table([28, 156], [
  tr(12, th('일하는 기간'), td(`${day(14, 8, 8)}부터<br>${box('끝나는 날을 정하지 않음')}${box(`${day(14, 8, 8)}까지`)}`)),
  tr(8, th('일하는 곳'), td()),
  tr(8, th('하는 일'), td()),
  tr(32.4, th('일하는 날과<br>시간'), td(week, ' class="day-of"')),
  tr(7.6, th('한 주 모두'), td(`${gap(16)}시간 <span class="hint">(쉬는 시간은 뺍니다)</span>`)),
  tr(12, th('주휴일'), td(`${box(`매주${gap(12)}요일. 한 주에 일하기로 한 날 모두 나오면 유급으로 쉽니다`)}<br>${box('없음 (한 주 15시간 미만)')}`)),
  tr(8, th('시급'), td(`${gap(34)}원`)),
  tr(13.6, th('주휴수당'), td(`${box('시급과 따로 줍니다')}${box('없음 (한 주 15시간 미만)')}<br>${box(`시급에 들어 있습니다 (기본 시급${u(24)}원 + 주휴수당${u(20)}원)`)}`)),
  tr(13.6, th('더 일했을 때'), td(`위에 적은 시간보다 더 일할 때는 근로자의 동의를 받고, 더 일한 시간에는<br>시급의${u(14)}%를 더 얹어 줍니다.`)),
  tr(8, th('그 밖의 돈'), td(`${box('없음')}${box(`있음 (상여금, 식대, 교통비 등:${u(62)})`)}`)),
  tr(12, th('급여 주는 날'), td(`매달${gap(12)}일부터${gap(12)}일까지 일한 것을${gap(12)}일에 줍니다. 쉬는 날이면 그 전날 줍니다.<br>${box('본인 통장으로 보냄')}${box('본인에게 직접 줌')}`)),
  tr(8, th('연차'), td('근로기준법에서 정한 대로, 일하는 시간에 맞추어 줍니다.')),
  tr(8, th('사회보험'), td(['고용보험', '산재보험', '국민연금', '건강보험'].map(box).join(''))),
  tr(16, th('따로 정한 것'), td()),
])}
<p class="ends">이 계약에 없는 것은 근로기준법을 따릅니다. 사업주와 근로자는 이 계약을 성실하게 지킵니다.<br>사업주는 계약을 맺을 때 이 계약서를 한 장 더 만들어 근로자에게 줍니다.</p>
<div class="mid" style="margin:2.6mm 0 2.6mm">${day(18, 11, 11)}</div>
${table([13, 21, 70, 20, 60], [
  tr(8.4, th('사업주', ' rowspan="2"'), th('가게 이름'), td('', own('name', { pt: 11 })), th('전화'), td('', own('tel', { pt: 11 }))),
  tr(8.4, th('주소'), td('', own('addr', { pt: 9 })), th('대표자'), td('(서명)', ` class="r hint"${own('owner', { pt: 11, keep: '' })}`)),
  tr(8.4, th('근로자', ' rowspan="2"'), th('이름'), td('(서명)', ' class="r hint"'), th('전화'), td()),
  tr(8.4, th('주소'), td('', ' colspan="3"')),
])}
<div class="name" style="margin-top:3mm;font-size:10pt">근로계약서 한 장을 받았습니다. 근로자<i style="width:44mm"></i>(서명)</div>`);

const parent = page(`<h1 style="margin:4mm 0 3mm;letter-spacing:.12em;text-indent:.12em">친권자(후견인) 동의서</h1>
<p class="sub">18세 미만인 사람이 일할 때</p>
<p class="part" style="margin-top:9mm">친권자(후견인)</p>
${table([27, 65, 27, 65], [
  tr(11, th('이름'), td(), th('생년월일'), td()),
  tr(11, th('근로자와의 관계'), td(), th('전화'), td()),
  tr(11, th('주소'), td('', ' colspan="3"')),
])}
<p class="part" style="margin-top:7mm">일할 사람</p>
${table([27, 65, 27, 65], [
  tr(11, th('이름'), td(), th('생년월일'), td()),
  tr(11, th('주소'), td('', ' colspan="3"')),
])}
<p class="part" style="margin-top:7mm">일할 곳</p>
${table([27, 65, 27, 65], [
  tr(11, th('가게 이름'), td('', own('name', { pt: 12 })), th('대표자'), td('', own('owner', { pt: 12 }))),
  tr(11, th('주소'), td('', ` colspan="3"${own('addr', { pt: 11 })}`)),
  tr(11, th('전화'), td('', own('tel', { pt: 12 })), th('하는 일'), td()),
])}
<div class="say" style="margin-top:14mm;text-align:center;font-size:12pt">위 사람이 위 가게에서 일하는 것에 동의합니다.</div>
<div class="mid" style="margin-top:12mm">${day(20, 13, 13)}</div>
<div class="name" style="margin-top:10mm">친권자(후견인)${gap(52)}(서명)</div>
<p class="small" style="margin-top:22mm">가족관계증명서를 함께 받아 가게에 둡니다(근로기준법 제66조). 이 동의서가 있어도 근로계약서는 일할 사람 본인과 씁니다. 부모가 대신 계약할 수 없습니다(제67조). 15세가 안 된 사람과 중학교에 다니는 사람은 고용노동부의 취직인허증이 먼저 있어야 합니다(제64조).</p>`);

export const hirePart = () => contract + parent;
