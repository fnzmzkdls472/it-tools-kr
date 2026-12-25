import { describe, expect, it } from 'vitest';
import { formatEnd, formatMsDuration } from './eta-calculator.service';

describe('걸리는 시간 계산기', () => {
  it('걸리는 시간을 한국어로 적는다', () => {
    expect(formatMsDuration(500 / 5 * 3 * 60000)).toBe('5시간');
    expect(formatMsDuration(90061000)).toBe('1일 1시간 1분 1초');
    expect(formatMsDuration(59999.6)).toBe('1분');
    expect(formatMsDuration(250)).toBe('250밀리초');
    expect(formatMsDuration(0)).toBe('0밀리초');
    expect(formatMsDuration(Number.NaN)).toBe('');
    expect(formatMsDuration(Number.POSITIVE_INFINITY)).toBe('');
  });

  it('끝나는 때는 가까우면 오늘, 내일로 적는다', () => {
    const now = new Date(2026, 11, 30, 21, 0);
    expect(formatEnd(new Date(2026, 11, 30, 23, 5), now)).toBe('오늘 오후 11시 5분');
    expect(formatEnd(new Date(2026, 11, 31, 0, 0), now)).toBe('내일 오전 12시');
    expect(formatEnd(new Date(2027, 0, 1, 12, 30), now)).toBe('모레 오후 12시 30분');
    expect(formatEnd(new Date(2027, 0, 2, 9, 0), now)).toBe('2027년 1월 2일 (토) 오전 9시');
    expect(formatEnd(new Date(2026, 11, 29, 9, 0), now)).toBe('어제 오전 9시');
    expect(formatEnd(new Date(2026, 11, 25, 9, 0), now)).toBe('12월 25일 (금) 오전 9시');
    expect(formatEnd(new Date(Number.NaN), now)).toBe('');
  });
});
