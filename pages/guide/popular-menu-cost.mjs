// 김밥, 떡볶이, 치킨의 원가. 분식집과 치킨집 사장님이 메뉴 원가 계산기(/calc/menu-cost)로 오시는 글
// 산 값은 모두 지어낸 보기이고 글에도 그렇게 적었다. 셈은 menu/cost.js 로 하고 배달앱 요율은 calc/app-calc.js 의 것을 쓴다
// 쌀, 달걀, 채소, 생닭은 부가세가 없는 재료(부가가치세법 제26조 ① 1)라 산 값 그대로 셈한다
import { PAY, TIERS } from '../calc/app-calc.js';
import { costOf, each, priceFor, sell } from '../menu/cost.js';
import { WAGE, law, table, won } from '../wage/pay.mjs';

const shop = { tax: 'plain', card: 0.5 };
const [, cut, , fee] = TIERS[0];
const ride = { ...shop, cut, pay: PAY, fee };
// [재료, 산 값, 얼마, 단위, 한 개에 쓰는 양, 부가세가 들었는지, 버리는 %, 포장에만 쓰는지, 산 값의 앞에 적을 말]
const line = ([name, paid, amount, unit, use, taxed = false, waste = 0, out = false, unitName = `${amount}${unit}`]) => ({ name, bought: `${unitName} ${won(paid)}`, won: each({ paid, amount, unit, waste, taxed }, 'plain') * use, out });
const ROLL = [
  ['쌀 90g', 60000, 20, 'kg', 90],
  ['김 1장', 10000, 100, '개', 1, false, 0, false, '100장'],
  ['달걀 반 개', 7500, 30, '개', 0.5],
  ['당근, 시금치 40g', 4000, 1, 'kg', 40, false, 15],
  ['햄, 맛살, 단무지', 350, 1, '개', 1, true, 0, false, '한 벌'],
  ['참기름, 소금', 40, 1, '개', 1, true, 0, false, '한 벌'],
  ['은박지, 봉투', 60, 1, '개', 1, true, 0, true, '한 벌'],
].map(line);
const RICE = [
  ['떡 200g', 4000, 1, 'kg', 200, true],
  ['어묵 60g', 6000, 1, 'kg', 60, true],
  ['대파, 양배추 50g', 3000, 1, 'kg', 50, false, 15],
  ['고추장, 설탕, 가루', 250, 1, '개', 1, true, 0, false, '한 벌'],
  ['그릇, 뚜껑, 봉투', 250, 1, '개', 1, true, 0, true, '한 벌'],
].map(line);
const BIRD = [
  ['닭 1마리', 5500, 1, '개', 1, false, 0, false, '1마리'],
  ['튀김가루 150g', 3500, 1, 'kg', 150, true],
  ['기름(한 통에 60마리)', 45000, 60, '개', 1, true, 0, false, '18L'],
  ['무, 소스, 음료', 900, 1, '개', 1, true, 0, false, '한 벌'],
  ['상자, 봉투', 600, 1, '개', 1, true, 0, true, '한 벌'],
].map(line);
const named = [['김밥 한 줄', ROLL, 4000], ['떡볶이 1인분', RICE, 5000], ['치킨 한 마리', BIRD, 20000]];
export const MENUS = named.map(([name, lines, price]) => ({ name, price, cost: costOf(lines, 'take'), ...sell(price, costOf(lines, 'take'), 'take', shop) }));
const [roll, rice, bird] = MENUS;
export const RIDE = sell(bird.price, bird.cost, 'ride', ride);
export const SAME = priceFor(bird.cost, 'ride', ride, { left: bird.left });
const pct = x => `${Math.round(x * 1000) / 10}%`;
const rows = (lines, cost) => [...lines.map(x => [x.name, x.bought, won(Math.round(x.won))]), ['<b>합계</b>', '', `<b>${won(cost)}</b>`]];
export const dearer = (lines, i, more) => Math.round(lines[i].won * more);

export default {
  slug: 'popular-menu-cost',
  title: '김밥, 떡볶이, 치킨 원가 계산: 한 줄, 1인분, 한 마리에 얼마 남나',
  desc: '분식집과 치킨집에서 많이 파는 세 메뉴의 원가를 재료별로 적은 표입니다. 우리 가게의 산 값으로 바꿔 보는 법, 포장과 배달로 팔 때 남는 돈, 많이 빠뜨리는 재료를 정리했습니다.',
  h1: '김밥, 떡볶이, 치킨은 원가가 얼마인가요?',
  lead: `아래 보기로 셈하면 김밥 한 줄 ${won(roll.cost)}, 떡볶이 1인분 ${won(rice.cost)}, 치킨 한 마리 ${won(bird.cost)}입니다. 산 값은 지어낸 보기이니 거래명세서를 보고 우리 가게의 값으로 바꾸세요.`,
  blocks: [
    {
      id: 'three',
      h2: '세 메뉴를 나란히 놓으면',
      html: `${table(['메뉴', '판매가', '원가', '남는 돈'], MENUS.map(x => [x.name, won(x.price), won(x.cost), `<b>${won(x.left)}</b>`]), '포장으로 팔 때입니다. 일반과세자의 부가세와 카드 수수료 0.5%를 뺐습니다. 월세, 인건비, 가스와 전기는 빼기 전입니다.')}
<p>원가율은 김밥 ${pct(roll.share)}, 떡볶이 ${pct(rice.share)}, 치킨 ${pct(bird.share)}입니다. 치킨은 원가율이 가장 높아도 하나를 팔 때 남는 돈은 가장 큽니다. 원가율만 보지 말고 한 개에 남는 돈과 만드는 시간을 함께 보세요.</p>`,
    },
    {
      id: 'gimbap',
      h2: '김밥 한 줄',
      html: `${table(['재료', '산 값', '한 줄에'], rows(ROLL, roll.cost), '쌀 90g으로 지으면 밥이 200g쯤 됩니다. 한 벌은 한 줄에 쓰는 만큼을 묶은 것입니다. 당근과 시금치는 다듬고 버리는 몫을 15%로 보았습니다.')}
<p>김밥은 재료보다 손이 더 듭니다. 재료를 볶고 썰고 마는 데 한 줄에 3분이 걸리면 최저시급으로 ${won(WAGE * 3 / 60)}이 더 나갑니다. 원가에 이만큼을 더해서 보세요.</p>
<p>참치나 소고기를 넣는 김밥은 그 재료만 바꾸면 됩니다. 참치캔 1.88kg이 15,000원이고 한 줄에 50g을 넣으면 ${won(Math.round(each({ paid: 15000, amount: 1.88, unit: 'kg', taxed: true }, 'plain') * 50))}이 더해집니다.</p>`,
    },
    {
      id: 'tteokbokki',
      h2: '떡볶이 1인분',
      html: `${table(['재료', '산 값', '1인분에'], rows(RICE, rice.cost), '한 벌은 1인분에 쓰는 만큼입니다.')}
<p>떡과 어묵이 원가의 60%쯤입니다. 떡을 200g 담다가 250g을 담으면 ${won(dearer(RICE, 0, 0.25))}이 더 듭니다. 그릇도 ${won(Math.round(RICE[4].won))}이라 매장에서 먹는 손님보다 포장 손님이 그만큼 더 듭니다.</p>`,
    },
    {
      id: 'chicken',
      h2: '치킨 한 마리',
      html: `${table(['재료', '산 값', '한 마리에'], rows(BIRD, bird.cost), '기름은 한 통으로 몇 마리를 튀기는지로 나눕니다. 여기서는 60마리로 보았습니다.')}
<p>같은 ${won(bird.price)}이어도 배달이면 남는 돈이 크게 줄어듭니다.</p>
${table(['', '포장', '배달'], [
  ['판매가', won(bird.price), won(RIDE.price)],
  ['원가', won(bird.cost), won(RIDE.cost)],
  ['부가세', won(bird.vat), won(RIDE.vat)],
  ['카드나 앱 수수료', won(bird.fee), won(RIDE.fee)],
  ['배달비', '0원', won(RIDE.ride)],
  ['<b>남는 돈</b>', `<b>${won(bird.left)}</b>`, `<b>${won(RIDE.left)}</b>`],
], `배달은 중개 ${cut}%, 결제 ${PAY}%, 배달비 ${won(fee)}으로 셈했습니다. 가게의 구간에 따라 다릅니다.`)}
<p>배달로도 포장만큼 남기려면 ${won(SAME)}을 받아야 합니다. 우리 가게의 구간으로는 <a href="/calc/delivery-app-fee">배달앱 수수료 계산기</a>에서 보세요. 프랜차이즈는 닭과 소스를 본사에서 사는 값으로 바꾸고, 본사에 내는 돈도 함께 넣으세요.</p>`,
    },
    {
      id: 'mine',
      h2: '우리 가게 메뉴로 바꾸는 법',
      html: `<ol>
<li>그 메뉴를 하나 만들면서 넣는 것을 모두 저울에 올려 적습니다.</li>
<li>거래명세서에서 산 값과 양을 찾습니다. 산 값 ÷ 산 양 × 쓰는 양이 그 재료의 값입니다.</li>
<li>다듬고 버리는 재료는 남은 무게로 나눕니다. 1kg을 사서 850g을 쓰면 850으로 나눕니다.</li>
<li>재료에 부가세가 들었는지 봅니다. 쌀, 달걀, 채소, 생고기에는 없고(${law('부가가치세법/제26조', '부가가치세법 제26조')}) 가공한 재료와 그릇에는 대개 있습니다. 일반과세자는 그 부가세를 빼고 셈합니다.</li>
</ol>
<p>손으로 나누기 번거로우면 <a href="/calc/menu-cost">무료 메뉴 원가 계산기</a>에 산 값과 쓰는 양만 적으세요. 받아야 할 판매가까지 나옵니다.</p>
<p>많이 빠뜨리는 것은 기름, 양념, 반찬으로 나가는 단무지와 무, 젓가락과 봉투입니다. 하나에 100원씩만 빠져도 한 달에 2,000개를 팔면 200,000원입니다.</p>`,
    },
  ],
  faq: [
    ['원가율은 몇 %면 되나요?', '정부 조사에서 음식점의 재료비는 평균 매출의 40% 안팎이었습니다. 메뉴마다 다르니 하나에 남는 돈도 함께 보세요. <a href="/guide/restaurant-food-cost">업종별 원가율 표</a>'],
    ['간이과세자는요?', '산 값에 든 부가세를 거의 돌려받지 못하니 산 값 그대로 셈하세요. 대신 판매가에서 나가는 부가세가 적습니다. 메뉴 원가 계산기에서 고를 수 있습니다.'],
    ['세트로 묶으면 어떻게 셈하나요?', `원가는 더하고 판매가는 세트값으로 봅니다. 김밥과 떡볶이를 따로 팔면 ${won(roll.price + rice.price)}인데 세트로 8,000원을 받으면 남는 돈이 ${won(roll.left + rice.left)}에서 ${won(sell(8000, roll.cost + rice.cost, 'take', shop).left)}으로 줄어듭니다.`],
    ['재료값이 오르면 바로 값을 올려야 하나요?', `오른 재료가 한 개에 얼마인지부터 보세요. 닭이 한 마리에 500원 오르면 치킨 한 마리에서 그대로 500원이 줄지만, 쌀이 10% 오르면 김밥 한 줄에 ${won(dearer(ROLL, 0, 0.1))}입니다.`],
  ],
  early: ['/calc/menu-cost', '우리 가게 메뉴로 계산하기'],
  next: { href: '/calc/menu-cost', text: '메뉴 원가 계산기 열기' },
};
