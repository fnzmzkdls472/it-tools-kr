// @vitest-environment node
// 손님이 적은 시간은 말없이 사라지지 않고, 적은 대로 찍히고, 사실이 아닌 단위가 붙지 않는다
import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { make, open } from '../check/make.mjs';
import { HEAD, LEDGER, PEOPLE, TITLE, after, before, book, line, load, settle } from './stage.mjs';

beforeAll(before);
afterEach(after);

const LOCKED = new Uint8Array(readFileSync(new URL('../office/samples/locked.xls', import.meta.url)));
const JANUARY = [['별빛상사 2027년 1월 급여대장', '', '', '지급일: 2027-01-31'], HEAD, line('김보기', 2900000, 80000), line('이하늘', 2600000, 0)];
// 연장수당에 1.5를 고르고 첫 분의 시간을 적는다
async function write(p, text = '8') {
  await p.type('by|연장수당', '1.5');
  await p.type('연장수당|0|n', text);
}
const left = p => ['by|연장수당', '연장수당|0|n'].map(x => p.by(x)?.value);

describe('적어 둔 시간', () => {
  it('다른 달을 보고 돌아와도 그대로 있고, 다른 달에는 옮겨 가지 않는다', async () => {
    const p = load();
    await p.pick('급여.xlsx', make({ '12월': { rows: [TITLE, HEAD, ...PEOPLE] }, '1월': { rows: JANUARY } }));
    await p.type('month', '2026-12');
    await write(p);
    await p.type('payday', '2027-01-08');
    await p.press('who2');
    await p.type('month', '2027-01');
    expect([p.title(), p.by('연장수당|0|n').value, p.by('payday').value]).toEqual(['1월 급여대장에서 2명을 읽었습니다', '', '2027-01-31']);
    await p.type('month', '2026-12');
    expect([...left(p), p.by('payday').value, p.text().includes('만들 분 2명')]).toEqual(['1.5', '8', '2027-01-08', true]);
  });
  it('급여대장이 아닌 파일을 잘못 골랐어도, 하던 대장을 다시 넣으면 이어 쓴다', async () => {
    const p = load();
    await p.pick('급여.xlsx', LEDGER);
    await write(p);
    await p.pick('거래명세서.xlsx', open('monthly-statement-sample.xlsx'));
    expect(p.title()).toBe('급여대장을 알아보지 못했습니다');
    await p.pick('급여.xlsx', LEDGER);
    expect([p.title(), ...left(p)]).toEqual(['12월 급여대장에서 3명을 읽었습니다', '1.5', '8']);
  });
  it('비밀번호가 걸린 파일을 잘못 골랐으면 그만둘 수 있고, 하던 대장을 다시 넣으면 이어 쓴다', async () => {
    const p = load();
    await p.pick('급여.xlsx', LEDGER);
    await write(p);
    await p.pick('잠긴 것.xls', LOCKED);
    expect(p.title()).toBe('비밀번호를 적어 주세요');
    await p.press('back');
    await settle(20);
    await p.pick('급여.xlsx', LEDGER);
    expect(left(p)).toEqual(['1.5', '8']);
  });
  it('같은 달을 적은 시트가 둘일 때, 보고 있던 것을 골라도 적은 것이 남는다', async () => {
    const p = load();
    const [first, second] = [[TITLE, HEAD, ...PEOPLE], [TITLE, HEAD, line('김보기', 2850000, 160000), ...PEOPLE.slice(1)]];
    await p.pick('급여.xlsx', make({ '12월': { rows: first }, '12월 (2)': { rows: second } }));
    await write(p);
    await p.press(p.keys().find(x => x.startsWith('rival'))); // 맨 앞의 것이 보고 있던 시트다
    expect([p.text().includes('어느 것으로 만들까요?'), ...left(p)]).toEqual([false, '1.5', '8']);
  });
});

describe('계산방법 칸', () => {
  const pay = (heads, label, ...lines) => book([['별빛상사 2026년 12월 급여대장'], ['성명', ...heads, '기본급', label, '지급합계', '국민연금', '실지급액'], ...lines.map(([name, cells, base, more]) => [name, ...cells, base, more, base + more, 100000, base + more - 100000])]);
  it('12시간 20분이라고 적으면 칸에도 명세서에도 그대로 적힌다', async () => {
    const p = load();
    await p.pick('급여.xlsx', pay(['통상시급'], '연장수당', ['김보기', [12000], 2508000, 222000], ['이하늘', [12000], 2508000, 141000]));
    await write(p, '12시간 20분');
    await p.type('연장수당|1|n', '470분');
    expect(['연장수당|0|n', '연장수당|1|n'].map(x => p.by(x).value)).toEqual(['12시간 20분', '470분']);
    await p.until(() => p.drawn().includes('12시간 20분 × 12,000원 × 1.5'));
    expect(p.text()).toContain('7시간 50분 × 12,000원 × 1.5');
  });
  it('시간인지 날인지 모르면 고르게 한다. 고르기 전에는 명세서에 단위를 지어내지 않는다', async () => {
    const p = load();
    await p.pick('급여.xlsx', pay(['휴일'], '휴일수당', ['김보기', [1], 2800000, 100000], ['이하늘', [2], 2500000, 200000]));
    expect([p.by('unit|휴일수당').value, p.text().includes('시간인지 날인지 골라 주세요')]).toEqual(['', true]);
    await p.until(() => p.drawn().includes('휴일 1'));
    expect(p.drawn()).not.toMatch(/휴일 1(?:시간|일)/);
    await p.type('unit|휴일수당', '일');
    await p.type('by|휴일수당', '1');
    await p.until(() => p.drawn().includes('1일 × 100,000원'));
    expect([p.drawn().includes('휴일 1일'), p.text().includes('2일 × 100,000원')]).toEqual([true, true]);
  });
  it('시급이 없는 대장에서 월급을 209로 나누어 셈한 것은 곱하는 값을 고른 다음에만 찍힌다', async () => {
    const p = load();
    await p.pick('급여.xlsx', pay(['연장시간'], '연장수당', ['김보기', [12], 2508000, 216000], ['이하늘', [8], 2299000, 132000]));
    await p.show('김보기 님의 2026년 12월');
    expect([p.by('by|연장수당').value, p.by('연장수당|0|n').value, /12,000원/.test(p.drawn())]).toEqual(['', '12', false]);
    await p.type('by|연장수당', '1.5');
    await p.until(() => p.drawn().includes('12시간 × 12,000원 × 1.5'));
  });
});
