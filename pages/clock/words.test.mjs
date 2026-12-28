// 화면과 파일에 적히는 말
import { describe, expect, it } from 'vitest';
import { book, count, day, person, rules } from './people.mjs';
import { asking, clockOf, dayNote, hours, long, monthly, noteText, restWords, ruleLines, short } from './words.js';

describe('시간을 적는 법', () => {
  it('시간과 분, 소수, 시각', () => {
    expect([0, 5, 60, 510, 60060].map(long)).toEqual(['0시간', '5분', '1시간', '8시간 30분', '1,001시간']);
    expect([510, 520, 1, 0].map(hours)).toEqual([8.5, 8.67, 0.02, 0]);
    expect([null, 0, 537, 1570, 2885].map(clockOf)).toEqual(['없음', '00:00', '08:57', '다음 날 02:10', '이틀 뒤 00:05']);
    expect([short('짧은 글'), short('가나다라마바사', 5)]).toEqual(['짧은 글', '가나다라…']);
  });
});

it('물어볼 말은 그분 것만 담고, 이상해 보일 뿐인 날은 묻지 않는다', () => {
  expect(asking('이하늘', [{ date: '2026-12-09', what: 'noout' }, { date: '2026-12-11', what: 'one' }, { date: '2026-12-12', what: 'long' }])).toBe('이하늘님, 출퇴근 기록을 보다가 여쭙니다.\n12월 9일 수요일, 퇴근 시각이 비어 있습니다. 몇 시에 가셨나요?\n12월 11일 금요일, 한 번만 찍혀 있습니다. 몇 시에 오시고 몇 시에 가셨나요?');
});

it('하루에 덧붙이는 말', () => {
  const notes = (list, how) => count([person('김보기', list)], how).people[0].days.map(x => dayNote(x).join(', '));
  expect(notes([
    day('2026-12-01', '09:00-18:00', { marks: ['twice'], word: '교육' }),
    day('2026-12-02', '09:00-18:00', { marks: ['middle'], more: [720, 780] }),
    day('2026-12-24', '20:00-28:00', { break: 30 }),
    day('2026-12-25', '10:00-18:00', { away: [[660, 690]] }),
  ], { red: true, from: 540, until: null })).toEqual(['교육, 이어서 두 번 찍힘', '가운데 찍힌 12:00, 13:00', '자정부터 휴일, 쉰 시각 모름', '외출 30분 뺌, 휴일']);
});

describe('규칙을 말로', () => {
  it('쉬는 시간', () => {
    const own = [rules(), rules({ rest: 'stay' }), rules({ rest: 'each', each: 45 }), rules({ rest: 'clock', at: [[720, 780], [1410, 30]] }), rules({ file: false })];
    expect(own.map(x => restWords(x, false))).toEqual(['빼지 않음', '머문 4시간 30분부터 30분, 9시간부터 1시간을 뺌', '날마다 45분을 뺌', '12:00~13:00, 23:30~00:30에 있었으면 뺌', '빼지 않음']);
    expect(own.map(x => restWords(x, true))).toEqual(['파일에 적힌 대로 빼고, 적히지 않은 날은 빼지 않음', '파일에 적힌 대로 빼고, 적히지 않은 날은 머문 4시간 30분부터 30분, 9시간부터 1시간을 뺌', '파일에 적힌 대로 빼고, 적히지 않은 날은 날마다 45분을 뺌', '파일에 적힌 대로 빼고, 적히지 않은 날은 12:00~13:00, 23:30~00:30에 있었으면 뺌', '빼지 않음']);
  });
  it('모든 규칙을 빠짐없이 적고, 법에 맞다거나 어긴다고 말하지 않는다', () => {
    const lines = ruleLines(rules({ start: 0, from: 540, until: 1080, apart: true, zero: true }), { has: false, holidays: ['일요일', '공휴일'] });
    expect(lines.map(x => x.join(': '))).toEqual([
      '세는 법: 기록에 찍힌 대로 1분씩. 자르거나 올리지 않음',
      '자정을 넘긴 근무: 출근한 날의 시간으로 셈',
      '쉬는 시간: 빼지 않음',
      '연장: 하루 8시간을 넘은 시간과 한 주 40시간을 넘은 시간을 더함. 같은 시간을 두 번 세지 않음',
      '한 주: 일요일부터 토요일까지',
      '밤: 밤 10시부터 아침 6시까지. 일한 시간 안에 이미 든 시간',
      '휴일: 일요일, 공휴일. 연장에는 넣지 않고 따로 셈',
      '휴일과 한 주: 휴일에 일한 시간은 한 주를 세는 데 넣지 않음',
      '자정을 넘긴 휴일: 0시에서 나눔',
      '정한 시각: 09:00부터 18:00까지만 셈. 밖의 시간은 따로 적음',
    ]);
    expect(lines.join()).not.toMatch(/법에|위반|불법|합법/);
  });
});

it('지나친 것은 아는 까닭만 적는다', () => {
  expect(noteText({ what: 'twice', count: 1200 })).toBe('이어서 두 번 찍힌 1,200줄은 하나로 보았습니다.');
  expect(noteText({ what: '처음 보는 것', count: 3 })).toBe('');
});

it('신청 칸에는 모양과 규칙만 옮긴다. 이름과 시각은 넣지 않는다', () => {
  const people = [person('김보기', [day('2026-12-01', '09:07-18:13')]), person('이하늘', [day('2026-12-01', '09:07-18:13')])];
  const all = book(people, { tables: [{ id: 't', kind: 'punch', used: true, sheet: '김보기네', title: '' }] });
  const text = monthly({ now: count(people), book: all, rules: rules({ rest: 'each' }), has: false });
  expect(text).toBe('이런 엑셀이 필요합니다: 출퇴근 기록을 붙여 넣으면 급여대장 칸에 일한 시간이 들어가는 파일\n지금 쓰는 기록: 한 줄에 하나씩 찍힌 기록, 한 달에 2명\n쉬는 시간: 날마다 1시간을 뺌\n연장: 하루 8시간, 한 주 40시간을 넘은 시간\n');
});
