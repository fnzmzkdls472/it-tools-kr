import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { analyzeRrn, formatRrn, getDigits, lostZero, validateChecksum } from './korean-rrn-validator.service';

// 검사 숫자는 있을 수 없는 달(13월, 00월)로만 시험하고, 날짜는 검사 숫자를 일부러 틀린 번호로만 시험한다. 진짜 번호가 될 수 있는 것은 적지 않는다
const WEIGHTS = [2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5];
const sumOf = (twelve: string) => WEIGHTS.reduce((n, w, i) => n + w * Number(twelve[i]), 0);

describe('주민등록번호 검사', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 26, 10, 0));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('내국인의 번호는 열두 숫자로 셈한 끝자리와 같아야 한다', () => {
    for (const twelve of ['901301100000', '009901300123', '551301212345', '009901498765']) {
      const last = (11 - sumOf(twelve) % 11) % 10;
      for (let n = 0; n < 10; n++) {
        expect(validateChecksum(`${twelve}${n}`)).toBe(n === last);
      }
    }
  });

  it('외국인등록번호는 같은 셈에 2를 더한다', () => {
    for (const twelve of ['901301500000', '851399612345', '009901700123', '019901898765']) {
      const last = (13 - sumOf(twelve) % 11) % 10;
      for (let n = 0; n < 10; n++) {
        expect(validateChecksum(`${twelve}${n}`)).toBe(n === last);
      }
    }
  });

  it('하이픈과 빈칸은 빼고 읽고, 열세 자리가 아니면 보지 않는다', () => {
    expect(getDigits(' 900101-1234567 ')).toBe('9001011234567');
    expect(formatRrn('9001011234567')).toBe('900101-1234567');
    expect(analyzeRrn('900101-123456')).toBe(null);
    expect(analyzeRrn('900101-1234567 900101-1234567')).toBe(null);
    expect(validateChecksum('900101')).toBe(false);
  });

  it('엑셀에서 맨 앞의 0이 빠진 번호를 알아본다. 숫자를 빠뜨린 다른 분의 번호는 그렇게 보지 않는다', () => {
    for (const x of ['501013234567', '50101-3234567', '30405-3234567', '1013234567']) {
      expect(lostZero(x), x).toBe(true);
    }
    for (const x of ['900101-123456', '850615-12345', '901332234567', '906313234567', '900101-1234567', '900101', '3234567', '']) {
      expect(lostZero(x), x).toBe(false); // 906313234567 은 0을 채워도 6월 31일이라 없는 날짜다
    }
  });

  it('생년월일, 만 나이, 성별, 내외국인을 안다', () => {
    expect(analyzeRrn('900101-1234567')).toMatchObject({ birthDate: '1990-01-01', age: 36, gender: '남성', foreigner: false, checksumValid: false, free: false, late: false });
    expect(analyzeRrn('901227-2000000')).toMatchObject({ birthDate: '1990-12-27', age: 35, gender: '여성' });
    expect(analyzeRrn('050601-7000000')).toMatchObject({ birthDate: '2005-06-01', gender: '남성', foreigner: true, free: false });
    expect(analyzeRrn('901301-1000000')).toMatchObject({ birthDate: undefined, age: undefined });
  });

  it('2020년 10월 5일부터 태어난 분의 번호는 규칙으로 볼 수 없다고 한다', () => {
    expect(analyzeRrn('201004-3000000')).toMatchObject({ birthDate: '2020-10-04', free: false });
    expect(analyzeRrn('201005-4000000')).toMatchObject({ birthDate: '2020-10-05', free: true });
    expect(analyzeRrn('201005-7000000')).toMatchObject({ birthDate: '2020-10-05', free: false, foreigner: true });
  });

  it('아직 오지 않은 날에는 나이를 적지 않는다', () => {
    expect(analyzeRrn('990101-3000000')).toMatchObject({ birthDate: '2099-01-01', late: true, age: undefined });
  });
});
