// 출퇴근 기록부의 빈 양식. 첫 쪽은 한 사람의 한 달, 둘째 쪽은 여러 사람의 하루, 셋째 쪽은 네 사람의 한 달
// 쉰 시간 칸은 세 쪽에 모두 있어야 한다. 이 칸이 없으면 나중에 일한 시간을 셀 수 없다
// 꾸밈은 급여 서류의 것(blank-pay.mjs 의 .pay)을 같이 쓴다. 법 이야기는 적지 않는다
import { own } from './blank-own.mjs';

export const TIME_CSS = `
.time .head{margin-bottom:4mm}
.time .head>span{white-space:nowrap}
.time .head>span>i{border-bottom:.3mm solid #555;height:6mm}
.time th{line-height:1.2}
.time th small{display:block;font-size:7.4pt;font-weight:400}
.time .less{font-size:8.4pt;padding:0}
.time .less small{font-size:7pt}
.time .hint{font-size:7pt;line-height:1.2;vertical-align:top;padding:.6mm 1mm 0}
.time .ten>*{border-bottom-width:.6mm}
`;

const cols = list => `<colgroup>${list.map(w => `<col style="width:${w}mm">`).join('')}</colgroup>`;
const gap = mm => `<i style="width:${mm}mm"></i>`;
const table = (widths, rows) => `<table>${cols(widths)}\n${rows.join('\n')}\n</table>`;
const tr = (mm, ...cells) => `<tr style="height:${mm}mm">${cells.join('')}</tr>`;
const th = (text, more = '') => `<th${more}>${text}</th>`;
const td = (text = '', more = '') => `<td${more}>${text}</td>`;
// 열째 줄과 스무째 줄 아래는 굵게 긋는다. 옆으로 길어서 줄을 놓치기 쉽다
const lines = (n, mm, cells) => Array.from({ length: n }, (_, i) => `<tr${i === 9 || i === 19 ? ' class="ten"' : ''} style="height:${mm}mm">${cells(i + 1).join('')}</tr>`);
const go = ' class="go"';
const less = ' class="less"'; // 좁은 칸의 이름

// 시각을 적는 칸. 점을 옅게 찍어 두어 시와 분을 갈라 적게 한다. 퇴근 칸의 점은 앞에 '익일'을 적을 만큼 오른쪽에 둔다
const time = (more = '') => td(':', ` class="c soft${more}"`);
const leave = mm => td(':', ` class="soft" style="padding-left:${mm}mm"`);
const BREAK = '쉰 시간<small>(분)</small>';
const WORK = '일한 시간<small>쉰 시간 빼고</small>';

const MONTH = `<span class="month">${gap(20)} 년 ${gap(12)} 월</span>`;
const COMPANY = `<span>회사 <i${own('name', { pt: 11 })} style="width:50mm"></i></span>`;
function page(top, body, say) {
  return `<div class="page pay time"><div class="head"><h1>출퇴근 기록부</h1>${top}</div>
${body}
<p class="small" style="margin-top:1.4mm">오후 6시는 18:00으로 적습니다. 자정을 넘겨 퇴근하면 출근한 날 칸에 '익일 02:10'처럼 적습니다. 쉰 시간은 분으로 적습니다.<br>${say} 고친 곳에는 서명합니다.</p>
<p class="foot">too-liz.com</p></div>`;
}

// ---- 한 사람의 한 달
const one = page(MONTH, `${table([16, 48, 16, 38, 16, 50], [tr(9, th('이름'), td(), th('부서'), td(), th('회사'), td('', own('name', { pt: 12 })))])}
<div class="gap" style="height:2.6mm"></div>
${table([8, 8, 16.5, 22, 16.5, 22, 14, 17, 14, 18, 28], [
  tr(10, th('일'), th('요일'), th('출근', go), th('퇴근'), th('다시<br>출근', go), th('퇴근'), th(BREAK, go), th(WORK), th('밤<small>10시~6시</small>'), th('서명', go), th('메모')),
  ...lines(31, 6.9, day => [th(day), td(), time(' go'), leave(14.6), time(' go'), leave(14.6), td('', go), time(), time(), td('', go), td()]),
  tr(8.6, th('합계', ' colspan="2"'), th('나온 날', go), td('일', ' colspan="3" class="r soft"'), td('', go), time(), time(), th('확인', go), td()),
])}`, '하루에 두 번 나누어 일한 날은 \'다시 출근\' 칸에 이어 적습니다. 나오지 않은 날은 메모에 \'휴무\'처럼 적습니다.');

// ---- 여러 사람의 하루. 사람이 적은 가게는 며칠을 이어 적을 수 있게 날짜 칸을 둔다
const many = page(MONTH + COMPANY, table([7, 8, 8, 35, 19, 24, 15, 18, 22, 28], [
  tr(9.4, th('번호', less), th('일'), th('요일'), th('이름'), th('출근', go), th('퇴근'), th(BREAK, go), th(WORK), th('서명', go), th('메모')),
  ...lines(30, 7.8, i => [td(i, ' class="c soft" style="padding:0"'), td(), td(), td(), time(' go'), leave(15.8), td('', go), time(), td('', go), td()]),
]), '같은 날이면 날짜는 첫 줄에만 적습니다. 하루에 두 번 나누어 일한 사람은 두 줄에 적습니다.');

// ---- 네 사람의 한 달. 날짜를 옆으로 늘어놓으면 하루 칸이 7mm 라 '08:57'을 손으로 적을 수 없다(11mm 가 든다). 그래서 날짜를 아래로 놓았다
// '이름'은 칸의 왼쪽 위에 작게 둔다. 긴 외국 이름은 칸의 너비를 다 써야 들어간다
const four = cell => [cell, cell, cell, cell];
const sum = (name, cell, mm = 6.6) => tr(mm, th(name, ' colspan="2" class="less"'), ...four(cell));
const team = page(MONTH + COMPANY, table([7, 7, ...four([13, 19.5, 10]).flat()], [
  tr(8.8, th('일', ' rowspan="2"'), th('요일', ' rowspan="2" class="less"'), ...four(td('이름', ' colspan="3" class="go hint"'))),
  tr(7.8, ...four(th('출근', go) + th('퇴근') + th(BREAK, less))),
  ...lines(31, 6.6, day => [th(day), td(), ...four(time(' go') + leave(13) + td())]),
  sum('나온 날', td('일', ' colspan="3" class="go r soft"')),
  sum('일한 시간', td(':', ' colspan="3" class="go c soft"')),
  sum('밤 <small style="display:inline;font-size:6.4pt">10시~6시</small>', td(':', ' colspan="3" class="go c soft"')),
  sum('서명', td('', ' colspan="3" class="go"'), 7.6),
]), '하루에 두 번 나누어 일한 날은 첫 출근과 마지막 퇴근을 적고, 사이에 일하지 않은 시간을 쉰 시간에 더합니다.');

export const attendance = () => one + many + team;
