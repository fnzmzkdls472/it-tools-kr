// 고친 대장이나 다음 달 대장을 넣었을 때, 앞에서 적은 것 가운데 무엇을 옮기고 무엇을 옮기지 않는지
import { describe, expect, it } from 'vitest';
import { byName, byRow, carried, kinOf, renumber } from './carry.js';

const person = (i, name, more = {}) => ({ i, name, table: 0, at: i + 2, id: '', birth: '', hidden: false, earn: [{ label: '연장수당', won: 160000 }], ...more });
const pack = (people, more = {}) => ({ month: '2026-12', bonus: false, firm: '별빛상사', payday: '2026-12-31', people, ...more });
const wrote = (people, more = {}) => ({ ...pack(people), typed: {}, marks: {}, left: new Set(), forced: new Set(), given: new Map(), head: {}, items: {}, ...more });
const paid = won => ({ earn: [{ label: '연장수당', won }] });
const [KIM, LEE, PARK] = [person(0, '김보기'), person(1, '이하늘'), person(2, '박구름')];

describe('앞의 대장과 이 대장이 같은 것인지', () => {
  const old = wrote([KIM, LEE, PARK]);
  const kin = (people, more, isEdit) => kinOf(old, pack(people, more), isEdit);
  it('같은 회사의 같은 달 것이고 사람이 거의 같아야 고친 대장이다', () => {
    expect(kin([KIM, LEE, person(2, '최나무')])).toBe('same');
    expect([kin([KIM, LEE, PARK], { month: '2027-01' }), kin([KIM, LEE, PARK], { firm: '구름카페' }), kin([KIM, LEE, PARK], { bonus: true }), kin([KIM, person(1, '강새봄'), person(2, '윤가을')])]).toEqual(['', '', '', '']);
  });
  it('회사 이름을 모르면 거의 모두 같은 분이어야 한다', () => {
    expect([kin([KIM, LEE, PARK], { firm: '' }), kin([KIM, LEE, ...['강새봄', '윤가을', '장겨울'].map((x, i) => person(i + 2, x))], { firm: '' })]).toEqual(['same', '']);
  });
  it('달이 적혀 있지 않으면 다음 달 것일 수도 있다. 붙여 넣은 표를 고친 것이면 같은 것이다', () => {
    const blank = wrote([KIM, LEE, PARK], { month: '' });
    expect([kinOf(blank, pack([KIM, LEE, PARK], { month: '' })), kinOf(blank, pack([KIM, LEE, PARK], { month: '' }), true)]).toEqual(['maybe', 'same']);
  });
});

describe('같은 분을 찾기', () => {
  it('사번과 이름, 생년월일과 이름, 한 분뿐인 이름 차례로 잇는다', () => {
    const old = [person(0, '송아리', { id: '11' }), person(1, '송아리', { id: '12' }), person(2, '이하늘', { birth: '1992-03-04' }), person(3, '이하늘', { birth: '1990-01-05' }), person(4, '박구름')];
    const now = [person(0, '박구름'), person(1, '이하늘', { birth: '1990-01-05' }), person(2, '송아리', { id: '12' }), person(3, '송아리', { id: '11' })];
    expect(Array.from(byName(old, now))).toEqual([[0, 3], [1, 2], [3, 1], [4, 0]]);
  });
  it('사번 칸이 줄 번호이면 번호만 같은 다른 분을 잇지 않는다. 구별되지 않는 두 분도 잇지 않는다', () => {
    expect(Array.from(byName([person(0, '김보기', { id: '1' })], [person(0, '이하늘', { id: '1' })]))).toEqual([]);
    expect(Array.from(byName([person(0, '송아리'), person(1, '송아리')], [person(0, '송아리'), person(1, '송아리')]))).toEqual([]);
  });
  it('같은 표를 다시 읽으면 줄로 잇고, 적은 것이 제 사람을 따라간다', () => {
    const now = [person(0, '이하늘', { at: 3 }), person(1, '박구름', { at: 4 })];
    const to = byRow([KIM, LEE, PARK], now);
    const moved = renumber({ typed: { '연장|야간|1|n': 4, '연장수당|0|n': 8 }, marks: { 2: '주말' }, left: new Set([0, 2]), forced: new Set([1]), given: new Map([[1, { word: '보냄' }]]) }, to);
    expect(moved).toEqual({ typed: { '연장|야간|0|n': 4 }, marks: { 1: '주말' }, left: new Set([1]), forced: new Set([0]), given: new Map([[0, { word: '보냄' }]]) });
  });
});

describe('고친 대장에 옮기는 것', () => {
  it('금액이 그대로인 분의 시간만 옮긴다', () => {
    const old = wrote([KIM, LEE], { typed: { '연장수당|0|n': 8, '연장수당|1|n': 4.5 } });
    expect(carried(old, pack([KIM, { ...LEE, ...paid(180000) }]), true).typed).toEqual({ '연장수당|0|n': 8 });
  });
  it('모두에게 적은 글에 숫자가 있으면 그 항목의 금액이 모두 그대로일 때만 옮긴다', () => {
    const old = wrote([KIM, LEE], { items: { 연장수당: { how: 'text', text: '16시간 × 6,667원 × 1.5' }, 인센티브: { how: 'text', text: '총매출의 3%' } } });
    const textOf = (people, isSure = true) => Object.values(carried(old, pack(people), isSure).items).map(x => x.text);
    expect(textOf([KIM, LEE])).toEqual(['16시간 × 6,667원 × 1.5', '총매출의 3%']);
    expect(textOf([KIM, { ...LEE, ...paid(180000) }])).toEqual([undefined, '총매출의 3%']);
    expect(textOf([KIM, LEE, PARK])).toEqual([undefined, '총매출의 3%']); // 새로 온 분에게는 적은 적이 없다
    expect(textOf([KIM, LEE], false)).toEqual([undefined, '총매출의 3%']); // 다음 달 것일 수도 있다
  });
  it('뺀 분은 그대로 빼 둔다. 새로 숨긴 줄의 분은 빼고, 다시 보이게 한 줄의 분은 넣는다', () => {
    const [hidden, shown] = [person(3, '최나무', { hidden: true }), person(3, '최나무')];
    const old = wrote([KIM, LEE, PARK, hidden], { left: new Set([1, 3]) });
    expect(carried(old, pack([{ ...LEE, i: 0 }, { ...KIM, i: 1 }, { ...PARK, hidden: true }, shown]), true).left).toEqual(new Set([0, 2]));
    expect(carried({ ...old, left: new Set() }, pack([KIM, LEE, PARK, hidden]), true).left).toEqual(new Set()); // 숨긴 줄의 분도 손님이 넣은 것은 그대로 넣는다
  });
  it('뺀 분의 이름이 바뀌었거나 이름이 같은 분이 둘이면 누구인지 모른다고 알린다', () => {
    const lost = (old, people) => carried(wrote(old, { left: new Set([2]) }), pack(people), true).lost;
    expect(lost([KIM, LEE, PARK], [KIM, LEE, person(2, '정바다')])).toEqual(['박구름']);
    expect(lost([KIM, LEE, PARK], [KIM, person(1, '박구름'), person(2, '박구름')])).toEqual(['박구름']);
    expect(lost([KIM, LEE, PARK], [KIM, LEE])).toEqual([]); // 대장에서도 뺐다
    expect(lost([KIM, LEE, PARK], [KIM, PARK, person(2, '정바다')])).toEqual([]);
  });
  it('고쳐 적은 회사 이름과 준 날은 대장에 적힌 것이 그대로일 때만 쓴다', () => {
    const old = wrote([KIM, LEE], { head: { firm: '별빛상사 본점', payday: '2027-01-08', note: '궁금한 것은 사무실로' } });
    expect(carried(old, pack([KIM, LEE]), true).head).toMatchObject({ firm: '별빛상사 본점', payday: '2027-01-08', note: '궁금한 것은 사무실로' });
    expect(carried(old, pack([KIM, LEE], { firm: '별빛상사 2호점', payday: '2027-01-10' }), true).head).toMatchObject({ firm: undefined, payday: undefined });
    expect(carried(old, pack([KIM, LEE]), false).head).toEqual({});
  });
});
