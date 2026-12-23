import { describe, expect, it } from 'vitest';
import guide from '../../guide/risk-assessment-for-small-business.mjs';
import { TRADES } from './samples.js';

const rows = TRADES.flatMap(({ name, list }) => list.map(row => [name, ...row]));

describe('업종별 위험과 막는 방법', () => {
  it('업종마다 위험이 셋 넘게 있고, 위험마다 막는 방법이 둘 넘게 있다', () => {
    expect(new Set(TRADES.map(one => one.key)).size).toBe(TRADES.length);
    TRADES.forEach(({ list }) => expect(list.length).toBeGreaterThanOrEqual(3));
    rows.forEach(([, , , ways]) => expect(ways.length).toBeGreaterThanOrEqual(2));
  });

  it('한 업종 안에서 같은 말을 두 번 하지 않고, 마침표로 끝나지 않는다', () => {
    TRADES.forEach(({ list }) => expect(new Set(list.map(([, danger]) => danger)).size).toBe(list.length));
    rows.forEach(([, , , ways]) => {
      expect(new Set(ways).size).toBe(ways.length);
      ways.forEach(way => expect(way).toMatch(/[^.]$/));
    });
  });

  it('법에 숫자가 정해진 것은 그 숫자를 적는다', () => {
    const all = JSON.stringify(TRADES);
    ['2m 이상이면 안전대도', '3.5m가 넘는 곳', '짐 위까지 2m 이상', '5kg 이상이면', '체감온도 33도 이상이면 2시간마다 20분 이상'].forEach(words => expect(all).toContain(words));
  });

  it('안내 글에 모두 나온다', () => {
    const { html } = guide.blocks.find(block => block.id === 'trades');
    rows.forEach(([name, place, danger, ways]) => [name, place, danger, ...ways].forEach(words => expect(html).toContain(words)));
  });
});
