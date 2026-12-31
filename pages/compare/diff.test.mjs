import { describe, expect, it } from 'vitest';
import { bestPair, canon, columnsOf, compare, gapOf, guessKeys, rowName, tableOf } from './diff.js';

const HEAD = ['품번', '품명', '단가', '재고'];
const OLD = [HEAD, ['A-1', '컵', 1000, 5], ['A-2', '접시', 2000, 3], ['A-3', '쟁반', 3000, 1]];
const NEW = [HEAD, ['A-3', '쟁반', 3000, 1], ['A-1', '컵', 1200, 5], ['A-4', '수저', 500, 9]];
function run(x, y, options) {
  const [a, b] = [x, y].map(z => tableOf(Array.isArray(z) ? { rows: z } : z));
  const { both, onlyA, onlyB } = columnsOf(a, b);
  const got = compare(a, b, both, options);
  return { ...got, a, b, both, onlyA, onlyB, names: got.keys.map(n => both[n].name), cells: got.changed.flatMap(z => z.cells.map(c => [rowName(b, 'b', z.b, both, got.keys), c.name, c.from, c.to])), plus: got.added.map(r => rowName(b, 'b', r, both, got.keys)), minus: got.removed.map(r => rowName(a, 'a', r, both, got.keys)) };
}

describe('적는 모양만 다른 것', () => {
  it.each([
    ['1,000원', 1000], ['₩1,000', '1000'], ['2026.1.5', '2026-01-05'], ['2026년 1월 5일', '2026/01/05'], ['2026-01-05 00:00', '2026-01-05'],
    ['010-1234-5678', 1012345678], ['010-1234-5678', '01012345678'], ['123-45-67890', '1234567890'], ['홍 길동', '홍길동'], ['Ａ１', 'A1'],
    ['10%', 0.1], ['0012', 12], ['-1,500', -1500], ['△1,500', -1500], [0.1 + 0.2, 0.3], ['1.50', 1.5], ['', ' '],
  ])('%s 와 %s 는 같다', (x, y) => expect(canon(x)).toBe(canon(y)));
  it.each([['A-1', 'A1'], ['1-2', '12'], [1000, 1001], ['abc', 'ABC'], ['1234567890123456', '1234567890123457'], ['12.5', '125'], ['', 0], ['2026-13-05', '2026-01-05']])('%s 와 %s 는 다르다', (x, y) => expect(canon(x)).not.toBe(canon(y)));
});

describe('견주기', () => {
  it('줄의 차례가 바뀌어도 새로 생긴 줄, 빠진 줄, 달라진 칸을 찾는다', () => {
    const got = run(OLD, NEW);
    expect([got.names, got.cells, got.plus, got.minus, got.same]).toEqual([['품번'], [['A-1', '단가', 1000, 1200]], ['A-4'], ['A-2'], 1]);
  });

  it('칸의 차례가 다르거나 한쪽에만 있는 칸이 있어도 제목으로 짝짓는다', () => {
    const got = run(OLD, [['재고', '품번', '단가', '품명', '비고'], [5, 'A-1', 1000, '컵', '새것'], [3, 'A-2', 2000, '접시', ''], [2, 'A-3', 3000, '쟁반', '']]);
    expect([got.cells, got.onlyB.map(x => x.name), got.onlyA]).toEqual([[['A-3', '재고', 1, 2]], ['비고'], []]);
  });

  it('제목 위에 적힌 글과 날짜는 건너뛴다', () => {
    const got = run([['12월 재고표'], ['2026-12-31'], [], ...OLD], OLD);
    expect([got.a.head, got.same, got.changed.length, got.plus, got.minus]).toEqual([3, 3, 0, [], []]);
    expect(got.a.rows[0].at).toBe(4);
  });

  it('줄을 더하면 밀리는 순번은 견주지 않는다', () => {
    const list = names => [['번호', '이름', '반'], ...names.map((x, i) => [i + 1, x, '가'])];
    const got = run(list(['김하나', '이두리', '박세찬']), list(['최새로', '김하나', '이두리', '박세찬']));
    expect([got.names, got.cells, got.plus, got.skip]).toEqual([['이름'], [], ['최새로'], [0]]);
  });

  it('한 칸으로 가려낼 수 없으면 두 칸을 묶는다', () => {
    const rows = [['날짜', '거래처', '금액']];
    for (const day of ['2026-12-01', '2026-12-02', '2026-12-03']) {
      ['가나상회', '다라상회', '마바상회'].forEach(x => rows.push([day, x, 1000]));
    }
    const next = rows.map(x => [...x]);
    next[5][2] = 7000;
    const got = run(rows, next);
    expect([got.names, got.cells]).toEqual([['날짜', '거래처'], [['2026-12-02, 다라상회', '금액', 1000, 7000]]]);
  });

  it('이름이 같은 줄은 가장 비슷한 것끼리 짝짓는다', () => {
    const rows = [['이름', '전화', '반'], ['김하나', '010-1111-1111', '가'], ['김하나', '010-2222-2222', '나'], ['이두리', '010-3333-3333', '가'], ['박세찬', '010-4444-4444', '가']];
    const next = [rows[0], ['김하나', '010-2222-2222', '다'], ...rows.slice(3), rows[1]];
    const got = run(rows, next, { keys: [0], skip: [] });
    expect([got.cells, got.twice, got.plus, got.minus]).toEqual([[['김하나', '반', '나', '다']], 1, [], []]);
  });

  it('똑같은 줄이 두 번 적힌 것이 한 번으로 줄면 빠진 줄이다', () => {
    const got = run([...OLD, OLD[1]], OLD, { keys: [], skip: [] });
    expect([got.minus.length, got.plus.length, got.same]).toEqual([1, 0, 3]);
  });

  it('가려낼 칸이 없으면 줄 전체로 견준다', () => {
    const got = run([['구분', '내용'], ['가', '나'], ['가', '나'], ['다', '라']], [['구분', '내용'], ['가', '나'], ['가', '나'], ['다', '마']]);
    expect([got.keys, got.plus, got.minus]).toEqual([[], ['다, 마'], ['다, 라']]);
  });

  it('합계 줄은 합계 줄끼리 견준다', () => {
    const total = n => ['', '합계', n, ''];
    const got = run([...OLD, total(6000)], [...OLD, total(6500)]);
    expect([got.cells, got.plus]).toEqual([[['합계', '단가', 6000, 6500]], []]);
  });

  it('모양만 다른 칸은 달라진 칸이 아니고 몇 개인지만 센다', () => {
    const got = run(OLD, OLD.map((x, i) => (i ? [x[0], x[1], x[2].toLocaleString('ko-KR'), x[3]] : x)));
    expect([got.changed, got.looks]).toEqual([[], 3]);
  });

  it('제목이 없는 표는 자리로 짝짓는다', () => {
    const got = run([['컵', 1000], ['접시', 2000]], [['컵', 1000], ['접시', 2500]]);
    expect([got.a.head, got.cells]).toEqual([-1, [['접시', 'B열', 2000, 2500]]]);
  });

  it('위아래로 합친 칸은 아래 줄에도 있는 것으로 본다', () => {
    const rows = [['반', '이름', '회비'], ['가', '김하나', 1], ['', '이두리', 2], ['나', '박세찬', 3]];
    const got = run({ rows, merges: [[1, 0, 2, 0]] }, [rows[0], ['가', '이두리', 2], ['가', '김하나', 1], ['나', '박세찬', 3]]);
    expect([got.cells, got.same]).toEqual([[], 3]);
  });

  it('비고와 금액이 겹치지 않아도 이름으로 짝짓는다', () => {
    const rows = [['이름', '급여'], ['김하나', 1], ['이두리', 2], ['박세찬', 3]];
    const [a, b] = [rows, rows].map(x => tableOf({ rows: x }));
    expect(guessKeys(a, b, columnsOf(a, b).both)).toEqual([0]);
  });

  it('6만 줄도 몇 초 안에 견준다', () => {
    const rows = [HEAD, ...Array.from({ length: 60000 }, (_, i) => [`B${i}`, `물건${i % 900}`, i, i % 7])];
    const next = rows.map(x => [...x]);
    next[777][2] = -1;
    const start = Date.now();
    expect(run(rows, next.reverse().sort((x, y) => (y === next.at(-1) ? 1 : 0) - (x === next.at(-1) ? 1 : 0))).cells.length).toBe(1);
    expect(Date.now() - start).toBeLessThan(8000);
  });
});

it('해나 날짜가 제목인 표를 알아보고, 고른 제목 줄을 따른다', () => {
  const rows = [['이름', 2025, 2026], ['김하나', 5, 9]];
  expect([tableOf({ rows }).head, tableOf({ rows }, -1).head, tableOf({ rows: [['컵', 1000], ['접시', 7]] }).head]).toEqual([0, -1, -1]);
});

it('시트가 여럿이면 이름과 제목이 맞는 것끼리 고른다', () => {
  const sheet = (name, rows) => ({ name, table: tableOf({ rows }) });
  expect(bestPair([sheet('안내', [['글']]), sheet('재고', OLD)], [sheet('재고', NEW), sheet('안내', [['글']])])).toEqual([1, 0]);
});

it('숫자끼리만 차이를 낸다', () => {
  expect([gapOf(1000, 1200), gapOf('1,000', 900), gapOf('2026-01-01', '2026-01-02'), gapOf('가', 1), gapOf('', 5)]).toEqual([200, -100, undefined, undefined, undefined]);
});
