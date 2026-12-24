// 메뉴 이름과 엑셀이 하는 일은 2026년 12월에 마이크로소프트 도움말(support.microsoft.com, learn.microsoft.com)에서 보았다
// 읽은 것: 텍스트로 저장된 숫자를 숫자로 바꾸기, SUBTOTAL 함수(1~11은 손으로 숨긴 줄도 더하고 101~111은 뺀다. 필터로 가린 줄은 둘 다 뺀다. 안에 든 SUBTOTAL은 건너뛴다),
// 이동 옵션(상수), 수식 다시 계산(계산 방법은 맨 먼저 연 파일을 따른다), 수식 표시
import { asked, f, help, next, probe } from '../check/probe.mjs';

export default {
  slug: 'excel-total-is-wrong',
  title: '엑셀 합계가 안 맞을 때, 0으로 나올 때 찾아볼 곳',
  desc: '엑셀 합계가 0으로 나오거나, 모자라거나, 많거나, 1원씩 어긋날 때 까닭을 찾는 표입니다. 글자로 들어간 숫자, 범위에서 빠진 줄, 두 번 더한 소계, 안 보이는 소수점을 찾고 고치는 방법을 적었습니다.',
  h1: '엑셀 합계가 안 맞을 때 찾아볼 곳',
  lead: '합계가 0인지, 모자라는지, 많은지에 따라 까닭이 다릅니다. 지금 보이는 것을 아래 표에서 골라 눌러 보세요.',
  top: probe({ name: 'sum', height: 430, cut: true, alt: '검사 결과. 합계 식이 F43까지만 더하고 있고, 그 아래 두 줄의 832,500이 빠져 있다고 알려 줍니다. 바꿀 식은 =SUM(F4:F45)입니다' }, '엑셀 파일을 고르면 합계에서 빠진 줄, 글자로 들어간 숫자, 식이 지워진 칸을 찾아 바꿀 식까지 보여 드립니다.'),
  blocks: [
    {
      h2: '지금 어떻게 보이나요?',
      html: `<figure><table class="where"><thead><tr><th>합계가</th><th>볼 곳</th></tr></thead><tbody>
<tr><td>0으로 나옴</td><td><a href="#text">숫자가 글자로 들어 있습니다</a></td></tr>
<tr><td>모자람</td><td><a href="#range">범위에서 빠진 줄이 있습니다</a><a href="#text">그 줄의 숫자가 글자입니다</a></td></tr>
<tr><td>너무 많음</td><td><a href="#twice">소계까지 더했습니다</a><a href="#hidden">숨긴 줄도 더했습니다</a></td></tr>
<tr><td>몇 원 차이</td><td><a href="#decimal">안 보이는 소수점이 있습니다</a></td></tr>
<tr><td>고쳐도 그대로</td><td><a href="#manual">계산이 수동입니다</a><a href="#typed">식 자리에 숫자가 적혔습니다</a></td></tr>
<tr><td>=SUM(…)으로 보임</td><td><a href="#shown">칸이 텍스트로 되어 있습니다</a></td></tr>
<tr><td>#N/A, #VALUE!</td><td><a href="/guide/excel-error-meanings">엑셀 오류의 뜻과 고치는 법</a></td></tr>
</tbody></table></figure>`,
    },
    {
      id: 'text',
      h2: '숫자가 글자로 들어 있을 때',
      html: `<p>엑셀은 글자로 적힌 숫자를 더하지 않고 건너뜁니다. 오류도 나오지 않아서 모르고 지나가기 쉽습니다. 다른 곳에서 내려받거나 복사해 온 표에서 이렇게 됩니다.</p>
<p><b>알아보는 법.</b> 빈 칸에 ${f('=COUNT(D2:D40)')}과 ${f('=COUNTA(D2:D40)')}를 적어 보세요. 앞의 것은 숫자만 세고, 뒤의 것은 적힌 칸을 모두 셉니다. 두 수가 다르면 글자가 섞여 있습니다.</p>
<p><b>고치는 법.</b></p>
<ol>
<li>숫자가 있는 열을 고르고 <b>데이터 > 텍스트 나누기</b>를 누른 뒤 바로 <b>마침</b>을 누르세요. 한 번에 한 열씩 됩니다.</li>
<li>칸 옆에 느낌표가 보이면 눌러서 <b>숫자로 변환</b>을 골라도 됩니다.</li>
<li>그래도 남는 칸은 '원', '개' 같은 단위나 눈에 안 보이는 띄어쓰기가 붙은 것입니다. <b>Ctrl+H</b>(바꾸기)로 지우고 다시 하세요.</li>
</ol>
<p>${help('convert-numbers-stored-as-text-to-numbers-in-excel', '텍스트로 저장된 숫자를 숫자로 바꾸기 (마이크로소프트 도움말)')}</p>`,
    },
    {
      id: 'range',
      h2: '아래에 이어 적은 줄이 빠졌을 때',
      html: `<p>표 맨 아래에 줄을 더 적었는데 식은 예전 범위만 보는 때입니다. 합계 칸을 두 번 누르면 더하는 범위에 색 테두리가 생깁니다. 마지막 줄까지 들어 있는지 보세요.</p>
<figure><table><thead><tr><th>45줄까지 적었는데</th><th>합계 칸의 식</th></tr></thead><tbody>
<tr><td>지금</td><td>${f('=SUM(F4:F43)')}</td></tr>
<tr><td class="to">바꿀 식</td><td class="to">${f('=SUM(F4:F45)')}</td></tr>
</tbody></table></figure>
<p>테두리의 모서리를 마지막 줄까지 끌고 Enter를 누르면 고쳐집니다. 표를 고르고 <b>Ctrl+T</b>를 눌러 '표'로 만들어 두면, 다음부터는 아래에 이어 적어도 범위가 따라옵니다.</p>`,
    },
    {
      id: 'twice',
      h2: '소계까지 더해서 두 번 들어갔을 때',
      html: `<p>사이사이에 소계가 있는 표를 처음부터 끝까지 SUM으로 더하면, 소계만큼 더 많아집니다. 소계와 총계를 모두 SUBTOTAL로 적으면 총계가 소계 칸을 건너뛰고 더합니다.</p>
<figure><table><thead><tr><th>칸</th><th>식</th></tr></thead><tbody>
<tr><td>1월 소계</td><td>${f('=SUBTOTAL(9,F4:F20)')}</td></tr>
<tr><td>2월 소계</td><td>${f('=SUBTOTAL(9,F22:F38)')}</td></tr>
<tr><td class="to">총계</td><td class="to">${f('=SUBTOTAL(9,F4:F39)')}</td></tr>
</tbody></table><figcaption>9는 '합계'라는 뜻입니다.</figcaption></figure>
<p>${help('functions/subtotal-function', 'SUBTOTAL 함수 (마이크로소프트 도움말)')}</p>`,
    },
    {
      id: 'hidden',
      h2: '숨긴 줄이나 필터로 가린 줄도 더했을 때',
      html: `<p>SUM은 화면에 안 보이는 줄도 모두 더합니다. 보이는 줄만 더하려면 ${f('=SUBTOTAL(109,F4:F45)')}로 적으세요. 필터를 바꿀 때마다 보이는 줄의 합계가 나옵니다.</p>`,
    },
    {
      id: 'decimal',
      h2: '1원이나 몇 원씩 어긋날 때',
      html: `<p>나누거나 1.1을 곱하면 소수점이 생깁니다. 화면에는 반올림해서 보이지만 칸 안에는 그대로 남아 있어서, 보이는 숫자를 더한 것과 합계가 달라집니다.</p>
<figure><table><thead><tr><th>1만 원을 셋으로 나눔</th><th class="r">보이는 숫자</th><th class="r">칸 안의 값</th></tr></thead><tbody>
<tr><td>첫째</td><td class="r">3,333</td><td class="r">3,333.33…</td></tr>
<tr><td>둘째</td><td class="r">3,333</td><td class="r">3,333.33…</td></tr>
<tr><td>셋째</td><td class="r">3,333</td><td class="r">3,333.33…</td></tr>
<tr><td class="to">합계</td><td class="r to">10,000</td><td class="r to">10,000</td></tr>
</tbody></table><figcaption>보이는 대로 더하면 9,999인데 합계는 10,000으로 나옵니다.</figcaption></figure>
<p>나누거나 곱하는 식을 ${f('=ROUND(D4*E4,0)')}처럼 감싸면 보이는 숫자와 칸 안의 값이 같아집니다. 거래처와 맞추는 금액이면 <a href="/guide/vat-one-won-difference">부가세가 1원씩 안 맞을 때</a>를 함께 보세요.</p>`,
    },
    {
      id: 'typed',
      h2: '식이 있던 칸에 숫자가 적혔을 때',
      html: `<p>누군가 식 위에 숫자를 바로 적으면, 그 칸은 다른 칸을 고쳐도 더는 바뀌지 않습니다. 식인지 숫자인지는 화면에서 구별되지 않습니다.</p>
<ol>
<li>식이 있어야 할 칸들을 끌어서 고르세요.</li>
<li><b>홈 > 찾기 및 선택 > 이동 옵션</b>에서 <b>상수</b>를 고르고 확인을 누르세요. 손으로 적은 칸만 골라집니다.</li>
<li>식이 맞는 바로 위 칸을 복사해서 그 칸에 붙여 넣으세요.</li>
</ol>`,
    },
    {
      id: 'manual',
      h2: '숫자를 고쳐도 합계가 그대로일 때',
      html: `<p>계산이 '수동'으로 되어 있는 것입니다. <b>수식 > 계산 옵션 > 자동</b>을 고르고 저장하세요. F9를 누르면 그때 한 번만 계산합니다.</p>
<p>엑셀은 맨 먼저 연 파일의 설정을 따라갑니다. 수동으로 저장된 파일을 먼저 열면 뒤에 여는 파일도 모두 수동이 됩니다. 어제까지 잘 되던 파일이 갑자기 안 바뀌면 함께 열어 둔 파일을 의심해 보세요.</p>
<p><a href="https://learn.microsoft.com/en-us/troubleshoot/microsoft-365-apps/excel/current-mode-of-calculation">엑셀이 계산 방법을 정하는 차례 (마이크로소프트, 영어)</a></p>`,
    },
    {
      id: 'shown',
      h2: '합계 대신 식이 그대로 보일 때',
      html: `<p>칸의 표시 형식이 '텍스트'일 때 식을 적은 것입니다. <b>홈</b> 탭에서 표시 형식을 <b>일반</b>으로 바꾸고, 그 칸에서 F2와 Enter를 차례로 누르세요.</p>
<p>시트에 있는 식이 모두 그대로 보이면 '수식 표시'가 켜진 것입니다. Ctrl을 누른 채 숫자 1 왼쪽의 \` 키를 누르면 돌아옵니다.</p>`,
    },
  ],
  faq: [
    ['엑셀 맨 아래 줄에 나오는 합계와 달라요', '맨 아래 줄의 합계는 지금 골라 둔 칸만 더한 것입니다. 표의 첫 줄부터 마지막 줄까지 끌어서 골라 보세요. 그래도 합계 식과 다르면 식의 범위가 짧거나 긴 것입니다.'],
    ...asked,
  ],
  next,
  phone: null,
};
