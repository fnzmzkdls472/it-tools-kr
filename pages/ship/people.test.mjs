// 받는 분의 이름, 전화, 주소를 다듬고 견주는 일
import { describe, expect, it } from 'vitest';
import { addressKey, addressOf, alike, farAway, isAddress, phoneOf, phonesOf, sameAddress, sameName, sameTown, splitAddress, tidy, zipOf } from './people.js';

describe('전화', () => {
  it('엑셀이 앞의 0을 지운 번호와 붙여 적은 번호를 같은 모양으로 적는다', () => {
    const list = { '01012345678': '010-1234-5678', '1012345678': '010-1234-5678', '+82 10-1234-5678': '010-1234-5678', '010.1234.5678': '010-1234-5678', '050212345678': '0502-1234-5678', '0502-1234-5678': '0502-1234-5678', '0212345678': '02-1234-5678', '021234567': '02-123-4567', '0311234567': '031-123-4567', '15881234': '1588-1234' };
    Object.entries(list).forEach(([from, want]) => expect(phoneOf(from), from).toBe(want));
    expect(phoneOf(1012345678)).toBe('010-1234-5678');
  });

  it('전화가 아닌 것은 그대로 둔다', () => {
    expect(['010-1234-567', '', '없음', '1234'].map(phoneOf)).toEqual(['010-1234-567', '', '없음', '1234']);
    expect(phoneOf(null)).toBe('');
  });

  it('한 칸에 둘을 적었으면 나누고, 같은 번호는 하나로 친다', () => {
    expect(phonesOf('010-1234-5678 / 02-123-4567')).toEqual(['010-1234-5678', '02-123-4567']);
    expect(phonesOf('01012345678,0311234567')).toEqual(['010-1234-5678', '031-123-4567']);
    expect(phonesOf('010-1234-5678', '1012345678', '')).toEqual(['010-1234-5678']);
  });
});

describe('주소', () => {
  it('사라진 우편번호의 0을 채우고, 주소 앞에 적은 우편번호를 뗀다', () => {
    expect([zipOf(5510), zipOf('(06234)'), zipOf('135-080'), zipOf('')]).toEqual(['05510', '06234', '135-080', '']);
    expect(addressOf('(06234) 서울 강남구 테헤란로 1')).toEqual({ zip: '06234', text: '서울 강남구 테헤란로 1' });
    expect(addressOf('06234 서울 강남구 테헤란로 1').zip).toBe('06234');
  });

  it('도로명이나 지번까지와 나머지로 나눈다', () => {
    expect(splitAddress('서울특별시 강남구 테헤란로 1 (역삼동) 101동 1001호')).toEqual(['서울특별시 강남구 테헤란로 1', '(역삼동) 101동 1001호']);
    expect(splitAddress('경기도 수원시 영통구 광교중앙로 248번길 7-2 202호')).toEqual(['경기도 수원시 영통구 광교중앙로 248번길 7-2', '202호']);
    expect(splitAddress('서울 송파구 올림픽로 300, 30층')).toEqual(['서울 송파구 올림픽로 300', '30층']);
    expect(splitAddress('강원 홍천군 서면 팔봉리 산 12-3')[0]).toBe('강원 홍천군 서면 팔봉리 산 12-3');
    expect(splitAddress('시청 옆 꽃집')).toEqual(['시청 옆 꽃집', '']);
  });

  it('시도를 줄여 적거나 띄어쓰기가 달라도 같은 곳이다', () => {
    expect(addressKey('서울특별시 강남구 테헤란로 1, 101동 1001호')).toBe(addressKey('서울 강남구  테헤란로1 101동 1001호'));
    expect(addressKey('경기도 수원시 매탄로 10-12')).not.toBe(addressKey('경기도 수원시 매탄로 101-2'));
    expect(addressKey('부산 연제구 중앙대로 1, 23호')).not.toBe(addressKey('부산 연제구 중앙대로 12, 3호'));
  });

  it('택배사가 뒤를 자르거나 동까지만 준 주소도 맞춘다', () => {
    const full = '서울특별시 강남구 테헤란로 1 (역삼동) 101동 1001호';
    expect(sameAddress('서울 강남구 테헤란로 1', full)).toBe(true);
    expect(sameAddress('서울 강남구 역삼동', full)).toBe(true);
    expect(sameAddress('서울 강남구 논현동', full)).toBe(false);
    expect(sameAddress('경기 성남시 분당구', '경기도 성남시 분당구 판교역로 1')).toBe(false); // 시군구까지만 같은 것은 같은 곳이 아니다
    expect(sameAddress('세종 보람동', '세종특별자치시 한누리대로 2130 (보람동)')).toBe(true);
    expect(sameAddress('서울', full)).toBe(false);
    expect(sameTown('서울 강남구 논현동 1', full)).toBe(true);
    expect(sameTown('서울 마포구 양화로 45', full)).toBe(false);
  });

  it('제주와 울릉도를 안다', () => {
    expect([['제주특별자치도 제주시 노형로 12', ''], ['경상북도 울릉군 울릉읍 도동길 1', ''], ['', '63100'], ['', '40210'], ['서울 강남구 제주로 1', '06234']].map(x => farAway(...x))).toEqual([true, true, true, true, false]);
  });

  it('주소처럼 생긴 글을 안다', () => {
    expect(['서울 마포구 양화로 45', '제주 감귤 5kg 선물 포장', '문 앞에 놔 주세요'].map(isAddress)).toEqual([true, false, false]);
  });
});

describe('이름', () => {
  it('가린 이름은 길이와 보이는 글자가 맞아야 같다', () => {
    expect([alike('홍*동', '홍길동'), alike('홍**', '홍길동'), alike('홍*', '홍길동'), alike('김*동', '홍길동'), alike('***', '홍길동')]).toEqual([true, true, false, false, false]);
  });

  it('님, 괄호, 잘린 뒤를 봐준다', () => {
    expect([sameName('홍길동님', '홍길동'), sameName('홍 길동', '홍길동'), sameName('홍길동(회사)', '홍길동'), sameName('주식회사예시상', '주식회사예시상사물류')]).toEqual([true, true, true, true]);
    expect([sameName('홍길', '홍길동'), sameName('', '홍길동'), sameName('이하나', '이하늘')]).toEqual([false, false, false]);
  });

  it('보이지 않는 빈칸을 없앤다', () => {
    expect(tidy('\uFEFF 홍길동\u00A0 \u200B')).toBe('홍길동');
  });
});
