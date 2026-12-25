// 이름으로 확실한 것만 잇고, 헷갈리는 것은 누구일 수 있는지 보여 주며 묻는다
import { describe, expect, it } from 'vitest';
import { match, payerOf } from './match.js';

const person = (name, due = 50000, more = {}) => ({ name, due, names: [], unit: '', phone: '', group: '', ...more });
const pay = (...lines) => lines.map(([name, won, day = '2026-12-05', memo = ''], i) => ({ at: `1/0/${i}`, day, time: '10:00', won, name, more: memo ? [memo] : [] }));
// 돈마다 'how 사람들', 물음마다 [까닭, 보인 사람들]
function run(people, deposits, more) {
  const got = match(people, deposits, more);
  const names = list => list.map(p => people[p].name).join();
  return { ...got, how: got.links.map(x => `${x.how} ${names(x.who.map(y => y.p))}`.trim()), ask: got.asks.map(x => [x.why, [...x.sets.map(y => y.map(p => people[p].name).join('+')), names(x.who)].filter(Boolean).join()]), state: got.people.map(x => x.state) };
}

describe('저절로 잇는 것', () => {
  it.each([['김보기'], ['12월회비 김보기'], ['김보기12월분'], ['김보기(엄마)'], ['김보기모'], ['초3김보기'], ['김보기 수강료']])('%s 는 김보기', (name) => {
    expect(run([person('김보기'), person('이하늘')], pay([name, 50000]))).toMatchObject({ how: ['name 김보기'], state: ['ok', 'none'] });
  });
  it('이름이 다른 이름의 앞부분이면 긴 이름의 것이다', () => {
    expect(run([person('김산'), person('김산호')], pay(['김산호', 50000], ['김산', 50000])).how).toEqual(['name 김산호', 'name 김산']);
  });
  it('명단에 적힌 보호자나 대표의 이름, 지난번 입금자 이름도 본다', () => {
    expect(run([person('김보기', 50000, { names: ['박어른'] }), person('보기상사(대표 정모아)', 300000)], pay(['박어른', 50000], ['정모아', 300000])).how).toEqual(['name 김보기', 'name 보기상사(대표 정모아)']);
  });
  it('호수와 전화 끝자리로도 찾는다', () => {
    const people = [person('김보기', 500000, { unit: '101', phone: '010-0000-5678' }), person('이하늘', 500000, { unit: '102', phone: '010-0000-7788' })];
    expect(run(people, pay(['101호', 500000], ['7788', 500000])).how).toEqual(['name 김보기', 'phone 이하늘']);
  });
  it('0101 로 적힌 호수와 통장의 101 을 잇는다. 101 이 따로 있으면 그분의 것이다', () => {
    expect(run([person('0101', 500000), person('0102', 500000)], pay(['101', 500000], ['0102', 500000])).how).toEqual(['name 0101', 'name 0102']);
    expect(run([person('0101', 500000), person('101', 500000)], pay(['101', 500000], ['0101', 500000])).how).toEqual(['name 101', 'name 0101']);
  });
  it('이름이 같은 두 분은 금액으로 나누고, 금액도 같으면 하나씩 나눈다', () => {
    expect(run([person('김보기', 150000), person('김보기', 160000)], pay(['김보기', 160000], ['김보기', 150000])).state).toEqual(['ok', 'ok']);
    expect(run([person('김보기'), person('김보기')], pay(['김보기', 50000], ['김보기', 50000, '2026-12-07']))).toMatchObject({ state: ['ok', 'ok'], how: ['level 김보기', 'level 김보기'] });
  });
  it('나누어 보낸 돈은 더한다', () => {
    expect(run([person('김보기')], pay(['김보기', 30000], ['김보기', 20000, '2026-12-09'])).people[0]).toMatchObject({ got: 50000, state: 'ok', days: ['2026-12-05', '2026-12-09'] });
  });
  it('이자와 카드 대금은 묻지 않는다', () => {
    expect(run([person('김보기')], pay(['예금이자', 120], ['카드매출대금', 330000]))).toMatchObject({ how: ['machine', 'machine'], ask: [] });
  });
});

describe('묻는 것', () => {
  it('명단에 없는 이름은 금액이 맞는 분을 보인다', () => {
    expect(run([person('김보기'), person('이하늘', 70000)], pay(['박어른', 70000], ['최어른', 12345])).ask).toEqual([['won', '이하늘'], ['', '']]);
  });
  it('부모 이름으로 온 돈이 형제의 몫을 더한 것이면 형제를 보인다', () => {
    const people = [person('김여름', 150000, { group: '초등 2부' }), person('김가을', 130000, { group: '초등 2부' }), person('이하늘', 150000)];
    expect(run(people, pay(['박어른', 280000])).ask[0][0]).toBe('sets');
    expect(run(people, pay(['박어른', 280000])).ask[0][1]).toContain('김여름+김가을');
  });
  it('한 아이의 이름으로 두 몫이 왔으면 남은 돈을 묻는다', () => {
    const { asks, state } = run([person('김여름', 150000), person('김가을', 130000)], pay(['김여름', 280000]));
    expect([asks.map(x => [x.why, x.left]), state]).toEqual([[['left', 130000]], ['over', 'none']]);
  });
  it.each([
    ['손보랑', 'slip', '한 글자만 다르다'],
    ['손보람 도복비', 'purpose', '다른 돈이라고 적혔다'],
    ['손보람 환불', 'refund', '돌려준 돈이다'],
    ['보람이', 'calls', '성을 뺐다'],
  ])('%s: %s (%s)', (name, why) => {
    expect(run([person('손보람'), person('김보기', 70000)], pay([name, 50000]), { about: { title: '회비', months: [12] } }).ask).toEqual([[why, '손보람']]);
  });
  it('다른 달이라고 적힌 돈은 묻는다', () => {
    const about = { title: '회비', months: [12] };
    expect(run([person('김보기')], pay(['김보기 1월분', 50000]), { about }).ask).toEqual([['month', '김보기']]);
    expect(run([person('김보기')], pay(['김보기 12월분', 50000]), { about }).how).toEqual(['name 김보기']);
  });
  it('그만둔 분의 이름으로 온 돈은 묻는다', () => {
    expect(run([person('김보기')], pay(['이하늘', 50000]), { away: ['이하늘'] }).ask[0][0]).toBe('away');
  });
  it('같은 이름으로 온 것은 한 번에 묻고, 누구나 쓰는 이름은 하나씩 묻는다', () => {
    const { asks } = run([person('김보기'), person('이하늘')], pay(['박어른', 50000], ['박어른', 50000, '2026-12-08'], ['토스', 50000], ['토스', 50000, '2026-12-08']));
    expect(asks.map(x => x.list)).toEqual([[0, 1], [2], [3]]);
  });
});

describe('고른 답', () => {
  const people = [person('김여름', 150000), person('김가을', 130000), person('이하늘', 150000)];
  const deposits = pay(['박어른', 280000]);
  const key = payerOf(deposits[0]);
  it('고른 분들에게 받을 만큼씩 나눈다', () => {
    expect(match(people, deposits, { answers: { [key]: { who: [0, 1] } } }).links[0]).toEqual({ who: [{ p: 0, won: 150000 }, { p: 1, won: 130000 }], how: 'answer' });
  });
  it('한 분만 고르면 남은 돈을 다시 묻고, 모두 그분 것이라고 하면 그친다', () => {
    const once = run(people, deposits, { answers: { [key]: { who: [0] } } });
    expect(once.asks.map(x => [x.why, x.left, x.chosen])).toEqual([['left', 130000, [0]]]);
    expect(run(people, deposits, { answers: { [key]: { who: [0], done: true } } })).toMatchObject({ ask: [], state: ['over', 'none', 'none'] });
  });
  it('명단에 없는 돈이라고 하면 세지 않고, 다시 묻자고 하면 묻는다', () => {
    expect(run(people, deposits, { answers: { [key]: { who: [] } } })).toMatchObject({ how: ['none'], ask: [] });
    expect(run([person('김보기')], pay(['김보기', 50000]), { answers: { 김보기: { who: [], again: true } } })).toMatchObject({ how: [''], ask: [['again', '김보기']] });
  });
});

describe('다달이 내는 돈', () => {
  const months = { monthly: true, months: 3, span: ['2026-10', '2026-11', '2026-12'] };
  it('고른 달수만큼 받을 돈으로 보고, 달마다 얼마인지 센다', () => {
    const { people: [one] } = run([person('김보기')], pay(['김보기', 50000, '2026-10-03'], ['김보기', 100000, '2026-12-03']), months);
    expect([one.want, one.got, one.state, Array.from(one.months)]).toEqual([150000, 150000, 'ok', [['2026-10', 50000], ['2026-12', 100000]]]);
  });
  it('나중에 들어온 분은 들어온 달부터 본다', () => {
    const { people: list } = run([person('김보기'), person('이하늘', 50000, { since: '2026-12-01' })], pay(['김보기', 150000, '2026-10-03'], ['이하늘', 50000, '2026-12-03']), months);
    expect(list.map(x => [x.want, x.state])).toEqual([[150000, 'ok'], [50000, 'ok']]);
  });
  it('어느 달 것으로 셀지 적혀 있으면 그 달로 센다', () => {
    const early = pay(['김보기', 50000, '2026-11-28']).map(x => ({ ...x, month: '2026-12' }));
    expect(Array.from(run([person('김보기')], early, months).people[0].months)).toEqual([['2026-12', 50000]]);
  });
});
