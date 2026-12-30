// 빨간 날이 「관공서의 공휴일에 관한 규정」 제2조와 제3조대로인지, 규정으로 다시 셈해서 맞춰 본다. 다음 해를 더할 때도 이 시험이 지킨다
import { expect, it } from 'vitest';
import { moveDay, weekday } from './day.js';
import { HOLIDAYS } from './holidays.js';

const lunar = new Intl.DateTimeFormat('en-u-ca-dangi', { month: 'numeric', day: 'numeric', timeZone: 'UTC' });
const lunarDay = day => lunar.format(new Date(`${day}T12:00:00Z`));
const daysOf = year => Array.from({ length: 366 }, (_, i) => moveDay(`${year}-01-01`, i)).filter(day => day.startsWith(year));

function byRule(year) {
  const find = when => daysOf(year).find(day => lunarDay(day) === when);
  const [seol, buddha, chuseok] = [find('1/1'), find('4/8'), find('8/15')];
  // [날, 이름, 대신 쉬는 날이 생기는 요일]
  const week = '토일';
  const days = [
    [`${year}-01-01`, '새해 첫날', ''],
    [moveDay(seol, -1), '설 연휴', '일'],
    [seol, '설날', '일'],
    [moveDay(seol, 1), '설 연휴', '일'],
    [`${year}-03-01`, '3·1절', week],
    [`${year}-05-01`, '노동절', week],
    [`${year}-05-05`, '어린이날', week],
    [buddha, '부처님 오신 날', week],
    [`${year}-06-06`, '현충일', ''],
    [`${year}-07-17`, '제헌절', week],
    [`${year}-08-15`, '광복절', week],
    [moveDay(chuseok, -1), '추석 연휴', '일'],
    [chuseok, '추석', '일'],
    [moveDay(chuseok, 1), '추석 연휴', '일'],
    [`${year}-10-03`, '개천절', week],
    [`${year}-10-09`, '한글날', week],
    [`${year}-12-25`, '성탄절', week],
  ];
  const all = Object.fromEntries(days.map(([day, name]) => [day, name]));
  days.forEach(([day, , when]) => {
    const twice = days.filter(([other]) => other === day).length > 1 && !week.includes(weekday(day));
    if (when.includes(weekday(day)) || (when && twice)) {
      let next = moveDay(day, 1);
      while (next in all || week.includes(weekday(next))) {
        next = moveDay(next, 1);
      }
      all[next] = '대체공휴일';
    }
  });
  return all;
}

it('2027년의 공휴일과 대체공휴일이 규정과 같다', () => {
  const listed = Object.fromEntries(Object.entries(HOLIDAYS).filter(([day]) => day.startsWith('2027')));
  expect(listed).toEqual(byRule('2027'));
});

it('한 해의 마지막 주에 걸치는 다음 해의 날도 규정과 같다', () => {
  const [last] = Object.keys(HOLIDAYS).slice(-1);
  expect(last).toBe('2028-01-01');
  expect(HOLIDAYS[last]).toBe(byRule('2028')[last]);
});

it('알려진 해의 날짜로 이 셈이 맞는지 본다', () => {
  // 2026년: 설날 2월 17일, 부처님 오신 날 5월 24일(일요일이라 25일이 대체공휴일), 추석 9월 25일
  expect(byRule('2026')).toMatchObject({ '2026-02-17': '설날', '2026-03-02': '대체공휴일', '2026-05-24': '부처님 오신 날', '2026-05-25': '대체공휴일', '2026-08-17': '대체공휴일', '2026-09-25': '추석', '2026-10-05': '대체공휴일', '2026-12-25': '성탄절' });
});
