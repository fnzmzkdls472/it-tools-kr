// 연차 서류의 빈 양식. 글은 무료 엑셀 연차 관리대장(v3/leave.py)의 통지서와 같은 말을 쓴다
// 근로기준법 제60조(신청한 때에 준다), 제61조(사용 촉진), 제42조와 시행령 제22조(휴가 서류 3년)
import { own } from './blank-own.mjs';

export const LEAVE_CSS = `
.leave{--c:#24375c;--w:#eef2f8}
.leave h1{letter-spacing:.12em;text-indent:.12em}
.leave td{font-size:10pt}
.leave th{font-size:9.4pt}
.leave .head{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:6mm}
.leave .head h1{font-size:27pt;letter-spacing:.2em;text-indent:0;text-align:left;padding-bottom:2mm}
.leave .ok{width:74mm}
.leave .ok th{font-size:8.4pt}
.leave .part{font-size:11pt;font-weight:700;color:var(--c);margin:5mm 0 1.6mm}
.leave .say{font-size:10.8pt;line-height:1.75;word-break:keep-all}
.leave .say p+p{margin-top:2mm}
.leave .mid{text-align:center;font-size:11pt}
.leave i{display:inline-block}
.leave .day{white-space:nowrap}
.leave .day+.day{margin-left:5mm}
.leave .name{display:flex;justify-content:center;align-items:flex-end;gap:3mm;font-size:11pt;white-space:nowrap}
.leave .name i{border-bottom:.3mm solid #555;height:7mm}
.leave .tick{display:inline-block;margin-right:6mm;white-space:nowrap}
.leave .small{font-size:8.6pt;line-height:1.55;color:#4c4c4c;word-break:keep-all}
.leave.how h2{font-size:13pt;color:var(--c);margin:7mm 0 2.6mm}
.leave.how td{font-size:10pt;line-height:1.55;padding:1.8mm 2.2mm;word-break:keep-all}
.leave.how th{padding:1.6mm}
.leave.how li{font-size:10.8pt;line-height:1.7;margin:0 0 1.6mm 5.4mm;word-break:keep-all}
`;

const cols = list => `<colgroup>${list.map(w => `<col style="width:${w}mm">`).join('')}</colgroup>`;
const page = (body, look = '') => `<div class="page leave${look}">${body}<p class="foot">too-liz.com</p></div>`;
const gap = mm => `<i style="width:${mm}mm"></i>`;
const day = (y = 14, m = 9, d = 9, more = '') => `<span class="day">${gap(y)}년${gap(m)}월${gap(d)}일${more}</span>`;
const line = mm => `<i style="width:${mm}mm"></i>`;
const tick = (...words) => words.map(word => `<span class="tick"><i class="box"></i>${word}</span>`).join('');
const table = (widths, rows, more = '') => `<table${more}>${cols(widths)}\n${rows.join('\n')}\n</table>`;
const tr = (mm, ...cells) => `<tr style="height:${mm}mm">${cells.join('')}</tr>`;
const th = (text, more = '') => `<th${more}>${text}</th>`;
const td = (text = '', more = '') => `<td${more}>${text}</td>`;
const empty = (n, cells, mm) => Array.from({ length: n }, () => tr(mm, td().repeat(cells)));
const COMPANY = own('name', { pt: 12 });
const TERM = day(14, 9, 9, '부터') + day(14, 9, 9, '까지'); // 연차 기간

// ---- 휴가 신청서. 첫 쪽은 A4 한 장짜리, 둘째 쪽은 반으로 잘라 쓰는 것
const approval = (mm, high) => `<table class="ok" style="width:${mm}mm">${cols([8, (mm - 8) / 3, (mm - 8) / 3, (mm - 8) / 3])}${tr(6, th('결재', ' rowspan="2" class="side"'), th('담당'), th('책임자'), th('대표'))}${tr(high, td(), td(), td())}</table>`;
const KIND = `${tick('연차', '오전 반차', '오후 반차')}<span class="tick"><i class="box"></i>시간 (${gap(9)}시${gap(7)}분부터${gap(9)}시${gap(7)}분까지)</span>`;
const OTHER = `${tick('경조사', '병가')}<span class="tick"><i class="box"></i>그 밖에 (${gap(44)})</span>`;
const span = day(14, 9, 9, ` (${gap(8)})부터`) + day(14, 9, 9, ` (${gap(8)})까지`);
const LAW = '연차는 직원이 고른 날에 줍니다. 그날 쉬면 회사 일에 막대한 지장이 있을 때만 날을 바꿀 수 있습니다(근로기준법 제60조).';

const request = page(`<div class="head"><h1>휴가 신청서</h1>${approval(74, 17)}</div>
${table([27, 65, 27, 65], [
  tr(10.5, th('이름'), td(), th('부서, 맡은 일'), td()),
  tr(21, th('무엇으로<br>쉬나요'), td(`<div style="height:9mm;display:flex;align-items:center">${KIND}</div><div style="height:9mm;display:flex;align-items:center">${OTHER}</div>`, ' colspan="3"')),
  tr(11.5, th('쉬는 날'), td(span, ' colspan="3"')),
  tr(10.5, th('모두 며칠'), td(`<span class="day">${gap(20)}일${gap(16)}시간</span>`), th('남은 연차'), td(`<span class="day">쓰기 전${gap(11)}일, 쓴 뒤${gap(11)}일</span>`)),
])}
<div style="height:4mm"></div>
${table([27, 157], [
  tr(10.5, th('일을 맡을 사람'), td()),
  tr(27, th('넘겨줄 일'), td()),
  tr(24, th('전할 말'), td('<div class="hint" style="height:21mm">왜 쉬는지는 적지 않아도 됩니다.</div>')),
])}
<div class="mid" style="margin-top:9mm">위와 같이 휴가를 신청합니다.</div>
<div class="mid" style="margin-top:7mm">${day(20, 13, 13)}</div>
<div class="name" style="margin-top:7mm">신청한 사람${line(48)}(서명)</div>
<div class="name" style="margin-top:9mm;font-size:13pt;font-weight:700"><i${own('name', { pt: 13 })} style="width:80mm"></i>귀중</div>
<p class="part" style="margin-top:9mm">회사가 적는 칸</p>
${table([27, 157], [
  tr(10.5, th('쉬는 날'), td(`${tick('신청한 날에 쉽니다')}<span class="tick"><i class="box"></i>바꿉니다 (${gap(10)}월${gap(10)}일부터${gap(10)}월${gap(10)}일까지)</span>`)),
  tr(12.5, th('바꾸는 까닭'), td()),
])}
<p class="small" style="margin-top:1.8mm">${LAW}</p>`);

const half = `<section style="height:131mm">
<div class="head" style="margin-bottom:4mm"><h1 style="font-size:22pt">휴가 신청서</h1>${approval(66, 13)}</div>
${table([24, 68, 24, 68], [
  tr(10.4, th('이름'), td(), th('부서, 맡은 일'), td()),
  tr(19, th('무엇으로<br>쉬나요'), td(`<div style="height:8mm;display:flex;align-items:center">${KIND}</div><div style="height:8mm;display:flex;align-items:center">${OTHER}</div>`, ' colspan="3"')),
  tr(11, th('쉬는 날'), td(span, ' colspan="3"')),
  tr(10.4, th('모두 며칠'), td(`<span class="day">${gap(20)}일${gap(16)}시간</span>`), th('남은 연차'), td(`<span class="day">쓰기 전${gap(11)}일, 쓴 뒤${gap(11)}일</span>`)),
  tr(22, th('전할 말'), td('<div class="hint" style="height:19mm">왜 쉬는지는 적지 않아도 됩니다.</div>', ' colspan="3"')),
])}
<div class="mid" style="margin-top:6.5mm">위와 같이 휴가를 신청합니다.&emsp;&emsp;${day(18, 11, 11)}</div>
<div class="name" style="margin-top:4.5mm">신청한 사람${line(46)}(서명)&emsp;&emsp;<i${own('name', { pt: 11 })} style="width:52mm"></i>귀중</div>
</section>`;
const halves = page(`${half}
<div style="height:11mm;display:flex;align-items:center;gap:3mm;color:#8a8a8a;font-size:7.6pt"><i style="flex:1;border-top:.25mm dashed #9a9a9a"></i>자르는 곳<i style="flex:1;border-top:.25mm dashed #9a9a9a"></i></div>
${half}`);
export const leaveRequest = () => request + halves;

// ---- 사용 촉진 통지서 한 벌: 1차, 직원이 내는 계획서, 2차, 언제 어떻게 주는지
const facts = table([27, 65, 27, 65], [
  tr(10.5, th('받는 사람'), td('님', ' class="r"'), th('주는 날'), td(day())),
  tr(10.5, th('입사일'), td(day()), th('회사'), td('', COMPANY)),
  tr(10.5, th('연차 기간'), td(TERM, ' colspan="3"')),
]);
const counts = table([40, 40, 40, 64], [
  tr(8.4, th('생긴 연차'), th('쓴 연차'), th('남은 연차'), th('이날까지 쓸 수 있습니다')),
  tr(13, ...['', '', ''].map(() => td('일', ' class="r" style="font-size:11pt;padding-right:4mm"')), td(day(15, 10, 10), ' class="c"')),
]);
const sender = (up, pt = 13) => `<div class="name" style="margin-top:${up}mm;font-size:${pt}pt;font-weight:700">회사<i${COMPANY} style="width:58mm"></i>대표자<i${own('owner', { pt: 12 })} style="width:36mm"></i>(인)</div>`;
function got(paper, up, pad, next) {
  return `<div style="border-top:.25mm dashed #888;margin-top:${up}mm;padding-top:${pad}mm"><div class="mid">이 ${paper}를 받았습니다.</div>
<div class="name" style="margin-top:${next}mm">받은 날&ensp;${day()}&emsp;&emsp;이름${line(42)}(서명)</div></div>`;
}
const plan = n => table([12, 78, 24, 70], [tr(8, th('번호'), th('쓸 날'), th('며칠'), th('비고')), ...Array.from({ length: n }, (_, i) => tr(8.8, td(i + 1, ' class="c hint"'), td(), td(), td())), tr(8.8, th('모두', ' colspan="2"'), td('일', ' class="r"'), td())]);

const first = page(`<h1 style="margin:4mm 0 9mm">연차 유급휴가 사용 촉진 통지서 (1차)</h1>
${facts}
<div style="height:6mm"></div>
${counts}
<div class="say" style="margin-top:12mm;font-size:11.6pt;line-height:1.85">
<p>「근로기준법」 제61조에 따라 아직 쓰지 않은 연차 유급휴가가 위와 같이 남았음을 알려 드립니다. 이 통지서를 받은 날부터 10일 안에 언제 쓸지 정해 '연차 유급휴가 사용 계획서'를 내 주세요.</p>
<p>10일 안에 내지 않으면 회사가 쓸 날을 정해 서면으로 알려 드립니다. 이렇게 알려 드렸는데도 위에 적은 날까지 쓰지 않은 연차는 없어지고, 회사는 그에 대한 수당을 드리지 않습니다.</p>
</div>
<div class="mid" style="margin-top:16mm">${day(20, 13, 13)}</div>
${sender(10)}
${got('통지서', 20, 10, 9)}`);

const answer = page(`<h1 style="margin:4mm 0 9mm">연차 유급휴가 사용 계획서</h1>
${table([27, 65, 27, 65], [
  tr(10.5, th('이름'), td(), th('부서, 맡은 일'), td()),
  tr(10.5, th('통지서를 받은 날'), td(day()), th('남은 연차'), td('일', ' class="r"')),
])}
<div class="say" style="margin:7mm 0 5mm"><p>남은 연차를 아래와 같이 쓰겠습니다.</p></div>
${plan(12)}
<p class="small" style="margin-top:2mm">통지서를 받은 날부터 10일 안에 내 주세요. 여러 날을 이어서 쉬면 한 줄에 '8월 2일부터 6일까지'처럼 적고, 반차는 0.5일로 적습니다.</p>
<div class="mid" style="margin-top:11mm">${day(20, 13, 13)}</div>
<div class="name" style="margin-top:7mm">이름${line(48)}(서명)</div>
<div class="name" style="margin-top:10mm;font-size:13pt;font-weight:700"><i${own('name', { pt: 13 })} style="width:80mm"></i>귀중</div>`);

const second = page(`<h1 style="margin:4mm 0 8mm;font-size:19.5pt">연차 유급휴가 사용 시기 지정 통보서 (2차)</h1>
${facts}
<div style="height:4mm"></div>
${counts}
<div class="say" style="margin:6mm 0 4mm">
<p>남은 연차를 언제 쓸지 정해 달라고 서면으로 알려 드렸으나 10일 안에 정하지 않으셔서, 「근로기준법」 제61조에 따라 회사가 아래와 같이 쓸 날을 정해 알려 드립니다.</p>
</div>
${plan(6)}
<div class="say" style="margin-top:4mm">
<p>정한 날에는 일하지 않고 쉬어 주세요. 쓰지 않은 연차는 위에 적은 날이 지나면 없어지고, 회사는 그에 대한 수당을 드리지 않습니다.</p>
</div>
<div class="mid" style="margin-top:7mm">${day(20, 13, 13)}</div>
${sender(7)}
${got('통보서', 9, 6, 5)}`);

// 정한 날에 나온 직원에게 주는 종이. 말로 하면 남지 않고, 메일로만 보내면 인정받기 어렵다. 한 쪽에 둘을 두고 잘라 쓴다
const refusal = `<section style="height:128mm">
<h1 style="font-size:20pt;margin:0 0 5mm">오늘은 쉬는 날입니다</h1>
<div class="mid" style="margin-bottom:5mm">연차 유급휴가일 노무 수령 거부 통지서</div>
${table([27, 65, 27, 65], [tr(10, th('받는 사람'), td('님', ' class="r"'), th('오늘 날짜'), td(day())), tr(10, th('부서, 맡은 일'), td(), th('회사'), td('', COMPANY))])}
<div class="say" style="margin-top:6mm">
<p>오늘은 「근로기준법」 제61조에 따라 정한 연차 유급휴가일입니다.<br>회사는 오늘 하시는 일을 받지 않습니다. 하던 일을 멈추고 쉬어 주세요.</p>
<p>이렇게 알려 드렸는데도 일하시면, 회사는 오늘 연차에 대한 수당을 드리지 않습니다.</p>
</div>
${sender(8, 12)}
<div class="name" style="margin-top:7mm">받은 때&ensp;${day(12, 8, 8, ` ${gap(9)}시${gap(9)}분`)}&emsp;이름${line(40)}(서명)</div>
</section>`;
const stop = page(`${refusal}
<div style="height:14mm;display:flex;align-items:center;gap:3mm;color:#8a8a8a;font-size:7.6pt"><i style="flex:1;border-top:.25mm dashed #9a9a9a"></i>자르는 곳<i style="flex:1;border-top:.25mm dashed #9a9a9a"></i></div>
${refusal}`);

const when = table([42, 50, 40, 52], [
  tr(8, th('누구의 연차'), th('1차 통지서'), th('2차 통보서'), th('1월 1일에 시작했다면')),
  tr(13, td('<b>1년 넘게 다닌 사람</b>'), td('연차가 끝나기<br>6개월 전부터 10일 안'), td('끝나기 2개월 전까지'), td('1차 7월 1일부터 10일까지<br>2차 10월 31일까지')),
  tr(13, td('<b>1년이 안 된 사람</b><br>먼저 생긴 9일'), td('처음 1년이 끝나기<br>3개월 전부터 10일 안'), td('끝나기 1개월 전까지'), td('1차 10월 1일부터 10일까지<br>2차 11월 30일까지')),
  tr(13, td('<b>1년이 안 된 사람</b><br>나중에 생긴 2일'), td('처음 1년이 끝나기<br>1개월 전부터 5일 안'), td('끝나기 10일 전까지'), td('1차 12월 1일부터 5일까지<br>2차 12월 21일까지')),
]);
const how = page(`<h1 style="text-align:left;text-indent:0;letter-spacing:.02em;font-size:19pt;margin:0 0 3mm">언제, 어떻게 주나요</h1>
<div class="say"><p>연차가 끝나기 전에 회사가 두 번 알렸는데도 직원이 쓰지 않으면, 못 쓴 날의 수당을 주지 않아도 됩니다(근로기준법 제61조). 꼭 해야 하는 일은 아닙니다. 하지 않으면 못 쓴 날을 수당으로 줍니다.</p></div>
<h2>줄 때</h2>
${when}
<p class="small" style="margin-top:2mm">입사한 날마다 다릅니다. too-liz.com/calc/annual-leave 에 입사일을 적으면 주는 날이 나옵니다.</p>
<h2>주는 차례</h2>
<ol>
<li>1차 통지서를 두 장 뽑습니다. 남은 날 수는 사람마다 적습니다.</li>
<li>한 장은 직원에게 주고, 한 장에는 받은 날과 서명을 받아 회사가 둡니다.</li>
<li>직원이 10일 안에 계획서를 내면 적은 날에 쉬게 합니다. 일부만 정했으면 정하지 않은 날만 2차로 알립니다.</li>
<li>10일 안에 내지 않으면 회사가 쓸 날을 정해 2차 통보서를 줍니다. 이것도 받은 날과 서명을 받습니다.</li>
<li>정한 날에 직원이 나오면 '오늘은 쉬는 날입니다' 종이를 주고 돌려보냅니다.</li>
</ol>
<h2>이러면 수당을 주게 됩니다</h2>
<ul>
<li>정한 때를 놓쳤을 때. 늦게 준 통지서는 인정받기 어렵습니다.</li>
<li>게시판, 단체 대화방, 문자로만 알렸을 때. 사람마다 종이로 줍니다.</li>
<li>정한 날에 나와서 일하는 것을 보고도 그대로 두었을 때(대법원 2019다279283).</li>
</ul>
<h2>얼마나 두나요</h2>
<ul><li>휴가 서류는 3년 동안 둡니다(근로기준법 제42조). 서명받은 통지서와 계획서, 통보서를 함께 두세요.</li></ul>
<p class="small" style="margin-top:6mm">2026년 12월의 근로기준법을 보고 적었습니다. 법률 상담이 아닙니다. 모르는 것은 고용노동부 고객상담센터 1350에 물어보세요.</p>`, ' how');
export const leaveNotice = () => first + answer + second + stop + how;

// ---- 한 사람의 연차 사용 대장
export function leaveOne() {
  return page(`<h1 style="margin:2mm 0 7mm">연차 사용 대장</h1>
${table([24, 68, 24, 68], [
  tr(10, th('이름'), td(), th('회사'), td('', COMPANY)),
  tr(10, th('입사일'), td(day()), th('부서, 맡은 일'), td()),
  tr(10, th('연차 기간'), td(TERM, ' colspan="3"')),
])}
<div style="height:3mm"></div>
${table([9, 50, 25, 16, 18, 24, 18, 24], [
  tr(8, th('번호'), th('쉰 날'), th('무엇으로'), th('쓴 날 수'), th('남은 날 수'), th('본인 서명'), th('확인'), th('메모')),
  tr(8.4, td(), td('이번에 생긴 연차', ' class="hint"'), td(), td(), td(), td(), td(), td()),
  ...Array.from({ length: 23 }, (_, i) => tr(8.2, td(i + 1, ' class="c hint"'), td().repeat(7))),
])}
<p class="small" style="margin-top:2mm">무엇으로에는 연차, 반차, 시간을 적습니다. 반차는 0.5일이고, 하루 8시간 일하는 사람이 2시간을 쉬면 0.25일입니다.<br>휴가 서류는 3년 동안 둡니다(근로기준법 제42조).</p>`);
}

// ---- 모든 직원의 한 해
export function leaveAll() {
  const widths = [24, 21, 14, ...Array.from({ length: 12 }, () => 11), 14, 14, 18, 18, 18];
  return `<div class="page wide leave"><div class="top"><h1 style="letter-spacing:.06em;text-indent:0"><i style="width:22mm;height:7mm;border-bottom:.3mm solid #555"></i>년 직원 연차 현황</h1><span class="name">회사<i${own('name', { pt: 11 })} style="width:70mm"></i></span></div>
${table(widths, [
  tr(8.6, ...['이름', '입사일', '생긴 날', ...Array.from({ length: 12 }, (_, i) => `${i + 1}월`), '쓴 날', '남은 날', '1차 통지', '2차 통보', '메모'].map(text => th(text))),
  ...empty(18, widths.length, 8.6),
])}
<p class="small" style="margin-top:2mm">달마다 쓴 날 수를 적습니다. 반차는 0.5입니다. 1차와 2차에는 사용 촉진 통지서를 준 날을 적습니다. 하지 않으면 비워 둡니다.</p>
<p class="foot">too-liz.com</p></div>`;
}
