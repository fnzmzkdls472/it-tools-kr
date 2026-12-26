// 읽은 표를 한 달치 묶음으로 만들고, 맞지 않는 것과 물어볼 것을 가려내는지
import { describe, expect, it } from 'vitest';
import { packsOf, rivalsOf } from './pay.js';

const sheet = (rows, name = 'Sheet1', more = {}) => ({ name, state: 'visible', hidden: [], merges: [], rows, ...more });
const read = (sheets, more = {}) => packsOf(sheets.map((x, i) => Array.isArray(x) ? sheet(x, `표${i + 1}`) : x), { today: '2026-12-28', ...more });
const short = x => [x.name, x.earn.map(y => `${y.label} ${y.won}`).join(', '), x.cut.map(y => `${y.label} ${y.won}`).join(', '), x.state];

const HEAD = ['성명', '기본급', '식대', '지급합계', '국민연금', '소득세', '공제합계', '실지급액'];
const TITLE = ['2026년 12월 급여대장'];
const KIM = ['김보기', 2800000, 200000, 3000000, 133000, 74350, 207350, 2792650];
const LEE = ['이하늘', 2500000, 200000, 2700000, 118750, 41630, 160380, 2539620];
const SUM = ['합계', 5300000, 400000, 5700000, 251750, 115980, 367730, 5332270];

describe('맞는 대장', () => {
  it('사람마다 항목과 합계를 나누고, 합계 줄과 견준다', () => {
    const [pack, ...rest] = read([[TITLE, HEAD, KIM, LEE, SUM]]);
    expect(rest).toEqual([]);
    expect(pack.people.map(short)).toEqual([['김보기', '기본급 2800000, 식대 200000', '국민연금 133000, 소득세 74350', 'ok'], ['이하늘', '기본급 2500000, 식대 200000', '국민연금 118750, 소득세 41630', 'ok']]);
    expect(pack.people[0].listed).toEqual({ gross: 3000000, cuts: 207350, net: 2792650 });
    expect(pack).toMatchObject({ month: '2026-12', asks: [], loose: [], total: { ok: true, what: 'net', won: 5332270, text: '합계' } });
  });
  it('합계 칸이 없으면 더해서 만들고, 맞춰 볼 것이 없었다고 남긴다', () => {
    const [pack] = read([[TITLE, ['이름', '기본급', '식대', '국민연금', '소득세'], ['김보기', 2800000, 200000, 133000, 74350]]]);
    expect(pack.people[0]).toMatchObject({ state: 'bare', made: { gross: 3000000, cuts: 207350, net: 2792650 }, listed: { gross: null, cuts: null, net: null } });
    expect(pack.total).toBeUndefined();
  });
  it('0원과 빈 항목은 명세서에 넣지 않는다', () => {
    const [pack] = read([[TITLE, ['이름', '기본급', '상여금', '식대', '국민연금', '가불금', '실지급액'], ['김보기', 2800000, 0, '', 133000, '-', 2667000]]]);
    expect(short(pack.people[0])).toEqual(['김보기', '기본급 2800000', '국민연금 133000', 'ok']);
  });
  it('돌려주는 돈은 음수 그대로 적는다', () => {
    const [pack] = read([[TITLE, ['이름', '기본급', '국민연금', '연말정산 소득세', '실지급액'], ['김보기', 2800000, 133000, -210000, 2877000], ['이하늘', 2500000, 118750, 0, 2381250]]]);
    expect(pack.people[0]).toMatchObject({ state: 'ok', made: { cuts: -77000, net: 2877000 } });
  });
  it('회사가 내는 돈은 공제에 넣지 않는다', () => {
    const [pack] = read([[TITLE, ['이름', '기본급', '국민연금', '실지급액', '국민연금(회사)', '산재보험'], ['김보기', 2800000, 133000, 2667000, 133000, 21000]]]);
    expect(short(pack.people[0])).toEqual(['김보기', '기본급 2800000', '국민연금 133000', 'ok']);
  });
});

describe('맞지 않는 대장은 조용히 넘기지 않는다', () => {
  it('항목을 더한 것과 합계가 다른 사람', () => {
    const [pack] = read([[TITLE, HEAD, KIM, ['이하늘', 2500000, 200000, 2750000, 118750, 41630, 160380, 2589620]]]);
    expect(pack.people.map(x => x.state)).toEqual(['ok', 'off']);
    expect(pack.people[1].off).toEqual([{ what: 'gross', there: 2750000, here: 2700000 }]);
  });
  it('1~3원은 끝수라서 대장에 적힌 것을 쓴다', () => {
    const [pack] = read([[TITLE, HEAD, KIM, ['이하늘', 2500000, 200000, 2700000, 118750, 41630, 160380, 2539618]]]);
    expect(pack.people[1]).toMatchObject({ state: 'near', listed: { net: 2539618 } });
  });
  it('합계 줄이 읽은 사람보다 많으면 알린다', () => {
    const [pack] = read([[TITLE, HEAD, KIM, LEE, ['합계', 7800000, 600000, 8400000, 370500, 157610, 528110, 7871890]]]);
    expect(pack.total).toMatchObject({ ok: false, what: 'net', won: 7871890, made: 5332270 });
  });
  it('이름 없이 금액만 적힌 줄은 빼고 알린다. 모두 더한 줄은 합계로 본다', () => {
    const [lost] = read([[TITLE, HEAD, KIM, ['', 2500000, 200000, 2700000, 118750, 41630, 160380, 2539620]]]);
    expect([lost.people.length, lost.loose]).toEqual([1, [{ at: 3, won: 2539620 }]]);
    const [added] = read([[TITLE, HEAD, KIM, LEE, ['', ...SUM.slice(1)]]]);
    expect([added.people.length, added.loose, added.total?.ok]).toEqual([2, [], true]);
  });
  it('금액이 없는 사람의 이름을 알린다', () => {
    const [pack] = read([[TITLE, HEAD, KIM, ['박구름', '', '', '', '', '', '', ''], LEE]]);
    expect([pack.people.map(x => x.name), pack.empty]).toEqual([['김보기', '이하늘'], ['박구름']]);
  });
  it('장기요양이 건강보험보다 큰 대장을 알린다', () => {
    const of = (health, care) => read([[TITLE, ['이름', '기본급', '건강보험', '장기요양보험', '실지급액'], ['김보기', 2800000, health, care, 2800000 - health - care]]])[0].swapped;
    expect([of(100680, 13220), of(13220, 100680)]).toEqual([false, true]);
  });
  it('천 원 단위로 적은 대장은 그렇다고 알린다', () => {
    const of = (text, times) => read([[[...TITLE, '', text], ['이름', '기본급', '국민연금', '실지급액'], ['김보기', 2800 * times, 133 * times, 2667 * times], ['이하늘', 2500 * times, 119 * times, 2381 * times]]])[0].unit;
    expect([of('(단위: 천원)', 1), of('(단위 : 만원)', 0.1)]).toEqual(['천 원', '만 원']);
    expect([of('(단위: 천원)', 1000), of('(단위: 원)', 1000), of('', 1000)]).toEqual([undefined, undefined, undefined]); // 적어 둔 단위보다 금액을 믿는다
    expect(of('', 1)).toBe(''); // 단위를 적지 않았지만 한 달 급여가 2,667원일 수는 없다
  });
});

describe('물어보는 것', () => {
  it('제목이 비어 있는 돈. 금액은 맞으니 이름만 묻는다', () => {
    const [pack] = read([[TITLE, ['성명', '기본급', '', '지급합계', '국민연금', '실지급액'], ['김보기', 2800000, 80000, 2880000, 133000, 2747000], ['이하늘', 2500000, 50000, 2550000, 118750, 2431250]]]);
    expect(pack.asks).toHaveLength(1);
    expect(pack.asks[0]).toMatchObject({ what: 'name', role: 'earn', count: 2, some: [{ name: '김보기', won: 80000 }, { name: '이하늘', won: 50000 }] });
    const { name } = pack.asks[0];
    const [again] = read([[TITLE, ['성명', '기본급', '', '지급합계', '국민연금', '실지급액'], ['김보기', 2800000, 80000, 2880000, 133000, 2747000]]], { kinds: { [name]: { called: '위험수당' } } });
    expect([again.asks, again.people[0].earn[1].label]).toEqual([[], '위험수당']);
  });
  it('모르는 칸도 합계와 맞으면 묻지 않는다', () => {
    const [pack] = read([[TITLE, ['성명', '기본급', '위생', '지급합계', '국민연금', '신협', '공제합계', '실지급액'], ['김보기', 2800000, 80000, 2880000, 133000, 50000, 183000, 2697000], ['이하늘', 2500000, 50000, 2550000, 118750, 30000, 148750, 2401250]]]);
    expect(pack.asks).toEqual([]);
    expect(short(pack.people[0])).toEqual(['김보기', '기본급 2800000, 위생 80000', '국민연금 133000, 신협 50000', 'ok']);
  });
  it('맞춰 볼 합계가 없으면 지급인지 공제인지 묻고, 답한 대로 나눈다', () => {
    const rows = [TITLE, ['성명', '기본급', '기타', '국민연금'], ['김보기', 2800000, 50000, 133000], ['이하늘', 2500000, 30000, 118750]];
    const [pack] = read([rows]);
    expect(pack.asks).toMatchObject([{ what: 'side', text: '기타', count: 2 }]);
    const { name } = pack.asks[0];
    const net = kind => read([rows], { kinds: { [name]: { kind, key: 'other' } } })[0];
    expect([net('earn').people[0].made.net, net('cut').people[0].made.net, net('skip').people[0].made.net]).toEqual([2717000, 2617000, 2667000]);
    expect([net('earn').asks, net('cut').asks, net('skip').asks]).toEqual([[], [], []]);
  });
  it('합계 밖에서 준 돈이라고 하면, 아직 이름을 모르는 칸이 남아 있어도 더해서 적는다', () => {
    const head = ['성명', '기본급', '', '상여금', '지급합계', '국민연금', '공제합계', '실지급액'];
    const rows = [TITLE, head, ['김보기', 2800000, 70000, 500000, 2870000, 133000, 133000, 2737000], ['이하늘', 2500000, 50000, 400000, 2550000, 118750, 118750, 2431250]];
    const [{ asks }] = read([rows]);
    const [gone, blank] = ['gone', 'name'].map(what => asks.find(x => x.what === what));
    const kinds = { [gone.name]: { kind: gone.role, key: gone.key, beyond: true } };
    const [one, two] = [kinds, { ...kinds, [blank.name]: { called: '야간수당' } }].map(x => read([rows], { kinds: x })[0]);
    expect(one.asks.map(x => x.what)).toEqual(['name']);
    expect([one, two].map(x => x.people.map(y => [y.made.net, y.state]))).toEqual([[[3237000, 'ok'], [2831250, 'ok']], [[3237000, 'ok'], [2831250, 'ok']]]);
    expect(two.people[0].earn.map(x => [x.label, x.key, Boolean(x.beyond)])).toEqual([['기본급', 'base', false], ['야간수당', 'night', false], ['상여금', 'other', true]]); // 적어 주신 이름으로 무슨 수당인지 안다
  });
  it('합계에 이미 들어 있는 칸을 합계 밖의 돈이라고 하면 두 번 더하지 않는다', () => {
    const rows = [TITLE, ['성명', '기본급', '상여금', '지급합계', '국민연금', '실지급액'], ['김보기', 2800000, 500000, 3300000, 133000, 3167000], ['이하늘', 2500000, 400000, 2900000, 118750, 2781250]];
    const [{ tables: [{ names }] }] = read([rows]);
    const [pack] = read([rows], { kinds: { [names[2]]: { kind: 'earn', key: 'other', beyond: true } } });
    expect(pack.people.map(x => [x.made.net, x.state, x.earn.some(y => y.beyond)])).toEqual([[3167000, 'ok', false], [2781250, 'ok', false]]);
  });
  it('시트 이름의 달과 표의 달이 다르면 알려 준다', () => {
    expect(read([sheet([['2026년 11월 급여대장'], HEAD, KIM], '12월')])[0]).toMatchObject({ month: '2026-11', clash: '2026-12' });
  });
  it('같은 달을 적은 시트가 둘이면 맞수로 알려 준다. 금액이 똑같으면 묻지 않는다', () => {
    const other = ['김보기', 2900000, 200000, 3100000, 133000, 74350, 207350, 2892650];
    const packs = read([sheet([TITLE, HEAD, KIM, LEE], '12월'), sheet([TITLE, HEAD, other, LEE], '12월 (2)')]);
    expect(rivalsOf(packs, packs[0]).map(x => x.sheet)).toEqual(['12월 (2)']);
    const same = read([sheet([TITLE, HEAD, KIM, LEE], '12월'), sheet([TITLE, HEAD, KIM, LEE], '인쇄')]);
    expect(rivalsOf(same, same[0])).toEqual([]);
  });
});

describe('어느 시트를 쓸지', () => {
  it('가장 나중 달을 먼저 고르고, 다른 달도 남겨 둔다', () => {
    const packs = read([sheet([['2026년 11월 급여대장'], HEAD, KIM], '11월'), sheet([TITLE, HEAD, KIM], '12월'), sheet([['2026년 10월 급여대장'], HEAD, KIM], '10월')]);
    expect(packs.map(x => x.month)).toEqual(['2026-12', '2026-11', '2026-10']);
  });
  it('숨긴 시트는 보이는 시트가 있으면 읽지 않는다', () => {
    expect(read([sheet([TITLE, HEAD, LEE], '초안', { state: 'hidden' }), sheet([TITLE, HEAD, KIM], '12월')]).map(x => x.sheet)).toEqual(['12월']);
    expect(read([sheet([TITLE, HEAD, LEE], '초안', { state: 'hidden' })]).map(x => x.sheet)).toEqual(['초안']);
  });
  it('초안이라고 적힌 시트는 뒤로 보낸다', () => {
    expect(read([sheet([TITLE, HEAD, LEE], '12월 초안'), sheet([TITLE, HEAD, KIM], '12월')])[0].sheet).toBe('12월');
  });
  it('엑셀에서 숨긴 줄의 사람은 표시해 둔다', () => {
    const [pack] = read([sheet([TITLE, HEAD, KIM, LEE], '12월', { hidden: [3] })]);
    expect(pack.people.map(x => x.hidden)).toEqual([false, true]);
  });
  it('상여만 적은 시트는 상여라고 알린다', () => {
    const packs = read([sheet([TITLE, HEAD, KIM], '12월 급여'), sheet([['2026년 12월'], ['성명', '상여금', '소득세', '실지급액'], ['김보기', 1000000, 60000, 940000]], '12월 상여')]);
    expect(packs.map(x => [x.sheet, x.bonus])).toEqual([['12월 급여', false], ['12월 상여', true]]);
    expect(rivalsOf(packs, packs[0])).toEqual([]);
  });
  it('일한 시간이 다른 시트에 있으면 이름으로 찾아 붙인다', () => {
    const [pack] = read([sheet([TITLE, HEAD, KIM, LEE], '급여'), sheet([['성명', '근무일수', '연장시간'], ['이하늘', 21, 8], ['김보기', 22, 12]], '근태')]);
    expect(pack.also).toBe('근태');
    expect(pack.people.map(x => x.work.map(y => `${y.label} ${y.n}`))).toEqual([['근무일수 22', '연장시간 12'], ['근무일수 21', '연장시간 8']]);
  });
});

describe('사람', () => {
  it('주민등록번호는 태어난 날만 가져오고 번호는 어디에도 남기지 않는다', () => {
    const [pack] = read([[TITLE, ['성명', '주민등록번호', '계좌번호', '기본급', '국민연금', '실지급액'], ['김보기', '900101-1234567', '000-000-000000', 2800000, 133000, 2667000]]]);
    expect(pack.people[0].birth).toBe('1990-01-01');
    const { table: _, ...person } = pack.people[0];
    expect(JSON.stringify(person)).not.toMatch(/1234567|900101|000-000/);
  });
  it('이름에서 직급과 번호를 떼고, 사번과 부서를 가져온다', () => {
    const [pack] = read([[TITLE, ['사번', '부서', '성명', '기본급', '국민연금', '실지급액'], ['0007', '홀', '김 보 기', 2800000, 133000, 2667000], ['0012', '주방', '이하늘 과장', 2500000, 118750, 2381250]]]);
    expect(pack.people.map(x => [x.id, x.dept, x.name, x.rank])).toEqual([['0007', '홀', '김보기', ''], ['0012', '주방', '이하늘', '과장']]);
  });
});

describe('급여대장이 아닌 것', () => {
  it('주문, 거래 내역, 근태표, 빈 시트는 읽지 않는다', () => {
    [
      [['받는 분', '전화', '상품', '금액'], ['김보기', '010-0000-0001', '떡', 30000], ['이하늘', '010-0000-0002', '떡', 45000]],
      [['거래처', '품목', '수량', '공급가액', '세액'], ['가나카페', '원두', 3, 45150, 4515], ['다라상사', '컵', 100, 34000, 3400]],
      [['성명', '1', '2', '3', '4', '5'], ['김보기', 'O', 'O', '', 'O', 'O']],
      [[]],
      [['안녕하세요']],
    ].forEach(rows => expect(read([rows]), JSON.stringify(rows).slice(0, 40)).toEqual([]));
  });
});
