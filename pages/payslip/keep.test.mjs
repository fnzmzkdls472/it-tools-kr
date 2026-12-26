// @vitest-environment node
// 손님에게 한 약속: 직원의 이름, 금액, 시간, 주민등록번호는 이 브라우저에 남지 않고, 다른 분이나 다른 회사의 명세서에 찍히지 않는다
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { make } from '../check/make.mjs';
import { openZip } from '../check/zip.js';
import { HEAD, LEDGER, PEOPLE, TITLE, after, before, book, line, load } from './stage.mjs';

beforeAll(before);
afterEach(after);

const month = (firm, no, ...rows) => [[`${firm} ${no === 1 ? 2027 : 2026}년 ${no}월 급여대장`, '', '', `지급일: ${no === 1 ? '2027-01' : `2026-${no}`}-31`], HEAD, ...rows];
const JANUARY = book(month('별빛상사', 1, line('김보기', 2900000, 144000), line('이하늘', 2600000, 90000)), '1월');
const kept = p => JSON.parse(p.kept() ?? '{}');

describe('글로 적은 계산방법', () => {
  it('직원 이름이나 시간, 금액이 든 글은 남기지 않고, 다음 달 명세서에 찍지 않는다', async () => {
    const p = load();
    await p.pick('12월.xlsx', LEDGER);
    await p.press('how|연장수당');
    for (const text of ['김보기 님은 총매출의 3%', '보기가 대신 나온 날의 수당', '두 시간 × 통상시급', '토요일 8시간 × 13,333원', '12월분']) {
      await p.type('text|연장수당', text);
      expect([text, kept(p).items.연장수당]).toEqual([text, { how: 'text' }]);
    }
    await p.pick('1월.xlsx', JANUARY);
    await p.show('김보기 님의 2027년 1월');
    expect([p.by('text|연장수당').value, p.text().includes('비어 있는 것: 연장수당 계산방법')]).toEqual(['', true]);
  });
  it('한 분의 칸에 적은 것은 남기지 않는다', async () => {
    const p = load({ kept: JSON.stringify({ firm: '', kinds: {}, items: { 연장수당: { how: 'text' } } }) });
    await p.pick('12월.xlsx', LEDGER);
    await p.type('연장수당|0|text', '회사 규정에 따름');
    await p.until(() => p.drawn().includes('회사 규정에 따름'));
    await p.type('firm', '별빛상사 본점');
    expect(kept(p).items).toEqual({ 연장수당: { how: 'text' } });
  });
  it('앞서 남아 있던 글도 쪽을 열 때 거르고, 대장에 있는 분의 이름이 들었으면 대장을 읽을 때 지운다', async () => {
    const items = { 연장수당: { how: 'text', text: '김보기 님 10시간 × 12,000원' }, 식대: { varies: true, how: 'text', text: '박구름 대신 나온 날의 밥값' }, 기본급: { varies: true, how: 'text', text: '일한 날만큼 나누어 셈함' } };
    const p = load({ kept: JSON.stringify({ firm: '', kinds: {}, items }) });
    expect(p.kept()).not.toMatch(/김보기|10시간|12,000/);
    await p.pick('12월.xlsx', LEDGER);
    expect(p.kept()).not.toContain('박구름');
    expect(['text|연장수당', 'text|식대', 'text|기본급'].map(x => p.by(x).value)).toEqual(['', '', '일한 날만큼 나누어 셈함']);
  });
  it('모두에게 적는 칸에 직원 이름이 들었거나, 금액이 다른데 숫자가 들었으면 알린다', async () => {
    const p = load();
    await p.pick('12월.xlsx', LEDGER);
    await p.press('how|연장수당');
    await p.type('text|연장수당', '김보기 님 토요일 근무');
    expect(p.text()).toContain('직원 이름이 든 글이 2명 모두의 명세서에 찍힙니다. 한 분의 것이면 아래에서 그분 칸에만 적어 주세요.');
    await p.type('text|연장수당', '8시간 × 13,333원 × 1.5');
    expect(p.text()).toContain('금액이 다른 분에게도 이 글이 똑같이 찍힙니다. 분마다 숫자가 다르면 아래에서 그분 칸에 적어 주세요.');
    await p.type('text|연장수당', '연장 시간 × 통상시급 × 1.5');
    expect(p.text()).not.toMatch(/모두의 명세서에 찍힙니다|똑같이 찍힙니다/);
  });
  it('직원 이름이 든 칸에서 전에 고른 것도 대장을 넣을 때 지운다', async () => {
    const old = { firm: '', from: '별빛상사', kinds: { '|김보기대타수당': { kind: 'skip', key: '' }, '|기타': { kind: 'cut', key: 'other' } }, items: { '김보기 대타수당': { varies: true }, '식대': { varies: false } } };
    const p = load({ kept: JSON.stringify(old) });
    await p.pick('급여.xlsx', book([TITLE, ['성명', '기본급', '김보기 대타수당', '지급합계', '국민연금', '실지급액'], ['김보기', 2800000, 80000, 2880000, 133000, 2747000], ['이하늘', 2500000, 50000, 2550000, 118750, 2431250]]));
    expect([p.kept().includes('김보기'), Object.keys(JSON.parse(p.kept()).kinds), Object.keys(JSON.parse(p.kept()).items)]).toEqual([false, ['|기타'], ['식대']]);
    expect(p.text()).toContain('지급액 계5,430,000원'); // 지운 뜻으로 읽은 것이 남아 있지 않다
  });
});

describe('주민등록번호', () => {
  const TOLD = '주민등록번호는 명세서에 찍지 않습니다.';
  it('구별할 말에 적으면 지우고, 무엇을 적으면 되는지 말한다. 그림에도 파일 이름에도 나오지 않는다', async () => {
    const p = load();
    await p.pick('급여.xlsx', book([TITLE, HEAD, line('송아리', 2800000, 0), line('송아리', 1200000, 0), PEOPLE[2]]));
    await p.type('mark0', '900101-1234567');
    expect([p.by('mark0').value, p.text().includes(`${TOLD} 생년월일이나 사번을 적어 주세요.`), p.text().includes('만들 분 1명')]).toEqual(['', true, true]);
    await p.type('mark0', '평일 9001011234567');
    await p.type('mark1', '주말');
    expect([p.by('mark0').value, p.text().includes(TOLD), p.text().includes('만들 분 3명')]).toEqual(['평일', false, true]);
    expect(Array.from(openZip((await p.take('each')).bytes).keys())[0]).toBe('2026년 12월 임금명세서 송아리 평일.pdf');
    expect(`${p.drawn()} ${p.text()} ${p.kept()}`).not.toMatch(/900101|1234567/);
  }, 20000);
  it('회사 이름, 아래에 적을 말, 계산방법에 적어도 마찬가지다', async () => {
    const p = load();
    await p.pick('급여.xlsx', LEDGER);
    await p.press('how|연장수당');
    for (const [key, text, left] of [['firm', '별빛상사 900101-1234567', '별빛상사'], ['note', '900101-1234567', ''], ['text|연장수당', '900101-1234567', ''], ['연장수당|0|text', '900101 - 1234567', '']]) {
      await p.type(key, text);
      expect([key, p.by(key).value, p.text().includes(TOLD)]).toEqual([key, left, true]);
    }
    await p.type('note', '궁금한 것은 010-0000-0000');
    expect([p.by('note').value, p.text().includes(TOLD)]).toEqual(['궁금한 것은 010-0000-0000', false]);
    expect(`${p.drawn()} ${p.kept()}`).not.toMatch(/900101|1234567/);
  });
  it('읽은 칸 보기의 첫 값에도, 넣은 파일의 이름에도 보이지 않는다', async () => {
    const p = load();
    await p.pick('급여 900101-1234567.xlsx', book([TITLE, ['사번', '성명', '비고', '기본급', '국민연금', '실지급액'], ['900101-1234567', '김보기', '900101-1234567', 2800000, 133000, 2667000], ['920304-2345678', '이하늘', '', 2500000, 118750, 2381250]]));
    await p.press('cols');
    expect(p.text()).toContain('첫 분의 값');
    expect(`${p.text()} ${p.drawn()}`).not.toMatch(/1234567|2345678/);
  });
});

describe('다른 회사의 대장', () => {
  const CAFE = book(month('구름카페', 12, ...PEOPLE));
  it('앞 회사에서 고른 것도 적은 것도 쓰지 않고, 돌아오면 그 회사의 것을 쓴다', async () => {
    const p = load();
    await p.pick('별빛.xlsx', LEDGER);
    await p.type('by|연장수당', '1.5');
    await p.type('연장수당|0|n', '8');
    await p.type('payday', '2027-01-08');
    await p.type('note', '궁금한 것은 사무실로');
    await p.pick('구름.xlsx', CAFE);
    expect(['firm', 'payday', 'note', 'by|연장수당', '연장수당|0|n'].map(x => p.by(x).value)).toEqual(['구름카페', '2026-12-31', '', '', '']);
    await p.type('by|연장수당', '1');
    await p.pick('별빛 1월.xlsx', JANUARY);
    expect([p.by('firm').value, p.by('by|연장수당').value]).toEqual(['별빛상사', '1.5']);
  });
});

describe('달과 회사가 적혀 있지 않은 대장', () => {
  const BLANK = book([HEAD, ...PEOPLE], 'Sheet1');
  it('앞에서 적은 것을 말없이 쓰지 않는다. 같은 달의 것이라고 하면 그때 옮긴다', async () => {
    const p = load();
    await p.pick('표.xlsx', BLANK);
    await p.type('firm', '별빛상사');
    await p.type('month', '2026-12');
    await p.type('payday', '2026-12-31');
    await p.press('how|연장수당');
    await p.type('text|연장수당', '8시간 × 13,333원 × 1.5');
    await p.pick('표 (2).xlsx', BLANK);
    expect(['firm', 'month', 'payday', 'text|연장수당'].map(x => p.by(x).value)).toEqual(['', '', '', '']);
    expect(p.text()).toContain('몇 월분인지 적혀 있지 않은 대장이라 앞에서 적으신 것(회사 이름 ‘별빛상사’, 2026년 12월분, 준 날 12월 31일, 계산방법)을 옮기지 않았습니다.');
    await p.press('bring');
    expect(['firm', 'month', 'payday', 'text|연장수당'].map(x => p.by(x).value)).toEqual(['별빛상사', '2026-12', '2026-12-31', '8시간 × 13,333원 × 1.5']);
    expect([p.text().includes('지난번에 적으신 글입니다. 이번에도 맞는지 보아 주세요.'), p.by('bring')]).toEqual([true, undefined]);
  });
  it('회사 이름이 없으면 비워 두고, 전에 적은 이름을 알려 준다', async () => {
    const p = load({ kept: JSON.stringify({ firm: '구름카페', from: '', kinds: {}, items: {} }) });
    await p.pick('표.xlsx', book([['2026년 12월 급여대장'], HEAD, ...PEOPLE]));
    expect([p.by('firm').value, p.text().includes('대장에 회사 이름이 없어서 비워 두었습니다. 전에는 ‘구름카페’라고 적으셨습니다.')]).toEqual(['', true]);
    await p.press('firmof');
    expect([p.by('firm').value, p.by('firmof')]).toEqual(['구름카페', undefined]);
  });
  it('이름이 없는 대장에 전에 적은 이름을 써도, 그 이름이 어느 대장의 것이었는지 잊지 않는다', async () => {
    const p = load({ kept: JSON.stringify({ firm: '주식회사 하늘푸드', from: '별빛상사', kinds: {}, items: {} }) });
    await p.pick('표.xlsx', book([['2026년 12월 급여대장'], HEAD, ...PEOPLE]));
    await p.press('firmof');
    await p.pick('1월.xlsx', JANUARY);
    expect([p.by('firm').value, p.by('firmof')]).toEqual(['주식회사 하늘푸드', undefined]);
  });
});

describe('달을 바꾸어 볼 때', () => {
  it('적던 것은 달마다 따로 두고, 돌아오면 그대로 있다', async () => {
    const p = load();
    await p.pick('급여.xlsx', make({ '12월': { rows: [TITLE, HEAD, ...PEOPLE] }, '1월': { rows: month('별빛상사', 1, line('김보기', 2900000, 144000), line('이하늘', 2600000, 90000)) } }));
    await p.type('by|연장수당', '1.5');
    await p.type('연장수당|0|n', '6');
    await p.type('payday', '2027-02-08');
    await p.press('who1');
    await p.type('month', '2026-12');
    expect(['연장수당|0|n', 'payday'].map(x => p.by(x).value)).toEqual(['', '2026-12-31']);
    expect(p.text()).toContain('만들 분 3명');
    await p.type('연장수당|0|n', '8');
    await p.type('month', '2027-01');
    expect([...['연장수당|0|n', 'payday'].map(x => p.by(x).value), p.text().includes('만들 분 1명')]).toEqual(['6', '2027-02-08', true]);
    await p.type('month', '2026-12');
    expect(p.by('연장수당|0|n').value).toBe('8');
  });
});
