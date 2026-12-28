// 센 것을 적은 엑셀을 다시 열어 본다. 이름과 시각은 모두 지어낸 것이다
import { describe, expect, it } from 'vitest';
import { moveDay } from '../phone/core/day.js';
import { join } from '../mask/try.mjs';
import { readFile } from '../ship/read.js';
import { reckon } from './desk.js';
import { dayRows, file, ledgerText, peopleText } from './make.js';
import { book, count, day, person, rules } from './people.mjs';

const HERE = [
  person('김보기', [
    day('2026-12-01', '09:00-19:30', { break: 60 }),
    day('2026-12-02', '10:00-14:00 17:00-22:30'),
    day('2026-12-03', '16:00-26:10', { word: '마감 근무' }),
    day('2026-12-04', '09:00-'),
    day('2026-12-05', '', { off: true, word: '휴무' }),
  ], { id: '0101', dept: '주방' }),
  person('이하늘', [day('2026-12-25', '09:00-19:00', { away: [[720, 750]] })], { id: '0102' }),
];
async function made(people, how = {}, more = {}) {
  const all = book(people, more);
  const now = reckon({ book: all, rules: rules(how) });
  const { parts } = await file({ now, book: all, rules: rules(how), has: true, holidays: how.red ? ['공휴일'] : [] });
  const { sheets } = await readFile(join(parts), { name: '12월 근무시간.xlsx' });
  return Object.fromEntries(sheets.map(x => [x.name, x.rows.map(y => y.map(z => z ?? ''))]));
}

describe('받는 엑셀', () => {
  it('사람마다 한 줄: 임금명세서 도구가 알아듣는 이름으로, 시간은 소수로 적는다', async () => {
    const all = await made(HERE, { red: true });
    expect(Object.keys(all)).toEqual(['사람마다', '날마다', '주마다', '확인할 곳', '세는 규칙']);
    expect(all.사람마다.map(x => x.slice(0, 13).map(String))).toEqual([
      ['이름', '사번', '부서', '근로일수', '근로시간수', '연장근로시간', '야간근로시간', '휴일근로시간', '휴일 8시간 초과 시간', '뺀 쉬는 시간', '아직 세지 않은 날', '일한 시간(시:분)'],
      ['김보기', '0101', '주방', '4', '29.17', '5.17', '4.67', '0', '0', '1', '1', '1899-12-31 05:10'],
      ['이하늘', '0102', '', '1', '9.5', '0', '0', '8', '1.5', '0', '', '1899-12-30 09:30'],
    ]);
  });

  it('날마다 한 줄: 퇴근에서 출근과 쉰 시간을 빼면 일한 시간이 된다', async () => {
    const { 날마다: [head, ...rows] } = await made(HERE, { red: true });
    expect(head).toEqual(['날짜', '요일', '이름', '사번', '부서', '출근', '퇴근', '쉰 시간(분)', '일한 시간', '하루 기준을 넘은 시간', '한 주 기준을 넘은 시간', '밤 10시~아침 6시', '휴일 8시간까지', '휴일 8시간 넘은 시간', '정한 시각 밖(분)', '덧붙인 말', '원래 기록']);
    expect(rows.map(x => [x[0], x[1], x[7], x[8], x[15]].map(String))).toEqual([
      ['2026-12-01', '화', '60', '9.5', ''],
      ['2026-12-02', '수', '180', '9.5', ''], // 두 번 나온 사이의 세 시간도 쉰 시간에 넣는다
      ['2026-12-03', '목', '0', '10.17', '마감 근무, 다음 날 퇴근'],
      ['2026-12-04', '금', '', '', '퇴근이 없습니다'],
      ['2026-12-05', '토', '', '', '휴무'],
      ['2026-12-25', '금', '30', '9.5', '외출 30분 뺌, 휴일'],
    ]);
    const { people } = count(HERE);
    dayRows(people).filter(x => x[8] !== '').forEach(([,,,,, from, to, rest, worked]) => {
      expect(Math.round(((to <= from ? to + 1 : to) - from) * 1440) - rest).toBeCloseTo(worked * 60, 0);
    });
  });

  it('주마다, 확인할 곳, 세는 규칙도 적는다', async () => {
    const all = await made(HERE, { rest: 'stay' }, { notes: [{ what: 'twice', count: 2, list: [] }], tables: [{ id: 't', sheet: '출퇴근', title: '', kind: 'day', used: true, why: '' }, { id: 'u', sheet: '휴가', title: '', kind: 'list', used: false, why: '시각이 없음' }] });
    expect(all.주마다.map(x => x.map(String))).toEqual([
      ['이름', '사번', '한 주의 첫날', '마지막 날', '나온 날', '일한 시간', '연장에 넣은 한 주 넘은 시간', '휴일까지 모두 더해 한 주 기준을 넘은 시간', '아직 세지 않은 날'],
      ['김보기', '0101', '2026-11-30', '2026-12-06', '3', '27.67', '0', '0', '1'],
      ['이하늘', '0102', '2026-12-21', '2026-12-27', '1', '8.5', '0', '0'],
    ]);
    expect(all['확인할 곳'][1]).toEqual(['김보기', '0101', '2026-12-04', '금', '퇴근이 없습니다', '세지 않음', '09:00 | ']);
    const words = all['세는 규칙'].map(x => x.join(': '));
    expect(words).toContain('쉬는 시간: 파일에 적힌 대로 빼고, 적히지 않은 날은 머문 4시간 30분부터 30분, 9시간부터 1시간을 뺌');
    expect(words).toContain('읽으면서: 이어서 두 번 찍힌 2줄은 하나로 보았습니다.');
    expect(words).toContain('세지 않은 표: 휴가 (시각이 없음)');
    expect(words).toContain('날마다 시트의 쉰 시간: 두 번 나온 날의 사이와 외출도 넣었음. 퇴근에서 출근과 쉰 시간을 빼면 일한 시간이 됨');
    expect(words.join()).not.toMatch(/undefined|NaN|null/);
  });

  it('볼 것이 없으면 ‘확인할 곳’ 시트를 만들지 않고, 글자가 식으로 읽히지 않는다', async () => {
    const all = await made([person('=1+1', [day('2026-12-01', '09:00-18:00')], { dept: '@주방' })]);
    expect(Object.keys(all)).toEqual(['사람마다', '날마다', '주마다', '세는 규칙']);
    expect(all.사람마다[1].slice(0, 3)).toEqual(['=1+1', '', '@주방']);
  });
});

describe('복사할 표', () => {
  const { people } = count([person('김보기', Array.from({ length: 6 }, (_, i) => day(moveDay('2026-12-07', i), '14:00-23:00'))), person('이하늘', [day('2026-12-13', '09:00-19:00')])], { off: [0] });
  it('사람마다 센 표', () => {
    expect(peopleText(people)).toBe('이름\t근로일수\t근로시간수\t연장근로시간\t야간근로시간\t휴일근로시간\t휴일 8시간 초과 시간\r\n김보기\t6\t54\t14\t6\t0\t0\r\n이하늘\t1\t10\t0\t0\t8\t2');
  });
  it('급여대장 차례: 시간급은 시급을 받는 분만, 연장과 휴일을 뺀 시간으로 적는다', () => {
    const lines = [{ name: '이하늘', person: people[1] }, { name: '', person: null }, { name: '없는 분', person: null }, { name: '김보기', person: people[0] }];
    expect(ledgerText(lines, new Set(['김보기'])).split('\r\n').map(x => x.split('\t'))).toEqual([
      ['이하늘', '1', '10', '', '', '', '10'],
      ['', '', '', '', '', '', ''],
      ['없는 분', '', '', '', '', '', ''],
      ['김보기', '6', '54', '40', '14', '6', ''],
    ]);
  });
  it('이름에 든 탭과 줄바꿈이 칸을 밀지 않는다', () => {
    const { people: one } = count([person('김\t보\n기', [day('2026-12-01', '09:00-18:00')])]);
    expect(peopleText(one).split('\r\n')[1].split('\t')).toEqual(['김 보 기', '1', '9', '1', '0', '0', '0']);
  });
});
