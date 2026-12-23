// 손으로 적는 안전 서류: 위험성평가표, 위험성평가 실시규정, 작업 전 안전회의(TBM) 일지와 한 달 기록, 안전보건교육 일지
// 적을 것은 법에서 가져왔다. 위험성평가: 산업안전보건법 시행규칙 제37조의3과 제37조의4(알리고 적어 둘 것), 사업장 위험성평가에 관한 지침(고시 제2026-73호) 제6·11·12·16·17·19·21조
// 안전회의와 교육: 안전보건교육규정(고시 제2025-77호) 제4조, 노동부의 '작업 전 안전점검회의의 안전보건 정기교육 시간 인정에 관한 지침'(2024-04-15)에 있는 보기 표
import { own } from './blank-own.mjs';

export const SAFETY_CSS = `
.safe h1{letter-spacing:.06em;text-indent:0}
.safe .grade{white-space:nowrap;letter-spacing:.1em;color:#6b6b6b;font-size:10pt}
.safe small{font-size:7.6pt;font-weight:400;color:#6b6b6b;display:block;line-height:1.25}
.safe .at{color:#6b6b6b;font-size:8.6pt;white-space:nowrap}
.safe .means{word-break:keep-all}
`;

const cols = list => `<colgroup>${list.map(w => `<col style="width:${w}mm">`).join('')}</colgroup>`;
const line = (mm, mark = '') => `<i${mark} style="display:inline-block;width:${mm}mm;border-bottom:.25mm solid #444"></i>`;
const gap = mm => `<i style="display:inline-block;width:${mm}mm"></i>`;
const tick = (...words) => words.map(word => `<span style="white-space:nowrap;margin-right:3.6mm"><i class="box"></i>${word}</span>`).join('');
const DAY = `<span class="at">20${gap(8)}년${gap(8)}월${gap(8)}일</span>`;
const GRADE = '<td class="c grade">상&ensp;중&ensp;하</td>';
const foot = '<p class="foot">too-liz.com</p>';
const sheet = body => `<div class="page safe">${body}${foot}</div>`;

// 위험성평가표. 한 줄에 위험 하나를 찾은 데서 고친 데까지 적는다
export function risk(wide) {
  const head = [['번호'], ['작업'], ['위험 요인', '무엇 때문에 어떻게 다치나'], ['지금 하고 있는 조치'], ['위험성'], ['줄일 대책'], ['맡은 사람'], ['언제까지'], ['끝낸 날'], ['고친 뒤<br>위험성']];
  return wide('위험성평가표', `사업장 ${line(56, own('name'))}`, `<div class="safe"><table>${cols([22, 66, 22, 50, 22, 91])}
<tr style="height:8.6mm"><th>작업(공정)</th><td></td><th>평가한 날</th><td>${DAY}</td><th>종류</th><td>${tick('최초평가', '정기평가', '수시평가')}</td></tr>
<tr style="height:8.6mm"><th>함께한 사람</th><td colspan="3"></td><th>담당자</th><td></td></tr>
<tr style="height:8.6mm"><th>알린 날</th><td>${DAY}</td><th>알린 방법</th><td colspan="3">${tick('게시', '작업 전 안전회의', '안전보건교육', '설명회', '문서', '문자나 카카오톡')}</td></tr></table>
<div class="gap"></div>
<table>${cols([8, 30, 56, 42, 19, 50, 17, 16, 16, 19])}
<tr style="height:10mm">${head.map(([name, small]) => `<th>${name}${small ? `<small>${small}</small>` : ''}</th>`).join('')}</tr>
${Array.from({ length: 10 }, (_, i) => `<tr style="height:11.7mm"><th>${i + 1}</th><td></td><td></td><td></td>${GRADE}<td></td><td></td><td></td><td></td>${GRADE}</tr>`).join('')}
</table>
<div class="gap"></div>
<table>${cols([42, 77, 77, 77])}
<tr style="height:11mm"><th>위험성을 나누는 기준<small>다르게 정했으면 고쳐 적습니다</small></th><td class="means"><b>상</b>&ensp;죽거나 크게 다칠 수 있음. 고칠 때까지 그 일을 멈춤</td><td class="means"><b>중</b>&ensp;병원에 갈 만큼 다칠 수 있음. 날을 정해 고침</td><td class="means"><b>하</b>&ensp;다칠 일이 거의 없음(허용할 수 있는 수준). 지금 조치를 이어 감</td></tr></table>
<p class="hint" style="margin-top:1.6mm">대책은 위험한 일을 없애거나 바꾸기, 덮개와 환기 같은 장치, 순서와 규칙, 보호구의 차례로 생각합니다. 이 표는 대책을 다 세운 다음 날부터 3년 동안 둡니다.</p></div>`);
}

// 위험성평가 실시규정. 지침 제19조의 여섯 가지를 그 차례대로 둔다
export function rule() {
  const write = (...parts) => `<div class="write">${parts.map(part => `<span>${part}</span><i></i>`).join('')}</div>`;
  const say = (...lines) => lines.map(text => `<p>${text}</p>`).join('');
  const clauses = [
    ['목적과 방법', `${say('일하다 다치거나 아픈 사람이 없도록, 사업장의 위험을 스스로 찾아 줄입니다. 위험성의 크기를 아래 방법으로 나누고, 허용할 수 있는 수준이 될 때까지 대책을 세우고 고칩니다.')}<p>${tick('3단계 판단법(상, 중, 하)', '체크리스트법', '빈도·강도법', '핵심 요인 기술법')}</p>${write('허용할 수 있는 수준')}`],
    ['맡은 사람과<br>할 일', `${write('총괄하는 사람')}${say('평가를 언제 할지 정하고, 고치는 데 드는 돈과 사람을 댑니다.')}${write('담당자')}${say('위험성평가표를 적고, 대책이 끝났는지 확인합니다.')}${write('관리감독자(반장, 팀장)')}${say('맡은 작업의 위험을 찾고 고치는 일에 함께합니다.')}`],
    ['하는 때', `${say('최초평가는 사업장에서 일을 시작하기 전까지 합니다.', `정기평가는 그다음 해부터 해마다 ${line(12)}월에 합니다.`, '수시평가는 기계나 재료, 일하는 방법이 바뀔 때와 사람이 다쳤을 때, 그 일을 시작하기 전까지 합니다.', '<i class="box"></i>정기평가 대신 상시평가를 합니다. 달마다 한 번은 함께 위험을 찾아 고치고, 주마다 고친 것을 점검하고, 일하는 날마다 작업 전 안전회의에서 알립니다.')}`],
    ['근로자와<br>근로자대표의 참여', say('그 일을 실제로 하는 사람과 함께 사업장을 돌며 위험을 찾습니다. 위험을 나눌 때, 대책을 세울 때, 고친 뒤 확인할 때도 함께합니다.', '근로자대표가 요구하면 함께합니다.')],
    ['알리는 방법', `${say('하기 전에는 언제 하는지를, 한 다음에는 찾은 위험과 나눈 결과, 대책과 고친 결과를 알립니다. 새로 온 사람에게는 일을 시작하기 전에 알립니다.')}<p>${tick('게시', '작업 전 안전회의', '안전보건교육', '설명회', '문서', '문자나 카카오톡')}</p>`],
    ['적어 두고<br>보관하는 방법', `${say('평가한 때와 담당자, 함께한 사람, 찾은 위험과 나눈 결과, 대책과 고친 결과를 적습니다. 대책을 다 세운 다음 날부터 3년 동안 둡니다.')}<p>${tick('종이', '전자문서')}</p>`],
  ];
  return `<div class="page policy safe" style="padding-top:14mm">
<h1 style="font-size:23pt;margin-bottom:7mm">위험성평가 실시규정</h1>
<p style="font-size:10.6pt;line-height:1.9;margin-bottom:4.4mm">${line(62, own('name'))} 에서는 산업안전보건법 제36조에 따른 위험성평가를 다음과 같이 합니다.</p>
<table>${cols([42, 142])}
${clauses.map(([name, body], i) => `<tr><th><span style="display:flex;gap:1.4mm"><span>${i + 1}.</span><span>${name}</span></span></th><td>${body}</td></tr>`).join('\n')}
</table>
<p style="font-size:10.6pt;line-height:1.9;margin-top:6mm">이 규정은 ${line(18)} 년 ${line(10)} 월 ${line(10)} 일부터 씁니다.</p>
<div style="margin-top:6mm;font-size:11.4pt;font-weight:700;text-align:right">사업장 ${line(52, own('name'))}&emsp;대표 ${line(40, own('owner'))} <span class="hint" style="font-weight:400">(서명)</span></div>
${foot}</div>`;
}

// 작업 전 안전회의(TBM) 일지 하루치와, 정기교육 시간을 더하는 한 달 기록
export function tbm() {
  const people = 4;
  const day = sheet(`<div style="display:flex;align-items:baseline;justify-content:center;gap:3mm;margin-bottom:5mm"><h1>작업 전 안전회의 일지</h1><b style="color:var(--c);font-size:12pt">TBM</b></div>
<table>${cols([24, 70, 24, 66])}
<tr style="height:9mm"><th>사업장</th><td${own('name')}></td><th>날짜</th><td>${DAY}</td></tr>
<tr style="height:9mm"><th>장소</th><td></td><th>시각</th><td class="at">${gap(7)}시${gap(7)}분부터${gap(7)}시${gap(7)}분까지</td></tr>
<tr style="height:9mm"><th>진행한 사람</th><td class="r hint">이름과 직책</td><th>모인 사람</th><td class="at">${gap(12)}명&ensp;/&ensp;모두${gap(12)}명</td></tr>
<tr style="height:15mm"><th>오늘 할 일</th><td colspan="3"></td></tr></table>
<div class="gap"></div>
<table>${cols([8, 70, 80, 26])}
<tr style="height:9mm"><th></th><th>오늘 조심할 것<small>무엇 때문에 어떻게 다치나</small></th><th>이렇게 합니다</th><th>맡은 사람</th></tr>
${Array.from({ length: 6 }, (_, i) => `<tr style="height:12.4mm"><th>${i + 1}</th><td></td><td></td><td></td></tr>`).join('')}
</table>
<div class="gap"></div>
<table>${cols([24, 160])}
<tr style="height:14mm"><th>함께 확인</th><td style="line-height:1.75">${tick('몸이 안 좋은 사람이 없음', '보호구를 갖추어 바르게 씀', '공구와 기계, 전선이 멀쩡함')}<br>${tick('다쳤을 때 연락할 곳과 나가는 길을 앎', '새로 온 사람에게 따로 알려 줌')}</td></tr>
<tr style="height:15mm"><th>나온 의견과<br>고친 것</th><td></td></tr></table>
<div class="gap"></div>
<table>${cols(Array.from({ length: people }, () => [22, 24]).flat())}
<tr style="height:6.4mm">${'<th>이름</th><th>서명</th>'.repeat(people)}</tr>
${Array.from({ length: 8 }, () => `<tr style="height:10.6mm">${'<td></td><td></td>'.repeat(people)}</tr>`).join('')}
</table>
<p class="hint" style="margin-top:1.8mm">안전보건교육 시간으로 남기려면 시작한 시각과 끝난 시각, 진행한 사람, 모인 사람 수를 꼭 적습니다.</p>`);
  const month = sheet(`<div style="display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:4mm"><h1 style="font-size:18pt;letter-spacing:.02em">작업 전 안전회의 한 달 기록</h1><b style="font-size:12pt;white-space:nowrap">${line(16)} 년 ${line(10)} 월</b><span style="color:#444;white-space:nowrap">사업장 ${line(34, own('name'))}</span></div>
<table>${cols([9, 25, 17, 17, 12, 25, 22, 57])}
<tr style="height:9mm"><th>일</th><th>장소</th><th>시작</th><th>끝</th><th>분</th><th>진행한 사람</th><th>모인 사람<small>/ 모두</small></th><th>오늘 할 일과 조심할 것</th></tr>
${Array.from({ length: 31 }, (_, i) => `<tr style="height:7.6mm"><th>${i + 1}</th><td></td><td class="c hint">:</td><td class="c hint">:</td><td></td><td></td><td class="c hint">/</td><td></td></tr>`).join('')}
<tr style="height:9mm"><th colspan="2" style="font-size:10pt">한 달 합계</th><td colspan="2" class="r hint">번</td><td colspan="2" class="r hint">분</td><td colspan="2" class="at">${gap(14)}시간${gap(14)}분</td></tr>
</table>
<p class="hint" style="margin-top:2mm">정기교육 시간은 1월부터 6월까지, 7월부터 12월까지로 나누어 더합니다. 빠진 사람이 있으면 그만큼 뺍니다.</p>`);
  return day + month;
}

// 안전보건교육 일지. 정기교육, 채용 시 교육, 작업내용 변경 시 교육, 특별교육에 두루 쓴다
export function lesson() {
  const people = 3;
  return sheet(`<h1 style="font-size:23pt;margin-bottom:6mm">안전보건교육 일지</h1>
<table>${cols([26, 66, 26, 66])}
<tr style="height:9mm"><th>사업장</th><td${own('name')}></td><th>교육한 날</th><td>${DAY}</td></tr>
<tr style="height:9mm"><th>시각</th><td class="at">${gap(7)}시${gap(7)}분부터${gap(7)}시${gap(7)}분까지</td><th>교육 시간</th><td class="at">${gap(14)}시간${gap(12)}분</td></tr>
<tr style="height:9mm"><th>종류</th><td colspan="3">${tick('정기교육', '채용 시 교육', '작업내용 변경 시 교육', '특별교육')}</td></tr>
<tr style="height:9mm"><th>방법</th><td colspan="3">${tick('강의', '영상', '현장에서 해 보기', '인터넷', '작업 전 안전회의')}</td></tr>
<tr style="height:9mm"><th>장소</th><td></td><th>가르친 사람</th><td class="r hint">이름과 직책</td></tr>
<tr style="height:9mm"><th>받을 사람</th><td class="at">${gap(16)}명</td><th>받은 사람</th><td class="at">${gap(16)}명</td></tr>
<tr style="height:48mm"><th>교육한 내용</th><td colspan="3"></td></tr>
<tr style="height:9mm"><th>쓴 자료</th><td colspan="3"></td></tr></table>
<div class="gap"></div>
<table>${cols(Array.from({ length: people }, () => [8, 24, 88 / 3]).flat())}
<tr style="height:6.8mm">${'<th></th><th>이름</th><th>서명</th>'.repeat(people)}</tr>
${Array.from({ length: 10 }, (_, i) => `<tr style="height:11.6mm">${Array.from({ length: people }, (_, at) => `<th>${at * 10 + i + 1}</th><td></td><td></td>`).join('')}</tr>`).join('')}
</table>
<div class="gap"></div>
<table>${cols([44, 140])}<tr style="height:15mm"><th>못 받은 사람과<br>다시 할 날</th><td></td></tr></table>`);
}
