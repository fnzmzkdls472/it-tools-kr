import { describe, expect, it } from 'vitest';
import { clock, date, full, isDay, korean, moveDay, moveMonth, today, weekday } from './day.js';

describe('날짜', () => {
  it('달과 해를 넘어간다', () => {
    expect(moveDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(moveDay('2028-03-01', -1)).toBe('2028-02-29');
    expect(moveMonth('2026-12', 1)).toBe('2027-01');
    expect(moveMonth('2026-01', -1)).toBe('2025-12');
    expect(date(2026, 13, 0)).toBe('2026-12-31');
  });

  it('없는 날은 날짜가 아니다', () => {
    expect(['2026-02-29', '2026-13-01', '26-01-01', '', '2026-1-1', undefined].map(isDay)).toEqual(Array(6).fill(false));
    expect(isDay('2028-02-29')).toBe(true);
  });

  it('오늘은 휴대폰의 시간대로 본다', () => {
    expect(today(new Date(2026, 11, 22, 0, 5))).toBe('2026-12-22');
    expect(today(new Date(2026, 11, 22, 23, 55))).toBe('2026-12-22');
  });

  it('요일과 우리말', () => {
    expect([weekday('2026-12-22'), weekday('2027-01-01'), korean('2026-12-02'), full('2026-12-02')]).toEqual(['화', '금', '12월 2일', '2026년 12월 2일']);
    expect([clock(new Date(2026, 11, 22, 9, 5)), clock(new Date(2026, 11, 22, 14, 30))]).toEqual(['9시 05분', '14시 30분']);
  });
});
