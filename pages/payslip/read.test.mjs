// 지어낸 급여대장 많이 읽혀 보기. 한 줄짜리, 두 줄짜리, 제목이 두 단인 것, 사람이 옆으로 늘어선 것에 빈 칸, 빈 줄, 소계, 회사 부담금을 섞는다
// 한 사람의 한 항목이라도 다르게 읽으면 틀린 것이다
import { describe, expect, it } from 'vitest';
import { rowsOf } from '../deposit/paste.js';
import { ledger } from './ledger.mjs';
import { packsOf } from './pay.js';

const easy = x => String(x).replace(/\s|\([^)]*\)/g, '');
const list = some => some.map(x => Array.isArray(x) ? `${easy(x[0])} ${x[1]}` : `${easy(x.label)} ${x.won}`);
const told = ({ people }) => people.map(x => [x.name, ...list(x.earn), '-', ...list(x.cut)]);

function check(sheet, want) {
  const [pack] = packsOf([sheet], { today: '2026-12-28' });
  expect(told(pack)).toEqual(told(want));
  expect([pack.month, pack.payday, easy(pack.firm)]).toEqual([want.month, want.payday, easy(want.firm)]);
  expect([pack.asks, pack.total?.ok ?? true, pack.loose, pack.swapped && 1]).toEqual([[], true, [], pack.swapped && 1]);
  pack.people.forEach((x, i) => {
    expect(['ok', 'bare']).toContain(x.state);
    Object.entries(x.listed).forEach(([key, won]) => won !== null && expect(won, `${x.name} ${key}`).toBe(want.people[i][key]));
    expect(x.made).toEqual({ gross: want.people[i].gross, cuts: want.people[i].cuts, net: want.people[i].net });
  });
}

describe('지어낸 급여대장', () => {
  it.each(['one', 'grouped', 'stacked', 'wide'])('%s', (shape) => {
    for (let seed = 1; seed <= 60; seed++) {
      const { sheet, want } = ledger(seed, { shape });
      check(sheet, want);
    }
  }, 30000);
  it('엑셀에서 복사해 붙여 넣은 글로도 똑같이 읽는다', () => {
    for (let seed = 501; seed <= 580; seed++) {
      const { sheet, want } = ledger(seed);
      const text = sheet.rows.map(cells => cells.map(x => typeof x === 'number' ? x.toLocaleString('ko-KR') : /["\n\t]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x).join('\t')).join('\r\n');
      const { rows } = rowsOf(text);
      check({ name: '', state: 'visible', hidden: [], merges: [], rows }, want);
    }
  }, 30000);
});
