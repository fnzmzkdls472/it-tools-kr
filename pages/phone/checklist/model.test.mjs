// 점검표의 셈: 이상이 있는지, 빠진 것이 무엇인지, 어느 날 것인지, 읽은 자료를 바로잡는지
import { describe, expect, it } from 'vitest';
import { canGrid, clean, dayFor, daysOf, dueOf, empty, isBad, isLate, itemsOf, knownNames, lookOf, moveSpan, newItem, newList, nextId, noteLines, problems, rangeText, readFigure, reportText, runsOf, shopDay, spanOf, spanText, stateNow, stateText, unseen } from './model.js';

const fridge = { ...newList('fridge'), id: 'f' };
const toilet = { ...newList('toilet'), id: 't' };
const close = { ...newList('close'), id: 'c' };
const run = (list, day, marks, more) => ({ id: `${list}${day}${more?.at ?? ''}`, list, day, at: '09:10', who: '김보기', marks, says: {}, memo: '', wrote: day, ...more });
const data = (lists, runs = []) => ({ ...empty(), lists, runs });

describe('숫자로 적는 것', () => {
  it.each([
    ['4', 4],
    ['3.5℃', 3.5],
    [' -18 ', -18],
    ['−18.5', -18.5],
    ['–2도', -2],
    ['12 .5', 12.5],
    ['', Number.NaN],
    ['4,5', Number.NaN],
    ['약 4', Number.NaN],
    ['1.234', Number.NaN],
    ['1e3', Number.NaN],
  ])('%j 를 읽는다', (text, n) => {
    expect(readFigure(text)).toEqual(n);
  });

  it('정한 범위의 끝은 괜찮고, 벗어나면 이상이다', () => {
    const [cold, , frozen] = fridge.items;
    expect([cold, frozen].map(rangeText)).toEqual(['0~10℃', '-18℃ 이하']);
    expect([-0.1, 0, 10, 10.1].map(mark => isBad(cold, mark))).toEqual([true, false, false, true]);
    expect([-18, -17.9, -25].map(mark => isBad(frozen, mark))).toEqual([false, true, false]);
    const hot = newItem(1, { name: '국', unit: '℃', low: 60 });
    expect([rangeText(hot), isBad(hot, 59), isBad(hot, 60)]).toEqual(['60℃ 이상', true, false]);
    const free = newItem(1, { name: '압력', unit: 'bar' });
    expect([rangeText(free), isBad(free, 999)]).toEqual(['', false]);
  });
});

describe('한 번 점검한 것', () => {
  it('이상 있는 것과 안 본 것을 센다', () => {
    const one = run('f', '2027-01-05', { 1: 4, 2: 12.5 }, { says: { 2: '문을 닫았습니다' } });
    expect(problems(fridge, one)).toEqual([{ item: fridge.items[1], say: '문을 닫았습니다' }]);
    expect(unseen(fridge, one).map(({ name }) => name)).toEqual(['냉동고']);
    expect(stateText(fridge, one)).toBe('이상 1개, 안 본 것 1개');
    expect(stateText(fridge, run('f', '2027-01-05', { 1: 4, 2: 5, 3: -20 }))).toBe('이상 없음');
  });

  it('나중에 더한 것과 뺀 것 때문에 지난 점검이 달라지지 않는다', () => {
    const later = { ...fridge, items: [...fridge.items.map((item, i) => (i === 1 ? { ...item, gone: true } : item)), newItem(4, { name: '문고무', since: '2027-01-20' })] };
    const old = run('f', '2027-01-05', { 1: 4, 2: 12.5, 3: -20 });
    expect(unseen(later, old)).toEqual([]);
    expect(dueOf(later, old).map(({ id }) => id)).toEqual(['1', '2', '3']);
    expect(stateText(later, old)).toBe('이상 1개');
    expect(unseen(later, run('f', '2027-01-20', { 1: 4, 3: -20 })).map(({ name }) => name)).toEqual(['문고무']);
    expect(itemsOf(later, [old]).map(({ id }) => id)).toEqual(['1', '2', '3', '4']);
    expect(itemsOf(later, []).map(({ id }) => id)).toEqual(['1', '3', '4']);
    expect(nextId(later.items)).toBe('5'); // 뺀 것의 번호를 다시 쓰지 않는다
  });

  it('알리는 글에 무엇을 보았고 무엇이 이상한지, 온도가 얼마인지 나온다', () => {
    const one = run('f', '2027-01-05', { 1: 4, 2: 12.5, 3: -20 }, { says: { 2: '문을 닫았습니다' }, memo: '필터를 갈았습니다' });
    expect(reportText({ ...fridge, place: '주방' }, one, '보기식당')).toBe('[보기식당] 냉장고·냉동고 온도 점검표 (주방)\n1월 5일 화요일 09:10, 김보기\n3개를 모두 보았습니다. 이상 있는 것:\n× 냉장고 2 12.5℃: 문을 닫았습니다\n냉장고 1 4℃\n냉동고 -20℃\n필터를 갈았습니다');
    expect(reportText(toilet, run('t', '2027-01-05', { 1: 'o', 2: 'o' }), '')).toBe('화장실 청소 점검표\n1월 5일 화요일 09:10, 김보기\n7개 가운데 2개를 보았습니다. 이상 없습니다.\n안 본 것: 바닥 물기, 쓰레기통, 화장지, 비누와 손 닦는 종이, 냄새와 환기');
    expect(reportText(toilet, run('t', '2027-01-05', { 1: 'x' }, { at: '' }), '')).toContain('1월 5일 화요일, 김보기');
  });

  it('그날이 지난 다음에 적거나 고치면 언제인지 남는다', () => {
    const late = run('t', '2027-01-05', { 1: 'x' }, { wrote: '2027-01-07', says: { 1: '닦았습니다' }, memo: '물이 안 나왔음' });
    expect(isLate(late)).toBe(true);
    expect(noteLines(toilet, late)).toEqual(['변기와 소변기: 닦았습니다', '물이 안 나왔음', '1월 7일에 적거나 고침']);
    expect(noteLines(toilet, run('t', '2027-01-05', { 1: 'o' }))).toEqual([]);
  });
});

describe('표에 모이는 동안과 모양', () => {
  it('날마다 하는 것은 한 달, 가끔 하는 것은 한 해가 모인다', () => {
    expect(spanOf(fridge, '2027-01-05')).toBe('2027-01');
    expect(spanOf(newList('fire'), '2027-01-05')).toBe('2027');
    expect([moveSpan('2027-01', -1), moveSpan('2027-11', 3), moveSpan('2027', 1)]).toEqual(['2026-12', '2028-02', '2028']);
    expect([spanText('2027-02'), spanText('2027')]).toEqual(['2027년 2월', '2027년']);
    expect([daysOf('2027-02').length, daysOf('2028-02').length, daysOf('2027-12').pop()]).toEqual([28, 29, '2027-12-31']);
  });

  it('하루에 두 번 점검한 날이 있으면 달력처럼 놓지 않는다', () => {
    const once = [run('f', '2027-01-04', {}), run('f', '2027-01-05', {})];
    expect(canGrid(fridge, once)).toBe(true);
    expect(lookOf(fridge, once)).toBe('grid');
    expect(lookOf(fridge, [...once, run('f', '2027-01-05', {}, { at: '18:00' })])).toBe('lines');
    expect(lookOf(toilet, once)).toBe('lines');
  });

  it('날짜와 시각 순서로 고른다', () => {
    const all = data([fridge, toilet], [run('t', '2027-01-05', {}, { at: '14:00' }), run('t', '2027-02-01', {}), run('t', '2027-01-05', {}, { at: '09:00' }), run('f', '2027-01-04', {})]);
    expect(runsOf(all, 't', '2027-01').map(({ at }) => at)).toEqual(['09:00', '14:00']);
    expect(runsOf(all, 't').length).toBe(3);
  });
});

describe('어느 날 것인지', () => {
  it('새벽에 가게를 닫으면 전날 것이다. 전날 것을 벌써 했거나 여는 일이면 오늘 것이다', () => {
    expect([shopDay('2027-01-06', '05:59'), shopDay('2027-01-06', '06:00')]).toEqual(['2027-01-05', '2027-01-06']);
    expect(dayFor(data([close]), close, '2027-01-06', '01:20')).toBe('2027-01-05');
    expect(dayFor(data([close], [run('c', '2027-01-05', {}, { at: '23:50' })]), close, '2027-01-06', '01:20')).toBe('2027-01-06');
    const open = { ...newList('open'), id: 'o' };
    expect(dayFor(data([open]), open, '2027-01-06', '05:30')).toBe('2027-01-06');
    // 이름으로 알 수 없어도, 늘 밤에 하던 것이면 닫는 일로 본다
    const own = { ...newList('own'), id: 'w', name: '창고' };
    expect(dayFor(data([own], [run('w', '2027-01-04', {}, { at: '23:40' })]), own, '2027-01-06', '00:30')).toBe('2027-01-05');
    expect(dayFor(data([toilet]), toilet, '2027-01-06', '01:20')).toBe('2027-01-06');
  });

  it('목록에는 오늘 했는지가 나온다', () => {
    const now = ['2027-01-06', '10:00'];
    expect(stateNow(data([fridge]), fridge, ...now)).toEqual({ day: '2027-01-06', run: undefined, bad: false, text: '오늘은 아직 점검하지 않았습니다' });
    const one = run('f', '2027-01-06', { 1: 4, 2: 5, 3: -20 });
    expect(stateNow(data([fridge], [run('f', '2027-01-05', {}), one]), fridge, ...now)).toMatchObject({ run: one, bad: false, text: '오늘 09:10 김보기, 이상 없음' });
    const many = [run('t', '2027-01-06', { 1: 'x' }), run('t', '2027-01-06', Object.fromEntries(toilet.items.map(({ id }) => [id, 'o'])), { at: '14:06', who: '박바다' })];
    expect(stateNow(data([toilet], many), toilet, ...now)).toMatchObject({ run: undefined, bad: false, text: '오늘 2번, 마지막 14:06 박바다, 이상 없음' });
    const fire = { ...newList('fire'), id: 'e' };
    expect(stateNow(data([fire]), fire, ...now).text).toBe('아직 점검하지 않았습니다');
    expect(stateNow(data([fire], [run('e', '2026-12-05', { 1: 'x' })]), fire, ...now)).toMatchObject({ bad: true, text: '12월 5일 09:10 김보기, 이상 1개, 안 본 것 6개' });
    expect(stateNow(data([close]), close, '2027-01-06', '01:20').text).toBe('1월 5일 것은 아직 점검하지 않았습니다');
  });

  it('이 점검표를 최근에 한 사람부터 이름을 내놓는다', () => {
    const all = data([{ ...fridge, lead: '정구름' }, toilet], [run('t', '2027-01-07', {}, { who: '최나무' }), run('f', '2027-01-04', {}, { who: '이하늘' }), run('f', '2027-01-05', {}), run('f', '2027-01-06', {}, { who: '이하늘' })]);
    expect(knownNames(all, all.lists[0])).toEqual(['이하늘', '김보기', '정구름', '최나무']);
  });
});

describe('저장된 것이나 파일에서 읽은 것', () => {
  it('제대로 적힌 것은 그대로다', () => {
    const all = data([{ ...fridge, items: [...fridge.items, newItem(4, { name: '문고무', since: '2027-01-20', gone: true })] }, toilet], [run('f', '2027-01-05', { 1: 4, 2: 12.5, 3: -20 }, { says: { 2: '닫음' }, wrote: '2027-01-06' }), run('t', '2027-01-05', { 1: 'o', 3: 'x' }, { at: '' })]);
    expect(clean(JSON.parse(JSON.stringify(all)))).toEqual(all);
  });

  it('망가진 것은 고치고, 알 수 없는 것은 뺀다', () => {
    const got = clean({
      shop: 3,
      lists: [null, { id: 'a', name: '가'.repeat(99), often: '늘', look: 'lines', items: [{ id: '1', name: '하나' }, { id: '1', name: '겹침' }, { id: 'x', name: '번호 아님' }, { id: '2', unit: '℃', low: '0', high: 10, since: '어제' }] }],
      runs: [
        { list: 'a', day: '2027-01-05', at: '25:00', who: 7, marks: { 1: 'o', 2: '4', 9: 'x' }, says: { 1: 5 }, wrote: '몰라' },
        { list: 'b', day: '2027-01-05' },
        { list: 'a', day: '2027-02-30' },
        '글',
      ],
    });
    expect(got).toMatchObject({ shop: '', foot: true });
    expect(got.lists).toEqual([{ id: 'a', name: '가'.repeat(30), place: '', lead: '', often: 'day', look: 'lines', items: [newItem(1, '하나'), newItem(2, { unit: '℃', high: 10 })] }]);
    expect(got.runs).toEqual([{ id: expect.any(String), list: 'a', day: '2027-01-05', at: '', who: '', marks: { 1: 'o' }, says: {}, memo: '', wrote: '2027-01-05' }]);
    expect(clean({})).toEqual(empty());
  });
});
