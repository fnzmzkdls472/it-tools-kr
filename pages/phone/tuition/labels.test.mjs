import { describe, expect, it } from 'vitest';
import { bornIn, dayIn, gradeIn, isRefund, isSum, isTotal, isUnpaid, labelOf, moneyIn, monthLabel, otherThan, whenIn } from './labels.js';

describe('칸 이름', () => {
  it.each([
    ['name', ['이름', '성명', '원생명', '학생 이름', '관원', '원생(이름)', '회원명', '아동명', ' 이 름 ']],
    ['parent', ['보호자', '학부모명', '보호자 성명', '어머니', '신청인']],
    ['relation', ['관계', '신청인과의 관계']],
    ['birth', ['생년월일', '생일']],
    ['grade', ['학년', '나이']],
    ['phone', ['연락처', '전화번호', '학부모 연락처', 'HP', '보호자 휴대폰']],
    ['day', ['날짜', '납부일', '수납일자', '입금일', '결제일시']],
    ['when', ['월', '청구월', '납부월']],
    ['count', ['개월', '개월수', '납부 개월수']],
    ['sum', ['합계', '계', '연간 합계', '총 납부액 합계', '총액', '납부총액']],
    ['paid', ['납부액', '수납금액', '입금액', '결제금액', '실납부액', '낸 돈']],
    ['fee', ['수강료', '월 수강료', '수강료(원)', '원비', '교육비', '회비', '금액', '한 달 수강료']],
    ['what', ['항목', '구분', '수납항목', '비고', '과목']],
    ['state', ['상태', '납부여부', '수납상태', '납부']],
  ])('%s', (what, list) => {
    expect(list.map(x => [x, labelOf(x)?.what])).toEqual(list.map(x => [x, what]));
  });
  it('모르는 말은 모른다고 한다', () => {
    expect(['번호', '주소', '김보기', '150,000', '', null, '2026년 원비 납부 현황표입니다'].map(labelOf).filter(Boolean)).toEqual([]);
  });
  it('달을 안다', () => {
    expect(['1월', '01월', '1월분', '12월 수강료', '2026년 1월', '26년3월', '2026-04', '2026.5', '2026-06-01', '26.7월', ' 8 월 '].map(x => monthLabel(x)?.month)).toEqual([1, 1, 1, 12, 1, 3, 4, 5, 6, 7, 8]);
    expect(['2026년 1월', '26년3월', '2026-04', '1월'].map(x => monthLabel(x).year)).toEqual([2026, 2026, 2026, undefined]);
    expect(['13월', '0월', '1월 5일', '1월 교재비', '3', '2026'].map(monthLabel)).toEqual(Array.from({ length: 6 }, () => undefined));
  });
  it('합계 줄을 안다', () => {
    expect(['합계', '총 합계', '계', '월 합계', '1월 총계'].every(isSum)).toBe(true);
    expect(['소계', '평균', '인원'].every(x => isTotal(x) && !isSum(x))).toBe(true);
    expect(['김합계님', '김보기', '계보기'].some(isTotal)).toBe(false);
  });
});

describe('칸에 적힌 돈', () => {
  it('돈만 적은 칸', () => {
    expect([150000, '150,000', '150000', '150,000원', ' 150,000 ', '￦150,000'].map(x => moneyIn(x).won)).toEqual([150000, 150000, 150000, 150000, 150000, 150000]);
    expect(['15만', '15만원', '12만5천', '15만 5천원'].map(x => moneyIn(x).won)).toEqual([150000, 150000, 125000, 155000]);
  });
  it('돈과 함께 다른 말을 적은 칸', () => {
    expect(['150,000 카드', '카드150,000', '150,000(1/5)', '1/5 150,000', '2026-01-05 150,000', '1월5일 150,000원 이체'].map(x => moneyIn(x))).toEqual(Array.from({ length: 6 }, () => ({ won: 150000 })));
    expect(moneyIn('100,000+50,000')).toEqual({ won: 150000, odd: '100,000+50,000' });
  });
  it('안 냈다는 말과 빈칸', () => {
    expect(['', ' ', '-', 'X', '×', '미납', '휴원', '퇴원', '0', '0원', 0, null, undefined, '무료'].every(x => moneyIn(x).none)).toBe(true);
  });
  it('냈다는 표시와 낸 날', () => {
    expect(['O', '○', 'ㅇ', '완납', '납부', '카드', '계좌이체', 'v', '✓', '카드/완납', '납부(현금)', '1/5', '01-05', '2026-01-05', '1월 5일', '5일', '1.5'].filter(x => !moneyIn(x).paid)).toEqual([]);
  });
  it('작은 수는 단위를 모른다고 한다', () => {
    expect([150, '150', 15, '15', 1].map(x => moneyIn(x).small)).toEqual([150, 150, 15, 15, 1]);
  });
  it('돌려준 돈은 빼기로 읽는다', () => {
    expect(['-150,000', '△150,000', '(150,000)', -150000].map(x => moneyIn(x).won)).toEqual([-150000, -150000, -150000, -150000]);
  });
  it('모르는 말은 그대로 둔다', () => {
    expect(['동생할인', '바우처', '이월', '100', '반값'].slice(0, 3).map(x => moneyIn(x).odd)).toEqual(['동생할인', '바우처', '이월']);
  });
});

describe('날짜와 달', () => {
  it('해를 적지 않으면 정한 해로 본다', () => {
    expect(['2026-01-05', '2026.1.5', '2026/1/5 13:20', '2026년 1월 5일', '20260105', '26.01.05', '26-1-5'].map(x => dayIn(x, 2030))).toEqual(Array.from({ length: 7 }, () => ({ year: 2026, month: 1 })));
    expect(['1/5', '01-05', '1월 5일', '1월5일(월)', '1.5'].map(x => dayIn(x, 2026))).toEqual(Array.from({ length: 5 }, () => ({ year: 2026, month: 1 })));
    expect(['', '5일', '매달 5일', '김보기', '13/1', '1/32'].map(x => dayIn(x, 2026)).filter(Boolean)).toEqual([]);
  });
  it('달만 적은 칸', () => {
    expect(['1월', '2026-01', '2026년 1월', 1, '1월분', '26.1'].map(x => whenIn(x, 2026))).toEqual(Array.from({ length: 6 }, () => ({ year: 2026, month: 1 })));
    expect(['', '13', '1월 5일', 0].map(x => whenIn(x, 2026)).filter(Boolean)).toEqual([]);
  });
});

describe('수강료가 아닌 것과 상태', () => {
  it('공제되지 않거나 모르는 것을 가린다', () => {
    expect(['교재비', '도복', '차량운행비', '승급심사비', '콩쿠르 참가비', '미술 재료비', '간식비', '여름캠프', '입관비'].map(otherThan).every(Boolean)).toBe(true);
    expect(['수강료', '1월 원비', '피아노', '정규반', '', '특강'].map(otherThan).filter(Boolean)).toEqual([]);
  });
  it('돌려준 것과 안 낸 것', () => {
    expect(['환불', '결제취소', '일부 환불'].every(isRefund)).toBe(true);
    expect(['미납', '청구', '예정', 'X'].every(isUnpaid)).toBe(true);
    expect(['완납', '', '미납금 완납'].some(isUnpaid)).toBe(false);
  });
});

describe('학년과 태어난 날', () => {
  it('초등학교 학년으로 바꾼다', () => {
    expect(['초1', '초2', '초3', '1학년', '초등 3학년', '초6', '중1', '고2', 2, '3'].map(gradeIn)).toEqual([1, 2, 3, 1, 3, 6, 7, 11, 2, 3]);
    expect(['7세', '6세반', '유치원', '유치부', '예비초1', '미취학'].map(gradeIn)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(['8세', '9세', '10세', '11살'].map(gradeIn)).toEqual([1, 1, 3, 3]);
    expect(['', '모름', undefined].map(gradeIn)).toEqual([undefined, undefined, undefined]);
    expect(['중등', '성인', '고등부'].map(gradeIn)).toEqual([9, 9, 9]);
  });
  it('태어난 날', () => {
    expect(['2018-01-05', '2018.1.5', '2018년 1월 5일', '20180105', '180105', '18.01.05', '2018'].map(bornIn)).toEqual([...Array.from({ length: 6 }, () => '2018-01-05'), '2018-01-01']);
    expect(['', '모름', '1/5'].map(bornIn)).toEqual([undefined, undefined, undefined]);
  });
});
