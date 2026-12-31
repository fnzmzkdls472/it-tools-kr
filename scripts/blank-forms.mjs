// 손으로 적어 쓰는 빈 양식(PDF)을 만든다. 모양을 고쳤을 때만 돌리고, 나온 파일을 함께 올린다.
// 쓰는 법: node scripts/blank-forms.mjs <Pretendard-Regular.woff2 와 Pretendard-Bold.woff2 가 든 폴더> [하나만 만들 때 그 파일 이름]
// 가게 이름을 찍을 자리만 다시 잴 때: 파일 이름 대신 --own <첫 쪽 그림을 둘 폴더>. PDF 는 건드리지 않는다. 양식의 모양을 고쳤으면 PDF 를 만든 다음 이것도 돌린다
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';
import { SITE } from '../pages/config.mjs';
import { GUIDES } from '../pages/guides.mjs';
import { PAPERS } from '../pages/papers.mjs';
import { COINS, coinName, unitOf } from '../pages/phone/closing/model.js';
import { moveDay, parts, weekday } from '../pages/phone/core/day.js';
import { HOLIDAYS } from '../pages/phone/core/holidays.js';
import { ICONS } from '../pages/phone/notice/icons.js';
import { CARE, WHATS, WHY, dayWord, holidayOf } from '../pages/phone/notice/model.js';
import { CONSENT_CSS, HOTEL, consentPaper, fitConsent } from './blank-consent.mjs';
import { CHECK_CSS, empty, fire, forklift, fridge, kitchen, machines, opening, toilet, unmanned, vending } from './blank-check.mjs';
import { CLAIM_CSS, laundry, mending, repair, unclaimed } from './blank-claim.mjs';
import { own, places, room } from './blank-own.mjs';
import { FIRE_CSS, facility } from './blank-fire.mjs';
import { HIRE_CSS, hirePart } from './blank-hire.mjs';
import { LEAVE_CSS, leaveAll, leaveNotice, leaveOne, leaveRequest } from './blank-leave.mjs';
import { PAY_CSS, payroll, payslip } from './blank-pay.mjs';
import { PROOF_CSS, proof } from './blank-proof.mjs';
import { SAFETY_CSS, lesson, risk, rule, tbm } from './blank-safety.mjs';
import { SIGNUP_CSS, academy, dojang, gym, pilates, refund } from './blank-signup.mjs';
import { TIME_CSS, attendance } from './blank-time.mjs';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'pages', 'assets', 'files');
const face = async (name, weight) => `@font-face{font-family:P;font-weight:${weight};src:url(data:font/woff2;base64,${(await readFile(join(process.argv[2], `Pretendard-${name}.woff2`))).toString('base64')})}`;

// 흑백으로 뽑아도 줄이 또렷하고 잉크를 많이 쓰지 않게, 바탕은 옅게 두고 줄은 진하게 긋는다.
const CSS = `
@page{size:A4;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
a{color:inherit;text-decoration:none}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:400 9.6pt/1.25 P;color:#1a1a1a}
.page{width:210mm;height:297mm;padding:12mm 13mm;overflow:hidden;position:relative}
.page+.page{break-before:page}
@page wide{size:A4 landscape}
.wide{page:wide;width:297mm;height:210mm;padding:11mm 12mm 0}
.wide h1{font-size:19pt;letter-spacing:.06em;text-indent:0;text-align:left}
.wide .top{display:flex;align-items:flex-end;justify-content:space-between;height:11mm;margin-bottom:3mm}
.wide .off{background:#e9e9ec;color:#a8322a}.wide .sat{background:#f3f4f7}
:root{--c:#1b4c9e;--w:#eaf0fa}
.red{--c:#a8322a;--w:#fbeeed}
h1{font-size:21pt;font-weight:700;letter-spacing:.32em;text-indent:.32em;text-align:center;color:var(--c);line-height:1.1}
table{width:100%;border-collapse:collapse;table-layout:fixed}
td,th{border:.28mm solid var(--c);padding:0 1.6mm;font-weight:400;text-align:left;vertical-align:middle;overflow:hidden}
table{border:.5mm solid var(--c)}
th{background:var(--w);color:var(--c);font-weight:700;text-align:center;font-size:9pt;padding:0 .6mm}
.r{text-align:right}.c{text-align:center}
.hint{color:#6b6b6b;font-size:8.4pt}
.gap{height:2mm}
.box{display:inline-block;width:3.2mm;height:3.2mm;border:.3mm solid #444;margin-right:1.6mm;vertical-align:-.4mm}
.foot{position:absolute;left:13mm;right:13mm;bottom:6mm;font-size:7.2pt;color:#8a8a8a;text-align:right}
.go{border-left:.6mm solid var(--c)}
.side{writing-mode:vertical-rl;letter-spacing:.3em;padding:0;text-align:center}
.sign{--c:#1a1a1a;--w:#f1f1f3;border:2.2mm solid #1a1a1a;border-radius:5mm;position:relative}
.sign h1{font-family:T;font-weight:400;color:#1a1a1a;letter-spacing:0;text-indent:0;line-height:1.15}
.sign p{font-weight:700;text-align:center}
.sign table{border-width:.35mm}
.eye{display:block;border-radius:50%;background:#c8202c;fill:none;stroke:#fff;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.sign .small{position:absolute;right:4mm;bottom:2mm;font-size:6.4pt;color:#8a8a8a}
.sign .say{font-weight:400;word-break:keep-all}
.fill{display:flex;justify-content:center;align-items:flex-end;gap:2.4mm;white-space:nowrap;font-weight:700}
.fill i{border-bottom:.4mm solid}
.sign .hours th,.sign .hours td{height:17mm;font-size:17pt}
.sign .hours td{text-align:center;white-space:nowrap}
.sign .costs th{height:11mm;font-size:13.5pt}
.sign .costs td{height:13.6mm;font-size:13.5pt;padding:0 3mm}
.sign .costs .won{text-align:right;color:#6b6b6b;font-size:11.5pt}
.sign .left{text-align:left;font-weight:400;line-height:1.6;word-break:keep-all}
.letter{word-break:keep-all;font-size:12pt;line-height:1.8}
.letter h1{letter-spacing:.12em;text-indent:.12em;font-size:27pt;padding-bottom:5mm;border-bottom:.8mm solid var(--c)}
.letter p{margin-top:5mm}
.letter .fill{justify-content:flex-start;font-weight:400}
.letter th{font-size:11.5pt;height:10.5mm}
.letter td{height:13mm;padding:0 3mm}
.letter .won{text-align:right;color:#6b6b6b;font-size:10.5pt}
.fest{--c:#a8231c;--w:#fbeeed;height:277mm;border:1.6mm solid #a8231c;padding:2mm;position:relative;color:#5a1712;text-align:center}
.fest>div{height:100%;border:.4mm solid #a8231c;padding:0 9mm 8mm;display:flex;flex-direction:column;justify-content:center}
.fest .eye{margin:0 auto 8mm;background:#a8231c;stroke:#f6cf6b}
.fest h1{font-family:B;font-weight:400;color:#a8231c;letter-spacing:.02em;text-indent:0;font-size:58pt;line-height:1.2}
.fest p{font-family:B;word-break:keep-all}
.fest .days{display:flex;gap:2mm;margin:15mm 0}
.fest .days div{flex:1;border:.5mm solid #a8231c;border-radius:2mm;overflow:hidden}
.fest .days small,.fest .days b,.fest .days i{display:block;font-family:B;font-style:normal;font-weight:400;line-height:1.1}
.fest .days small{height:6mm;padding-top:1.6mm;font-size:9.5pt}
.fest .days b{font-size:34pt;padding:1mm 0}
.fest .days i{height:22mm;line-height:21.4mm;font-size:23pt;border-top:.5mm solid #a8231c}
.fest .days .shut{background:#a8231c;color:#fff3dc}
.fest .red small,.fest .red b{color:#c0392b}
.fest .foot{left:0;right:4mm;bottom:3mm;font-family:P}
.policy{word-break:keep-all}
.policy td{padding:2.6mm 3.4mm;line-height:1.6;font-size:10.2pt}
.policy th{text-align:left;padding:2.6mm 2.8mm;line-height:1.5;font-size:10pt}
.policy td p+p{margin-top:1.2mm}
.policy td .write+p{margin-top:2.4mm}
.policy .write{display:flex;align-items:flex-end;height:10mm;gap:1.8mm;white-space:nowrap}
.policy .write:first-child{height:8mm}
.policy .write i{flex:1;border-bottom:.25mm solid #444}
.policy .write i[style]{flex:none}
`;

const rows = (n, cells, h) => Array.from({ length: n }, () => `<tr style="height:${h}mm">${'<td></td>'.repeat(cells)}</tr>`).join('');
const cols = list => `<colgroup>${list.map(w => `<col style="width:${w}mm">`).join('')}</colgroup>`;

// 거래명세서: 한 장에 두 부. 위는 받는 쪽, 아래는 보내는 쪽이 갖는다.
function delivery() {
  const half = (cls, who) => `<section class="${cls}" style="height:134.4mm">
<div style="display:flex;align-items:flex-end;justify-content:space-between;height:10mm;padding-bottom:1.6mm"><span style="width:46mm;color:#444">날짜 <span style="letter-spacing:.02em">&emsp;&emsp;&emsp;년&emsp;&emsp;&ensp;월&emsp;&emsp;&ensp;일</span></span><h1>거래명세서</h1><span style="width:46mm;text-align:right;color:var(--c);font-weight:700;font-size:9pt">${who}</span></div>
<table>${cols([7, 18, 67, 7, 18, 67])}
<tr style="height:6.4mm"><th rowspan="4" class="side">받는 곳</th><th>등록번호</th><td></td><th rowspan="4" class="side">보내는 곳</th><th>등록번호</th><td${own('bizno')}></td></tr>
<tr style="height:6.4mm"><th>상호, 담당자</th><td class="r hint">귀하</td><th>상호, 대표자</th><td class="r hint"${own('name owner', { pt: 9.6, keep: 1 })}>(인)</td></tr>
<tr style="height:6.4mm"><th>전화</th><td></td><th>전화</th><td${own('tel')}></td></tr>
<tr style="height:13mm"><th>주소</th><td></td><th>주소</th><td${own('addr')}></td></tr>
</table>
<div class="gap"></div>
<table>${cols([62, 26, 17, 26, 30, 23])}
<tr style="height:5.6mm"><th>품목</th><th>규격</th><th>수량</th><th>단가</th><th>공급가액</th><th>세액</th></tr>
${rows(9, 6, 6.7)}
<tr style="height:6.7mm"><th colspan="4">공급가액과 세액</th><td></td><td></td></tr>
</table>
<div class="gap"></div>
<table>${cols([21, 25, 21, 25, 21, 25, 21, 25])}
<tr style="height:7.4mm"><th>이전 잔액</th><td></td><th>이번 합계</th><td></td><th>이번 입금</th><td></td><th>내실 금액</th><td></td></tr>
<tr style="height:7.4mm"><th>메모</th><td colspan="3"></td><th>받은 사람</th><td colspan="3" class="r hint">(서명)&emsp;&emsp;&ensp;월&emsp;&emsp;&ensp;일</td></tr>
</table>
</section>`;
  return `<div class="page" style="padding-top:9mm">${half('', '받는 곳 보관용')}
<div style="height:8mm;display:flex;align-items:center;gap:3mm;color:#8a8a8a;font-size:7.6pt"><i style="flex:1;border-top:.25mm dashed #9a9a9a"></i>자르는 곳<i style="flex:1;border-top:.25mm dashed #9a9a9a"></i></div>
${half('red', '보내는 곳 보관용')}
<p class="foot" style="bottom:5mm">too-liz.com</p></div>`;
}

function quote() {
  return `<div class="page">
<h1 style="font-size:26pt;letter-spacing:.7em;text-indent:.7em;margin-bottom:6mm">견적서</h1>
<table>${cols([22, 65, 7, 22, 68])}
<tr style="height:8mm"><th>받는 곳</th><td class="r hint">귀하</td><th rowspan="5" class="side">보내는 곳</th><th>등록번호</th><td${own('bizno')}></td></tr>
<tr style="height:8mm"><th>담당자</th><td></td><th>상호</th><td${own('name')}></td></tr>
<tr style="height:8mm"><th>건명</th><td></td><th>대표자</th><td class="r hint"${own('owner', { pt: 9.6, keep: 1 })}>(인)</td></tr>
<tr style="height:13mm"><th>견적 날짜</th><td class="hint">&emsp;&emsp;&emsp;&ensp;년&emsp;&emsp;&ensp;월&emsp;&emsp;&ensp;일</td><th>주소</th><td${own('addr')}></td></tr>
<tr style="height:8mm"><th>유효 기간</th><td class="hint">&emsp;&emsp;&emsp;&ensp;년&emsp;&emsp;&ensp;월&emsp;&emsp;&ensp;일까지</td><th>전화</th><td${own('tel')}></td></tr>
</table>
<div class="gap" style="height:3mm"></div>
<table>${cols([22, 102, 60])}
<tr style="height:11mm"><th style="font-size:10.5pt">합계 금액</th><td>일금<span style="float:right">원</span></td><td>₩<span style="float:right" class="hint">부가세까지 더한 값</span></td></tr>
</table>
<div class="gap" style="height:3mm"></div>
<table>${cols([62, 28, 16, 25, 30, 23])}
<tr style="height:7mm"><th>품목</th><th>규격</th><th>수량</th><th>단가</th><th>공급가액</th><th>세액</th></tr>
${rows(15, 6, 8)}
<tr style="height:8mm"><th colspan="4">공급가액과 세액</th><td></td><td></td></tr>
<tr style="height:8.6mm"><th colspan="4" style="font-size:10.5pt">합계</th><td colspan="2"></td></tr>
</table>
<div class="gap" style="height:3mm"></div>
<table>${cols([30, 154])}
<tr style="height:8.6mm"><th>돈을 받는 날</th><td class="hint">계약할 때&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;원,&emsp;끝난 날&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;원</td></tr>
<tr style="height:8.6mm"><th>따로 받는 비용</th><td></td></tr>
<tr style="height:8.6mm"><th>입금 계좌</th><td></td></tr>
<tr style="height:15mm"><th>메모</th><td></td></tr>
</table>
<p class="foot">too-liz.com</p></div>`;
}

function work() {
  return `<div class="page">
<h1 style="font-size:24pt;letter-spacing:.4em;text-indent:.4em;margin-bottom:6mm">작업확인서</h1>
<table>${cols([24, 68, 24, 68])}
<tr style="height:9.6mm"><th>작업한 업체</th><td${own('name')}></td><th>전화</th><td${own('tel')}></td></tr>
<tr style="height:9.6mm"><th>작업한 사람</th><td></td><th>작업한 날</th><td class="hint">&emsp;&emsp;&emsp;&ensp;년&emsp;&emsp;&ensp;월&emsp;&emsp;&ensp;일</td></tr>
<tr style="height:9.6mm"><th>고객</th><td></td><th>전화</th><td></td></tr>
<tr style="height:9.6mm"><th>작업한 곳</th><td colspan="3"></td></tr>
</table>
<div class="gap" style="height:3.4mm"></div>
<table>${cols([24, 122, 38])}
<tr style="height:7mm"><th></th><th>한 일</th><th>금액(원)</th></tr>
${['처음 견적', '', '', '추가 작업 1', '추가 작업 2', '추가 작업 3', '추가 작업 4'].map((name, i) => (i === 1 || i === 2 ? '<tr style="height:10.4mm"><td></td><td></td></tr>' : `<tr style="height:10.4mm"><th${i ? '' : ' rowspan="3"'}>${name}</th><td></td><td></td></tr>`)).join('\n')}
<tr style="height:10.4mm"><th>부가세</th><td class="hint">위 금액에 들어 있으면 "포함", 아니면 부가세 금액을 적습니다</td><td></td></tr>
<tr style="height:10.4mm"><th>합계</th><td class="hint">부가세까지 더한 값</td><td></td></tr>
<tr style="height:10.4mm"><th>미리 받은 돈</th><td class="hint">받은 날과 방법</td><td></td></tr>
<tr style="height:10.4mm"><th style="font-size:10pt">남은 돈</th><td class="hint">언제까지, 어떻게</td><td></td></tr>
</table>
<div class="gap" style="height:3.4mm"></div>
<table>${cols([24, 160])}
<tr style="height:10.4mm"><th>쓴 부품</th><td></td></tr>
<tr style="height:10.4mm"><th>사진</th><td class="hint">작업 전&emsp;&emsp;&emsp;장,&emsp;작업 후&emsp;&emsp;&emsp;장</td></tr>
<tr style="height:24mm"><th>남길 말</th><td></td></tr>
</table>
<div style="margin-top:8mm;text-align:center;font-size:11.5pt;font-weight:700">위 작업이 끝난 것을 확인했습니다.</div>
<div style="margin-top:4mm;text-align:center;color:#444">&emsp;&emsp;&emsp;&emsp;년&emsp;&emsp;&emsp;월&emsp;&emsp;&emsp;일</div>
<div style="margin-top:6mm;display:flex;gap:8mm">
<div style="flex:1;border-bottom:.3mm solid #444;height:16mm;display:flex;align-items:flex-end;justify-content:space-between;padding:0 1mm 1.6mm"><b style="color:var(--c)">고객</b><span class="hint">(서명)</span></div>
<div style="flex:1;border-bottom:.3mm solid #444;height:16mm;display:flex;align-items:flex-end;justify-content:space-between;padding:0 1mm 1.6mm"><b style="color:var(--c)">작업한 사람</b><span class="hint">(서명)</span></div>
</div>
<p class="foot">too-liz.com</p></div>`;
}

// 납품확인서, 인수증, 물품수령증: 제목만 다른 세 쪽. 거래명세서처럼 한 장에 두 부다. 값을 적는 칸은 없다
function receipt(title) {
  const wide = title.length > 4 ? '.32em' : '.9em';
  const half = (cls, who) => `<section class="${cls}" style="height:134.4mm">
<div style="display:flex;align-items:flex-end;justify-content:space-between;height:10mm;padding-bottom:1.6mm"><span style="width:62mm;color:#444;white-space:nowrap">날짜&emsp;&emsp;&emsp;&ensp;년&emsp;&emsp;월&emsp;&emsp;일&emsp;&emsp;시&emsp;&emsp;분</span><h1 style="letter-spacing:${wide};text-indent:${wide};white-space:nowrap">${title}</h1><span style="width:62mm;text-align:right;color:var(--c);font-weight:700;font-size:9pt">${who}</span></div>
<table>${cols([7, 18, 67, 7, 20, 65])}
<tr style="height:6.4mm"><th rowspan="4" class="side">받는 곳</th><th>상호</th><td class="r hint">귀하</td><th rowspan="4" class="side">보내는 곳</th><th>상호</th><td class="r hint"${own('name', { pt: 9.6, keep: 1 })}>(인)</td></tr>
<tr style="height:6.4mm"><th>전화</th><td></td><th>등록번호</th><td${own('bizno')}></td></tr>
<tr style="height:6.4mm"><th rowspan="2">장소</th><td rowspan="2"></td><th>전화</th><td${own('tel')}></td></tr>
<tr style="height:6.4mm"><th>건넨 사람</th><td></td></tr>
</table>
<div class="gap"></div>
<table>${cols([62, 34, 20, 16, 52])}
<tr style="height:5.6mm"><th>품명</th><th>규격</th><th>수량</th><th>단위</th><th>비고</th></tr>
${rows(9, 5, 6.1)}
</table>
<div class="gap"></div>
<table>${cols([21, 58, 13, 42, 50])}
<tr style="height:7mm"><th>받은 상태</th><td colspan="4"><span style="display:flex;gap:9mm;padding-left:1mm">${['모두 맞음', '모자라거나 흠 있음', '겉만 보고 받음'].map(s => `<span><i class="box"></i>${s}</span>`).join('')}</span></td></tr>
<tr style="height:9.6mm"><th>설명</th><td colspan="4" class="r hint" style="vertical-align:bottom;padding-bottom:.6mm;font-size:7.6pt">모자라거나 흠 있는 것, 어떻게 하기로 했는지</td></tr>
<tr style="height:6mm"><td colspan="5" class="c" style="font-weight:700">위 물건을 위에 적은 상태로 받았습니다.</td></tr>
<tr style="height:11mm"><th>받은 사람</th><td class="r hint" style="vertical-align:bottom;padding-bottom:1mm">이름, 직책</td><th>전화</th><td></td><td class="r hint" style="vertical-align:bottom;padding-bottom:1mm">(서명)</td></tr>
</table>
</section>`;
  return `<div class="page" style="padding-top:9mm">${half('', '받는 곳 보관용')}
<div style="height:8mm;display:flex;align-items:center;gap:3mm;color:#8a8a8a;font-size:7.6pt"><i style="flex:1;border-top:.25mm dashed #9a9a9a"></i>자르는 곳<i style="flex:1;border-top:.25mm dashed #9a9a9a"></i></div>
${half('red', '보내는 곳 보관용')}
<p class="foot" style="bottom:5mm">too-liz.com</p></div>`;
}

// 지출결의서: 첫 쪽은 결의서, 둘째 쪽은 영수증을 붙이는 종이
function expense() {
  const day = '&emsp;&emsp;&emsp;&ensp;년&emsp;&emsp;&ensp;월&emsp;&emsp;&ensp;일';
  const slip = '<div style="border:.28mm dashed var(--c);height:122mm;position:relative"><span style="position:absolute;left:2mm;top:1.6mm;color:var(--c);font-weight:700">번호</span><i style="position:absolute;left:12mm;top:6.4mm;width:18mm;border-top:.25mm solid #444"></i></div>';
  return `<div class="page">
<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:5mm"><div><div class="hint"${own('name', { pt: 13, low: 3, wide: 87 })} style="margin-bottom:9mm">회사 이름</div><h1 style="font-size:25pt;letter-spacing:.24em;text-indent:0">지출결의서</h1></div>
<table style="width:94mm">${cols([8, 21.5, 21.5, 21.5, 21.5])}<tr style="height:6.6mm"><th rowspan="2" class="side">결재</th><td></td><td></td><td></td><td></td></tr><tr style="height:17mm"><td></td><td></td><td></td><td></td></tr></table></div>
<table>${cols([20, 86, 20, 58])}
<tr style="height:9mm"><th>날짜</th><td class="hint">${day}</td><th>부서</th><td></td></tr>
<tr style="height:9mm"><th>제목</th><td></td><th>이름</th><td class="r hint">(인)</td></tr>
</table>
<div class="gap" style="height:3mm"></div>
<table>${cols([20, 106, 58])}
<tr style="height:10.6mm"><th style="font-size:10.5pt">금액</th><td>일금<span style="float:right">원정</span></td><td>₩<span style="float:right" class="hint">아래의 합계와 같게</span></td></tr>
</table>
<div class="gap" style="height:3mm"></div>
<table>${cols([10, 18, 42, 54, 22, 28, 10])}
<tr style="height:7mm"><th>번호</th><th>쓴 날</th><th>쓴 곳</th><th>내용</th><th>결제</th><th>금액(원)</th><th style="font-size:7.6pt">영수증</th></tr>
${Array.from({ length: 16 }, (_, i) => `<tr style="height:8mm"><td class="c">${i + 1}</td>${'<td></td>'.repeat(6)}</tr>`).join('')}
</table>
<p class="hint" style="margin:1.4mm 0 3mm">결제에는 개인카드, 개인현금, 회사카드처럼 누구 돈으로 냈는지 적습니다. 금액은 부가세까지 낸 돈입니다.</p>
<table>${cols([20, 82, 36, 46])}
<tr style="height:8mm"><th rowspan="2">받을 계좌</th><td rowspan="2"></td><th>합계</th><td></td></tr>
<tr style="height:8mm"><th>회사 돈으로 낸 것</th><td></td></tr>
<tr style="height:8mm"><th rowspan="2">메모</th><td rowspan="2"></td><th>미리 받은 돈</th><td></td></tr>
<tr style="height:9mm"><th style="font-size:10pt">돌려받을 돈</th><td></td></tr>
</table>
<div style="margin-top:7mm;text-align:center;font-size:11.5pt;font-weight:700">위와 같이 지출했으니 확인해 주시기 바랍니다.</div>
<p class="foot">too-liz.com</p></div>
<div class="page">
<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:2.6mm"><h1 style="font-size:16pt;letter-spacing:.08em;text-indent:0">영수증 붙이는 곳</h1><span style="color:#444">이름&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;&emsp;날짜${day}</span></div>
<p class="hint" style="margin-bottom:3mm">번호에는 지출결의서의 몇 번째 줄인지 적습니다. 영수증이 길면 위쪽만 붙이고 접으세요. 글자 위에는 풀이나 테이프가 닿지 않게 하세요.</p>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:4mm">${slip.repeat(4)}</div>
<p class="foot">too-liz.com</p></div>`;
}

// 근무표: 첫 쪽은 주간, 그다음은 요일과 공휴일을 찍은 열두 달, 마지막은 날짜만 찍은 월간. 해가 바뀌면 YEAR 를 고쳐 다시 만든다
const YEAR = 2027;
const NAMES = '일월화수목금토';
const line = (mm, mark = '') => `<i${mark} style="display:inline-block;width:${mm}mm;border-bottom:.25mm solid #444"></i>`;
const wide = (title, shop, body) => `<div class="page wide"><div class="top"><h1>${title}</h1><span style="color:#444">${shop}</span></div>${body}<p class="foot" style="left:12mm;right:12mm;bottom:5mm">too-liz.com</p></div>`;
// 칸에 적을 말과 그 시간을 먼저 정하는 자리
function legend(n, word) {
  return `<table style="margin-bottom:3mm">${cols([27, ...Array.from({ length: n }, () => 246 / n)])}
<tr style="height:7mm"><th>${word}</th>${'<td></td>'.repeat(n)}</tr>
<tr style="height:7mm"><th>시작~끝, 쉬는 시간</th>${'<td></td>'.repeat(n)}</tr></table>`;
}
const news = (mm, more = '') => `<table style="margin-top:3mm">${cols([27, 246])}<tr style="height:${mm}mm"><th>알릴 말</th><td>${more}</td></tr></table>`;

function month(n) {
  const days = n ? new Date(YEAR, n, 0).getDate() : 31;
  const list = Array.from({ length: days }, (_, i) => {
    const at = n ? new Date(YEAR, n - 1, i + 1).getDay() : -1;
    const name = n && HOLIDAYS[`${YEAR}-${String(n).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`];
    return { date: i + 1, at, name, look: at === 0 || name ? ' class="off"' : at === 6 ? ' class="sat"' : '' };
  });
  const named = list.filter(day => day.name).map(day => `${day.date}일(${NAMES[day.at]}) ${day.name}`).join(', ');
  return wide(n ? `${YEAR}년 ${n}월 근무표` : `${line(20)}년 ${line(12)}월 근무표`, `가게 ${line(48, own('name'))}`, `${legend(6, '칸에 적을 말')}
<table>${cols([27, ...list.map(() => 232 / days), 14])}
<tr style="height:6mm"><th rowspan="2">이름</th>${list.map(day => `<th${day.look}>${day.date}</th>`).join('')}<th rowspan="2" style="font-size:8pt">시간</th></tr>
<tr style="height:6mm">${list.map(day => `<th${day.look}>${NAMES[day.at] ?? ''}</th>`).join('')}</tr>
${Array.from({ length: 12 }, () => `<tr style="height:10.3mm"><td></td>${list.map(day => `<td${day.look}></td>`).join('')}<td></td></tr>`).join('')}
</table>${news(12, named ? `<span class="hint">${named}</span>` : '')}`);
}
function schedule() {
  return wide('근무표', `가게 ${line(48, own('name'))}`, `<p style="margin:-1mm 0 3mm;font-size:11pt">${line(12)} 월 ${line(12)} 일부터 ${line(12)} 월 ${line(12)} 일까지</p>${legend(4, '근무 이름')}
<table>${cols([27, ...Array.from({ length: 7 }, () => 32.5), 18.5])}
<tr style="height:9mm"><th>이름</th>${[...'월화수목금토일'].map(day => `<th${{ 토: ' class="sat"', 일: ' class="off"' }[day] ?? ''}>${day}</th>`).join('')}<th>주 시간</th></tr>
${Array.from({ length: 11 }, () => `<tr style="height:11.4mm"><td></td>${'<td></td>'.repeat(5)}<td class="sat"></td><td class="off"></td><td></td></tr>`).join('')}
</table>${news(12)}`) + Array.from({ length: 12 }, (_, i) => month(i + 1)).join('') + month(0);
}

// 예약 주문서: 한 장에 주문 두 건. 왼쪽은 가게에 두고, 오른쪽은 떼어서 손님에게 준다
const pick = (...list) => list.map(word => `<span style="margin-right:4.2mm;white-space:nowrap"><i class="box"></i>${word}</span>`).join('');
const low = (mm, text = '', mark = '') => `<td class="hint"${mark} style="height:${mm}mm;vertical-align:bottom;padding-bottom:.8mm;font-size:7.8pt">${text}</td>`;
const when = '<b style="font-size:11.5pt;white-space:nowrap">&emsp;&emsp;&ensp;월&emsp;&emsp;&ensp;일&emsp;&emsp;요일</b>';
const at = `<span style="white-space:nowrap">${pick('오전', '오후').replace(/4\.2mm/g, '2mm')}&emsp;&emsp;시&emsp;&emsp;분</span>`;
const person = (word, mm) => `<tr style="height:${mm}mm"><th>${word}</th><td class="r hint" style="font-size:7.8pt">이름</td><th>전화</th><td></td></tr>`;
function money(word = '합계') {
  return `<table>${cols([17, 26, 17, 27, 17, 26])}
<tr style="height:9.4mm"><th>${word}</th><td class="r hint">원</td><th>받은 돈</th><td class="r hint">원</td><th style="font-size:10pt">남은 돈</th><td class="r hint">원</td></tr>
<tr style="height:6.2mm"><th style="font-size:8pt">돈 받은 방법</th><td colspan="5">${pick('현금', '카드', '계좌이체')}</td></tr></table>`;
}

function slip(title, body, stub, last = '찾으러 오실 때 보여 주세요.') {
  const half = `<section style="height:134.4mm;display:flex;justify-content:space-between">
<div style="width:130mm">
<div style="display:flex;align-items:flex-end;justify-content:space-between;height:9mm;padding-bottom:1.4mm"><h1 style="font-size:17pt;letter-spacing:.2em;text-indent:0;white-space:nowrap">${title}</h1><span style="color:#444;font-size:8.6pt;white-space:nowrap">주문한 날&emsp;&emsp;월&emsp;&emsp;일&emsp;&emsp;받은 사람&emsp;&emsp;&emsp;&emsp;&emsp;</span></div>
${body}</div>
<i style="width:0;border-left:.25mm dashed #9a9a9a"></i>
<div class="red" style="width:46mm">
<div style="display:flex;align-items:flex-end;justify-content:space-between;height:9mm;padding-bottom:1.4mm"><b style="font-size:12.5pt;color:var(--c)">주문 확인</b><span style="color:var(--c);font-weight:700;font-size:8.6pt">손님용</span></div>
<table>${cols([14.5, 31.5])}
<tr style="height:11.4mm"><th>${stub}</th><td class="r" style="white-space:nowrap">월&emsp;&emsp;&ensp;일&emsp;&emsp;요일</td></tr>
<tr style="height:8.4mm"><th>시각</th><td><span style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:7.2pt;line-height:1.3">오전<br>오후</span><span>시&emsp;&emsp;&ensp;분</span></span></td></tr>
<tr style="height:8.4mm"><th>이름</th><td class="r hint">님</td></tr>
<tr style="height:43mm"><th>주문<br>내용</th><td></td></tr>
<tr style="height:7.8mm"><th>합계</th><td class="r hint">원</td></tr>
<tr style="height:7.8mm"><th>받은 돈</th><td class="r hint">원</td></tr>
<tr style="height:9.4mm"><th>남은 돈</th><td class="r hint">원</td></tr>
<tr style="height:21mm"><th>가게</th>${low(21, '이름과 전화, 또는 도장', own('all', { pt: 9.6 }))}</tr>
</table>
<p style="margin-top:1.4mm;font-size:7.8pt;color:#444;text-align:center">${last}</p>
</div></section>`;
  return `<div class="page" style="padding-top:9mm">${half}
<div style="height:8mm;display:flex;align-items:center;gap:3mm;color:#8a8a8a;font-size:7.6pt"><i style="flex:1;border-top:.25mm dashed #9a9a9a"></i>자르는 곳<i style="flex:1;border-top:.25mm dashed #9a9a9a"></i></div>
${half}
<p class="foot" style="bottom:5mm">too-liz.com</p></div>`;
}

function riceCake() {
  return slip('주문서', `<table>${cols([20, 47, 13, 50])}
<tr style="height:11.4mm"><th style="font-size:10.5pt">찾는 날</th><td colspan="3"><span style="display:flex;justify-content:space-between;align-items:center">${when}${at}</span></td></tr>
${person('손님', 8.4)}
<tr style="height:8.4mm"><th>받는 방법</th><td colspan="3">${pick('찾아가심', '배달')}</td></tr>
<tr style="height:8.4mm"><th>배달할 곳</th><td colspan="3"></td></tr>
</table><div class="gap"></div>
<table>${cols([44, 16, 26, 19, 25])}
<tr style="height:5.6mm"><th>품목</th><th>수량</th><th>단위</th><th>하나 값</th><th>금액</th></tr>
${Array.from({ length: 6 }, () => '<tr style="height:7.4mm"><td></td><td></td><td class="c hint" style="letter-spacing:.02em">되&ensp; 말&ensp; kg&ensp; 개</td><td></td><td></td></tr>').join('')}
</table><div class="gap"></div>
<table>${cols([20, 110])}
<tr style="height:15.4mm"><th>부탁한 말</th><td style="vertical-align:top;padding-top:1.4mm">${pick('썰어서', '통째로', '낱개 포장', '고물 따로')}</td></tr>
</table><div class="gap"></div>${money()}`, '찾는 날');
}

function cake() {
  return slip('케이크 주문서', `<table>${cols([20, 47, 13, 50])}
<tr style="height:11.4mm"><th style="font-size:10.5pt">찾는 날</th><td colspan="3"><span style="display:flex;justify-content:space-between;align-items:center">${when}${at}</span></td></tr>
${person('손님', 8.4)}
<tr style="height:8.4mm"><th>받는 방법</th><td colspan="3">${pick('찾아가심', '배달')}<span class="hint">배달할 곳</span></td></tr>
</table><div class="gap"></div>
<table>${cols([20, 110])}
<tr><th>종류와 맛</th>${low(8.4)}</tr>
<tr style="height:7.6mm"><th>크기</th><td>${pick('도시락', '1호', '2호', '3호', '')}</td></tr>
<tr><th>쓸 글</th>${low(14, '띄어쓰기와 부호까지 그대로 적고, 손님에게 읽어 드리세요')}</tr>
<tr><th>색과 그림</th>${low(29, '참고 사진은 문자로 받아 두세요')}</tr>
<tr style="height:7.6mm"><th>초</th><td>긴 초&emsp;&emsp;&ensp;개&emsp;짧은 초&emsp;&emsp;&ensp;개&emsp;숫자 초&emsp;&emsp;&emsp;&emsp;${pick('폭죽')}</td></tr>
<tr><th>뺄 것</th>${low(8, '알레르기가 있거나 못 드시는 재료')}</tr>
</table><div class="gap"></div>${money()}`, '찾는 날');
}

function flower() {
  return slip('꽃 주문서', `<table>${cols([20, 47, 13, 50])}
<tr style="height:11.4mm"><th style="font-size:10.5pt">받는 날</th><td colspan="3"><span style="display:flex;justify-content:space-between;align-items:center">${when}${at}</span></td></tr>
${person('주문한 분', 8)}
<tr style="height:7.4mm"><th>받는 방법</th><td colspan="3">${pick('찾아가심', '배달')}</td></tr>
${person('받는 분', 8)}
<tr style="height:10.6mm"><th>배달할 곳</th><td colspan="3"></td></tr>
</table><div class="gap"></div>
<table>${cols([20, 110])}
<tr style="height:7.6mm"><th>종류</th><td style="font-size:9pt">${pick('꽃다발', '바구니', '화분', '축하 화환', '근조 화환').replace(/4\.2mm/g, '2.4mm')}</td></tr>
<tr><th>꽃과 색</th>${low(13, '넣을 꽃, 분위기, 빼 달라는 꽃')}</tr>
<tr><th>쓸 글</th>${low(12.4, '리본이나 카드에 쓸 말')}</tr>
<tr><th>보내는 이름</th>${low(9.6, '회사와 직함까지')}</tr>
<tr style="height:7.2mm"><th>보내는 분</th><td>${pick('받는 분께 알려도 됨', '알리지 않기')}</td></tr>
<tr style="height:7.6mm"><th>배달 마침</th><td class="hint">&emsp;&emsp;&ensp;시&emsp;&emsp;&ensp;분&emsp;&emsp;받은 사람</td></tr>
</table><div class="gap"></div>${money()}`, '받는 날', '바꿀 것이 있으면 전화해 주세요.');
}

// 하루치 예약 장부: 그날 주문을 시각 순서로 옮겨 적고, 만들 것을 더한다
function dayList() {
  return `<div class="page">
<div style="display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:3.4mm"><h1 style="font-size:21pt;letter-spacing:.16em;text-indent:0">예약 장부</h1><b style="font-size:12.5pt">&emsp;&emsp;&emsp;월&emsp;&emsp;&emsp;일&emsp;&emsp;&emsp;요일</b><span style="color:#444">가게 ${line(34, own('name'))}</span></div>
<table>${cols([20, 42, 62, 28, 22, 10])}
<tr style="height:6.6mm"><th>시각</th><th>손님과 전화</th><th>품목과 수량</th><th>부탁한 말</th><th>남은 돈</th><th>드림</th></tr>
${Array.from({ length: 18 }, () => '<tr style="height:11.2mm"><td></td><td></td><td></td><td></td><td></td><td class="c"><i class="box" style="margin:0"></i></td></tr>').join('')}
</table>
<div class="gap" style="height:3.4mm"></div>
<table>${cols([20, ...Array.from({ length: 4 }, () => [27, 14]).flat()])}
<tr style="height:6.4mm"><th rowspan="5" style="font-size:10pt">만들 것</th>${'<th>품목</th><th>수량</th>'.repeat(4)}</tr>
${Array.from({ length: 4 }, () => `<tr style="height:8mm">${'<td></td>'.repeat(8)}</tr>`).join('')}
</table>
<p class="foot">too-liz.com</p></div>`;
}

// 마감 정산표: 한 장에 이틀치. 왼쪽에서 금고의 돈을 세고, 오른쪽에서 매출을 적어 맞춘다
const cell = (mm, label, text = '원', more = '') => `<tr style="height:${mm}mm"><th${more}>${label}</th><td class="r hint">${text}</td></tr>`;
function tillDay() {
  const half = `<section style="height:134.4mm">
<div style="display:flex;align-items:flex-end;justify-content:space-between;height:10mm;padding-bottom:1.8mm"><h1 style="font-size:18pt;letter-spacing:.16em;text-indent:0;white-space:nowrap">마감 정산표</h1><b style="font-size:11.5pt">&emsp;&emsp;&ensp;월&emsp;&emsp;&ensp;일&emsp;&emsp;&ensp;요일</b><span style="color:#444">마감한 사람 ${line(30)}</span></div>
<div style="display:flex;justify-content:space-between">
<table style="width:84mm">${cols([22, 24, 38])}
<tr style="height:6.4mm"><th>금고의 돈</th><th>몇 장, 몇 개</th><th>금액</th></tr>
${COINS.map(won => `<tr style="height:7.6mm"><th>${coinName(won)}</th><td class="r hint">${unitOf(won)}</td><td class="r hint">원</td></tr>`).join('')}
<tr style="height:7.6mm"><th>수표</th><td class="r hint">장</td><td class="r hint">원</td></tr>
<tr style="height:9.4mm"><th colspan="2" style="font-size:10pt">금고에 있는 돈</th><td class="r hint">원</td></tr></table>
<div style="width:96mm"><table>${cols([40, 56])}
<tr style="height:6.4mm"><th>오늘 판 돈</th><th>금액</th></tr>
${['현금', '카드', '계좌이체', '', ''].map(name => (name ? cell(6.4, name) : '<tr style="height:6.4mm"><td></td><td class="r hint">원</td></tr>')).join('')}
${cell(7.4, '매출 합계', '원', ' style="font-size:10pt"')}</table><div class="gap"></div>
<table>${cols([40, 56])}
${cell(6.9, '처음 있던 돈')}${cell(6.9, '+ 현금으로 판 돈')}${cell(6.9, '+ 넣은 돈')}${cell(6.9, '− 꺼내 쓴 돈')}
${cell(8.8, '있어야 할 돈', '원', ' style="font-size:10pt"')}</table></div>
</div><div class="gap"></div>
<table>${cols([22, 70, 22, 70])}
<tr style="height:8.6mm"><th style="font-size:10pt">차이</th><td><span style="display:flex;justify-content:space-between"><span>${pick('맞음', '모자람', '남음').replace(/4\.2mm/g, '3mm')}</span><span class="hint">원</span></span></td><th>까닭</th><td></td></tr>
<tr style="height:8.6mm"><th>꺼내 쓴 것</th><td colspan="3" class="r hint" style="font-size:7.8pt">무엇을 샀는지, 얼마인지</td></tr>
<tr style="height:8.6mm"><th>내일 쓸 돈</th><td class="r hint">원</td><th>뺀 돈</th><td class="r hint">원</td></tr>
<tr style="height:9.4mm"><th>메모</th><td colspan="3"></td></tr>
</table></section>`;
  return `<div class="page" style="padding-top:9mm">${half}
<div style="height:8mm;display:flex;align-items:center;gap:3mm;color:#8a8a8a;font-size:7.6pt"><i style="flex:1;border-top:.25mm dashed #9a9a9a"></i>자르는 곳<i style="flex:1;border-top:.25mm dashed #9a9a9a"></i></div>
${half}
<p class="foot" style="bottom:5mm">too-liz.com</p></div>`;
}

// 시재 점검표: 한 장에 네 번. 근무를 바꿀 때마다 옆 칸으로 넘어가며 센다
function tillShift() {
  const four = make => Array.from({ length: 4 }, () => make).join('');
  const one = (mm, label, text = '원', big = false) => `<tr style="height:${mm}mm"><th${big ? ' style="font-size:10pt"' : ''}>${label}</th>${four(`<td colspan="2" class="go r hint">${text}</td>`)}</tr>`;
  return `<div class="page">
<div style="display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:4mm"><h1 style="font-size:22pt;letter-spacing:.2em;text-indent:0">시재 점검표</h1><span style="color:#444">가게 ${line(50, own('name'))}</span></div>
<table>${cols([28, ...Array.from({ length: 4 }, () => [14, 25]).flat()])}
<tr style="height:8.6mm"><th>날짜</th>${four('<td colspan="2" class="go c hint" style="white-space:nowrap">&emsp;&emsp;월&emsp;&emsp;&ensp;일</td>')}</tr>
<tr style="height:8.6mm"><th>시각</th>${four('<td colspan="2" class="go c hint" style="white-space:nowrap">&emsp;&emsp;시&emsp;&emsp;&ensp;분</td>')}</tr>
<tr style="height:6.4mm"><th>금고의 돈</th>${four('<th class="go">개수</th><th>금액(원)</th>')}</tr>
${[...COINS.map(coinName), '수표'].map(name => `<tr style="height:10.2mm"><th>${name}</th>${four('<td class="go"></td><td></td>')}</tr>`).join('')}
${one(11, '금고에 있는 돈', '원', true)}
</table>
<div class="gap" style="height:3.4mm"></div>
<table>${cols([28, ...Array.from({ length: 4 }, () => [14, 25]).flat()])}
${one(10.2, '처음 있던 돈')}${one(10.2, '+ 현금으로 판 돈')}${one(10.2, '+ 넣은 돈')}${one(10.2, '− 꺼내 쓴 돈')}${one(11, '있어야 할 돈', '원', true)}
</table>
<div class="gap" style="height:3.4mm"></div>
<table>${cols([28, ...Array.from({ length: 4 }, () => 39)])}
<tr style="height:13mm"><th style="font-size:10pt">차이</th>${four(`<td class="go" style="font-size:8.6pt;line-height:1.5"><span style="white-space:nowrap">${pick('모자람', '남음').replace(/4\.2mm/g, '2mm')}</span><br><span class="hint" style="display:block;text-align:right">원</span></td>`)}</tr>
<tr style="height:19mm"><th>까닭</th>${four('<td class="go"></td>')}</tr>
<tr style="height:10.6mm"><th>센 사람</th>${four('<td class="go r hint">(서명)</td>')}</tr>
<tr style="height:10.6mm"><th>넘겨받은 사람</th>${four('<td class="go r hint">(서명)</td>')}</tr>
</table>
<p class="hint" style="margin-top:2.6mm">근무를 이어받으면 앞 칸의 '금고에 있는 돈'을 '처음 있던 돈'에 옮겨 적습니다.</p>
<p class="foot">too-liz.com</p></div>`;
}

// 마감 장부: 한 달을 하루 한 줄로. 빈 제목에는 배달앱이나 상품권처럼 그 가게가 쓰는 것을 적는다
function tillMonth() {
  return `<div class="page">
<div style="display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:4mm"><h1 style="font-size:21pt;letter-spacing:.2em;text-indent:0">마감 장부</h1><b style="font-size:12.5pt">${line(20)} 년 ${line(12)} 월</b><span style="color:#444">가게 ${line(38, own('name'))}</span></div>
<table>${cols([10, 10, 24, 26, 23, 23, 27, 18, 23])}
<tr style="height:8mm"><th>일</th><th>요일</th><th>현금</th><th>카드</th><th>계좌이체</th><td></td><th>매출 합계</th><th style="font-size:7.8pt;line-height:1.2">모자란 돈<br>남은 돈</th><th>뺀 돈</th></tr>
${Array.from({ length: 31 }, (_, i) => `<tr style="height:7.6mm"><th>${i + 1}</th>${'<td></td>'.repeat(8)}</tr>`).join('')}
<tr style="height:9.6mm"><th colspan="2" style="font-size:10pt">합계</th>${'<td></td>'.repeat(7)}</tr>
</table>
<p class="hint" style="margin-top:2mm">모자란 날에는 금액 앞에 −를, 남은 날에는 +를 적습니다.</p>
<p class="foot">too-liz.com</p></div>`;
}

// CCTV 안내판. 첫 쪽은 A4 한 장, 둘째 쪽은 반으로 잘라 두 곳에 붙인다. 적을 것은 개인정보 보호법 제25조 제4항에 있다
function cctvSign() {
  const list = (h, size, mark) => [
    ['설치 목적', pick(...WHY)],
    ['설치 장소', ''],
    ['촬영 범위', ''],
    ['촬영 시간', `${pick('24시간')}<span style="white-space:nowrap"><i class="box"></i>${line(mark * 2.6)} 시부터 ${line(mark * 2.6)} 시까지</span>`],
    ['관리책임자 연락처', ''],
    ['관리를 맡은 곳', '<span class="hint" style="float:right">맡긴 회사가 있을 때만 이름과 전화</span>'],
  ].map(([name, text]) => `<tr style="height:${h}mm"><th style="font-size:${size}pt">${name}</th><td style="font-size:${size}pt">${text.replaceAll('class="box"', `class="box" style="width:${mark}mm;height:${mark}mm;vertical-align:-${mark / 6}mm"`)}</td></tr>`).join('');
  const eye = mm => `<svg class="eye" viewBox="-5 -5 34 34" style="width:${mm}mm;height:${mm}mm"><path d="${ICONS.cctv}"/></svg>`;
  const half = `<section class="sign" style="height:132mm;padding:8mm 7mm 0;display:flex;gap:7mm;align-items:center">
<div style="width:58mm;text-align:center;padding-bottom:8mm">${eye(40).replace('style="', 'style="margin:0 auto 5mm;')}<h1 style="font-size:43pt">CCTV<br>촬영 중</h1><p style="font-size:10.5pt;margin-top:3mm">이곳에는 CCTV가 있습니다</p></div>
<div style="flex:1;padding-bottom:8mm"><table>${cols([31, 72])}${list(16.4, 9.6, 3.6).replaceAll('margin-right:4.2mm', 'margin-right:2mm')}</table></div>
<p class="foot small">too-liz.com</p></section>`;
  return `<div class="page" style="padding:10mm"><section class="sign" style="height:277mm;padding:14mm 12mm 0">
${eye(52).replace('style="', 'style="margin:0 auto 7mm;')}
<h1 style="font-size:80pt">CCTV 촬영 중</h1>
<p style="font-size:19pt;margin:5mm 0 10mm">이곳에는 CCTV가 설치되어 있습니다</p>
<table>${cols([48, 113.6])}${list(20, 14, 5)}</table>
<div style="margin-top:7mm;text-align:center;font-size:14pt">가게 이름 ${line(80, own('name'))}</div>
<p class="foot small">too-liz.com</p></section></div>
<div class="page" style="padding:7.5mm 10mm">${half}
<div style="height:18mm;display:flex;align-items:center;gap:3mm;color:#8a8a8a;font-size:7.6pt"><i style="flex:1;border-top:.25mm dashed #9a9a9a"></i>자르는 곳<i style="flex:1;border-top:.25mm dashed #9a9a9a"></i></div>
${half}</div>`;
}

// CCTV 운영·관리 방침. 시행령 제25조 제1항의 여덟 가지를 그 차례대로 둔다. 휴대폰에서 만드는 것(pages/phone/notice/model.js 의 clausesOf)과 같은 말을 쓴다
function cctvPolicy() {
  const write = (...parts) => `<div class="write">${parts.map(part => (Array.isArray(part) ? part.join('') : `<span>${part}</span><i></i>`)).join('')}</div>`;
  const blank = mm => `<i style="width:${mm}mm"></i>`;
  const say = (...lines) => lines.map(text => `<p>${text}</p>`).join('');
  const clauses = [
    ['설치 근거와 목적', say('개인정보 보호법 제25조 제1항에 따라 아래 목적으로 설치했습니다.', `${pick(`${WHY[0]}(제2호)`, `${WHY[1]}(제3호)`, `${WHY[2]}(제3호)`)}`)],
    ['설치 대수와 위치,<br>촬영 범위', write('대수와 위치') + write('촬영 범위')],
    ['관리책임자와 영상을<br>볼 수 있는 사람', write('관리책임자', '연락처') + write('담당 부서', '볼 수 있는 사람') + write('관리를 맡은 곳(있을 때만)')],
    ['촬영 시간, 보관 기간과<br>장소, 처리 방법', `<div class="write"><span>촬영 시간&ensp;${pick('24시간')}<b class="box"></b></span>${blank(13)}<span>시부터</span>${blank(13)}<span>시까지</span></div>${`<div class="write"><span>보관 기간&ensp;찍은 날부터</span>${blank(14)}<span>일&emsp;보관 장소</span><i></i></div>`}${say('보관 기간이 지난 영상은 되살릴 수 없게 지우고, 종이로 뽑은 것은 잘게 찢거나 태웁니다.')}`],
    ['영상을 확인하는<br>방법과 장소', say('관리책임자에게 미리 연락하고 오시면, 영상을 보관하는 곳에서 확인하실 수 있습니다.')],
    ['영상을 보여 달라는<br>요구가 있을 때', say('본인이 찍힌 영상은 보여 달라고 하거나, 찍혔는지 확인해 달라고 하실 수 있습니다. 신분증으로 본인이나 정당한 대리인인지 확인하고 지체 없이 조치합니다.', '함께 찍힌 다른 분은 알아볼 수 없게 가립니다. 법에 따라 보여 드릴 수 없을 때는 10일 안에 그 까닭을 알려 드립니다.')],
    ['영상을 지키는 방법', say(...Object.values(CARE).map(([, text]) => `<i class="box"></i>${text}`))],
    ['그 밖에 지키는 것', `${say('소리는 녹음하지 않습니다. 설치한 목적과 다르게 카메라를 움직이거나 다른 곳을 비추지 않습니다.')}<div class="write"><span>이 방침은</span>${blank(16)}<span>년</span>${blank(9)}<span>월</span>${blank(9)}<span>일부터 시행하고, 내용이 바뀌면 다시 알립니다.</span></div>`],
  ];
  return `<div class="page policy" style="padding-top:13mm">
<h1 style="font-size:22pt;letter-spacing:.04em;text-indent:0;margin-bottom:6mm">CCTV 운영·관리 방침</h1>
<p style="font-size:10.6pt;line-height:1.9;margin-bottom:4.4mm">${line(56, own('name'))} 에서는 개인정보 보호법 제25조에 따라 CCTV(고정형 영상정보처리기기)를 다음과 같이 운영하고 관리합니다.</p>
<table>${cols([46, 138])}
${clauses.map(([name, body], i) => `<tr><th><span style="display:flex;gap:1.4mm"><span>${i + 1}.</span><span>${name}</span></span></th><td>${body}</td></tr>`).join('\n')}
</table>
<div style="margin-top:7mm;text-align:center;font-size:12pt;font-weight:700">가게 이름 ${line(64, own('name'))}</div>
<p class="foot">too-liz.com</p></div>`;
}

// CCTV 영상 관리대장. 표준 개인정보 보호지침 제42조와 제44조에서 적어 두라고 한 것을 한 줄에 모았다
function cctvLog() {
  const kinds = ['보여 줌', '사본 줌', '거절함', '지움'].map((word, i) => `<span style="display:inline-block;width:15.4mm"><i class="box" style="width:2.8mm;height:2.8mm;margin-right:1mm"></i>${word}</span>${i === 1 ? '<br>' : ''}`).join('');
  return wide('CCTV 영상 관리대장', `가게 ${line(48, own('name'))}`, `<table>${cols([9, 27, 35, 58, 46, 62, 36])}
<tr style="height:12mm"><th>번호</th><th>날짜와 시각</th><th>한 일</th><th>어느 영상<br><span class="hint" style="font-weight:400">카메라, 찍힌 날과 시각, 내용</span></th><th>누구에게<br><span class="hint" style="font-weight:400">이름과 연락처</span></th><th>왜<br><span class="hint" style="font-weight:400">목적이나 근거. 거절했으면 그 까닭</span></th><th>처리한 사람</th></tr>
${Array.from({ length: 10 }, (_, i) => `<tr style="height:14.2mm"><th>${i + 1}</th><td class="hint r" style="white-space:nowrap;line-height:1.9">월&emsp;&emsp;&ensp;일<br>시&emsp;&emsp;&ensp;분</td><td style="font-size:8.6pt;line-height:1.9;padding:0 1.2mm;white-space:nowrap">${kinds}</td><td></td><td></td><td></td><td></td></tr>`).join('')}
</table>
<div style="display:flex;align-items:flex-end;gap:2mm;margin-top:3.4mm;white-space:nowrap"><b>보관 기간이 지난 영상이 저절로 지워지는지 확인한 날</b>${Array.from({ length: 6 }, () => `<span class="hint">${line(9)} 월 ${line(9)} 일</span>`).join('&ensp;')}</div>
<p class="hint" style="margin-top:2mm">사본을 줄 때는 어떤 꼴로 주었는지(파일, 사진), 언제까지 쓰는지도 '왜' 칸에 적습니다.</p>`);
}

// 휴무 안내문. 설날 것은 연휴 내내 쉴 때와 하루만 쉴 때 그대로 붙이는 두 쪽, 날마다 적어 넣는 한 쪽이다
// 안내문 도구에는 없고 여기서만 쓰는 공 그림(Tabler Icons 3.20.0 ball-football, MIT)
const BALL = 'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M12 7l4.76 3.45l-1.76 5.55h-6l-1.76 -5.55z M12 7v-4m3 13l2.5 3m-.74 -8.55l3.74 -1.45m-11.44 7.05l-2.56 2.95m.74 -8.55l-3.74 -1.45';
const badge = (icon, mm) => `<svg class="eye" viewBox="-5 -5 34 34" style="width:${mm}mm;height:${mm}mm"><path d="${ICONS[icon] ?? icon}"/></svg>`;
const blank = (mm, mark = '') => `<i${mark} style="width:${mm}mm"></i>`;
function closedSeol() {
  const { from, to } = holidayOf('설날', `${YEAR}-01-01`);
  const main = Object.keys(HOLIDAYS).find(day => day >= from && HOLIDAYS[day] === '설날');
  const range = (first, last) => (first > last ? [] : [first, ...range(moveDay(first, 1), last)]);
  const cell = (day, word) => `<div${HOLIDAYS[day] || weekday(day) === '일' ? ' class="red"' : ''}><small>${HOLIDAYS[day] ?? ''}</small><b>${parts(day)[2]}</b><small style="height:8mm;padding:0;font-size:14pt">${weekday(day)}</small><i${word === '휴무' ? ' class="shut"' : ''}>${word}</i></div>`;
  const sheet = (lead, days, open) => `<div class="page" style="padding:10mm"><section class="fest"><div>
${badge('sun', 40)}
<h1>설날 휴무 안내</h1>
<p style="font-size:24pt;margin-top:8mm">${lead}</p>
<div class="days">${days.join('')}</div>
<p class="fill" style="font-size:25pt">${open}</p>
<p style="font-size:18pt;line-height:1.7;margin-top:17mm">${WHATS.seol.text.replace(', ', ',<br>')}</p>
</div>${room('name', 'left:20mm;right:20mm;bottom:11mm;height:13mm', { pt: 25, look: 'fest' })}<p class="foot">too-liz.com</p></section></div>`;
  const next = day => `${dayWord(moveDay(day, 1))}부터 문을 엽니다`;
  return [
    sheet(`${dayWord(from)}부터 ${parts(to)[2]}일(${weekday(to)})까지 쉽니다`, range(from, moveDay(to, 1)).map(day => cell(day, day > to ? '영업' : '휴무')), next(to)),
    sheet(`${dayWord(main)} 설날 하루 쉽니다`, range(from, moveDay(main, 1)).map(day => cell(day, day === main ? '휴무' : '영업')), next(main)),
    sheet(`${parts(from)[1]}월에 이렇게 엽니다`, range(moveDay(from, -1), moveDay(to, 1)).map(day => cell(day, '')), `${blank(20)}일 (${blank(12)}) ${blank(18)}시부터 엽니다`),
  ].join('');
}

function closedDays() {
  const day = `${blank(24)}월 ${blank(24)}일 (${blank(15)})`;
  return ['휴무 안내', '임시 휴무 안내'].map(title => `<div class="page" style="padding:10mm"><section class="sign" style="height:277mm;padding:16mm 12mm 0">
${badge('off', 46).replace('style="', 'style="margin:0 auto 8mm;')}
<h1 style="font-size:${title.length > 6 ? 62 : 80}pt">${title}</h1>
<div style="margin-top:14mm;font-size:23pt;line-height:1">
<div class="fill">${day} 부터</div>
<div class="fill" style="margin-top:13mm">${day} 까지 쉽니다</div>
<div class="fill" style="margin-top:22mm">${day} ${blank(18)}시부터</div>
<div class="fill" style="margin-top:13mm">문을 엽니다</div>
</div>
<div style="height:42mm;margin-top:16mm;border:.35mm solid #9a9a9a;border-radius:2mm;padding:2mm 3mm" class="hint">알리는 말</div>
${room('name', 'left:12mm;right:12mm;bottom:7mm;height:10mm', { pt: 20 })}<p class="foot small">too-liz.com</p></section></div>`).join('');
}

function openHours() {
  const time = `${line(17)} : ${line(17)}`;
  const rows = [...'월화수목금토일'].map(day => `<tr><th${day === '토' ? ' style="color:#2c62b8"' : day === '일' ? ' style="color:#c8202c"' : ''}>${day}</th><td>${time} &nbsp;~&nbsp; ${time}</td></tr>`).join('');
  return `<div class="page" style="padding:10mm"><section class="sign" style="height:277mm;padding:11mm 14mm 0">
${badge('clock', 34).replace('style="', 'style="margin:0 auto 5mm;')}
<h1 style="font-size:62pt;margin-bottom:7mm">영업시간 안내</h1>
<table class="hours">${cols([26, 130])}${rows}</table>
<table class="hours" style="margin-top:4mm">${cols([46, 110])}<tr><th>브레이크타임</th><td>${time} &nbsp;~&nbsp; ${time}</td></tr><tr><th>마지막 주문</th><td>${time}</td></tr><tr><th>쉬는 날</th><td></td></tr></table>
${room('name', 'left:14mm;right:14mm;bottom:6mm;height:8mm', { pt: 17 })}<p class="foot small">too-liz.com</p></section></div>`;
}

// 가격 변경 안내와 가격표. 값을 적는 칸은 넓게, 알리는 말은 손으로 적게 비워 둔다
const WON = '<td class="won">원</td>';
const costRows = (n, cells) => `<tr>${cells}</tr>`.repeat(n);
function priceChange() {
  return `<div class="page" style="padding:10mm"><section class="sign" style="height:277mm;padding:10mm 13mm 0">
${badge('price', 32).replace('style="', 'style="margin:0 auto 4mm;')}
<h1 style="font-size:64pt">가격 변경 안내</h1>
<div class="fill" style="font-size:20pt;line-height:1;margin:9mm 0 8mm">${blank(20)}월 ${blank(20)}일 (${blank(13)}) 부터 바뀝니다</div>
<table class="costs">${cols([72, 43.8, 43.8])}<tr><th>품목</th><th>지금 값</th><th>바뀌는 값</th></tr>${costRows(8, `<td></td>${WON}${WON}`)}</table>
<div style="height:29mm;margin-top:5mm;border:.35mm solid #9a9a9a;border-radius:2mm;padding:1.6mm 3mm" class="hint">알리는 말</div>
<div class="fill" style="margin-top:8mm;font-size:13pt;line-height:1;font-weight:400">가게 이름 ${blank(76, own('name'))}</div>
<p class="foot small">too-liz.com</p></section></div>`;
}
function priceList() {
  return `<div class="page" style="padding:10mm"><section class="sign" style="height:277mm;padding:11mm 11mm 0">
<h1 style="font-size:72pt">가격표</h1>
<table class="costs" style="margin-top:7mm">${cols([52, 29.8, 52, 29.8])}<tr>${'<th>품목</th><th>값</th>'.repeat(2)}</tr>${costRows(13, `<td></td>${WON}`.repeat(2))}</table>
<p style="font-size:14pt;margin-top:6mm">적힌 값이 실제로 내시는 금액입니다</p>
<div class="fill" style="margin-top:7mm;font-size:13pt;line-height:1;font-weight:400">가게 이름 ${blank(76, own('name'))}</div>
<p class="foot small">too-liz.com</p></section></div>`;
}

// 헬스장, 요가, 필라테스가 가게 안에 붙여야 하는 것: 요금과 추가 비용, 그만둘 때 돌려주는 기준, 보증보험(중요한 표시·광고사항 고시 제2025-9호 Ⅳ. 8. 나)
// kids: 어린이 체육 교실(체육교습업)은 보증보험을 적지 않아도 된다
function priceGym(kids = false) {
  const of = (...words) => words.map(word => `<span style="white-space:nowrap;margin-right:7mm"><i class="box" style="width:4.4mm;height:4.4mm;vertical-align:-.7mm"></i>${word}</span>`).join('');
  return `<div class="page" style="padding:10mm"><section class="sign" style="height:277mm;padding:9mm 12mm 0">
${badge(kids ? BALL : 'gym', 25).replace('style="', 'style="margin:0 auto 3mm;')}
<h1 style="font-size:47pt">${kids ? '수업료와' : '이용요금과'} 환불 기준</h1>
<table class="costs" style="margin-top:6mm">${cols([70, 48, 43.6])}${kids ? '<tr><th>수업</th><th>기간과 횟수</th><th>수업료</th></tr>' : '<tr><th>회원권</th><th>기간이나 횟수</th><th>요금</th></tr>'}${costRows(kids ? 7 : 6, `<td></td><td></td>${WON}`)}
<tr><th colspan="3">따로 내시는 것 (${kids ? '유니폼, 준비물, 차량비' : '가입비, 락커, 운동복'}처럼)</th></tr>${costRows(3, `<td></td><td></td>${WON}`)}</table>
<div class="left" style="margin-top:4.5mm;font-size:11.6pt"><b style="font-size:13.5pt">중간에 그만두실 때</b><br>내신 돈에서 이용하신 만큼과 위약금(${kids ? '모두 내신 돈' : '전체 요금'}의 10%)을 빼고, 3영업일 안에 돌려 드립니다. 시작하시기 전에는 위약금만 뺍니다. 저희 사정으로 그만두시게 되면 이용하신 만큼만 빼고, ${kids ? '모두 내신 돈' : '전체 요금'}의 10%를 더해 드립니다.</div>
${kids ? `<div class="fill" style="margin-top:8mm;font-size:13.5pt;font-weight:400">교실 이름 ${blank(82, own('name'))}</div>` : `<div class="left" style="margin-top:3.5mm;font-size:11.6pt"><b style="font-size:13.5pt;margin-right:7mm">보증보험</b>${of('들지 않았음', '들었음')}<div class="fill" style="justify-content:flex-start;font-weight:400;margin-top:3mm">보장하는 곳 ${blank(38)} 기간 ${blank(34)} 금액 ${blank(30)}</div></div>${room('name', 'left:12mm;right:12mm;bottom:5.6mm;height:7mm', { pt: 14 })}`}
<p class="foot small">too-liz.com</p></section></div>`;
}

// 학원: 학부모님께 나눠 드리는 글
function priceTuition() {
  const same = ['수업 시간', '한 반 인원', '교재비', '차량비', '형제자매 할인'].map(word => `<span style="white-space:nowrap;margin-right:5.4mm"><i class="box" style="width:4mm;height:4mm;vertical-align:-.5mm"></i>${word}</span>`).join('');
  return `<div class="page letter" style="padding:17mm 18mm">
<h1>교습비 변경 안내</h1>
<p style="margin-top:9mm">학부모님께</p>
<p>늘 믿고 아이를 맡겨 주셔서 고맙습니다. 저희 학원의 교습비가 아래와 같이 바뀌어 미리 알려 드립니다. 자세한 것은 언제든 전화로 여쭤보시면 설명해 드리겠습니다.</p>
<div class="fill" style="margin-top:8mm;line-height:1"><b>언제부터</b>&ensp;20${blank(9)}년 ${blank(11)}월 ${blank(11)}일부터 내시는 교습비</div>
<table style="margin-top:7mm">${cols([72, 51, 51])}<tr><th>과정</th><th>지금 교습비</th><th>바뀌는 교습비</th></tr>${costRows(7, `<td></td>${WON}${WON}`)}</table>
<div style="margin-top:8mm;display:flex;gap:5mm"><b style="flex:none">까닭</b><div style="flex:1">${'<i style="display:block;height:9.4mm;border-bottom:.25mm solid #777"></i>'.repeat(3).replace('9.4mm', '5.4mm')}</div></div>
<p style="margin-top:8mm"><b style="margin-right:5mm">그대로인 것</b>${same}</p>
<div class="fill" style="justify-content:flex-end;margin-top:12mm;line-height:1">20${blank(9)}년 ${blank(11)}월 ${blank(11)}일</div>
<div class="fill" style="justify-content:flex-end;margin-top:8mm;line-height:1">학원 이름 ${blank(62, own('name'))}</div>
<div class="fill" style="justify-content:flex-end;margin-top:8mm;line-height:1">전화 ${blank(62, own('tel'))}</div>
<p class="foot">too-liz.com</p></div>`;
}
function awayCards() {
  const card = (icon, title, rows) => `<section class="sign" style="height:132mm;padding:0 9mm;display:flex;flex-direction:column;justify-content:center">
<div style="display:flex;align-items:center;justify-content:center;gap:7mm">${badge(icon, 34)}<h1 style="font-size:43pt;text-align:left">${title}</h1></div>
<div style="margin-top:14mm;font-size:21pt;line-height:1">${rows.map((row, i) => `<div class="fill"${i ? ' style="margin-top:12mm"' : ''}>${row}</div>`).join('')}</div>
${room('name', 'left:9mm;right:9mm;bottom:6mm;height:9mm', { pt: 17 })}<p class="foot small">too-liz.com</p></section>`;
  const cut = '<div style="height:18mm;display:flex;align-items:center;gap:3mm;color:#8a8a8a;font-size:7.6pt"><i style="flex:1;border-top:.25mm dashed #9a9a9a"></i>자르는 곳<i style="flex:1;border-top:.25mm dashed #9a9a9a"></i></div>';
  return [
    card('walk', '잠시 자리를<br>비웠습니다', [`${blank(24)}시 ${blank(24)}분까지 돌아오겠습니다`, `급하시면 전화 주세요 ${blank(72, own('tel'))}`]),
    card('soldout', '오늘 영업을<br>마칩니다', ['준비한 재료가 모두 떨어졌습니다', `${blank(24)}월 ${blank(24)}일 ${blank(18)}시에 다시 엽니다`]),
  ].map(one => `<div class="page" style="padding:7.5mm 10mm">${one}${cut}${one}</div>`).join('');
}

// 업무용승용차 운행기록부: 첫 쪽은 하루 한 줄로 한 달치, 둘째 쪽은 열두 달과 차에 든 돈을 모으는 종이.
// 국세청 고시가 꼭 적으라고 한 다섯 가지(차종, 자동차등록번호, 사용일자, 사용자, 운행 내역)가 첫 쪽에 모두 있다
const facts = (list, widths, mm) => `<table>${cols(widths)}${list.map(row => `<tr style="height:${mm}mm">${row.map(([name, text = '', mark = '']) => `<th>${name}</th><td class="hint"${mark}>${text}</td>`).join('')}</tr>`).join('')}</table>`;
const COMPANY = [['상호(법인명)', '', own('name', { pt: 9.6 })], ['사업자등록번호', '', own('bizno', { pt: 9.6 })]];
const ratio = '<p class="hint" style="margin-top:1.6mm">업무사용비율(%) = (출퇴근용 + 일반 업무용) ÷ 주행거리 × 100</p>';
function carLog() {
  const both = (a, b) => `<tr style="height:5.6mm">${a}<th colspan="3">운행 내역 (km)</th><th colspan="2">업무용 사용거리 (km)</th>${b}</tr>`;
  const month = `<div class="page" style="padding-top:10.5mm">
<h1 style="font-size:20pt;letter-spacing:.04em;text-indent:0;margin-bottom:3.6mm">업무용승용차 운행기록부</h1>
${facts([COMPANY, [['차종'], ['자동차등록번호']], [['기간', `${line(13)} 년 ${line(8)} 월`], ['업무사용비율', '<span style="float:right">%</span>']]], [27, 65, 29, 63], 7.4)}
<div class="gap" style="height:2.6mm"></div>
<table>${cols([27, 25, 19, 19, 17, 17, 18, 42])}
${both('<th rowspan="2">사용일자(요일)</th><th rowspan="2">사용자<br><span class="hint" style="font-weight:400">부서, 이름</span></th>', '<th rowspan="2">비고<br><span class="hint" style="font-weight:400">간 곳과 한 일</span></th>')}
<tr style="height:5.6mm"><th>주행 전</th><th>주행 후</th><th>주행거리</th><th>출퇴근용</th><th style="font-size:8.4pt">일반 업무용</th></tr>
${Array.from({ length: 31 }, () => `<tr style="height:6.55mm"><td class="r hint" style="white-space:nowrap">월&emsp;&emsp;일 (&emsp;&ensp;)</td>${'<td></td>'.repeat(7)}</tr>`).join('')}
<tr style="height:7.6mm"><th colspan="4" style="font-size:10pt">합계</th>${'<td></td>'.repeat(3)}<td></td></tr>
</table>${ratio}
<p class="foot">too-liz.com</p></div>`;
  const spent = ['감가상각비', '렌트·리스료', '기름값, 충전 요금', '보험료', '수리비', '자동차세', '통행료와 그 밖'];
  const year = `<div class="page">
<h1 style="font-size:20pt;letter-spacing:.04em;text-indent:0;margin-bottom:5mm">업무용승용차 운행기록부, 한 해 모음</h1>
${facts([COMPANY, [['차종'], ['자동차등록번호']]], [27, 65, 29, 63], 8)}
<div style="display:flex;align-items:flex-end;justify-content:space-between;margin:7mm 0 2mm"><b style="font-size:12pt;color:var(--c)">달린 거리</b><span style="color:#444">${line(16)} 년</span></div>
<table>${cols([18, 27, 27, 25, 25, 26, 36])}
${both('<th rowspan="2">달</th>', '<th rowspan="2">비고</th>')}
<tr style="height:5.6mm"><th>첫날 계기판</th><th>끝날 계기판</th><th>주행거리</th><th>출퇴근용</th><th>일반 업무용</th></tr>
${Array.from({ length: 12 }, (_, i) => `<tr style="height:7.6mm"><th>${i + 1}월</th>${'<td></td>'.repeat(6)}</tr>`).join('')}
<tr style="height:9mm"><th colspan="3" style="font-size:10pt">한 해 합계</th>${'<td></td>'.repeat(3)}<td></td></tr>
<tr style="height:9mm"><th colspan="3" style="font-size:10pt">업무사용비율</th><td colspan="4" class="r hint">%</td></tr>
</table>${ratio}
<b style="display:block;font-size:12pt;color:var(--c);margin:7mm 0 2mm">이 차에 든 돈</b>
<table>${cols([42, 50, 42, 50])}
${[0, 2, 4, 6].map(i => `<tr style="height:8.6mm">${[spent[i], spent[i + 1]].map(name => (name ? `<th>${name}</th><td class="r hint">원</td>` : '<th style="font-size:10pt">합계</th><td class="r hint">원</td>')).join('')}</tr>`).join('')}
</table>
<p class="hint" style="margin-top:1.6mm">차마다 따로 적습니다. 산 차는 감가상각비를, 빌린 차는 렌트·리스료를 적습니다. 감가상각비는 세무사에게 물어보세요.</p>
<table style="margin-top:6mm">${cols([27, 157])}<tr style="height:16mm"><th>메모</th><td></td></tr></table>
<p class="foot">too-liz.com</p></div>`;
  return month + year;
}

// 차량 운행일지: 화물차나 승합차처럼 회사에서 관리하는 차에 쓴다. 둘째 쪽은 그 차의 정비 기록이다
function carDiary() {
  const top = (title, left) => `<div style="display:flex;justify-content:space-between;align-items:stretch;height:23mm;margin-bottom:3mm"><div style="display:flex;flex-direction:column;justify-content:space-between"><h1>${title}</h1><p style="color:#444;font-size:10.4pt;white-space:nowrap">${left}</p></div>
<table style="width:70mm">${cols([7, 21, 21, 21])}<tr style="height:6mm"><th rowspan="2" class="side">결재</th><td></td><td></td><td></td></tr><tr style="height:17mm"><td></td><td></td><td></td></tr></table></div>`;
  const page = body => `<div class="page wide">${body}<p class="foot" style="left:12mm;right:12mm;bottom:5mm">too-liz.com</p></div>`;
  const small = text => `<br><span class="hint" style="font-weight:400">${text}</span>`;
  return page(`${top('차량 운행일지', `자동차 번호 ${line(34)}&emsp;차종 ${line(34)}&emsp;${line(14)} 년 ${line(9)} 월`)}
<table>${cols([20, 27, 19, 19, 72, 26, 26, 20, 26, 18])}
<tr style="height:11mm"><th>날짜</th><th>운전한 사람</th><th>떠난<br>시각</th><th>돌아온<br>시각</th><th>간 곳과 한 일</th><th>계기판${small('떠날 때')}</th><th>계기판${small('돌아와서')}</th><th>달린 거리${small('km')}</th><th>기름, 통행료${small('원')}</th><th>확인</th></tr>
${Array.from({ length: 15 }, () => `<tr style="height:9.1mm"><td class="r hint" style="white-space:nowrap">월&emsp;&emsp;일</td>${'<td></td>'.repeat(9)}</tr>`).join('')}
<tr style="height:9.1mm"><th colspan="7" style="font-size:10pt">합계</th>${'<td></td>'.repeat(3)}</tr>
</table>`) + page(`${top('차량 정비 기록', `자동차 번호 ${line(34)}&emsp;차종 ${line(34)}&emsp;산 날 ${line(30)}`)}
${facts([[['정기검사 받을 날'], ['보험 끝나는 날'], ['보험 회사 전화']]], [30, 61, 30, 61, 30, 61], 9)}
<div class="gap" style="height:3mm"></div>
<table>${cols([28, 26, 88, 46, 27, 40, 18])}
<tr style="height:11mm"><th>날짜</th><th>계기판${small('km')}</th><th>한 일${small('엔진오일, 타이어, 배터리, 브레이크, 사고 수리')}</th><th>맡긴 곳</th><th>금액${small('원')}</th><th>다음에 볼 때${small('날짜나 계기판')}</th><th>확인</th></tr>
${Array.from({ length: 13 }, () => `<tr style="height:9.6mm"><td class="r hint" style="white-space:nowrap">년&emsp;&emsp;월&emsp;&emsp;일</td>${'<td></td>'.repeat(6)}</tr>`).join('')}
</table>`);
}

const FORMS = [
  ['claim-laundry-blank.pdf', '세탁물 인수증 빈 양식, 손님용과 가게용', laundry()],
  ['claim-mending-blank.pdf', '수선 접수증 빈 양식, 손님용과 가게용', mending()],
  ['claim-repair-blank.pdf', '수리 접수증 빈 양식, 손님용과 가게용', repair()],
  ['claim-notice-blank.pdf', '찾아가지 않은 세탁물 안내문 빈 양식', unclaimed(badge)],
  ['consent-pet-blank.pdf', '애견 미용 동의서 빈 양식', consentPaper('pet')],
  ['consent-hotel-blank.pdf', '애견 호텔 계약서와 동의서 빈 양식', consentPaper('hotel', HOTEL)],
  ['consent-beauty-blank.pdf', '시술 동의서 빈 양식', consentPaper('beauty')],
  ['consent-gym-blank.pdf', '운동 전 확인서 빈 양식', consentPaper('gym')],
  ['consent-class-blank.pdf', '체험 참가 동의서 빈 양식', consentPaper('class')],
  ['consent-photo-blank.pdf', '사진·영상 사용 동의서(초상권 동의서) 빈 양식', consentPaper('photo')],
  ['consent-privacy-blank.pdf', '개인정보 수집·이용 동의서 빈 양식', consentPaper('info')],
  ['signup-pilates-blank.pdf', '필라테스 회원가입서와 이용계약서 빈 양식', pilates()],
  ['signup-gym-blank.pdf', '헬스장, PT 회원가입서와 이용계약서 빈 양식', gym()],
  ['signup-refund-blank.pdf', '회원권 해지·환불 신청서 빈 양식', refund()],
  ['signup-dojang-blank.pdf', '태권도장 입관원서 빈 양식', dojang()],
  ['signup-academy-blank.pdf', '학원 수강신청서 빈 양식', academy()],
  ['vehicle-log-blank.pdf', '업무용승용차 운행기록부 빈 양식, 한 달치와 한 해 모음', carLog()],
  ['vehicle-diary-blank.pdf', '차량 운행일지와 정비 기록 빈 양식', carDiary()],
  ['closed-seol-blank.pdf', `${YEAR}년 설날 휴무 안내문`, closedSeol()],
  ['closed-days-blank.pdf', '휴무 안내문과 임시 휴무 안내문 빈 양식', closedDays()],
  ['open-hours-blank.pdf', '영업시간 안내문 빈 양식', openHours()],
  ['price-change-blank.pdf', '가격 변경 안내문 빈 양식', priceChange()],
  ['price-list-blank.pdf', '가격표 빈 양식', priceList()],
  ['price-tuition-blank.pdf', '교습비 변경 안내문 빈 양식', priceTuition()],
  ['tuition-certificate-blank.pdf', '교육비납입증명서 빈 양식(소득세법 시행규칙 별지 제44호서식)과 칸마다 적는 법', proof()],
  ['price-gym-blank.pdf', '이용요금과 환불 기준 게시물 빈 양식', priceGym()],
  ['price-kids-blank.pdf', '수업료와 환불 기준 게시물 빈 양식', priceGym(true)],
  ['away-card-blank.pdf', '잠시 외출과 재료 소진 안내문 빈 양식', awayCards()],
  ['cctv-sign-blank.pdf', 'CCTV 안내판 빈 양식', cctvSign()],
  ['cctv-policy-blank.pdf', 'CCTV 운영·관리 방침 빈 양식', cctvPolicy()],
  ['cctv-log-blank.pdf', 'CCTV 영상 관리대장 빈 양식', cctvLog()],
  ['till-shift-blank.pdf', '시재 점검표 빈 양식', tillShift()],
  ['till-day-blank.pdf', '마감 정산표 빈 양식, 한 장에 이틀치', tillDay()],
  ['till-month-blank.pdf', '마감 장부 빈 양식, 한 달치', tillMonth()],
  ['order-rice-cake-blank.pdf', '떡집 주문서 빈 양식', riceCake()],
  ['order-cake-blank.pdf', '케이크 주문서 빈 양식', cake()],
  ['order-flower-blank.pdf', '꽃집 주문서 빈 양식', flower()],
  ['order-day-blank.pdf', '하루치 예약 장부 빈 양식', dayList()],
  ['delivery-statement-blank.pdf', '거래명세서 빈 양식, 한 장에 두 부', delivery()],
  ['quote-form-blank.pdf', '견적서 빈 양식', quote()],
  ['work-report-blank.pdf', '작업확인서 빈 양식', work()],
  ['expense-report-blank.pdf', '지출결의서 빈 양식과 영수증 붙이는 종이', expense()],
  ['delivery-receipt-blank.pdf', '납품확인서, 인수증, 물품수령증 빈 양식', ['납품확인서', '인수증', '물품수령증'].map(receipt).join('')],
  ['check-vending-blank.pdf', '자동판매기 점검표 빈 양식과 앞면 표시', vending()],
  ['check-forklift-blank.pdf', '지게차 작업 시작 전 점검표 빈 양식', forklift(wide)],
  ['check-machines-blank.pdf', '고소작업대, 이동식 크레인, 컨베이어 작업 시작 전 점검표 빈 양식', machines(wide)],
  ['check-fridge-blank.pdf', '냉장고·냉동고 온도 점검표 빈 양식', fridge()],
  ['check-kitchen-blank.pdf', '주방 위생 점검표 빈 양식', kitchen(wide)],
  ['check-toilet-blank.pdf', '화장실 청소 점검표 빈 양식', toilet(wide)],
  ['check-opening-blank.pdf', '매장 오픈 체크리스트와 마감 체크리스트 빈 양식', opening(wide)],
  ['check-unmanned-blank.pdf', '무인 가게 점검표 빈 양식', unmanned(wide)],
  ['check-fire-blank.pdf', '소화기와 비상구 점검표 빈 양식, 소화기에 거는 꼬리표', fire(wide)],
  ['check-empty-blank.pdf', '빈 점검표(체크리스트): 한 달, 한 주, 한 번', empty(wide)],
  ['fire-facility-blank.pdf', '안전시설등 세부점검표 빈 양식(다중이용업소)과 하나씩 보는 법', facility()],
  ['hire-part-time-blank.pdf', '알바 근로계약서(단시간근로자) 빈 양식과 친권자 동의서', hirePart()],
  ['leave-request-blank.pdf', '휴가 신청서(연차 신청서) 빈 양식, 한 장짜리와 반 장짜리', leaveRequest()],
  ['leave-notice-blank.pdf', '연차 유급휴가 사용 촉진 통지서 빈 양식: 1차, 사용 계획서, 2차, 노무 수령 거부, 주는 법', leaveNotice()],
  ['leave-one-blank.pdf', '연차 사용 대장 빈 양식, 한 사람에 한 장', leaveOne()],
  ['leave-all-blank.pdf', '직원 연차 현황 빈 양식, 모든 직원의 한 해', leaveAll()],
  ['attendance-record-blank.pdf', '출퇴근 기록부 빈 양식, 한 사람의 한 달, 여러 사람의 하루, 네 사람의 한 달', attendance()],
  ['payslip-blank.pdf', '임금명세서 빈 양식, 한 장짜리와 반 장짜리', payslip()],
  ['payroll-blank.pdf', '급여대장 빈 양식, 한 달에 여러 사람과 한 사람의 한 해(근로기준법 시행규칙 별지 제17호서식 임금대장)', payroll()],
  ['safety-risk-blank.pdf', '위험성평가표 빈 양식', risk(wide)],
  ['safety-rule-blank.pdf', '위험성평가 실시규정 빈 양식', rule()],
  ['safety-tbm-blank.pdf', '작업 전 안전회의(TBM) 일지 빈 양식, 하루치와 한 달 기록', tbm()],
  ['safety-education-blank.pdf', '안전보건교육 일지 빈 양식', lesson()],
  ['staff-schedule-blank.pdf', `근무표 빈 양식, 주간과 ${YEAR}년 월간`, schedule()],
];

// 파일만 전해 받은 사람이 맨 아래 주소를 누르면 그 양식이 있는 안내 글이 열린다. 아직 글이 없는 양식이면 양식 모음에서 그 양식이 열린다
function linkOf(name) {
  const key = Object.keys(PAPERS).find(one => PAPERS[one].file === name);
  const found = GUIDES.find(g => [g.paper].flat().includes(key));
  return `${SITE}/${found ? `guide/${found.slug}` : `forms#${key}`}`;
}

const letters = async (name, file) => `@font-face{font-family:${name};src:url(data:font/woff2;base64,${(await readFile(join(out, '..', 'font', file))).toString('base64')})}`; // 안내문의 큰 제목
const css = `${CSS}${CONSENT_CSS}${SIGNUP_CSS}${CLAIM_CSS}${SAFETY_CSS}${CHECK_CSS}${FIRE_CSS}${LEAVE_CSS}${HIRE_CSS}${PAY_CSS}${TIME_CSS}${PROOF_CSS}${await face('Regular', 400)}${await face('Bold', 700)}${await letters('T', 'thick.woff2')}${await letters('B', 'batang.woff2')}`;
// 벽에 붙이는 것은 틀의 높이가 정해져 있어, 넘친 글이 테두리나 맨 아래 주소를 덮는다. 덮은 것이 있으면 그 글을 돌려준다
function covered() {
  return [...document.querySelectorAll('.sign, .letter, .facility, .proved, .leave, .leave>section, .pay, .pay>section')].flatMap((frame) => {
    const foot = frame.querySelector(':scope > .foot');
    const end = foot ? foot.getBoundingClientRect().top : frame.getBoundingClientRect().bottom;
    return [...frame.children].filter(one => one !== foot && one.getBoundingClientRect().bottom > end).map(one => one.textContent.trim().slice(0, 30));
  });
}
const [, , , only, folder] = process.argv;
const measured = {};
const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
for (const [name, title, body] of FORMS.filter(f => !only || only === '--own' || f[0] === only)) {
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${title}</title><style>${css}</style></head><body>${body.replaceAll('>too-liz.com</p>', `><a href="${linkOf(name)}">too-liz.com</a></p>`)}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  if (/^(?:consent|signup)/.test(name) && !await page.evaluate(fitConsent)) {
    throw new Error(`${name}: 한 쪽에 담기지 않습니다`);
  }
  const over = await page.evaluate(covered);
  if (over.length) {
    throw new Error(`${name}: 아래로 넘칩니다. ${over.join(' / ')}`);
  }
  if (only === '--own') {
    const sheet = await page.$('.page');
    const { width, height } = await sheet.boundingBox();
    await page.setViewport({ width: Math.ceil(width), height: Math.ceil(height), deviceScaleFactor: 1654 / Math.ceil(width) });
    await sheet.screenshot({ path: join(folder, name.replace('-blank.pdf', '.png')) });
    // of: 어느 PDF 를 보고 잰 것인지. PDF 를 새로 만들고 다시 재지 않으면 시험(pages/blanks.test.mjs)에서 걸린다
    measured[name] = { of: createHash('md5').update(await readFile(join(out, name))).digest('hex').slice(0, 8), pages: await page.$$eval('.page', list => list.length), places: await page.evaluate(places) };
    await page.close();
    continue;
  }
  // 빈칸이 오천 개인 근무표와 천 개인 출퇴근 기록부는 칸마다 이름표를 붙이면 일곱 배에서 열 배로 무거워진다
  await writeFile(join(out, name), await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: !/^(?:staff|attendance)/.test(name) }));
  // 안내 글에 보여 줄 작은 그림. 용량은 따로 줄여서 올린다
  // 근무표는 둘째 쪽인 1월을, 주문서와 접수증, 마감 양식, CCTV 서류, 휴무 안내문, 가격 안내문, 운행기록부, 동의서, 가입서, 출퇴근 기록부, 임금명세서는 위쪽 절반만 보여 준다. 영상 관리대장과 운행일지, 급여대장, 달력처럼 적는 점검표는 가로라서 한 쪽을 다 보인다
  const [width, height, y] = name.startsWith('staff') ? [1123, 794, 794] : /^(?:cctv-log|vehicle-diary|leave-all|payroll|safety-risk|check-(?!vending|fridge|toilet))/.test(name) ? [1123, 785, 0] : /^(?:order|till|cctv|claim|closed|open|away|price|vehicle|consent|signup|leave|attendance|payslip|safety|check)/.test(name) ? [794, 555, 0] : [794, 1123, 0];
  await page.setViewport({ width, height });
  await writeFile(join(out, '..', 'img', name.replace('-blank.pdf', '-form.png').replace('quote-form-form', 'quote-form')), await page.screenshot({ clip: { x: 0, y, width, height } }));
  await page.close();
  console.log(name);
}
await browser.close();
if (only === '--own') {
  await writeFile(join(out, '..', '..', 'papers-own.json'), `{\n${Object.entries(measured).map(([name, one]) => `${JSON.stringify(name)}: ${JSON.stringify(one)}`).join(',\n')}\n}\n`);
}
