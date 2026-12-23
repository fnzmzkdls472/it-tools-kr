// 다중이용업소의 안전시설등 세부점검표. 첫 쪽은 법에 나온 양식(시행규칙 별지 제10호서식) 그대로이고, 둘째 쪽은 하나씩 보는 법이다
// 두 쪽의 글은 모두 휴대폰 점검표(pages/phone/fire/form.js)에 있는 것을 쓴다. 법이 바뀌면 거기만 고친다
import { GROUPS, LAW, PAPER } from '../pages/phone/fire/form.js';
import { own } from './blank-own.mjs';

export const FIRE_CSS = `
.facility{--c:#1a1a1a;--w:#fff}
.facility .law{font-size:7.8pt;line-height:1.2}
.facility h1{letter-spacing:.02em;text-indent:0;font-size:19pt;margin:3.6mm 0 4.6mm}
.facility h2{font-size:10.4pt;font-weight:700;margin:0 0 1.4mm}
.facility table+h2{margin-top:3mm}
.facility th{font-weight:400;font-size:9.4pt;background:none}
.facility .head th{font-weight:700}
.facility table{border-width:.28mm}
.facility .item{font-size:9.2pt;line-height:5mm;padding:.5mm 2mm;word-break:keep-all}
.facility .item p{padding-left:4.2mm;text-indent:-2.6mm}
.facility .end{display:flex;justify-content:space-between;align-items:center;height:14mm;padding:0 1mm 0 18mm;font-size:10.4pt}
.facility .kind{text-align:right;font-size:7.4pt;color:#5b5b5b}
.facility .say{font-size:9.2pt;line-height:1.5;margin:0 0 3mm;word-break:keep-all}
.facility.how td{font-size:8.2pt;line-height:1.38;padding:.8mm 1.8mm;word-break:keep-all}
.facility.how td:first-child{font-weight:700}
.facility.how td p+p{margin-top:.5mm}
.facility.how em{font-style:normal;color:#4a4a4a;text-decoration:underline;text-decoration-color:#b5b5b5;text-underline-offset:.6mm}
`;

const cols = list => `<colgroup>${list.map(w => `<col style="width:${w}mm">`).join('')}</colgroup>`;
const line = mm => `<i style="display:inline-block;width:${mm}mm"></i>`;
const sheet = (look, body) => `<div class="page facility${look}">${body}<p class="foot">too-liz.com</p></div>`;

// 법에 나온 양식
const form = sheet('', `<p class="law">■ ${LAW}</p>
<h1>안전시설등 세부점검표</h1>
<h2>1. 점검대상</h2>
<table>${cols([22, 84, 24, 54])}
<tr style="height:8.6mm"><th>대 상 명</th><td${own('name')}></td><th>전화번호</th><td${own('tel')}></td></tr>
<tr style="height:8.6mm"><th>소 재 지</th><td${own('addr')}></td><th>주 용 도</th><td></td></tr></table>
<table style="margin-top:-.28mm">${cols([22, 38, 18, 36, 32, 38])}
<tr style="height:8.6mm"><th>건물구조</th><td></td><th>대표자</th><td${own('owner')}></td><th>소방안전관리자</th><td></td></tr></table>
<h2>2. 점검사항</h2>
<table>${cols([112, 20, 52])}
<tr class="head" style="height:7mm"><th>점검사항</th><th>점검결과</th><th>조치사항</th></tr>
${GROUPS.map(({ no, text, points }) => `<tr><td class="item">${no} ${text}${points.filter(point => point.text).map(point => `<p>- ${point.text}</p>`).join('')}</td><td></td><td></td></tr>`).join('\n')}
</table>
<div class="end"><span>점검일자 :${line(18)}.${line(12)}.${line(12)}.</span><span>점검자 :${line(40)}<small style="color:#5b5b5b;font-size:9pt">(서명 또는 인)</small></span></div>
<p class="kind">${PAPER}</p>`);

// 하나씩 보는 법. only 는 '이런 가게만' 이라는 말이라 밑줄을 긋는다
const seen = ({ text, only, look, help }) => `<p>${text ? `<b>${text}</b> ` : ''}${only ? `<em>${only}</em> ` : ''}${[look, help].filter(Boolean).join(' ')}</p>`;
const how = sheet(' how', `<h1 style="text-align:left;margin:0 0 3mm">하나씩 보는 법</h1>
<p class="say">석 달에 한 번 이상 점검하고 1년 동안 둡니다. 사장님이 직접 해도 됩니다. 점검결과에는 '양호'나 '불량'을 적고, 우리 가게에 없는 것은 '해당 없음'으로 적습니다. 불량이면 어떻게 고쳤는지 조치사항에 적으세요.</p>
<table>${cols([46, 138])}
${GROUPS.map(({ no, text, only, points }) => `<tr><td>${no} ${text}</td><td>${only ? `<p><em>${only}</em></p>` : ''}${points.map(seen).join('')}</td></tr>`).join('\n')}
</table>`);

export const facility = () => form + how;
