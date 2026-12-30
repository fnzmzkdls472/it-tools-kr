// @vitest-environment node
// 메뉴 원가의 셈. 손으로 셈한 값, 농림축산식품부의 보기, 값을 하나씩 올려 가며 찾은 판매가와 맞춰 본다
import { describe, expect, it } from 'vitest';
import { VAT, WAYS, costOf, each, near, priceFor, sell } from './cost.js';
import { blank, doubt, keepGoods, look, percent, quantity, reckon, useOf } from './lines.js';
import { LINES } from './sample.js';
import { howOf, small } from './words.js';

const BARE = { tax: 'plain', card: 0, cut: 0, pay: 0, fee: 0, mean: 0 };
const line = more => ({ name: '두부', known: false, paid: '', amount: '', unit: 'kg', use: '', waste: '', taxed: false, out: false, ...more });

describe('재료의 값', () => {
  it('손으로 셈한 값과 같다', () => {
    // 9,800 ÷ 1,000 = 9.8. 버리는 몫 10%면 5,400 ÷ 2,700 = 2. 부가세가 든 66,000 은 60,000 이라 하나에 200
    expect(each({ paid: 9800, amount: 1, unit: 'kg' }, 'plain')).toBeCloseTo(9.8, 9);
    expect(each({ paid: 5400, amount: 3, unit: 'kg', waste: 10 }, 'plain')).toBeCloseTo(2, 9);
    expect(each({ paid: 66000, amount: 300, unit: '개', taxed: true }, 'plain')).toBeCloseTo(200, 9);
  });

  it('산 값에 든 부가세는 일반과세자만 뺀다', () => {
    expect(['plain', 'easy', 'none'].map(tax => near(each({ paid: 11000, amount: 10, unit: 'L', taxed: true }, tax) * 1000))).toEqual([1000, 1100, 1100]);
    expect(near(each({ paid: 11000, amount: 10, unit: 'L' }, 'plain') * 1000)).toBe(1100);
  });

  it('예시는 매장 2,370원, 포장 2,570원이다', () => {
    const now = reckon({ lines: LINES, on: ['hall', 'take', 'ride'], price: { hall: 9500 }, shop: BARE });
    expect(now.seen.map(x => near(x.won))).toEqual([1470, 280, 120, 240, 260, 200]);
    expect(now.ways.map(x => x.cost)).toEqual([2370, 2570, 2570]); // 용기는 포장과 배달에만 든다
    // 9,500 ÷ 11 = 863.6. 9,500 - 864 - 2,370 = 6,266. 2,370 ÷ 8,636 = 27.4%
    expect(now.ways[0].sold).toMatchObject({ price: 9500, vat: 864, cost: 2370, fee: 0, ride: 0, left: 6266 });
    expect(now.ways.map(x => (x.sold.share * 100).toFixed(1))).toEqual(['27.4', '29.8', '29.8']);
    expect(now.lacks).toBe(0);
  });

  it('원으로 맞추는 것은 다 더한 다음에 한 번만 한다', () => {
    expect(costOf([{ won: 0.4 }, { won: 0.4 }, { won: 0.4 }], 'hall')).toBe(1);
    expect(costOf([{ won: 0.1 }, { won: 0.2 }, { won: 0.2 }], 'hall')).toBe(1); // 0.5 는 올린다
    expect(near(1.4999999)).toBe(2); // 끝자리 때문에 튀지 않게
    expect(near(1.499999)).toBe(1);
  });
});

describe('팔았을 때', () => {
  it('배달앱에 드는 돈은 농림축산식품부의 보기와 같다: 2만 원에 6,116원', () => {
    const app = { cut: 7.8, pay: 3, fee: 3400 };
    const all = tax => sell(20000, 0, 'ride', { ...BARE, ...app, tax });
    expect(all('none').fee + all('none').ride).toBe(6116); // 5,560 + 부가세 556
    expect(all('easy').fee + all('easy').ride).toBe(6116);
    expect(all('plain').fee + all('plain').ride).toBe(5560); // 부가세는 신고할 때 돌려받는다
  });

  it('부가세는 11분의 1, 1.5%, 없음이다', () => {
    expect(['plain', 'easy', 'none'].map(tax => sell(11000, 3300, 'hall', { ...BARE, tax }))).toMatchObject([{ vat: 1000, left: 6700 }, { vat: 165, left: 7535 }, { vat: 0, left: 7700 }]);
    expect(sell(11000, 3300, 'hall', BARE).share).toBeCloseTo(0.33, 9);
    expect(VAT.easy).toBeCloseTo(0.15 * 0.1, 12); // 부가가치율 15% × 세율 10%
  });

  it('카드 수수료는 매장과 포장에서, 앱에 드는 돈은 배달에서만 뺀다', () => {
    const shop = { ...BARE, card: 1.5, cut: 7, pay: 3, fee: 3000 };
    expect(WAYS.map(way => sell(10000, 3000, way, shop)).map(x => [x.fee, x.ride])).toEqual([[150, 0], [150, 0], [1000, 3000]]);
    expect(sell(10000, 3000, 'hall', { ...shop, tax: 'none' }).fee).toBe(150); // 카드사 수수료에는 부가세가 붙지 않는다
  });

  it('평균 주문보다 싼 메뉴는 배달비를 값만큼만 낸다', () => {
    const ride = (price, mean) => sell(price, 0, 'ride', { ...BARE, fee: 3000, mean }).ride;
    expect([ride(5000, 20000), ride(20000, 20000), ride(30000, 20000), ride(5000, 0)]).toEqual([750, 3000, 3000, 3000]);
  });
});

describe('받아야 할 판매가', () => {
  it('손으로 셈한 값과 같다', () => {
    // 3,000 ÷ 0.3 × 1.1 = 11,000
    expect(priceFor(3000, 'hall', BARE, { share: 30 })).toBe(11000);
    expect(priceFor(3001, 'hall', BARE, { share: 30 })).toBe(11100);
    // (3,000 + 5,000) × 1.1 = 8,800
    expect(priceFor(3000, 'hall', BARE, { left: 5000 })).toBe(8800);
    // 배달: (3,000 + 5,000 + 3,400) ÷ (10/11 - 0.108) = 14,230.6
    expect(priceFor(3000, 'ride', { ...BARE, cut: 7.8, pay: 3, fee: 3400 }, { left: 5000 })).toBe(14300);
    expect(priceFor(3000, 'hall', { ...BARE, tax: 'none' }, { left: 5000 })).toBe(8000);
  });

  it('정할 수 없으면 0원이라고 하지 않는다', () => {
    expect(priceFor(3000, 'ride', { ...BARE, cut: 60, pay: 40 }, { left: 1000 })).toBeNull();
    expect(priceFor(0, 'hall', BARE, { share: 30 })).toBeNull();
  });

  it('100원씩 올려 가며 찾은 값과 같다', () => {
    let seed = 20261230;
    const dice = (from, to) => {
      seed = (seed * 48271) % 2147483647;
      return from + Math.floor(seed / 2147483647 * (to - from + 1));
    };
    let found = 0;
    for (let i = 0; i < 400; i++) {
      const way = WAYS[i % 3];
      const shop = { tax: Object.keys(VAT)[dice(0, 2)], card: dice(0, 30) / 10, cut: dice(0, 150) / 10, pay: dice(0, 33) / 10, fee: dice(0, 50) * 100, mean: dice(0, 2) ? dice(50, 400) * 100 : 0 };
      const cost = dice(1, 9000);
      const goal = [{ share: dice(15, 70) }, { left: dice(0, 12000) }, { share: dice(15, 70), left: dice(0, 12000) }][dice(0, 2)];
      let want = null;
      for (let price = 100; price <= 200000 && want === null; price += 100) {
        const { left, vat } = sell(price, cost, way, shop);
        want = (goal.left === undefined || left >= goal.left) && (!goal.share || cost * 100 <= goal.share * (price - vat) + 1e-6) ? price : null;
      }
      expect([i, priceFor(cost, way, shop, goal)]).toEqual([i, want]);
      found += want !== null;
    }
    expect(found).toBeGreaterThan(390);
  });
});

describe('적은 글자를 읽기', () => {
  it('양과 단위', () => {
    const list = { '1': [1, undefined], '1,500': [1500, undefined], ' 1.5 ': [1.5, undefined], '.5': [0.5, undefined], '10kg': [10, 'kg'], '10 KG': [10, 'kg'], '10킬로': [10, 'kg'], '１０ｋｇ': [10, 'kg'], '500 그램': [500, 'g'], '1.8L': [1.8, 'L'], '1.8리터': [1.8, 'L'], '900ml': [900, 'ml'], '900㎖': [900, 'ml'], '3㎏': [3, 'kg'], '30개': [30, '개'], '2 장': [2, '개'], '1/2': [0.5, undefined], '반': [0.5, undefined], '반 개': [0.5, '개'], '1/4개': [0.25, '개'], '': [0, undefined], '  ': [0, undefined] };
    expect(Object.keys(list).map(quantity)).toEqual(Object.values(list).map(([n, unit]) => ({ n, unit })));
  });

  it('못 읽는 것을 0 이나 다른 수로 넘기지 않는다', () => {
    for (const text of ['조금', '한 줌', '1.2345', '1,50', '1..5', '5큰술', '1/0', '-3', '1 500 kg 2', 'kg', '10~20', '1e3']) {
      expect([text, quantity(text).n]).toEqual([text, Number.NaN]);
    }
  });

  it('쓰는 양은 산 단위에 맞춘다', () => {
    expect([useOf('150', 'kg'), useOf('0.15kg', 'kg'), useOf('150g', 'kg'), useOf('0.2L', 'L'), useOf('1/2', '개'), useOf('0.1kg', 'kg')]).toEqual([150, 150, 150, 200, 0.5, 100]);
    expect([useOf('150g', '개'), useOf('1개', 'kg'), useOf('200ml', 'kg')]).toEqual([Number.NaN, Number.NaN, Number.NaN]);
  });

  it('백분율', () => {
    expect([percent('7.8'), percent('7.8%'), percent(' 7.8 ％'), percent('10프로'), percent(''), percent('7,8'), percent('조금')]).toEqual([7.8, 7.8, 7.8, 10, 0, Number.NaN, Number.NaN]);
  });

  it('빠진 칸을 하나씩 알린다', () => {
    const lack = more => look(line(more), 'plain').lack;
    expect(lack({})).toBe('산 값을 적어 주세요');
    expect(lack({ paid: '많이' })).toBe('산 값을 적어 주세요');
    expect(lack({ paid: '9800' })).toBe('산 양을 적어 주세요');
    expect(lack({ paid: '9800', amount: '0' })).toBe('산 양을 적어 주세요');
    expect(lack({ paid: '9800', amount: '1', waste: '100' })).toBe('버리는 몫은 0부터 99까지 적어 주세요');
    expect(lack({ paid: '9800', amount: '1' })).toBe('쓰는 양을 적어 주세요');
    expect(lack({ paid: '9800', amount: '1', use: '두 줌' })).toBe('쓰는 양을 적어 주세요');
    expect(lack({ paid: '9800', amount: '30', unit: '개', use: '150g' })).toBe('쓰는 양을 적어 주세요');
    expect(lack({ known: true })).toBe('드는 돈을 적어 주세요');
    expect(lack({ paid: '9800', amount: '1', use: '150' })).toBeUndefined();
    expect(look(line({ paid: '0', amount: '1', use: '10' }), 'plain').won).toBe(0); // 거저 얻은 재료. 0 을 적은 것은 적은 것이다
    expect(look(line({ paid: '450', known: true, amount: '이상한 글' }), 'plain')).toEqual({ won: 450, paid: 450 });
  });

  it('다 적지 않은 줄은 세어서 알리고, 빈 줄은 세지 않는다', () => {
    const lines = [line({ paid: '9800', amount: '1', use: '150' }), line({ paid: '3000' }), line({ name: ' ' })];
    const now = reckon({ lines, on: ['hall'], price: { hall: 9500 }, shop: BARE });
    expect([now.lacks, now.some, now.ways[0].cost, blank(lines[2])]).toEqual([1, true, 1470, true]);
    expect(reckon({ lines: [lines[1]], on: ['hall'], price: {}, shop: BARE })).toMatchObject({ some: false, lacks: 1, ways: [{ cost: 0, sold: undefined }] });
  });

  it('단위를 잘못 고른 듯하면 물어본다', () => {
    const ask = (more, price) => doubt(look(line(more), 'plain'), price);
    expect(ask({ paid: '9800', amount: '1000', unit: 'kg', use: '150' })).toBe('산 양이 1,000kg이면 아주 많습니다. 단위가 맞나요?');
    expect(ask({ paid: '9800', amount: '1', unit: 'g', use: '150' })).toBe('1g 값이 아주 비쌉니다. 산 양과 단위가 맞나요?');
    expect(ask({ paid: '9800', amount: '1', unit: 'kg', use: '1500' }, 9500)).toBe('재료 하나가 판매가보다 비쌉니다. 쓰는 양이 맞나요?');
    expect(ask({ paid: '9800', amount: '1', unit: 'kg', use: '150' }, 9500)).toBe('');
    expect(ask({ paid: '30000', amount: '1', unit: '개', use: '1' })).toBe('');
  });
});

describe('말과 남기는 것', () => {
  it('작은 돈', () => {
    expect([0.354, 9.8, 25, 25.55, 260, 1470.4, 0].map(small)).toEqual(['0.35원', '9.8원', '25원', '25.6원', '260원', '1,470원', '0원']);
  });

  it('재료 줄의 설명', () => {
    const how = more => howOf(line(more), look(line(more), 'plain'));
    expect(how({ paid: '5400', amount: '3', use: '60', waste: '10' })).toBe('3kg에 5,400원, 60g 씀, 10% 버림');
    expect(how({ paid: '66000', amount: '300', unit: '개', use: '1', out: true })).toBe('포장·배달만, 300개에 66,000원, 1개 씀');
    expect(how({ paid: '450', known: true })).toBe('드는 돈을 바로 적음');
  });

  it('다음 메뉴에 쓸 재료를 남긴다. 예시와 덜 적은 것은 빼고, 같은 이름은 새것으로 바꾼다', () => {
    const old = keepGoods([], [line({ paid: '9800', amount: '1', use: '150' }), line({ name: '파', paid: '3000', amount: '1' }), line({ name: '무' }), ...LINES], 'plain');
    expect(old.map(x => [x.name, x.paid, x.use, x.sample])).toEqual([['두부', '9800', undefined, undefined], ['파', '3000', undefined, undefined]]);
    expect(keepGoods(old, [line({ name: ' 파 ', paid: '4000', amount: '1' })], 'plain').map(x => [x.name, x.paid])).toEqual([['파', '4000'], ['두부', '9800']]);
  });
});
