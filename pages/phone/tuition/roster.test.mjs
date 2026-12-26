import { describe, expect, it } from 'vitest';
import { periodIn, personOf, roster, sheetsFrom } from './roster.js';

const MONTHS = Array.from({ length: 12 }, (_, i) => `${i + 1}월`);
const full = fee => Array.from({ length: 12 }, () => fee);
const only = (fee, ...months) => full(0).map((_, i) => (months.includes(i + 1) ? fee : 0));
const sheet = (rows, name = '') => [{ name, rows }];
const go = (rows, options) => roster(sheet(rows), { year: 2026, ...options });
const brief = ({ kids }) => kids.map(({ name, won, doubts }) => [name, won.reduce((a, b) => a + b, 0), doubts.map(x => x.kind).join(' ')]);

describe('사람 이름', () => {
  it('띄어 쓴 이름과 뒷말을 가린다', () => {
    expect(personOf('김 보기')).toEqual({ name: '김보기', tail: '' });
    expect(personOf('김보기(초1)')).toEqual({ name: '김보기', tail: '(초1)' });
    expect(personOf('김보기 어린이').name).toBe('김보기');
    expect(personOf('김보기A')).toEqual({ name: '김보기', tail: 'A' });
    expect(personOf('김보기 모').name).toBe('김보기');
    expect(personOf('John Smith').name).toBe('John Smith');
    expect(personOf('남궁보기').name).toBe('남궁보기');
  });
  it('이름이 아닌 것', () => {
    expect(['합계', '소계', '이름', '150,000', '', null, '유치부', '초등부', '1월', '김', '3'].map(personOf).filter(Boolean)).toEqual([]);
  });
});

describe('달이 가로로 늘어선 장부', () => {
  const head = ['번호', '이름', '학년', '보호자', '연락처', ...MONTHS, '합계'];
  it('달마다 낸 돈을 그대로 옮긴다', () => {
    const got = go([
      ['2026년 원비 납부 현황'],
      [],
      head,
      [1, '김보기', '초1', '김어른', '010-0000-0001', ...full(150000), 1800000],
      [2, '이하늘', '7세', '', '', '', '', ...full(130000).slice(2), 1300000],
      ['', '합계', '', '', '', 150000, 150000, ...full(280000).slice(2), 3100000],
    ]);
    expect(got.how).toBe('months');
    expect(brief(got)).toEqual([['김보기', 1800000, ''], ['이하늘', 1300000, '']]);
    expect(got.kids[0]).toMatchObject({ parent: '김어른', relation: '자녀', fee: 150000, old: false });
    expect(got.kids[1].won).toEqual(only(130000, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12));
    expect(got.wrong).toEqual([]);
    expect(got.years).toEqual([2026]);
  });
  it('달을 01, 02 … 로 적은 장부도 열두 달을 모두 읽는다', () => { // 숫자 1~12 에 '00' 서식을 준 엑셀은 이렇게 읽힌다
    const got = go([['이름', ...MONTHS.map((_, i) => String(i + 1).padStart(2, '0'))], ['김보기', ...full(150000)], ['이하늘', ...full(130000)]]);
    expect(brief(got)).toEqual([['김보기', 1800000, ''], ['이하늘', 1560000, '']]);
  });
  it('냈다는 표시만 있으면 수강료 칸의 돈을 넣는다', () => {
    const got = go([
      ['이름', '수강료', ...MONTHS],
      ['김보기', '150,000', 'O', 'O', 'X', '', '○', '완납', '카드', '1/5', '-', '미납', '휴원', 'v'],
      ['이하늘', '', 'O', 'O', '', '', '', '', '', '', '', '', '', ''],
    ]);
    expect(got.kids[0].won).toEqual(only(150000, 1, 2, 5, 6, 7, 8, 12));
    expect(got.kids[1].doubts).toEqual([{ kind: 'fee', months: [1, 2] }]);
  });
  it('수강료 칸이 있고 달마다 낸 날만 적은 장부', () => {
    const got = go([['이름', '수강료', ...MONTHS], ['김보기', 150000, 5, 7, 5, 5, 6, '', '', '', '', '', '', ''], ['이하늘', 130000, 3, 3, 3, '', '', '', '', '', '', '', '', '']]);
    expect(brief(got)).toEqual([['김보기', 750000, ''], ['이하늘', 390000, '']]);
  });
  it('천 원이나 만 원 단위로 적은 장부', () => {
    expect(go([['이름', ...MONTHS], ['김보기', ...full(150)], ['이하늘', ...full(130)]])).toMatchObject({ unit: 1000, kids: [{ won: full(150000) }, { won: full(130000) }] });
    expect(go([['이름', ...MONTHS], ['김보기', ...full(15)], ['이하늘', ...full(12.5)]])).toMatchObject({ unit: 10000, kids: [{ won: full(150000) }, { won: full(125000) }] });
    expect(go([['원비 (단위: 천원)'], ['이름', ...MONTHS], ['김보기', ...full(20)]]).unit).toBe(1000);
    expect(go([['이름', ...MONTHS], ['김보기', ...full(15)]], { unit: 1000 }).kids[0].won).toEqual(full(15000));
  });
  it('제목이 두 줄인 장부: 합친 칸 아래에 달이 있다', () => {
    const got = go([['번호', '이름', '원비 납부 현황', ...full('')], ['', '', ...MONTHS], [1, '김보기', ...full(150000)]]);
    expect(brief(got)).toEqual([['김보기', 1800000, '']]);
  });
  it('제목이 두 줄인 장부: 달마다 납부일과 금액 칸이 있다', () => {
    const got = go([
      ['이름', '1월', '', '2월', '', '3월', ''],
      ['', '납부일', '금액', '납부일', '금액', '납부일', '금액'],
      ['김보기', '1/5', '150,000', '2/3', '150,000', '', ''],
      ['이하늘', '', '', '2/7', '130,000', '3/2', '130,000'],
    ]);
    expect(got.kids.map(x => x.won.slice(0, 3))).toEqual([[150000, 150000, 0], [0, 130000, 130000]]);
    expect(got.kids.every(x => !x.doubts.length)).toBe(true);
  });
  it('수로만 적은 달과, 엑셀 날짜로 된 달', () => {
    expect(brief(go([['이름', ...MONTHS.map((_, i) => i + 1)], ['김보기', ...full(150000)]]))).toEqual([['김보기', 1800000, '']]);
    expect(brief(go([['이름', '2026-01-01', '2026-02-01', '2026-03-01'], ['김보기', 150000, 150000, 0]]))).toEqual([['김보기', 300000, '']]);
  });
  it('두 해가 함께 있으면 고른 해만 읽고, 있던 해를 알려 준다', () => {
    const rows = [['이름', '25년 11월', '25년 12월', '26년 1월', '26년 2월'], ['김보기', 140000, 140000, 150000, 150000]];
    expect(go(rows)).toMatchObject({ years: [2026, 2025], kids: [{ won: only(150000, 1, 2) }] });
    expect(go(rows, { year: 2025 }).kids[0].won).toEqual(only(140000, 11, 12));
  });
  it('제목에 적힌 해가 다르면 그해 것으로 본다', () => {
    const got = go([['2025년 원비'], ['이름', ...MONTHS], ['김보기', ...full(150000)]]);
    expect(got.years).toEqual([2025]);
    expect(brief(got)).toEqual([['김보기', 0, 'none']]);
  });
  it('합계가 다르면 살펴보게 한다', () => {
    const got = go([['이름', ...MONTHS, '합계'], ['김보기', ...full(150000), 1650000], ['합계', ...full(160000), 0]]);
    expect(got.kids[0].doubts).toEqual([{ kind: 'sum', told: 1650000 }]);
    expect(got.wrong).toHaveLength(12);
    expect(got.wrong[0]).toEqual({ month: 1, told: 160000, got: 150000 });
  });
  it('모르는 말이 든 칸은 그대로 알려 준다', () => {
    const got = go([['이름', ...MONTHS], ['김보기', 150000, '동생할인', '100,000+50,000', ...full(150000).slice(3)]]);
    expect(got.kids[0].won.slice(0, 3)).toEqual([150000, 0, 150000]);
    expect(got.kids[0].doubts).toEqual([{ kind: 'odd', list: [{ month: 2, text: '동생할인' }, { month: 3, text: '100,000+50,000' }] }]);
  });
  it('묶음의 이름과 되풀이된 제목, 소계는 아이가 아니다', () => {
    const got = go([['이름', ...MONTHS], ['유치부'], ['김보기', ...full(150000)], ['소계', ...full(150000)], ['이름', ...MONTHS], ['초등부'], ['이하늘', ...full(130000)], ['합계', ...full(280000)]]);
    expect(brief(got)).toEqual([['김보기', 1800000, ''], ['이하늘', 1560000, '']]);
    expect(got.wrong).toEqual([]);
  });
  it('제목 줄이 없어도 칸의 생김새로 안다', () => {
    expect(brief(go([['김보기', ...full(150000)], ['이하늘', ...full(130000)]]))).toEqual([['김보기', 1800000, ''], ['이하늘', 1560000, '']]);
  });
});

describe('여러 모양의 장부', () => {
  it('3월부터 이듬해 2월까지 적은 장부는 1월과 2월을 이듬해로 본다', () => {
    const rows = [['이름', ...[3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2].map(m => `${m}월`)], ['김보기', ...full(150000)]];
    const got = go(rows);
    expect(got).toMatchObject({ turn: true, years: [2027, 2026] });
    expect(got.kids[0].won).toEqual(only(150000, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12));
    expect(go(rows, { turn: 'same' }).kids[0].won).toEqual(full(150000));
    expect(go([['2025학년도 원비'], ...rows]).kids[0].won).toEqual(only(150000, 1, 2));
  });
  it('달 위에 해를 적은 장부', () => {
    const got = go([['이름', '2025년', '', '2026년', '', ''], ['', '11월', '12월', '1월', '2월', '3월'], ['김보기', 140000, 140000, 150000, 150000, 150000]]);
    expect(got).toMatchObject({ turn: false, years: [2026, 2025] });
    expect(got.kids[0].won).toEqual(only(150000, 1, 2, 3));
  });
  it('표를 옆으로 늘어놓은 시트', () => {
    const got = go([['1월', '', '', '', '2월', '', ''], ['번호', '이름', '금액', '', '번호', '이름', '금액'], [1, '김보기', 150000, '', 1, '김보기', 150000], [2, '이하늘', 130000, '', '', '', '']]);
    expect(got.kids.map(x => [x.name, x.won.slice(0, 2), x.doubts])).toEqual([['김보기', [150000, 150000], []], ['이하늘', [130000, 0], []]]);
    const cards = go([['이름', '1월', '', '2월', ''], ['', '카드', '현금', '카드', '현금'], ['김보기', 150000, '', '', 150000], ['이하늘', 100000, 30000, 130000, '']]);
    expect(cards.kids.map(x => x.won.slice(0, 2))).toEqual([[150000, 150000], [130000, 130000]]);
    const plain = go([['1월', '', '2월', ''], ['이름', '금액', '이름', '금액'], ['김보기', 150000, '이하늘', 130000]]);
    expect(plain.kids.map(x => [x.name, x.won.slice(0, 2)])).toEqual([['김보기', [150000, 0]], ['이하늘', [0, 130000]]]);
  });
  it('이름 칸 옆에 보호자 이름 칸이 있으면 나누지 않는다', () => {
    const got = go([['이름', '이름(보호자)', '1월', '2월', '3월'], ['김보기', '김어른', 150000, 150000, 0]]);
    expect(got.kids.map(x => [x.name, x.parent, x.won[1]])).toEqual([['김보기', '김어른', 150000]]);
  });
  it('달이 세로로, 아이가 가로로 늘어선 표', () => {
    const got = go([['2026년', '김보기', '이하늘', '합계'], ...MONTHS.map(m => [m, 150000, m === '1월' ? '' : 130000, '']), ['합계', 1800000, 1430000, 3230000]]);
    expect(brief(got)).toEqual([['김보기', 1800000, ''], ['이하늘', 1430000, '']]);
    expect(go([['', '김보기', '이하늘'], ['1월', '', ''], ['2월', '', ''], ['3월', 150000, ''], ['4월', 150000, 130000]]).kids.map(x => x.won.slice(0, 4))).toEqual([[0, 0, 150000, 150000], [0, 0, 0, 130000]]);
  });
  it('한 시트에 달을 적은 줄로 나누어 적은 명단', () => {
    const got = go([['이름', '금액'], ['1월'], ['김보기', 150000], ['이하늘', 130000], ['2월', ''], ['김보기', 150000]]);
    expect(got.kids.map(x => x.won.slice(0, 2))).toEqual([[150000, 150000], [130000, 0]]);
  });
  it('시트마다 반이 다르면, 두 반에 있는 아이는 한 아이로 합치고 알린다', () => {
    const one = (name, rows) => ({ name, rows: [['이름', ...MONTHS], ...rows] });
    const got = roster([one('피아노', [['김보기', ...full(150000)], ['이하늘', ...full(150000)]]), one('미술', [['김보기', ...full(100000)]])], { year: 2026 });
    expect(brief(got)).toEqual([['김보기', 3000000, 'joined'], ['이하늘', 1800000, '']]);
  });
  it('다른 시트에 적힌 수강료를 쓴다', () => {
    const got = roster([{ name: '명단', rows: [['이름', '수강료', '학년'], ['김보기', 150000, '초1']] }, { name: '납부', rows: [['이름', ...MONTHS], ['김보기', ...full('O')]] }], { year: 2026 });
    expect(got.kids[0]).toMatchObject({ won: full(150000), fee: 150000, doubts: [] });
  });
  it('한 달 것만 적힌 명단은 그달로 보고, 한 달 수강료로 보라고 하면 고른 달에 다 넣는다', () => {
    const rows = [['2026년 12월 원생 명단'], ['이름', '수강료'], ['김보기', 150000]];
    expect(go(rows)).toMatchObject({ how: 'sheet', month: 12, kids: [{ won: only(150000, 12) }] });
    expect(go(rows, { flat: true })).toMatchObject({ how: 'fee', month: undefined, kids: [{ won: full(150000) }] });
    expect(go([['2026년 3월 2일 기준'], ['이름', '수강료'], ['김보기', 150000]]).how).toBe('fee');
  });
  it('이름을 읽지 못한 줄은 빼지 않고 알려 준다', () => {
    const got = go([['번호', '이름', ...MONTHS], [1, '김보기', ...full(150000)], [2, '김', ...full(130000)], [3, '', ...full(100000)], ['', '합계', ...full(380000)]]);
    expect(got.kids).toHaveLength(1);
    expect(got.lost).toEqual(['2 김 130000 130000', '3 100000 100000 100000']);
  });
  it('한 칸에 두 아이를 적었으면 알린다', () => {
    expect(go([['이름', ...MONTHS], ['김보기, 김하늘', ...full(300000)]]).kids[0].doubts).toEqual([{ kind: 'two', text: '김보기, 김하늘' }]);
  });
  it('돈이 너무 적거나 많으면 알린다', () => {
    expect(brief(go([['이름', '수강료'], ['김보기', 1500000], ['이하늘', 15000000]]))).toEqual([['김보기', 18000000, ''], ['이하늘', 180000000, 'size']]);
  });
});

describe('이름이 같은 아이', () => {
  const head = ['이름', '연락처', ...MONTHS];
  it('번호가 같으면 한 아이로 합친다', () => {
    const got = go([head, ['김보기', '010-0000-0001', ...full(150000)], ['김보기', '010-0000-0001', ...full(80000)]]);
    expect(brief(got)).toEqual([['김보기', 2760000, '']]);
  });
  it('번호가 다르면 따로 두고 살펴보게 한다', () => {
    const got = go([head, ['김보기', '010-0000-0001', ...full(150000)], ['김보기', '010-0000-0002', ...full(80000)]]);
    expect(brief(got)).toEqual([['김보기', 1800000, 'same'], ['김보기', 960000, 'same']]);
  });
  it('모르면 따로 두고, 달이 겹치지 않으면 합치되 알린다', () => {
    expect(brief(go([['이름', ...MONTHS], ['김보기', ...full(150000)], ['김보기', ...full(80000)]]))).toEqual([['김보기', 1800000, 'same'], ['김보기', 960000, 'same']]);
    expect(brief(go([['이름', ...MONTHS], ['김보기', ...only(150000, 1, 2)], ['김보기', ...only(150000, 3)]]))).toEqual([['김보기', 450000, 'joined']]);
  });
  it('이름 뒤에 붙인 글자로 가린 아이는 다른 아이다', () => {
    expect(brief(go([['이름', ...MONTHS], ['김보기1', ...only(150000, 1)], ['김보기2', ...only(150000, 2)]]))).toEqual([['김보기', 150000, 'same'], ['김보기', 150000, 'same']]);
    expect(brief(go([['이름', ...MONTHS], ['김보기(초1)', ...only(150000, 1)], ['김보기(초3)', ...only(150000, 2)]]))).toEqual([['김보기', 150000, 'same'], ['김보기', 150000, 'same']]);
    expect(brief(go([['이름', ...MONTHS], ['김보기A', ...only(150000, 1)], ['김보기B', ...only(150000, 2)]]))).toEqual([['김보기', 150000, 'same'], ['김보기', 150000, 'same']]);
  });
});

describe('돈을 받을 때마다 한 줄씩 적은 장부', () => {
  const head = ['수납일', '원생명', '항목', '금액', '결제수단'];
  it('아이와 달마다 모은다', () => {
    const got = go([
      head,
      ['2026-01-05', '김보기', '수강료', 150000, '카드'],
      ['2026-02-05', '김보기', '수강료', 150000, '현금'],
      ['2026-01-07', '이하늘', '원비', 130000, '이체'],
      ['2026-12-30', '이하늘', '원비', 130000, '이체'],
      ['2027-01-04', '이하늘', '원비', 130000, '이체'],
    ]);
    expect(got.how).toBe('log');
    expect(got.kids.map(x => [x.name, x.won])).toEqual([['김보기', only(150000, 1, 2)], ['이하늘', only(130000, 1, 12)]]);
    expect(got.years).toEqual([2027, 2026]);
  });
  it('교재비와 도복비, 차량비는 빼고 알려 준다', () => {
    const got = go([head, ['2026-01-05', '김보기', '수강료', 150000, ''], ['2026-01-05', '김보기', '교재비', 30000, ''], ['2026-03-05', '김보기', '도복', 50000, ''], ['2026-04-05', '김보기', '교재', 20000, '']]);
    expect(brief(got)).toEqual([['김보기', 150000, '']]);
    expect(got.left).toEqual([{ what: '교재비', count: 2, won: 50000 }, { what: '도복과 용품', count: 1, won: 50000 }]);
  });
  it('돌려준 돈은 뺀다', () => {
    const got = go([head, ['2026-03-05', '김보기', '수강료', 450000, ''], ['2026-05-02', '김보기', '환불', 150000, '']]);
    expect(got.kids[0]).toMatchObject({ won: only(300000, 3), doubts: [{ kind: 'refund' }] });
    expect(go([head, ['2026-03-05', '김보기', '수강료', 450000, ''], ['2026-03-20', '김보기', '수강료', -150000, '']]).kids[0].won).toEqual(only(300000, 3));
  });
  it('날짜가 없는 줄은 넣지 않고 센다', () => {
    const got = go([['원생명', '금액', '수납일'], ['김보기', 150000, '2026-01-05'], ['이하늘', 130000, '']]);
    expect(got.noday).toBe(1);
    expect(brief(got)).toEqual([['김보기', 150000, ''], ['이하늘', 0, 'none']]);
  });
  it('날짜를 첫 줄에만 적었으면 윗줄과 같은 날로 보고, 몇 줄인지 알려 준다', () => {
    const rows = [['날짜', '이름', '금액'], ['2026-01-05', '김보기', 150000], ['', '이하늘', 130000], ['', '박구름', 120000], ['2026-02-05', '김보기', 150000]];
    expect(go(rows)).toMatchObject({ carried: 2, noday: 0 });
    expect(go(rows).kids.map(x => x.won.slice(0, 2))).toEqual([[150000, 150000], [130000, 0], [120000, 0]]);
    expect(go(rows, { gap: 'skip' })).toMatchObject({ carried: 0, noday: 2 });
    expect(go([['이름', '금액', '납부일'], ['김보기', 150000, '1/5'], ['이하늘', 130000, '']])).toMatchObject({ carried: 0, noday: 1 }); // 이름 뒤의 날짜가 비었으면 안 낸 것이다
  });
  it('아직 안 받은 줄은 세지 않는다', () => {
    const got = go([['청구월', '이름', '수강료', '납부여부'], ['1월', '김보기', 150000, '완납'], ['2월', '김보기', 150000, '미납'], ['3월', '김보기', 150000, '완납']]);
    expect(got.kids[0].won).toEqual(only(150000, 1, 3));
  });
  it('달마다 두 번씩 낸 아이는 이름이 같은 두 아이인지 묻는다', () => {
    const rows = [1, 2, 3].flatMap(m => [[`2026-0${m}-05`, '김보기', '', 150000, ''], [`2026-0${m}-06`, '김보기', '', 150000, '']]);
    expect(brief(go([head, ...rows]))).toEqual([['김보기', 900000, 'joined']]);
  });
});

describe('달마다 시트가 하나인 파일', () => {
  const page = (month, rows) => ({ name: `${month}월`, rows: [['이름', '수강료', '납부일', '비고'], ...rows] });
  it('시트의 달로 모으고, 낸 날이 비었으면 안 낸 것으로 본다', () => {
    const got = roster([
      page(1, [['김보기', 150000, '1/5', ''], ['이하늘', 130000, '1/6', '']]),
      page(2, [['김보기', 150000, '2/5', ''], ['이하늘', 130000, '', '미납']]),
      page(3, [['김보기', 150000, '4/1', '늦게 냄']]),
    ], { year: 2026 });
    expect(got.how).toBe('sheet');
    expect(got.kids.map(x => x.won)).toEqual([only(150000, 1, 2, 4), only(130000, 1)]);
  });
  it('낸 날 칸이 없으면 시트의 달에 낸 것으로 본다', () => {
    const got = roster([{ name: '26년 1월', rows: [['이름', '금액'], ['김보기', 150000]] }, { name: '26년 2월', rows: [['이름', '금액'], ['김보기', 150000]] }], { year: 2026 });
    expect(got.kids[0].won).toEqual(only(150000, 1, 2));
  });
  it('낸 표시 칸이 비었으면 안 낸 것이다', () => {
    const got = roster([{ name: '1월', rows: [['이름', '수강료', '납부'], ['김보기', 150000, 'O'], ['이하늘', 130000, '']] }], { year: 2026 });
    expect(got.kids.map(x => x.won[0])).toEqual([150000, 0]);
  });
  it('명단 시트에 적힌 보호자와 학년을 함께 쓴다', () => {
    const got = roster([{ name: '명단', rows: [['이름', '학년', '보호자'], ['김보기', '초3', '김어른'], ['이하늘', '초1', '이어른']] }, { name: '1월', rows: [['이름', '금액'], ['김보기', 150000], ['이하늘', 130000]] }], { year: 2026 });
    expect(got.kids.map(x => [x.name, x.parent, x.old])).toEqual([['김보기', '김어른', true], ['이하늘', '이어른', false]]);
  });
});

describe('금액만 있거나 이름만 있는 명단', () => {
  it('한 달 수강료로 보고, 고른 달에 넣는다', () => {
    const rows = [['이름', '수강료'], ['김보기', 150000], ['이하늘', '13만원']];
    expect(brief(go(rows))).toEqual([['김보기', 1800000, ''], ['이하늘', 1560000, '']]);
    expect(go(rows, { from: 3, to: 5 }).kids[0].won).toEqual(only(150000, 3, 4, 5));
  });
  it('한 해 합계로 보라고 하면 한 줄로 적는다', () => {
    const got = go([['이름', '금액'], ['김보기', 1800000]], { span: 'year' });
    expect(got.kids[0]).toMatchObject({ won: full(0), extra: [{ what: '수업료', won: 1800000 }], doubts: [] });
  });
  it('합계 칸만 있으면 한 해 합계다', () => {
    expect(go([['이름', '연간 합계'], ['김보기', '1,800,000']]).kids[0].extra).toEqual([{ what: '수업료', won: 1800000 }]);
  });
  it('개월 수를 곱한다. 열두 달이면 달마다 적는다', () => {
    const got = go([['이름', '수강료', '개월수'], ['김보기', 150000, 12], ['이하늘', 130000, '10개월']]);
    expect(got.kids[0].won).toEqual(full(150000));
    expect(got.kids[1]).toMatchObject({ won: full(0), extra: [{ what: '수업료', won: 1300000 }] });
  });
  it('이름만 있으면 모두 같은 수강료를 넣는다', () => {
    const got = go([['이름'], ['김보기'], ['이하늘']], { fee: 150000 });
    expect(got.how).toBe('names');
    expect(brief(got)).toEqual([['김보기', 1800000, ''], ['이하늘', 1800000, '']]);
    expect(brief(go([['이름'], ['김보기']]))).toEqual([['김보기', 0, 'none']]);
  });
  it('매달 내는 날은 낸 날이 아니다', () => {
    expect(go([['이름', '수강료', '결제일'], ['김보기', 150000, '매달 5일'], ['이하늘', 130000, '10일']]).how).toBe('fee');
  });
});

describe('공제되는 나이를 넘은 아이', () => {
  const rows = [['이름', '학년', '수강료'], ['김보기', '초3', 150000], ['이하늘', '초2', 150000], ['박구름', '7세', 150000], ['최바다', '중1', 150000], ['정가을', '', 150000]];
  it('체육시설과 예능 학원은 2학년까지다', () => {
    expect(go(rows, { kind: 'sport' }).kids.map(x => x.old)).toEqual([true, false, false, true, false]);
  });
  it('그 밖의 학원은 1학년부터 넘었을 수 있다. 올해 들어간 아이는 들어가기 전에 낸 돈만 된다', () => {
    expect(go(rows, { kind: 'study' }).kids.map(x => x.old)).toEqual([true, true, false, true, false]);
  });
  it('생년월일로도 안다', () => {
    const born = [['이름', '생년월일', '수강료'], ['김보기', '2017-12-31', 150000], ['이하늘', '2018-01-01', 150000]];
    expect(go(born, { kind: 'sport' }).kids.map(x => x.old)).toEqual([true, false]);
  });
});

describe('통장 입금내역과 명단을 맞춘 파일(/excel/deposits)', () => {
  const main = { name: '입금 확인', rows: [['번호', '이름', '반', '한 달 받을 금액', '받을 합계(3달)', '들어온 돈', '차이', '확인(12월 24일까지)', '들어온 날', '입금자 이름'], ['1', '김보기', '초등부', '150000', '450000', '300000', '-150000', '덜 들어옴', '2026-10-02, 2026-12-02', '김형보']] };
  const months = { name: '달마다', rows: [['이름', '2026년 10월', '2026년 11월', '2026년 12월', '모두'], ['김보기', '150000', '', '150000', '300000']] };
  const all = { name: '들어온 돈 모두', rows: [['날짜', '시각', '통장에 찍힌 이름', '들어온 돈', '함께 적힌 글', '누구의 것', '어떻게 알았는지'], ['2026-10-02', '10:00', '김형보', '150000', '', '김보기', '직접 고름']] };
  it('달마다 시트에서 아이마다 낸 달을 읽고, 들어온 돈의 목록은 읽지 않는다', () => {
    const { how, kids } = roster([main, months, all], { year: 2026 });
    expect([how, kids.map(x => [x.name, x.won])]).toEqual(['months', [['김보기', [0, 0, 0, 0, 0, 0, 0, 0, 0, 150000, 0, 150000]]]]);
  });
  it('첫 시트만 붙여 넣으면 받을 돈이 아니라 들어온 돈을 쓴다', () => {
    const { kids } = roster(sheetsFrom(main.rows.map(x => x.join('\t')).join('\n')), { year: 2026 });
    expect(kids.map(x => [x.name, x.won.reduce((a, n) => a + n, 0) + x.extra.reduce((a, y) => a + y.won, 0)])).toEqual([['김보기', 300000]]);
  });
});

describe('붙여 넣은 글', () => {
  const read = (text, options) => roster(sheetsFrom(text), { year: 2026, ...options });
  it('엑셀에서 복사한 글', () => {
    const got = read('이름\t수강료\t1월\t2월\n김보기\t150,000\tO\tO\n이하늘\t130,000\t\tO\n');
    expect(got.kids.map(x => x.won.slice(0, 2))).toEqual([[150000, 150000], [0, 130000]]);
  });
  it('쉼표로 나눈 글', () => {
    expect(read('이름,수강료,보호자\n김보기,150000,김어른\n이하늘,130000,이어른').kids.map(x => [x.name, x.fee, x.parent])).toEqual([['김보기', 150000, '김어른'], ['이하늘', 130000, '이어른']]);
  });
  it('한 줄에 한 명씩 적은 글', () => {
    const got = read('1. 김보기 150,000원 1~12월\n2. 이하늘 13만원 3월부터\n3) 박구름 보호자 박어른 120000 1월, 2월, 5월\n- 최바다 15만');
    expect(got.kids.map(x => [x.name, x.parent, x.won])).toEqual([
      ['김보기', '', full(150000)],
      ['이하늘', '', only(130000, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12)],
      ['박구름', '박어른', only(120000, 1, 2, 5)],
      ['최바다', '', full(0)],
    ]);
    expect(got.kids[3].doubts).toEqual([{ kind: 'none' }]);
  });
  it('낸 달을 아무도 적지 않았으면 고른 달에 넣는다', () => {
    expect(brief(read('김보기 15만\n이하늘 13만', { from: 1, to: 2 }))).toEqual([['김보기', 300000, ''], ['이하늘', 260000, '']]);
  });
  it('이름만 늘어놓은 글', () => {
    expect(read('김보기, 이하늘, 박구름\n최바다', { fee: 100000 }).kids.map(x => x.name)).toEqual(['김보기', '이하늘', '박구름', '최바다']);
  });
  it('달을 적은 말', () => {
    expect(periodIn('김보기 1~3월').months).toEqual([1, 2, 3]);
    expect(periodIn('김보기 11월부터').months).toEqual([11, 12]);
    expect(periodIn('김보기 3월까지').months).toEqual([1, 2, 3]);
    expect(periodIn('김보기 1월 3월 5월').months).toEqual([1, 3, 5]);
    expect(periodIn('김보기 1,3,5월').months).toEqual([1, 3, 5]);
    expect(periodIn('김보기 12개월').months).toHaveLength(12);
    expect(periodIn('김보기 3-6').months).toEqual([3, 4, 5, 6]);
    expect(periodIn('김보기 150,000').months).toBe(undefined);
    expect(periodIn('김보기 010-0000-0001').months).toBe(undefined);
  });
  it('빈 글이나 딴 글', () => {
    ['', '안녕하세요. 원비 납부 안내드립니다.', '안녕하세요 반갑습니다', '올해 아이들 명단입니다', '확인 부탁드려요~'].forEach(text => expect(read(text).kids, text).toEqual([]));
  });
  it('인사말과 부탁하는 말이 섞여 있어도 아이만 읽는다', () => {
    const got = read('원장님 안녕하세요\n아이들 명단입니다\n김보기 15만원 3월부터 냈습니다\n이하늘 13만원 3월부터 엄마예요\n박구름, 최바다입니다\n확인 부탁드려요');
    expect(got.kids.map(x => [x.name, x.parent, x.fee])).toEqual([['김보기', '', 150000], ['이하늘', '', 130000], ['박구름', '', 0], ['최바다', '', 0]]);
  });
});
