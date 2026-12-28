// 급여대장 한 표를 한 사람 한 장으로 나누는 식. 엑셀이 하는 일은 2026년 12월에 마이크로소프트 도움말에서 보았다. 주소는 맨 아래에 있다
// (support.microsoft.com 과 learn.microsoft.com 이 여기서 열리지 않아, 검색이 보여 주는 요약으로 읽었다)
// 식과 보기의 답은 LibreOffice 24.2 와 26.2 로 계산해 보았다. 진짜 엑셀에서는 아직 열어 보지 않았다
// 시트만 새 파일로 옮기면 다른 줄의 값까지 담긴다는 것은 도움말에 적힌 엑셀의 처음 설정이다. LibreOffice 는 담지 않아서 계산으로는 확인하지 못했다
import { asked, f, help, probe } from '../check/probe.mjs';
import { BUSINESS, EXCEL_PRICE } from '../config.mjs';

// 제목은 줄째($1:$1)로 적는다. $A$1:$Z$1 로 적으면 Ctrl+H 로 바꿀 때 $A$1:$Z$100 의 앞부분까지 바뀌어, 오류 없이 다른 분의 것이 나온다
const [BOOK, NO, TOP] = ['급여대장!$A$1:$Z$100', '급여대장!$A$1:$A$100', '급여대장!$1:$1'];
// 명세서 시트에 적는 식. B4 번호, 5~9줄 일한 것, 12~19줄 지급과 공제 항목, 20줄 합계, 21줄 실지급액, 24~27줄 계산방법. 항목 이름은 A열과 C열, 값은 B열과 D열
export const ITEM = `=IF(A5="","",INDEX(${BOOK},MATCH($B$4,${NO},0),MATCH(A5,${TOP},0)))`;
export const ZERO = '=OR($B12=0,$B12="")'; // 조건부 서식에 적는 것. N($B12)=0 으로 하면 글자로 든 금액("198,000")까지 이름째 감춰진다
export const way = (hours, times) => `=IF(OR(${hours}=0,${hours}=""),"",${hours}&"시간 × "&TEXT(D9,"#,##0")&"원 × ${times}")`;
export const WAY = way('B8', 1.5);
// 기본급의 계산방법. 식대나 직책수당까지 넣어 구한 시급은 시간에 곱하면 기본급이 되지 않는다. 금액과 맞지 않는 곱셈이 찍히지 않게, 곱한 값이 B12 와 맞을 때만 적는다
// 시급을 원으로 끊은 만큼(한 시간에 1원)은 맞는 것으로 본다. N 이 없으면 시급이나 기본급에 빈 글자("")가 든 급여대장에서 #VALUE! 가 찍힌다
export const BASE = '=IF(N(D7)*N(D9)=0,"",IF(ABS(D7*D9-N(B12))>D7,"",D7&"시간 × "&TEXT(D9,"#,##0")&"원"))';
// 0, 빈칸, '-' 같은 글자는 1을 나눌 때 오류가 된다. 그런 칸은 99999를 더해 엑셀의 마지막 열(16384) 뒤로 보내고 앞의 것부터 꺼낸다. 몇 번째인지는 E열에 적은 1~8.
// SUMPRODUCT 안이라 Ctrl+Shift+Enter 가 필요 없고, 한 칸짜리 배열이 나와도 숫자 하나로 모인다. IF 는 여기서 배열로 셈하지 않는 엑셀이 있어 쓰지 않는다
export const PAID = `=IFERROR(INDEX(${TOP},SUMPRODUCT(SMALL(COLUMN(급여대장!$L$1:$Q$1)+99999*ISERROR(1/급여대장!$L$1:$Q$100/(${NO}=$B$4)),$E12))),"")`;
export const PAID_NEW = `=TRANSPOSE(FILTER(급여대장!$L$1:$Q$1,ISNUMBER(1/FILTER(급여대장!$L$1:$Q$100,${NO}=$B$4)),""))`;
export const toCut = text => text.replaceAll('$L$', '$S$').replaceAll('$Q$', '$X$'); // 글에 적은 대로 바꾼 공제 쪽 식
export const CHECK = '=IF(AND(ROUND(SUM(B12:B19)-B20,0)=0,ROUND(SUM(D12:D19)-D20,0)=0),"맞음","항목이 빠짐")';
// 모두 시트에 적는 식. 한 장이 40줄이다
export const PAGE = '=INT((ROW()-1)/40)+1';
export const TOTAL = '=SUMIF(A:A,"실지급액",B:B)';
// 급여대장이 다르게 생겼을 때
export const HEAD = '=IF(A2="",A1,A2)';
export const LOWER = `=IF(A5="","",INDEX(${BOOK},MATCH($B$4,${NO},0)+1,MATCH(A5,급여대장!$2:$2,0)))`;

// 지어낸 급여대장. null 은 빈칸. 이름이 같은 분이 두 분이고, 최나무 님은 시급으로 일해 빈칸이 많다
// 식대처럼 매달 똑같이 주는 수당은 넣지 않았다. 넣으면 시급에도 그것까지 들어가야 해서(근로기준법 시행령 제6조) '기본급 = 근무시간 × 시급' 이 되지 않는다
export const TITLES = ['순번', '사번', '이름', '급여월', '지급일', '근무일수', '근무시간', '연장시간', '야간시간', '휴일시간', '시급', '기본급', '연장수당', '야간수당', '휴일수당', '차량유지비', '상여금', '지급합계', '국민연금', '건강보험', '장기요양', '고용보험', '소득세', '지방소득세', '공제합계', '실지급액'];
const MADE = [ // [이름, 근무일수, 근무시간, 연장, 야간, 휴일, 시급, 지급 항목, 공제 항목]
  ['김보기', 22, 209, 12, 0, 0, 11000, [2299000, 198000, 0, 0, 0, 0], [118600, 89760, 11790, 22470, 35600, 3560]],
  ['이하늘', 22, 209, 8, 10, 8, 12000, [2508000, 144000, 60000, 144000, 0, 0], [135660, 102670, 13490, 25700, 64310, 6430]],
  ['박구름', 22, 209, 0, 0, 0, 11000, [2299000, 0, 0, 0, 200000, 0], [109200, 82640, 10850, 20690, 28600, 2860]],
  ['최나무', 12, 48, null, null, null, 11000, [528000, null, null, null, null, null], [null, null, null, 4750, null, null]],
  ['정바다', 22, 209, 5.5, 0, 0, 13000, [2717000, 107250, 0, 0, 200000, 500000], [null, 119500, 15700, 29910, 103400, 10340]],
  ['김보기', 22, 209, 3, 0, 0, 11000, [2299000, 49500, 0, 0, 0, 0], [111550, 84420, 11090, 21130, 30200, 3020]],
];
const plus = list => list.reduce((sum, x) => sum + (x ?? 0), 0);
export const LEDGER = MADE.map(([name, days, hours, over, night, off, rate, paid, cut], i) => [i + 1, 101 + i, name, '2026년 12월', '2027-01-08', days, hours, over, night, off, rate, ...paid, plus(paid), ...cut, plus(cut), plus(paid) - plus(cut)]);
// 명세서 시트의 자리. [줄, A열의 이름, C열의 이름]
export const SLIP = [[5, '사번', '이름'], [6, '급여월', '지급일'], [7, '근무일수', '근무시간'], [8, '연장시간', '야간시간'], [9, '휴일시간', '시급']];
export const SUMS = [[12, '기본급', '국민연금'], [13, '연장수당', '건강보험'], [14, '야간수당', '장기요양'], [15, '휴일수당', '고용보험'], [16, '차량유지비', '소득세'], [17, '상여금', '지방소득세'], [20, '지급합계', '공제합계'], [21, '실지급액']];
export const WAYS = [[25, '연장수당', '연장시간', 'B8', 1.5], [26, '야간수당', '야간시간', 'D8', 0.5], [27, '휴일수당', '휴일시간', 'B9', 1.5]]; // [줄, 이름, 시간, 시간이 있는 칸, 곱하는 수]. 24줄의 기본급은 식이 다르다(BASE)

const h = text => f(text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'));
const won = n => n.toLocaleString('ko-KR');
const of = (no, title) => LEDGER[no - 1][TITLES.indexOf(title)];
const shown = x => (typeof x === 'number' ? won(x) : String(x ?? 0).replace(/-(\d\d-\d\d)$/, '-<span class="keep">$1</span>')); // 빈칸을 가져오면 0 이 된다. 날짜는 좁은 화면에서 해 뒤에서만 나뉜다
const line = right => ([row, a, b]) => `<tr><td>${row}</td>${[a, b].map(x => (x ? `<td>${x}</td><td class="to${right ? ' r' : ''}">${shown(of(1, x))}</td>` : '<td></td><td></td>')).join('')}</tr>`;
const few = ['순번', '사번', '이름', '기본급', '연장수당', '실지급액'];
const more = (path, text) => `<a href="${path}">${text}</a>`;

export default {
  slug: 'payslips-from-payroll-excel',
  title: '급여대장 엑셀 하나로 임금명세서를 사람마다 뽑는 법: 찾는 식과 한 번에 인쇄',
  desc: '한 표에 모두 든 급여대장을 한 사람 한 장으로 나누는 엑셀 식입니다. 번호만 바꾸면 되는 명세서, 0인 항목 감추기, 계산방법 적기, 매크로 없이 모두 한 번에 인쇄하기, 보내기 전에 볼 것까지 적었습니다.',
  h1: '급여대장 엑셀 하나로 임금명세서를 사람마다 뽑는 법',
  lead: '급여대장은 한 사람이 한 줄인데, 명세서는 한 사람에 한 장입니다. 노란 칸의 번호만 바꾸면 그 사람 것이 되는 명세서를 만들고, 매크로 없이 모두 한 번에 인쇄해 보세요.',
  top: probe({
    name: 'payslips',
    height: 450,
    cut: true,
    alt: '직원 이름을 고르는 칸 아래에 한 분의 임금명세서가 펼쳐진 화면. 지급 항목과 공제 항목마다 금액이 있고, 연장근로수당이 몇 시간을 어떻게 셈한 것인지와 실지급액이 적혀 있다',
    title: '파일만 고르면 사람마다 한 장씩',
    href: '/excel/payslips',
    button: '급여대장으로 명세서 만들기',
    note: '지어낸 급여대장으로 해 본 화면입니다.',
  }, '쓰시던 급여대장 엑셀을 고르면 적힌 금액을 사람마다 나누어 담고, 합계가 맞는지 맞춰 본 다음 PDF로 드립니다. 보험료와 세금은 계산하지 않습니다.'),
  blocks: [
    {
      id: 'ready',
      h2: '시트 두 개를 이렇게 놓기',
      html: `<ol>
<li>급여대장 파일을 복사해 두고, 복사한 것에서 하세요. 급여대장이 든 시트의 이름을 <b>급여대장</b>으로 바꿉니다.</li>
<li>맨 앞의 A열에 <b>순번</b>을 1, 2, 3으로 적습니다. 없으면 열을 하나 끼우세요. 합계 줄에는 적지 않습니다.</li>
<li>새 시트를 만들어 이름을 <b>명세서</b>로 바꾸고, 둘째 표처럼 항목 이름만 적습니다. 급여대장의 제목을 복사해 붙이면 글자가 어긋나지 않습니다.</li>
<li>명세서의 A~D열을 고르고 <b>페이지 레이아웃 > 인쇄 영역 > 인쇄 영역 설정</b>을 누릅니다. E열부터는 인쇄되지 않아 확인하는 식을 적기 좋습니다.</li>
</ol>
<figure><table><thead><tr>${few.map(x => `<th>${String.fromCharCode(65 + TITLES.indexOf(x))}열<br>${x}</th>`).join('')}</tr></thead><tbody>
${LEDGER.map((_, i) => `<tr>${few.map((x, c) => `<td class="${c > 2 ? 'r' : 'keep'}">${c > 2 ? won(of(i + 1, x) ?? 0).replace(/^0$/, of(i + 1, x) === null ? '' : '0') : of(i + 1, x)}</td>`).join('')}</tr>`).join('\n')}
</tbody></table><figcaption>지어낸 급여대장의 일부입니다. D~K열은 급여월, 지급일, 일한 날과 시간, 시급이고 L~Q열은 지급 항목, S~X열은 공제 항목입니다. 급여월과 지급일도 열로 두면 같은 식으로 가져옵니다.</figcaption></figure>
<figure><table><thead><tr><th>줄</th><th>A열</th><th>B열</th><th>C열</th><th>D열</th></tr></thead><tbody>
<tr><td>4</td><td>순번</td><td style="background:var(--yellow)"><b>1</b></td><td></td><td></td></tr>
${SLIP.map(line()).join('\n')}
<tr><td>11</td><td><b>지급</b></td><td><b>금액</b></td><td><b>공제</b></td><td><b>금액</b></td></tr>
${SUMS.map(line(true)).join('\n')}
</tbody></table><figcaption>명세서 시트입니다. 노란 칸에 번호를 적으면 파란 칸은 식이 채웁니다.</figcaption></figure>
<p>명세서에 꼭 적을 것은 여섯 가지입니다. 누구의 것인지, 지급일, 임금 총액, 항목마다의 금액, 시간에 따라 달라지는 항목의 계산방법, 공제한 항목마다의 금액과 총액입니다. 주민등록번호는 적지 마세요. 자세한 것은 <a href="/guide/how-to-write-payslips#six">임금명세서 쓰는 법</a>에 있습니다.</p>
<p>처음부터 만들기 번거로우시면, 명세서와 모두 인쇄까지 되어 있는 <a href="/excel/payroll">무료 급여대장 엑셀</a>을 받아 쓰셔도 됩니다.</p>`,
    },
    {
      id: 'find',
      h2: '번호로 그 사람 것을 가져오기',
      html: `<p>B4를 노랗게 칠하고 1을 적습니다. B5에 이 식을 적고, 복사해서 값이 들어갈 나머지 칸(B6~B9, D5~D9, B12~B21, D12~D20)에 붙여 넣으세요.</p>
<p>${h(ITEM)}</p>
<p class="on-pc"><span>식을 한 번 누르면 통째로 골라집니다. 그대로 <b>Ctrl+C</b>를 누르면 복사됩니다.</span></p>
<p>앞의 MATCH가 그 사람의 줄을, 뒤의 MATCH가 항목의 열을 찾습니다. B4를 2로 바꾸면 둘째 분의 명세서가 됩니다.</p>
<ul>
<li><b>#N/A가 나오면</b><br>한두 칸만 그러면 항목 이름이 급여대장의 제목과 다른 것입니다. <a href="/guide/vlookup-na-error#space">띄어쓰기 하나</a>만 달라도 그렇습니다. 모든 칸이 그러면 급여대장에 그 번호가 없거나, 100줄보다 아래에 있는 것입니다. IFERROR로 감추면 공제 항목이 빠져도 모르게 되니, 감추지 말고 이름을 맞추세요.</li>
<li><b>#REF!가 나오거나 급여대장이 100줄을 넘으면</b><br>식이 급여대장의 Z열과 100줄까지만 보기 때문입니다. Z열 뒤의 항목은 #REF!가, 100줄 아래의 분은 #N/A가 나옵니다. 급여대장이 AG열, 250줄까지 있으면 B5의 식에서 <b>$Z$100</b>을 <b>$AG$300</b>으로, <b>$A$100</b>을 <b>$A$300</b>으로 바꾸고 다시 복사해 붙이세요. <a href="#gather">위로 모으는 식</a>도 <b>100</b> 두 곳을 같은 수로 바꿉니다. 그대로 두면 100줄 아래의 분은 항목 이름이 빈칸으로 나옵니다.</li>
<li><b>제목이 첫 줄이 아니면</b><br>B5의 식 끝에 있는 <b>$1:$1</b>을 제목이 있는 줄로 바꾸고, 다시 복사해 붙이세요. 넷째 줄이면 <b>$4:$4</b>입니다.</li>
<li><b>같은 제목이 두 번 나오면</b><br>왼쪽 것만 찾습니다. 지급에도 공제에도 '합계'가 있으면 '지급합계', '공제합계'로 고쳐 적으세요.</li>
<li><b>이름으로 찾지 않는 까닭</b><br>이름이 같은 분이 계시면 먼저 나오는 한 분만 찾습니다. 위의 급여대장에서 ${of(6, '이름')}로 찾으면 늘 사번 ${of(1, '사번')}의 ${won(of(1, '실지급액'))}원이 나오고, 사번 ${of(6, '사번')}의 ${won(of(6, '실지급액'))}원은 나오지 않습니다. 순번 대신 사번으로 찾으시려면 <b>$A$1:$A$100</b>을 <b>$B$1:$B$100</b>으로 바꾸세요.</li>
</ul>
<p>${help('functions/match-function', 'MATCH 함수 (마이크로소프트 도움말)')}</p>`,
    },
    {
      id: 'blank',
      h2: '빈칸이 0으로, 날짜가 46395로 나올 때',
      html: `<ul>
<li><b>0을 감추려면</b><br>금액 칸을 고르고 <b>Ctrl+1</b>을 누른 다음 '사용자 지정'에 <b>#,##0;-#,##0;;@</b>를 적습니다. 화면에도 종이에도 나오지 않습니다. 시간 칸에 쓰면 5.5시간이 6으로 보이니 금액에만 쓰세요.</li>
<li><b>항목 이름까지 감추려면</b><br>A12부터 B19까지 고르고 <b>조건부 서식 > 새 규칙</b>에서 수식을 쓰는 것을 골라 ${h(ZERO)}을 적습니다. 표시 형식은 <b>;;;</b>로 정합니다. 공제 쪽은 C12부터 D19까지 고르고 $B12를 $D12로 바꿔 적습니다. 빈 줄까지 없애려면 <a href="#gather">위로 모으는 식</a>을 쓰세요.</li>
<li><b>날짜가 46395로 나오면</b><br>엑셀은 날짜를 날수로 담아 둡니다. 표시 형식을 날짜로 바꾸면 2027-01-08로 보입니다.</li>
<li><b>부서처럼 글자가 들어갈 칸이 0이면</b><br>그 칸의 식 맨 뒤에 <b>&amp;""</b>를 붙이면 빈칸이 됩니다.</li>
</ul>
<p>${more('https://support.microsoft.com/ko-kr/office/0-%EA%B0%92-%ED%91%9C%EC%8B%9C-%EB%98%90%EB%8A%94-%EC%88%A8%EA%B8%B0%EA%B8%B0-3ec7a433-46b8-4516-8085-a00e9e476b03', '0 값 표시 또는 숨기기 (마이크로소프트 도움말)')}</p>`,
    },
    {
      id: 'how',
      h2: '계산방법을 글로 적어 주는 식',
      html: `<p>연장·야간·휴일수당은 몇 시간을 어떻게 셈했는지도 적습니다. A25에 연장수당이라고 적고 B25에 이 식을 적으면, ${of(1, '이름')} 님은 '${of(1, '연장시간')}시간 × ${won(of(1, '시급'))}원 × 1.5'로 나옵니다. 연장이 없는 분은 빈칸이 됩니다.</p>
<p>${h(WAY)}</p>
<p>다른 줄은 B8 세 곳과 뒤의 1.5만 바꾸면 됩니다. 칸째 복사하지 말고 식의 글자만 복사하세요. 칸째 붙이면 시급을 보는 D9도 밀립니다. ${of(2, '이름')} 님의 것으로 보면 이렇습니다.</p>
<figure><table><thead><tr><th>줄</th><th>시간 칸</th><th>곱하는 수</th><th>나오는 글</th></tr></thead><tbody>
${WAYS.map(([row, name, time, cell, times]) => `<tr><td class="keep">${row} ${name}</td><td>${cell}</td><td>${times}</td><td class="to keep">${of(2, time)}시간 × ${won(of(2, '시급'))}원 × ${times}</td></tr>`).join('\n')}
</tbody></table></figure>
<p><b>시급으로 주는 분의 기본급</b>도 계산방법을 적습니다. A24에 기본급이라고 적고 B24에는 이 식을 적으세요. ${of(4, '이름')} 님은 '${of(4, '근무시간')}시간 × ${won(of(4, '시급'))}원'으로 나옵니다. 월급으로 정해 매달 같은 기본급은 <a href="/guide/how-to-write-payslips#ways">적지 않아도 됩니다</a>.</p>
<p>${h(BASE)}</p>
<p>근무시간에 시급을 곱한 값이 B12의 기본급과 맞을 때만 나오는 식입니다. 식대나 직책수당까지 넣어서 구한 시급이면 곱한 값이 기본급과 달라서 빈칸이 됩니다. 시급으로 주는 분인데 빈칸이면 급여대장의 근무시간과 시급을 보세요.</p>
<ul>
<li><b>TEXT를 쓰는 까닭</b><br>그냥 이으면 12000원, 46395로 나옵니다. <b>TEXT(D9,"#,##0")</b>은 쉼표를, <b>TEXT(D6,"yyyy년 m월 d일")</b>은 날짜 모양을 넣어 줍니다.</li>
<li><b>곱하는 수</b><br>급여대장에서 정말로 곱한 수를 적으세요. 직원이 4명 이하인 가게는 <a href="/guide/how-to-write-payslips#four">다를 수 있습니다</a>. 얼마를 곱해야 하는지는 고용노동부 1350에 물어보세요.</li>
<li><b>시급에 소수가 있으면</b><br>식 속의 <b>"#,##0"</b> 뒤에 <b>&amp;IF(D9=INT(D9),"",".##")</b>를 붙이세요. 13,876.5원이 13,877원으로 바뀌어 나오지 않습니다.</li>
<li><b>시간을 12:30처럼 적은 급여대장이면</b><br>식 속의 <b>B8&amp;</b>를 <b>ROUND(B8*24,2)&amp;</b>로 바꾸면 12.5시간으로 나옵니다. 기본급의 식은 <b>D7*D9</b>를 <b>D7*24*D9</b>로, <b>&gt;D7</b>을 <b>&gt;D7*24</b>로, <b>D7&amp;</b>를 <b>ROUND(D7*24,2)&amp;</b>로 바꿉니다.</li>
</ul>
<p>${help('include-text-in-formulas', '수식에 텍스트 포함 (마이크로소프트 도움말)')}</p>`,
    },
    {
      id: 'gather',
      h2: '0이 아닌 항목만 위로 모으기',
      html: `<p>E12부터 E19까지 1에서 8을 적어 둡니다. A12에 항목 이름 대신 이 식을 적고 19줄까지 채우세요. 금액 칸의 식은 그대로 둡니다.</p>
<p>${h(PAID)}</p>
<p>엑셀 2021이나 마이크로소프트 365라면 A13부터 A19까지 비워 두고, A12 한 칸에만 이 식을 적으면 됩니다. 아래로 저절로 채워지고 E열의 번호도 필요 없습니다.</p>
<p>${h(PAID_NEW)}</p>
<p>C12의 공제 항목에는 같은 식에서 <b>$L$</b> 두 곳을 <b>$S$</b>로, <b>$Q$</b> 두 곳을 <b>$X$</b>로 바꿔 적습니다. 지급 항목이 L~Q열, 공제 항목이 S~X열에 있기 때문입니다. 쓰시는 급여대장의 열에 맞추세요. 제목이 첫 줄이 아니면 앞의 식은 <b>$1:$1</b>을, 뒤의 식은 <b>$L$1:$Q$1</b>을 제목이 있는 줄로 바꿉니다. 이것은 Ctrl+H로 바꾸지 말고 칸에서 직접 고치세요. <b>$Q$100</b>까지 함께 바뀝니다.</p>
<ul>
<li><b>1을 금액으로 나누는 까닭</b><br>0과 빈칸, '-' 같은 글자는 나누면 오류가 되어 빠집니다. 돌려받는 세금 -52,000처럼 0보다 작은 금액은 남습니다.</li>
<li><b>#NAME?이 나오면</b><br>FILTER가 없는 엑셀입니다. 앞의 식은 옛 엑셀에서도 됩니다.</li>
<li><b>항목이 여덟 개를 넘는 분이 있으면</b><br>뒤의 것이 빠집니다. F20에 아래의 식을 적어 두면 '항목이 빠짐'이라고 나옵니다.</li>
</ul>
<p>${h(CHECK)}</p>`,
    },
    {
      id: 'all',
      h2: '매크로 없이 모두 한 번에 인쇄하기',
      html: `<p>같은 명세서를 아래로 되풀이해서 놓고, 몇 번째 장인지를 세어 순번으로 씁니다. 한 장은 40줄입니다. 명세서가 더 길면 아래의 40을 모두 그 줄 수로 바꾸세요.</p>
<ol>
<li>명세서 시트를 하나 복사하고 이름을 <b>모두</b>로 바꿉니다.</li>
<li>모두 시트에서 <b>Ctrl+H</b>를 누르고 <b>$B$4</b>를 <b>B4</b>로 모두 바꿉니다. 이제 장마다 제 노란 칸을 보게 됩니다.</li>
<li>B4에 1 대신 ${h(PAGE)}을 적습니다.</li>
<li>1~40줄을 줄째 복사하고, 사람 수에 40을 곱한 줄까지 골라 한 번에 붙여 넣습니다. 여섯 분이면 41~240줄입니다.</li>
<li>41줄, 81줄, 121줄처럼 새 장이 시작하는 줄을 하나씩 고르고 <b>페이지 레이아웃 > 나누기 > 페이지 나누기 삽입</b>을 누릅니다.</li>
<li>인쇄 미리 보기에서 쪽 수가 사람 수와 같은지 봅니다. 두 배로 나오면 너비가 넘친 것이니 인쇄 영역을 보고 배율을 줄이세요.</li>
</ol>
<p>빠진 분이 없는지는 F1에 이 식을 적어 봅니다. 급여대장의 실지급액 합계와 같아야 합니다.</p>
<p>${h(TOTAL)}</p>
<ul>
<li><b>몇 분 것만 뽑으려면</b><br>앞 장들의 노란 칸에 번호를 직접 적고, 그 쪽까지만 인쇄하세요.</li>
<li><b>쪽이 나뉘지 않으면</b><br>'한 페이지에 맞추기'가 켜져 있으면 나눈 자리가 듣지 않습니다. 끄고 배율로 맞추세요.</li>
<li><b>사람이 많으면</b><br>복사하기 전에 1~40줄의 높이를 18로, 위아래 여백을 2cm로 정하세요. A4 한 장에 40줄이 꼭 맞아 나누기를 넣지 않아도 됩니다. 프린터에 따라 조금씩 다르니, 마지막 장도 제목이 맨 위에 오는지 보세요.</li>
</ul>
<p>${help('insert-move-or-delete-page-breaks-in-a-sheet', '페이지 나누기 삽입 (마이크로소프트 도움말)')}</p>`,
    },
    {
      id: 'wrong',
      h2: '급여대장이 조금 다르게 생겼을 때',
      html: `<ul>
<li><b>제목이 두 줄이고 칸이 합쳐져 있으면</b><br>합친 칸의 글자는 왼쪽 위 칸에만 들어 있습니다. 제목 밑에 빈 줄을 하나 끼우고 A3에 ${h(HEAD)}를 적어 오른쪽 끝까지 채우면 제목이 한 줄로 모입니다. 명세서의 식에서는 <b>$1:$1</b>을 <b>$3:$3</b>으로 바꾸세요.</li>
<li><b>한 사람이 두세 줄이면</b><br>순번은 첫째 줄에만 적습니다. 둘째 줄에 있는 항목은 아래의 식으로 가져옵니다. 한 줄 아래를 보고, 제목도 둘째 줄에서 찾습니다. 식 속의 <b>A5</b>는 항목 이름이 적힌 왼쪽 칸이니, B15에 적으시면 <b>A15</b>로 바꾸세요. 셋째 줄이면 <b>+1</b>을 <b>+2</b>로, <b>$2:$2</b>를 <b>$3:$3</b>으로 바꿉니다. <a href="#gather">위로 모으는 식</a>은 한 사람이 한 줄일 때만 됩니다.<br>${h(LOWER)}</li>
<li><b>달마다 시트가 따로 있으면</b><br>급여대장 시트를 복사해 1월 것을 만들어도 명세서는 예전 시트를 봅니다. 명세서와 모두 시트에서 Ctrl+H로 <b>급여대장!</b>을 <b>'1월'!</b>로 모두 바꾸세요. 작은따옴표까지 적습니다.</li>
<li><b>합계가 적힌 금액보다 적으면</b><br>글자로 들어 있는 금액은 더해지지 않습니다. 급여대장의 합계도 함께 틀려 있어서 F20으로는 알 수 없습니다. <a href="/guide/excel-total-is-wrong#text">글자를 숫자로 바꾸는 법</a>을 보세요.</li>
</ul>`,
    },
    {
      id: 'send',
      h2: '보내기 전에: 엑셀 파일째 보내지 않기',
      html: `<p>이 파일을 메일이나 카톡으로 그대로 보내면 모두의 급여가 함께 갑니다. 이 두 가지도 마찬가지입니다.</p>
<ul>
<li><b>급여대장 시트를 숨긴 파일</b><br>받은 분이 <a href="/guide/mask-names-in-excel#left">숨기기를 취소하면</a> 그대로 보입니다.</li>
<li><b>명세서 시트만 새 파일로 옮긴 것</b><br>식이 원래 파일을 보게 됩니다. 엑셀은 처음 설정대로면 그 식이 보던 칸의 값을 새 파일에 함께 저장합니다. 화면에는 한 분 것만 보여도 급여대장의 다른 줄이 따라갈 수 있습니다.</li>
</ul>
<p>둘 가운데 하나로 보내세요.</p>
<ol>
<li><b>PDF</b><br>명세서 시트에서 번호를 바꾸고 그 시트만 PDF로 저장합니다. 모두 시트의 PDF에는 모든 분의 것이 들어 있으니 인쇄할 때만 쓰세요.</li>
<li><b>값만 붙인 새 엑셀</b><br>명세서의 A1부터 D40까지 복사해 새 파일에 <b>값과 서식</b>만 붙여 넣습니다. 칸을 눌렀을 때 식이 보이지 않아야 합니다.</li>
</ol>
<p>보내기 전에 그 파일을 열어 이름과 쪽 수를 한 번 더 보세요. ${more('https://support.microsoft.com/ko-kr/office/%EC%88%98%EC%8B%9D%EC%9D%84-%EA%B2%B0%EA%B3%BC%EA%B0%92%EC%9C%BC%EB%A1%9C-%EB%B0%94%EA%BE%B8%EA%B8%B0-38001951-c0e8-4fbd-9048-37ef81e2891e', '수식을 결과로 바꾸기')}, ${more('https://learn.microsoft.com/ko-kr/office/troubleshoot/excel/external-links-calculated-open-workbook-earlier-version-excel', '다른 파일의 값을 담아 두는 것')} (마이크로소프트 도움말)</p>`,
    },
    {
      id: 'word',
      h2: '워드의 편지 병합으로 하는 길',
      html: `<p>명세서 모양을 워드로 만들어 두셨다면 편지 병합(메일 머지)으로도 됩니다. 첫 줄이 제목인 급여대장을 받는 사람 목록으로 고르고 빈자리마다 항목을 끼워 넣으면 한 분에 한 장씩 나옵니다. 쉼표와 날짜 모양은 따라오지 않아 자리마다 정해야 하고, 0인 항목도 그대로 나옵니다. ${more('https://support.microsoft.com/ko-kr/word/mail-merge-using-an-excel-spreadsheet', '엑셀 표로 편지 병합하기')}, ${more('https://learn.microsoft.com/ko-kr/office/troubleshoot/excel/excel-data-not-retain-formatting-mail-merge', '쉼표가 사라질 때')} (마이크로소프트 도움말)</p>`,
    },
  ],
  faq: [
    ['다음 달에는 처음부터 다시 만드나요?', '아닙니다. 급여대장 시트의 내용만 Delete 키로 지우고 새 달의 것을 붙여 넣으면 명세서도 따라 바뀝니다. 시트를 지우고 새로 만들면 식이 모두 <a href="/guide/excel-error-meanings#ref">#REF!</a>가 됩니다. 지난달 것은 파일을 따로 저장해 두시면 됩니다.'],
    ['직원이 늘거나 줄면 무엇을 고치나요?', '명세서 시트는 고칠 것이 없습니다. 모두 시트는 마지막 40줄을 복사해 바로 아래에 붙이고, 붙인 첫 줄에 <b>페이지 나누기</b>를 하나 더 넣으세요. 일곱째 분이면 241줄입니다. 나눈 자리는 줄을 복사해도 따라오지 않아서, 빠뜨리면 앞 분의 종이에 이어 찍힙니다. 직원이 줄면 #N/A만 나오는 남는 장을 지우세요. 중간에 줄을 끼우면 그 아래 장이 모두 밀립니다.'],
    ['세무사 사무소에서 받은 급여대장도 되나요?', '한 분이 한 줄이면 순번만 넣고 그대로 됩니다. 제목이 합쳐져 있거나 한 분이 두 줄이면 <a href="#wrong">다르게 생겼을 때</a>를 보세요. 손이 많이 가면 <a href="/excel/payslips">급여대장으로 명세서 만들기</a>에 파일을 넣어 보셔도 됩니다.'],
    asked[0],
    ...BUSINESS ? [['쓰던 급여대장에 맞춘 엑셀을 만들어 주실 수 있나요?', `네. 급여대장에 적힌 금액이 한 분에 한 장씩 명세서로 나뉘게 만들어 드립니다. ${won(EXCEL_PRICE)}원부터이고 부가세가 들어 있습니다. 급여와 보험료, 세금을 계산해 드리는 일은 하지 않습니다. <a href="/custom/excel">엑셀 예시와 값</a>을 먼저 보세요.`]] : [],
  ],
  next: { href: '/excel/payslips', text: '급여대장으로 명세서 만들기 (무료)' },
  phone: null,
};

// 본 도움말(마이크로소프트, 2026년 12월, 검색 요약으로)
//  MATCH: 0 이면 똑같은 첫 번째 값을 찾고 없으면 #N/A  https://support.microsoft.com/ko-kr/excel/functions/match-function
//  INDEX  https://support.microsoft.com/ko-kr/office/index-%ED%95%A8%EC%88%98-a5dcf0dd-996d-40a4-a822-b56b061328bd
//  INDEX 와 MATCH 둘로 줄과 열을 찾기, 열 제목은 겹치지 않아야 함  https://learn.microsoft.com/ko-kr/answers/questions/4837332/question-4837332
//  0 값 숨기기  https://support.microsoft.com/ko-kr/office/0-%EA%B0%92-%ED%91%9C%EC%8B%9C-%EB%98%90%EB%8A%94-%EC%88%A8%EA%B8%B0%EA%B8%B0-3ec7a433-46b8-4516-8085-a00e9e476b03
//  ;;; 로 칸의 값 감추기  https://support.microsoft.com/ko-kr/excel/display-or-hide-cell-values
//  조건부 서식  https://support.microsoft.com/ko-kr/excel/use-conditional-formatting-to-highlight-information-in-excel
//  TEXT  https://support.microsoft.com/ko-kr/excel/functions/text-function  https://support.microsoft.com/ko-kr/excel/include-text-in-formulas
//  SMALL: 개수를 넘으면 #NUM!  https://support.microsoft.com/ko-kr/excel/functions/small-function
//  SUMPRODUCT: 쉼표 대신 셈표를 쓸 수 있음  https://support.microsoft.com/ko-kr/excel/functions/sumproduct-function
//  FILTER: 엑셀 2021부터  https://support.microsoft.com/ko-kr/excel/functions/filter-function  https://support.microsoft.com/en-us/excel/excel-functions-alphabetical
//  ROW  https://support.microsoft.com/ko-kr/excel/row-function
//  쪽 나누기  https://support.microsoft.com/ko-kr/excel/insert-move-or-delete-page-breaks-in-a-sheet
//  맞춤을 켜면 손으로 넣은 나누기가 듣지 않음  https://support.microsoft.com/en-us/office/scale-a-worksheet-34a91eb5-8b4e-4a8a-ab28-b6492012eaae
//  인쇄 영역  https://support.microsoft.com/ko-kr/office/%EC%9B%8C%ED%81%AC%EC%8B%9C%ED%8A%B8%EC%97%90%EC%84%9C-%EC%9D%B8%EC%87%84-%EC%98%81%EC%97%AD-%EB%B3%80%EA%B2%BD-%EB%98%90%EB%8A%94-%EC%A7%80%EC%9A%B0%EA%B8%B0-27048af8-a321-416d-ba1b-e99ae2182a7e
//  지금 보는 시트만 PDF 로  https://support.microsoft.com/ko-kr/excel/print-a-sheet-or-workbook
//  합친 칸은 왼쪽 위 값만 남음  https://support.microsoft.com/ko-kr/office/excel%EC%97%90%EC%84%9C-%EC%85%80-%EB%B3%91%ED%95%A9-%EB%B0%8F-%EB%B3%91%ED%95%A9-%ED%95%B4%EC%A0%9C-5cbd15d5-9375-4540-907f-c673a93fcedf
//  바꾸기(Ctrl+H)  https://support.microsoft.com/en-us/excel/get-started/find-or-replace-text-and-numbers-on-a-worksheet
//  붙여넣기에서 값과 서식만  https://support.microsoft.com/ko-kr/excel/paste-options
//  수식을 결과로 바꾸기  https://support.microsoft.com/ko-kr/office/%EC%88%98%EC%8B%9D%EC%9D%84-%EA%B2%B0%EA%B3%BC%EA%B0%92%EC%9C%BC%EB%A1%9C-%EB%B0%94%EA%BE%B8%EA%B8%B0-38001951-c0e8-4fbd-9048-37ef81e2891e
//  다른 파일의 값을 숨은 표로 함께 저장함(처음 설정)  https://learn.microsoft.com/ko-kr/office/troubleshoot/excel/external-links-calculated-open-workbook-earlier-version-excel  https://learn.microsoft.com/en-us/office/vba/api/excel.workbook.savelinkvalues
//  새 함수가 옛 엑셀에서 _xlfn. 으로 보임  https://support.microsoft.com/en-us/office/issue-an-xlfn-prefix-is-displayed-in-front-of-a-formula-882f1ef7-68fb-4fcd-8d54-9fbb77fd5025
//  엑셀 표로 편지 병합  https://support.microsoft.com/ko-kr/word/mail-merge-using-an-excel-spreadsheet
//  편지 병합에서 숫자 모양이 사라짐  https://learn.microsoft.com/ko-kr/office/troubleshoot/excel/excel-data-not-retain-formatting-mail-merge
// 정하지 못한 것: 워드 한국어판의 탭 이름(글마다 '편지'와 '우편물'로 다르다). 그래서 글에 적지 않았다
