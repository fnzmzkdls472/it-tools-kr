// 급여대장의 칸 이름을 알아보는지. 이름은 가게마다 다르게 적는다
import { describe, expect, it } from 'vitest';
import { bare, flat, groupOf, isTail, isTotal, labelOf, unitIn, unitsOf, withoutUnit } from './labels.js';

function kind(x) {
  const { kind: a, key } = labelOf(x) ?? {};
  return a ? [a, key].filter(Boolean).join('.') : '';
}

describe('칸 이름', () => {
  it.each([
    ['who.name', '성명', '성 명', '이름', '직원명', '사원명', '근로자 성명'],
    ['who.id', '사번', '사원번호', '사원 번호'],
    ['who.birth', '생년월일', '생년월일이나 사번'],
    ['who.rrn', '주민등록번호', '주민번호'],
    ['who.dept', '부서', '소속'],
    ['who.rank', '직급', '직책', '직위'],
    ['who.payday', '지급일', '급여일', '급여를 준 날'],
    ['cut.pension', '국민연금', '국민\n연금', '국민연금(근로자)', '국민연금 보험료'],
    ['cut.health', '건강보험', '건강보험료', '건강'],
    ['cut.care', '장기요양보험', '장기요양', '노인장기요양보험료', '요양보험'],
    ['cut.employ', '고용보험', '고용보험료'],
    ['cut.tax', '소득세', '근로소득세', '갑근세'],
    ['cut.local', '지방소득세', '주민세', '지방 소득세'],
    ['cut.four', '4대보험', '4대 보험료', '사대보험'],
    ['earn.base', '기본급', '기 본 급', '*기본급', '1. 기본급', '월급'],
    ['earn.food', '식대', '식대(비과세)', '중식대', '식비'],
    ['earn.car', '자가운전보조금', '차량유지비'],
    ['earn.over', '연장근로수당', '연장수당', '시간외수당', '연장\n수당'],
    ['earn.night', '야간근로수당', '야간수당'],
    ['earn.holiday', '휴일근로수당', '휴일수당', '특근수당'],
    ['earn.weekly', '주휴수당'],
    ['earn.annual', '연차수당', '미사용연차수당'],
    ['work.days', '근무일수', '출근일수', '근로일수'],
    ['work.over', '연장시간', '연장근로시간', '연장근로수당 시간'],
    ['work.night', '야간시간', '야간근로시간'],
    ['rate.hour', '시급', '통상시급'],
    ['rate.day', '일급', '일당'],
  ])('%s', (want, ...names) => {
    names.forEach(name => expect(kind(name), name).toBe(want));
  });

  it.each([
    ['sum.net', '실지급액', '차인지급액', '실수령액', '차감지급액', '차인\n지급액'],
    ['sum.cut', '공제합계', '공제계', '공제총액', '총공제액'],
    ['sum.earn', '지급합계', '지급총액', '급여총액', '총지급액'],
  ])('%s: 합계를 적은 칸', (want, ...names) => {
    names.forEach(name => expect(kind(name), name).toBe(want));
  });

  it('회사가 내는 돈은 공제가 아니다', () => {
    ['국민연금(회사)', '건강보험(사업주부담)', '국민연금(사)', '산재보험', '퇴직충당금'].forEach(name => expect(kind(name), name).toMatch(/^(?:firm|skip)/));
  });

  it('모르는 이름은 모른다고 한다', () => {
    ['위생', '김장', '신협', '', undefined].forEach(name => expect(kind(name), String(name)).toBe(''));
  });

  it('윗단에 적는 지급과 공제', () => {
    ['지급', '지급내역', '지급 항목', '급여 및 수당'].forEach(x => expect(groupOf(x), x).toBe('earn'));
    ['공제', '공제내역', '공 제', '공제 항목'].forEach(x => expect(groupOf(x), x).toBe('cut'));
    expect(groupOf('성명')).toBe('who');
  });

  it('아랫단의 시간, 금액 같은 말', () => {
    expect(['시간', '금액', '근로자', '회사부담', '기본급', '시급제'].map(isTail)).toEqual([true, true, true, true, false, false]);
    expect(['분', '일수', '횟수', '주휴', '부분'].map(isTail)).toEqual([true, true, true, false, false]);
  });

  it('제목에 단위를 적으면 돈인지 시간인지 안다. 수당의 이름에 시간을 적은 칸은 숫자를 보아야 안다', () => {
    const want = { '연장': 'either.over', '연장(시간)': 'work.over', '연장(분)': 'work.over', '연장 [단위: 분]': 'work.over', '야간(h)': 'work.night', '휴일(일)': 'work.holiday', '출근(시간)': 'work.hours', '연장(원)': 'earn.over', '연장수당(시간)': 'either.over', '기본근로': 'either.hours' };
    Object.entries(want).forEach(([name, x]) => expect(kind(name), name).toBe(x));
    expect(['연장(분)', '연장 [단위: 분]', '야간(hr)', '휴일(일수)', '배송(회)', '연장', '기본급(시급제)', '연장(고정)'].map(unitIn)).toEqual(['분', '분', '시간', '일', '회', '', '', '']);
    expect(['연장(분)', '연장 [단위: 분]', '휴일 (일)', '연장(고정)'].map(withoutUnit)).toEqual(['연장', '연장', '휴일', '연장(고정)']);
  });

  it('시급과 월급을 함께 적는 칸', () => {
    ['시급', '시급/월급', '월급/시급', '시급(월급)', '시급 또는 월급'].forEach(name => expect(kind(name), name).toBe('rate.hour'));
    ['일급', '일급/월급', '일당'].forEach(name => expect(kind(name), name).toBe('rate.day'));
    ['월급', '월급여'].forEach(name => expect(kind(name), name).toBe('earn.base'));
  });

  it('제목이 휴일이나 주휴뿐이면 시간인지 날인지 모른다고 한다. 값이 소수이거나 한 달의 날보다 많으면 시간이다', () => {
    const unit = (label, n, key = 'holiday', groups = []) => Object.values(unitsOf({ key, label, groups, n }));
    ['휴일', '주휴', '주말', '특근', '공휴일'].forEach(x => expect(unit(x, 2), x).toEqual(['', true]));
    expect([unit('휴일', 4.5), unit('휴일', 40), unit('휴일', 2.33)]).toEqual([['시간', true], ['시간', false], ['시간', false]]); // 반나절이 있어서 4.5일일 수도 있다
    expect([unit('휴일', 2, 'holiday', ['근로시간']), unit('휴일', 2, 'holiday', ['근무일수']), unit('휴일시간', 2), unit('휴일일수', 2)]).toEqual([['시간', false], ['일', false], ['시간', false], ['일', false]]);
    expect([unit('연장', 2, 'over'), unit('근무일수', 22, 'days'), unit('연차', 2, 'annual'), unit('지각', 2, 'late'), unit('지각횟수', 2, 'late')]).toEqual([['시간', false], ['일', false], ['일', true], ['', false], ['회', false]]);
  });

  it('합계 줄의 이름. 사람 이름은 합계가 아니다', () => {
    ['합계', '합 계', '총계', '소계', '계', '계 (5명)', '홀 소계', '총원 4명', 'Total', '합계: 12명', '관리부 소계 (2명)', '[관리부 소계 2명]', '<관리부 소계>', '관리부 합계(2인)'].forEach(x => expect(isTotal(x), x).toBe(true));
    ['김보기', '이하늘', '계나리', '한계령', '홀', '', '이하늘(영업부)', '[김보기]'].forEach(x => expect(isTotal(x), x).toBe(false));
  });

  it('띄어쓰기와 동그라미 숫자, 앞뒤의 기호를 뺀다', () => {
    expect(flat('기 본　급')).toBe('기본급');
    expect(bare('① 기본급(원)')).toBe('기본급');
    expect(bare('2) 식대')).toBe('식대');
  });
});
