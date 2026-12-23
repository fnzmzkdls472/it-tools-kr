// 손으로 적는 세탁물 인수증, 수선 접수증, 수리 접수증. 한 장에 두 벌이고, 한 벌은 셋으로 자른다: 손님용, 가게용, 물건에 붙이는 번호표
// 세탁물 인수증에 적을 것은 세탁업 표준약관 제2조에 있는 것이다
import { own, room } from './blank-own.mjs';

export const CLAIM_CSS = `
.claim{padding-top:9mm}
.claim section{height:134.4mm;display:flex;justify-content:space-between}
.claim .main{width:128mm;display:flex;flex-direction:column;justify-content:space-between}
.claim .rest{width:47mm;display:flex;flex-direction:column;justify-content:space-between}
.claim .cut{border-left:.25mm dashed #9a9a9a}
.claim .rest .cut{border:0;border-top:.25mm dashed #9a9a9a}
.claim .head{display:flex;align-items:flex-end;justify-content:space-between;height:9.6mm;padding-bottom:1.4mm}
.claim h1{font-size:17pt;letter-spacing:.12em;text-indent:0;white-space:nowrap}
.claim .no{display:flex;align-items:center;height:8.4mm;border:.5mm solid var(--c);width:34mm;padding:0 1.6mm;color:var(--c);font-size:8.2pt;font-weight:700}
.claim .for{color:var(--c);font-weight:700;font-size:8.6pt;white-space:nowrap}
.claim h1+.for{flex:1;padding-left:3mm}
.claim u{display:inline-block;border-bottom:.25mm solid #444;margin:0 .8mm;text-decoration:none}
.claim b{font-size:12pt;color:var(--c);white-space:nowrap}
.claim th{font-size:8.6pt;line-height:1.2}
.claim .small{font-size:7.8pt;line-height:1.35;color:#333;word-break:keep-all}
.claim .small li{margin-left:3.4mm}
.claim .when{text-align:right;white-space:nowrap}
.claim .marks{line-height:1.7}
.claim .marks span{margin-right:3mm;white-space:nowrap}
.claim .box{width:2.9mm;height:2.9mm;margin-right:1.1mm}
.claim .tag th{font-size:8pt}
`;

const cols = list => `<colgroup>${list.map(w => `<col style="width:${w}mm">`).join('')}</colgroup>`;
const row = (mm, ...cells) => `<tr style="height:${mm}mm">${cells.join('')}</tr>`;
const th = (text, more = '') => `<th${more}>${text}</th>`;
const td = (text = '', more = '') => `<td${more}>${text}</td>`;
const hint = text => td(text, ' class="r hint" style="font-size:7.8pt"');
const marks = (...words) => `<span class="marks">${words.map(word => `<span><i class="box"></i>${word}</span>`).join('')}</span>`;
const gap = mm => `<i style="display:inline-block;width:${mm}mm"></i>`;
const under = mm => `<u style="width:${mm}mm"></u>`; // 글 가운데 적을 자리
const DAY = `${gap(9)}월${gap(8)}일`;
const WEEK = `${gap(8)}월${gap(7)}일${gap(8)}요일`;
const WON = hint('원');
const wide = (text = '', n = 3) => td(text, ` colspan="${n}"`);
const when = text => td(text, ' class="when"');

const PEOPLE = [row(7.2, th('맡은 날'), when(DAY), th('찾는 날'), when(WEEK)), row(7.2, th('손님'), hint('이름'), th('전화'), td())];
const HEAD = cols([17, 40, 15, 56]);
const SUMS = `<table>${cols([14, 28.6, 14, 28.6, 14, 28.8])}${row(8.4, th('합계'), WON, th('받은 돈'), WON, th('남은 돈'), WON)}</table>`;
const SHOP = `<table>${cols([17, 111])}${row(11.4, th('가게'), td('이름, 주소, 전화 (도장)', ` class="hint" style="vertical-align:bottom;padding-bottom:.8mm;font-size:7.8pt"${own('all', { pt: 9.6 })}`))}</table>`;
const rules = list => `<ul class="small">${list.map(text => `<li>${text}</li>`).join('')}</ul>`;
// 품목 표. heads: [이름, 너비(mm)]
const lines = (heads, n, mm) => `<table>${cols(heads.map(([, w]) => w))}${row(5.6, ...heads.map(([name]) => th(name)))}${row(mm, ...heads.map(([name]) => (/요금|값/.test(name) ? WON : td()))).repeat(n)}</table>`;

// kept: 가게용에 옮겨 적을 것 [[이름, 높이(mm)], …]. 모두 더해 32mm 쯤이다
function half(title, color, body, kept) {
  return `<section class="${color}">
<div class="main"><div class="head"><h1>${title}</h1><span class="for">손님용</span><span class="no">번호</span></div>${body.join('')}</div>
<i class="cut"></i>
<div class="rest">
<div><div class="head"><b>${title.split(' ')[1]}</b><span class="for">가게용</span></div>
<table>${cols([14, 33])}
${row(8.4, th('번호'), td())}
${row(6.3, th('맡은 날'), when(DAY))}
${row(6.3, th('찾는 날'), when(DAY))}
${row(6.3, th('이름'), td())}
${row(6.3, th('전화'), td())}
${kept.map(([name, mm]) => row(mm, th(name), td())).join('\n')}
${row(6.3, th('남은 돈'), WON)}
${row(6.3, th('알린 날'), when(DAY))}
${row(6.3, th('찾아간 날'), when(DAY))}
${row(10, th('찾아간 분'), td('이상 없이 받았습니다. (서명)', ' class="hint" style="vertical-align:top;padding:.6mm 1mm 0;font-size:7pt;white-space:nowrap"'))}
</table></div>
<i class="cut"></i>
<table class="tag">${cols([14, 33])}
${row(5, th('물건에 붙이는 번호표', ' colspan="2"'))}
${row(10, th('번호'), td())}
${row(6.3, th('이름'), td())}
${row(6.3, th('찾는 날'), when(DAY))}
</table>
</div></section>`;
}
function page(...given) {
  const one = half(...given);
  return `<div class="page claim">${one}
<div style="height:8mm;display:flex;align-items:center;gap:3mm;color:#8a8a8a;font-size:7.6pt"><i style="flex:1;border-top:.25mm dashed #9a9a9a"></i>자르는 곳<i style="flex:1;border-top:.25mm dashed #9a9a9a"></i></div>
${one}
<p class="foot" style="bottom:5mm">too-liz.com</p></div>`;
}

export function laundry() {
  return page('세탁물 인수증', '', [
    `<table>${HEAD}${PEOPLE.join('')}${row(7.2, th('주소'), wide())}</table>`,
    lines([['맡은 것', 48], ['수량', 13], ['할 일', 41], ['요금', 26]], 5, 6.9),
    `<table>${cols([17, 111])}${row(13.4, th('살펴본<br>흠'), td(marks('없음', '얼룩', '색 바램', '해짐', '줄어듦', '단추·지퍼'), ' style="vertical-align:top;padding-top:.9mm"'))}${row(8.6, th('산 값과<br>산 때'), td('20만 원 이상인 옷만', ' class="hint" style="font-size:7.8pt;text-align:right"'))}</table>`,
    SUMS,
    rules([
      '세탁업 표준약관에 따릅니다. 옷이 상하거나 없어지면 그 약관의 기준대로 물어 드립니다. 산 값과 산 때가 적혀 있어야 그대로 셈할 수 있습니다.',
      '다 됐다고 알려 드린 날부터 30일이 지나도록 찾아가지 않으시면 흠이나 늦어진 것을 책임지지 않습니다.',
      `보관료: ${marks('받지 않습니다', `알려 드리고 7일이 지나면 하루에 요금의${under(9)}% (3%까지)`)}`,
    ]),
    SHOP,
  ], [['맡은 것', 17], ['흠', 8.4], ['둔 자리', 6.3]]);
}

// 벽에 붙이는 안내문: 오래 찾아가지 않은 것을 번호로만 알린다. 이름과 전화번호는 적지 않는다
export function unclaimed(badge) {
  const day = '<i style="width:24mm"></i>월 <i style="width:24mm"></i>일';
  return `<div class="page" style="padding:10mm"><section class="sign" style="height:277mm;padding:11mm 13mm 0">
${badge('hanger', 34).replace('style="', 'style="margin:0 auto 5mm;')}
<h1 style="font-size:50pt">찾아가실 옷이 있습니다</h1>
<p style="font-size:15pt;margin:5mm 0 7mm;font-weight:400">다 된 지 오래된 옷입니다. 맡기신 것이 없는지 한 번 봐 주세요.</p>
<table class="costs">${cols([36, 46, 74])}${row(11, th('접수 번호'), th('맡기신 날'), th('맡기신 것'))}${row(12.4, td(), td('월&emsp;&emsp;&ensp;일', ' class="won"'), td()).repeat(10)}</table>
<div class="fill" style="margin-top:12mm;font-size:21pt;line-height:1">${day}까지 찾아가 주세요</div>
${room('name tel', 'left:13mm;right:13mm;bottom:6mm;height:8mm', { pt: 15 })}<p class="foot small">too-liz.com</p></section></div>`;
}

export function mending() {
  return page('수선 접수증', 'red', [
    `<table>${HEAD}${PEOPLE.join('')}</table>`,
    lines([['맡은 것', 38], ['할 일', 42], ['치수', 22], ['값', 26]], 6, 7.5),
    `<table>${cols([17, 111])}${row(13.4, th('살펴본<br>흠'), td(marks('없음', '얼룩', '해짐', '뜯어짐', '색 바램', '단추·지퍼'), ' style="vertical-align:top;padding-top:.9mm"'))}${row(12.4, th('부탁한<br>말'), td(marks('밑단 모양 그대로', '자른 천 돌려받음'), ' style="vertical-align:top;padding-top:.9mm"'))}</table>`,
    SUMS,
    rules(['치수는 맡기실 때 함께 재고 적었습니다. 자른 천은 되돌릴 수 없으니 치수를 한 번 더 봐 주세요.', '다 됐다고 알려 드리면 한 달 안에 찾아가 주세요.']),
    SHOP,
  ], [['맡은 것', 8.4], ['할 일', 8.6], ['흠', 8.4], ['둔 자리', 6.3]]);
}

export function repair() {
  return page('수리 접수증', '', [
    `<table>${HEAD}${PEOPLE.join('')}</table>`,
    `<table>${cols([17, 60, 17, 34])}${row(7.6, th('맡은 것'), hint('이름과 모델'), th('제조번호'), td())}
${row(17, th('어디가<br>안 되는지'), wide())}
${row(9.2, th('함께<br>맡긴 것'), wide(marks('없음', '충전기', '케이스', '리모컨', '가방')))}
${row(12.4, th('살펴본<br>겉모습'), wide(marks('깨끗함', '긁힘', '깨짐', '전원 켜짐', '전원 안 켜짐')).replace('<td', '<td style="vertical-align:top;padding-top:.9mm"'))}
${row(7.6, th('안의 자료'), wide(marks('없음', '옮겨 두었음', '지워져도 됨', '지우면 안 됨')))}</table>`,
    `<table>${cols([17, 111])}${row(12.4, th('수리비'), td(`<span class="marks"><span><i class="box"></i>정한 값${under(22)}원</span><span><i class="box"></i>살펴본 뒤 알려 드림</span><br><span><i class="box"></i>${under(20)}원이 넘으면 고치기 전에 연락</span></span>`))}</table>`,
    SUMS,
    rules(['전화기와 컴퓨터는 안에 든 사진과 연락처를 맡기시기 전에 옮겨 두세요.', '살펴보니 다른 곳도 고쳐야 하면, 고치기 전에 값을 먼저 알려 드립니다.', '다 됐다고 알려 드리면 한 달 안에 찾아가 주세요.']),
    SHOP,
  ], [['맡은 것', 8.4], ['고장', 8.6], ['흠', 8.4], ['둔 자리', 6.3]]);
}
