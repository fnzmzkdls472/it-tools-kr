// 처음 온 사람에게 보여 줄 예시. 가게와 이름, 금액은 지어낸 것이다
import { leastWage } from '../../wage/month.js';
import { clean } from './model.js';

export const WHEN = '2027-01';
export const MADE = '2027년 2월 8일';
const week = (days, hours) => Array.from({ length: 7 }, (_, i) => (days.includes(i) ? hours * 60 : 0));
export const example = clean({
  shop: '보기카페',
  payday: { next: true, day: 10 },
  people: [
    { id: 'a', name: '정바다', terms: [{ from: WHEN, way: 'hour', pay: leastWage(WHEN), hours: week([1, 3, 5], 5), cut: 'all', family: 1 }] },
    { id: 'b', name: '이하늘', terms: [{ from: WHEN, way: 'month', pay: 2400000, hours: week([0, 1, 2, 3, 4], 8), cut: 'all', family: 1, meal: 150000 }] },
    { id: 'c', name: '박구름', terms: [{ from: WHEN, way: 'hour', pay: 11000, hours: week([5, 6], 6), cut: 'job', family: 1 }] },
  ],
});
