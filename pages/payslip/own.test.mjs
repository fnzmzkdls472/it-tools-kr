// @vitest-environment node
// 우리가 나눠 주는 엑셀을 이 도구에 넣는 것, 회사 이름과 부서를 가르는 것, 같은 명세서가 두 번 적힌 파일
import { describe, expect, it } from 'vitest';
import { open } from '../check/make.mjs';
import { readFile } from '../ship/read.js';
import { itemsOf, slipOf } from './desk.js';
import { packsOf } from './pay.js';

const sheet = (rows, name) => ({ name, state: 'visible', hidden: [], merges: [], rows });
const read = (sheets, file = '') => packsOf(sheets, { today: '2026-12-28', file });
async function ours(name) {
  const { sheets } = await readFile(open(name), { name });
  return read(sheets, name);
}

describe('무료 급여대장 엑셀', () => {
  it('명세서 시트가 아니라 급여대장 시트를 먼저 보인다. 사람 수와 합계, 시간이 모두 나온다', async () => {
    const packs = await ours('payroll-sample.xlsx');
    const [pack] = packs;
    expect([pack.sheet, pack.month, pack.payday, pack.firm, pack.people.length, pack.asks, pack.loose]).toEqual(['급여대장', '2026-03', '2026-04-10', '별빛국밥', 6, [], []]);
    expect(['gross', 'cuts', 'net'].map(key => pack.people.reduce((sum, x) => sum + x.made[key], 0))).toEqual([11867420, 1270860, 10596560]);
    const slip = slipOf(pack.people[3], { month: pack.month }, itemsOf(pack.people));
    expect(slip.facts).toEqual(expect.arrayContaining([['성명', '최나무'], ['부서', '홀 평일 알바']]));
    expect(slip.ways[0]).toEqual(['시간급', '84시간 × 11,000원', 924000]);
    expect(packs.length).toBe(1); // 같은 금액이 든 다른 시트는 고르게 하지 않는다
  }, 20000);
  it('그분만 준 날이 다르다고 메모 앞에 적힌 것을 그분의 지급일로 읽는다', async () => {
    const { sheets } = await readFile(open('payroll-sample.xlsx'), { name: 'payroll-sample.xlsx' });
    const more = sheets.map(x => x.name === '급여대장' ? { ...x, rows: x.rows.map(cells => cells.map(y => String(y).startsWith('가불금은') ? `준 날 2026-03-20 / ${y}` : y)) } : x);
    const [pack] = read(more);
    expect([pack.payday, pack.people.map(x => x.payday)]).toEqual(['2026-04-10', ['2026-04-10', '2026-04-10', '2026-04-10', '2026-04-10', '2026-03-20', '2026-04-10']]);
  }, 20000);
  it('고칠 줄이 있어 빠진 직원이 있다고 적혀 있으면 몇 줄인지 안다', async () => {
    const { sheets } = await readFile(open('payroll-sample.xlsx'), { name: 'payroll-sample.xlsx' });
    const more = sheets.map(x => x.name === '급여대장' ? { ...x, rows: x.rows.map((cells, r) => r === 3 ? [cells[0], '', '', '', '', '', '', '', '고칠 줄 2개가 빠져 있습니다'] : cells) } : x);
    expect([read(more)[0].short, read(sheets)[0].short]).toEqual([2, undefined]);
  }, 20000);
  it('본보기 대장', async () => {
    const [pack] = await ours('payslip-ledger.xlsx');
    expect([pack.month, pack.payday, pack.firm, pack.people.length]).toEqual(['2026-12', '2027-01-08', '별빛국밥', 6]);
  }, 20000);
});

describe('무료 급여대장 엑셀에서 한 장씩 적힌 시트만 따로 저장한 것', () => {
  it('회사 이름과 사람 수, 금액이 급여대장 시트와 같고, 두 번 적힌 분은 한 번만 읽는다', async () => {
    const { sheets } = await readFile(open('payroll-sample.xlsx'), { name: 'payroll-sample.xlsx' });
    const [table] = read(sheets);
    const [cards] = read(sheets.filter(x => ['명세서', '모두 인쇄'].includes(x.name)));
    expect([cards.firm, cards.people.map(x => x.name), cards.twice]).toEqual(['별빛국밥', table.people.map(x => x.name), ['김보기']]);
    expect(cards.people.map(x => x.made.net)).toEqual(table.people.map(x => x.made.net));
  }, 20000);
});

describe('회사와 부서', () => {
  const HEAD = ['성명', '기본급', '지급합계', '국민연금', '실지급액'];
  const KIM = ['김보기', 2800000, 2800000, 133000, 2667000];
  const LEE = ['이하늘', 2500000, 2500000, 118750, 2381250];
  const depts = rows => read([sheet([['2026년 12월 급여대장'], ...rows], '12월')])[0].people.map(x => x.dept);
  it('사업장과 부서가 함께 있으면 부서를 적는다. 어느 쪽이 먼저여도 같다', () => {
    expect(depts([['사업장', '부서', ...HEAD], ['별빛상사', '홀', ...KIM], ['별빛상사', '주방', ...LEE]])).toEqual(['홀', '주방']);
    expect(depts([['부서', '사업장', ...HEAD], ['홀', '별빛상사', ...KIM], ['주방', '별빛상사', ...LEE]])).toEqual(['홀', '주방']);
    expect(depts([['사업장', ...HEAD], ['본점', ...KIM], ['역전점', ...LEE]])).toEqual(['본점', '역전점']);
  });
  const slip = (name, dept, base, minus, more = []) => [['2026년 12월 임금명세서', '', '', ''], ['별빛상사', '', '', ''], ['성명', name, '부서', dept], ['지급일', '2027-01-08', '', ''], ['지급 항목', '금액', '공제 항목', '금액'], ['기본급', base, '국민연금', minus], ['지급합계', base, '공제합계', minus], ['실지급액', base - minus, '', ''], ...more, ['', '', '', '']];
  it('한 장씩 이어 붙인 명세서에서 회사 이름을 부서로 적지 않는다', () => {
    const [pack] = read([sheet([...slip('김보기', '홀', 2800000, 133000), ...slip('이하늘', '', 2500000, 118750)], '명세서')]);
    expect(pack.people.map(x => [x.name, x.dept])).toEqual([['김보기', '홀'], ['이하늘', '']]);
    expect(pack.firm).toBe('별빛상사');
  });
  it('같은 분의 똑같은 명세서가 두 번 있으면 한 번만 읽고 알린다. 금액이 다르면 둘 다 둔다', () => {
    const both = read([sheet(slip('김보기', '홀', 2800000, 133000), '김보기'), sheet(slip('이하늘', '주방', 2500000, 118750), '이하늘'), sheet(slip('김보기', '홀', 2800000, 133000), '김보기 (2)')]);
    expect([both[0].people.map(x => x.name), both[0].twice]).toEqual([['김보기', '이하늘'], ['김보기']]);
    const more = read([sheet(slip('김보기', '홀', 2800000, 133000), '김보기'), sheet(slip('이하늘', '주방', 2500000, 118750), '이하늘'), sheet(slip('김보기', '홀', 1000000, 47500), '김보기 (2)')]);
    expect(more.flatMap(x => x.people).filter(x => x.name === '김보기').length).toBeGreaterThan(1);
  });
});
