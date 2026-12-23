// 처음 온 사람에게 보여 줄 예시. 이름과 번호, 금액은 모두 지어낸 것이다
function order(id, time, name, phone, items, more = {}) {
  return {
    id,
    day: '2027-02-05',
    time,
    send: false,
    place: '',
    name,
    phone,
    items: items.map(([name, qty, unit, price]) => ({ name, qty, unit, price })),
    fee: 0,
    got: 0,
    memo: '',
    given: '',
    told: '',
    wrote: '2027-01-25',
    ...more,
  };
}

export const DAY = '2027-02-05';
export const example = {
  shop: { name: '보기떡집', phone: '031-000-0000', account: '', words: '', foot: true },
  orders: [
    order('a', '08:30', '김민지', '010-0000-0001', [['꿀떡', 2, '되', 16000], ['인절미', 1, '되', 15000]], { got: 20000 }),
    order('b', '10:00', '박서준', '010-0000-0002', [['백설기', 1, '말', 80000]], { got: 30000, memo: '한 개씩 낱개로 싸 주세요. 스티커에 "하늘이 백일"' }),
    order('c', '11:00', '가나유치원', '031-000-0003', [['꿀떡', 3, '되', 16000], ['떡국떡', 10, 'kg', 7000]], { send: true, place: '후문 급식실', fee: 5000, got: 123000 }),
    order('d', '15:30', '이하늘', '010-0000-0004', [['떡국떡', 4, 'kg', 7000], ['인절미', 2, '되', 15000]]),
  ],
};
