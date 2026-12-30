// 원천세를 직접 신고하는 분을 위한 글. 지어낸 가게와 내는 날은 wage/report.mjs 에 있다
// 근거: 소득세법 제128조, 제135조, 시행령 제185조, 제186조, 신고서의 칸과 적는 법은 소득세법 시행규칙 별지 제21호서식(2026-05-22 개정), 지방세법 제103조의13,
// 늦었을 때 국세기본법 제47조의5, 시행령 제27조의4, 지방세기본법 제56조. 홈택스의 차례는 국세청 공지와 국세상담센터의 글(2026년 12월에 봄)
import { DUES, FREE, LIMIT, MONTH, PAYDAY, STAFF, YEAR, cell, dayText, monthText, slipDue, sum, taxDue } from '../wage/report.mjs';
import { law, table, won } from '../wage/pay.mjs';
import { korean } from '../phone/core/day.js';

const FORM = 'https://www.law.go.kr/LSW/flDownload.do?flSeq=164443683&bylClsCd=110202';
const [staff, free] = [STAFF, FREE].map(list => ({ many: list.length, gross: sum(list, 'gross'), tax: sum(list, 'tax'), local: sum(list, 'local') }));
const n = x => x.toLocaleString('ko-KR');
const tax = staff.tax + free.tax;
const meal = sum(STAFF, 'meal');
const paidIn = PAYDAY.slice(0, 7);
// 열흘 늦게 낼 때. 3% 와 하루 10만분의 22. 10원 아래는 버려서 어림으로 적는다
export const LATE = Math.floor((tax * 0.03 + tax * 10 * 22 / 100000) / 10) * 10;

export default {
  slug: 'withholding-tax-return',
  title: `원천세 신고 방법 ${YEAR}, 직접 할 때 적는 칸과 내는 날`,
  desc: `직원 급여와 프리랜서 돈에서 뗀 세금을 홈택스에 신고하는 법입니다. 원천징수이행상황신고서의 간이세액(A01)과 매월징수(A25) 칸에 무엇을 적는지 지어낸 가게의 숫자로 보여 드리고, ${YEAR}년에 내는 날을 달마다 적었습니다.`,
  h1: '원천세 신고, 직접 할 때 적는\u00A0것',
  lead: '직원이나 프리랜서에게 돈을 주었으면 준 달의 다음 달 10일까지 홈택스에 신고하고 뗀 세금을 냅니다. 적는 것은 사람 수, 준 돈, 뗀 소득세입니다. 뗀 세금이 0원이어도 신고는 합니다.',
  blocks: [
    {
      id: 'boxes',
      h2: '어느 칸에 무엇을 적나요?',
      html: `<p>1월에 일한 급여를 ${korean(PAYDAY)}에 준 가게입니다. 이름과 금액은 지어낸 것입니다.</p>
${table(['누구', '준 돈', '뗀 소득세'], [...STAFF, ...FREE].map(x => [`${x.name}<br>${x.what}`, won(x.gross), won(x.tax)]))}
<p>이 가게는 신고서(원천징수이행상황신고서)를 이렇게 적습니다. 위쪽의 귀속연월에는 일한 달인 ${YEAR}년 ${Number(MONTH.slice(5))}월, 지급연월에는 준 달인 ${YEAR}년 ${Number(paidIn.slice(5))}월을 고릅니다.</p>
${table(['칸', '인원', '총지급액', '소득세 등'], [
  ['근로소득<br>간이세액 <b>A01</b>', staff.many, n(staff.gross), n(staff.tax)],
  ['사업소득<br>매월징수 <b>A25</b>', free.many, n(free.gross), n(free.tax)],
  ['총합계 <b>A99</b>', staff.many + free.many, n(staff.gross + free.gross), `<b>${n(tax)}</b>`],
], `낼 소득세는 ${won(tax)}이고 ${dayText(taxDue(paidIn))}까지 냅니다.`)}
<ul>
<li><b>인원</b><br>돈을 받은 사람 수입니다. 뗀 세금이 0원인 정바다 님도 셉니다(${law('소득세법시행령/제185조', '소득세법 시행령 제185조')}).</li>
<li><b>총지급액</b><br>세금과 보험료를 떼기 전의 금액입니다. 세금이 붙지 않는 식대 ${won(meal)}도 들어갑니다.</li>
<li><b>소득세 등</b><br>뗀 소득세만 적습니다. 지방소득세와 4대보험료는 이 신고서에 적지 않습니다.</li>
<li><b>일한 달이 다를 때</b><br>12월분과 1월분을 같은 달에 주었으면 신고서를 일한 달마다 따로 냅니다.</li>
</ul>
<p>적는 법은 <a href="${FORM}">신고서 뒤쪽의 작성방법</a>에 있습니다. 직원에게서 소득세를 얼마 떼는지는 <a href="/calc/part-time-pay">알바 급여 계산기</a>에서, 프리랜서는 <a href="/calc/withholding">3.3%, 2.2% 계산기</a>에서 보세요.</p>`,
    },
    {
      id: 'when',
      h2: '언제까지 하나요?',
      html: `<p>일한 달이 아니라 준 달로 셉니다. 1월에 일한 급여를 ${korean(PAYDAY)}에 주었으면 ${korean(taxDue(paidIn))}까지입니다(${law('소득세법/제128조', '소득세법 제128조')}).</p>
${table(['준 달', '원천세', '간이지급명세서'], DUES.map(x => [cell(monthText(x.month)), `<b>${cell(dayText(x.tax))}</b>`, cell(dayText(x.slip))]), '다음 달 10일과 말일이 토요일, 일요일, 공휴일이면 그다음 날로 적었습니다. 지방소득세는 원천세와 같은 날까지입니다. 간이지급명세서에서 직원의 12월 급여는 1월에 주었어도 12월에 준 것으로 셉니다.')}
<p>표의 간이지급명세서는 누구에게 얼마를 주었는지 따로 내는 서류입니다. ${YEAR}년부터 직원 것도 매달 냅니다. <a href="/guide/monthly-wage-statement">간이지급명세서 내는 법</a>에 따로 적었습니다.</p>
<p>직원이 20명 이하인 가게는 세무서에 신청해 원천세를 반년에 한 번 낼 수도 있습니다. 1월부터 6월까지 준 것은 7월 10일까지, 7월부터 12월까지 준 것은 이듬해 1월 10일까지입니다. 상반기부터 그렇게 하려면 그 앞의 12월에, 하반기부터면 6월에 신청합니다(${law('소득세법시행령/제186조', '소득세법 시행령 제186조')}).</p>`,
    },
    {
      id: 'steps',
      h2: '홈택스에서 누르는 차례',
      html: `<ol>
<li><a href="https://hometax.go.kr">홈택스</a>에 로그인해 신고/납부, 세금신고, 원천세, 정기신고를 차례로 누릅니다.</li>
<li>귀속연월과 지급연월을 고르고, 근로소득과 사업소득 가운데 준 것을 고릅니다.</li>
<li>A01과 A25 칸에 인원, 총지급액, 소득세를 적고 저장합니다.</li>
<li>적은 것을 다시 본 다음 신고서를 제출합니다.</li>
<li>나온 소득세를 같은 날까지 냅니다. 제출만 하고 내지 않으면 끝난 것이 아닙니다.</li>
</ol>
<p>휴대폰에서는 손택스 앱의 전체메뉴, 세금신고, 원천세 신고에서 합니다. <a href="https://s.nts.go.kr/bundang/na/ntt/selectNttInfo.do?nttSn=143576&mi=8915">분당세무서의 안내</a>와 <a href="https://call.nts.go.kr/call/qna/selectHomeQnaInfo.do?mi=12937">국세상담센터의 답</a>을 보고 적었습니다. 메뉴의 이름과 자리는 바뀔 수 있습니다.</p>`,
    },
    {
      id: 'local',
      h2: '지방소득세는 따로 신고하나요?',
      html: `<p>네. 뗀 소득세의 10%를 같은 날까지 <a href="https://www.wetax.go.kr">위택스</a>에 신고하고 냅니다(${law('지방세법/제103조의13', '지방세법 제103조의13')}). 신고, 지방소득세, 특별징수를 차례로 누릅니다. 서울에 있는 가게는 <a href="https://etax.seoul.go.kr">이택스</a>에서 합니다.</p>
${table(['소득', '과세표준(소득세)', '지방소득세'], [['근로소득', won(staff.tax), won(staff.local)], ['사업소득', won(free.tax), won(free.local)], ['<b>낼 지방소득세</b>', '', `<b>${won(staff.local + free.local)}</b>`]], '직원마다 10%를 셈해 10원 아래를 버리고 더한 금액입니다. 직원이 많으면 위택스가 셈한 금액과 몇십 원 다를 수 있습니다. 그때는 위택스에 나온 대로 냅니다.')}
<p>홈택스에서 원천세를 신고한 다음 지방소득세 신고로 이어지는 단추가 보이면 그것을 눌러도 됩니다. 사람 수와 금액이 맞는지는 위택스에서 한 번 더 보세요.</p>`,
    },
    {
      id: 'other',
      h2: '다른 칸에 적는 돈',
      html: `<ul>
<li><b>그만둔 분이 있을 때</b><br>마지막 급여를 주면서 그해의 세금을 다시 셈합니다(연말정산). 마지막 급여는 A01에 함께 적고, 다시 셈한 결과는 중도퇴사(A02) 칸에 적습니다.</li>
<li><b>퇴직금을 보냈을 때</b><br>퇴직소득의 그 외(A22) 칸에 인원과 퇴직금을 적습니다. 직원의 IRP 계좌로 보냈으면 세금을 떼지 않으므로 소득세는 0원입니다(<a href="https://call.nts.go.kr/call/qna/selectHomeQnaInfo.do?mi=12937">국세상담센터</a>). 얼마를 보낼지는 <a href="/calc/severance-pay">퇴직금 계산기</a>에서 나옵니다.</li>
<li><b>2월분 급여를 줄 때</b><br>지난해 연말정산의 결과를 연말정산(A04) 칸에 적습니다. 급여는 그대로 A01입니다.</li>
<li><b>하루씩 부른 일용직</b><br>일용근로(A03) 칸에 적습니다. 하루 15만 원까지는 소득세가 0원이지만 인원과 준 돈은 적습니다.</li>
</ul>
<p>연말정산은 <a href="https://hometax.go.kr">홈택스</a>의 자료를 받아 한 사람씩 다시 셈하는 일이라 이 글에서 다루지 않습니다. 어려우면 그달만 세무사에게 맡기셔도 됩니다.</p>`,
    },
    {
      id: 'tool',
      h2: '칸에 적을 숫자를 뽑아 주는 급여대장',
      html: `<p><a href="/phone/payroll">휴대폰 급여대장</a>에 급여를 적어 두면 '신고할 때 적을 것'에 위의 숫자가 나옵니다. 내는 날이 빠른 것부터 보이고, 숫자를 누르면 그 숫자만 복사됩니다. 간이지급명세서와 4대보험 취득·상실 신고에 적을 것도 나옵니다. 그만둔 분의 퇴직금은 보낸 날을 적으면 퇴직소득(A22)에 들어갑니다. 신고가 저절로 되지는 않으니 홈택스에서 직접 하세요.</p>
<p>직원과 프리랜서를 더해 ${LIMIT}</p>
<figure class="seen"><img src="img/report-list.webp" width="390" height="680" alt="신고할 때 적을 것 화면. ${korean(taxDue(paidIn))}까지 원천세와 지방소득세, ${korean(slipDue(paidIn))}까지 간이지급명세서가 내는 날 차례로 보인다" loading="lazy"><img src="img/report-tax.webp" width="390" height="680" alt="원천세 신고 화면. 근로소득 간이세액 A01에 인원 ${staff.many}명, 총지급액 ${won(staff.gross)}, 소득세 ${won(staff.tax)}이, 사업소득 매월징수 A25에 인원 ${free.many}명, 총지급액 ${won(free.gross)}, 소득세 ${won(free.tax)}이 나온다" loading="lazy"><figcaption>위의 지어낸 가게를 급여대장에 적은 화면입니다.</figcaption></figure>`,
    },
  ],
  faq: [
    ['세금이 0원인 알바만 있어도 신고하나요?', '네. 소득세가 없어도 인원과 총지급액을 적어 신고합니다(<a href="https://call.nts.go.kr/call/qna/selectHomeQnaInfo.do?mi=12937">국세상담센터</a>). 낼 돈은 없습니다.'],
    ['프리랜서에게서 뗀 2.2%는 어디에 적나요?', `2%는 소득세라서 A25 칸에 적고, 0.2%는 지방소득세라서 위택스에 적습니다. ${YEAR - 1}년 12월 31일까지 보낸 돈은 3%와 0.3%입니다.`],
    ['날짜를 넘기면 얼마가 더 붙나요?', `안 낸 세금의 3%에, 늦은 날마다 0.022%가 붙습니다. 고지서가 나오기 전까지는 둘을 더해 10%를 넘지 않습니다(${law('국세기본법/제47조의5', '국세기본법 제47조의5')}). 위의 가게가 ${won(tax)}을 열흘 늦게 내면 ${won(LATE)}쯤입니다. 지방소득세에도 같은 비율로 따로 붙습니다. 늦었으면 하루라도 빨리 신고하고 내는 것이 낫습니다.`],
    ['급여를 주지 못한 달에는 어떻게 하나요?', `이 신고는 준 돈을 적는 것이라, 나중에 주면 준 달의 다음 달에 합니다. 다만 1월부터 11월까지 일한 급여를 그해에 주지 못했으면 12월 31일에 준 것으로 보고 신고합니다. 12월에 일한 급여는 이듬해 2월 말일까지 주지 못했을 때 그날 준 것으로 봅니다(${law('소득세법/제135조', '소득세법 제135조')}).`],
    ['신고한 다음에 틀린 것을 알았어요', '신고구분을 수정으로 하여 고친 신고서를 다시 냅니다. 덜 낸 세금이 있으면 함께 냅니다. 어떻게 고치는지는 국세상담센터(국번 없이 126)에서 알려 줍니다.'],
    ['4대보험료도 여기에 적나요?', '아니요. 4대보험료는 공단에서 온 고지서를 보고 다음 달 10일까지 냅니다. 무엇이 새로 바뀌었는지는 <a href="/guide/january-2027-changes">2027년 1월에 작은 가게가 바꿀 것</a>에 있습니다.'],
    ['세무사 없이 직접 해도 되나요?', '네. 사장님이 홈택스에서 직접 신고할 수 있습니다. 이 글은 세금 상담이 아니니, 우리 가게에 맞는지 헷갈리면 국세상담센터(국번 없이 126)에 물어보세요.'],
  ],
  next: { href: '/guide/monthly-wage-statement', text: '간이지급명세서 내는 법 보기' },
  phone: '/phone/payroll',
  say: '급여대장에서 신고할 숫자 뽑기',
  law: true,
};
