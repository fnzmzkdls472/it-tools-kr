// 넣어 주는 '점검할 것' 이 칸에 다 들어가고, 법에 적힌 것이 빠지지 않았는지
import { describe, expect, it } from 'vitest';
import { GROUPS, KINDS, MANY, MAX, OFTEN, TRADES, isNumber, newList, rangeText } from './model.js';
import { tradeOf } from './trades.js';

const names = key => KINDS[key].items.map(item => item.name ?? item);

describe('점검표의 종류', () => {
  it.each(Object.keys(KINDS))('%s: 적을 수 있는 길이와 수 안에 든다', (key) => {
    const { group, name, often, place = '' } = KINDS[key];
    const { items } = newList(key);
    expect(key === 'own' || group in GROUPS).toBe(true);
    expect(often in OFTEN).toBe(true);
    expect(name.length).toBeLessThanOrEqual(MAX.name);
    expect(place.length).toBeLessThanOrEqual(MAX.place);
    expect(items.length).toBeLessThanOrEqual(MANY.items);
    expect(items.filter(item => !item.name || item.name.length > MAX.item)).toEqual([]);
    expect(new Set(items.map(item => item.name)).size).toBe(items.length);
    expect(items.map(({ id }) => id)).toEqual(items.map((_, i) => `${i + 1}`));
  });

  it('묶음마다 종류가 있고, 직접 적는 것만 묶음이 없다', () => {
    Object.keys(GROUPS).forEach(group => expect(Object.values(KINDS).some(kind => kind.group === group)).toBe(true));
    expect(Object.keys(KINDS).filter(key => !KINDS[key].group)).toEqual(['own']);
  });

  it('커피 자판기는 식품위생법 시행규칙 별표 17의 칸과 같고, 날짜마다 한 줄씩 적는다', () => {
    expect(names('vending')).toEqual(['내부 청결상태', '정상가동 여부']);
    expect(newList('vending')).toMatchObject({ often: 'day', look: 'lines' });
  });

  it('기계는 안전보건규칙 별표 3에 적힌 것이 앞에 모두 있다', () => {
    const law = {
      forklift: ['제동장치', '조종장치', '하역장치', '유압장치', '바퀴', '전조등', '후미등', '방향지시기', '경보장치'],
      lift: ['비상정지장치', '비상하강', '과부하 방지장치', '아웃트리거', '바퀴', '기울기', '활선작업용 장치', '홈', '금', '깨짐'],
      crane: ['권과방지장치', '경보장치', '브레이크', '클러치', '조정장치', '와이어로프', '지반'],
      conveyor: ['원동기', '풀리', '이탈 방지장치', '비상정지장치', '회전축', '기어', '덮개', '울'],
    };
    for (const [key, words] of Object.entries(law)) {
      const said = names(key).slice(0, KINDS[key].rule).join(' ');
      expect(words.filter(word => !said.includes(word))).toEqual([]);
    }
    expect(Object.keys(KINDS).filter(key => KINDS[key].rule).sort()).toEqual([...Object.keys(law), 'vending'].sort());
  });

  it('업종에 맞춘 것도 칸에 다 들어가고 겹치지 않는다. 오픈이 있으면 마감도 있다', () => {
    for (const [kind, trades] of Object.entries(TRADES)) {
      for (const trade of Object.keys(trades)) {
        const { name, items } = newList(kind, trade);
        const of = `${kind}-${trade}`;
        expect(name.length <= MAX.name && items.length >= 8 && items.length <= 12, of).toBe(true);
        expect(items.filter(item => !item.name || item.name.length > MAX.item), of).toEqual([]);
        expect(new Set(items.map(item => item.name)).size, of).toBe(items.length);
      }
    }
    expect(Object.keys(TRADES.open)).toEqual(Object.keys(TRADES.close));
    expect(Object.keys(TRADES).filter(kind => !KINDS[kind])).toEqual([]);
  });

  it('마감은 어느 업종이나 불 끄고 나가는 것으로 끝난다', () => {
    const ends = [KINDS.close.items, ...Object.values(TRADES.close).map(([, items]) => items)].map(items => items[items.length - 1]);
    expect(new Set(ends)).toEqual(new Set(['불 끄고 경비 켜기']));
  });

  it('업종을 고르면 이름과 점검할 것만 바뀌고, 모르는 업종이면 처음 것을 준다', () => {
    const [cafe, any] = [newList('open', 'cafe'), newList('open')];
    expect([cafe.name, any.name]).toEqual(['카페 오픈 체크리스트', '매장 오픈 체크리스트']);
    expect([cafe.often, cafe.look, cafe.place]).toEqual([any.often, any.look, any.place]);
    expect([tradeOf('open'), tradeOf('open', 'bank'), tradeOf('toilet', 'cafe')]).toEqual([undefined, undefined, undefined]);
    expect(tradeOf('unmanned', 'laundry').name).toBe('셀프빨래방 점검표');
  });

  it('온도의 범위는 식품공전의 냉장과 냉동이다', () => {
    const ranges = Object.keys(KINDS).flatMap(key => newList(key).items).filter(isNumber).map(rangeText);
    expect([...new Set(ranges)].sort()).toEqual(['-18℃ 이하', '0~10℃']);
  });
});
