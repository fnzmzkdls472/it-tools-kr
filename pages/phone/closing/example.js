// 처음 온 사람에게 보여 줄 예시. 이름과 금액은 모두 지어낸 것이다
const people = ['김하늘', '박서준', '이민지'];
function one(day, cash, card, bank, app, gap, more = {}) {
  const till = 200000 + cash + gap;
  return {
    id: day,
    day,
    at: '22:10',
    wrote: Number(day.slice(-2)),
    who: people[Number(day.slice(-2)) % 3],
    counts: { 1000: Math.floor(till / 1000), 100: (till % 1000) / 100 }, // 모음표에는 센 수가 나오지 않는다
    check: 0,
    start: 200000,
    cash,
    moves: [],
    sales: [{ way: '카드', money: card }, { way: '계좌이체', money: bank }, { way: '배달앱', money: app }],
    left: 200000,
    notes: false,
    memo: '',
    ...more,
  };
}

export const DAY = '2027-01-08';
export const example = {
  shop: '보기카페',
  ways: ['카드', '계좌이체', '배달앱'],
  notes: false,
  foot: true,
  days: [
    one('2027-01-02', 214000, 902500, 18000, 166000, 0),
    one('2027-01-03', 268500, 1120000, 32000, 241500, 0),
    one('2027-01-04', 121000, 584000, 0, 98000, 500),
    one('2027-01-05', 134500, 612500, 12000, 121000, 0),
    one('2027-01-06', 98000, 597000, 24000, 87500, -1000),
    one('2027-01-07', 156000, 688500, 9000, 133000, 0),
    one(DAY, 318500, 1184000, 46000, 212500, 0, {
      who: '김하늘',
      counts: { 50000: 3, 10000: 24, 5000: 9, 1000: 52, 500: 23, 100: 47, 50: 4, 10: 10 },
      moves: [{ what: '우유', money: 12000, put: false }],
      memo: '원두가 두 봉지 남았습니다. 내일 주문해 주세요.',
    }),
  ],
};
