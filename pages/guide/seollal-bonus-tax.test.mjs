// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { incomeTax } from '../wage/rates.js';
import guide, { bonusTax } from './seollal-bonus-tax.mjs';

describe('설 상여금의 세금', () => {
  it('두 달로 나눠 월급에 더한 세금에서 월급만의 세금을 뺀다', () => {
    // 간이세액표(가족 1명): 250만 원 35,600원, 275만 원 52,530원. (52,530 - 35,600) × 2 = 33,860
    expect([incomeTax(2500000), incomeTax(2750000)]).toEqual([35600, 52530]);
    expect(bonusTax(2500000, 500000)).toEqual({ tax: 33860, local: 3380, job: 5000 });
  });
  it('글과 표의 금액이 셈과 같고, 연휴 앞의 평일은 금요일이다', () => {
    expect(guide.lead).toContain('457,760원');
    expect(guide.lead).toContain('2월 5일(금)');
    expect(guide.blocks[0].html).toContain('457,760');
  });
});
