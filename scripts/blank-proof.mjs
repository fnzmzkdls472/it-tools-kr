// 교육비납입증명서. 첫 쪽은 법에 나온 서식(소득세법 시행규칙 별지 제44호서식) 그대로이고, 둘째 쪽은 칸마다 적는 법이다
// 첫 쪽의 문장은 휴대폰 도구(pages/phone/tuition/draw.js)에 있는 것을 쓴다. 서식이 바뀌면 거기와 여기를 함께 고친다
// 서식의 교육비 부담 명세는 네 줄인데, 달마다 한 줄씩 적을 수 있게 열두 줄로 늘렸다
import { SITE } from '../pages/config.mjs';
import { ASK, LAW, PAPER, SAY } from '../pages/phone/tuition/draw.js';
import { own } from './blank-own.mjs';

export const PROOF_CSS = `
.proved{--c:#1a1a1a;--w:#fff}
.proved .law{display:flex;justify-content:space-between;font-size:7.8pt;line-height:1.2}
.proved h1{letter-spacing:.34em;text-indent:.34em;font-size:20pt;margin:3mm 0 4.4mm}
.proved table{border-width:.28mm;border-left-style:hidden;border-right-style:hidden}
.proved table+table{margin-top:-.28mm}
.proved th{background:none;font-weight:400;font-size:9pt;white-space:nowrap}
.proved td{font-size:9.4pt}
.proved .tag{text-align:left;padding-left:1.4mm;border-right-style:hidden}
.proved .part{text-align:left;font-size:10pt;font-weight:700;padding-left:1.4mm}
.proved .tight{letter-spacing:-.04em}
.proved .say{height:22.6mm;border-bottom:.7mm solid #1a1a1a;padding-top:2mm}
.proved .say p{height:5.8mm;font-size:9.4pt;white-space:nowrap}
.proved .say+.say{height:31mm;padding-top:2.6mm}
.proved .say+.say p{height:7.4mm;font-size:10.4pt}
.proved .say+.say .ask{font-size:12pt;font-weight:700}
.proved .say .ask{text-align:center}
.proved .say .on{text-align:right;padding-right:6mm}
.proved .say .by{display:flex;align-items:flex-end;padding-right:6mm;justify-content:flex-end}
.proved .say small{font-size:8.8pt;color:#5b5b5b}
.proved .kind{text-align:right;font-size:7pt;color:#5b5b5b;margin-top:.6mm}
.proved.how h1{letter-spacing:.02em;text-indent:0;text-align:left;font-size:19pt;margin:0 0 2.6mm}
.proved.how h2{font-size:12pt;font-weight:700;margin:4.6mm 0 1.4mm}
.proved.how>p{font-size:10pt;line-height:1.5;word-break:keep-all}
.proved.how table{margin-top:2.4mm;border-top-width:.5mm;border-bottom-width:.5mm}
.proved.how td{font-size:9.8pt;line-height:1.45;padding:1.2mm 1.8mm;word-break:keep-all}
.proved.how td:first-child{font-weight:700}
.proved.how .filled td{padding:.9mm 1.8mm;font-weight:400;text-align:center}
.proved.how .filled .r{text-align:right}
.proved.how .more{margin-top:3.4mm}
`;

const cols = list => `<colgroup>${list.map(w => `<col style="width:${w}mm">`).join('')}</colgroup>`;
const gap = mm => `<i style="display:inline-block;width:${mm}mm"></i>`;
const date = `${gap(16)}년${gap(11)}월${gap(11)}일`;
const lines = (n, mm, cells, first = '.') => Array.from({ length: n }, () => `<tr style="height:${mm}mm"><td class="c">${first}</td>${'<td></td>'.repeat(cells)}</tr>`).join('\n');
const sheet = (look, body) => `<div class="page proved${look}">${body}<p class="foot">too-liz.com</p></div>`;

// 법에 나온 서식
const form = sheet('', `<p class="law"><span>${LAW}</span><span>(앞쪽)</span></p>
<h1>교육비납입증명서</h1>
<table>${cols([24, 85, 31, 44])}
<tr style="height:7.6mm"><th class="tag">① 상&emsp;호</th><td${own('name')}></td><th class="tag">② 사업자등록번호</th><td${own('bizno')}></td></tr>
<tr style="height:7.6mm"><th class="tag">③ 대표자</th><td${own('owner')}></td><th class="tag">④ 전 화 번 호</th><td${own('tel')}></td></tr>
<tr style="height:7.6mm"><th class="tag">⑤ 주&emsp;소</th><td colspan="3"${own('addr')}></td></tr>
</table>
<table>${cols([17, 21, 71, 31, 44])}
<tr style="height:7.6mm"><th rowspan="2">신청인</th><th class="tag">⑥ 성명</th><td></td><th class="tag">⑦ 주민등록번호</th><td></td></tr>
<tr style="height:7.6mm"><th class="tag">⑧ 주소</th><td colspan="3"></td></tr>
<tr style="height:7.6mm"><th>대상자</th><th class="tag">⑨ 성명</th><td></td><th class="tag">⑩ 신청인과의 관계</th><td></td></tr>
</table>
<table>${cols([26, 24, 24, 27, 23, 23, 37])}
<tr style="height:6.6mm"><th class="part" colspan="7">Ⅰ. 교육비 부담 명세</th></tr>
<tr style="height:5.4mm"><th rowspan="2">⑪ 납부연월</th><th rowspan="2">⑫ 종 류</th><th rowspan="2">⑬ 구 분</th><th rowspan="2">⑭ 총교육비(A)</th><th colspan="2">장학금 등(B)</th><th rowspan="2">공제대상<br><span class="tight">교육비부담액(C=A-B)</span></th></tr>
<tr style="height:5.4mm"><th>학비감면 등</th><th>직접지급액</th></tr>
${lines(12, 6.9, 6)}
${lines(1, 6.8, 6, '계')}
</table>
<table>${cols([26, 56, 22, 34, 46])}
<tr style="height:6.4mm"><th class="part" colspan="5">Ⅱ. 교복 구입 명세</th></tr>
<tr style="height:5.4mm"><th>구입연월</th><th>품 목</th><th>수&emsp;량</th><th>단 가</th><th>금 액</th></tr>
${lines(4, 5, 4)}
${lines(1, 5.4, 4, '계')}
</table>
<table>${cols([30, 154])}
<tr style="height:6.4mm"><td class="c">사용목적</td><td>&ensp;교육비공제 신청용</td></tr>
</table>
<div class="say"><p class="ask">${ASK}</p><p class="on">${date}</p><p class="by">신청인${gap(44)}<small>(서명 또는 인)</small></p></div>
<div class="say"><p class="ask">${SAY}</p><p class="on">${date}</p><p class="by">확인자<i${own('name owner', { pt: 13 })} style="display:inline-block;width:112mm;height:7mm"></i><small>(서명 또는 인)</small></p></div>
<p class="kind">${PAPER}</p>`);

// 칸마다 적는 법. 서식의 작성방법과 소득세법 시행령 제118조의6 에서 학원과 체육시설에 맞는 것만 옮겼다
const HOW = [
  ['①부터 ⑤까지, 증명하는 곳', '사업자등록증에 적힌 대로 적습니다. ②는 학원 등록번호가 아니라 사업자등록번호입니다.'],
  ['⑥ 신청인 성명', '돈을 냈고 이 서류로 연말정산을 하실 분입니다. 부모님 가운데 어느 분인지 여쭤보고 적으세요. 모르면 비워서 드립니다.'],
  ['⑦ 주민등록번호, ⑧ 주소', '비워서 드리고, 학부모가 직접 적습니다. 학원에서 주민등록번호를 받아 적지 마세요.'],
  ['⑨ 대상자, ⑩ 관계', '수업을 들은 아이의 이름을 적고, 관계에는 \'자녀\'라고 적습니다.'],
  ['⑪ 납부연월', '수업한 달이 아니라 <b>돈을 받은 달</b>입니다. 한 달에 한 줄씩 적으세요. 12월분을 이듬해 1월에 받았으면 이듬해 증명서에 적습니다.'],
  ['⑫ 종류', '학원은 \'학원\', 태권도장과 수영장처럼 체육시설로 신고한 곳은 \'체육시설\'입니다.'],
  ['⑬ 구분', '\'수업료\'라고 적습니다. 초등학교에 들어가기 전인 아이에게 급식비나 특별활동비도 받았으면 줄을 나누어 \'급식비\', \'특별활동비\'로 적습니다.'],
  ['⑭ 총교육비(A)', '그달에 <b>실제로 받은 돈</b>입니다. 깎아 드렸으면 깎은 다음의 돈을, 돌려 드린 돈이 있으면 그만큼 뺀 돈을 적으세요. 차량비나 도복값처럼 수강료가 아닌 돈은 넣지 않습니다.'],
  ['장학금 등(B)', '대개 비워 둡니다. 복지기금이나 단체에서 받은 장학금으로 낸 돈이 있으면 그 돈을 적습니다.'],
  ['공제대상 교육비부담액(C)', 'A에서 B를 뺀 돈입니다. B가 없으면 A와 같고, B가 더 크면 0을 적습니다.'],
  ['계', '아래로 더합니다. 공제 한도인 300만 원을 넘어도 받은 돈을 모두 적습니다.'],
  ['Ⅱ. 교복 구입 명세', '교복을 파는 곳이 적는 칸입니다. 비워 둡니다.'],
  ['신청인', '날짜는 증명서를 드리는 날을 적습니다. 이름과 서명은 학부모가 직접 합니다.'],
  ['확인자', '상호와 대표자 이름을 적고 도장을 찍거나 서명합니다.'],
];
const WHO = [
  ['초등학교에 들어가기 전', '모든 학원과 체육시설. 입학한 해에는 입학하기 전에 낸 것까지입니다.'],
  ['그해 12월 31일에 9세가 안 됐거나 초등학교 2학년 이하', '음악, 미술, 무용 학원과 체육시설. 2026년에 낸 돈부터입니다. 2026년 증명서라면 2018년 1월 1일부터 태어난 아이가 9세가 안 된 아이입니다.'],
  ['그보다 큰 아이', '학원과 체육시설의 수강료는 공제되지 않습니다.'],
];
function table(list) {
  return `<table>${cols([46, 138])}
${list.map(([name, text]) => `<tr><td>${name}</td><td>${text}</td></tr>`).join('\n')}
</table>`;
}
// 태권도장에서 한 아이에게 1월부터 3월까지 받은 것을 적은 보기
const PAID = [['2026. 1.', '150,000'], ['2026. 2.', '150,000'], ['2026. 3.', '150,000']];
const filled = `<table class="filled">${cols([26, 24, 24, 27, 23, 23, 37])}
<tr><td>⑪ 납부연월</td><td>⑫ 종류</td><td>⑬ 구분</td><td>⑭ 총교육비</td><td>학비감면</td><td>직접지급</td><td>교육비부담액(C)</td></tr>
${PAID.map(([when, won]) => `<tr><td>${when}</td><td>체육시설</td><td>수업료</td><td class="r">${won}</td><td></td><td></td><td class="r">${won}</td></tr>`).join('\n')}
<tr><td>계</td><td></td><td></td><td class="r">450,000</td><td></td><td></td><td class="r">450,000</td></tr>
</table>`;
const how = sheet(' how', `<h1>칸마다 적는 법</h1>
<p>돈을 받은 학원이나 도장이 적어서 학부모에게 드립니다. 아이 한 명의 한 해를 한 장에 적습니다. 첫 쪽만 드리면 됩니다.</p>
${table(HOW)}
<h2>달마다 이렇게 적습니다</h2>
${filled}
<h2>어떤 아이의 수강료가 공제되나요?</h2>
<p>한 주에 한 번 이상, 달 단위로 가르치는 과정이어야 합니다. 헷갈리면 국세상담센터 126에 물어보세요.</p>
${table(WHO)}
<p class="more">아이가 여럿이면 휴대폰이나 컴퓨터에서 명단을 붙여 넣어 한 번에 만들 수 있습니다: <a href="${SITE}/phone/tuition-certificate">too-liz.com/phone/tuition-certificate</a></p>`);

export const proof = () => form + how;
