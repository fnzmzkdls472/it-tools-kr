// 손으로 적는 회원가입서, 입관원서, 수강신청서, 해지 신청서. 모양과 크기 맞추기는 동의서(blank-consent.mjs)와 같다
// 적을 것은 법에서 가져왔다: 방문판매 등에 관한 법률 제30조(계약서에 적을 것), 제31·32조와 고시 제2019-9호(그만둘 때), 시행규칙 제22조(3영업일),
// 체육시설의 설치·이용에 관한 법률 제29조와 시행규칙 제26조(14일 전 알림), 학원의 설립·운영 및 과외교습에 관한 법률 시행령 제18조와 별표 4(교습비 반환)
import { own } from './blank-own.mjs';

export const SIGNUP_CSS = `
.agree .items th{text-align:center}.agree .items td,.agree .items th{height:calc(var(--k)*7.8mm);border-right:.2mm solid #9db3d8}.agree .items tr>:first-child{border-left:.2mm solid #9db3d8}.agree .items .all-of td,.agree .items .all-of th{font-weight:700}
.agree .unit{display:flex;justify-content:flex-end;color:#55627a;gap:1mm}
.agree .of{display:flex;justify-content:space-between;align-items:center;gap:3mm}.agree .of .mark:first-child{margin-left:0}.agree .of .hint{color:#55627a;font-size:.86em}
.agree .cut{border-top:.3mm dashed #55627a;margin:calc(var(--k)*7mm) 0 calc(var(--k)*5mm)}
.agree .big{font-size:1.24em;font-weight:700}
`;

const gap = mm => `<i style="display:inline-block;width:${mm}mm"></i>`;
const under = mm => `<i style="display:inline-block;width:${mm}mm;border-bottom:.25mm solid #444;margin:0 1mm"></i>`;
const whole = text => `<span style="white-space:nowrap">${text}</span>`;
const box = (...words) => words.map(word => `<span class="mark"><i class="box"></i>${word}</span>`).join('');
const unit = (...words) => `<span class="unit">${words.join('')}</span>`; // 오른쪽에 붙는 '원', '회'
const DAY = unit(gap(12), '년', gap(9), '월', gap(9), '일');
const WON = unit('원');

const h2 = (text, small = '') => `<h2>${text}${small ? `<small>${small}</small>` : ''}</h2>`;
// 한 줄에 [이름, 칸] 을 하나나 둘 넣는다. 하나면 한 줄을 다 쓴다
function grid(lines) {
  const cell = ([name, body = '', mark = '']) => `<th>${name}</th><td${mark}>${body}</td>`;
  return `<table class="grid"><colgroup><col style="width:30mm"><col style="width:62mm"><col style="width:30mm"><col style="width:62mm"></colgroup>
${lines.map(line => `<tr>${line.length === 2 ? line.map(cell).join('') : cell(line[0]).replace('<td', '<td colspan="3"')}</tr>`).join('\n')}</table>`;
}
const list = lines => `<ul>${lines.map(text => `<li>${text}</li>`).join('')}</ul>`;
const agree = lines => `<table class="rows"><colgroup><col><col style="width:50mm"></colgroup>${lines.map(text => `<tr><td>${text}</td><td>${box('동의함', '동의하지 않음')}</td></tr>`).join('\n')}</table>`;
const line = mm => `<i style="width:${mm}mm"></i>`;
const DATE = `<span>20</span>${line(9)}<span>년</span>${line(9)}<span>월</span>${line(9)}<span style="margin-right:7mm">일</span>`;
const sign = (word, before = '', after = '') => `<p class="put">${before}<span>${word}</span><i class="w"></i>${after}<i class="w"></i><span>(서명)</span></p>`;
const page = body => `<div class="page agree"><div class="all">${body}</div><p class="foot">too-liz.com</p></div>`;

// 계약서에는 가게의 상호와 대표자, 주소, 전화번호, 전자우편 주소가 있어야 한다(방문판매 등에 관한 법률 제30조 제1항 제1호)
const shop = (name = '상호', head = '대표자') => grid([[[name, '', own('name')], [head, '', own('owner')]], [['주소', '', own('addr')]], [['전화번호', '', own('tel')], ['전자우편', '', own('mail')]]]);
const AGE = ['나이', box('만 19세 이상', '만 19세 미만')];
const PAY = ['내는 방법', box('카드', '현금', '이체')];
const ANY = '끝나는 날 전에도 언제든지 그만두실 수 있습니다. 위의 전화번호나 전자우편으로 알려 주세요.';
const HELP = `불편한 것은 위의 전화로 말씀해 주세요. 저희 잘못으로 생긴 손해는 물어 드립니다. 풀리지 않으면 ${whole('1372 소비자상담센터')}에 물어보세요.`;
// 가게 사정으로 그만둘 때 10% 를 더하는 것은 체육시설법 시행령 별표 3의2(헬스장, 도장)와 소비자분쟁해결기준에 있다
const STOP = '저희가 한 달 이상 쉬거나 문을 닫게 되면 14일 전까지 문자로 알려 드리고, 남은 만큼에 위약금 10%를 더해 돌려 드립니다.';
const INSURED = ['보증보험', `<span class="of"><span>${box('들지 않았음', '들었음')}</span><span class="hint">종류와 보장 내용${gap(52)}</span></span>`]; // 가게가 문을 닫을 때를 위한 보험. 들었는지를 가입 신청서에 꼭 적어야 한다(중요한 표시·광고사항 고시 제2025-9호). 두 표준약관(헬스장 2025, 요가·필라테스 2026)도 들었으면 알리라고 한다
const KEPT = `이름과 전화번호는 예약과 안내에 씁니다. 계약에 꼭 필요한 것이라 동의를 따로 묻지 않습니다. 이 종이는 돈을 받은 기록이라, ${whole('끝난 뒤 5년 동안')} 두었다가 없앱니다.`;
const NEWS = '새 수업과 할인을 알리는 광고 문자를 받겠습니다. 받지 않으셔도 이용에는 차이가 없습니다.';
const CHILD = '<p class="hint" style="margin-top:calc(var(--k)*2mm)">만 19세가 되지 않았으면 보호자도 적고 서명합니다. 보호자가 동의하지 않은 계약은 본인이나 보호자가 취소할 수 있습니다.</p>';
const GUARD = CHILD + sign('보호자 이름', '', `<span>전화</span>${line(42)}`);
const TOLD = `<p class="end">위의 내용을 설명 들었고, 똑같은 종이를 한 부 받았습니다.</p>
${sign('회원 이름', DATE)}`;

export function pilates() {
  return page(`<h1>회원가입서와 이용계약서</h1>
${shop()}
${h2('회원')}${grid([[['이름'], ['전화번호']], [AGE]])}
${h2('회원권')}${grid([
  [['종류', box('1:1', '2:1', '그룹', `(${gap(38)})`)]],
  [['횟수', unit('회')], ['1회 값', WON]],
  [['따로 내시는 돈', '<span class="of"><span></span><span class="hint">가입비나 운동복처럼 따로 받는 것의 이름과 값</span></span>']],
  [['모두 내실 돈', WON], PAY],
  [['시작하는 날', DAY], ['끝나는 날', DAY]],
  [['쉬실 수 있는 날', unit(gap(6), '번까지, 모두', gap(9), '일')], ['담당']],
  [['받으신 물건', '<span class="of"><span></span><span class="hint">사은품이 있으면 이름과 값</span></span>']],
  [INSURED],
])}
${h2('그만두실 때')}${list([
  ANY,
  '내신 돈에서 이용하신 횟수만큼의 값(1회 값 × 횟수)과 위약금을 빼고 돌려 드립니다. 위약금은 모두 내실 돈의 10%입니다.',
  '시작하는 날 전이면 위약금만 뺍니다. 받으신 물건을 돌려주지 않으시면 위에 적은 값을 뺍니다.',
  '돈은 알려 주신 날부터 3영업일 안에 돌려 드립니다.',
])}
${h2('알아 두실 것')}${list([`예약하신 수업은 시작하기${under(12)}시간 전까지 바꾸실 수 있습니다.`, STOP, HELP])}
${h2('개인정보')}<p style="padding:0 1mm calc(var(--k)*1.2mm)">${KEPT}</p>${agree([NEWS])}
${TOLD}
${GUARD}
${sign('설명한 사람')}`);
}

export function gym() {
  return page(`<h1>회원가입서와 이용계약서</h1>
${shop()}
${h2('회원')}${grid([[['이름'], ['전화번호']], [AGE]])}
${h2('회원권', '산 것에 표시하고, 할인한 뒤의 값을 적습니다')}
<table class="items"><colgroup><col style="width:46mm"><col style="width:46mm"><col style="width:46mm"><col style="width:46mm"></colgroup>
<tr><th>산 것</th><th>기간이나 횟수</th><th>하루 값이나 1회 값</th><th>내실 돈</th></tr>
<tr><td>${box('헬스')}</td><td>${unit('개월,', gap(12), '일')}</td><td>${unit('하루', gap(16), '원')}</td><td>${WON}</td></tr>
<tr><td>${box('PT')}</td><td>${unit('회')}</td><td>${unit('1회', gap(16), '원')}</td><td>${WON}</td></tr>
<tr><td>${box('락커, 운동복')}</td><td>${unit('개월,', gap(12), '일')}</td><td>${unit('하루', gap(16), '원')}</td><td>${WON}</td></tr>
<tr><td>${box('')}</td><td></td><td></td><td>${WON}</td></tr>
<tr class="all-of"><th>모두 내실 돈</th><td colspan="2" style="font-weight:400">${box('카드', '현금', '이체')}</td><td>${WON}</td></tr></table>
${grid([
  [['시작하는 날', DAY], ['끝나는 날', DAY]],
  [['PT 끝나는 날', DAY], ['담당']],
  [['쉬실 수 있는 날', unit(gap(6), '번까지, 모두', gap(9), '일')], ['받으신 물건', '<span class="of"><span></span><span class="hint">이름과 값</span></span>']],
  [INSURED],
])}
${h2('그만두실 때')}${list([
  ANY,
  '내신 돈에서 이용하신 만큼(하루 값 × 지난 날, 1회 값 × 이용한 횟수)과 위약금을 빼고 돌려 드립니다. 위약금은 모두 내실 돈의 10%입니다.',
  '시작하는 날 전이면 위약금만 뺍니다. 받으신 물건을 돌려주지 않으시면 위에 적은 값을 뺍니다.',
  '돈은 알려 주신 날부터 3영업일 안에 돌려 드립니다.',
])}
${h2('알아 두실 것')}${list([STOP, HELP])}
${h2('개인정보')}<p style="padding:0 1mm calc(var(--k)*1.2mm)">${KEPT}</p>${agree([NEWS])}
${TOLD}
${GUARD}
${sign('설명한 사람')}`);
}

export function refund() {
  return page(`<h1>해지·환불 신청서</h1>
${grid([
  [['회원 이름'], ['전화번호']],
  [['회원권'], ['시작한 날', DAY]],
  [['그만두는 날', DAY], ['알려 주신 날', DAY]],
  [['까닭', '<span class="of"><span></span><span class="hint">적지 않으셔도 됩니다</span></span>']],
])}
${h2('돌려 드릴 돈')}
<table class="items"><colgroup><col style="width:12mm"><col style="width:46mm"><col style="width:76mm"><col style="width:50mm"></colgroup>
<tr><th></th><th>무엇</th><th>계산</th><th>돈</th></tr>
<tr><th>①</th><td>내신 돈</td><td class="hint">카드, 현금, 이체를 모두 더한 돈</td><td>${WON}</td></tr>
<tr><th rowspan="2">②</th><td rowspan="2">이용하신 만큼</td><td>${unit('1회 값', gap(22), '원 ×', gap(11), '회')}</td><td>${WON}</td></tr>
<tr><td>${unit('하루 값', gap(22), '원 ×', gap(11), '일')}</td><td>${WON}</td></tr>
<tr><th>③</th><td>위약금</td><td class="hint">처음에 정한 요금의 10%까지</td><td>${WON}</td></tr>
<tr><th>④</th><td>받으신 물건의 값</td><td class="hint">돌려주셨거나 받은 것이 없으면 0원</td><td>${WON}</td></tr>
<tr class="all-of" style="height:calc(var(--k)*12mm)"><th></th><th colspan="2">돌려 드릴 돈 = ① − ② − ③ − ④</th><td class="big">${WON}</td></tr></table>
<p class="hint" style="margin-top:calc(var(--k)*1.4mm)">가게가 쉬거나 문을 닫아서 그만두시는 것이면 ③은 빼지 않고 더합니다.</p>
${h2('돌려받는 방법')}${grid([[['방법', box('카드 취소', '계좌로 받기')]], [['은행과 예금주'], ['계좌번호']]])}
<p class="hint" style="margin-top:calc(var(--k)*1.4mm)">계좌번호는 돈을 돌려 드리는 데만 씁니다. 돈은 알려 주신 날부터 3영업일 안에 드립니다.</p>
<p class="end">위와 같이 그만두고 돈을 돌려받겠습니다.</p>
${sign('회원 이름', DATE)}
<p class="hint" style="margin-top:calc(var(--k)*2mm)">만 19세가 되지 않았으면 보호자도 적고 서명합니다.</p>${sign('보호자 이름', '', `<span>전화</span>${line(42)}`)}
<div class="cut"></div>
<h1 style="font-size:calc(var(--k)*15pt)">접수증</h1>
<p style="text-align:center;margin-bottom:calc(var(--k)*3mm)">해지 신청을 받았습니다. 아래의 돈을 적힌 날까지 돌려 드리겠습니다.</p>
${grid([[['회원 이름'], ['받은 날', DAY]], [['돌려 드릴 돈', WON], ['드리는 날', DAY]], [['가게와 전화번호', '', own('name tel')], ['받은 사람', '<span class="unit">(서명)</span>']]])}`);
}

const PHOTO = '수업하는 모습을 찍어 블로그나 인스타그램에 올려도 됩니다. 말씀하시면 바로 지웁니다.';
const NO_MATTER = '동의하지 않으셔도 다니는 데는 차이가 없습니다.';

export function dojang() {
  return page(`<h1>입관원서</h1>
${shop('도장 이름', '관장')}
${h2('다닐 사람')}${grid([[['이름'], ['생년월일', DAY]], [['학교와 학년'], ['키와 도복 크기', unit('cm,', gap(12), '호')]]])}
${h2('보호자')}${grid([[['이름'], ['관계']], [['전화번호'], ['다른 연락처', '<span class="of"><span></span><span class="hint">급할 때</span></span>']]])}
${h2('수련')}${grid([
  [['요일과 시각']],
  [['시작하는 날', DAY], ['끝나는 날', DAY]],
  [['한 달 수련비', WON], ['입관비와 도복값', WON]],
  [['차량비', WON], PAY],
  [['다달이 내실 때', unit('매달', gap(12), '일')], ['한꺼번에 내실 때', unit('달 치,', gap(24), '원')]],
])}
${h2('차량')}${grid([
  [['타는지', box('타지 않음', '올 때', '갈 때')], ['맞아 주실 분']],
  [['타는 곳과 시각'], ['내리는 곳과 시각']],
])}
${h2('건강', '운동할 때 조심하려고 여쭙습니다')}${grid([[['아프거나 다친 곳']], [['알레르기'], ['먹는 약']]])}
${h2('알아 두실 것')}${list([
  '언제든지 그만두실 수 있습니다. 내신 돈에서 지난 날만큼과 위약금(내신 돈의 10%)을 빼고, 3영업일 안에 돌려 드립니다.',
  STOP,
  '차에서 내릴 때 맞아 주실 분이 안 계시면 도장으로 다시 데려온 뒤 전화를 드립니다.',
  '아프거나 다치면 바로 전화를 드립니다. 급하면 먼저 병원에 데려갑니다.',
  HELP,
])}
${h2('개인정보', NO_MATTER)}
<p style="padding:0 1mm calc(var(--k)*1.2mm)">이름, 생년월일, 전화번호는 수업과 차량, 심사와 연락에 씁니다. 꼭 필요한 것이라 동의를 따로 묻지 않습니다. 이 종이는 돈을 받은 기록이라, ${whole('그만두신 뒤 5년 동안')} 두었다가 없앱니다.</p>
${agree(['위에 적은 건강에 관한 것을 운동할 때 조심하는 데 씁니다. 그만두시면 검게 칠해 지웁니다.', PHOTO, '새 수업과 행사를 알리는 광고 문자를 받겠습니다.'])}
<p class="end">위의 내용을 설명 들었고, 똑같은 종이를 한 부 받았습니다. 아이가 다니는 데 동의합니다.</p>
${sign('보호자 이름', DATE)}
<p class="hint" style="margin-top:calc(var(--k)*1.4mm)">어른이 다니시면 보호자 칸은 비우고 본인이 서명합니다.</p>`);
}

export function academy() {
  return page(`<h1>수강신청서</h1>
${grid([[['학원 이름', '', own('name')], ['원장', '', own('owner')]], [['등록번호', '', own('permit')], ['전화번호', '', own('tel')]], [['주소', '', own('addr')]]])}
${h2('학생')}${grid([[['이름'], ['전화번호']], [['학교와 학년'], ['보호자와 관계']], [['보호자 전화번호'], ['다른 연락처', '<span class="of"><span></span><span class="hint">급할 때</span></span>']]])}
${h2('수업')}${grid([
  [['과목과 반'], ['선생님']],
  [['요일과 시각']],
  [['시작하는 날', DAY], ['끝나는 날', DAY]],
  [['모두 몇 시간', unit('시간')], ['내는 날', unit('매달', gap(12), '일')]],
  [['교습비', WON], ['그 밖의 돈', '<span class="of"><span class="hint">교재, 재료, 차량</span><span class="unit">원</span></span>']],
])}
${h2('돌려 드리는 돈', '학원법 시행령 별표 4')}
<table class="items"><colgroup><col style="width:46mm"><col style="width:46mm"><col style="width:46mm"><col style="width:46mm"></colgroup>
<tr><th>수업을 시작하기 전</th><th>3분의 1이 지나기 전</th><th>2분의 1이 지나기 전</th><th>2분의 1이 지난 뒤</th></tr>
<tr><td class="c">내신 돈 모두</td><td class="c">내신 돈의 3분의 2</td><td class="c">내신 돈의 2분의 1</td><td class="c">없음</td></tr></table>
<div style="margin-top:calc(var(--k)*1.6mm)">${list([
  '한 달이 넘는 수업은 그만두신 달만 위와 같이 계산하고, 남은 달은 모두 돌려 드립니다.',
  '나온 날이 아니라 지나간 수업 시간으로 계산합니다. 돈은 5일 안에 돌려 드립니다.',
  '학원이 수업을 할 수 없게 되면 남은 날만큼 돌려 드립니다.',
]).replace('<ul>', '<ul style="border-top:0;padding-top:0">')}</div>
${h2('개인정보', NO_MATTER)}
<p style="padding:0 1mm calc(var(--k)*1.2mm)">이름과 학교, 전화번호는 수업과 출결 안내에 씁니다. 꼭 필요한 것이라 동의를 따로 묻지 않습니다. 이 종이는 돈을 받은 기록이라, ${whole('그만두신 뒤 5년 동안')} 두었다가 없앱니다.</p>
${agree([PHOTO, '새 강좌와 할인을 알리는 광고 문자를 받겠습니다.'])}
<p class="end">위의 내용을 설명 들었고, 수강을 신청합니다.</p>
${sign('학생 이름', DATE)}
<p class="hint" style="margin-top:calc(var(--k)*2mm)">만 19세가 되지 않았으면 보호자가 적고 서명합니다.</p>${sign('보호자 이름')}`);
}
