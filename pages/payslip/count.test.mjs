// 일한 날과 시간이 적힌 칸: 시간인지 날인지 분인지 알아내고, 모르면 단위를 지어내지 않는다
import { describe, expect, it } from 'vitest';
import { sayWork, settleWork, timeText, under, worked } from './count.js';
import { nameItem } from './pay.js';

const column = (text, what = '', groups = []) => ({ text, kind: what.split('.')[0] || undefined, key: what.split('.')[1], groups, o: 0 });
const settled = (columns, ...rows) => settleWork(columns, rows.map(cells => ({ cells })));
// 사람마다 '일한 날과 시간' 에 적힐 말
function said(columns, ...rows) {
  const done = settled(columns, ...rows);
  const at = done.map((x, i) => i).filter(i => done[i].kind === 'work');
  return rows.map(cells => worked(done, cells, at, nameItem).map(x => sayWork(x)).join(' · '));
}

describe('적는 말', () => {
  it('소수 두 자리로 떨어지지 않는 시간은 몇 시간 몇 분으로 적는다', () => {
    expect([12, 12.5, 12.25, 12.33, 12.3333, 7.8333, 0.3333, 12.9999, 1234.5].map(timeText)).toEqual(['12시간', '12.5시간', '12.25시간', '12.33시간', '12시간 20분', '7시간 50분', '20분', '13시간', '1,234.5시간']);
  });
  it('제목에 든 단위를 두 번 적지 않는다', () => {
    const say = (label, n, unit) => sayWork({ label, n, unit });
    expect([say('연장근로시간', 12, '시간'), say('연장(분)', 12.5, '시간'), say('휴일 (일)', 1, '일'), say('근무일수', 22, '일'), say('시간', 160, '시간')]).toEqual(['연장근로 12시간', '연장 12.5시간', '휴일 1일', '근무일수 22일', '일한 시간 160시간']);
  });
  it('이름이 같은 칸을 가르려고 앞에서 붙인 이름은 그대로 쓰고, 짝을 지을 때 쓸 본디 이름도 남긴다', () => {
    const columns = settleWork(['연장시간', '연장시간'].map(text => ({ text, groups: [], kind: 'work', key: 'over', o: 0 })), [{ cells: [16, 4] }]).map((x, i) => i ? { ...x, label: '연장시간(2)' } : x);
    const both = worked(columns, [16, 4], [0, 1], x => x.label ?? x.text);
    expect(both.map(x => [x.label, x.name, sayWork(x)])).toEqual([['연장시간', undefined, '연장 16시간'], ['연장시간(2)', '연장시간', '연장(2) 4시간']]);
  });
  it('윗제목이 이름에 벌써 들어 있으면 두 번 붙이지 않는다', () => {
    expect([under('평일', '연장시간'), under('평일', '평일 연장시간'), under(undefined, '연장시간')]).toEqual(['평일 연장시간', '평일 연장시간', '연장시간']);
  });
  it('시간인지 날인지 모르면 숫자까지만 적는다', () => {
    expect(sayWork({ label: '휴일', n: 8, unit: '' })).toBe('휴일 8');
  });
});

describe('시간인지 날인지', () => {
  const holiday = (text, ...list) => said([column(text, 'work.holiday')], ...list.map(x => [x]));
  it('제목이 휴일뿐이면 모른다. 소수가 있으면 시간이다', () => {
    expect([holiday('휴일', 1, 2), holiday('휴일', 1, 4.5), holiday('휴일', 40, 8)]).toEqual([['휴일 1', '휴일 2'], ['휴일 1시간', '휴일 4.5시간'], ['휴일 40시간', '휴일 8시간']]);
  });
  it('제목이나 윗제목에 단위가 적혀 있으면 그대로 따른다', () => {
    expect([holiday('휴일(일)', 1), holiday('휴일(시간)', 1), holiday('휴일시간', 1), holiday('휴일일수', 1)].flat()).toEqual(['휴일 1일', '휴일 1시간', '휴일 1시간', '휴일일수 1일']);
    expect(said([column('휴일', 'work.holiday', ['근로시간'])], [8])).toEqual(['휴일 8시간']);
  });
  it('칸에 단위까지 적었으면 그것을 따른다', () => {
    expect(holiday('휴일', '2일', '1일')).toEqual(['휴일 2일', '휴일 1일']);
    expect(holiday('휴일', '2일', '4시간', 3)).toEqual(['휴일 2일', '휴일 4시간', '휴일 3']); // 한 칸에 섞어 적었다. 숫자뿐인 분은 모른다
  });
  it('출근 칸에 적은 시각은 일한 날수가 아니다', () => {
    expect([said([column('출근', 'work.days')], ['09:00'], ['08:30']), said([column('출근', 'work.days')], [22], [20])]).toEqual([['', ''], ['출근 22일', '출근 20일']]);
  });
});

describe('분으로 적은 시간', () => {
  it('60으로 한 번만 나눈다. 같은 칸에 시간으로 적은 분의 것은 나누지 않는다', () => {
    const want = Array(4).fill('연장 12.5시간');
    ['연장(분)', '연장 (단위:분)', '연장[분]'].forEach(text => expect(said([column(text, 'work.over')], [750], ['750분'], ['12:30'], ['12시간 30분']), text).toEqual(want));
    expect(said([column('분', 'work.over', ['연장'])], [750])).toEqual(['연장 12.5시간']);
  });
  it('시간 칸과 분 칸이 나란하면 하나로 더한다', () => {
    const [time, minute] = [column('근무시간', 'work.hours'), column('분')];
    expect(said([time, minute], [96, 45], [88, ''], ['', 30])).toEqual(['근무 96.75시간', '근무 88시간', '근무 0.5시간']);
    expect(said([time, column('근무분')], [96, 20])).toEqual(['근무 96시간 20분']);
    expect(settled([time, minute], [96, 5805])[1].rest).toBeUndefined(); // 60이 넘으면 앞 칸의 나머지가 아니다
  });
  it('제목은 근무시간인데 60으로 나누어야 금액이 되면 분이다', () => {
    const columns = [column('근무시간', 'work.hours'), column('시급', 'rate.hour'), column('급여', 'earn.base')];
    expect(said(columns, [5760, 10500, 1008000], [420, 11000, 77000])).toEqual(['근무 96시간', '근무 7시간']);
    expect(said(columns, [96, 10500, 1008000], [7, 11000, 77000])).toEqual(['근무 96시간', '근무 7시간']);
  });
  it('한 달보다 긴 시간은 시간이 아니다. 모르는 칸으로 두어 합계로 가린다', () => {
    expect([12540, 744].map(n => settled([column('연장시간', 'work.over')], [n])[0].kind)).toEqual([undefined, 'work']);
  });
});

it('이름이 같은 칸은 윗제목을 붙여 가른다', () => {
  const [weekday, holiday] = ['평일', '휴일'].map(x => column('연장시간', 'work.over', [x]));
  expect(said([weekday, holiday], [16, 4])).toEqual(['평일 연장 16시간 · 휴일 연장 4시간']);
  expect(said([weekday, column('야간시간', 'work.night', ['평일'])], [16, 4])).toEqual(['연장 16시간 · 야간 4시간']);
});
