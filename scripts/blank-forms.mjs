// 손으로 적어 쓰는 빈 양식(PDF)을 만든다. 모양을 고쳤을 때만 돌리고, 나온 파일을 함께 올린다.
// 쓰는 법: node scripts/blank-forms.mjs <Pretendard-Regular.woff2 와 Pretendard-Bold.woff2 가 든 폴더> [하나만 만들 때 그 파일 이름]
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';
import { HOLIDAYS } from '../pages/phone/core/holidays.js';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'pages', 'assets', 'files');
const face = async (name, weight) => `@font-face{font-family:P;font-weight:${weight};src:url(data:font/woff2;base64,${(await readFile(join(process.argv[2], `Pretendard-${name}.woff2`))).toString('base64')})}`;

// 흑백으로 뽑아도 줄이 또렷하고 잉크를 많이 쓰지 않게, 바탕은 옅게 두고 줄은 진하게 긋는다.
const CSS = `
@page{size:A4;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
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
.side{writing-mode:vertical-rl;letter-spacing:.3em;padding:0;text-align:center}
`;

const rows = (n, cells, h) => Array.from({ length: n }, () => `<tr style="height:${h}mm">${'<td></td>'.repeat(cells)}</tr>`).join('');
const cols = list => `<colgroup>${list.map(w => `<col style="width:${w}mm">`).join('')}</colgroup>`;

// 거래명세서: 한 장에 두 부. 위는 받는 쪽, 아래는 보내는 쪽이 갖는다.
function delivery() {
  const half = (cls, who) => `<section class="${cls}" style="height:134.4mm">
<div style="display:flex;align-items:flex-end;justify-content:space-between;height:10mm;padding-bottom:1.6mm"><span style="width:46mm;color:#444">날짜 <span style="letter-spacing:.02em">&emsp;&emsp;&emsp;년&emsp;&emsp;&ensp;월&emsp;&emsp;&ensp;일</span></span><h1>거래명세서</h1><span style="width:46mm;text-align:right;color:var(--c);font-weight:700;font-size:9pt">${who}</span></div>
<table>${cols([7, 18, 67, 7, 18, 67])}
<tr style="height:6.4mm"><th rowspan="4" class="side">받는 곳</th><th>등록번호</th><td></td><th rowspan="4" class="side">보내는 곳</th><th>등록번호</th><td></td></tr>
<tr style="height:6.4mm"><th>상호, 담당자</th><td class="r hint">귀하</td><th>상호, 대표자</th><td class="r hint">(인)</td></tr>
<tr style="height:6.4mm"><th>전화</th><td></td><th>전화</th><td></td></tr>
<tr style="height:13mm"><th>주소</th><td></td><th>주소</th><td></td></tr>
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
<tr style="height:8mm"><th>받는 곳</th><td class="r hint">귀하</td><th rowspan="5" class="side">보내는 곳</th><th>등록번호</th><td></td></tr>
<tr style="height:8mm"><th>담당자</th><td></td><th>상호</th><td></td></tr>
<tr style="height:8mm"><th>건명</th><td></td><th>대표자</th><td class="r hint">(인)</td></tr>
<tr style="height:13mm"><th>견적 날짜</th><td class="hint">&emsp;&emsp;&emsp;&ensp;년&emsp;&emsp;&ensp;월&emsp;&emsp;&ensp;일</td><th>주소</th><td></td></tr>
<tr style="height:8mm"><th>유효 기간</th><td class="hint">&emsp;&emsp;&emsp;&ensp;년&emsp;&emsp;&ensp;월&emsp;&emsp;&ensp;일까지</td><th>전화</th><td></td></tr>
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
<tr style="height:9.6mm"><th>작업한 업체</th><td></td><th>전화</th><td></td></tr>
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
<tr style="height:6.4mm"><th rowspan="4" class="side">받는 곳</th><th>상호</th><td class="r hint">귀하</td><th rowspan="4" class="side">보내는 곳</th><th>상호</th><td class="r hint">(인)</td></tr>
<tr style="height:6.4mm"><th>전화</th><td></td><th>등록번호</th><td></td></tr>
<tr style="height:6.4mm"><th rowspan="2">장소</th><td rowspan="2"></td><th>전화</th><td></td></tr>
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
<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:5mm"><div><div class="hint" style="margin-bottom:9mm">회사 이름</div><h1 style="font-size:25pt;letter-spacing:.24em;text-indent:0">지출결의서</h1></div>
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
const line = mm => `<i style="display:inline-block;width:${mm}mm;border-bottom:.25mm solid #444"></i>`;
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
  return wide(n ? `${YEAR}년 ${n}월 근무표` : `${line(20)}년 ${line(12)}월 근무표`, `가게 ${line(48)}`, `${legend(6, '칸에 적을 말')}
<table>${cols([27, ...list.map(() => 232 / days), 14])}
<tr style="height:6mm"><th rowspan="2">이름</th>${list.map(day => `<th${day.look}>${day.date}</th>`).join('')}<th rowspan="2" style="font-size:8pt">시간</th></tr>
<tr style="height:6mm">${list.map(day => `<th${day.look}>${NAMES[day.at] ?? ''}</th>`).join('')}</tr>
${Array.from({ length: 12 }, () => `<tr style="height:10.3mm"><td></td>${list.map(day => `<td${day.look}></td>`).join('')}<td></td></tr>`).join('')}
</table>${news(12, named ? `<span class="hint">${named}</span>` : '')}`);
}
function schedule() {
  return wide('근무표', `가게 ${line(48)}`, `<p style="margin:-1mm 0 3mm;font-size:11pt">${line(12)} 월 ${line(12)} 일부터 ${line(12)} 월 ${line(12)} 일까지</p>${legend(4, '근무 이름')}
<table>${cols([27, ...Array.from({ length: 7 }, () => 32.5), 18.5])}
<tr style="height:9mm"><th>이름</th>${[...'월화수목금토일'].map(day => `<th${{ 토: ' class="sat"', 일: ' class="off"' }[day] ?? ''}>${day}</th>`).join('')}<th>주 시간</th></tr>
${Array.from({ length: 11 }, () => `<tr style="height:11.4mm"><td></td>${'<td></td>'.repeat(5)}<td class="sat"></td><td class="off"></td><td></td></tr>`).join('')}
</table>${news(12)}`) + Array.from({ length: 12 }, (_, i) => month(i + 1)).join('') + month(0);
}

const FORMS = [
  ['delivery-statement-blank.pdf', '거래명세서 빈 양식, 한 장에 두 부', delivery()],
  ['quote-form-blank.pdf', '견적서 빈 양식', quote()],
  ['work-report-blank.pdf', '작업확인서 빈 양식', work()],
  ['expense-report-blank.pdf', '지출결의서 빈 양식과 영수증 붙이는 종이', expense()],
  ['delivery-receipt-blank.pdf', '납품확인서, 인수증, 물품수령증 빈 양식', ['납품확인서', '인수증', '물품수령증'].map(receipt).join('')],
  ['staff-schedule-blank.pdf', `근무표 빈 양식, 주간과 ${YEAR}년 월간`, schedule()],
];

const css = CSS + (await face('Regular', 400)) + (await face('Bold', 700));
const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
for (const [name, title, body] of FORMS.filter(f => !process.argv[3] || f[0] === process.argv[3])) {
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${title}</title><style>${css}</style></head><body>${body}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  // 빈칸이 오천 개인 근무표는 칸마다 이름표를 붙이면 열 배로 무거워진다
  await writeFile(join(out, name), await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: !name.startsWith('staff') }));
  // 안내 글에 보여 줄 작은 그림. 용량은 따로 줄여서 올린다
  const [width, height, y] = name.startsWith('staff') ? [1123, 794, 794] : [794, 1123, 0]; // 근무표는 둘째 쪽인 1월을 보여 준다
  await page.setViewport({ width, height });
  await writeFile(join(out, '..', 'img', name.replace('-blank.pdf', '-form.png').replace('quote-form-form', 'quote-form')), await page.screenshot({ clip: { x: 0, y, width, height } }));
  await page.close();
  console.log(name);
}
await browser.close();
