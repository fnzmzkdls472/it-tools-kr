// 세부점검표의 셈: 분기와 남은 날, 보관할 날, 보험이 끝나는 날, 이어받는 것, 읽은 자료를 바로잡는지
import { describe, expect, it } from 'vitest';
import { GROUPS, INSURED, MAX, POINTS, clean, dots, empty, fixText, hasShop, insuranceText, isOver, keepUntil, knownNames, lastDay, lately, leftText, monthsText, moveQuarter, problems, quarterOf, quarterText, sameShop, sheetsOf, startOf, stateText, unseen } from './model.js';

const flat = text => text.replaceAll('\u00A0', ' ');
const all = mark => Object.fromEntries(POINTS.map(({ id }) => [id, mark]));
const sheet = (day, marks = all('o'), more = {}) => ({ id: day, day, who: '김보기', marks, fixes: {}, until: '', shop: empty().shop, ink: null, ...more });
const data = (sheets, more) => ({ ...empty(), ...more, sheets });

describe('법에 나온 양식', () => {
  it('열다섯 가지가 차례로 있고, 점검할 것의 이름표가 겹치지 않는다', () => {
    expect(GROUPS.map(({ no }) => no).join('')).toBe('①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮');
    expect(POINTS.length).toBe(25);
    expect(new Set(POINTS.map(({ id }) => id)).size).toBe(25);
    GROUPS.forEach(({ points }, i) => points.forEach(({ id }) => expect(Number.parseInt(id, 10)).toBe(i + 1)));
    expect(POINTS.find(({ id }) => id === INSURED).title).toBe('화재배상책임보험 가입여부 및 계약기간 확인');
  });

  it('점검할 것마다 보는 법이 있고, 조치사항으로 넣을 말이 칸보다 짧다', () => {
    expect(POINTS.filter(({ look }) => !look).map(({ id }) => id)).toEqual([]);
    expect(POINTS.flatMap(({ ways = [] }) => ways).filter(way => way.length > MAX.fix / 2)).toEqual([]);
  });

  it('어느 가게에나 있어야 하는 것만 그렇게 적었다', () => {
    // 소화기, 휴대용비상조명등, 누전차단기, 보험. 나머지는 법에 예외나 조건이 있다
    expect(POINTS.filter(({ must }) => must).map(({ id }) => id)).toEqual(['1a', '1b', '4b', '9', '15']);
    expect(GROUPS.flatMap(({ only, points }) => (only ? points : [])).filter(({ must }) => must)).toEqual([]);
  });
});

describe('분기', () => {
  it.each([
    ['2026-12-24', '2026-4', '10월~12월', '2026-12-31'],
    ['2027-01-01', '2027-1', '1월~3월', '2027-03-31'],
    ['2027-03-31', '2027-1', '1월~3월', '2027-03-31'],
    ['2027-04-01', '2027-2', '4월~6월', '2027-06-30'],
    ['2027-09-30', '2027-3', '7월~9월', '2027-09-30'],
  ])('%s 는 %s', (day, quarter, months, last) => {
    expect(quarterOf(day)).toBe(quarter);
    expect(monthsText(quarter)).toBe(months);
    expect(lastDay(quarter)).toBe(last);
  });

  it('해를 넘겨서 앞뒤로 간다', () => {
    expect(quarterText('2026-4')).toBe('2026년 4분기');
    expect(moveQuarter('2026-4', 1)).toBe('2027-1');
    expect(moveQuarter('2027-1', -1)).toBe('2026-4');
    expect(moveQuarter('2027-1', -4)).toBe('2026-1');
    expect(moveQuarter('2027-2', 9)).toBe('2029-3');
  });

  it('며칠 남았는지 마지막 날까지 맞게 말한다', () => {
    expect(leftText('2026-4', '2026-12-24')).toBe('12월 31일까지 7일 남았습니다');
    expect(leftText('2026-4', '2026-12-30')).toBe('12월 31일까지 1일 남았습니다');
    expect(leftText('2026-4', '2026-12-31')).toBe('오늘(12월 31일)까지입니다');
    expect(leftText('2027-1', '2027-01-01')).toBe('3월 31일까지 89일 남았습니다');
  });

  it('1년 동안 보관한다', () => {
    expect(keepUntil('2026-12-24')).toBe('2027-12-24');
    expect(keepUntil('2028-02-29')).toBe('2029-03-01'); // 없는 날이면 하루 더 둔다
    expect([isOver('2026-12-24', '2027-12-24'), isOver('2026-12-24', '2027-12-25')]).toEqual([false, true]);
  });
});

describe('점검표 하나', () => {
  it('무엇이 남았는지, 불량이 몇 개인지 말한다', () => {
    const signed = { ink: { w: 10, h: 5, ink: 'a' } };
    expect(stateText(sheet('2026-12-24', all('o'), signed))).toBe('모두 양호');
    expect(stateText(sheet('2026-12-24', { ...all('n'), '1a': 'x', '6': 'x' }, signed))).toBe('불량 2개');
    expect(stateText(sheet('2026-12-24'))).toBe('모두 양호, 서명 안 함');
    expect(stateText(sheet('2026-12-24', { '1a': 'o' }))).toBe('안 본 것 24개');
    expect(stateText(sheet('2026-12-24', { '1a': 'x' }))).toBe('불량 1개, 안 본 것 24개');
    expect(problems(sheet('2026-12-24', { '1a': 'x' })).map(({ id }) => id)).toEqual(['1a']);
    expect(unseen(sheet('2026-12-24', {})).length).toBe(25);
  });

  it('조치사항 칸에는 불량일 때 적은 것이, 보험 칸에는 끝나는 날이 나온다', () => {
    const one = sheet('2026-12-24', { ...all('o'), 6: 'x' }, { fixes: { '6': '상자를 치움', '1a': '전에 적은 것' }, until: '2027-03-15' });
    expect(fixText(one, '6')).toBe('상자를 치움');
    expect(fixText(one, '1a')).toBe(''); // 양호로 바꾼 것에 전에 적은 말이 남으면 안 된다
    expect(flat(fixText(one, INSURED))).toBe('2027. 3. 15. 까지');
    expect(fixText({ ...one, until: '' }, INSURED)).toBe('');
    expect(fixText({ ...one, marks: { [INSURED]: 'x' }, fixes: { [INSURED]: '새로 가입함' } }, INSURED)).toBe('새로 가입함');
    expect(dots('2026-01-05')).toBe('2026. 1. 5.');
    expect(dots('')).toBe('');
  });
});

describe('여러 점검표', () => {
  it('새것부터 놓고, 분기로 고른다', () => {
    const many = data([sheet('2026-08-01'), sheet('2026-12-24'), sheet('2026-10-02')]);
    expect(sheetsOf(many).map(({ day }) => day)).toEqual(['2026-12-24', '2026-10-02', '2026-08-01']);
    expect(sheetsOf(many, '2026-4').length).toBe(2);
  });

  it('새로 점검할 때에는 지난번에 해당 없던 것만 이어받는다', () => {
    const last = { ...all('o'), 7: 'n', 8: 'n', 6: 'x' };
    const start = startOf(data([sheet('2026-08-01', all('n')), sheet('2026-12-24', last, { fixes: { 6: '치움' } })], { until: '2027-03-15' }));
    expect(start).toEqual({ marks: { 7: 'n', 8: 'n' }, fixes: {}, until: '2027-03-15' });
    expect(startOf(empty())).toEqual({ marks: {}, fixes: {}, until: '' });
  });

  it('지난 1년에 점검표가 있는 분기를 말한다. 이번 분기는 빼고, 다섯 분기 앞은 넣지 않는다', () => {
    const many = data(['2025-12-01', '2026-02-01', '2026-08-01', '2026-12-24', '2027-01-03'].map(day => sheet(day)));
    expect(lately(many, '2027-1')).toEqual(['2026-1', '2026-3', '2026-4']);
  });

  it('점검한 적이 있는 사람과 사장님, 소방안전관리자를 한 번씩만 보여 준다', () => {
    const shop = { ...empty().shop, owner: '김보기', guard: '이하늘' };
    expect(knownNames(data([sheet('2026-08-01', all('o'), { who: '박바다' }), sheet('2026-12-24')], { shop }))).toEqual(['김보기', '박바다', '이하늘']);
    expect(knownNames(empty())).toEqual([]);
  });

  it('보험은 두 달 전부터 알리고, 끝난 뒤에도 알린다', () => {
    const say = (until, now) => insuranceText({ until }, now);
    expect(say('', '2026-12-24')).toBe('');
    expect(say('2027-02-23', '2026-12-24')).toBe(''); // 61일
    expect(flat(say('2027-02-22', '2026-12-24'))).toBe('2027년 2월 22일에 끝납니다');
    expect(say('2026-12-24', '2026-12-24')).toBe('오늘 끝납니다');
    expect(flat(say('2026-12-23', '2026-12-24'))).toBe('2026년 12월 23일에 끝났습니다');
  });
});

describe('가게 정보와 읽은 자료', () => {
  it('하나라도 적었는지, 달라졌는지 안다', () => {
    const { shop } = empty();
    expect(hasShop(shop)).toBe(false);
    expect(hasShop({ ...shop, tel: '02-123-4567' })).toBe(true);
    expect([sameShop(shop, { ...shop }), sameShop(shop, { ...shop, addr: '1층' })]).toEqual([true, false]);
  });

  it('제 것은 그대로 읽는다', () => {
    const one = sheet('2026-12-24', all('o'), { fixes: { 6: '치움' }, until: '2027-03-15', ink: { w: 200, h: 100, ink: 'abc' } });
    const raw = data([one], { shop: { ...empty().shop, name: '보기식당' }, until: '2027-03-15', foot: false });
    expect(clean(JSON.parse(JSON.stringify(raw)))).toEqual(raw);
  });

  it('엉뚱한 것은 빼거나 처음 값으로 채운다', () => {
    const read = clean({
      shop: { name: '가'.repeat(100), tel: 5, extra: '?' },
      until: '언젠가',
      sheets: [null, { day: '2026-13-40' }, { day: '2026-12-24', who: 7, marks: { '1a': 'o', '1b': '양호', 'zz': 'o', 'constructor': 'o' }, fixes: { '1a': 3, 'zz': '?' }, until: 9, ink: { w: 'x' } }],
    });
    expect(read.shop).toEqual({ ...empty().shop, name: '가'.repeat(MAX.name) });
    expect([read.until, read.foot, read.sheets.length]).toEqual(['', true, 1]);
    const [{ id, ...one }] = read.sheets;
    expect(id).toMatch(/\w/);
    expect(one).toEqual({ day: '2026-12-24', who: '', marks: { '1a': 'o' }, fixes: {}, until: '', shop: empty().shop, ink: null });
    expect(clean({})).toEqual(empty());
  });
});
