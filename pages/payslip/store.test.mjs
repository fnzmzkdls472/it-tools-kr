// 이 브라우저에 남기는 것은 회사 이름, 칸의 뜻, 항목마다 고른 것뿐이다. 직원의 이름, 금액, 시간, 주민등록번호는 남지 않는다
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clean, empty, finder, forget, isLasting, isOnce, isOther, load, save, turnTo } from './store.js';

const KEY = 'too-liz.payslip';
beforeEach(() => localStorage.clear());

describe('남겨 두는 것', () => {
  it('적은 그대로 돌려준다', () => {
    const data = { firm: '별빛상사 본점', from: '별빛상사', kinds: { '|기타': { kind: 'cut', key: 'other' }, '|': { called: '위험수당' } }, items: { 연장수당: { varies: true, how: 'hours', by: 1.5, unit: '시간' }, 인센티브: { how: 'text', text: '총매출의 3%' } } };
    save(data);
    expect(load()).toEqual(data);
    forget();
    expect([localStorage.length, load()]).toEqual([0, empty()]);
  });
  it('정한 것 말고는 버린다', () => {
    expect(clean({ firm: 3, people: ['김보기'], typed: { a: 1 }, head: { note: '글' }, kinds: { a: { kind: 'cut', won: 5000 }, b: 'x', c: {} }, items: { 연장수당: { by: 3, n: 16, how: 'auto', text: 5 }, 식대: { varies: false, won: 200000 } } }))
      .toEqual({ firm: '', from: '', kinds: { a: { kind: 'cut' } }, items: { 식대: { varies: false } } });
  });
  it.each([undefined, null, 1, 'x', [], { kinds: [] }, { items: null }])('깨진 것이 들어 있어도 빈 것으로 시작한다: %j', data => expect(clean(data)).toEqual(empty()));
  it('글이 깨졌거나 저장이 막혀도 멈추지 않는다', () => {
    localStorage.setItem(KEY, '{"firm":');
    expect(load()).toEqual(empty());
    const stop = () => {
      throw new Error('막힘');
    };
    vi.stubGlobal('localStorage', { getItem: stop, setItem: stop, removeItem: stop });
    expect(load()).toEqual(empty());
    expect(() => [save(empty()), forget()]).not.toThrow();
    vi.unstubAllGlobals();
  });
  it('이번 달의 시간이나 금액이 든 글은 남기지 않는다. 달마다 같은 글은 남긴다', () => {
    const once = ['10시간 × 12,000원 × 1.5', '휴일 2일 근무', '판매 3건', '120,000', '12만 원', '3 시간분'];
    const always = ['총매출의 3%', '기본급 ÷ 209시간 × 1.5', '기본급 ÷ 209 × 연장 시간 × 1.5', '회사 규정에 따름', '시급의 1.5배'];
    expect([once.map(isOnce), always.map(isOnce)]).toEqual([once.map(() => true), always.map(() => false)]);
    const { items } = clean({ items: { 연장수당: { how: 'text', text: once[0] }, 인센티브: { how: 'text', text: always[0] } } });
    expect(items).toEqual({ 연장수당: { how: 'text' }, 인센티브: { how: 'text', text: '총매출의 3%' } });
  });
  it('사람 이름이나 주민등록번호, 금액이 든 칸에서 고른 것은 남기지 않는다', () => {
    const [kind, by] = [{ kind: 'earn', key: 'other' }, { how: 'hours', by: 1 }];
    const { kinds, items } = clean({ kinds: { '지급|이하늘님상여': kind, '|900101-1234567': kind, '|5,430,000': kind, '지급|2800000': kind, '지급|대타수당': kind, '공제|4대보험(3.3%)': kind }, items: { '이하늘 님 상여': by, '김씨 수당': by, '정근수당': by, '주민세': by } });
    expect([kinds, items].map(Object.keys)).toEqual([['지급|대타수당', '공제|4대보험(3.3%)'], ['정근수당', '주민세']]);
  });
  it('앞서 남은 이름과 시간, 주민등록번호는 읽을 때 바로 지운다', () => {
    const items = { 연장수당: { how: 'text', text: '김보기 님 10시간 × 12,000원' }, 당직수당: { how: 'text', text: '이하늘 씨 대신 나온 날' }, 인센티브: { how: 'text', text: '총매출의 3%' } };
    localStorage.setItem(KEY, JSON.stringify({ firm: '별빛상사 900101-1234567', from: '별빛상사', kinds: {}, items }));
    expect(load()).toEqual({ firm: '별빛상사', from: '별빛상사', kinds: {}, items: { 연장수당: { how: 'text' }, 당직수당: { how: 'text' }, 인센티브: { how: 'text', text: '총매출의 3%' } } });
    expect(localStorage.getItem(KEY)).not.toMatch(/김보기|이하늘|10시간|12,000|900101|1234567/);
  });
  it('끝없이 쌓이지 않는다', () => {
    const { items } = clean({ items: Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`항목${i}`, { varies: true }])) });
    expect([Object.keys(items).length, Object.keys(items).pop()]).toEqual([80, '항목299']);
  });
});

describe('계산방법을 적은 글을 남겨도 되는지', () => {
  const all = (list, test) => list.filter(x => !test(x));
  it('시간, 날짜, 금액은 숫자로 적든 글로 적든 그달에만 맞는다', () => {
    const once = ['8h × 1.5', '연장 16', '12 × 통상시급 × 1.5', '２０시간', '시급 × 2시간', '16 × 1.5배', '시급 × 2 × 1.5', '12/25', '12월분', '4:30', '기본급 ÷ 31', '기본급의 14/31', '이틀 × 하루 통상임금', '두 시간 × 통상시급', '열여섯 시간', '이십만 원', '셋째 주 토요일', '크리스마스에 나온 날', '반나절 × 2'];
    expect(all(once, isOnce)).toEqual([]);
  });
  it('비율이나 월급을 나누는 시간, 곱하는 값은 달마다 같다', () => {
    const always = ['기본급의 1/30', '기본급 × 1/30 × 쉰 날수', '남은 날수 × 하루 통상임금', '연장 시간 × 통상시급 × 1.5', '1.5 × 연장 시간 × 통상시급', '통상시급 × 2', '연장 1.5배, 휴일 2배', '판매 금액의 3.5 %', '한 시간 통상임금 × 연장 시간', '사장님이 정한 금액', '손님 수 × 정한 금액', '날씨 수당', '한 건마다 정한 금액'];
    expect(all(always, x => !isOnce(x) && isLasting(x))).toEqual([]);
  });
  it('누구의 것이라고 적은 글은 대장에 없는 분의 이름이어도 남기지 않는다', () => {
    expect(['김보기 님은 총매출의 3%', '김보기님 대신 나온 날수', '김씨 대신 나온 날', '이하늘 씨 몫', 'Mai님 몫', '이하늘에게 준 돈'].filter(x => isLasting(x))).toEqual([]);
  });
  it('대장에 있는 분의 이름은 성 없이 적어도, 띄어 적어도, 영어로 적어도 알아본다', () => {
    const isNamed = finder(['김보기', '이하늘', '선우노을', 'Nguyen Van Mai', '이솔', '송아리(A)']);
    expect(all(['김보기 대신 나온 날', '보기가 대신 나온 날', '하늘 대신', '김 보기 몫', '노을 씨 몫', 'nguyen 몫', '이솔이 나온 날', '몫(하늘)'], isNamed)).toEqual([]);
    expect(['하늘색 상품 매출의 3%', '총매출의 3%', '보기술 수당', '남은 날수 × 하루 통상임금', ''].filter(isNamed)).toEqual([]);
  });
});

describe('회사가 여럿일 때', () => {
  const picked = { ...empty(), firm: '별빛상사 본점', from: '별빛상사', items: { 연장수당: { how: 'hours', by: 1.5 } } };
  it('이름이 같은 회사인지 본다. 한쪽을 모르면 다르다고 하지 않는다', () => {
    const pairs = [['별빛상사', '별빛상사 본점'], ['(주)별빛', '주식회사 별빛'], ['', '구름카페'], ['별빛국밥', '구름카페']];
    expect(pairs.map(x => isOther(...x))).toEqual([false, false, false, true]);
  });
  it('고른 것을 회사마다 따로 두고, 돌아오면 그 회사의 것을 쓴다', () => {
    const cafe = turnTo(picked, '구름카페');
    expect(cafe).toEqual({ ...empty(), from: '구름카페', more: [picked] });
    save({ ...cafe, items: { 연장수당: { how: 'hours', by: 1 } } });
    expect(load().items.연장수당.by).toBe(1);
    expect(turnTo(load(), '별빛상사').items.연장수당.by).toBe(1.5);
    expect(turnTo(picked, '')).toBe(picked); // 회사 이름이 없는 대장에서는 바꾸지 않는다
  });
  it('다른 회사의 것도 다섯까지만 남기고, 고른 것이 없는 회사는 남기지 않는다', () => {
    const more = Array.from({ length: 9 }, (_, i) => ({ ...picked, firm: `별빛상사 ${i}호점`, people: ['김보기'] }));
    const data = clean({ ...empty(), more: [empty(), ...more] });
    expect([data.more.length, data.more[0], JSON.stringify(data).includes('김보기')]).toEqual([5, { ...picked, firm: '별빛상사 0호점' }, false]);
  });
});
