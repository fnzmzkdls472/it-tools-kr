// @vitest-environment node
// 송장번호를 주문에 되붙이는 일. 남의 번호가 적히는 것이 가장 나쁘다. 헷갈리면 비워 두고 묻는다
import { describe, expect, it } from 'vitest';
import { crowd } from './crowd.mjs';
import { attach, tracksOf } from './match.js';
import { ordersOf, sort } from './orders.js';
import { tableOf } from './table.js';

const HEAD = ['상품주문번호', '주문번호', '수취인명', '수취인연락처1', '통합배송지', '상품명', '수량'];
const HONG = ['홍길동', '010-1234-1111', '서울특별시 중구 세종대로 110 (태평로1가) 3층'];
const LEE = ['이두리', '010-1234-2222', '부산광역시 연제구 중앙대로 1001'];
const KIM = ['홍길동', '010-5678-3333', '서울 중구 을지로 30 (소공동) 2층']; // 이름이 같은 다른 분
const read = rows => tableOf([{ name: 'Sheet1', state: 'visible', rows }]);
const orders = (...rows) => sort(ordersOf(read([HEAD, ...rows])).lines);
const line = (no, who, item = '감귤 5kg', order = `2026122400${no}`) => [`2026122499${no}`, order, ...who, item, 1];
const tracks = (head, ...rows) => tracksOf(read([head, ...rows]));
const CJ = ['운송장번호', '받는분성명', '받는분전화번호', '받는분주소', '품목명', '고객주문번호'];
const N = [568012340001, 568012340002, 568012340003].map(String);

describe('송장 파일 읽기', () => {
  it('번호가 숫자이거나 줄표가 있어도 같게 읽고, 번호가 없는 줄은 뺀다', () => {
    const got = tracks(['반품송장번호', ...CJ], ['', 568012340001, ...HONG, '감귤', '20261224001, 20261224002'], ['', '5680-1234-0002', ...LEE, '', ''], ['', '', '박셋', '010-0000-3333', '대구 중구 동성로 1', '', '']);
    expect(got.map(x => [x.at, x.track, x.name, x.phones, x.ids])).toEqual([
      [1, N[0], '홍길동', ['010-1234-1111'], ['20261224001', '20261224002']],
      [2, N[1], '이두리', ['010-1234-2222'], []],
    ]);
  });
});

describe('어느 분 것인지', () => {
  it('주문번호가 맞으면 이름이 가려져 있어도 붙인다', () => {
    const got = attach(orders(line('01', HONG), line('02', LEE)), tracks(['운송장번호', '받는분', '고객주문번호'], [N[1], '이*리', '202612240002'], [N[0], '홍*동', '202612249901']));
    expect(got.numbers).toEqual([N[0], N[1]]);
    expect([got.asks, got.lonely, got.left, got.many, got.shared]).toEqual([[], [], [], [], []]);
  });

  it('엑셀에 001001 로 보이는 주문번호와 송장 파일의 1001 은 같은 번호다. 둘이 따로 있으면 적힌 대로 잇는다', () => {
    const [one, two] = [line('01', HONG, '감귤 5kg', '001001'), line('02', HONG, '감귤 10kg', '001002')];
    expect(attach(orders(one, two), tracks(['운송장번호', '고객주문번호'], [N[1], 1002], [N[0], 1001]))).toMatchObject({ numbers: [N[0], N[1]], asks: [], left: [] });
    expect(attach(orders(one, line('02', LEE, '감귤 5kg', '1001')), tracks(['운송장번호', '고객주문번호'], [N[1], '1001'], [N[0], '001001'])).numbers).toEqual([N[0], N[1]]);
  });

  it('주문번호는 같은데 이름도 전화도 다르면 묻는다', () => {
    const got = attach(orders(line('01', HONG)), tracks(CJ, [N[0], '박셋', '010-9999-9999', LEE[2], '배', '202612240001']));
    expect(got.numbers).toEqual(['']);
    expect(got.asks).toEqual([{ t: 0, who: [0] }]);
  });

  it('주문번호가 없으면 이름과 전화, 이름과 주소로 찾는다', () => {
    const list = orders(line('01', HONG), line('02', LEE), line('03', KIM));
    expect(attach(list, tracks(CJ.slice(0, 3), [N[2], '홍길동', '01056783333'], [N[0], '홍길동', '1012341111'], [N[1], '이*리', '010-****-2222'])).numbers).toEqual(N);
    expect(attach(list, tracks(['운송장번호', '수하인명', '수하인주소'], [N[2], '홍길동', '서울 중구 을지로 30 (소공동) 2층'], [N[0], '홍길동', '서울 중구 태평로1가'], [N[1], '이두리', '부산 연제구 중앙대로 1001'])).numbers).toEqual(N);
  });

  it('이름이나 전화 한쪽만 맞으면 붙이지 않고 묻는다', () => {
    const list = orders(line('01', HONG), line('02', LEE), line('03', KIM));
    const ask = (...row) => attach(list, tracks(['송장번호', '받는분', '받는분전화번호'], row)).asks.map(x => x.who);
    expect(ask(N[0], '홍길동', '')).toEqual([[0, 2]]);
    expect(ask(N[0], '홍길동', '010-0000-0000')).toEqual([]); // 이름만 같고 전화가 다르면 다른 분이다
    expect(ask(N[0], '김하나', '010-1234-2222')).toEqual([[1]]);
  });

  it('이름만 든 파일은, 같은 시군구에 그 이름이 하나뿐일 때만 붙인다', () => {
    const head = ['운송장번호', '수하인명', '수하인주소'];
    const town = [N[0], '이두리', '부산 연제구'];
    expect(attach(orders(line('01', HONG), line('02', LEE)), tracks(head, town)).numbers).toEqual(['', N[0]]);
    expect(attach(orders(line('02', LEE)), tracks(head, town, [N[1], '이두리', '부산 연제구'])).numbers).toEqual(['']);
    expect(attach(orders(line('02', LEE)), tracks(head, [N[0], '이두리', '대구 중구'])).asks).toHaveLength(1);
    expect(attach(orders(line('02', LEE)), tracks(head.slice(0, 2), [N[0], '이두리'])).asks).toHaveLength(1);
  });

  it('주문에 없는 분의 것과, 번호를 이미 붙인 분의 옛 송장은 아무 데도 적지 않는다', () => {
    const got = attach(orders(line('01', HONG)), tracks(CJ, [N[1], ...HONG, '감귤 5kg', '20261201007'], [N[0], ...HONG, '감귤 5kg', '202612240001'], [N[2], '박셋', '010-9999-9999', LEE[2], '배', '']));
    expect(got.numbers).toEqual([N[0]]);
    expect(got.lonely).toEqual([0, 2]);
    expect(got.many).toEqual([]);
  });

  it('사람이 고른 것을 따르고, 아무도 아니라고 하면 뺀다', () => {
    const list = orders(line('01', HONG), line('03', KIM));
    const file = tracks(['송장번호', '받는분'], [N[0], '홍길동']);
    const { people } = attach(list, file);
    expect(attach(list, file, { 0: people[1].id })).toMatchObject({ numbers: ['', N[0]], asks: [], left: [0] });
    expect(attach(list, file, { 0: '' })).toMatchObject({ numbers: ['', ''], asks: [], lonely: [0] });
    expect(attach(list, file, { 0: '지금은 없는 분' }).asks).toHaveLength(1);
  });

  it('한 번호를 두 분에게 적었으면 알린다', () => {
    const got = attach(orders(line('01', HONG), line('02', LEE)), tracks(['운송장번호', '고객주문번호'], [N[0], '202612240001'], [N[0], '202612240002']));
    expect(got.numbers).toEqual([N[0], N[0]]);
    expect(got.shared).toEqual([{ track: N[0], who: [0, 1] }]);
  });
});

describe('송장이 둘 이상인 분', () => {
  const two = [line('01', HONG, '감귤 5kg'), line('02', HONG, '한라봉 3kg', '202612240001')];

  it('상품 이름이나 상품주문번호로 갈리면 묻지 않는다', () => {
    const byItem = attach(orders(...two), tracks(CJ, [N[1], ...HONG, '한라봉 3kg - 1개', ''], [N[0], ...HONG, '감귤 5kg - 1개', '']));
    const byId = attach(orders(...two), tracks(CJ, [N[1], ...HONG, '', '202612249902'], [N[0], ...HONG, '', '202612249901']));
    [byItem, byId].forEach(got => expect([got.numbers, got.many]).toEqual([[N[0], N[1]], [{ who: 0, tracks: [0, 1], guessed: false }]]));
  });

  it('한 주문을 여러 상자로 보냈으면 첫 번호를 적고 묻지 않는다', () => {
    const got = attach(orders(two[0]), tracks(CJ, [N[0], ...HONG, '감귤', '202612249901'], [N[1], ...HONG, '감귤', '202612249901']));
    expect([got.numbers, got.many[0].guessed]).toEqual([[N[0]], false]);
  });

  it('갈리지 않으면 늦게 보낸 것을 적어 두고 보아 달라고 한다', () => {
    const got = attach(orders(two[0]), tracks(['운송장번호', '받는분성명', '받는분전화번호', '집하일자'], [N[0], '홍길동', '01012341111', '2026-12-23'], [N[1], '홍길동', '01012341111', '2026-12-24']));
    expect([got.numbers, got.many[0].guessed, got.left]).toEqual([[N[1]], true, []]);
  });

  it('동까지만 적힌 송장이 둘이면 이름이 같은 다른 분일 수 있어 비워 둔다', () => {
    const got = attach(orders(two[0]), tracks(['운송장번호', '수하인명', '수하인주소', '상품명'], [N[0], '홍길동', '서울 중구 태평로1가', '감귤 5kg'], [N[1], '홍길동', '서울 중구 태평로1가', '귤']));
    expect([got.numbers, got.many]).toEqual([[''], [{ who: 0, tracks: [0, 1], guessed: true }]]);
  });
});

describe('많은 주문', () => {
  it('이름이 같은 분, 식구, 어제 보낸 송장이 섞여도 남의 번호를 적지 않는다', () => {
    const total = Object.values(crowd(5, 14, (...x) => expect(x).toEqual([])));
    expect(total).toHaveLength(7);
    total.forEach((x) => {
      expect(x.줄).toBeGreaterThan(700);
      expect([x.틀림, x.남의것]).toEqual([0, 0]);
    });
    const [all, , phone, , masked] = total;
    expect([all.못붙임, all.물음]).toEqual([0, 0]); // 주문번호가 있으면 모두 저절로 붙는다
    expect(phone.붙임 / phone.줄).toBeGreaterThan(0.9);
    expect(masked.붙임 / masked.줄).toBeGreaterThan(0.95);
  });

  it('주문 5천 줄도 금방 붙인다', () => {
    const who = i => [`${'김이박최정'[i % 5]}${'가나다라마바사아자차'[i % 10]}${i % 7}`, `010-${1000 + i}-${String((i * 37) % 10000).padStart(4, '0')}`, `서울 중구 세종대로 ${i}`];
    const list = orders(...Array.from({ length: 5000 }, (_, i) => line(String(i).padStart(5, '0'), who(i))));
    const file = tracks(CJ.slice(0, 4), ...Array.from({ length: 5000 }, (_, i) => [`5680${String(i).padStart(8, '0')}`, ...who(i)]));
    const start = performance.now();
    expect(attach(list, file).left).toEqual([]);
    expect(performance.now() - start).toBeLessThan(5000);
  });
});
