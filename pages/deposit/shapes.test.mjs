// 있을 법한 장부의 모양들. 받을 돈과 본 결과가 사람마다 바른지 본다
import { describe, expect, it } from 'vitest';
import { bank, file, sheet } from './crowd.mjs';
import { reckon } from './desk.js';

const FOUR = ['김보기', '이하늘', '박구름', '최나무'];
const M = Array.from({ length: 12 }, (_, i) => i + 1);
const PAID = { 김보기: 120000, 이하늘: 100000 }; // 이하늘 님은 회비가 오른 줄 모르고 옛 금액을 보냈다
const RIGHT = { 김보기: '120000 ok', 이하늘: '120000 short', 박구름: '120000 none', 최나무: '120000 none' };
const wide = (list, n) => list.flatMap(x => [x, ...Array.from({ length: n - 1 }, () => '')]);
// 달마다 되풀이되는 칸: cells(m) 은 그 달의 칸들. 9월부터 10만 원에서 12만 원으로 올랐다
const won = m => (m < 9 ? 100000 : 120000);
const rows = (cells, names = FOUR) => names.map(x => [x, ...M.flatMap(m => cells(m, x))]);
// 결과: { 이름: '받을 돈 상태' }
function see(ledger, pays = PAID, { name = '장부.xlsx', month = '2026-12', today = '2026-12-24', ...more } = {}) {
  const sheets = Array.isArray(ledger) ? [sheet('Sheet1', ledger)] : Object.entries(ledger).map(([k, x]) => sheet(k.trimEnd(), x));
  const lines = Object.entries(pays).map(([who, money], i) => [`${month}-0${2 + i}`, who, money]);
  const now = reckon({ files: [bank(lines, { from: `${month}-01`, until: `${month}-20` }), file(2, name, ...sheets)], today, ...more });
  return Object.fromEntries(now.people.map((x, p) => [x.name, `${now.sums[p].want} ${now.sums[p].state}`]));
}

describe('칸에 적은 말이 제목처럼 보이는 장부', () => {
  it('숫자 없이 완납과 미납만 적은 줄도 사람이다', () => {
    const at = x => [['이름', '10월', '11월', '12월'], ['김보기', '완납', '완납', ''], ['이하늘', '완납', '완납', ''], [x, '완납', '미납', ''], ['최나무', '완납', '완납', '']];
    ['박구름', '이산', '보기네'].forEach(x => expect(see(at(x), { 김보기: 100000 })).toEqual({ 김보기: '0 in', 이하늘: '0 none', [x]: '0 none', 최나무: '0 none' }));
    expect(Object.keys(see([['이름', '구분', '결제'], ['김보기', '회원', '완납'], ['이하늘', '학생', '카드'], ['박구름', '회원', '미납']]))).toEqual(FOUR.slice(0, 3));
  });
  it('명단 아래의 모음 표와 셈, 안내는 사람이 아니다', () => {
    const marks = [['이름', '11월', '12월'], ...FOUR.map(x => [x, '완납', ''])];
    [['월', '완납', '미납'], ['반별', '완납', '미납'], ['구분', '인원', '금액']].forEach(x => expect(Object.keys(see([...marks, [], x, ['가', 10, 2], ['나', 8, 4]]))).toEqual(FOUR));
    const dues = [['이름', '회비', '비고'], ...FOUR.map(x => [x, 120000, ''])];
    ['잔액', '지출', '전월 이월', '예산', '미납인원'].forEach(x => expect(see([...dues, [x, 400000, '']]), x).toEqual(RIGHT));
    ['계좌: 보기은행 000-000-000000', '※ 5일까지 보내 주세요', '문의: 총무'].forEach(x => expect(see([...dues, [x, '', '']]), x).toEqual(RIGHT));
    expect(see([['번호', '이름', '회비'], ['', '꿈나무', ''], [1, '김보기', 120000], [2, '이하늘', 120000], ['', '햇살', ''], [3, '박구름', 120000], [4, '최나무', 120000]])).toEqual(RIGHT);
    ['새벽반', '초등부 3명', '월수금', '정회원', '저녁 7시'].forEach(x => expect(see([...dues.slice(0, 3), [x, '', ''], ...dues.slice(3)]), x).toEqual(RIGHT));
  });
  it('이름이 긴 분, 팀, 거래처는 이름만 적혀 있어도 사람이다', () => {
    expect(see([['이름', '11월', '12월'], ['김보기', 50000, ''], ['NGUYEN THI THANH HUONG', '', ''], ['이하늘', 50000, '']], { 김보기: 50000 })).toEqual({ '김보기': '50000 ok', 'NGUYEN THI THANH HUONG': '50000 none', '이하늘': '50000 none' });
    expect(see([['팀명', '참가비', '연락처'], ['김보기', 50000, ''], ['바람팀', '', ''], ['이하늘', 50000, '']], { 김보기: 50000 })).toEqual({ 김보기: '50000 ok', 바람팀: '0 none', 이하늘: '50000 none' });
    expect(Object.keys(see([['거래처', '청구액'], ['하늘식품', 50000], ['초록반', ''], ['보기상사', 50000]]))).toEqual(['하늘식품', '초록반', '보기상사']);
  });
  it('반마다 되풀이되는 제목 줄 아래도 이어서 읽는다', () => {
    const head = [['이름', ...wide(['10월', '11월', '12월'], 2)], ['', ...['수강료', '납부일', '수강료', '납부일', '수강료', '납부일']]];
    const body = names => names.map(x => [x, 120000, '10/5', 120000, '11/5', 120000, '']);
    expect(see([['초등반'], ...head, ...body(FOUR.slice(0, 2)), [], ['중등반'], ...head, ...body(FOUR.slice(2))])).toEqual(RIGHT);
    expect(see([...head, ...body(FOUR.slice(0, 2)), ...head, ...body(FOUR.slice(2))])).toEqual(RIGHT);
  });
  it('옆으로 나란히 놓은 명단은 그 아래에 지출 표가 있어도 둘 다 읽는다', () => {
    ['지출일', '날짜', '사용일'].forEach(x => expect(see([['이름', '회비', '', '이름', '회비'], ['김보기', 120000, '', '박구름', 120000], ['이하늘', 120000, '', '최나무', 120000], [], [x, '내용', '금액'], ['2026-12-03', '간식', 30000]]), x).toEqual(RIGHT));
  });
});

describe('달마다 칸이 있는 장부', () => {
  it('기본 회비 칸보다 그 달의 칸이 먼저다', () => {
    expect(see([['이름', '수강료', ...M.flatMap(m => [`${m}월 수강료`, `${m}월 납부일`])], ...FOUR.map(x => [x, 100000, ...M.flatMap(m => [won(m), m < 12 ? `${m}/5` : ''])])])).toEqual(RIGHT);
    expect(see([['이름', '연회비', '11월 회비', '11월 납부일', '12월 회비', '12월 납부일'], ...FOUR.map(x => [x, 300000, 120000, '11/5', 120000, ''])])).toEqual(RIGHT);
  });
  it('그 달의 교재비와 차량비도 더하고, 납부 합계는 더하지 않는다', () => {
    ['교재비', '교재', '책값', '차량비', '간식비'].forEach(x => expect(see([['이름', '수강료', x, '납부일'], ...FOUR.map(y => [y, 100000, 20000, ''])]), x).toEqual(RIGHT));
    ['납부합계', '납부총액', '청구총액', '총 수강료'].forEach(x => expect(see([['이름', ...M.flatMap(m => [`${m}월 수강료`, `${m}월 납부일`]), x], ...FOUR.map(y => [y, ...M.flatMap(m => [120000, m < 12 ? `${m}/5` : '']), 1320000])]), x).toEqual(RIGHT));
    expect(see([['이름', ...wide(['수강료', '교재비'], 12)], ['', ...M.map(m => `${m}월`), ...M.map(m => `${m}월`)], ...FOUR.map(x => [x, ...M.map(() => 100000), ...M.map(() => 20000)])])).toEqual(RIGHT);
  });
  it('한 해에 두 번씩 나오는 달, 거꾸로 적은 달, 세 줄 제목', () => {
    const years = [['이름', ...wide(['2025년', '2026년'], 12)], ['', ...M.map(m => `${m}월`), ...M.map(m => `${m}월`)]];
    expect(see([...years, ...FOUR.map(x => [x, ...M.map(() => 100000), ...M.map(m => (m < 12 ? 120000 : ''))])])).toEqual(RIGHT);
    expect(see([['이름', '12월', '', '11월', ''], ['', '청구액', '입금액', '청구액', '입금액'], ...FOUR.map(x => [x, 120000, '', 100000, 100000])])).toEqual(RIGHT);
    expect(see([['번호', '이름', '수납 내역', ...M.slice(1).flatMap(() => ['', '']), ''], ['', '', ...wide(M.map(m => `${m}월`), 2)], ['', '', ...M.flatMap(() => ['수강료', '교재비'])], ...FOUR.map((x, i) => [i + 1, x, ...M.flatMap(m => [won(m) - 20000, 20000])])])).toEqual(RIGHT);
  });
  it('여러 모양의 달 이름', () => {
    [m => 202600 + m, m => (202600 + m) / 100, m => `26.${String(m).padStart(2, '0')}`, m => `2026-${String(m).padStart(2, '0')}`, m => `2026년 ${m}월`].forEach(f => expect(see([['이름', ...M.map(f)], ...rows(m => [m < 12 ? won(m) : ''])]), String(f(12))).toEqual(RIGHT));
    expect(see([['이름', '회비', ...M.map(m => `2026-${String(m).padStart(2, '0')}-01`)], ...FOUR.map(x => [x, 120000, ...M.map(m => (m < 12 || x === '최나무' ? 'O' : ''))])])).toEqual({ ...RIGHT, 최나무: '120000 told' });
    expect(see([['이름', ...wide(['1분기', '2분기', '3분기', '4분기'], 2)], ['', ...wide([1, 2, 3, 4], 2).map((_, i) => ['회비', '납부일'][i % 2])], ...FOUR.map(x => [x, 100000, '1/5', 100000, '4/5', 100000, '7/5', 120000, ''])])).toEqual(RIGHT);
    expect(see([['12월 현재', ...wide(['10월', '11월', '12월'], 2)], ['이름', ...wide([1, 2, 3], 2).map((_, i) => ['수강료', '납부일'][i % 2])], ...FOUR.map(x => [x, 100000, '10/5', 120000, '11/5', 120000, ''])])).toEqual(RIGHT);
  });
  it('받았다는 표시의 여러 모양과, 낸 날을 적은 칸', () => {
    ['ㅇ', '◎', 'ㅇㅇ', '납', '○', 'O', '완'].forEach(x => expect(see([['이름', '회비', '11월', '12월'], ...FOUR.map(y => [y, 120000, x, y === '최나무' ? x : ''])]), x).toEqual({ ...RIGHT, 최나무: '120000 told' }));
    ['납부일', '날짜', '일자'].forEach(x => expect(see([['이름', '11월', x, '12월', x], ...FOUR.map(y => [y, 120000, '11/5', 120000, y === '최나무' ? '12/5' : ''])]), x).toEqual({ ...RIGHT, 최나무: '120000 told' }));
    ['12/5 미납', '12/28 예정'].forEach(x => expect(see([['이름', '회비', '12월'], ...FOUR.map(y => [y, 120000, y === '최나무' ? x : ''])]), x).toEqual(RIGHT)); // 아직 받지 않은 것이다
  });
  it('거래처마다 다른 매출과 외상도 볼 달의 것을 읽는다', () => {
    ['', ' 외상', ' 매출', ' 납품'].forEach(x => expect(see([['거래처', `11월${x}`, `12월${x}`], ['하늘식품', 330000, 415000], ['보기상사', 1240000, 950000], ['구름마트', 210000, 220000]], { 하늘식품: 330000, 보기상사: 950000 }), x).toEqual({ 하늘식품: '415000 short', 보기상사: '950000 ok', 구름마트: '220000 none' }));
  });
  it('달마다 줄로 이어 적은 장부는 볼 달의 줄만 읽는다. 아직 없으면 마지막 달의 줄을 읽는다', () => {
    const line = f => [['월', '이름', '수강료', '납부일'], ...[10, 11, 12].flatMap(m => FOUR.map(x => [f(m), x, m < 11 ? 100000 : 120000, m < 12 ? `${m}/5` : '']))];
    [m => `${m}월`, m => m, m => `2026-${m}`].forEach(f => expect(see(line(f)), String(f(12))).toEqual(RIGHT));
    expect(see(line(m => `${m}월`).slice(0, 9))).toEqual(RIGHT);
    expect(see([['11월 회비'], ['이름', '회비', '납부일'], ...FOUR.map(x => [x, 100000, '11/5']), [], ['12월 회비'], ['이름', '회비', '납부일'], ...FOUR.map(x => [x, 120000, ''])])).toEqual(RIGHT);
  });
});

describe('시트가 여럿인 장부', () => {
  const year = (money, last) => [['이름', '회비', ...M.map(m => `${m}월`)], ...FOUR.map(x => [x, money, ...M.map(m => (m < last ? `${m}/5` : ''))])];
  const half = (from, money, last = 12) => [['이름', ...Array.from({ length: 6 }, (_, i) => `${((from + i - 1) % 12) + 1}월`)], ...FOUR.map(x => [x, ...Array.from({ length: 6 }, (_, i) => (from + i < last ? money : ''))])];
  it('해마다 나눈 시트에서는 볼 해의 것을 읽는다', () => {
    [['2025년', '2026년'], ['25년', '26년'], ['25년도 회비', '26년도 회비'], ['회비 2025', '회비 2026']].forEach(([a, b]) => expect(see({ [a]: year(100000, 13), [b]: year(120000, 12) }), b).toEqual(RIGHT));
  });
  it('상반기와 하반기, 분기, 학기로 나눈 시트에서는 볼 달이 든 것을 읽는다', () => {
    [['상반기', '하반기'], ['1~6월', '7~12월'], ['2026년 상반기', '2026년 하반기']].forEach(([a, b]) => expect(see({ [a]: half(1, 100000), [b]: half(7, 120000) }), b).toEqual(RIGHT));
    expect(see({ '1학기': half(3, 100000), '2학기': half(9, 120000) })).toEqual(RIGHT);
    expect(see({ 회원명단: [['이름', '전화'], ...FOUR.map((x, i) => [x, `010-0000-000${i}`])], 상반기: half(1, 100000), 하반기: half(7, 120000) })).toEqual(RIGHT);
  });
  it('지난해 열두 달 시트를 새해 첫 달에 보면 12월 시트를 읽는다', () => {
    const months = Object.fromEntries(M.map(m => [`${m}월`, [['이름', '회비', '납부일'], ...FOUR.map(x => [x, won(m), `${m}/5`])]]));
    expect(see(months, PAID, { month: '2027-01', today: '2027-01-22' })).toEqual(RIGHT);
    expect(see({ ...months, '1월 ': [['이름', '회비', '납부일'], ...FOUR.map(x => [x, 120000, ''])] }, PAID, { month: '2027-01', today: '2027-01-22' })).toEqual(RIGHT);
  });
  it('과목마다 나눈 시트는 모두 읽고, 모두를 더해 놓은 시트가 있으면 그것만 읽는다', () => {
    const subject = money => [['이름', '수강료'], ...FOUR.map(x => [x, money])];
    const both = reckon({ files: [bank([['2026-12-02', '김보기', 120000]]), file(2, '장부.xlsx', sheet('수학', subject(70000)), sheet('영어', subject(50000)))], today: '2026-12-24' });
    expect([both.people.length, both.sums.filter(x => x.state === 'ok').length]).toEqual([8, 2]);
    expect(see({ 전체: subject(120000), 수학: subject(70000), 영어: subject(50000) })).toEqual(RIGHT);
    expect(see({ 명단: subject(120000), 교재비: [['이름', '교재비'], ...FOUR.map(x => [x, 20000])] })).toEqual(RIGHT);
    expect(see({ 회원명단: [['이름', '전화'], ...FOUR.map((x, i) => [x, `010-0000-000${i}`]), ['정바다', '010-0000-0009']], 회비: subject(120000) })).toEqual({ ...RIGHT, 정바다: '0 none' });
  });
  it('이름이 같은 다른 분이 다른 시트에 있으면 둘 다 읽는다', () => {
    const now = reckon({ files: [bank([['2026-12-02', '김보기', 50000]]), file(2, '장부.xlsx', sheet('초1', [['이름', '보호자', '회비'], ['김보기', '강새봄', 50000]]), sheet('초3', [['이름', '보호자', '회비'], ['김보기', '조여름', 50000], ['이하늘', '윤가을', 50000], ['박구름', '장겨울', 50000]]))], today: '2026-12-24' });
    expect([now.people.length, now.asks.length]).toEqual([4, 1]);
  });
});

describe('금액의 모양', () => {
  it('칸에 만원, 점, 띄어 쓴 원을 적은 것', () => {
    ['12만원', '12만', '120.000', '120,000 원', '₩120,000', '월 12만원'].forEach(x => expect(see([['이름', '회비'], ...FOUR.map(y => [y, x])]), x).toEqual(RIGHT));
  });
  it('표 위에 적은 단위', () => {
    expect(see([['', '(단위: 천원)'], ['이름', '수강료'], ...FOUR.map(x => [x, 120])])).toEqual(RIGHT);
    expect(see([['', '(단위: 천원)'], ['거래처', '청구액'], ['하늘식품', 1250], ['보기상사', 3300]], { 하늘식품: 1250000 })).toEqual({ 하늘식품: '1250000 ok', 보기상사: '3300000 none' });
  });
  it('두 달의 청구액이 다르면 마지막 달만 본다', () => {
    const ledger = [['이름', ...wide(['10월', '11월', '12월'], 2)], ['', ...wide([1, 2, 3], 2).map((_, i) => ['청구액', '입금액'][i % 2])], ...FOUR.map(x => [x, 120000, 120000, 120000, '', 100000, ''])];
    const now = reckon({ files: [bank(FOUR.flatMap(x => [['2026-11-25', x, 120000], ['2026-12-20', x, 100000]]).sort()), file(2, '장부.xlsx', sheet('S', ledger))], today: '2026-12-24' });
    expect(now.sums.map(x => `${x.want} ${x.state}`)).toEqual(FOUR.map(() => '100000 ok'));
  });
});
