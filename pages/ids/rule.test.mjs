// 번호의 규칙. 여기에 적은 번호는 모두 지어낸 것이다. 사업자등록번호는 101보다 작은 수로 시작해 실제로는 없고,
// 주민등록번호는 없는 날짜이거나, 검사 숫자가 틀렸거나, 아직 오지 않은 2098년생이다
import { describe, expect, it } from 'vitest';
import { FREE, bornOf, isForeign, judge, obeys, sortOf } from './rule.js';

const TODAY = '2026-12-26';
const state = (kind, digits, today = TODAY) => judge(kind, digits, today).state;

describe('사업자등록번호', () => {
  it('검사 숫자가 맞는 것과 틀린 것', () => {
    expect(['0001234560', '0008100009', '0009000001'].map(x => state('biz', x))).toEqual(['ok', 'ok', 'ok']);
    expect(['0001234561', '0008100001', '0009000000'].map(x => state('biz', x))).toEqual(['check', 'check', 'check']);
  });

  it('숫자 하나를 잘못 적으면 모두 걸린다', () => {
    const right = '0001234560';
    for (let i = 0; i < 10; i++) {
      for (let n = 0; n < 10; n++) {
        const typed = right.slice(0, i) + n + right.slice(i + 1);
        expect(obeys('biz', typed), typed).toBe(typed === right);
      }
    }
  });

  it('자릿수가 다르면 모자란지 많은지 알린다. 시험 삼아 적은 것도 안다', () => {
    expect(['123456789', '12345678901', '0000000000', '1111111111', '1234567890'].map(x => state('biz', x))).toEqual(['short', 'long', 'made', 'made', 'made']);
  });

  it('가운데 두 자리로 구분을 안다', () => {
    expect(['0000100000', '0007900000', '0008100009', '0008500000', '0009000001', '0009900000', '0000000100'].map(sortOf)).toEqual(['개인 과세', '개인 과세', '법인', '법인 지점', '개인 면세', '개인 면세', '']);
  });
});

describe('주민등록번호와 외국인등록번호', () => {
  it('일곱째 숫자로 태어난 해를 안다. 없는 날짜는 빈 글이다', () => {
    expect(['9001011234567', '0502293234567', '0402293234567', '9001015234567', '0101018234567', '9001019234567', '9013011234567', '9002301234567'].map(bornOf))
      .toEqual(['1990-01-01', '', '2004-02-29', '1990-01-01', '2001-01-01', '1890-01-01', '', '']);
  });

  it('검사 숫자는 내국인과 외국인을 다르게 셈한다', () => {
    expect([obeys('person', '9801013000000'), obeys('person', '9801013000002')]).toEqual([true, false]);
    expect([obeys('person', '9801017000003'), obeys('person', '9801017000001')]).toEqual([true, false]); // 2를 더하지 않은 셈이면 뒤의 것이 맞게 된다
    expect(['9801013000000', '9801017000003', '9001015234567'].map(isForeign)).toEqual([false, true, true]);
  });

  it('2020년 10월 5일부터 태어난 분은 검사 숫자로 틀렸다고 하지 않는다', () => {
    expect(FREE).toBe('2020-10-05');
    expect(state('person', '2010054000000')).toBe('free');
    expect(state('person', '2010043000000')).toBe('check');
    expect(state('person', '2101014000000')).toBe('free');
    expect(state('person', '9801013000000', '2099-12-31')).toBe('ok');
  });

  it('날짜, 아직 오지 않은 날, 1800년대, 검사 숫자를 차례로 본다', () => {
    expect(['9013321234567', '9812313234567', '9001019234567', '9001011234567', '9001015234567'].map(x => state('person', x))).toEqual(['date', 'late', 'old', 'check', 'check']);
    expect(judge('person', '9001011234567', TODAY)).toEqual({ state: 'check', born: '1990-01-01' });
  });

  it('앞의 0이 사라진 것은 날짜와 검사 숫자까지 맞을 때만 그렇게 말한다', () => {
    expect(['501013234567', '1013234567', '1013234', '90010112345'].map(x => state('person', x))).toEqual(['short', 'short', 'short', 'short']);
  });
});

describe('법인등록번호', () => {
  it('검사 숫자를 본다', () => {
    expect(['0000110000007', '0000110000015', '0000110000002'].map(x => state('firm', x))).toEqual(['ok', 'ok', 'check']);
    expect(['000011000000', '00001100000011'].map(x => state('firm', x))).toEqual(['short', 'long']);
  });
});

it('돌려주는 것에 맞는 끝자리가 들어 있지 않다', () => {
  const all = [judge('biz', '0001234561', TODAY), judge('person', '9001011234567', TODAY), judge('firm', '0000110000002', TODAY), judge('person', '2010054000000', TODAY)];
  expect(all.flatMap(Object.keys).filter((x, i, list) => list.indexOf(x) === i).sort()).toEqual(['born', 'sort', 'state']);
});
