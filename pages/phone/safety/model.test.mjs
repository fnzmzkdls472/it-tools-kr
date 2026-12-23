import { describe, expect, it } from 'vitest';
import { again, between, clean, empty, fromItem, fromSample, halfOf, halfText, headText, hoursOf, isLate, knownPlaces, knownWorks, lacks, meetText, meetsOf, minutes, monthsOf, moveHalf, namesOf, needsFix, newItem, newMeet, newSheet, risksOf, samplesOf, sheetText, spanText, startOf, sumOf, tellText, timeText, unsigned, waysFor } from './model.js';

const INK = { w: 200, h: 80, ink: 'AAgA' };
const meet = some => ({ ...newMeet(), day: '2026-12-24', from: '07:30', to: '07:42', place: '2층', lead: '김반장', work: '석고보드 붙이기', risks: [{ what: '사다리에서 떨어짐', how: '둘이 하기' }], people: [{ name: '김보기', here: true, ink: INK }, { name: '이보기', here: true, ink: null }, { name: '박보기', here: false, ink: null }], ...some });
const item = some => ({ ...newItem(), work: '주방', risk: '바닥에 미끄러짐', ...some });

describe('시각과 시간', () => {
  it('몇 분인지 센다. 자정을 넘기면 다음 날로 본다', () => {
    expect(between('07:30', '07:42')).toBe(12);
    expect(between('23:55', '00:05')).toBe(10);
    expect(between('07:30', '07:30')).toBe(0);
  });
  it('세 시간이 넘거나 못 읽으면 시각을 잘못 적은 것이다', () => {
    expect(between('07:30', '07:20')).toBe(-1);
    expect(between('07:30', '')).toBe(-1);
    expect(minutes({ from: '07:30', to: '07:20' })).toBe(0);
  });
  it('시간을 말로 적는다', () => {
    expect([0, 12, 60, 92, 120].map(timeText)).toEqual(['0분', '12분', '1시간', '1시간 32분', '2시간']);
    expect(spanText(meet())).toBe('07:30 ~ 07:42 (12분)');
  });
});

describe('회의', () => {
  it('몇 명이 왔고, 누가 서명을 안 했는지', () => {
    expect(headText(meet())).toBe('3명 가운데 2명');
    expect(headText(meet({ people: [{ name: '김보기', here: true, ink: null }] }))).toBe('1명');
    expect(unsigned(meet()).map(({ name }) => name)).toEqual(['이보기']);
  });
  it('그 달의 것만 이른 것부터 모은다', () => {
    const data = { ...empty(), meets: [meet({ id: 'b', day: '2026-12-24', from: '13:00', to: '13:10' }), meet({ id: 'a' }), meet({ id: 'd', day: '2026-11-30' })] };
    expect(meetsOf(data, '2026-12').map(({ id }) => id)).toEqual(['a', 'b']);
    expect(sumOf(meetsOf(data, '2026-12'))).toBe(22);
  });
  it('새 회의에는 지난번의 장소와 사람이 들어 있다. 빠졌던 사람은 빠진 채로 둔다', () => {
    const data = { ...empty(), meets: [meet(), meet({ day: '2026-12-23', place: '1층', people: [] })] };
    expect(startOf(data)).toEqual({ place: '2층', lead: '김반장', people: [{ name: '김보기', here: true }, { name: '이보기', here: true }, { name: '박보기', here: false }] });
    expect(knownPlaces(data)).toEqual(['2층', '1층']);
    expect(knownWorks(data)).toEqual(['석고보드 붙이기']);
    expect(startOf({ ...empty(), site: { ...empty().site, lead: '최소장' } })).toEqual({ place: '', lead: '최소장', people: [] });
  });
  it('같은 일을 했던 마지막 회의에서 조심한 것을 찾는다', () => {
    const data = { ...empty(), meets: [meet({ day: '2026-12-20', risks: [{ what: '옛것', how: '' }] }), meet(), meet({ work: '딴 일', day: '2026-12-25', risks: [] })] };
    expect(risksOf(data, '석고보드 붙이기')).toEqual([{ what: '사다리에서 떨어짐', how: '둘이 하기' }]);
    expect(risksOf(data, '없는 일')).toEqual([]);
  });
  it('적은 이름을 쉼표로 나누고, 겹치는 이름은 하나만 둔다', () => {
    expect(namesOf(' 김보기,이하늘 ,, 알렉산더  벨, 김보기')).toEqual(['김보기', '이하늘', '알렉산더 벨']);
    expect(namesOf('  ')).toEqual([]);
  });
  it('못 온 사람에게 보낼 글', () => {
    expect(meetText(meet(), { name: '보기인테리어' })).toBe('[보기인테리어] 12월 24일 목요일 작업 전 안전회의\n장소: 2층\n오늘 할 일: 석고보드 붙이기\n조심할 것\n1. 사다리에서 떨어짐 → 둘이 하기\n읽으셨으면 \'확인했습니다\'라고 답해 주세요.');
  });
});

describe('사람마다 모인 시간', () => {
  it('반기를 옮기고 부른다', () => {
    expect([halfOf('2026-06-30'), halfOf('2026-07-01')]).toEqual(['2026-1', '2026-2']);
    expect([moveHalf('2026-2', 1), moveHalf('2026-1', -1), moveHalf('2026-1', 3)]).toEqual(['2027-1', '2025-2', '2027-2']);
    expect(halfText('2026-2')).toBe('2026년 하반기 (7월~12월)');
    expect(monthsOf('2027-1')).toEqual([1, 2, 3, 4, 5, 6]);
    expect(monthsOf('2026-2')).toEqual([7, 8, 9, 10, 11, 12]);
  });
  it('온 회의만 달마다 더하고, 빠진 날은 따로 센다', () => {
    const data = { ...empty(), meets: [meet(), meet({ day: '2026-11-02', to: '07:40' }), meet({ day: '2026-06-01' })] };
    const [kim, lee, park] = hoursOf(data, '2026-2');
    expect(kim).toEqual({ name: '김보기', count: 2, missed: 0, months: [0, 0, 0, 0, 10, 12], total: 22 });
    expect(lee.total).toBe(22);
    expect(park).toEqual({ name: '박보기', count: 0, missed: 2, months: [0, 0, 0, 0, 0, 0], total: 0 });
  });
});

describe('위험성평가표', () => {
  it('상이나 중은 고칠 때까지, 고친 뒤에도 상이나 중이면 아직 고칠 것이다', () => {
    expect(needsFix(item({ grade: 'high' }))).toBe(true);
    expect(needsFix(item({ grade: 'low' }))).toBe(false);
    expect(needsFix(item({ grade: 'mid', done: '2026-12-20', after: 'low' }))).toBe(false);
    expect(needsFix(item({ grade: 'high', done: '2026-12-20', after: 'mid' }))).toBe(true);
    expect(isLate(item({ grade: 'mid', due: '2026-12-23' }), '2026-12-24')).toBe(true);
    expect(isLate(item({ grade: 'mid', due: '2026-12-24' }), '2026-12-24')).toBe(false);
  });
  it('목록에 보일 말', () => {
    const items = [item({ grade: 'mid', due: '2026-12-01' }), item({ grade: 'low' })];
    expect(sheetText({ ...newSheet(), items }, '2026-12-24')).toBe('위험 2개, 고칠 것 1개, 날이 지난 것 1개');
    expect(sheetText({ ...newSheet(), items: items.slice(1) }, '2026-12-24')).toBe('위험 1개, 고칠 것 없음');
    expect(sheetText({ ...newSheet(), items: [{ ...newItem(), risk: '새로 넣은 것' }] }, '2026-12-24')).toBe('위험 1개, 위험성을 정할 것 1개');
    expect(sheetText(newSheet(), '2026-12-24')).toBe('아직 적은 위험이 없습니다');
  });
  it('빠진 것을 알려 주고, 다 적으면 아무 말도 하지 않는다', () => {
    const sheet = { ...newSheet(), items: [item(), item({ grade: 'high' }), item({ grade: 'mid', plan: '매트 깔기', done: '2026-12-20' })] };
    expect(lacks(sheet).map(([, say]) => say)).toEqual([
      '위험성을 정하지 않은 것이 1개 있습니다.',
      '\'상\'이나 \'중\'인데 줄일 대책이 없는 것이 1개 있습니다.',
      '고친 뒤 위험성을 정하지 않은 것이 1개 있습니다.',
      '담당자를 적으세요.',
      '함께한 직원의 이름을 적으세요. 위험성평가는 그 일을 하는 직원과 함께 합니다.',
      '직원에게 알린 날을 적으세요. 결과는 직원에게 알립니다.',
    ]);
    expect(lacks({ ...newSheet(), lead: '김보기', with: '이보기', told: '2026-12-24', items: [item({ grade: 'low' })] })).toEqual([]);
  });
  it('직원에게 알리는 글에는 위험과 정한 위험성, 대책과 고친 결과가 들어간다', () => {
    const items = [item({ now: '바로 닦기', grade: 'mid', plan: '매트 깔기', who: '이보기', due: '2027-01-08', done: '2027-01-07', after: 'low' }), item({ risk: '뎀', grade: 'high', plan: '수레 쓰기', who: '박보기', due: '2027-01-12' }), item({ risk: '베임' })];
    expect(tellText({ ...newSheet(), title: '주방', day: '2027-01-05', items }, { name: '보기식당' })).toBe([
      '[보기식당] 위험성평가 결과를 알립니다',
      '주방, 1월 5일에 평가',
      '',
      '1. 바닥에 미끄러짐 (위험성 중)',
      '지금: 바로 닦기',
      '줄일 대책: 매트 깔기 (이보기)',
      '1월 7일에 끝냈습니다. 고친 뒤 위험성은 하입니다.',
      '',
      '2. 뎀 (위험성 상)',
      '줄일 대책: 수레 쓰기 (박보기, 1월 12일까지)',
      '',
      '3. 베임',
      '',
      '일하다 다른 위험을 보면 바로 알려 주세요.',
    ].join('\n'));
  });
  it('다시 할 때는 고친 것이 지금 하고 있는 조치가 되고, 위험성은 비운다', () => {
    const old = { ...newSheet(), title: '주방', lead: '김보기', told: '2026-01-05', items: [item({ now: '장화 신기', grade: 'mid', plan: '매트 깔기', who: '이보기', done: '2026-01-10', after: 'low' }), item({ risk: '칼에 베임', grade: 'mid', plan: '장갑 사기', who: '박보기' })] };
    const next = again(old);
    expect(next).toMatchObject({ title: '주방', kind: 'year', lead: '김보기', told: '', day: '' });
    expect(next.id).not.toBe(old.id);
    expect(next.items[0]).toMatchObject({ risk: '바닥에 미끄러짐', now: '장화 신기, 매트 깔기', grade: '', plan: '', who: '', done: '', after: '' });
    expect(next.items[1]).toMatchObject({ risk: '칼에 베임', now: '', plan: '장갑 사기', who: '박보기' });
  });
  it('예시와 평가표에서 회의에 말할 것을 만든다', () => {
    const [first] = samplesOf('kitchen');
    expect(fromSample(first)).toEqual({ what: '물이나 기름이 묻은 바닥에 미끄러져 넘어짐', how: '미끄럼 방지 신발 신기, 물과 기름이 떨어지면 바로 닦기' });
    expect(waysFor(first.risk)).toEqual(first.ways);
    expect(waysFor('없는 것')).toEqual([]);
    expect(fromItem(item({ now: '장화 신기', plan: '매트 깔기' })).how).toBe('장화 신기');
    expect(fromItem(item({ now: '장화 신기', plan: '매트 깔기', done: '2026-12-20' })).how).toBe('장화 신기, 매트 깔기');
    expect(fromItem(item({ plan: '매트 깔기' })).how).toBe('매트 깔기');
  });
});

describe('읽은 것을 맞는 꼴로 고친다', () => {
  it('맞게 적은 것은 그대로다', () => {
    const data = { site: { name: '보기인테리어', lead: '김반장', trade: 'works', grades: { high: '크게 다침', mid: '', low: '' }, foot: false }, meets: [meet({ checks: ['body', 'exit'], photos: ['p1'], fixed: '2026-12-25', wrote: '2026-12-24' })], sheets: [{ ...newSheet(), title: '주방', day: '2026-12-24', ways: ['wall', 'chat'], items: [item({ grade: 'high', after: 'low' })], wrote: '2026-12-24' }] };
    expect(clean(JSON.parse(JSON.stringify(data)))).toEqual(data);
  });
  it('엉뚱한 것은 빼거나 처음 값으로 바꾼다', () => {
    const { site, meets, sheets } = clean({ site: { name: 7, trade: 'zzz', grades: 'x' }, meets: [{ day: '언제' }, { day: '2026-12-24', from: '25:00', people: [{ name: ' ' }, { name: '김보기', ink: { ink: 3 } }], risks: 'x', checks: ['body', 'zzz'], photos: [1, 'p'] }, null], sheets: [{ kind: 'zzz', items: [{ grade: 'zzz', due: '2026-13-01' }] }] });
    expect(site).toEqual(empty().site);
    expect(meets).toHaveLength(1);
    expect(meets[0]).toMatchObject({ from: '', risks: [], checks: ['body'], people: [{ name: '김보기', here: true, ink: null }], photos: ['p'] });
    expect(sheets[0]).toMatchObject({ kind: 'first', title: '', items: [{ grade: '', due: '' }] });
    expect(clean({})).toEqual(empty());
  });
});
