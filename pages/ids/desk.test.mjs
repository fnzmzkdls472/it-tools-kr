// 칸 하나를 줄마다 본 결과. 이름과 번호는 모두 지어낸 것이다
import { describe, expect, it } from 'vitest';
import { likeFirm, linesOf, plain, probed, reckon, splitOf, tidyOf, twinsOf } from './desk.js';

const TODAY = '2026-12-26';
const column = (kind, list) => ({ kind, rows: list.map((x, at) => ({ at, value: Array.isArray(x) ? x[1] : x, name: Array.isArray(x) ? x[0] : '' })) });
const states = (kind, list) => linesOf(column(kind, list), TODAY).map(x => x.state);

describe('줄마다', () => {
  it('까닭을 하나씩 적는다', () => {
    expect(states('biz', ['000-12-34560', '000-12-34561', '000-12-3456', 'O00-12-34560', '', '미등록', '000-00-00000'])).toEqual(['ok', 'check', 'short', 'letter', 'blank', 'text', 'made']);
    expect(states('person', ['900101-1234567', '901332-1234567', '210101-3000000', '981231-3234567', '900101-1******', '900101-5234567', '8.00E+12'])).toEqual(['check', 'date', 'free', 'late', 'mask', 'check', 'lost']);
  });

  it('앞자리와 뒷자리가 나뉘어 있으면, 앞자리에서 빠진 0을 넣고 본다', () => {
    const [seen, date, same] = linesOf(column('person', ['30405-3234567', '34567-3234567', '030405-3234567']), TODAY);
    expect(seen).toMatchObject({ state: 'check', full: '0304053234567', born: '2003-04-05', foreign: false });
    expect(date).toMatchObject({ state: 'short', digits: '345673234567' });
    expect(tidyOf(seen, true)).toBe('030405-3234567');
    expect(twinsOf([seen, same]).map(x => x.lines.length)).toEqual([2]);
  });

  it('셋, 둘, 다섯으로 나누어 적은 사업자등록번호에 0 셋을 붙여 없던 주민등록번호를 만들지 않는다', () => {
    const front = ['101', '3'.padEnd(6, '0')].join(''); // 끝자리 하나는 앞에 0 셋을 붙이면 주민등록번호의 규칙에 맞는다. 그 번호는 여기에 적지 않는다
    const bare = Array.from({ length: 10 }, (_, i) => `${front}${i}`);
    const dashed = bare.map(x => `${x.slice(0, 3)}-${x.slice(3, 5)}-${x.slice(5)}`);
    const got = kind => dashed.map(x => linesOf(column(kind, [x]), TODAY)[0]);
    expect(got('person').filter(x => x.full || x.maybe || !['short', 'other'].includes(x.state))).toEqual([]);
    expect(got('both').map(x => x.kind)).toEqual(bare.map(() => 'biz'));
    expect(bare.filter(x => linesOf(column('person', [x]), TODAY)[0].state === 'zero').length).toBe(1); // 하이픈이 없으면 정말 0이 빠진 것일 수 있다
  });

  it('외국인등록번호는 따로 표시한다', () => {
    expect(linesOf(column('person', ['900101-5234567', '900101-1234567']), TODAY).map(x => x.foreign)).toEqual([true, false]);
  });

  it('다른 종류의 번호를 적은 칸은 틀렸다고 하기 전에 그것부터 알린다', () => {
    const [firm, person] = linesOf(column('biz', ['000011-0000007', '900101-1234567']), TODAY);
    expect([firm.state, firm.other, person.state, person.other]).toEqual(['other', 'firm', 'other', 'person']);
    expect(linesOf(column('person', ['000011-0000007']), TODAY)[0]).toMatchObject({ state: 'other', other: 'firm' });
  });

  it('둘이 섞인 칸은 자릿수로 가린다', () => {
    const got = linesOf(column('both', ['000-12-34560', '900101-1234567', '000011-0000007', '000-12-3456']), TODAY);
    expect(got.map(x => [x.kind, x.state])).toEqual([['biz', 'ok'], ['person', 'check'], ['firm', 'ok'], ['biz', 'short']]);
  });

  it('앞의 여섯 자리가 날짜로 읽히는 법인등록번호를 사람 것으로 보지 않는다', () => {
    const [old, young] = ['110111-0000002', '190111-3000003']; // 1811년생, 2019년생으로 읽힌다. 일련번호가 0이거나 그 등기소에 있을 수 없이 큰, 지어낸 번호다
    expect(linesOf(column('both', [old, young]), TODAY).map(x => [x.kind, x.state])).toEqual([['firm', 'ok'], ['firm', 'ok']]);
    linesOf(column('person', [old, young]), TODAY).forEach(x => expect(x).toMatchObject({ state: 'other', other: 'firm' }));
    expect(linesOf(column('person', ['110111-0000001']), TODAY)[0].state).toBe('old');
  });

  it('법인등록번호는 등기소와 법인의 종류를 적은 앞자리로 알아본다', () => {
    expect(['110111-0000002', '200111-0000001', '284411-0000001', '110111-3000003'].map(x => likeFirm(x.replace('-', '')))).toEqual([true, true, true, true]);
    // 사람의 번호로 읽히는 것: 2011년 12월 21일, 2020년 1월 13일에 태어난 아이, 등기소가 없는 앞자리
    expect(['111221-3000000', '200113-4000000', '900101-1234567', '000011-0000007'].map(x => likeFirm(x.replace('-', '')))).toEqual([false, false, false, false]);
  });

  it('검사 숫자가 없는 번호를 우연히 맞는 다른 규칙으로 걸지 않는다', () => {
    const list = Array.from({ length: 60 }, (_, i) => `980101-3${String(234500 + i * 7)}`); // 2098년생이라 아직 없는 번호다
    ['person', 'both'].forEach((kind) => {
      const got = linesOf(column(kind, list), '2099-12-31');
      expect(got.filter(x => !['free', 'ok'].includes(x.state)), kind).toEqual([]);
    });
  });

  it('사람이 고른 종류로 다시 본다', () => {
    expect(linesOf(column('biz', ['000011-0000007']), TODAY, 'firm')[0].state).toBe('ok');
  });
});

describe('끝자리를 알아내려는 것', () => {
  it('끝자리만 바꾸어 여럿 적으면 어느 것이 맞는지 답하지 않는다', () => {
    const seen = (list, day = '2099-12-31') => reckon(column('person', list), day).lines.map(x => x.state); // 2098년에 태어난 사람의 번호는 아직 없다
    expect(seen(['980101-3000000'])).toEqual(['ok']);
    expect(seen(['980101-3000000', '980101-3000001'])).toEqual(['ok', 'free']);
    expect(seen(['980101-3000000', '980101-3000001', '980101-3000002', '900101-1234567'])).toEqual(['made', 'made', 'made', 'check']);
    expect(reckon(column('firm', ['000011-0000007', '000011-0000006', '000011-0000005']), TODAY).lines.map(x => x.state)).toEqual(['check', 'check', 'check']); // 차례로 받은 번호일 수 있다. 어느 것이 맞는지만 답하지 않는다
    // 여러 칸에 나누어 적거나, 맨 앞의 0 을 빼고 적어도 함께 센다
    const rest = probed([['980101-3000000'], ['980101-3000001'], ['980101-3000002']].flatMap(list => linesOf(column('both', list), '2099-12-31')));
    expect(rest.map(x => x.state)).toEqual(['made', 'made', 'made']);
    expect(seen(['30405-3234567', '304053234568', '030405-3234569']).every(x => ['made', 'short'].includes(x))).toBe(true);
    // 보지 않는 칸이나 다른 시트에 나누어 적은 것은 찾는 쪽(find.js 의 triedIn)이 세어 준다
    expect(probed(linesOf(column('person', ['980101-3000000', '900101-1234567']), '2099-12-31'), new Set(['980101300000'])).map(x => x.state)).toEqual(['made', 'check']);
    // 사업자등록번호는 끝자리만 다른 것이 나란히 있을 수 있다
    expect(reckon(column('biz', ['000-12-34560', '000-12-34561', '000-12-34562']), TODAY).lines.map(x => x.state)).toEqual(['ok', 'check', 'check']);
  });
});

describe('같은 번호와 같은 이름', () => {
  const lines = linesOf(column('biz', [['별빛상사', '000-12-34560'], ['(주)별빛상사', '0001234560'], ['하늘공방', '000-12-34560'], ['구름식품', '000-81-00009'], ['구름 식품', '000-90-00001'], ['나무', ''], ['바다', '']]), TODAY);

  it('하이픈이 있든 없든 같은 번호로 본다. 빈칸끼리는 같은 번호가 아니다', () => {
    expect(twinsOf(lines).map(x => [x.lines.map(y => y.at), x.names])).toEqual([[[0, 1, 2], ['(주)별빛상사', '하늘공방']]]);
  });

  it('이름이 같은데 번호가 다른 것을 찾는다', () => {
    expect(splitOf(lines).map(x => [x.name, x.lines.map(y => y.at)])).toEqual([['구름식품', [3, 4]]]);
    expect(['㈜별빛 상사', '주식회사 별빛상사', '별빛상사(주)'].map(plain)).toEqual(['별빛상사', '별빛상사', '별빛상사']);
  });

  it('거래마다 한 줄씩 적은 표에서는 번호가 되풀이되는 것을 탈로 보지 않는다', () => {
    const list = Array.from({ length: 9 }, (_, i) => [['별빛', '하늘', '구름'][i % 3], ['000-12-34560', '000-81-00009', '000-90-00001'][i % 3]]);
    const calm = reckon(column('biz', list), TODAY);
    expect([calm.repeated, calm.twins]).toEqual([true, []]);
    const odd = reckon(column('biz', [...list, ['바다', '000-12-34560']]), TODAY);
    expect(odd.twins.map(x => x.names)).toEqual([['별빛', '바다']]);
  });

  it('줄마다 우리 가게를 적은 칸은 몇 줄이든 탈로 보지 않는다. 이름이 다르면 알린다', () => {
    const mine = reckon(column('biz', [['별빛상사', '000-12-34560'], ['별빛상사', '000-12-34560'], ['(주)별빛상사', '0001234560']]), TODAY);
    expect([mine.repeated, mine.twins]).toEqual([true, []]);
    const two = reckon(column('biz', [['별빛상사', '000-12-34560'], ['별빛상사', '000-12-34560'], ['하늘공방', '000-12-34560']]), TODAY);
    expect(two.twins.map(x => x.names)).toEqual([['별빛상사', '하늘공방']]);
  });
});

it('센 것을 모두 더하면 줄 수가 된다', () => {
  const { counts, lines } = reckon(column('person', ['900101-1234567', '901332-1234567', '210101-3000000', '', '900101-1******', '없음', '9001011']), TODAY);
  const { all, ...rest } = counts;
  expect([all, Object.values(rest).reduce((n, x) => n + x, 0)]).toEqual([lines.length, lines.length]);
  expect(rest).toEqual({ ok: 0, none: 2, blank: 1, look: 1, fix: 0, bad: 3 });
});

describe('고쳐 적은 번호', () => {
  const tidy = (kind, value, hyphen) => tidyOf(linesOf(column(kind, [value]), TODAY)[0], hyphen);
  it('모양만 하나로 맞춘다. 숫자를 지어내지 않는다', () => {
    expect([tidy('biz', '0001234560', true), tidy('biz', '000-12-34560', false), tidy('biz', '000-12-34561', true)]).toEqual(['000-12-34560', '0001234560', '000-12-34561']);
    expect([tidy('person', '9001011234567', true), tidy('person', 9001011234567, false)]).toEqual(['900101-1234567', '9001011234567']);
    expect(tidy('biz', 'O00-12-34560', true)).toBe('000-12-34560'); // 글자를 숫자로 바꾸어 맞을 때만
    expect([tidy('biz', 'O00-12-34561', true), tidy('biz', '000-12-3456', true), tidy('biz', '미등록', true), tidy('person', '900101-1******', false)]).toEqual(['O00-12-34561', '000-12-3456', '미등록', '900101-1******']);
  });
});
