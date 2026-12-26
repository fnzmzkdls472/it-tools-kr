// 손님이 고르고 적은 것을 모아 명세서 한 장에 적을 것을 만든다
import { describe, expect, it } from 'vitest';
import { callOf, itemsOf, lacksOf, sayWork, slipOf, totalOf, twinsOf, unclear } from './desk.js';
import { packsOf } from './pay.js';

const HEAD = ['성명', '기본급', '연장수당', '식대', '지급합계', '국민연금', '공제합계', '실지급액'];
const line = (name, base, over, pension = 133000) => [name, base, over, 200000, base + over + 200000, pension, pension, base + over + 200000 - pension];
const read = (rows, head = HEAD) => packsOf([{ name: '12월', state: 'visible', hidden: [], merges: [], rows: [['2026년 12월 급여대장'], head, ...rows] }], { today: '2026-12-28' })[0].people;
const PAPER = { month: '2026-12', payday: '2026-12-31', firm: '별빛상사', kind: '', note: '', foot: true, example: false };
const people = read([line('김보기', 2800000, 160000), line('이하늘', 2500000, 90000), line('박구름', 2400000, 0)]);
const item = (list, label) => list.find(x => x.label === label);

describe('계산방법', () => {
  it('숫자가 대장에 없으면 비어 있다고 하고, 곱하는 값을 마음대로 고르지 않는다', () => {
    const over = item(itemsOf(people), '연장수당');
    expect(over).toMatchObject({ varies: true, how: 'hours', by: undefined, unit: '시간', count: 2, lacks: 2 });
    expect(over.rows.map(x => [x.person.name, x.way])).toEqual([['김보기', ''], ['이하늘', '']]);
    expect(item(itemsOf(people), '기본급')).toMatchObject({ varies: false, rows: [], lacks: 0 });
  });
  it('시간을 적고 곱하는 값을 고르면 말이 된다', () => {
    const list = itemsOf(people, { items: { 연장수당: { by: 1.5 } }, typed: { '연장수당|0|n': 8 } });
    expect(item(list, '연장수당').rows[0]).toMatchObject({ n: 8, rate: 13333, way: '8시간 × 13,333원 × 1.5' });
  });
  it('금액을 시급으로 나누어 딱 떨어지면 몇 시간인지 채우되, 짐작한 것이라고 표시한다', () => {
    const own = read([line('김보기', 2308000, 144000), line('이하늘', 2308000, 90000)]); // 통상임금 2,508,000원 = 209시간 × 12,000원
    const over = item(itemsOf(own, { items: { 연장수당: { by: 1.5 } } }), '연장수당');
    expect(over.rows.map(x => [x.way, x.guess])).toEqual([['8시간 × 12,000원 × 1.5', true], ['5시간 × 12,000원 × 1.5', true]]);
  });
  it('시급이 적힌 분에게는 월급으로 셈해 본 시급을 쓰지 않는다. 적힌 시급으로 맞지 않으면 다르다고 알린다', () => {
    const own = read([['김보기', 12, 12000, 2508000, 216000, 2724000, 133000, 2591000], ['이하늘', 8, 13000, 2299000, 132000, 2431000, 133000, 2298000]], ['성명', '연장시간', '통상시급', '기본급', '연장수당', '지급합계', '국민연금', '실지급액']); // 둘 다 월급을 209로 나눈 시급으로는 맞는다
    expect(item(itemsOf(own, { items: { 연장수당: { by: 1.5 } } }), '연장수당').rows).toMatchObject([{ way: '12시간 × 12,000원 × 1.5', basis: 'rate' }, { way: '', gap: { rate: 13000, made: 156000 } }]);
  });
  it('시급이 어디서 온 것인지 알려 준다: 대장, 월급으로 셈한 것, 금액을 시간으로 나눈 것', () => {
    const basis = (list, choices) => item(itemsOf(list, { items: { 연장수당: { by: 1.5 } }, ...choices }), '연장수당').rows.map(x => x.basis);
    const own = read([line('김보기', 2308000, 144000), line('이하늘', 2308000, 90000)]);
    expect([basis(own), basis(people, { typed: { '연장수당|0|n': 8 } })]).toEqual([['month', 'month'], ['won', undefined]]);
  });
  it('적힌 시간을 지우면 비운다', () => {
    const own = read([line('김보기', 2308000, 144000)]);
    const list = itemsOf(own, { items: { 연장수당: { by: 1.5 } }, typed: { '연장수당|0|n': null } });
    expect(item(list, '연장수당')).toMatchObject({ lacks: 1, rows: [{ way: '' }] });
  });
  it('글로 적는다. 한 사람 것은 따로 적을 수 있다', () => {
    const list = itemsOf(people, { items: { 연장수당: { how: 'text', text: '회사 규정에 따름' } }, typed: { '연장수당|1|text': '판매 3건 × 30,000원' } });
    expect(item(list, '연장수당').rows.map(x => x.way)).toEqual(['회사 규정에 따름', '판매 3건 × 30,000원']);
  });
  it('기본급을 글로 적을 때, 한 분 것만 적으면 나머지는 달마다 같은 것으로 본다', () => {
    const items = { 기본급: { varies: true, how: 'text' } };
    expect(item(itemsOf(people, { items }), '기본급')).toMatchObject({ lacks: 3, spare: 0 });
    const one = itemsOf(people, { items, typed: { '기본급|2|text': '2,400,000원 ÷ 31일 × 18일' } });
    expect(item(one, '기본급')).toMatchObject({ lacks: 0, spare: 2 });
    expect(lacksOf(people[0], PAPER, one)).not.toContain('기본급 계산방법');
    expect(item(itemsOf(people, { items: { 기본급: { varies: true, by: 1 } }, typed: { '기본급|2|n': 72 } }), '기본급')).toMatchObject({ lacks: 2, spare: 0 }); // 시급 알바의 것을 빠뜨렸으면 알린다
  });
  it('고정이라고 고르면 묻지 않고, 달라진다고 고르면 묻는다', () => {
    const list = itemsOf(people, { items: { 연장수당: { varies: false }, 식대: { varies: true } } });
    expect([item(list, '연장수당').lacks, item(list, '식대').lacks]).toEqual([0, 3]);
  });
  it('대장의 시간과 시급을 곱해 맞으면 저절로 채운다', () => {
    const own = read([['김보기', 16, 12000, 2508000, 288000, 2796000, 133000, 2663000], ['이하늘', 10, 12000, 2508000, 180000, 2688000, 133000, 2555000]], ['성명', '연장시간', '통상시급', '기본급', '연장근로수당', '지급합계', '국민연금', '실지급액']);
    expect(item(itemsOf(own), '연장근로수당')).toMatchObject({ how: 'auto', lacks: 0, rows: [{ way: '16시간 × 12,000원 × 1.5' }, { way: '10시간 × 12,000원 × 1.5' }] });
  });
});

describe('한 장에 적을 것', () => {
  it('항목, 합계, 계산방법', () => {
    const list = itemsOf(people, { items: { 연장수당: { by: 1.5 } }, typed: { '연장수당|0|n': 8 } });
    const slip = slipOf(people[0], PAPER, list, {});
    expect(slip).toMatchObject({ month: '2026-12', payday: '2026-12-31', firm: '별빛상사', earn: [['기본급', 2800000], ['연장수당', 160000], ['식대', 200000]], cut: [['국민연금', 133000]], gross: 3160000, cuts: 133000, net: 3027000, ways: [['연장수당', '8시간 × 13,333원 × 1.5', 160000]] });
    expect(slip.facts[0]).toEqual(['성명', '김보기']);
  });
  it('빈 계산방법은 종이에 적지 않고, 비어 있다고 알린다', () => {
    const list = itemsOf(people);
    const head = { ...PAPER, payday: '', month: '' };
    expect(slipOf(people[0], head, list, {}).ways).toEqual([]);
    expect(lacksOf(people[0], head, list)).toEqual(['몇 월분', '지급일', '연장수당 계산방법']);
    expect(lacksOf(people[2], PAPER, list)).toEqual([]);
  });
  it('끝수가 다르면 대장에 적힌 합계를, 억지로 만들 때는 더한 값을 적는다', () => {
    const [near, off] = read([['김보기', 2800000, 0, 200000, 3000000, 133000, 133000, 2867002], ['이하늘', 2500000, 0, 200000, 2750000, 133000, 133000, 2617000]]);
    expect([near.state, slipOf(near, PAPER, [], {}).net]).toEqual(['near', 2867002]);
    const slip = slipOf(off, PAPER, [], {});
    expect([off.state, slip.gross, slip.net]).toEqual(['off', 2700000, 2567000]);
  });
  it('합계는 대장에 적힌 값에 합계 밖의 항목을 더한 것이고, 맞지 않는 분은 항목을 더한 값이다', () => {
    // 지급액 계는 끝수가 1원 다르고, 공제액 계는 적혀 있지 않다. 실지급액에는 읽을 때 이미 더해져 있다
    const one = { state: 'near', listed: { gross: 3001, cuts: null, net: 3271 }, made: { gross: 3500, cuts: 230, net: 3270 }, earn: [{ won: 3000 }, { won: 500, beyond: true }], cut: [{ won: 200 }, { won: 30, beyond: true }] };
    expect(totalOf(one)).toEqual({ gross: 3501, cuts: 230, net: 3271 });
    expect(totalOf({ ...one, state: 'off' })).toEqual(one.made);
  });
  it('일한 날과 시간', () => {
    expect([sayWork({ key: 'days', label: '근무일수', n: 22 }), sayWork({ key: 'over', label: '연장시간', n: 12.5 })]).toEqual(['근무일수 22일', '연장 12.5시간']);
  });
});

describe('이름이 같은 사람', () => {
  const same = read([line('송아리', 2800000, 0), line('김보기', 2500000, 0), line('송아리', 1200000, 0)]);
  it('구별할 말을 적기 전에는 만들지 않는다', () => {
    const names = list => list.map(x => x.i);
    expect(names(unclear(same, {}))).toEqual([0, 2]);
    expect(names(unclear(same, { 0: '평일' }))).toEqual([2]); // 한 분만 적어도 다른 한 분은 아직 모른다
    expect(names(unclear(same, { 0: '평일', 2: '주말' }))).toEqual([]);
    expect(names(unclear(same, { 0: '평일', 2: '평일' }))).toEqual([0, 2]);
  });
  it('부르는 말과 종이에 구별할 말이 든다', () => {
    const twins = twinsOf(same);
    const marks = { 0: '평일', 2: '주말' };
    expect(same.map(x => callOf(x, twins, marks))).toEqual(['송아리 평일', '김보기', '송아리 주말']);
    expect(JSON.stringify(slipOf(same[2], PAPER, [], marks).facts)).toContain('주말');
  });
  it('사번이 다르면 묻지 않는다', () => {
    const own = read([['0001', '송아리', 2800000, 133000, 2667000], ['0002', '송아리', 1200000, 57000, 1143000]], ['사번', '성명', '기본급', '국민연금', '실지급액']);
    expect(unclear(own, {})).toEqual([]);
  });
});
