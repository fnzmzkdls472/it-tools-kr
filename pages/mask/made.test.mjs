// 이미 가린 것을 또 가리라고 하지 않는지, 진짜를 가린 것으로 잘못 보지 않는지 본다
import { describe, expect, it } from 'vitest';
import { changer } from './fake.js';
import { MADE, isMade, madeName } from './made.js';

// 종류마다 진짜처럼 적은 것. 지어낸 번호이고, 실제로 있는 사람이나 가게가 아니다
const REAL = {
  name: ['홍길동', '김예시', '이견본', '남궁민수', 'Hong Gildong', '최샘플 실장', '정연습(부산)'],
  firm: ['두리상사', '(주)한결유통', '새봄꽃집', 'ABC무역', '우리들의원', 'Blue Cafe'],
  phone: ['010-1234-5678', '01012345678', '02-345-6789', '031-234-5678', '+82 10-2345-6789', '1012345678'],
  rrn: ['850315-1234567', '020304-3234567'],
  account: ['110-123-456789', '국민 123456-01-234567', '3333-01-1234567'],
  card: ['5310-1234-5678-9012', '4567 8901 2345 6789'],
  bizno: ['123-45-67890', '214-88-12345'],
  address: ['서울 강서구 화곡로 123, 101동 1502호', '경기도 성남시 분당구 정자동 12-3', '부산 해운대구 우동 1408'],
  birth: ['1985-03-15', '850315', '1985.3.15', '3월 15일'],
  mail: ['hong@naver.com', 'shop.lee@gmail.com'],
  car: ['12가 3456', '서울 34나 5678', '123다4567'],
};

describe.each(Object.entries(REAL))('%s', (kind, list) => {
  it('진짜처럼 적은 것은 아직 가리지 않은 것이다', () => {
    expect(list.filter(text => isMade(kind, text) !== false)).toEqual([]);
  });

  it.each([['지어낸 것', false], ['별표', true]])('가린 것(%s)은 가린 것으로 안다', (_, star) => {
    const by = changer({ star });
    const made = list.map(text => by.cell(kind, text));
    expect(made.filter(text => isMade(kind, text) !== true)).toEqual([]);
  });
});

describe('이름', () => {
  it('차례로 지어낸 이름 이천 개를 모두 알아본다', () => {
    const by = changer({});
    const three = Array.from({ length: 2000 }, (_, n) => by.cell('name', `손${String.fromCharCode(0xAC00 + (n % 100) * 28)}${String.fromCharCode(0xAC00 + Math.floor(n / 100) * 28)}`));
    expect(three.filter(text => !madeName(text))).toEqual([]);
    expect(new Set(three).size).toBe(2000);
  });

  it('흔한 이름 가운데 지어낸 것으로 잘못 보는 것이 없다', () => {
    const [family, given] = ['김이박최정강조윤장임한오서신권황안송류홍', ['민준', '서준', '도윤', '예준', '시우', '하준', '지호', '주원', '지후', '준우', '서연', '서윤', '지우', '서현', '하은', '하윤', '민서', '지유', '윤서', '채원', '영수', '영희', '철수', '정숙', '미경', '성호', '현우', '은주', '경희', '상철']];
    const all = Array.from(family).flatMap(a => given.map(b => a + b));
    expect(all).toHaveLength(600);
    expect(all.filter(text => madeName(text))).toEqual([]);
  });

  it('두 글자 이름은 지어낸 것과 겹칠 수 있다. 그래서 한 칸이 아니라 열을 통째로 보고 정한다', () => {
    expect([madeName('박수'), madeName('박철')]).toEqual([true, false]);
  });

  it('이름이 없는 칸은 어느 쪽도 아니다', () => {
    expect(['', ' - ', '...'].map(text => isMade('name', text))).toEqual([undefined, undefined, undefined]);
  });

  it('파일에 이름이 적을수록 좁게 본다', () => { // 5만 명짜리 명단에서만 나올 이름을, 열 명짜리 파일에서 지어낸 것으로 보지 않는다
    const by = changer({});
    const many = Array.from({ length: 900 }, (_, n) => by.cell('name', `손${String.fromCharCode(0xAC00 + (n % 100) * 28)}${String.fromCharCode(0xAC00 + Math.floor(n / 100) * 28)}`));
    expect([isMade('name', many[5], 10), isMade('name', many[899], 10), isMade('name', many[899])]).toEqual([true, false, true]);
  });
});

describe('글 속에 섞인 것', () => {
  it('지어낸 번호와 메일만 걸린다', () => {
    const by = changer({});
    const text = by.text('홍길동 010-1234-5678, hong@naver.com 로 연락. 대표번호 1600-1234', true);
    expect(text.replace(MADE, '')).toMatch(/^\S{3} , {2}로 연락\. 대표번호 \S+$/);
    expect('010-1234-5678 hong@naver.com 1600-0001'.replace(MADE, '')).toBe('010-1234-5678 hong@naver.com 1600-0001');
  });

  it('지역만 적은 주소에는 가릴 것이 없다', () => {
    expect([isMade('address', '서울 강남구'), isMade('address', '서울 강남구 가나로 3'), isMade('address', '경기도')]).toEqual([undefined, true, undefined]);
  });
});
