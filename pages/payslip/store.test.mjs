// 이 브라우저에 남기는 것은 회사 이름, 칸의 뜻, 항목마다 고른 것뿐이다
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clean, empty, forget, isOnce, load, save } from './store.js';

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
  it('끝없이 쌓이지 않는다', () => {
    const { items } = clean({ items: Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`항목${i}`, { varies: true }])) });
    expect([Object.keys(items).length, Object.keys(items).pop()]).toEqual([80, '항목299']);
  });
});
