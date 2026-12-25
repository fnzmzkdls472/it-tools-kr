// 넣은 파일들을 통장과 명단으로 가리고, 볼 달과 기간을 정하고, 누구의 돈인지 맞추는 일
import { describe, expect, it } from 'vitest';
import { asked, bank, bankRows, file, hows, list, of, sheet, states } from './crowd.mjs';
import { halves, payersOf, reckon, roleOf, sheetsOf } from './desk.js';

const TODAY = '2026-12-24';
const run = (files, more = {}) => reckon({ files, today: TODAY, ...more });
const CLUB = [['이름', '회비'], ['김보기', 50000], ['이하늘', 50000], ['박구름', 50000], ['정바다', 70000]];
const DEC = [['2026-12-01', '김보기', 50000], ['2026-12-02', '12월회비이하늘', 50000], ['2026-12-03', '박구름', 30000], ['2026-12-05', '전기요금', -40000], ['2026-12-24', '남모름', 33000]];

describe('통장인지 명단인지', () => {
  it('잔액이 이어지면 통장이고, 이름과 받을 돈이 있으면 명단이다', () => {
    expect([bank(DEC), list(CLUB), file(3, '메모.xlsx', sheet('S', [['오늘 할 일'], ['청소']]))].map(roleOf)).toEqual(['bank', 'list', 'none']);
    expect(roleOf({ ...bank(DEC), role: 'none' })).toBe('none');
  });
  it('받을 돈과 받은 돈이 함께 적힌 수납 장부는 명단이다', () => {
    expect(roleOf(list([['이름', '회비', '입금일', '입금액', '잔액'], ['김보기', 50000, '2026-12-01', 50000, 0], ['이하늘', 50000, '', '', 50000], ['박구름', 50000, '2026-12-03', 30000, 20000]]))).toBe('list');
  });
  it('통장과 명단을 한 파일의 두 시트에 적은 것은 둘로 나눈다', () => {
    const both = file(1, '회비.xlsx', sheet('통장', bankRows(DEC)), sheet('회원', CLUB));
    expect(halves(both)).toEqual(['bank', 'list']);
    expect([bank(DEC), list(CLUB)].map(halves)).toEqual([[], []]);
    const now = run(halves(both).map((role, i) => ({ ...both, id: i + 1, role })));
    expect(states(now)).toEqual({ 김보기: 'ok', 이하늘: 'ok', 박구름: 'short', 정바다: 'none' });
  });
});

describe('맞추기', () => {
  it('덧붙은 말을 떼고 찾고, 모르는 것은 묻는다', () => {
    const now = run([bank(DEC), list(CLUB)]);
    expect(states(now)).toEqual({ 김보기: 'ok', 이하늘: 'ok', 박구름: 'short', 정바다: 'none' });
    expect(asked(now)).toEqual({ 남모름: ['', ''] });
    expect([now.span, now.shown, now.nodue, now.firms]).toEqual([['2026-12'], { from: '2026-12-01', until: '2026-12-24' }, 0, false]);
  });
  it('같은 기간의 파일을 두 번 넣어도 한 번만 센다', () => {
    const now = run([bank(DEC), bank(DEC.slice(0, 3), { id: 3, name: '거래내역 (1).xlsx' }), list(CLUB)]);
    expect([now.twice, of(now, '김보기').got, now.deposits.length]).toEqual([3, 50000, 4]);
  });
  it('금액이 없는 명단은 낼 돈을 받아서 보고, 수량이 있으면 곱한다', () => {
    const names = list([['이름', '수량'], ['김보기', 1], ['이하늘', 2], ['박구름', 1]]);
    const bare = run([bank(DEC), names]);
    expect([bare.nodue, states(bare)]).toEqual([3, { 김보기: 'in', 이하늘: 'in', 박구름: 'in' }]);
    const now = run([bank(DEC), names], { due: 25000 });
    expect([now.nodue, states(now), of(now, '이하늘').want]).toEqual([0, { 김보기: 'over', 이하늘: 'ok', 박구름: 'over' }, 50000]);
  });
  it('고른 답은 줄이 밀려도 그분에게 남고, 명단에서 빠지면 다시 묻는다', () => {
    const lines = [['2026-12-01', '박어른', 70000]];
    const first = run([bank(lines), list(CLUB)]);
    const answers = { 박어른: { who: [first.people[3].key] } };
    expect(states(run([bank(lines), list(CLUB)], { answers })).정바다).toBe('ok');
    expect(states(run([bank(lines), list([CLUB[0], ['새사람', 10000], ...CLUB.slice(1)])], { answers })).정바다).toBe('ok');
    const gone = run([bank(lines), list(CLUB.slice(0, 4))], { answers });
    expect([gone.asks.length, hows(gone).박어른]).toEqual([1, ' ']);
  });
  it('숨기거나 거른 줄은 빼고 몇 줄인지 알린다. 함께 보자고 하면 읽는다', () => {
    const hidden = { ...list(CLUB), sheets: [sheet('명단', CLUB, { hidden: [2, 4] })] };
    const now = run([bank(DEC), hidden]);
    expect([Object.keys(states(now)), now.lists[0].tables[0].table.hidden]).toEqual([['김보기', '박구름'], 2]);
    expect(Object.keys(states(run([bank(DEC), { ...hidden, all: true }])))).toHaveLength(4);
  });
});

describe('볼 달', () => {
  const pay = (month, ...names) => names.map((name, i) => [`${month}-${String(i + 2).padStart(2, '0')}`, name, name === '정바다' ? 70000 : 50000]);
  const THREE = [...pay('2026-10', '김보기', '이하늘', '박구름', '정바다'), ...pay('2026-11', '김보기', '이하늘', '박구름'), ...pay('2026-12', '김보기', '이하늘')];
  const range = { from: '2026-10-01', until: '2026-12-24' };
  it('여러 달이면 마지막 달부터 본다. 함께 고르면 달수만큼 받을 돈으로 본다', () => {
    const now = run([bank(THREE, range), list(CLUB)]);
    expect([now.months.map(x => `${x.key} ${x.count}`), now.span, states(now)]).toEqual([['2026-10 4', '2026-11 3', '2026-12 2'], ['2026-12'], { 김보기: 'ok', 이하늘: 'ok', 박구름: 'none', 정바다: 'none' }]);
    const all = run([bank(THREE, range), list(CLUB)], { span: ['2026-10', '2026-11', '2026-12'], monthly: true });
    expect([of(all, '김보기'), of(all, '박구름')].map(x => [x.got, x.want, x.state])).toEqual([[150000, 150000, 'ok'], [100000, 150000, 'short']]);
  });
  it('막 시작해서 몇 분만 보낸 달은 빼고 보고, 뺐다고 알린다', () => {
    const now = run([bank([...THREE.slice(0, 7), ['2026-12-01', '김보기', 50000]], { ...range, until: '2026-12-02' }), list(CLUB)], { today: '2026-12-02' });
    expect([now.span, now.young]).toEqual([['2026-11'], { key: '2026-12', count: 1, won: 50000 }]);
  });
  it('달마다 나눈 명단이면 볼 달의 시트를 읽는다', () => {
    const book = file(2, '회원.xlsx', sheet('10월', CLUB), sheet('11월', CLUB), sheet('12월', [...CLUB, ['한솔이', 50000]]));
    expect([['2026-11'], ['2026-12']].map(span => sheetsOf(book, span, TODAY).map(x => x.sheet.name))).toEqual([['11월'], ['12월']]);
    expect(run([bank(THREE, range), book], { span: ['2026-11'] }).people).toHaveLength(4);
    expect(run([bank(THREE, range), book]).people).toHaveLength(5);
  });
  it('반마다 나눈 시트는 모두 읽고 시트 이름을 반으로 적는다', () => {
    const book = file(2, '회원.xlsx', sheet('월수금반', CLUB.slice(0, 3)), sheet('화목반', [CLUB[0], ...CLUB.slice(3)]));
    expect(run([bank(DEC), book]).people.map(x => `${x.name} ${x.group}`)).toEqual(['김보기 월수금반', '이하늘 월수금반', '박구름 화목반', '정바다 화목반']);
  });
});

describe('달마다 칸이 묶인 장부', () => {
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const YEAR = [['이름', ...months.flatMap(m => [`${m}월`, ''])], ['', ...months.flatMap(() => ['금액', '납부일'])], ...['김보기', '이하늘', '박구름', '정바다'].map(x => [x, ...months.flatMap(m => [m < 9 ? 100000 : 120000, m < 12 ? `${m}/5` : ''])])];
  const lines = [['2026-12-02', '김보기', 120000], ['2026-12-03', '이하늘', 100000], ['2026-12-04', '박구름', 120000]];
  it('볼 달의 금액과 견준다. 한 달씩만 볼 수 있다', () => {
    const now = run([bank(lines, { from: '2026-12-01', until: '2026-12-24' }), list(YEAR)]);
    expect([states(now), of(now, '이하늘').want, now.split, now.lists[0].tables[0].table.basis]).toEqual([{ 김보기: 'ok', 이하늘: 'short', 박구름: 'ok', 정바다: 'none' }, 120000, true, '12월']);
  });
  it('새해 첫 달에는 지난해 장부의 마지막 금액으로 본다', () => {
    const now = run([bank(lines.map(([day, ...x]) => [day.replace('2026-12', '2027-01'), ...x]), { from: '2027-01-01', until: '2027-01-08' }), list(YEAR)], { today: '2027-01-08' });
    expect([now.span, states(now)]).toEqual([['2027-01'], { 김보기: 'ok', 이하늘: 'short', 박구름: 'ok', 정바다: 'none' }]);
  });
});

describe('다음 달 것을 앞 달 끝에 받는 곳', () => {
  const EARLY = [['2026-11-02', '김보기', 50000], ['2026-11-03', '이하늘', 50000], ['2026-11-26', '김보기', 50000], ['2026-11-28', '이하늘', 50000], ['2026-12-02', '박구름', 50000], ['2026-12-23', '김보기', 50000]];
  const files = [bank(EARLY, { from: '2026-11-01', until: '2026-12-24' }), list(CLUB)];
  it('1일부터 세면 앞 달 끝에 온 돈을 옆에 알려 준다', () => {
    const now = run(files, { span: ['2026-12'] });
    expect([of(now, '이하늘').state, of(now, '이하늘').near.map(x => `${x.day} ${x.won}`), now.early]).toEqual(['none', ['2026-11-28 50000'], 1]);
    expect([of(now, '김보기').state, of(now, '김보기').near, of(now, '정바다').near]).toEqual(['ok', [], []]); // 이미 낸 분에게는 적지 않는다
  });
  it('21일부터 세면 12월은 11월 21일부터 12월 20일까지다', () => {
    const now = run(files, { start: 21 });
    expect([now.months.map(x => `${x.key} ${x.count}`), now.span, now.shown, now.early]).toEqual([['2026-11 2', '2026-12 3', '2027-01 1'], ['2026-12'], { from: '2026-11-21', until: '2026-12-20' }, 0]);
    expect(states(now)).toEqual({ 김보기: 'ok', 이하늘: 'ok', 박구름: 'ok', 정바다: 'none' });
    expect(Array.from(of(now, '김보기').months)).toEqual([['2026-12', 50000]]); // 달마다 시트에도 12월로 적는다
  });
  it('해가 바뀌는 달도 센다', () => {
    const now = run([bank([['2026-12-27', '김보기', 50000], ['2027-01-05', '이하늘', 50000]], { from: '2026-12-01', until: '2027-01-20' }), list(CLUB)], { start: 25, today: '2027-01-20' });
    expect([now.span, now.shown, states(now)]).toEqual([['2027-01'], { from: '2026-12-25', until: '2027-01-20' }, { 김보기: 'ok', 이하늘: 'ok', 박구름: 'none', 정바다: 'none' }]);
  });
});

describe('통장에 없어도 되는 분', () => {
  it('카드나 완납이라고 적힌 분은 따로 두고, 쉬는 분은 뺀다', () => {
    const now = run([bank(DEC), list([['이름', '회비', '납부방법', '비고', '상태'], ['김보기', 50000, '계좌', '', ''], ['이하늘', 50000, '카드', '', ''], ['박구름', 50000, '', '완납', ''], ['정바다', 70000, '카드', '', ''], ['한솔이', 50000, '', '', '휴회']])]);
    expect(states(now)).toEqual({ 김보기: 'ok', 이하늘: 'ok', 박구름: 'short', 정바다: 'told' }); // 카드라고 적혔어도 통장으로 왔으면 센다
    expect([now.people[3].told, now.away]).toEqual(['카드', ['한솔이']]);
  });
  it('볼 달보다 뒤에 들어온 분은 찾지 않는다', () => {
    const now = run([bank(DEC), list([['이름', '회비', '등록일'], ['김보기', 50000, '2026-03-02'], ['이하늘', 50000, '2026-12-01'], ['박구름', 30000, ''], ['정바다', 70000, '2027-01-04']])]);
    expect([states(now), now.people[3].told]).toEqual([{ 김보기: 'ok', 이하늘: 'ok', 박구름: 'ok', 정바다: 'told' }, expect.stringContaining('2027-01-04')]);
  });
  it('달 칸에 낸 표시가 있으면 그달만 통장에 없어도 된다', () => {
    const rows = [['이름', '회비', '11월', '12월'], ['김보기', 50000, 'O', ''], ['이하늘', 50000, 'O', ''], ['박구름', 50000, '', ''], ['정바다', 70000, '', 'O']];
    expect(states(run([bank(DEC), list(rows)]))).toEqual({ 김보기: 'ok', 이하늘: 'ok', 박구름: 'short', 정바다: 'told' });
  });
});

describe('지난번에 받은 파일', () => {
  const OURS = [['번호', '이름', '한 달 받을 금액', '들어온 돈', '차이', '확인(11월 30일까지)', '들어온 날', '입금자 이름'], [1, '김보기', 50000, 50000, 0, '맞음', '2026-11-02', '김형보'], [2, '이하늘', 50000, 0, -50000, '찾지 못함', '', '']];
  const lines = [['2026-12-02', '김형보', 50000], ['2026-12-03', '이하늘', 50000]];
  it('새 명단이 있으면 입금자 이름만 빌려 쓴다', () => {
    const now = run([bank(lines), list(CLUB), file(3, '입금 확인 2026년 11월.xlsx', sheet('입금 확인', OURS))]);
    expect([states(now), now.lent.map(x => [x.file.id, x.ours]), now.people.length]).toEqual([{ 김보기: 'ok', 이하늘: 'ok', 박구름: 'none', 정바다: 'none' }, [[3, true]], 4]);
  });
  it('새 명단이 없으면 그 파일이 명단이다. 지난달의 결과는 읽지 않는다', () => {
    const now = run([bank(lines), file(3, '입금 확인 2026년 11월.xlsx', sheet('입금 확인', OURS))]);
    expect([states(now), now.people.map(x => x.due), now.regular]).toEqual([{ 김보기: 'ok', 이하늘: 'ok' }, [50000, 50000], true]);
  });
  it('파일 이름을 바꾸었어도 우리가 만든 것인 줄 알아본다', () => {
    const now = run([bank(lines), list(CLUB), file(3, '11월 정리.xlsx', sheet('입금 확인', OURS))]);
    expect([now.lent.map(x => x.file.id), now.people.length, of(now, '김보기').state]).toEqual([[3], 4, 'ok']);
  });
  it('이름만 적은 새 명단이면 지난번 파일의 금액은 쓰지 않고 입금자 이름만 쓴다', () => {
    const now = run([bank(lines), list([['이름'], ['김보기'], ['이하늘'], ['박구름']]), file(3, '입금 확인 2026년 11월.xlsx', sheet('입금 확인', OURS))]);
    expect([now.people.length, of(now, '김보기').got, now.lent.length]).toEqual([3, 50000, 1]);
  });
  it('입금자 이름 칸에는 그분의 이름이 아닌 것만 적는다', () => {
    expect(payersOf({ name: '김보기' }, ['김보기', '12월김보기', '김형보', '토스', '12월회비'])).toEqual(['김형보']);
    expect(payersOf({ name: '김보기', names: ['김형보'] }, ['김형보', '박어른'])).toEqual(['김형보', '박어른']);
  });
});

describe('이름이 같은 분', () => {
  const TWINS = [['이름', '회비', '전화', '반'], ['김보기', 50000, '010-0000-0001', '월수금'], ['김보기', 70000, '010-0000-0002', '화목'], ['이하늘', 50000, '010-0000-0003', '화목']];
  it('금액이 다르면 금액으로 가리고, 같으면 묻는다', () => {
    const now = run([bank([['2026-12-01', '김보기', 70000], ['2026-12-02', '이하늘', 50000]]), list(TWINS)]);
    expect([of(now, '김보기').state, of(now, '김보기', 1).state, now.asks.length]).toEqual(['none', 'ok', 0]);
    const same = run([bank([['2026-12-01', '김보기', 50000]]), list(TWINS.map((x, i) => (i === 2 ? [x[0], 50000, ...x.slice(2)] : x)))]);
    expect(asked(same)).toEqual({ 김보기: ['same', '김보기,김보기'] });
  });
  it('답은 그분에게 남는다. 줄이 바뀌어도 다른 김보기에게 옮겨 가지 않는다', () => {
    const rows = TWINS.map((x, i) => (i === 2 ? [x[0], 50000, ...x.slice(2)] : x));
    const lines = bank([['2026-12-01', '김보기', 50000]]);
    const answers = { 김보기: { who: [run([lines, list(rows)]).people[1].key] } };
    const moved = run([lines, list([rows[0], rows[2], rows[3], rows[1]])], { answers }); // 화목반 김보기가 맨 위로 왔다
    expect(moved.people.map((x, p) => `${x.name} ${x.phone} ${moved.sums[p].state}`)).toEqual(['김보기 010-0000-0002 ok', '이하늘 010-0000-0003 none', '김보기 010-0000-0001 none']);
  });
});
