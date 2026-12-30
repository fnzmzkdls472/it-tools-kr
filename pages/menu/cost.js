// 메뉴 하나의 원가, 원가율, 남는 돈, 받아야 할 판매가. 적은 글자를 읽는 일은 lines.js 가 한다
// 근거(2026년 12월 30일에 읽음): 부가가치세법 제29조 ⑦(받은 돈의 110분의 100이 공급가액), 제30조(10%), 제38조 ①(산 것에 든 부가세를 뺌),
// 제63조 ②와 시행령 제111조 ②(간이과세 음식점은 15% × 10%), 제69조 ①(한 해 4,800만 원 미만은 내지 않음), 제26조 ① 11(카드사 수수료에는 부가세가 없음)
// 배달앱에 드는 돈은 농림축산식품부 설명자료(2025년 5월 7일)의 보기와 맞춰 본다. 수수료 요율은 가게마다 다르고 자주 바뀌어서 어디에도 적어 두지 않는다

export const WAYS = ['hall', 'take', 'ride']; // 매장, 포장, 배달
export const UNITS = { kg: ['g', 1000], g: ['g', 1], L: ['ml', 1000], ml: ['ml', 1], 개: ['개', 1] }; // 산 단위: [쓰는 단위, 몇 배]
export const VAT = { plain: 1 / 11, easy: 0.015, none: 0 }; // 판매가에서 부가세로 나가는 몫: 일반과세자, 간이과세자(음식점), 내지 않음
export const STEP = 100; // 받아야 할 판매가를 맞추는 단위

// 원으로 맞춘다. 0.1 + 0.2 같은 끝자리 때문에 튀지 않게 여섯째 자리에서 먼저 맞춘다
export const near = x => Math.floor(Math.round(x * 1e6) / 1e6 + 0.5);

// 1g, 1ml, 1개의 값. waste 는 손질하고 버리는 몫(%), taxed 는 산 값에 부가세가 들어 있는지
export function each({ paid, amount, unit, waste = 0, taxed = false }, tax) {
  return paid * (taxed && tax === 'plain' ? 10 / 11 : 1) / (amount * UNITS[unit][1] * (1 - waste / 100));
}

// 메뉴 하나의 원가. lines 는 [{ won: 이 메뉴에 드는 돈, out: 포장과 배달에만 쓰는지 }]
export const costOf = (lines, way) => near(lines.reduce((sum, { won, out }) => sum + (out && way === 'hall' ? 0 : won), 0));

// 파는 방법마다 떼이는 것. rate 는 판매가에 곱하는 몫, order 는 한 건에 드는 돈, mean 은 한 건의 평균 주문 금액
// 앱 수수료와 배달비에는 부가세 10%가 따로 붙는다. 일반과세자는 그 부가세를 돌려받는 셈이라 세지 않는다
function takes(way, { tax, card = 0, cut = 0, pay = 0, fee = 0, mean = 0 }) {
  const more = tax === 'plain' ? 1 : 1.1;
  return way === 'ride' ? { rate: (cut + pay) / 100 * more, order: fee * more, mean } : { rate: card / 100, order: 0, mean: 0 };
}

// 이 값에 팔면. { vat, fee: 수수료, ride: 배달비, left: 남는 돈, share: 원가율(부가세를 뺀 판매가에서 원가의 몫) }
export function sell(price, cost, way, shop) {
  const { rate, order, mean } = takes(way, shop);
  const vat = near(price * VAT[shop.tax]);
  const fee = near(price * rate);
  const ride = near(order * (mean ? Math.min(1, price / mean) : 1)); // 여러 가지를 함께 시키면 배달비를 값에 맞춰 나눈다
  return { price, cost, vat, fee, ride, left: price - vat - cost - fee - ride, share: cost / (price - vat) };
}

// 받아야 할 가장 낮은 판매가. goal 은 { share: 바라는 원가율(%), left: 남길 돈 } 가운데 하나나 둘 다. 정할 수 없으면 null
export function priceFor(cost, way, shop, { share, left }, step = STEP) {
  if (!cost && left === undefined) {
    return null; // 원가가 없으면 원가율로는 값을 정할 수 없다
  }
  const { rate, order, mean } = takes(way, shop);
  const net = 1 - VAT[shop.tax];
  const fits = (price) => {
    const x = sell(price, cost, way, shop);
    return (share === undefined || cost * 100 <= share * (price - x.vat) + 1e-6) && (left === undefined || x.left >= left);
  };
  let least = share === undefined ? 0 : cost / (share / 100) / net;
  if (left !== undefined) {
    const slope = net - rate - (mean ? order / mean : 0);
    const small = mean && slope > 0 ? (cost + left) / slope : Number.POSITIVE_INFINITY; // 평균 주문보다 싼 메뉴는 배달비를 나눠 낸다
    if (small > mean && net - rate <= 0) {
      return null; // 수수료와 부가세가 판매가보다 많다
    }
    least = Math.max(least, small <= mean ? small : (cost + left + order) / (net - rate));
  }
  // 원으로 맞춘 끝자리 때문에 한 단위 아래나 위가 답일 때가 있다
  const start = Math.max(1, Math.floor(least / step + 1e-9));
  return [start, start + 1, start + 2].map(n => n * step).find(fits) ?? null;
}
