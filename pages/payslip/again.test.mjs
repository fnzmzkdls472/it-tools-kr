// @vitest-environment node
// 다음 달에, 다른 회사의 대장으로, 고친 대장으로 다시 왔을 때: 무엇이 남고 무엇이 남지 않는지
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { HANDED } from '../ask/rules.js';
import { make } from '../check/make.mjs';
import { HEAD, LEDGER, PEOPLE, TITLE, after, before, book, line, load, plain } from './stage.mjs';

beforeAll(before);
afterEach(after);

const month = (firm, no, ...rows) => [[`${firm} ${no === 1 ? 2027 : 2026}년 ${no}월 급여대장`, '', '', `지급일: ${no === 1 ? '2027-01' : `2026-${no}`}-31`], HEAD, ...rows];
const JANUARY = book(month('별빛상사', 1, line('김보기', 2900000, 144000), line('이하늘', 2600000, 0)), '1월');
const kept = p => JSON.parse(p.kept() ?? '{}');

describe('글로 적은 계산방법', () => {
  it('이번 달의 시간이나 금액이 든 글은 다음 달에 찍히지 않는다', async () => {
    const p = load();
    await p.pick('12월.xlsx', LEDGER);
    p.all('button', p.document.querySelector('.w-item')).find(x => x.textContent === '글로 적기').click();
    await p.type('text|연장수당', '16시간 × 12,000원 × 1.5');
    expect(p.text()).not.toContain('비어 있는 것');
    expect(p.kept()).not.toMatch(/16시간|12,000/);
    await p.pick('1월.xlsx', JANUARY);
    await p.show('김보기 님의 2027년 1월');
    expect(p.text()).toContain('비어 있는 것: 연장수당 계산방법');
    expect(p.by('text|연장수당').value).toBe('');
  });
  it('한 파일 안에서 달을 바꿀 때도 마찬가지다', async () => {
    const p = load({ kept: JSON.stringify({ firm: '', kinds: {}, items: { 연장수당: { how: 'text' } } }) });
    await p.pick('급여.xlsx', make({ '12월': { rows: [TITLE, HEAD, ...PEOPLE] }, '1월': { rows: month('별빛상사', 1, line('김보기', 2900000, 144000)) } }));
    await p.type('text|연장수당', '8시간 × 12,000원 × 1.5');
    expect(p.text()).not.toContain('비어 있는 것');
    await p.type('month', '2026-12');
    expect([p.title(), p.by('text|연장수당').value]).toEqual(['12월 급여대장에서 3명을 읽었습니다', '']);
  });
  it('달마다 같은 글은 남기고, 지난번에 적은 것이라고 알린다', async () => {
    const p = load({ kept: JSON.stringify({ firm: '', kinds: {}, items: { 연장수당: { how: 'text', text: '총매출의 3%' } } }) });
    await p.pick('급여.xlsx', LEDGER);
    expect([p.by('text|연장수당').value, p.text().includes('지난번에 적으신 글입니다. 이번에도 맞는지 보아 주세요.')]).toEqual(['총매출의 3%', true]);
    await p.type('text|연장수당', '총매출의 5%');
    await p.press('who2');
    expect([kept(p).items.연장수당.text, p.text().includes('지난번에 적으신 글입니다.')]).toEqual(['총매출의 5%', false]);
  });
});

describe('회사 이름', () => {
  const OTHER = book(month('구름카페', 12, ...PEOPLE));
  it('고쳐 적은 이름은 그 회사의 대장에만 쓰고, 다른 회사의 대장에는 그 대장의 이름을 쓴다', async () => {
    const p = load();
    await p.pick('급여.xlsx', LEDGER);
    await p.type('firm', '별빛상사 본점');
    await p.pick('1월.xlsx', JANUARY);
    expect([p.by('firm').value, p.by('firmof')]).toEqual(['별빛상사 본점', undefined]);
    await p.pick('구름.xlsx', OTHER);
    expect(p.by('firm').value).toBe('구름카페');
    expect(p.text()).toContain('전에는 ‘별빛상사 본점’이라고 적으셨습니다.');
    await p.press('firmof');
    expect([p.by('firm').value, kept(p).from]).toEqual(['별빛상사 본점', '구름카페']);
  });
  it('제목이 빈 칸의 답과, 직원 이름이 든 칸의 답은 남기지 않는다', async () => {
    const p = load();
    await p.pick('급여.xlsx', book([TITLE, ['성명', '기본급', '', '지급합계', '국민연금', '실지급액'], ['김보기', 2800000, 80000, 2880000, 133000, 2747000], ['이하늘', 2500000, 50000, 2550000, 118750, 2431250]]));
    p.document.querySelector('.w-name input').value = '위험수당';
    p.document.querySelector('.w-name button').click();
    await p.until(() => p.by('chip위험수당'));
    await p.type('firm', '별빛상사 본점');
    expect(kept(p).kinds).toEqual({});
    await p.press('cols');
    const blank = p.keys().find(x => x.startsWith('col') && x !== 'cols' && !x.includes('기본급') && p.by(x).value.startsWith('earn') && !/국민|합계|실지급/.test(x));
    expect(blank).toBeTruthy();
    expect(p.kept()).not.toMatch(/위험수당/);
  });
  it('직원 이름이 든 항목에서 고른 것도 남기지 않는다', async () => {
    const p = load();
    await p.pick('급여.xlsx', book([TITLE, ['성명', '기본급', '김보기 대타수당', '지급합계', '국민연금', '실지급액'], ['김보기', 2800000, 80000, 2880000, 133000, 2747000], ['이하늘', 2500000, 50000, 2550000, 118750, 2431250]]));
    await p.press('chip김보기 대타수당');
    await p.type('firm', '별빛상사 본점');
    expect(p.kept()).not.toMatch(/김보기/);
  });
});

describe('이름 옆에 적은 말', () => {
  it('이름이 같은 분을 대장에 (A), (B)로 갈라 적었으면 그 말로 구별한다', async () => {
    const p = load();
    await p.pick('급여.xlsx', book([TITLE, HEAD, line('송아리(A)', 2800000, 0), line('송아리(B)', 1200000, 0), PEOPLE[2]]));
    expect(p.text()).toContain('대장의 이름 옆에 적힌 말로 구별해 두었습니다. 다르게 적으시려면 고쳐 주세요.');
    expect([p.by('mark0').value, p.by('mark1').value, p.text().includes('만들 분 3명')]).toEqual(['A', 'B', true]);
    await p.type('mark1', '');
    expect(p.text()).toContain('만들 분 2명'); // 말을 지운 분의 것만 만들지 않는다
  });
});

describe('대장을 고쳐서 다시 넣을 때', () => {
  const typed = async (p) => {
    await p.type('by|연장수당', '1.5');
    await p.type('연장수당|0|n', '8');
    await p.type('연장수당|1|n', '4.5');
    await p.type('payday', '2027-01-08');
    await p.type('note', '궁금한 것은 사무실로');
  };
  it('금액이 그대로인 분에게 적은 것은 옮기고, 금액이 달라진 분의 것은 비운다', async () => {
    const p = load();
    await p.pick('급여.xlsx', LEDGER);
    await typed(p);
    await p.press('who2');
    await p.pick('급여 고침.xlsx', book([TITLE, HEAD, line('최나무', 2300000, 0), PEOPLE[0], line('이하늘', 2500000, 180000), PEOPLE[2]]));
    expect(p.title()).toBe('12월 급여대장에서 4명을 읽었습니다');
    expect(p.said()).toBe('읽었습니다. 앞에서 적으신 것은 금액이 그대로인 분의 것만 옮겼습니다.');
    expect(['연장수당|1|n', '연장수당|2|n', 'payday', 'note'].map(x => p.by(x).value)).toEqual(['8', '', '2027-01-08', '궁금한 것은 사무실로']);
    expect([p.by('who3').getAttribute('aria-pressed') ?? p.by('who3').checked, p.text().includes('만들 분 3명')]).toEqual([false, true]);
    expect(p.text()).toContain('앞에서 빼신 대로 빼 둔 분: 박구름. 아래에서 넣으실 수 있습니다.');
    await p.press('who3');
    expect(p.text()).not.toContain('앞에서 빼신 대로');
  });
  it('뺀 분은 금액이나 차례가 바뀌어도 빼 두고, 숨긴 줄의 분은 넣으신 대로 둔다', async () => {
    const p = load();
    const rows = [...PEOPLE, line('최나무', 2300000, 0)];
    await p.pick('급여.xlsx', make({ '12월': { rows: [TITLE, HEAD, ...rows], hidden: [6] } }));
    expect(p.text()).toContain('엑셀에서 숨긴 줄에 있어서 빼 둔 분: 최나무.');
    await p.press('who0');
    await p.press('who3');
    await p.pick('급여 고침.xlsx', make({ '12월': { rows: [TITLE, HEAD, rows[1], rows[3], line('김보기', 2900000, 160000), rows[2]], hidden: [4] } }));
    expect(['who0', 'who1', 'who2', 'who3'].map(x => p.by(x).checked)).toEqual([true, true, false, true]);
  });
  it('뺀 분의 이름을 고쳐 적은 대장이면 말없이 넣지 않고 알린다', async () => {
    const p = load();
    await p.pick('급여.xlsx', LEDGER);
    await p.press('who2');
    await p.pick('급여 고침.xlsx', book([TITLE, HEAD, PEOPLE[0], PEOPLE[1], line('정바다', 2700000, 0)]));
    expect(p.text()).toContain('앞에서 빼신 분 가운데 이 대장의 누구인지 알 수 없는 분이 있습니다: 박구름. 이 대장에도 있으면 아래에서 다시 빼 주세요.');
    await p.press('who2');
    expect([p.text().includes('누구인지 알 수 없는'), p.text().includes('만들 분 2명')]).toEqual([false, true]);
  });
  it('다른 달이나 다른 회사 사람들의 대장이면 처음부터 시작한다', async () => {
    const p = load();
    await p.pick('급여.xlsx', LEDGER);
    await typed(p);
    await p.pick('1월.xlsx', JANUARY);
    expect([p.by('연장수당|0|n').value, p.by('note').value, p.said()]).toEqual(['', '', '읽었습니다. 아래에 적었습니다.']);
    await p.pick('다른 곳.xlsx', book([TITLE, HEAD, line('강새봄', 2800000, 160000), line('윤가을', 2500000, 90000), PEOPLE[2]]));
    expect([p.by('연장수당|0|n').value, p.by('note').value]).toEqual(['', '']);
  });
  it('칸의 뜻을 바꾸어 사람이 줄어도 적은 것은 제 사람을 따라간다', async () => {
    const p = load();
    const row = (name, base, over, bonus) => [name, base, over, bonus, base + over, 100000, base + over - 100000];
    await p.pick('급여.xlsx', book([TITLE, ['성명', '기본급', '연장수당', '상여금', '지급합계', '국민연금', '실지급액'], row('김보기', 2800000, 160000, 300000), row('이하늘', 2500000, 90000, 0)]));
    await p.type('by|연장수당', '1.5');
    await p.type('연장수당|1|n', '4.5');
    await p.press(p.keys().find(x => x.startsWith('skip')));
    expect(p.by('연장수당|1|n').value).toBe('4.5');
  });
});

describe('그 달의 시트가 둘일 때', () => {
  it('몇 월분을 바꾸어 간 달에도 어느 시트로 만들지 묻는다', async () => {
    const p = load();
    const more = [TITLE, HEAD, line('김보기', 2850000, 160000), ...PEOPLE.slice(1)];
    await p.pick('급여.xlsx', make({ '12월': { rows: [TITLE, HEAD, ...PEOPLE] }, '12월 (2)': { rows: more }, '1월': { rows: month('별빛상사', 1, line('김보기', 2900000, 0)) } }));
    expect(p.text()).not.toContain('어느 것으로 만들까요?');
    await p.type('month', '2026-12');
    expect(p.text()).toContain('어느 것으로 만들까요?');
    expect(p.by('each')).toBeUndefined();
    await p.press(p.keys().find(x => x.startsWith('rival')));
    expect(p.text()).not.toContain('어느 것으로 만들까요?');
  });
});

describe('본보기', () => {
  it('본보기를 보다가 맡기는 단추를 눌러도 본보기의 사람 수를 넘기지 않는다', async () => {
    const p = load();
    await p.sample();
    const link = p.all('a[href*="/custom"], a[href*="/ask"]', p.result).pop();
    link.addEventListener('click', event => event.preventDefault());
    link.click();
    expect([plain(link.textContent).length > 0, p.window.sessionStorage.getItem(HANDED)]).toEqual([true, null]);
  });
});
