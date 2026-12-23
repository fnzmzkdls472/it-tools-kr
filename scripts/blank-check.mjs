// 손으로 적는 점검표: 자동판매기, 지게차와 다른 기계, 냉장고 온도, 주방 위생, 화장실 청소, 가게 여는 일과 닫는 일, 무인 가게, 소화기, 아무 데나 쓰는 빈 점검표
// 점검할 것의 말은 휴대폰 점검표(pages/phone/checklist/samples.js)에 있는 것을 그대로 쓴다
// 법에서 가져온 칸: 자동판매기는 식품위생법 시행규칙 별표 17 제4호 마목(점검표)과 바목(앞면에 적을 것), 지게차와 기계는 산업안전보건기준에 관한 규칙 제35조와 별표 3
import { rangeText } from '../pages/phone/checklist/model.js';
import { KINDS } from '../pages/phone/checklist/samples.js';
import { own } from './blank-own.mjs';

export const CHECK_CSS = `
.check h1,.wide.check h1{letter-spacing:.03em;text-indent:0;font-size:19pt;text-align:left}
.check small{font-size:7.6pt;font-weight:400;color:#6b6b6b;display:block;line-height:1.2}
.check .title{display:flex;align-items:flex-end;justify-content:space-between;height:11mm;margin-bottom:3mm}
.check .when{white-space:nowrap;color:#444;font-size:10.4pt}
.check .what{text-align:left;padding:0 1.8mm;background:none;color:#1a1a1a;font-weight:400;font-size:9.6pt}
.check .what small{display:inline;margin-left:1.4mm;font-size:8pt}
.check th{word-break:keep-all}
.check .say{margin:1.5mm 0 1.4mm;word-break:keep-all}
.check .stick th{font-size:14pt;height:22mm}
.check .stick td{padding:0 4mm}
.check .cut{height:9mm;display:flex;align-items:center;gap:3mm;color:#8a8a8a;font-size:7.6pt}
.check .cut i{flex:1;border-top:.25mm dashed #9a9a9a}
.check .tags{display:grid;grid-template-columns:1fr 1fr;border-top:.25mm dashed #9a9a9a;border-left:.25mm dashed #9a9a9a}
.check .tags>div{border-right:.25mm dashed #9a9a9a;border-bottom:.25mm dashed #9a9a9a;padding:2.6mm 3mm 0;height:65.4mm}
.check .tags b{display:flex;align-items:center;gap:2.4mm;height:7mm;font-size:12pt;color:var(--c);margin-bottom:1.4mm}
.check .tags b i{width:5mm;height:5mm;border:.25mm dashed #8a8a8a;border-radius:50%}
.check .tags th{font-size:7.8pt}
`;

const cols = list => `<colgroup>${list.map(w => `<col style="width:${w}mm">`).join('')}</colgroup>`;
const line = (mm, mark = '') => `<i${mark} style="display:inline-block;width:${mm}mm;border-bottom:.25mm solid #444"></i>`;
const cells = (n, mark = '') => `<td${mark}></td>`.repeat(n);
const numbers = n => Array.from({ length: n }, (_, i) => i + 1);
const foot = '<p class="foot">too-liz.com</p>';
const sheet = body => `<div class="page check">${body}${foot}</div>`;
const titled = (title, when) => `<div class="title"><h1>${title}</h1><span class="when">${when}</span></div>`;
const YEAR_MONTH = `${line(16)} 년 ${line(10)} 월`;
const X = '<b style="font-size:11pt;line-height:0">×</b>';
const MARKS = `○ 이상 없음&emsp;${X} 이상 있음&emsp;/ 쉰 날`;

// 점검할 것 하나의 이름. 온도처럼 정한 범위가 있으면 함께 적는다
const nameOf = item => (item.name ? `${item.name}<small>${rangeText(item)}</small>` : item);

// 눕힌 A4 한 장에 한 달(또는 한 해)을 적는다. 위에 날, 왼쪽에 점검할 것. 아래에 남는 만큼 이상을 적는 줄을 둔다
const ROOM = 174; // 눕힌 종이에서 제목과 맨 아래 주소를 뺀 높이(mm)
const [FACTS, HEAD, SAY, ROW] = [8.6, 6.8, 6.8, 7.4];
// × 를 적은 날에 무엇을 어떻게 했는지. left 는 남은 높이(mm)
function troubles(left) {
  return `<table>${cols([13, 58, 148, 24, 30])}
<tr style="height:${HEAD}mm"><th>날</th><th>점검할 것</th><th>어떤 이상이고, 어떻게 했나</th><th>고친 날</th><th>적은 사람</th></tr>
${`<tr style="height:${ROW}mm">${cells(5)}</tr>`.repeat(Math.floor(left / ROW))}
</table>`;
}

function grid(wide, title, items, { facts = ['가게', '장소', '맡은 사람'], when = YEAR_MONTH, across = numbers(31), wideName = 77, high = 8.6, who = ['점검한 사람'], tall = 10.4, say = '', below } = {}) {
  const each = (273 - wideName) / across.length;
  const used = FACTS + 2 + HEAD + items.length * high + who.length * tall + SAY;
  const left = Math.max(ROOM - used - HEAD, 0);
  const [one, two, three] = facts;
  return wide(title, `<span class="when">${when}</span>`, `<table>${cols([18, 73, 18, 73, 24, 67])}
<tr style="height:${FACTS}mm"><th>${one}</th><td${own('name')}></td><th>${two}</th><td></td><th>${three}</th><td></td></tr></table>
<div class="gap"></div>
<table>${cols([7, wideName - 7, ...across.map(() => each)])}
<tr style="height:${HEAD}mm"><th colspan="2">점검할 것</th>${across.map(name => `<th>${name}</th>`).join('')}</tr>
${items.map((item, i) => `<tr style="height:${high}mm"><th>${i + 1}</th><td class="what">${nameOf(item)}</td>${cells(across.length)}</tr>`).join('\n')}
${who.map(name => `<tr style="height:${tall}mm"><th colspan="2">${name}</th>${cells(across.length)}</tr>`).join('\n')}
</table>
<p class="hint say">${MARKS}${say && `&emsp;&emsp;${say}`}</p>
${below ? below(left) : troubles(left)}`).replace('class="page wide"', 'class="page wide check"');
}

// 자동판매기 점검표와, 기계 앞면에 붙일 표시
export function vending() {
  const list = sheet(`${titled('자동판매기 점검표', YEAR_MONTH)}
<table>${cols([16, 53, 13, 36, 24, 42])}
<tr style="height:8mm"><th>상호</th><td${own('name')}></td><th>전화</th><td${own('tel')}></td><th>영업신고번호</th><td${own('permit')}></td></tr>
<tr style="height:8mm"><th>놓은 곳</th><td colspan="3"></td><th>일련관리번호</th><td></td></tr></table>
<div class="gap"></div>
<table>${cols([12, 22, 28, 27, 27, 68])}
<tr style="height:6.2mm"><th colspan="2">점검일시</th><th rowspan="2">점검자</th><th colspan="2">점검결과</th><th rowspan="2">비고<small>이상이 있으면 무엇을 어떻게 했는지</small></th></tr>
<tr style="height:6.2mm"><th>날</th><th>시각</th><th>내부 청결상태</th><th>정상가동 여부</th></tr>
${numbers(31).map(n => `<tr style="height:7.1mm"><th>${n}</th><td class="c hint">:</td>${cells(4)}</tr>`).join('\n')}
</table>
<p class="hint say">${MARKS}&emsp;&emsp;재료 섞는 통, 물통, 물 나오는 호스처럼 먹는 것이 닿는 곳은 하루에 한 번 이상 씻거나 소독합니다.</p>`);
  const sign = `<section>
<div class="title" style="height:15mm"><h1 style="font-size:24pt">자동판매기</h1><span style="font-size:12pt">상호 ${line(76, own('name', { pt: 14 }))}</span></div>
<table class="stick">${cols([52, 132])}
<tr><th>영업신고번호</th><td${own('permit', { pt: 18 })}></td></tr>
<tr><th>일련관리번호</th><td></td></tr>
<tr><th>제품의 명칭</th><td></td></tr>
<tr><th>고장 났을 때<br>연락할 전화번호</th><td${own('tel', { pt: 24 })}></td></tr></table>
<p style="margin-top:4mm;font-size:12.6pt;text-align:center">기계가 멈추거나 잔돈이 나오지 않으면 위 번호로 연락해 주세요.</p>
</section>`;
  return `${list}${sheet(`${sign}
<div class="cut" style="margin:4mm 0 2mm"><i></i>자르는 곳<i></i></div>
${sign}
<p class="hint say" style="margin-top:6mm">글자는 12포인트(높이 약 4mm) 이상으로 적습니다. 일련관리번호는 자판기를 두 대 이상 한꺼번에 신고했을 때만 있습니다.</p>`)}`;
}

// 작업을 시작하기 전에 보는 기계들
const BEFORE = { facts: ['사업장', '기계', '관리감독자'], who: ['점검한 사람', '관리감독자 확인'], tall: 9.6 };
function machine(wide, kind, more) {
  const { name, items, rule } = KINDS[kind];
  const from = `${rule === items.length ? '모두' : `1번부터 ${rule}번까지는`} 산업안전보건기준에 관한 규칙 별표 3에 있는 것입니다. 이상이 있으면 고친 다음에 씁니다.`;
  return grid(wide, name, items, { ...BEFORE, say: from, ...more });
}
export const forklift = wide => machine(wide, 'forklift');
export const machines = wide => ['lift', 'crane', 'conveyor'].map(kind => machine(wide, kind)).join('');

// 냉장고 온도: 오전과 오후에 네 대, 또는 하루 한 번 여덟 대
export function fridge() {
  const page = (sub, count, twice) => {
    const each = 120 / count;
    const span = twice ? ' colspan="2"' : '';
    const across = twice ? count * 2 : count;
    return sheet(`${titled(`냉장고·냉동고 온도 점검표 <span style="font-size:11pt;letter-spacing:0;font-weight:400;color:#444">${sub}</span>`, YEAR_MONTH)}
<table>${cols([18, 74, 24, 68])}<tr style="height:8mm"><th>가게</th><td${own('name')}></td><th>맡은 사람</th><td></td></tr></table>
<div class="gap"></div>
<table>${cols([14, ...Array.from({ length: across }, () => 120 / across), 18, 32])}
<tr style="height:9mm"><th>이름</th>${`<td${span}></td>`.repeat(count)}<th rowspan="${twice ? 3 : 2}">점검한<br>사람</th><th rowspan="${twice ? 3 : 2}">벗어난 날에<br>한 일</th></tr>
<tr style="height:7.4mm"><th>온도<small>정한 범위</small></th>${`<td class="r hint"${span}>℃${each < 20 ? '' : '&ensp;'}</td>`.repeat(count)}</tr>
${twice ? `<tr style="height:5.4mm"><th>날</th>${'<th>오전</th><th>오후</th>'.repeat(count)}</tr>` : ''}
${numbers(31).map(n => `<tr style="height:${twice ? 7 : 7.15}mm"><th>${n}</th>${cells(across + 2)}</tr>`).join('\n')}
</table>
<p class="hint say">따로 정한 것이 없으면 냉장은 0~10℃, 냉동은 -18℃ 이하입니다(식품공전). 벗어난 온도에는 동그라미를 치고, 무엇을 했는지 적습니다.</p>`);
  };
  return page('오전과 오후', 4, true) + page('하루 한 번', 8, false);
}

export const kitchen = wide => grid(wide, KINDS.kitchen.name, KINDS.kitchen.items, { high: 7.8, say: '온도는 숫자로 적습니다.' });
export const unmanned = wide => grid(wide, KINDS.unmanned.name, KINDS.unmanned.items);
export const opening = wide => ['open', 'close'].map(kind => grid(wide, KINDS[kind].name, KINDS[kind].items, { high: 8, facts: ['가게', '시각', '맡은 사람'] })).join('');

// 화장실: 청소할 때마다 한 줄, 또는 하루 한 칸
export function toilet(wide) {
  const { name, items } = KINDS.toilet;
  const each = 13.4;
  const lines = sheet(`${titled(name, YEAR_MONTH)}
<table>${cols([18, 74, 18, 74])}<tr style="height:8mm"><th>가게</th><td${own('name')}></td><th>장소</th><td></td></tr></table>
<div class="gap"></div>
<table>${cols([14, 20, ...items.map(() => each), 24, 184 - 58 - items.length * each])}
<tr style="height:13mm"><th>날</th><th>시각</th>${items.map(item => `<th style="font-size:8pt;line-height:1.2">${item}</th>`).join('')}<th>점검한<br>사람</th><th>적을 것</th></tr>
${`<tr style="height:7.6mm"><td></td><td class="c hint">:</td>${cells(items.length + 2)}</tr>`.repeat(30)}
</table>
<p class="hint say">○ 이상 없음&emsp;${X} 이상 있음&emsp;&emsp;이상이 있으면 '적을 것'에 어떻게 했는지 적습니다.</p>`);
  return lines + grid(wide, name, items);
}

// 소화기와 비상구: 달마다 한 칸과 소화기 목록, 소화기에 하나씩 거는 꼬리표
export function fire(wide) {
  const { name, items } = KINDS.fire;
  const list = left => `<table>${cols([13, 48, 25, 25, 25.5, 13, 48, 25, 25, 25.5])}
<tr style="height:${HEAD}mm">${'<th>번호</th><th>소화기가 있는 곳</th><th>종류</th><th>만든 때</th><th>바꿀 때</th>'.repeat(2)}</tr>
${`<tr style="height:${ROW}mm">${cells(10)}</tr>`.repeat(Math.floor(left / ROW))}
</table>`;
  const months = numbers(12).map(n => `${n}월`);
  const year = grid(wide, name, items, { when: `${line(18)} 년`, across: months, wideName: 81, who: ['점검한 날', '점검한 사람'], tall: 8.8, below: list, say: '분말소화기는 만든 지 10년이 지나면 바꿉니다. 이 표가 법에 정해진 소방시설 점검을 대신하지는 않습니다.' }).replace('&emsp;/ 쉰 날', '');
  const half = from => numbers(6).map(n => n + from);
  const tag = `<div><b><i></i>소화기 점검표</b>
<table>${cols([12, 20, 13, 37])}<tr style="height:5.6mm"><th>번호</th><td></td><th>있는 곳</th><td></td></tr><tr style="height:5.6mm"><th>만든 때</th><td></td><th>바꿀 때</th><td></td></tr></table>
<div style="height:1.4mm"></div>
<table>${cols([8, 9, 9, 15, 8, 9, 9, 15])}
<tr style="height:4.8mm">${'<th>달</th><th>날</th><th>이상</th><th>이름</th>'.repeat(2)}</tr>
${half(0).map((n, i) => `<tr style="height:5.4mm"><th>${n}</th>${cells(3)}<th>${half(6)[i]}</th>${cells(3)}</tr>`).join('')}
</table></div>`;
  return `${year}${sheet(`<div class="tags">${tag.repeat(8)}</div>
<p class="hint say" style="margin-top:2mm">잘라서 동그라미에 구멍을 뚫고 소화기 손잡이에 겁니다. 비닐로 싸 두면 오래갑니다.</p>`)}`;
}

// 아무 데나 쓰는 빈 점검표: 한 달, 한 주, 한 번
export function empty(wide) {
  const month = grid(wide, `${line(96)} 점검표`, Array.from({ length: 14 }, () => ''), { high: 7.8 });
  const facts = (label, wideLabel = 24) => `<table>${cols([18, 74, wideLabel, 92 - wideLabel])}<tr style="height:8mm"><th>가게</th><td${own('name')}></td><th>${label}</th><td></td></tr></table>
<div class="gap"></div>`;
  const week = sheet(`${titled(`${line(78)} 점검표`, `${line(10)} 월 ${line(10)} 일부터`)}
${facts('맡은 사람')}
<table>${cols([8, 92, ...Array.from({ length: 7 }, () => 12)])}
<tr style="height:7mm"><th colspan="2">점검할 것</th>${[...'월화수목금토일'].map(day => `<th>${day}</th>`).join('')}</tr>
${numbers(28).map(n => `<tr style="height:7.6mm"><th>${n}</th>${cells(8)}</tr>`).join('\n')}
<tr style="height:9.6mm"><th colspan="2">점검한 사람</th>${cells(7)}</tr>
</table>
<p class="hint say">${MARKS}</p>`);
  const once = sheet(`${titled(`${line(78)} 점검표`, `20${line(8)} 년 ${line(9)} 월 ${line(9)} 일`)}
${facts('점검한 사람')}
<table>${cols([8, 96, 16, 64])}
<tr style="height:7mm"><th></th><th>점검할 것</th><th>확인</th><th>적을 것</th></tr>
${numbers(29).map(n => `<tr style="height:7.8mm"><th>${n}</th>${cells(3)}</tr>`).join('\n')}
</table>`);
  return month + week + once;
}
