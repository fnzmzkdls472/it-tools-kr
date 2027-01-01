// 월매출마다 얼마가 남는지와 한 달 손익을 적는 차례. 평균은 restaurant-food-cost.mjs 의 MEAN, 보기 가게의 셈은 calc/even-calc.js 로 한다
// 보기 가게의 금액은 지어낸 것이고 글에도 그렇게 적었다
import { month, salesFor } from '../calc/even-calc.js';
import { WAGE, table, won } from '../wage/pay.mjs';
import { MEAN } from './restaurant-food-cost.mjs';

const SURVEY = '<a href="https://www.korea.kr/briefing/pressReleaseView.do?newsId=156751549">농림축산식품부, 2025년 외식업체 경영실태조사</a>';
const LEFT = 8.7; // 영업이익(%)
const own = MEAN[2];
const man = x => (x === 1e8 ? '1억 원' : `${Math.round(x / 1e4).toLocaleString('ko-KR')}만 원`);
export function mean(sales) {
  const base = sales / 1.1;
  return { base, left: base * LEFT / 100, own: base * own / 100, both: base * (LEFT + own) / 100 };
}
const SALES = [1e7, 2e7, 3e7, 4e7, 5e7, 1e8];
// 지어낸 가게. 홀 2,000만 원, 배달 1,000만 원
const COST = { food: 1.09e7, fee: 2.2e6, staff: 4.5e6, rent: 2.2e6, etc: 2.7e6 };
export const SHOP = month({ sales: 3e7, ...COST });
export const LESS = month({ sales: 2.7e7, ...COST, food: COST.food * 0.9, fee: COST.fee * 0.9 });
export const GOAL = salesFor(5e6, SHOP);

export default {
  slug: 'monthly-sales-profit',
  title: '월매출 3,000만 원이면 얼마 남나요? 음식점, 카페 순수익 계산',
  desc: '월매출 1,000만 원부터 1억 원까지, 정부 조사의 평균으로 음식점에 남는 돈을 표로 만들었습니다. 한 달 손익을 직접 적는 차례와 통장 잔액과 다른 까닭, 많이 빠뜨리는 돈도 적었습니다.',
  h1: '월매출 3,000만 원이면 얼마가 남나요?',
  lead: `음식점 평균으로 셈하면 ${man(mean(3e7).left)}쯤이 남습니다. 사장님과 가족이 일한 값 ${man(mean(3e7).own)}까지 더하면 ${man(mean(3e7).both)}쯤을 가져가는 셈입니다. 소득세와 빌린 돈을 갚기 전입니다.`,
  blocks: [
    {
      id: 'table',
      h2: '매출마다 남는 돈',
      html: `${table(['한 달 받은 돈', '남는 돈', '사장님 몫까지'], SALES.map((x) => {
        const m = mean(x);
        return [man(x), man(m.left), `<b>${man(m.both)}</b>`];
      }), `음식점과 카페 3,138곳의 평균으로 셈했습니다(${SURVEY}). 받은 돈에서 부가세를 먼저 뺐습니다.`)}
<p>남는 돈은 매출의 ${LEFT}%, 사장님과 가족이 일한 값은 ${own}%입니다. 혼자 하는 가게는 둘을 더한 것이 생활비로 쓸 수 있는 돈에 가깝습니다. 평균이라서 월세가 비싸거나 배달이 많은 가게는 이보다 적습니다.</p>`,
    },
    {
      id: 'shop',
      h2: '한 가게의 한 달을 적어 보면',
      html: `<p>지어낸 가게입니다. 홀에서 2,000만 원, 배달로 1,000만 원을 팔았습니다.</p>
${table(['무엇', '금액'], [
  ['받은 돈', won(3e7)],
  ['부가세로 낼 몫', `-${won(SHOP.vat)}`],
  ['<b>진짜 매출</b>', `<b>${won(SHOP.base)}</b>`],
  ['쓴 재료', `-${won(COST.food)}`],
  ['앱 수수료, 배달비, 카드 수수료', `-${won(COST.fee)}`],
  ['직원 인건비', `-${won(COST.staff)}`],
  ['월세와 관리비', `-${won(COST.rent)}`],
  ['전기, 가스, 통신, 그 밖', `-${won(COST.etc)}`],
  ['<b>남는 돈</b>', `<b>${won(SHOP.left)}</b>`],
], '나가는 돈은 돌려받을 부가세를 뺀 금액입니다. 사장님이 일한 값은 빼지 않았습니다.')}
<p>이 가게는 한 달에 ${man(SHOP.even)}을 팔아야 본전입니다. 500만 원을 남기려면 ${man(GOAL)}을 팔아야 합니다.</p>
<p>매출이 10% 줄어 2,700만 원이 되면 남는 돈은 ${won(LESS.left)}입니다. 매출은 10% 줄었는데 남는 돈은 ${Math.round((1 - LESS.left / SHOP.left) * 100)}% 줄었습니다. 월세와 인건비가 그대로 나가기 때문입니다. 우리 가게의 본전은 <a href="/calc/break-even">손익분기점 계산기</a>에서 봅니다.</p>`,
    },
    {
      id: 'write',
      h2: '우리 가게 손익은 이 차례로 적습니다',
      html: `<ol>
<li><b>판 돈</b><br>카드, 현금, 배달앱을 나누어 적습니다. 배달앱은 통장에 들어온 돈이 아니라 손님이 낸 돈을 적습니다.</li>
<li><b>부가세</b><br>일반과세자는 받은 돈의 11분의 1이 부가세입니다. 산 것에 든 부가세를 빼고 내니 실제로 내는 돈은 이보다 적습니다.</li>
<li><b>쓴 재료</b><br>월초에 있던 것에 산 것을 더하고 월말에 남은 것을 뺍니다.</li>
<li><b>수수료와 배달비</b><br>앱의 정산 내역에서 떼인 돈을 그대로 옮깁니다.</li>
<li><b>달마다 똑같이 나가는 돈</b><br>인건비, 월세, 관리비, 통신비, 정수기, 포스 사용료입니다.</li>
<li><b>한 해에 한두 번 내는 돈</b><br>보험료, 자동차세, 퇴직금은 12로 나누어 달마다 적습니다.</li>
</ol>
<p>날마다의 매출과 지출은 <a href="/excel/ledger">무료 매출 지출 장부 엑셀</a>에 적으면 달마다 더해집니다.</p>`,
    },
    {
      id: 'bank',
      h2: '통장에는 왜 그만큼 없나요?',
      html: `<ul>
<li><b>빌린 돈의 원금</b><br>이자는 나가는 돈이지만 원금은 손익에 안 들어갑니다. 그래도 통장에서는 빠집니다.</li>
<li><b>미리 산 재료와 기계</b><br>이달에 샀어도 여러 달 쓰는 것은 이달의 손해가 아닙니다.</li>
<li><b>아직 안 들어온 돈</b><br>카드와 앱은 며칠 뒤에 들어옵니다.</li>
<li><b>안 낸 부가세</b><br>통장에 있어도 사장님 돈이 아닙니다. 판 돈의 5%쯤을 따로 옮겨 두면 신고 때 덜 힘듭니다.</li>
<li><b>집에서 쓴 돈</b><br>가게 통장에서 나간 생활비는 사장님이 가져간 것으로 따로 적으세요.</li>
</ul>`,
    },
    {
      id: 'up',
      h2: '남는 돈을 늘리려면 무엇부터 보나요?',
      html: `<p>위의 가게에서 한 가지만 바꾸면 이렇습니다.</p>
${table(['바꾸는 것', '한 달에 늘어나는 돈'], [
  ['재료비 5% 줄이기', won(COST.food * 0.05)],
  ['배달 주문의 4분의 1을 포장으로', won(Math.round(COST.fee * 0.22))],
  ['판매가 3% 올리기(손님 수 그대로)', won(Math.round(SHOP.base * 0.03))],
  ['알바 하루 1시간 줄이기(26일)', won(WAGE * 26)],
], '대강 셈한 것입니다. 배달은 수수료와 배달비의 22%가 줄어드는 것으로 보았습니다.')}
<p>값을 조금 올리는 것이 가장 크게 바뀝니다. 메뉴마다 남는 돈을 먼저 보고 <a href="/calc/menu-cost">메뉴 원가 계산기</a>로 올릴 메뉴를 고르세요.</p>`,
    },
  ],
  faq: [
    ['순수익이 매출의 몇 %면 잘하는 건가요?', `조사 평균은 사장님 일한 값을 빼고 ${LEFT}%입니다. 사장님 일한 값을 빼지 않고 셈했다면 25%쯤과 견주세요.`],
    ['카페도 같은가요?', '재료비는 조금 낮고 월세는 조금 높아서 크게 다르지 않습니다. <a href="/guide/restaurant-food-cost">업종별 표</a>'],
    ['매출이 얼마면 직원을 써도 되나요?', '직원을 써서 더 팔 수 있는 돈으로 따집니다. <a href="/guide/labor-cost-ratio">인건비 비율 글</a>에 표가 있습니다.'],
    ['소득세는 얼마나 나오나요?', '남는 돈에 다른 소득과 공제를 더하고 빼서 다음 해 5월에 냅니다. 사람마다 달라서 이 글에서는 넣지 않았습니다.'],
  ],
  early: ['/calc/break-even', '우리 가게 본전 매출 계산하기'],
  next: { href: '/calc/break-even', text: '손익분기점 계산기 열기' },
};
