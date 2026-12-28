// @vitest-environment node
// 대장만 보고는 알 수 없는 것을 묻고, 고른 대로 만드는지. 이상한 날짜와 숨긴 칸을 알리는지
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { HANDED } from '../ask/rules.js';
import { make, open } from '../check/make.mjs';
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

describe('명세서에 넣지 않은 돈', () => {
  const head = ['성명', '기본급', '식대', '당직', '지급합계', '국민연금', '공제합계', '실지급액'];
  const row = (name, base, duty) => [name, base, 200000, duty, base + 200000, 133000, 133000, base + 67000];
  const DUTY = book([TITLE, head, row('김보기', 2800000, 80000), row('이하늘', 2500000, 40000)]);
  it('이름을 모르는 칸이 합계에 빠져 있으면 알리고, 준 돈이라고 하면 더한다. 다음 달에는 고른 대로 넣지 않은 칸을 알린다', async () => {
    const p = load();
    await p.pick('급여.xlsx', DUTY);
    expect(p.text()).toContain('‘당직’ 칸은 대장의 합계에 들어 있지 않아 명세서에 넣지 않았습니다. 준 돈이나 뺀 돈이면 칸의 뜻을 골라 주세요. 읽은 칸 보기');
    await p.press('tocols');
    await p.type('col|당직', 'earn');
    await p.show('김보기 님의 2026년 12월 임금명세서. 지급액 계 3,080,000원, 공제액 계 133,000원, 실지급액 2,947,000원');
    expect(p.text()).toContain('대장의 합계에 들어 있지 않은 ‘당직’ 120,000원을 더했습니다.');
    await p.type('col|당직', 'skip');
    expect(p.text()).not.toContain('명세서에 넣지 않은 칸');
    await p.pick('다시.xlsx', DUTY);
    expect(p.text()).toContain('지난번에 고르신 대로 명세서에 넣지 않은 칸: ‘당직’.');
  });
  it('합계가 없는 대장을 지난번에 고른 뜻으로 읽었으면 알린다', async () => {
    const p = load({ kept: JSON.stringify({ firm: '', kinds: { '|기타': { kind: 'cut', key: 'other' } }, items: {} }) });
    await p.pick('급여.xlsx', book([TITLE, ['성명', '기본급', '기타', '국민연금'], ['김보기', 2800000, 30000, 133000], ['이하늘', 2500000, 20000, 118750]]));
    expect(p.text()).toContain('지난번에 고르신 대로 읽은 칸: ‘기타’(뺀 돈). 합계가 없는 대장이라 맞춰 볼 수 없으니, 이번에도 맞는지 보아 주세요.');
    await p.show('김보기 님의 2026년 12월 임금명세서. 지급액 계 2,800,000원, 공제액 계 163,000원');
  });
  it('실지급액에 경비를 더해 통장에 넣었으면 명세서와 다르게 보인다고 알린다', async () => {
    const p = load();
    await p.pick('급여.xlsx', book([TITLE, [...HEAD, '경비정산', '총입금액'], [...PEOPLE[0], 45000, 3072000], [...PEOPLE[1], 0, 2657000]]));
    expect(p.text()).toContain('‘총입금액’은 실지급액에 ‘경비정산’을 더한 돈입니다. 명세서에는 실지급액만 적으니, 통장에 넣으신 돈과 다르게 보일 수 있습니다.');
  });
});

describe('무료 급여대장 엑셀', () => {
  const more = { '적는 곳': { rows: [['이름']] }, '명세서': { rows: [['임금명세서']] }, '모두 인쇄': { rows: [['모두 인쇄']] } };
  it('적은 것이 없는 달로 골라져 있으면 그 시트에 적힌 까닭과 할 일을 말한다', async () => {
    const p = load();
    const ours = why => make({ ...more, 급여대장: { rows: [[7, '', why], ['2027년 7월 급여대장', '', '', '', '구름카페'], ['', '이름', '기본급', '국민연금', '실지급액'], ['모두 더하면', '', 0, 0, 0]] } });
    await p.pick('급여.xlsx', ours('7월에 적은 줄이 없습니다. \'적는 곳\'에 이름과 숫자를 적으면 여기에 나옵니다.'));
    expect([p.title(), p.said()]).toEqual(['‘급여대장’ 시트에 직원이 없습니다', '‘급여대장’ 시트에 직원이 없습니다. 아래를 보아 주세요.']);
    expect(p.text()).toContain('그 시트에 이렇게 적혀 있습니다: 7월에 적은 줄이 없습니다.');
    expect(p.text()).toContain('‘급여대장’ 시트의 왼쪽 위 노란 칸에서 달을 고르고, 저장한 다음 다시 넣어 주세요.');
    await p.pick('급여.xlsx', ours('7월에 고칠 줄이 1개 있어서 그 사람은 빠졌습니다. \'적는 곳\'을 봐 주세요.'));
    expect([p.text().includes('‘적는 곳’ 시트에서 그 줄을 고치고, 저장한 다음 다시 넣어 주세요.'), p.text().includes('노란 칸')]).toEqual([true, false]);
  });
  it('나눠 드리는 빈 파일을 그대로 넣어도 제목을 고치라고 하지 않는다', async () => {
    const p = load();
    await p.pick('급여대장.xlsx', open('payroll-blank.xlsx'));
    expect([p.title(), p.text().includes('이름이 적힌 칸의 제목')]).toEqual(['‘급여대장’ 시트에 직원이 없습니다', false]);
  });
  it('메모를 적었으면 PDF에는 옮기지 않는다고 알린다. 다른 회사 대장의 비고는 말하지 않는다', async () => {
    const p = load();
    const rows = [TITLE, ['이름', '기본급', '국민연금', '실지급액', '메모'], ['김보기', 2800000, 133000, 2667000, ''], ['이하늘', 1200000, 57000, 1143000, '12월 18일에 들어옴']];
    await p.pick('급여.xlsx', make({ ...more, 급여대장: { rows } }));
    expect(p.text()).toContain('엑셀의 ‘메모’는 PDF에 옮기지 않습니다(이하늘). 모두에게 알릴 말이면 ‘명세서 아래에 적을 말’에, 한 분의 셈이면 그 항목을 눌러 ‘글로 적기’에 적어 주세요.');
    await p.pick('우리.xlsx', book(rows));
    expect(p.text()).not.toContain('메모');
  });
});

describe('신청 칸에 옮기는 글', () => {
  it('엑셀에서 숨긴 줄의 분은 화면에서처럼 세지 않는다', async () => {
    const p = load();
    await p.pick('급여.xlsx', make({ '12월': { rows: [TITLE, HEAD, ...PEOPLE], hidden: [4] } }));
    const link = p.all('a[href*="/custom"], a[href*="/ask"]', p.result).pop();
    link.addEventListener('click', event => event.preventDefault());
    link.click();
    p.handed = true;
    expect([p.title(), p.window.sessionStorage.getItem(HANDED).includes('직원 2명')]).toEqual(['12월 급여대장에서 2명을 읽었습니다', true]);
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
  it('시급이 없는 대장이면 월급을 209시간으로 나누어 셈해 보았다고 말하고, 시급이 있으면 시급으로 나누었다고 말한다', async () => {
    const p = load();
    const BYMONTH = '대장에 시급이 없어 월급을 209시간으로 나눈 값으로 셈해 보았습니다. 맞지 않으면 고쳐 적으세요.';
    const some = [['김보기', 2090000, 120000], ['이하늘', 2508000, 81000]]; // 8시간 × 10,000원 × 1.5, 4.5시간 × 12,000원 × 1.5
    await p.pick('급여.xlsx', book([TITLE, ['성명', '기본급', '연장수당', '지급합계', '국민연금', '실지급액'], ...some.map(([name, base, over]) => [name, base, over, base + over, 100000, base + over - 100000])]));
    await p.type('by|연장수당', '1.5');
    expect([p.by('연장수당|0|n').value, p.by('연장수당|1|n').value, p.text().includes(BYMONTH), p.text().includes('금액을 시급으로 나누어')]).toEqual(['8', '4.5', true, false]);
    await p.pick('급여 시급.xlsx', book([TITLE, ['성명', '시급', '기본급', '연장수당', '지급합계', '국민연금', '실지급액'], ...some.map(([name, base, over]) => [name, base / 209, base, over, base + over, 100000, base + over - 100000])]));
    expect([p.text().includes(BYMONTH), p.text().includes('2명 것은 금액을 시급으로 나누어 몇 시간인지 적어 두었습니다. 맞는지 보아 주세요.')]).toEqual([false, true]);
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
