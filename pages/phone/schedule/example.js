// 처음 온 사람에게 보여 줄 예시. 모두 지어낸 것이다
const shifts = [
  { id: 'a', name: '오픈', from: '09:00', to: '15:00', rest: 30, color: 0, old: '' },
  { id: 'b', name: '마감', from: '15:00', to: '21:00', rest: 30, color: 1, old: '' },
];
const people = ['민지', '준호', '서연', '하늘'].map((name, i) => ({ id: `${i}`, name, gone: false }));
const plan = ['a a off a a - b', 'b b b off b - -', 'off - a b - a a', '- - - - 17:00-21:00 b b'];
const days = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'];

export const FROM = '2026-12-28';
export const example = {
  shop: '가나카페',
  first: 1,
  hours: false,
  foot: true,
  people,
  shifts,
  days: Object.fromEntries(days.map((day, i) => [day, Object.fromEntries(plan.map((line, who) => [`${who}`, line.split(' ')[i]]).filter(([, cell]) => cell !== '-'))])),
  notes: { [FROM]: '1월 1일은 11시에 엽니다. 바꾸고 싶은 날은 수요일까지 말해 주세요.' },
  sent: {},
};
