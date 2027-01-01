// 아메리카노와 라떼 한 잔의 원가. 카페 사장님이 메뉴 원가 계산기(/calc/menu-cost)로 오시는 글
// 산 값은 모두 지어낸 보기이고 글에도 그렇게 적었다. 셈은 menu/cost.js 로 해서 계산기와 늘 같다. 평균은 restaurant-food-cost.mjs 의 KINDS(외식업체 경영실태조사)를 쓴다
import { costOf, each, priceFor, sell } from '../menu/cost.js';
import { table, won } from '../wage/pay.mjs';
import { KINDS } from './restaurant-food-cost.mjs';

const shop = { tax: 'plain', card: 0.5 };
const one = (paid, amount, unit, waste) => each({ paid, amount, unit, waste, taxed: true }, 'plain');
const bean = (paid, gram) => one(paid, 1, 'kg', 5) * gram;
const BEAN = 25000;
const SHOT = 20;
const CUP = one(120, 1, '개'); // 컵, 뚜껑, 빨대, 홀더를 더한 값
const MILK = each({ paid: 2500, amount: 1, unit: 'L', waste: 5 }, 'plain') * 200; // 흰우유는 부가세가 없다(부가가치세법 시행령 제34조의 유란류)
const shots = bean(BEAN, SHOT);
const hot = [{ won: shots }, { won: CUP, out: true }];
export const HALL = costOf(hot, 'hall');
export const TAKE = costOf(hot, 'take');
export const LATTE = costOf([...hot, { won: MILK }], 'take');
export const SOLD = [1500, 2000, 3000, 4000, 4500].map(price => sell(price, TAKE, 'take', shop));
const pct = x => `${Math.round(x * 1000) / 10}%`;
const FIXED = 6e6;
const DAYS = 26;
export const cups = left => Math.ceil(FIXED / left / DAYS);
const latte = sell(4500, LATTE, 'take', shop);
const cafe = KINDS.find(([name]) => name.startsWith('카페'))[1];
const kilo = Math.floor(1000 * 0.95 / SHOT);
const bigger = costOf([{ won: bean(BEAN, SHOT + 2) }, { won: CUP, out: true }], 'take');

export default {
  slug: 'americano-cost',
  title: '아메리카노 원가 계산, 한 잔에 얼마 남나 (원두 1kg 값으로 보는 표)',
  desc: '원두 1kg 값과 한 잔에 쓰는 g수로 아메리카노와 라떼의 원가를 구하는 법입니다. 원두 값별 표, 1,500원부터 4,500원까지 팔았을 때 남는 돈, 하루에 몇 잔을 팔아야 하는지까지 표로 봅니다.',
  h1: '아메리카노 한 잔, 원가는 얼마인가요?',
  lead: `원두 1kg을 ${won(BEAN)}에 사서 한 잔에 ${SHOT}g을 쓰면 원두와 컵을 더해 ${won(TAKE)}쯤입니다. 우리 가게의 원두 값과 g수로 바꿔 보는 법을 적었습니다.`,
  blocks: [
    {
      id: 'how',
      h2: '이렇게 셈합니다',
      html: `<p>한 잔의 원두 값은 <b>1kg 값 ÷ 1,000 × 한 잔에 쓰는 g</b>입니다. 여기에 버리는 몫과 컵을 더합니다. 아래의 산 값은 지어낸 보기이니 거래명세서를 보고 바꾸세요.</p>
${table(['들어가는 것', '산 값', '한 잔에'], [
  [`원두 ${SHOT}g`, `1kg ${won(BEAN)}`, won(Math.round(shots))],
  ['컵, 뚜껑, 빨대, 홀더', '한 벌 120원', won(Math.round(CUP))],
  ['<b>들고 가는 한 잔</b>', '', `<b>${won(TAKE)}</b>`],
  ['매장 잔에 주면', '', won(HALL)],
], '산 값에서 부가세를 뺐습니다. 아침에 맞추느라 버리는 원두를 5%로 셈했습니다. 물, 얼음, 전기는 넣지 않았습니다.')}
<p>1kg으로는 버리는 몫을 빼고 ${kilo}잔쯤 나옵니다. 한 달에 산 원두와 판 잔 수를 견주어 이보다 훨씬 적으면 g수가 늘었거나 버리는 것이 많은 것입니다.</p>`,
    },
    {
      id: 'bean',
      h2: '원두 값마다 한 잔에 얼마인가요?',
      html: `${table(['원두 1kg', '한 잔 16g', '한 잔 18g', '한 잔 20g'], [15000, 20000, 25000, 30000, 40000].map(x => [won(x), ...[16, 18, 20].map(g => won(Math.round(bean(x, g))))]), '컵 값은 넣지 않은 원두만의 값입니다. 부가세를 빼고 5%를 버리는 것으로 셈했습니다.')}
<p>원두를 1kg에 5,000원 비싼 것으로 바꾸면 ${SHOT}g짜리 한 잔에 ${won(Math.round(bean(BEAN + 5000, SHOT) - shots))}이 늘어납니다. 하루 100잔이면 한 달에 ${won(Math.round((bean(BEAN + 5000, SHOT) - shots) * 100 * DAYS / 1000) * 1000)}쯤입니다.</p>`,
    },
    {
      id: 'left',
      h2: '얼마에 팔면 얼마가 남나요?',
      html: `${table(['판매가', '남는 돈', '원가율', '하루에 팔 잔'], SOLD.map(x => [won(x.price), `<b>${won(x.left)}</b>`, pct(x.share), `${cups(x.left).toLocaleString('ko-KR')}잔`]), `일반과세자가 들고 가는 잔으로 팔 때입니다. 부가세와 카드 수수료 0.5%를 뺐습니다. 마지막 칸은 월세와 인건비가 한 달 ${(FIXED / 1e4).toLocaleString('ko-KR')}만 원인 가게가 ${DAYS}일을 열 때 본전이 되는 잔 수입니다.`)}
<p>2,000원에 파는 가게는 4,000원에 파는 가게보다 ${(cups(SOLD[1].left) / cups(SOLD[3].left)).toFixed(1)}배 많이 팔아야 합니다. 값을 정하기 앞서 그만큼 지나가는 자리인지부터 보세요. 우리 가게의 월세와 인건비로는 <a href="/calc/break-even">손익분기점 계산기</a>에서 봅니다.</p>`,
    },
    {
      id: 'latte',
      h2: '라떼는 왜 더 받아야 하나요?',
      html: `<p>우유가 들어가기 때문입니다. 1L에 2,500원인 우유를 200ml 넣으면 ${won(Math.round(MILK))}이 더해져서 한 잔에 ${won(LATTE)}입니다. 흰우유에는 부가세가 없어서 산 값 그대로 셈했습니다.</p>
<ul>
<li><b>4,500원에 팔면</b><br>${won(latte.left)}이 남고 원가율은 ${pct(latte.share)}입니다.</li>
<li><b>4,000원짜리 아메리카노만큼 남기려면</b><br>${won(priceFor(LATTE, 'take', shop, { left: SOLD[3].left }))}을 받아야 합니다.</li>
</ul>
<p>시럽, 휘핑크림, 과일청이 들어가는 음료는 재료가 더 많으니 하나씩 적어서 보세요. <a href="/calc/menu-cost">무료 메뉴 원가 계산기</a>에 산 값과 쓰는 양을 적으면 바로 나옵니다.</p>`,
    },
    {
      id: 'miss',
      h2: '많이 빠뜨리는 것',
      html: `<ul>
<li><b>g수</b><br>한 잔에 2g만 더 담겨도 ${won(bigger - TAKE)}이 늘어납니다. 바쁠 때 저울을 안 쓰면 가장 먼저 새는 곳입니다.</li>
<li><b>버리는 잔</b><br>아침에 맛을 맞추는 잔, 잘못 나간 잔, 직원이 마시는 잔도 원두를 씁니다.</li>
<li><b>덤</b><br>진하게 달라는 분께 원두를 공짜로 더 넣으면 그 값이 그대로 나갑니다. 쿠폰 열 잔에 한 잔은 10% 할인과 비슷합니다.</li>
<li><b>배달</b><br>같은 값에 배달로 팔면 앱 수수료와 배달비가 더 빠집니다. <a href="/calc/delivery-app-fee">배달앱 수수료 계산기</a></li>
</ul>
<p>정부 조사에서 카페와 음료점의 재료비는 평균 매출의 ${cafe}%였습니다. 디저트와 음식까지 모두 더한 값이라 커피만 놓고 보면 위의 표처럼 이보다 낮게 나옵니다. 다른 업종과 견준 표는 <a href="/guide/restaurant-food-cost">음식점 원가율 글</a>에 있습니다. 음식 메뉴는 <a href="/guide/popular-menu-cost">김밥, 떡볶이, 치킨 원가</a>를 보세요.</p>`,
    },
  ],
  faq: [
    ['원가율은 몇 %가 알맞나요?', '커피는 재료비보다 월세와 인건비가 큽니다. 원가율 하나로 정하지 말고, 한 잔에 남는 돈에 하루 잔 수를 곱해 월세와 인건비가 나오는지 보세요.'],
    ['원두를 직접 볶으면요?', '생두는 볶으면 물이 빠져 가벼워집니다. 생두 값을 볶은 뒤의 무게로 나누세요. 1kg이 850g이 되었다면 850으로 나눕니다.'],
    ['간이과세자도 같나요?', '산 값에 든 부가세를 거의 돌려받지 못하니 산 값 그대로 셈하세요. 대신 판매가에서 나가는 부가세가 1.5%로 적습니다. 메뉴 원가 계산기에서 고를 수 있습니다.'],
    ['디카페인은 얼마를 더 받나요?', `1kg에 10,000원 비싸면 ${SHOT}g짜리 한 잔에 ${won(Math.round(bean(BEAN + 10000, SHOT) - shots))}이 더 듭니다. 부가세와 카드 수수료까지 생각하면 ${won(priceFor(TAKE + Math.round(bean(BEAN + 10000, SHOT) - shots), 'take', shop, { left: SOLD[3].left }) - 4000)}을 더 받아야 전만큼 남습니다.`],
  ],
  early: ['/calc/menu-cost', '우리 가게 메뉴로 계산하기'],
  next: { href: '/calc/menu-cost', text: '메뉴 원가 계산기 열기' },
};
