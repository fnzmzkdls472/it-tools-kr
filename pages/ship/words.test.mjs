// 화면에 보이는 말
import { describe, expect, it } from 'vitest';
import { eul } from '../phone/core/josa.js';
import { closed, daily, doubtText, packed, short, title } from './words.js';

const EMPTY = { live: [], aside: [], boxes: [], form: undefined, got: undefined, tracks: [], waiting: false };
const some = (n, one = {}) => Array.from({ length: n }, () => one);

describe('말', () => {
  it('못 읽은 까닭마다 할 일이 적혀 있다', () => {
    ['xls', 'cipher', 'zip', 'torn', 'empty', 'zeros', 'packed', 'other', 'json', 'blank', 'page', 'xlsb', 'long', 'big', 'picture', 'pdf', 'hwp', 'doc', 'ppt', 'rtf', 'mail', 'program', 'owner', 'drm', 'ods', '모르는 것'].forEach((why) => {
      const text = closed(why);
      expect(text, why).toMatch(/[가-힣].*[.]$/);
      expect(text, why).not.toMatch(/undefined|\[object|NaN/);
    });
    expect(closed('long')).toContain('6만 줄');
  });

  it('지금 된 만큼만 제목으로 말한다', () => {
    const say = more => title({ ...EMPTY, ...more });
    expect(say({ live: some(10), boxes: some(8), form: {} })).toBe('8건을 택배사 양식으로 옮겼습니다');
    expect(say({ live: some(10), boxes: some(8), form: { basic: true } })).toBe('8건을 표 하나로 옮겼습니다');
    expect(say({ live: some(1200), boxes: some(1100) })).toBe('주문 1,200줄을 읽었습니다');
    expect(say({ live: some(3), got: { numbers: ['1', '', '2'] } })).toBe('주문 3줄 가운데 2줄에 송장번호를 붙였습니다');
    expect(say({ live: some(3), got: { numbers: ['', '', ''] } })).toBe('아직 붙인 송장번호가 없습니다');
    expect([say({ waiting: true }), say({ aside: some(1) }), say({ tracks: some(1) }), say({ form: {} }), say({})]).toEqual(['비밀번호를 적어 주세요', '새로 보낼 주문이 없습니다', '주문 파일도 넣어 주세요', '양식을 읽었습니다. 이제 주문 파일을 넣어 주세요', '주문을 찾지 못했습니다']);
  });

  it('보아야 할 분이 많으면 여섯 분까지만 적는다', () => {
    const [what, who, how] = doubtText({ kind: 'phone', list: Array.from({ length: 9 }, (_, i) => [`가${i}`, i ? '' : '010-0000-555']) });
    expect([what, who, how]).toEqual(['전화번호가 없거나 자릿수가 이상합니다', '가0(010-0000-555), 가1, 가2, 가3, 가4, 가5 밖에 3분', '쇼핑몰에서 번호를 다시 보세요.']);
    ['phone', 'address', 'shrunk', 'pay', 'claim', 'near', 'far', 'picture'].forEach(kind => expect(doubtText({ kind, list: [['가', '']] })).toHaveLength(3));
  });

  it('긴 이름은 가운데를 줄이고, 여러 가지는 몇 가지인지만', () => {
    expect(short('가'.repeat(34))).toBe('가'.repeat(34));
    expect(short(`${'가'.repeat(40)}.xlsx`)).toBe(`${'가'.repeat(22)}…${'가'.repeat(5)}.xlsx`);
    expect([packed(['귤']), packed(['귤', '배', '감'])]).toEqual(['귤', '귤 밖에 2가지']);
  });

  it('유료 쪽으로 넘기는 글에는 개수만 있고 손님 것은 없다', () => {
    const file = { name: '홍길동 주문.xlsx', info: { type: 'xlsx' } };
    const text = daily({ orders: [{ file }, { file }], live: some(1234, { name: '홍길동' }), boxes: some(1000) });
    expect(text).toContain('쇼핑몰 주문 파일 2개(xlsx), 주문 1,234줄, 택배 1,000건');
    expect(text).not.toContain('홍길동');
    expect(eul('파일')).toBe('파일을');
  });
});
