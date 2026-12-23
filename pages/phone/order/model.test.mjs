import { describe, expect, it } from 'vitest';
import { example } from './example.js';
import { MANY, amount, bill, clean, coming, dayWord, doubt, empty, isMobile, itemsText, knownItems, knownPeople, message, monthWeeks, newOrder, onDay, phoneText, qtyText, search, toMake, weeksFrom, whenText } from './model.js';

const item = (name, qty, unit, price = null) => ({ name, qty, unit, price });
const order = (day, time, name, items = [item('꿀떡', 1, '되', 16000)], more = {}) => ({ ...newOrder(), day, time, name, items, ...more });
const all = (...orders) => ({ ...empty(), orders });

describe('돈', () => {
  it('수량에 하나 값을 곱하고 원 아래는 반올림한다', () => {
    expect([amount(item('떡국떡', 1.5, 'kg', 7000)), amount(item('떡', 0.333, 'kg', 1000)), amount(item('떡', 3, '개', 0)), amount(item('떡', 3, '개'))]).toEqual([10500, 333, 0, null]);
    expect(amount(item('떡', 1.15, 'kg', 100))).toBe(115); // 1.15 * 100 은 114.99999999999999 이다
  });

  it('합계에 배달비를 더하고 받은 돈을 뺀다', () => {
    expect(bill({ items: [item('꿀떡', 3, '되', 16000), item('떡국떡', 10, 'kg', 7000)], fee: 5000, got: 100000 })).toEqual({ total: 123000, left: 23000, priced: true, missing: false });
    expect(bill({ items: [item('꿀떡', 1, '되', 16000)], fee: 0, got: 20000 }).left).toBe(-4000);
  });

  it('값을 적지 않은 것을 가린다', () => {
    expect(bill({ items: [item('케이크', 1, '개')], fee: 0, got: 20000 })).toEqual({ total: 0, left: 0, priced: false, missing: true });
    expect(bill({ items: [item('케이크', 1, '개'), item('초', 3, '개', 500)], fee: 0, got: 0 })).toEqual({ total: 1500, left: 1500, priced: true, missing: true });
    expect(bill({ items: [item('케이크', 1, '개')], fee: 3000, got: 0 })).toEqual({ total: 3000, left: 3000, priced: true, missing: true });
  });
});

describe('글', () => {
  it('전화번호는 숫자만 적어도 띄워 준다', () => {
    const given = ['01012345678', '010-1234-5678', '010 1234 5678', '0212345678', '023456789', '0311234567', '03112345678', '050712345678', '15881234', '0111234567'];
    expect(given.map(phoneText)).toEqual(['010-1234-5678', '010-1234-5678', '010-1234-5678', '02-1234-5678', '02-345-6789', '031-123-4567', '031-1234-5678', '0507-1234-5678', '1588-1234', '011-123-4567']);
    expect(['', ' 앞집 ', '1234', '+82 10-1234-5678', '010-1234-567'].map(phoneText)).toEqual(['', '앞집', '1234', '+82 10-1234-5678', '010-1234-567']);
  });

  it('문자를 받을 수 있는 번호', () => {
    const given = ['010-1234-5678', '011-123-4567', '010-1234-567', '031-123-4567', '1234', ''];
    expect(given.map(isMobile)).toEqual([true, true, false, false, false, false]);
    expect(given.map(doubt).map(Boolean)).toEqual([false, false, true, false, false, false]);
  });

  it('수량과 때', () => {
    expect([qtyText(item('떡', 1200, '개')), qtyText(item('떡', 0.5, '말')), itemsText([item('꿀떡', 2, '되'), item('인절미', 1, '되')])]).toEqual(['1,200개', '0.5말', '꿀떡\u00A02되, 인절미\u00A01되']);
    expect([whenText({ day: '2027-02-05', time: '08:30' }), whenText({ day: '2027-02-05', time: '' })]).toEqual(['2월 5일 금요일 오전 8시 30분', '2월 5일 금요일']);
  });

  it('며칠 뒤인지', () => {
    expect(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2026-12-28'].map(day => dayWord(day, '2027-01-01'))).toEqual(['2일 전', '어제', '오늘', '내일', '모레', '3일 뒤', '4일 전']);
  });
});

describe('목록', () => {
  const data = all(
    order('2027-02-05', '15:30', '다'),
    order('2027-02-03', '', '라'),
    order('2027-02-05', '08:30', '가'),
    order('2027-02-05', '', '나'),
    order('2027-02-01', '09:00', '마'),
    order('2027-01-30', '09:00', '바', undefined, { given: '2027-01-30' }),
  );

  it('날과 시각 순서로 모으고, 지났는데 드리지 않은 것을 따로 뺀다', () => {
    const { late, days } = coming(data, '2027-02-03');
    expect(late.map(({ name }) => name)).toEqual(['마']);
    expect(days.map(([day, orders]) => [day, orders.map(({ name }) => name).join('')])).toEqual([['2027-02-03', '라'], ['2027-02-05', '나가다']]);
    expect(onDay(data, '2027-02-05').map(({ name }) => name).join('')).toBe('나가다');
  });

  it('오늘은 비어 있어도 보인다', () => {
    expect(coming(data, '2027-02-04').days[0]).toEqual(['2027-02-04', []]);
    expect(coming(empty(), '2027-02-04')).toEqual({ late: [], days: [['2027-02-04', []]] });
  });

  it('만들 것은 이름과 단위가 같은 것끼리 더하고, 드린 것은 뺀다', () => {
    const orders = [
      order('2027-02-05', '', '가', [item('꿀떡', 2, '되', 16000), item('떡국떡', 0.1, 'kg', 7000)]),
      order('2027-02-05', '', '나', [item('꿀떡', 3, '되', 15000), item('떡국떡', 0.2, 'kg'), item('꿀떡', 10, '개', 1000)]),
      order('2027-02-05', '', '다', [item('꿀떡', 5, '되', 16000)], { given: '2027-02-05' }),
    ];
    expect(toMake(orders)).toEqual([
      { name: '꿀떡', unit: '되', qty: 5, count: 2 },
      { name: '꿀떡', unit: '개', qty: 10, count: 1 },
      { name: '떡국떡', unit: 'kg', qty: 0.3, count: 2 },
    ]);
  });

  it('이름, 번호, 품목으로 찾는다. 새것이 앞이다', () => {
    const found = words => search(example, words).map(({ name }) => name);
    expect([found('김민'), found('꿀떡'), found('0003'), found('031-000'), found('급식'), found('KG'), found('없는 사람'), found('  ')]).toEqual([['김민지'], ['가나유치원', '김민지'], ['가나유치원'], ['가나유치원'], ['가나유치원'], [], [], []]);
  });
});

describe('전에 적은 것 다시 쓰기', () => {
  it('자주 판 품목부터 나오고, 값은 마지막에 적은 것이다', () => {
    const data = all(
      order('2027-01-01', '', '가', [item('꿀떡', 1, '되', 15000), item('백설기', 1, '말', 80000)]),
      order('2027-01-02', '', '나', [item('꿀떡', 1, '되', 16000)]),
      order('2027-01-03', '', '다', [item('꿀떡', 1, '되')]),
    );
    expect(knownItems(data)).toEqual([{ name: '꿀떡', unit: '되', price: 16000, count: 3 }, { name: '백설기', unit: '말', price: 80000, count: 1 }]);
  });

  it('이름 한 글자나 번호 세 자리로 전에 온 손님을 찾는다', () => {
    const data = all(
      order('2027-01-01', '', '김민지', undefined, { phone: '010-1111-2222', send: true, place: '보기로 1' }),
      order('2027-01-05', '', '김민지', [item('백설기', 1, '말')], { phone: '010-1111-2222' }),
      order('2027-01-06', '', '이하늘', undefined, { phone: '010-3333-4444' }),
      order('2027-01-07', '', '', undefined, { phone: '010-5555-6666' }),
    );
    const found = (name, phone) => knownPeople(data, name, phone).map(({ last, count, place }) => [last.name || last.phone, last.day, count, place]);
    expect(found('김', '')).toEqual([['김민지', '2027-01-05', 2, '보기로 1']]);
    expect(found('', '5555')).toEqual([['010-5555-6666', '2027-01-07', 1, '']]);
    expect([found('', '55'), found('', ''), found('박', '')]).toEqual([[], [], []]);
  });
});

describe('문자로 보낼 글', () => {
  it('찾아가시는 주문', () => {
    expect(message(example.orders[1], { ...example.shop, account: '보기은행 000-0000 보기떡집', words: '찾으실 때 이 글을 보여 주세요.' })).toBe([
      '[보기떡집] 주문 확인',
      '박서준 님',
      '찾으실 때: 2월 5일 금요일 오전 10시',
      '백설기 1말 80,000원',
      '합계 80,000원',
      '내신 돈 30,000원',
      '남은 돈 50,000원',
      '입금하실 곳: 보기은행 000-0000 보기떡집',
      '부탁하신 말: 한 개씩 낱개로 싸 주세요. 스티커에 "하늘이 백일"',
      '찾으실 때 이 글을 보여 주세요.',
      '문의 031-000-0000',
    ].join('\n'));
  });

  it('배달하고 돈을 다 받은 주문', () => {
    expect(message(example.orders[2], { ...example.shop, account: '보기은행 000-0000 보기떡집' })).toBe([
      '[보기떡집] 주문 확인',
      '가나유치원 님',
      '배달: 2월 5일 금요일 오전 11시',
      '배달할 곳: 후문 급식실',
      '꿀떡 3되 48,000원',
      '떡국떡 10kg 70,000원',
      '배달비 5,000원',
      '합계 123,000원',
      '내신 돈 123,000원',
      '모두 내셨습니다',
      '문의 031-000-0000',
    ].join('\n'));
  });

  it('값을 다 적지 않았으면 합계를 말하지 않는다', () => {
    const text = message(order('2027-02-05', '', '', [item('케이크', 1, '개'), item('초', 3, '개', 500)], { got: 10000 }), empty().shop);
    expect(text).toBe('주문 확인\n찾으실 때: 2월 5일 금요일\n케이크 1개\n초 3개 1,500원\n내신 돈 10,000원');
  });
});

describe('저장된 것 읽기', () => {
  it('제대로 된 것은 그대로 둔다', () => {
    expect(clean(JSON.parse(JSON.stringify(example)))).toEqual(example);
    expect(clean({})).toEqual(empty());
  });

  it('망가진 것은 버리거나 처음 값으로 채운다', () => {
    const { shop, orders: [one, ...rest] } = clean({
      shop: { name: 5, phone: '0'.repeat(99), foot: 'x' },
      orders: [
        null,
        '글',
        { day: '2027-02-30', items: [] },
        { day: '2027-02-05', time: '25:00', send: 'yes', name: '가'.repeat(99), items: [{ name: ' 꿀떡 ', qty: 2, unit: 3 }, { name: '', qty: 1 }, { name: '떡', qty: 0 }, { name: '떡', qty: '3' }, { name: '떡', qty: 1, price: -5 }], fee: 1e12, got: Number.NaN, given: '어제' },
      ],
    });
    expect([shop.name, shop.phone.length, shop.foot, rest.length]).toEqual(['', 20, true, 0]);
    expect(one).toEqual({ id: expect.any(String), day: '2027-02-05', time: '', send: false, place: '', name: '가'.repeat(20), phone: '', items: [item('꿀떡', 2, ''), item('떡', 1, '', 0)], fee: 0, got: 0, memo: '', given: '', told: '', wrote: '' });
    expect(clean({ orders: [{ day: '2027-02-05', items: Array.from({ length: 99 }, () => item('떡', 1, '개')) }] }).orders[0].items).toHaveLength(MANY.items);
  });
});

it('달력의 날들은 일요일부터 이어진다', () => {
  const five = weeksFrom('2027-01-25', 5);
  expect([five.length, five[0], five[34]]).toEqual([35, '2027-01-24', '2027-02-27']);
  expect(weeksFrom('2027-01-24', 1)[0]).toBe('2027-01-24');
  const ends = month => [monthWeeks(month)[0], monthWeeks(month).length, monthWeeks(month).at(-1)];
  expect(ends('2027-01')).toEqual(['2026-12-27', 42, '2027-02-06']); // 여섯 주에 걸친 달
  expect(ends('2027-02')).toEqual(['2027-01-31', 35, '2027-03-06']);
  expect(ends('2026-02')).toEqual(['2026-02-01', 28, '2026-02-28']); // 딱 네 주인 달
});
