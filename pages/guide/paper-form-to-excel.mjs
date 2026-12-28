// 엑셀의 메뉴 이름과 하는 일은 2026년 12월에 마이크로소프트 도움말(support.microsoft.com)에서 보았다
// 읽은 것: 그림에서 데이터 삽입(되는 말 21가지에 한국어가 없다), 열 너비 및 행 높이 변경(페이지 레이아웃 보기에서는 cm 로 적는다), 셀의 단위 변경(옵션 > 고급 > 표시),
// 보호된 워크시트의 특정 영역 잠금 해제(칸은 처음부터 잠금이고 시트를 보호해야 잠긴다), 워크시트 배율 조정
// 칸의 자리는 그림의 주문서(xl-order.png)와 같다: A·B 품목, C 단위, D 수량, E 값, F 금액, G 비고. 10행부터 19행이 품목, F20 합계, F21 계약금, F22 남은 돈
// 식은 LibreOffice 로 셈해 301,000원과 201,000원을 확인했다. 진짜 엑셀에서는 아직 열어 보지 않았다
import { f, help } from '../check/probe.mjs';
import { BUSINESS, EXCEL_PRICE } from '../config.mjs';

export const AMOUNT = '=IF(OR(D10="",E10=""),"",D10*E10)'; // F10
export const TOTAL = '=SUM(F10:F19)'; // F20
export const LEFT = '=F20-F21'; // F22
export const LIST = '=품목표!$A$2:$A$31'; // 품목 칸의 목록
export const UNIT = '=IF(A10="","",VLOOKUP(A10,품목표!$A$2:$C$31,2,FALSE))'; // C10
export const PRICE = '=IF(A10="","",VLOOKUP(A10,품목표!$A$2:$C$31,3,FALSE))'; // E10

// 세로줄 모으기. 위 칸과 아래 표의 세로줄을 모두 내려 그으면 엑셀의 열이 된다. 단위는 cm 이고 더하면 18이다
export const WIDTHS = [2.2, 3, 1.7, 1.7, 2.2, 2.8, 4.4];
const LEFT_EDGE = 30;
const CM = 640 / 18;
const edges = WIDTHS.reduce((all, w) => [...all, all.at(-1) + w], [0]);
const x = i => Math.round((LEFT_EDGE + edges[i] * CM) * 10) / 10; // i 번째 세로줄
const box = (a, b, y, h, fill) => `<rect x="${x(a)}" y="${y}" width="${(x(b) - x(a)).toFixed(1)}" height="${h}" fill="${fill}" stroke="#15233c" stroke-width="2"/>`;
// 글자는 빨간 점선 위에 얹고 바탕색으로 테를 둘러, 줄이 지나가도 읽히게 한다
const word = (a, b, y, fill, text, weight = 600) => `<text x="${(x(a) + x(b)) / 2}" y="${y}" text-anchor="middle" font-size="26" font-weight="${weight}" fill="#15233c" stroke="${fill}" stroke-width="12" stroke-linejoin="round" paint-order="stroke">${text}</text>`;
const shade = i => (i % 2 ? '#fff' : '#e9f0fb');
const HEAD = [[0, 1, '날짜'], [1, 4, '1월 5일'], [4, 5, '손님'], [5, 7, '김예시']];
const TABLE = [[0, 2, '품목'], [2, 3, '단위'], [3, 4, '수량'], [4, 5, '값'], [5, 6, '금액'], [6, 7, '비고']];
const drawing = `<svg viewBox="0 0 700 440" role="img" aria-label="종이 양식의 위 칸과 아래 표에 있는 세로줄을 모두 아래로 내려 그어, A부터 G까지 일곱 열로 나눈 그림" style="display:block;width:100%;max-width:560px">
${HEAD.map(([a, b], i) => box(a, b, 20, 56, shade(i))).join('')}
${TABLE.map(([a, b]) => box(a, b, 96, 52, '#e9f0fb')).join('')}${[148, 192].map(y => TABLE.map(([a, b]) => box(a, b, y, 44, '#fff')).join('')).join('')}
${edges.map((_, i) => `<line x1="${x(i)}" y1="20" x2="${x(i)}" y2="300" stroke="#c43328" stroke-width="3" stroke-dasharray="7 6"/>`).join('')}
${HEAD.map(([a, b, t], i) => word(a, b, 57, shade(i), t, i % 2 ? 400 : 600)).join('')}${TABLE.map(([a, b, t]) => word(a, b, 131, '#e9f0fb', t)).join('')}
${WIDTHS.map((w, i) => `<rect x="${x(i)}" y="300" width="${(x(i + 1) - x(i)).toFixed(1)}" height="48" fill="#1b4c9e" stroke="#fff" stroke-width="2"/><text x="${(x(i) + x(i + 1)) / 2}" y="334" text-anchor="middle" font-size="28" font-weight="700" fill="#fff">${'ABCDEFG'[i]}</text><text x="${(x(i) + x(i + 1)) / 2}" y="380" text-anchor="middle" font-size="25" fill="#15233c">${w}</text>`).join('')}
<text x="350" y="424" text-anchor="middle" font-size="26" fill="#55627a">열 너비(cm), 더하면 18cm</text>
</svg>`;

const row = (cell, formula, does) => `<li><b>${cell}</b><br>${f(formula)}<br>${does}</li>`;

export default {
  slug: 'paper-form-to-excel',
  title: '종이 양식을 엑셀로 만드는 법, 칸 크기와 계산식, A4 인쇄까지',
  desc: '쓰던 종이 양식을 같은 모양의 엑셀로 옮기는 순서입니다. 세로줄로 열을 나누는 법, 칸 너비를 cm로 맞추는 법, 금액과 합계 식, 품목을 고르면 값이 나오게 하는 법, 식 잠그기, A4 한 장에 뽑기까지 주문서로 보여 줍니다.',
  h1: '종이 양식을 엑셀로 옮기는 법',
  lead: '세로줄을 모두 내려 그어 열을 나누고, 자로 잰 너비를 cm로 적으면 쓰던 종이와 같은 모양이 됩니다. 곱하고 더하는 일은 식 세 개면 끝납니다. 떡집 주문서 한 장으로 보여 드립니다.',
  blocks: [
    {
      h2: '사진을 찍으면 바로 엑셀이 되지 않나요?',
      html: `<p>엑셀에는 사진 속 표를 칸으로 옮겨 주는 '그림에서 데이터'가 있습니다. 그런데 ${help('insert-data-from-picture', '되는 말 21가지')}에 한국어가 없습니다(2026년 12월). 숫자만 있는 표라면 써 볼 만합니다.</p>
<p>AI에 사진을 주고 표로 만들어 달라고 할 수도 있습니다. 글자는 옮겨 주지만 칸 크기와 종이에 뽑은 모양은 직접 맞춰야 합니다. 옮긴 숫자는 종이와 하나씩 맞춰 보세요. 손님 이름과 전화번호가 적힌 종이는 가리고 올리세요.</p>`,
    },
    {
      id: 'columns',
      h2: '열은 세로줄을 모두 모아 나눕니다',
      html: `<p>종이 양식은 위와 아래의 칸 너비가 서로 다릅니다. 위에서 아래까지 세로줄을 모두 내려 그어 보세요. 줄과 줄 사이가 엑셀의 열 하나입니다.</p>
<figure>${drawing}
<figcaption>위 칸에만 있는 줄과 아래 표에만 있는 줄을 모두 모으니 일곱 열입니다.</figcaption></figure>
<p>여러 열에 걸친 칸은 골라서 <b>홈 › 병합하고 가운데 맞춤</b>을 누릅니다. 그림에서 '품목'은 A와 B를, 손님 이름은 F와 G를 합친 것입니다. 수량, 값, 금액처럼 계산할 칸은 되도록 한 열로 두세요.</p>`,
    },
    {
      id: 'size',
      h2: '너비와 높이는 자로 재서 cm로 적습니다',
      html: `<ol>
<li><b>보기 › 페이지 레이아웃</b>을 누릅니다. 종이 모양이 나오고 자가 생깁니다.</li>
<li>열 글자 A를 오른쪽 단추로 눌러 <b>열 너비</b>를 고르고, 종이에서 잰 값을 적습니다. ${help('change-the-unit-of-measurement-for-cells', '이 화면에서는 cm로 적습니다')}.</li>
<li>행 번호도 오른쪽 단추로 눌러 <b>행 높이</b>를 적습니다.</li>
<li>자가 인치로 보이면 <b>파일 › 옵션 › 고급 › 표시</b>에서 눈금자 단위를 센티미터로 바꿉니다.</li>
</ol>
<p>A4 세로는 너비가 21cm입니다. 양쪽 여백을 1.5cm씩 두면 열 너비를 모두 더해 18cm까지 넣을 수 있습니다.</p>`,
    },
    {
      id: 'sum',
      h2: '계산은 식 세 개면 됩니다',
      html: `<p>열을 위 그림처럼 나누고, 품목을 10행부터 19행까지 적는 주문서입니다. 자리가 다르면 글자와 숫자만 바꾸세요.</p>
<ul>
${row('금액, F10', AMOUNT, '수량과 값을 곱합니다. 하나라도 비어 있으면 비워 둡니다. 19행까지 끌어 채웁니다.')}
${row('합계, F20', TOTAL, '금액을 모두 더합니다.')}
${row('남은 돈, F22', LEFT, '합계에서 계약금(F21)을 뺍니다.')}
</ul>
<figure class="seen"><img src="img/order-before.png" width="1406" height="1988" alt="손으로 적고 손으로 더한 떡집 주문서. 합계가 298,000원으로 적혀 있습니다" loading="lazy"><img src="img/xl-order.png" width="1400" height="1888" alt="같은 주문을 적은 엑셀 주문서. 합계가 301,000원으로 나옵니다" loading="lazy"><figcaption>지어낸 주문서입니다. 손으로 더한 합계는 298,000원, 엑셀은 301,000원입니다. 손으로 더하다 3,000원을 빠뜨렸습니다.</figcaption></figure>`,
    },
    {
      id: 'pick',
      h2: '품목을 고르면 값이 나오게 하려면',
      html: `<ol>
<li>새 시트의 이름을 <b>품목표</b>로 바꾸고 A열에 품목, B열에 단위, C열에 값을 적습니다. 첫 줄은 제목입니다.</li>
<li>주문서의 품목 칸을 고르고 <b>데이터 › 데이터 유효성 검사</b>에서 제한 대상을 <b>목록</b>으로 바꿉니다. 원본에는 ${f(LIST)}을 적습니다.</li>
<li>단위와 값 칸에 아래의 식을 적고 19행까지 채웁니다.</li>
</ol>
<ul>
${row('단위, C10', UNIT, '품목표에서 단위를 찾아옵니다.')}
${row('값, E10', PRICE, '품목표에서 값을 찾아옵니다.')}
</ul>
<p>#N/A가 나오면 품목표에 없는 이름입니다. 띄어쓰기까지 같아야 합니다. 그래도 안 되면 <a href="/guide/vlookup-na-error">VLOOKUP이 #N/A로 나올 때</a>를 보세요. 값이 오르면 품목표만 고치되, 지난 주문서는 따로 저장해 두세요. 같은 파일에 두면 지난 금액도 함께 바뀝니다.</p>`,
    },
    {
      id: 'lock',
      h2: '식을 적은 칸은 잠가 두세요',
      html: `<p>엑셀의 칸은 ${help('get-started/lock-or-unlock-specific-areas-of-a-protected-worksheet', '처음부터 모두 잠금으로 되어 있고')}, 시트를 보호해야 그때부터 잠깁니다. 그래서 적을 칸만 먼저 풀어 둡니다.</p>
<ol>
<li>손으로 적을 칸을 <b>Ctrl</b>을 누른 채 모두 고르고 연한 노란색을 칠합니다.</li>
<li>고른 그대로 <b>Ctrl+1</b>을 누르고 <b>보호</b>에서 '잠금'의 표시를 지웁니다.</li>
<li><b>검토 › 시트 보호</b>를 누릅니다. 비밀번호는 비워 두어도 됩니다.</li>
</ol>
<p>이제 <b>Tab</b>을 누르면 적을 칸으로만 옮겨 갑니다. 식을 고칠 때는 검토에서 시트 보호를 풉니다.</p>`,
    },
    {
      id: 'print',
      h2: 'A4 한 장에 뽑으려면',
      html: `<ol>
<li>양식만 끌어서 고르고 <b>페이지 레이아웃 › 인쇄 영역 › 인쇄 영역 설정</b>을 누릅니다.</li>
<li>같은 메뉴의 <b>크기 조정</b>에서 너비와 높이를 ${help('scale-a-worksheet', '모두 1페이지로')} 바꿉니다.</li>
<li><b>파일 › 인쇄</b>에서 미리 보고 뽑습니다.</li>
</ol>
<p>이렇게 하면 넘치는 만큼 전체가 줄어서 cm로 맞춘 칸도 조금 작아집니다. 이미 인쇄된 종이에 글자만 얹어 찍을 때는 배율을 100%로 두고 여백과 칸을 줄이세요.</p>`,
    },
    {
      h2: '바꾸기 전에 지난 종이로 맞춰 보세요',
      html: '<p>지난주에 쓴 종이 석 장을 그대로 옮겨 적고 합계가 같은지 봅니다. 다르면 계산기로 다시 더해 어느 쪽이 맞는지 확인하세요. 처음 한 주는 종이와 함께 쓰면, 빠뜨린 칸이 무엇인지 보입니다.</p>',
    },
    {
      h2: '엑셀로 옮기지 않아도 되는 것',
      html: `<ul>
<li><b>이미 있는 양식</b><br><a href="/excel/quote">견적서와 거래명세서</a>, <a href="/excel/schedule">근무표</a>, <a href="/excel/payroll">급여대장</a>, <a href="/excel/stock">재고장</a>은 만들어 둔 엑셀을 그냥 받아 쓰세요. 무료입니다.</li>
<li><b>손님 앞에서 적고 서명받는 것</b><br>컴퓨터 앞이 아니라면 <a href="/#phone">휴대폰 서류</a>가 낫습니다. 칸만 적으면 그림이나 PDF가 나옵니다.</li>
<li><b>한 달에 몇 장만 쓰는 것</b><br>가게 이름만 넣어 <a href="/forms">빈 양식 PDF</a>로 뽑아 쓰는 쪽이 빠릅니다.</li>
</ul>`,
    },
  ],
  faq: [
    ['구글 시트에서도 같은가요?', '식은 그대로 쓰시면 됩니다. 칸 너비는 cm가 아니라 픽셀로 적습니다. 여러 사람이 한꺼번에 적어야 하면 구글 시트가 편합니다.'],
    ['로고는 어떻게 넣나요?', '삽입 › 그림으로 넣고 칸에 맞춰 줄이세요. 종이에 뽑을 것이면 큰 그림을 줄여 쓰는 쪽이 깨끗합니다.'],
    ['만들어 달라고 맡기면 얼마인가요?', `맡는 곳마다 다릅니다. <a href="/guide/excel-file-cost">엑셀 양식 제작 비용과 맡기기 전에 볼 것</a>에 찾아본 값을 적어 두었습니다.${BUSINESS ? ` 이 사이트에서는 이만한 주문서 한 장이 ${EXCEL_PRICE.toLocaleString('ko-KR')}원입니다.` : ''}`],
  ],
  next: BUSINESS ? { href: '/custom/excel', text: '만들어 본 예시와 값 보기' } : { href: '/excel/quote', text: '견적서와 거래명세서 엑셀 받기' },
};
