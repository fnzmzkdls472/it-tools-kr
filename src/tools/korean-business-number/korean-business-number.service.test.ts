import { describe, expect, it } from 'vitest';
import { formatBusinessNumber, getBusinessType, validateBusinessNumber } from './korean-business-number.service';

// 000 으로 시작하는, 실제로는 없는 번호로만 시험한다
describe('사업자등록번호 검사', () => {
  it('마지막 숫자가 앞의 아홉 숫자와 맞아야 한다', () => {
    for (const number of ['000-12-34560', '000-81-00009', '000-90-00001']) {
      const nine = number.replace(/-/g, '').slice(0, 9);
      const right = Number(number.slice(-1));
      for (let n = 0; n < 10; n++) {
        expect(validateBusinessNumber(`${nine}${n}`)).toBe(n === right);
      }
    }
  });

  it('자릿수가 다르거나 모두 0이면 맞지 않는다', () => {
    expect(validateBusinessNumber('000-12-3456')).toBe(false);
    expect(validateBusinessNumber('000-12-345600')).toBe(false);
    expect(validateBusinessNumber('000-00-00000')).toBe(false);
  });

  it('하이픈을 넣고, 가운데 두 자리로 구분을 안다', () => {
    expect(formatBusinessNumber('0001234560')).toBe('000-12-34560');
    expect(getBusinessType('000-12-34560')).toBe('개인 과세사업자');
    expect(getBusinessType('000-81-00009')).toBe('영리법인의 본점');
    expect(getBusinessType('000-90-00001')).toBe('개인 면세사업자');
    expect(getBusinessType('000-12-3456')).toBe('');
  });
});
