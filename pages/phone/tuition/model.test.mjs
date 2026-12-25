import { describe, expect, it } from 'vitest';
import { FIRST, KINDS, blankYear, bornFrom, clean, empty, goodNumber, isReady, linesOf, monthsText, newKid, numberText, refee, split, sumOf, twins, whenText, yearFor } from './model.js';

const full = fee => Array.from({ length: 12 }, () => fee);
const kid = (name, year, values) => newKid({ name, years: { [year]: { ...blankYear(), ...values } } });

describe('어느 해 것인지', () => {
  it('여섯 달까지는 지난해 것을, 그 뒤에는 올해 것을 먼저 보인다', () => {
    expect(yearFor('2027-01-08')).toBe(2026);
    expect(yearFor('2027-06-30')).toBe(2026);
    expect(yearFor('2027-07-01')).toBe(2027);
    expect(yearFor('2026-12-24')).toBe(2026);
  });
  it('그해 말일에 아홉 살이 안 되는 아이가 태어난 첫날', () => {
    expect(bornFrom(FIRST)).toBe('2018-01-01');
    expect(bornFrom(2027)).toBe('2019-01-01');
  });
});

describe('아이 하나의 한 해', () => {
  it('달마다 낸 돈과 한 해 동안 낸 돈을 더한다', () => {
    const one = kid('김보기', 2026, { won: full(150000), extra: [{ what: '급식비', won: 240000 }] });
    expect(sumOf(one, 2026)).toBe(2040000);
    expect(sumOf(one, 2025)).toBe(0);
    expect(whenText(one, 2026)).toBe('1월~12월, 급식비');
    expect(isReady(one, 2026)).toBe(true);
    expect(isReady(one, 2025)).toBe(false);
  });
  it('이어진 달은 묶고 건너뛴 달은 나눈다', () => {
    expect(monthsText([1, 2, 3, 8])).toBe('1월~3월, 8월');
    expect(monthsText([12])).toBe('12월');
    expect(monthsText([1, 3, 5])).toBe('1월, 3월, 5월');
    expect(monthsText([])).toBe('');
  });
  it('증명서에는 낸 달만 적는다', () => {
    const won = full(0);
    won[2] = 150000;
    won[3] = 130000;
    const one = kid('김보기', 2026, { won, extra: [{ what: '특별활동비', won: 50000 }] });
    expect(linesOf(one, 2026)).toEqual([
      { when: '2026. 3.', what: '수업료', won: 150000 },
      { when: '2026. 4.', what: '수업료', won: 130000 },
      { when: '2026. 1.~12.', what: '특별활동비', won: 50000 },
    ]);
  });
  it('한 해 합계만 알면 한 줄로 적는다', () => {
    const one = kid('김보기', 2026, { extra: [{ what: '수업료', won: 1800000 }] });
    expect(linesOf(one, 2026)).toEqual([{ when: '2026. 1.~12.', what: '수업료', won: 1800000 }]);
    expect(whenText(one, 2026)).toBe('한 해 합계');
  });
  it('수강료를 고치면 그 값으로 적은 달만 바뀐다', () => {
    expect(refee([150000, 0, 130000, 150000], 150000, 160000)).toEqual([160000, 0, 130000, 160000]);
    expect(refee([0, 0], 0, 160000)).toEqual([0, 0]);
  });
});

describe('목록', () => {
  it('낸 돈이 있는 아이와 없는 아이를 이름 순서로 나눈다', () => {
    const kids = [kid('한가람', 2026, { won: full(1000) }), kid('김보기', 2026, { won: full(1000) }), newKid({ name: '박구름' })];
    const [ready, rest] = split(kids, 2026);
    expect(ready.map(x => x.name)).toEqual(['김보기', '한가람']);
    expect(rest.map(x => x.name)).toEqual(['박구름']);
    expect(split(kids, 2025)[0]).toEqual([]);
  });
  it('이름이 같은 아이를 안다', () => {
    expect([...twins([{ name: '김보기' }, { name: '이하늘' }, { name: '김보기' }])]).toEqual(['김보기']);
  });
});

describe('사업자등록번호', () => {
  it('숫자만 적어도 가운데 줄을 넣는다', () => {
    expect(numberText(' 0000000000 ')).toBe('000-00-00000');
    expect(numberText('000-00-00000')).toBe('000-00-00000');
    expect(numberText('12345')).toBe('12345');
  });
  it('마지막 숫자가 맞는지 안다', () => {
    expect(goodNumber('123-45-67891')).toBe(true);
    expect(goodNumber('123-45-67890')).toBe(false);
    expect(goodNumber('123-45-678')).toBe(undefined);
  });
});

describe('저장된 것 고치기', () => {
  it('빈 것에서도 처음 자료가 나온다', () => {
    expect(clean({})).toEqual(empty());
  });
  it('제대로 적은 것은 그대로 둔다', () => {
    const data = {
      shop: { name: '보기태권도장', number: '000-00-00000', owner: '김보기', phone: '02-000-0000', address: '보기시 보기로 1' },
      kind: 'sport',
      seal: 'ink',
      photo: 'data:image/png;base64,AAAA',
      ink: { w: 200, h: 80, ink: 'AB' },
      foot: false,
      kids: [kid('이하늘', 2026, { won: full(150000), extra: [{ what: '급식비', won: 1000 }], sent: '2027-01-08', saved: true })],
    };
    expect(clean(structuredClone(data))).toEqual(data);
  });
  it('이상한 것은 빼고 채운다', () => {
    const data = clean({
      kind: 'x',
      seal: 'name',
      photo: 'javascript:1',
      ink: { w: 0 },
      kids: [null, 3, { name: 7, fee: -1, years: { 2026: { won: [1000.4, 'a', -5, 1e9], extra: [{ what: '교재비', won: 1000 }, { what: '급식비', won: 0 }, null], sent: '어제' }, 어느해: {}, 2025: null } }],
    });
    expect(data).toMatchObject({ kind: '', seal: '', photo: '', ink: null, foot: true });
    expect(data.kids).toHaveLength(1);
    expect(data.kids[0]).toMatchObject({ name: '', fee: 0, relation: '' });
    expect(Object.keys(data.kids[0].years)).toEqual(['2026']);
    expect(data.kids[0].years[2026]).toEqual({ look: [], won: [1000, ...full(0).slice(1)], extra: [], sent: '', saved: false });
  });
  it('종류마다 서식에 적는 말은 작성방법에 있는 말이다', () => {
    expect(new Set(Object.values(KINDS).map(x => x.says))).toEqual(new Set(['학원', '체육시설']));
  });
});
