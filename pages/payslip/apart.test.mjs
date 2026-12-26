// 대장에는 적혀 있는데 명세서에 넣지 않은 돈을 말없이 지나치지 않는지
import { describe, expect, it } from 'vitest';
import { apartOf, memosOf } from './apart.js';
import { packsOf } from './pay.js';
import { leftText, paidText, trustText } from './words.js';

const TITLE = ['별빛상사 2026년 12월 급여대장'];
const sheet = (rows, name = '12월') => ({ name, state: 'visible', hidden: [], merges: [], rows });
const read = (rows, kinds) => packsOf([sheet([TITLE, ...rows])], { today: '2026-12-28', kinds })[0];

describe('명세서에 넣지 않은 칸', () => {
  const HEAD = ['성명', '기본급', '식대', '당직', '지급합계', '고용보험', '공제합계', '실지급액', '계좌번호', '비고'];
  const rows = [HEAD, ['김보기', 2299000, 200000, 80000, 2499000, 20000, 20000, 2479000, 110234567890, ''], ['이하늘', 2508000, 200000, 0, 2708000, 20000, 20000, 2688000, 110234567891, '']];
  it('이름을 모르는 돈이 대장의 합계에 빠져 있으면 찾는다. 계좌번호는 돈이 아니다', () => {
    const { left } = apartOf(read(rows));
    expect(left).toEqual(['당직']);
    expect(leftText({ left })).toBe('‘당직’ 칸은 대장의 합계에 들어 있지 않아 명세서에 넣지 않았습니다. 준 돈이나 뺀 돈이면 칸의 뜻을 골라 주세요. ');
  });
  it('손님이 고른 칸은 다시 말하지 않고, 지난번에 고른 것이면 그렇게 알린다', () => {
    const kinds = { '|당직': { kind: 'skip', key: '' } };
    const pack = read(rows, kinds);
    expect(pack.tables[0].names).toContain('|당직');
    expect([apartOf(pack, kinds, kinds), apartOf(pack, {}, kinds)].map(x => [x.left, x.was])).toEqual([[[], []], [[], ['당직']]]);
    expect(leftText({ was: ['당직'] })).toBe('지난번에 고르신 대로 명세서에 넣지 않은 칸: ‘당직’. 넣으시려면 칸의 뜻을 바꿔 주세요. ');
  });
  it('까닭이 여러 가지면 하나로 묶어 말하고, 없으면 말하지 않는다', () => {
    expect(leftText({ veiled: ['직책수당'], left: ['당직'], was: ['기타'] })).toBe('명세서에 넣지 않은 칸이 있습니다: ‘직책수당’(엑셀에서 숨긴 칸), ‘당직’(대장의 합계에 없음), ‘기타’(지난번에 고르신 대로). 준 돈이나 뺀 돈이면 칸의 뜻을 골라 주세요. ');
    expect(leftText({})).toBe('');
  });
});

describe('지난번에 고른 뜻으로 읽은 칸', () => {
  const kinds = { '|기타': { kind: 'cut', key: 'other' } };
  it('합계가 없는 대장이면 맞춰 볼 수 없다고 알린다. 합계로 맞춰 본 대장이면 말하지 않는다', () => {
    const bare = read([['성명', '기본급', '기타', '국민연금'], ['김보기', 2800000, 30000, 133000], ['이하늘', 2500000, 20000, 118750]], kinds);
    expect([apartOf(bare, {}, kinds).read, apartOf(bare, kinds, kinds).read]).toEqual([[['기타', 'cut']], []]);
    expect(trustText([['기타', 'cut']])).toBe('지난번에 고르신 대로 읽은 칸: ‘기타’(뺀 돈). 합계가 없는 대장이라 맞춰 볼 수 없으니, 이번에도 맞는지 보아 주세요. ');
    const whole = read([['성명', '기본급', '기타', '국민연금', '실지급액'], ['김보기', 2800000, 30000, 133000, 2637000], ['이하늘', 2500000, 20000, 118750, 2361250]], kinds);
    expect(apartOf(whole, {}, kinds).read).toEqual([]);
  });
});

describe('통장에 넣은 돈이 실지급액과 다른 대장', () => {
  const HEAD = ['성명', '기본급', '지급합계', '국민연금', '공제합계', '실지급액', '경비정산', '총입금액'];
  it('실지급액 뒤에 경비를 더해 적었으면 그렇다고 알린다', () => {
    const { paid, left } = apartOf(read([HEAD, ['김보기', 2800000, 2800000, 133000, 133000, 2667000, 45000, 2712000], ['이하늘', 2500000, 2500000, 118750, 118750, 2381250, 0, 2381250]]));
    expect([paid, left]).toEqual([{ text: '총입금액', more: ['경비정산'] }, []]);
    expect(paidText(paid)).toBe('‘총입금액’은 실지급액에 ‘경비정산’을 더한 돈입니다. 명세서에는 실지급액만 적으니, 통장에 넣으신 돈과 다르게 보일 수 있습니다.');
  });
  it('이체액이 실지급액과 같으면 말하지 않는다', () => {
    const pack = read([[...HEAD.slice(0, 6), '이체액'], ['김보기', 2800000, 2800000, 133000, 133000, 2667000, 2667000], ['이하늘', 2500000, 2500000, 118750, 118750, 2381250, 2381250]]);
    expect(apartOf(pack).paid).toBeUndefined();
  });
});

describe('무료 엑셀의 메모', () => {
  it('메모를 적은 분을 찾는다. 준 날만 적혀 있으면 메모가 아니다', () => {
    const [pack] = packsOf([sheet([TITLE, ['성명', '기본급', '국민연금', '실지급액', '메모'], ['김보기', 2800000, 133000, 2667000, ''], ['이하늘', 1200000, 57000, 1143000, '준 날 2026-12-15 / 15일치로 셈했습니다'], ['박구름', 2400000, 114000, 2286000, '준 날 2026-12-15 /'], ['최나무', 2400000, 114000, 2286000, '12월 18일에 들어옴']])], { today: '2026-12-28' });
    expect(memosOf(pack)).toEqual(['이하늘', '최나무']);
  });
});
