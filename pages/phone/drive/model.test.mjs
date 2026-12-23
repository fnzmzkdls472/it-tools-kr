import { describe, expect, it } from 'vitest';
import { before, clean, distance, drop, empty, holes, kmOf, message, ownOf, partsText, people, percent, put, rowsOf, signers, spanOf, spanText, sumOf, tidy, tripsOf, useOf, usual } from './model.js';

const trip = (id, day, from, to, more = {}) => ({ id, car: 'a', day, wrote: Number(id.replace(/\D/g, '')) || 0, who: '김하늘', from, to, go: 0, work: tidy(to - from), by: 'odo', memo: '', ...more });
const km = (id, day, from, to, more) => trip(id, day, from, to, { by: 'km', ...more });
const seen = (trips, car = 'a') => tripsOf(trips, car).map(({ id, from, to, go, work }) => [id, from, to, go, work]);

describe('거리 읽기', () => {
  it('쉼표와 km 가 있어도 읽고, 소수는 첫째 자리까지 센다', () => {
    expect(['12,345', '38.5km', ' 24 ㎞', '30 킬로', '7.26', '0'].map(kmOf)).toEqual([12345, 38.5, 24, 30, 7.3, 0]);
    expect([kmOf(''), kmOf(null), kmOf(undefined), kmOf('  ')]).toEqual([null, null, null, null]);
    expect(['열둘', '-3', '99999999', '12a'].map(kmOf)).toEqual([Number.NaN, Number.NaN, Number.NaN, Number.NaN]);
  });
  it('더해도 꼬리가 붙지 않는다', () => {
    expect(tidy(0.1 + 0.2)).toBe(0.3);
    expect(sumOf(Array.from({ length: 10 }, (_, i) => trip(`t${i}`, '2027-01-04', i * 0.1, (i + 1) * 0.1))).all).toBe(1);
  });
});

describe('무엇으로 탔는지', () => {
  it('모두 한 가지면 그 이름이고, 나눠 적으면 mix 다', () => {
    expect(useOf(trip('t1', '2027-01-04', 100, 140))).toBe('work');
    expect(useOf(trip('t1', '2027-01-04', 100, 140, { go: 40, work: 0 }))).toBe('go');
    expect(useOf(trip('t1', '2027-01-04', 100, 140, { work: 0 }))).toBe('own');
    const mix = trip('t1', '2027-01-04', 100, 140, { go: 10, work: 20 });
    expect([useOf(mix), ownOf(mix), distance(mix)]).toEqual(['mix', 10, 40]);
    expect(partsText(mix).replace(/\u00A0/g, ' ')).toBe('업무 20 km, 출퇴근 10 km, 개인 10 km');
  });
});

describe('앞뒤를 맞추기', () => {
  const list = [trip('t1', '2027-01-04', 100, 140), trip('t2', '2027-01-06', 140, 200), trip('t3', '2027-01-08', 200, 230)];
  it('맨 뒤에 넣으면 아무것도 건드리지 않는다', () => {
    const { trips, moved } = put(list, trip('t4', '2027-01-08', 230, 250));
    expect(moved).toEqual([]);
    expect(seen(trips)).toEqual([['t1', 100, 140, 0, 40], ['t2', 140, 200, 0, 60], ['t3', 200, 230, 0, 30], ['t4', 230, 250, 0, 20]]);
  });
  it('빠뜨린 날을 사이에 넣으면, 계기판으로 적은 다음 운행은 떠난 계기판만 옮긴다', () => {
    const { trips, moved } = put(list, trip('t4', '2027-01-05', 140, 165));
    expect(moved.map(({ id }) => id)).toEqual(['t2']);
    expect(seen(trips)).toEqual([['t1', 100, 140, 0, 40], ['t4', 140, 165, 0, 25], ['t2', 165, 200, 0, 35], ['t3', 200, 230, 0, 30]]);
    expect(holes(tripsOf(trips, 'a'))).toEqual([]);
    expect(list[1].from).toBe(140); // 받은 것은 그대로다
  });
  it('거리로 적은 운행은 거리를 지키고 통째로 옮긴다. 계기판으로 적은 운행을 만나면 멈춘다', () => {
    const some = [km('t1', '2027-01-04', 100, 124), km('t2', '2027-01-06', 124, 148), km('t3', '2027-01-07', 148, 172), trip('t4', '2027-01-08', 172, 230), km('t5', '2027-01-09', 230, 254)];
    const { trips, moved } = put(some, km('t6', '2027-01-05', 124, 134));
    expect(moved.map(({ id }) => id)).toEqual(['t2', 't3', 't4']);
    expect(seen(trips)).toEqual([['t1', 100, 124, 0, 24], ['t6', 124, 134, 0, 10], ['t2', 134, 158, 0, 24], ['t3', 158, 182, 0, 24], ['t4', 182, 230, 0, 48], ['t5', 230, 254, 0, 24]]);
  });
  it('뺄 거리가 모자라면 다음 운행은 두고, 겹친다고 알린다', () => {
    const { trips, moved } = put(list, trip('t4', '2027-01-05', 140, 220));
    expect(moved).toEqual([]);
    expect(holes(tripsOf(trips, 'a')).map(({ prev, next, km }) => [prev.id, next.id, km])).toEqual([['t4', 't2', -80]]);
  });
  it('나눠 적은 운행은 개인이 쓴 거리에서 먼저 뺀다', () => {
    const some = [trip('t1', '2027-01-04', 100, 140), trip('t2', '2027-01-06', 140, 200, { go: 10, work: 20 })];
    expect(seen(put(some, trip('t3', '2027-01-05', 140, 160)).trips)[2]).toEqual(['t2', 160, 200, 10, 20]);
    expect(put(some, trip('t3', '2027-01-05', 140, 175)).moved).toEqual([]);
  });
  it('도착한 계기판을 고치면 다음 운행의 떠난 계기판도 따라간다', () => {
    const { trips, moved } = put(list, trip('t1', '2027-01-04', 100, 135));
    expect(moved.map(({ id }) => id)).toEqual(['t2']);
    expect(seen(trips).slice(0, 2)).toEqual([['t1', 100, 135, 0, 35], ['t2', 135, 200, 0, 65]]);
    const own = put([trip('t1', '2027-01-04', 100, 140), trip('t2', '2027-01-06', 140, 200, { work: 0 })], trip('t1', '2027-01-04', 100, 135));
    expect(ownOf(own.trips.find(({ id }) => id === 't2'))).toBe(65);
  });
  it('이미 끊겨 있던 운행은 건드리지 않는다', () => {
    const some = [trip('t1', '2027-01-04', 100, 140), trip('t2', '2027-01-06', 150, 200)];
    expect(put(some, trip('t1', '2027-01-04', 100, 145)).moved).toEqual([]);
    expect(put(some, trip('t3', '2027-01-05', 140, 145)).moved).toEqual([]);
  });
  it('날짜를 바꿔 자리를 옮기면 떠난 자리와 새 자리를 모두 맞춘다', () => {
    const some = [km('t1', '2027-01-04', 100, 124), km('t2', '2027-01-05', 124, 134), km('t3', '2027-01-06', 134, 158), km('t4', '2027-01-07', 158, 182)];
    const { trips, moved } = put(some, km('t2', '2027-01-08', 172, 182));
    expect(seen(trips)).toEqual([['t1', 100, 124, 0, 24], ['t3', 124, 148, 0, 24], ['t4', 148, 172, 0, 24], ['t2', 172, 182, 0, 10]]);
    expect(moved.map(({ id }) => id)).toEqual(['t3', 't4']);
    expect(holes(tripsOf(trips, 'a'))).toEqual([]);
  });
  it('다른 차로 옮기면 앞 차의 뒤를 당긴다', () => {
    const some = [km('t1', '2027-01-04', 100, 124), km('t2', '2027-01-05', 124, 148), { ...km('t3', '2027-01-04', 10, 20), car: 'b' }];
    const { trips } = put(some, { ...km('t1', '2027-01-06', 20, 44), car: 'b' });
    expect(seen(trips)).toEqual([['t2', 100, 124, 0, 24]]);
    expect(seen(trips, 'b')).toEqual([['t3', 10, 20, 0, 10], ['t1', 20, 44, 0, 24]]);
  });
  it('지우면 거리로 적은 뒤의 운행을 당기고, 계기판으로 적은 운행 앞은 빈 거리로 남긴다', () => {
    const some = [km('t1', '2027-01-04', 100, 124), km('t2', '2027-01-05', 124, 148), km('t3', '2027-01-06', 148, 172), trip('t4', '2027-01-07', 172, 230)];
    const { trips, moved } = drop(some, 't2');
    expect(seen(trips)).toEqual([['t1', 100, 124, 0, 24], ['t3', 124, 148, 0, 24], ['t4', 172, 230, 0, 58]]);
    expect(moved.map(({ id }) => id)).toEqual(['t3']);
    expect(holes(tripsOf(trips, 'a')).map(({ km }) => km)).toEqual([24]);
    expect(drop(list, 't2').moved).toEqual([]);
  });
});

describe('바로 앞 운행', () => {
  const list = [trip('t1', '2027-01-04', 100, 140), trip('t2', '2027-01-04', 140, 200), trip('t3', '2027-01-08', 200, 230)];
  it('그날까지의 마지막 운행이다. 고치고 있는 것은 뺀다', () => {
    expect(before(list, 'a', '2027-01-04')?.id).toBe('t2');
    expect(before(list, 'a', '2027-01-04', 't2')?.id).toBe('t1');
    expect(before(list, 'a', '2027-01-09')?.id).toBe('t3');
    expect(before(list, 'a', '2027-01-03')).toBeUndefined();
    expect(before(list, 'b', '2027-01-09')).toBeUndefined();
  });
});

describe('되풀이되는 것', () => {
  it('여러 번 적은 운행이 앞이고, 거리는 마지막 것이다. 개인이 쓴 것은 넣지 않는다', () => {
    const list = [
      trip('t1', '2027-01-04', 100, 124, { go: 24, work: 0 }), trip('t2', '2027-01-05', 124, 149, { go: 25, work: 0 }),
      trip('t3', '2027-01-06', 149, 189, { memo: '보기상사 납품' }), trip('t4', '2027-01-07', 189, 300, { work: 0, memo: '개인 용무' }),
      trip('t5', '2027-01-08', 300, 340, { go: 24, work: 10, memo: '들렀다 옴' }),
    ];
    expect(usual(list, 'a').map(({ use, memo, km, go, work, count }) => [use, memo, km, go, work, count])).toEqual([
      ['go', '', 25, 25, 0, 2], ['mix', '들렀다 옴', 40, 24, 10, 1], ['work', '보기상사 납품', 40, 0, 40, 1],
    ]);
    expect(usual(list, 'a', 1)).toHaveLength(1);
    expect(usual(list, 'b')).toEqual([]);
  });
  it('자주 쓴 사람이 앞이다', () => {
    expect(people([trip('t1', '2027-01-04', 1, 2), trip('t2', '2027-01-05', 2, 3, { who: '박바다' }), trip('t3', '2027-01-06', 3, 4, { who: '박바다' }), trip('t4', '2027-01-06', 4, 5, { who: '' })])).toEqual(['박바다', '김하늘']);
  });
});

describe('기간과 합계', () => {
  it('달, 해, 고른 날의 처음과 끝', () => {
    expect(spanOf('2027-02')).toEqual({ from: '2027-02-01', to: '2027-02-28', name: '2027년 2월' });
    expect(spanOf('2028-02').to).toBe('2028-02-29');
    expect(spanOf('2027')).toEqual({ from: '2027-01-01', to: '2027-12-31', name: '2027년' });
    expect(spanOf('2027-03-31~2027-01-05')).toMatchObject({ from: '2027-01-05', to: '2027-03-31' });
    expect(spanText(spanOf('2027'))).toBe('2027. 1. 1. ~ 12. 31.');
    expect(spanText({ from: '2026-04-01', to: '2027-03-31' })).toBe('2026. 4. 1. ~ 2027. 3. 31.');
  });
  it('기간 안의 것만, 그 차의 것만 날짜 순서로 준다', () => {
    const trips = [trip('t2', '2027-01-31', 140, 200), trip('t1', '2027-01-01', 100, 140), trip('t3', '2027-02-01', 200, 230), { ...trip('t4', '2027-01-02', 1, 2), car: 'b' }];
    expect(rowsOf({ trips }, 'a', '2027-01').map(({ id }) => id)).toEqual(['t1', 't2']);
    expect(rowsOf({ trips }, 'a', '2027').map(({ id }) => id)).toEqual(['t1', 't2', 't3']);
  });
  it('업무용은 출퇴근과 업무를 더한 것이다', () => {
    const sum = sumOf([trip('t1', '2027-01-04', 0, 100, { go: 30, work: 50 }), trip('t2', '2027-01-05', 100, 200, { work: 0 })]);
    expect(sum).toEqual({ all: 200, go: 30, work: 50, use: 80, own: 120 });
    expect(percent(sum)).toBe('40%');
  });
  it('개인이 쓴 거리가 조금이라도 있으면 100% 로 적지 않는다', () => {
    expect(percent({ all: 10000, use: 9999 })).toBe('99.9%');
    expect(percent({ all: 10000, use: 10000 })).toBe('100%');
    expect(percent({ all: 0, use: 0 })).toBe('0%');
    expect(percent({ all: 3, use: 2 })).toBe('66.7%');
  });
  it('보낼 글', () => {
    const data = { ...empty(), name: '보기상사', cars: [{ id: 'a', plate: '12가 3456', kind: '승용' }], trips: [trip('t1', '2027-01-04', 1000, 1040), trip('t2', '2027-01-05', 1040, 1050, { work: 0 })] };
    expect(message(data, data.cars[0], '2027-01')).toBe([
      '[보기상사] 업무용승용차 운행기록부 2027년 1월', '12가 3456 승용', '총 주행 거리 50 km', '업무용 사용거리 40 km (출퇴근 0 km, 일반 업무 40 km)', '업무사용비율 80%', '계기판 1,000 km에서 1,050 km까지',
    ].join('\n'));
  });
  it('결재 칸은 쉼표로 나눈다', () => {
    expect(signers('담당, 팀장 ,대표')).toEqual(['담당', '팀장', '대표']);
    expect(signers('')).toEqual([]);
    expect(signers('가,나,다,라,마')).toHaveLength(4);
  });
});

describe('읽은 자료 고치기', () => {
  it('제 꼴은 그대로 두고, 빈 것에서는 처음 자료가 나온다', () => {
    const data = { name: '보기상사', no: '000-00-00000', title: 'log', sign: '담당', foot: false, by: 'km', cars: [{ id: 'a', plate: '12가 3456', kind: '승용', start: 10 }], trips: [trip('t1', '2027-01-04', 100, 140, { go: 10, work: 20 })] };
    expect(clean(JSON.parse(JSON.stringify(data)))).toEqual(data);
    expect(clean({})).toEqual(empty());
  });
  it('못 읽는 운행은 빼고, 넘치는 거리는 자르고, 차가 없으면 만들어 준다', () => {
    const data = clean({
      cars: [null, { id: 3 }],
      trips: [
        { car: 'z', day: '2027-01-04', from: 10, to: 20, go: 7, work: 9 }, { car: 'z', day: '2027-13-04', from: 10, to: 20 },
        { car: 'z', day: '2027-01-04', from: 20, to: 20 }, { car: 'z', day: '2027-01-04', from: '10', to: 20 }, 'x',
      ],
    });
    expect(data.trips).toHaveLength(1);
    expect(data.trips[0]).toMatchObject({ go: 7, work: 3, by: 'odo', memo: '', who: '' });
    expect(data.cars).toEqual([{ id: 'z', plate: '', kind: '', start: null }]);
  });
});
