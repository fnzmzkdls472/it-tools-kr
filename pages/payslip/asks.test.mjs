// @vitest-environment node
// 대장만 보고는 알 수 없는 것을 묻고, 고른 대로 만드는지. 이상한 날짜와 숨긴 칸을 알리는지
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { make } from '../check/make.mjs';
import { HEAD, LEDGER, PEOPLE, TITLE, after, before, book, count, line, load, plain } from './stage.mjs';

beforeAll(before);
afterEach(after);

const kept = p => JSON.parse(p.kept() ?? '{}');

describe('대장의 합계에 들어 있지 않은 돈', () => {
  const HEAD_ = ['성명', '기본급', '식대', '상여금', '지급합계', '국민연금', '공제합계', '실지급액'];
  const row = (name, base, bonus) => [name, base, 200000, bonus, base + 200000, 133000, 133000, base + 67000];
  const LEFT_OUT = book([TITLE, HEAD_, row('김보기', 2800000, 500000), row('이하늘', 2500000, 400000), row('박구름', 2400000, 0)]);
  it('함께 주었는지 묻고, 함께 주었다고 하면 더해서 적는다', async () => {
    const p = load();
    await p.pick('급여.xlsx', LEFT_OUT);
    expect(p.text()).toContain('‘상여금’은 대장의 합계에 들어 있지 않습니다');
    expect(p.text()).toContain('김보기 500,000원, 이하늘 400,000원이 적혀 있는데 대장의 지급액 계에는 더해져 있지 않습니다. 이 돈도 함께 주셨나요?');
    expect(p.by('each')).toBeUndefined();
    await p.press(p.keys().find(x => x.startsWith('with')));
    expect(p.text()).not.toContain('먼저 알려 주세요');
    expect(p.text()).toContain('대장의 합계에 들어 있지 않은 ‘상여금’ 900,000원을 더했습니다.');
    await p.show('김보기 님의 2026년 12월 임금명세서. 지급액 계 3,500,000원, 공제액 계 133,000원, 실지급액 3,367,000원');
    expect(p.text()).toContain('만들 분 3명');
    expect(kept(p).kinds ?? {}).toEqual({}); // 이번 대장에서만 쓴다
  });
  it('합계 줄이 있는 대장이면 거기에 적힌 돈에 얼마를 더했는지 적는다', async () => {
    const p = load();
    await p.pick('급여.xlsx', book([TITLE, HEAD_, row('김보기', 2800000, 500000), row('이하늘', 2500000, 400000), ['합계', 5300000, 400000, 900000, 5700000, 266000, 266000, 5434000]]));
    expect(p.text()).toContain('대장의 ‘합계’에 적힌 실지급액 5,434,000원과 같습니다.');
    await p.press(p.keys().find(x => x.startsWith('with')));
    expect(p.text()).toContain('대장의 합계에 적힌 실지급액 5,434,000원에 ‘상여금’ 900,000원을 더했습니다.');
    expect(p.text()).not.toContain('과 같습니다.');
    expect(p.text()).toContain('실지급액6,334,000원');
  });
  it('다른 칸의 물음이 남아 있어도 고른 대로 따르고, 답하면 모두 만들 수 있다', async () => {
    const p = load();
    const row = (name, base, night, bonus) => [name, base, night, bonus, base + night, 133000, 133000, base + night - 133000];
    await p.pick('급여.xlsx', book([TITLE, ['성명', '기본급', '', '상여금', '지급합계', '국민연금', '공제합계', '실지급액'], row('김보기', 2800000, 70000, 500000), row('이하늘', 2500000, 50000, 400000), row('박구름', 2400000, 0, 0)]));
    await p.press(p.keys().find(x => x.startsWith('with')));
    expect([p.text().includes('만들 분 3명'), p.text().includes('무슨 돈인가요?')]).toEqual([true, true]);
    p.document.querySelector('.w-name input').value = '야간수당';
    p.document.querySelector('.w-name button').click();
    await p.show('김보기 님의 2026년 12월 임금명세서. 지급액 계 3,370,000원, 공제액 계 133,000원, 실지급액 3,237,000원');
    expect([p.by('chip야간수당').getAttribute('aria-pressed'), p.text().includes('비어 있는 것: 야간수당 계산방법')]).toEqual(['true', true]); // 적어 주신 이름이 시간에 따라 달라지는 항목이다
  });
  it('적지 않겠다고 하면 뺀다', async () => {
    const p = load();
    await p.pick('급여.xlsx', LEFT_OUT);
    await p.press(p.keys().find(x => x.startsWith('skip')));
    await p.show('김보기 님의 2026년 12월 임금명세서. 지급액 계 3,000,000원, 공제액 계 133,000원, 실지급액 2,867,000원');
    expect(p.drawn()).not.toContain('상여금');
  });
});

describe('직원인지 더한 줄인지', () => {
  const head = ['강사', '강의료', '소득세', '실지급액'];
  const rows = [['김보기', 1000000, 30000, 970000], ['이하늘', 994000, 30000, 964000]];
  it('사람 이름 같은 줄의 금액이 위를 더한 것과 같으면 묻는다', async () => {
    const p = load();
    await p.pick('강사료.xlsx', book([['별빛학원 2026년 12월 강사료'], head, ...rows, ['박구름', 1994000, 60000, 1934000]]));
    expect(p.text()).toContain('‘박구름’은 직원인가요, 더한 줄인가요?');
    expect(p.text()).toContain('적힌 금액이 바로 위에 적힌 분들을 더한 것과 모두 같습니다(실지급액 1,934,000원).');
    await p.press(p.keys().find(x => x.startsWith('person')));
    expect([p.title(), p.text().includes('만들 분 3명')]).toEqual(['12월 급여대장에서 3명을 읽었습니다', true]);
    expect(p.kept()).toBeNull(); // 다른 대장의 같은 줄은 다른 분이다
  });
  it('더한 줄이라고 하면 만들지 않는다', async () => {
    const p = load();
    await p.pick('강사료.xlsx', book([['별빛학원 2026년 12월 강사료'], head, ...rows, ['박구름', 1994000, 60000, 1934000]]));
    await p.press(p.keys().find(x => x.startsWith('sum')));
    expect([p.title(), p.text().includes('만들 분 2명')]).toEqual(['12월 급여대장에서 2명을 읽었습니다', true]);
  });
});

describe('숨긴 칸의 금액', () => {
  it('넣지 않았다고 알린다', async () => {
    const p = load();
    const cols = '<cols><col min="4" max="4" width="0" hidden="1" customWidth="1"/></cols>';
    await p.pick('급여.xlsx', make({ '12월': { rows: [TITLE, ['성명', '기본급', '식대', '직책수당', '국민연금'], ['김보기', 2800000, 200000, 150000, 133000], ['이하늘', 2500000, 200000, 0, 118750]], head: cols } }));
    expect(p.text()).toContain('엑셀에서 숨긴 칸에 적힌 금액은 명세서에 넣지 않았습니다: ‘직책수당’.');
    await p.show('김보기 님의 2026년 12월 임금명세서. 지급액 계 3,000,000원');
  });
});

describe('날짜', () => {
  it('지급일이 분마다 다르면 저마다의 날로 찍고, 날을 고르면 모두 그 날로 적는다', async () => {
    const p = load();
    const head = ['성명', '지급일', '기본급', '국민연금', '실지급액'];
    await p.pick('급여.xlsx', book([['별빛상사 2026년 12월 급여대장'], head, ['김보기', '2026-12-31', 2800000, 133000, 2667000], ['이하늘', '2026-12-11', 2500000, 118750, 2381250], ['박구름', '2026-12-31', 2400000, 114000, 2286000]]));
    expect(p.text()).toContain('급여를 준 날이 분마다 다르게 적힌 대장이라 저마다 적힌 날로 찍습니다: 이하늘 12월 11일.');
    await p.press('see1');
    await p.show('이하늘 님의');
    await p.until(() => p.drawn().includes('2026년 12월 11일'));
    await p.type('payday', '2027-01-08');
    await p.until(() => p.drawn().includes('2027년 1월 8일'));
    expect(p.text()).not.toContain('분마다 다르게 적힌');
  });
  it('한 분의 날만 적혀 있으면, 고른 날은 나머지 분에게만 쓴다', async () => {
    const p = load();
    const head = ['성명', '기본급', '국민연금', '실지급액', '비고'];
    await p.pick('급여.xlsx', book([['별빛상사 2026년 12월 급여대장'], head, ['김보기', 2800000, 133000, 2667000, ''], ['이하늘', 1200000, 57000, 1143000, '지급일 2026-12-15 / 15일까지 일함'], ['박구름', 2400000, 114000, 2286000, '']]));
    expect(p.text()).toContain('대장에 준 날이 따로 적힌 분은 그날로 찍습니다: 이하늘 12월 15일. 나머지 분은 ‘급여를 준 날’에 고르신 날로 적습니다.');
    await p.type('payday', '2026-12-31');
    await p.until(() => p.drawn().includes('2026년 12월 31일'));
    await p.press('see1');
    await p.show('이하늘 님의');
    await p.until(() => p.drawn().includes('2026년 12월 15일'));
    expect(p.text()).toContain('이하늘 12월 15일');
  });
  it('오지 않은 달이거나, 준 날이 그달보다 앞이면 알린다', async () => {
    const p = load();
    await p.pick('급여.xlsx', LEDGER);
    expect(p.text()).not.toMatch(/아직 오지 않은 달|그달보다 앞/);
    await p.type('payday', '2026-11-30');
    expect(p.text()).toContain('급여를 준 날이 그달보다 앞입니다. 맞는지 보아 주세요.');
    await p.type('payday', '');
    expect(p.text()).not.toContain('그달보다 앞');
    await p.pick('급여.xlsx', book([['별빛상사 2049년 5월 급여대장'], HEAD, ...PEOPLE]));
    expect(p.text()).toContain('아직 오지 않은 달입니다. 몇 월분인지 보아 주세요.');
  });
});

describe('시간과 시급', () => {
  const head = ['성명', '시급', '근무시간', '연장시간', '기본급', '연장수당', '지급합계', '국민연금', '실지급액'];
  const row = (name, rate, hours, over, pay) => [name, rate, hours, over, rate * hours, pay, rate * hours + pay, 100000, rate * hours + pay - 100000];
  it('대장의 시간과 시급을 곱해 금액과 다르면 지어내지 않고, 무엇이 다른지 적는다', async () => {
    const p = load();
    await p.pick('급여.xlsx', book([TITLE, head, row('김보기', 12000, 160, 12, 234000), row('이하늘', 12000, 150, 10, 195000)]));
    await p.show('김보기 님의');
    expect(p.text()).toContain('비어 있는 것: 연장수당 계산방법');
    await p.type('by|연장수당', '1.5');
    expect(plain(p.document.querySelector('.w-items').textContent)).toContain('12시간 × 12,000원 × 1.5 = 216,000원. 적힌 금액과 다릅니다');
    expect(p.text()).toContain('금액과 다른 분은 시간이나 곱하는 값을 고치세요. 주휴수당처럼 함께 넣은 돈이 있으면 ‘글로 적기’를 눌러 적으시면 됩니다.');
    await p.type('연장수당|0|n', '13');
    await p.until(() => p.drawn().includes('13시간 × 12,000원 × 1.5'));
  });
});

describe('종이', () => {
  it('종이가 몇 장인지와 양면 인쇄를 끄라는 말을 적고, 파일에도 적어 둔다', async () => {
    const p = load();
    await p.pick('급여.xlsx', book([TITLE, HEAD, line('김보기', 2800000, 0), line('이하늘', 2500000, 0), line('박구름', 2400000, 0)]));
    const each = await p.take('join');
    expect(count(each.bytes)).toBe(3);
    expect(new TextDecoder('latin1').decode(each.bytes)).toContain('/ViewerPreferences<</Duplex/Simplex>>');
    expect(p.text()).toContain('종이 3장입니다. 양면 인쇄를 끄고 뽑으세요.');
    await p.press('two');
    expect(count((await p.take('join')).bytes)).toBe(2);
    expect(p.text()).toContain('종이 2장입니다. 양면 인쇄를 끄고 뽑으세요.');
  }, 20000);
});
