import { describe, expect, it } from 'vitest';
import { rowsOf } from '../../deposit/paste.js';
import { readAll } from './read.js';

const pad = n => String(n).padStart(2, '0');
const at = n => (n === null ? '?' : `${pad(Math.floor(n / 60))}:${pad(n % 60)}`);
const spans = (mark, list) => list.map(([a, b]) => `${mark}${at(a)}~${at(b)}`);
// 칸은 '|' 로, 줄은 줄로 나눈 글을 표로. '#' 로 시작하면 숫자, '/' 는 칸 안의 줄 바꿈
const rowsIn = text => text.trim().split('\n').map(line => line.split('|').map(x => x.trim()).map(x => (/^#[\d.]+$/.test(x) ? Number(x.slice(1)) : x.replaceAll(' / ', '\n'))));
const sheetOf = (text, more) => ({ name: 'Sheet1', state: 'visible', hidden: [], tucked: [], merges: [], rows: rowsIn(text), ...more });
const readFiles = (files, answers) => readAll(files, { today: '2027-02-01', answers });
const read = (text, { file = '근태.xlsx', answers, ...more } = {}) => readFiles([{ name: file, sheets: [sheetOf(text, more)] }], answers);
const paste = (text, answers) => readFiles([{ name: '', sheets: [rowsOf(text.trim())] }], answers);
// 사람마다 '김보기 12-01 08:57~18:04 쉼60, 12-02 쉬는 날'
function said({ people }) {
  return people.map(({ name, days }) => `${name} ${days.map((x) => {
    const shifts = x.one ? `${at(x.shifts[0].in)} 하나` : x.shifts.map(y => `${at(y.in)}~${at(y.out)}`).join('+');
    return [x.date.slice(5), shifts, x.break === null ? '' : `쉼${x.break}`, ...spans('쉼', x.rest), ...spans('나감', x.away), x.only === null ? '' : `${x.only}분`, x.off ? '쉬는 날' : ''].filter(Boolean).join(' ');
  }).join(', ')}`);
}
const asked = ({ asks }) => asks.map(x => x.key);
const noted = ({ notes }) => notes.map(x => `${x.what} ${x.count}`);

describe('하루에 한 줄인 표', () => {
  it('이름, 날짜, 출근, 퇴근, 쉰 시간을 읽고 합계 줄은 세지 않는다', () => {
    const book = read(`
      별빛상사 2026년 12월 출퇴근 기록 | | | | |
      일자 | 성명 | 출근 | 퇴근 | 휴게(분) | 비고
      12/1 | 김보기 | 08:57 | 18:04 | 60 |
      12/2 | 김보기 | | | | 연차
      12/1 | 이하늘 | 16:58 | 02:10 | 30 |
      12/2 | 이하늘 | 17:01 | 익일 02:05 | 30 |
      합계 | | | 32:24 | 180 |`);
    expect(said(book)).toEqual(['김보기 12-01 08:57~18:04 쉼60, 12-02 쉬는 날', '이하늘 12-01 16:58~26:10 쉼30, 12-02 17:01~26:05 쉼30']);
    expect([book.shape, book.from, book.until, book.firm, asked(book), noted(book)]).toEqual(['record', '2026-12-01', '2026-12-02', '별빛상사', [], ['total 1']]);
  });
  it('이름을 첫 줄에만 적었거나 표의 제목에 적은 것도 사람을 찾는다', () => {
    expect(said(read(`
      이름 | 날짜 | 시작 | 종료
      김보기 | 2026-12-01 | 9:00 | 18:00
       | 2026-12-02 | 9:00 | 18:30
      이하늘 | 2026-12-01 | 13:00 | 22:00`))).toEqual(['김보기 12-01 09:00~18:00, 12-02 09:00~18:30', '이하늘 12-01 13:00~22:00']);
    expect(said(read(`
      2026년 12월 | | |
      성명 : 김보기 | | 부서 : 홀 |
      일 | 요일 | 출근 | 퇴근
      1 | 화 | 08:57 | 18:04
      2 | 수 | 08:55 | 18:01`))).toEqual(['김보기 12-01 08:57~18:04, 12-02 08:55~18:01']);
  });
  it('이름 줄과 날짜 줄이 한 칸에 번갈아 있어도 읽는다', () => {
    expect(said(read(`
      2026년 12월 | | |
      이름/날짜 | 출근 | 퇴근 | 휴게
      김보기 | | |
      12/1(화) | 08:57 | 18:04 | 60
      12/2(수) | 08:55 | 18:01 | 60
      이하늘 | | |
      12/1(화) | 16:58 | 02:10 | 30`))).toEqual(['김보기 12-01 08:57~18:04 쉼60, 12-02 08:55~18:01 쉼60', '이하늘 12-01 16:58~26:10 쉼30']);
  });
  it('한쪽만 찍힌 날은 비우고, 짜 둔 시각으로 채우지 않는다', () => {
    const book = read(`
      날짜 | 이름 | 예정출근 | 예정퇴근 | 출근 | 퇴근
      2026-12-01 | 김보기 | 09:00 | 18:00 | 08:57 | 18:04
      2026-12-02 | 김보기 | 09:00 | 18:00 | 08:55 |
      2026-12-03 | 김보기 | 09:00 | 18:00 | |`);
    expect(said(book)).toEqual(['김보기 12-01 08:57~18:04, 12-02 08:55~?, 12-03']);
  });
});

describe('날짜나 이름이 옆으로 늘어선 표', () => {
  it('한 칸에 구간을 적은 것', () => {
    expect(said(read(`
      2026년 12월 근무표 | | | |
      이름 | 1 | 2 | 3 | 4
       | 화 | 수 | 목 | 금
      김보기 | 09:00~18:00 | 9시-18시 | 연차 | 08:57 / 18:04
      이하늘 | 17:00~02:00 | 휴무 | 17-26 |`))).toEqual(['김보기 12-01 09:00~18:00, 12-02 09:00~18:00, 12-03 쉬는 날, 12-04 08:57~18:04', '이하늘 12-01 17:00~26:00, 12-02 쉬는 날, 12-03 17:00~26:00']);
  });
  it('출근과 퇴근을 두 줄로 적은 것', () => {
    expect(said(read(`
      성명 | 구분 | 12/1 | 12/2 | 12/3
      김보기 | 출근 | 08:57 | 08:55 |
       | 퇴근 | 18:04 | 18:01 |
      이하늘 | 출근 | 16:58 | | 17:01
       | 퇴근 | 02:10 | | 02:05`, { file: '2026 출퇴근.xlsx' }))).toEqual(['김보기 12-01 08:57~18:04, 12-02 08:55~18:01', '이하늘 12-01 16:58~26:10, 12-03 17:01~26:05']);
  });
  it('날짜 아래로 이름마다 출근과 퇴근이 있는 것', () => {
    expect(said(read(`
      날짜 | 김보기 | | 이하늘 |
       | 출근 | 퇴근 | 출근 | 퇴근
      2026-12-01 | 08:57 | 18:04 | 16:58 | 02:10
      2026-12-02 | 08:55 | 18:01 | 휴무 |`, { merges: [[0, 1, 0, 2], [0, 3, 0, 4]] }))).toEqual(['김보기 12-01 08:57~18:04, 12-02 08:55~18:01', '이하늘 12-01 16:58~26:10, 12-02 쉬는 날']);
  });
  it('일한 시간만 적은 것은 시각을 지어내지 않는다', () => {
    const book = read(`
      이름 | 1일 | 2일 | 3일 | 4일 | 합계
      김보기 | #8 | #8 | | #4.5 | #20.5
      이하늘 | #5 | | #6 | #6 | #17`, { file: '2026년 12월 근무시간.xlsx' });
    expect(said(book)).toEqual(['김보기 12-01 480분, 12-02 480분, 12-04 270분', '이하늘 12-01 300분, 12-03 360분, 12-04 360분']);
  });
});

describe('하나씩 찍힌 기록', () => {
  it('상태를 보고 짝을 짓는다. 앞뒤로 잘린 것과 이어 두 번 찍은 것은 알린다', () => {
    const book = read(`
      이름 | 일시 | 구분
      김보기 | 2026-12-01 02:03 | 퇴근
      김보기 | 2026-12-01 16:58 | 출근
      김보기 | 2026-12-01 16:59 | 출근
      김보기 | 2026-12-01 20:00 | 외출
      김보기 | 2026-12-01 20:40 | 복귀
      김보기 | 2026-12-02 02:10 | 퇴근
      김보기 | 2026-12-02 17:01 | 출근`);
    expect(said(book)).toEqual(['김보기 12-01 16:58~26:10 나감20:00~20:40, 12-02 17:01~?']);
    expect([noted(book), asked(book)]).toEqual([['twice 1', 'early 1', 'late 1'], []]);
  });
  it('상태가 없으면 처음과 끝으로 보고 묻는다. 답을 바꾸면 둘씩 짝짓는다', () => {
    const text = `
      사번 | 이름 | 날짜 | 시각
      101 | 김보기 | 2026-12-01 | 08:57
      101 | 김보기 | 2026-12-01 | 12:01
      101 | 김보기 | 2026-12-01 | 13:02
      101 | 김보기 | 2026-12-01 | 18:04
      101 | 김보기 | 2026-12-02 | 08:55
      101 | 김보기 | 2026-12-02 | 18:01`;
    const book = read(text);
    expect([said(book), asked(book)]).toEqual([['김보기 12-01 08:57~18:04, 12-02 08:55~18:01'], ['ends', 'turn']]);
    expect(book.people[0].days[0].more).toEqual([721, 782]);
    expect(said(read(text, { answers: { ends: 'pairs' } }))).toEqual(['김보기 12-01 08:57~12:01+13:02~18:04, 12-02 08:55~18:01']);
  });
  it('숫자로 적힌 상태는 짐작하고 묻는다', () => {
    const rows = [1, 2, 3, 4].flatMap(d => [`101 | 김보기 | 2026-12-0${d} 08:5${d} | 0`, `101 | 김보기 | 2026-12-0${d} 18:0${d} | 1`]).join('\n');
    const book = read(`번호 | 이름 | 일시 | 상태\n${rows}`);
    expect([said(book)[0].slice(0, 40), asked(book)]).toEqual(['김보기 12-01 08:51~18:01, 12-02 08:52~18:02', ['modes']]);
    expect(book.asks[0].values.map(x => [x.value, x.count, x.guess])).toEqual([['0', 4, 'in'], ['1', 4, 'out']]);
  });
});

describe('붙여 넣은 글', () => {
  it('날짜나 이름이 앞줄에만 있는 메신저 글', () => {
    expect(said(paste(`
      별빛국밥 2026년 12월 근무
      12/1(화)
      김보기 09:00~18:00
      이하늘 오후 5시 - 새벽 2시 (휴게 30분)
      12/2(수)
      김보기 휴무
      이하늘 1701 - 익일 0205`))).toEqual(['김보기 12-01 09:00~18:00, 12-02 쉬는 날', '이하늘 12-01 17:00~26:00 쉼30, 12-02 17:01~26:05']);
  });
  it('이름 곁의 번호와 부서는 시각으로 보지 않는다', () => {
    const book = paste(`
      2026-12-01 1001 김보기(홀) 0857 1804
      2026-12-01 1002 이하늘(주방) 0851 1802
      2026-12-02 1001 김보기(홀) 0855 1801
      2026-12-02 1002 이하늘(주방) 휴무`);
    expect(said(book)).toEqual(['김보기 12-01 08:57~18:04, 12-02 08:55~18:01', '이하늘 12-01 08:51~18:02, 12-02 쉬는 날']);
    expect(book.people.map(x => x.id)).toEqual(['1001', '1002']);
  });
});

describe('여러 시트와 파일', () => {
  const days = (a, b) => `날짜 | 출근 | 퇴근\n2026-12-01 | ${a} | 18:04\n2026-12-02 | ${b} | 18:01`;
  const book = (sheets, answers) => readFiles([{ name: '근태.xlsx', sheets: sheets.map(([name, text, more]) => sheetOf(text, { name, ...more })) }], answers);
  it('시트 이름이 사람이면 알리고 쓴다', () => {
    const x = book([['김보기', days('08:57', '08:55')], ['이하늘', days('08:51', '08:52')]]);
    expect([said(x), noted(x)]).toEqual([['김보기 12-01 08:57~18:04, 12-02 08:55~18:01', '이하늘 12-01 08:51~18:04, 12-02 08:52~18:01'], ['sheetname 2']]);
  });
  it('날만 적힌 표의 달은 시트 이름에서 찾고, 12월 다음의 1월은 다음 해다', () => {
    const month = d => `이름 | 일 | 출근 | 퇴근\n김보기 | 1 | 08:57 | 18:04\n김보기 | ${d} | 08:55 | 18:01`;
    const x = readFiles([{ name: '2026년 근태.xlsx', sheets: [['11월', 30], ['12월', 31], ['1월', 29]].map(([name, d]) => sheetOf(month(d), { name })) }]);
    expect(x.people[0].days.map(y => y.date)).toEqual(['2026-11-01', '2026-11-30', '2026-12-01', '2026-12-31', '2027-01-01', '2027-01-29']);
    expect(asked(x)).toEqual([]);
  });
  it('출근 시트와 퇴근 시트가 따로여도 하루로 잇는다', () => {
    const side = (label, a, b) => `이름 | 날짜 | ${label}\n김보기 | 2026-12-01 | ${a}\n이하늘 | 2026-12-01 | ${b}`;
    expect(said(book([['출근', side('출근시간', '08:57', '16:58')], ['퇴근', side('퇴근시간', '18:04', '02:10')]]))).toEqual(['김보기 12-01 08:57~18:04', '이하늘 12-01 16:58~26:10']);
  });
  it('같은 기록이 두 시트에 있으면 한 번만 센다', () => {
    const text = 사람 => `이름 | 날짜 | 출근 | 퇴근 | 비고\n${사람} | 2026-12-01 | 08:57 | 18:04 |\n${사람} | 2026-12-02 | 08:55 | 18:01 |`;
    const x = book([['원본', text('김보기')], ['정리본', text('김보기')]]);
    expect([said(x), x.tables.filter(y => y.used).length]).toEqual([['김보기 12-01 08:57~18:04, 12-02 08:55~18:01'], 1]);
  });
});

describe('물음', () => {
  it('해가 없으면 요일로 짐작하고, 답하면 그 달로 옮긴다', () => {
    const text = '이름 | 날짜 | 출근 | 퇴근\n김보기 | 12/1(화) | 08:57 | 18:04\n김보기 | 12/2(수) | 08:55 | 18:01';
    const x = read(text);
    expect([x.from, x.asks]).toEqual(['2026-12-01', [{ key: 'month', need: 'year', sure: true, guess: '2026-12' }]]);
    expect(read(text, { answers: { month: '2025-12' } }).from).toBe('2025-12-01');
  });
  it('숨긴 줄에 기록이 있으면 묻는다', () => {
    const text = '이름 | 날짜 | 출근 | 퇴근\n김보기 | 2026-12-01 | 08:57 | 18:04\n김보기 | 2026-12-02 | 08:55 | 18:01\n이하늘 | 2026-12-01 | 08:51 | 18:02';
    const x = read(text, { hidden: [3] });
    expect(x.asks.map(y => [y.key, y.count, y.names])).toEqual([['hidden', 1, ['이하늘']]]);
    expect(read(text, { hidden: [3], answers: { hidden: true } }).people.map(y => y.name)).toEqual(['김보기', '이하늘']);
    expect(read(text, { hidden: [3], answers: { hidden: false } }).people.map(y => y.name)).toEqual(['김보기']);
  });
  it('머리글이 없는 표는 든 것을 보고 짐작하고, 고친 답을 쓴다', () => {
    const text = '김보기 | 2026-12-01 | 08:57 | 18:04\n이하늘 | 2026-12-01 | 08:51 | 18:02\n김보기 | 2026-12-02 | 08:55 | 18:01';
    const x = read(text);
    const ask = x.asks.find(y => y.key === 'columns');
    expect([said(x), ask.list.map(y => y.guess)]).toEqual([['김보기 12-01 08:57~18:04, 12-02 08:55~18:01', '이하늘 12-01 08:51~18:02'], ['name', 'date', 'in', 'out']]);
    expect(said(read(text, { answers: { columns: { [ask.table]: { 2: 'skip', 3: 'in' } } } }))).toEqual(['김보기 12-01 18:04~?, 12-02 18:01~?', '이하늘 12-01 18:02~?']);
  });
  it('출근과 퇴근이 두 쌍이면 찍힌 쪽을 쓰고 묻는다', () => {
    const text = '이름 | 날짜 | 단말 출근 | 단말 퇴근 | 인정 출근 | 인정 퇴근\n김보기 | 2026-12-01 | 08:57 | 18:04 | 09:00 | 18:00\n김보기 | 2026-12-02 | 08:55 | 18:01 | 09:00 | 18:00';
    const x = read(text);
    const ask = x.asks.find(y => y.key === 'pair');
    expect([said(x), ask.options.length]).toEqual([['김보기 12-01 08:57~18:04, 12-02 08:55~18:01'], 2]);
    expect(said(read(text, { answers: { pair: ask.options.find(y => y.value !== ask.guess).value } }))).toEqual(['김보기 12-01 09:00~18:00, 12-02 09:00~18:00']);
  });
});

describe('말없이 버리지 않는다', () => {
  it('읽지 못한 시각, 이름이나 날짜가 없는 줄을 알린다', () => {
    const book = read(`
      이름 | 날짜 | 출근 | 퇴근
      김보기 | 2026-12-01 | 9시쯤 | 18:04
      김보기 | 2026-12-02 | 08:55 | 18:01
      | | |
       | 2026-12-03 | 08:51 | 18:02
      이하늘 | | 08:52 | 18:03
      이하늘 | 2026-12-02 | 08:53 | 18:04`);
    expect(said(book)[0]).toBe('김보기 12-01 ?~18:04, 12-02 08:55~18:01');
    expect(book.unread.map(x => [x.who, x.date, x.text])).toEqual([['김보기', '2026-12-01', '9시쯤']]);
    expect(noted(book).sort()).toEqual(['dateless 1', 'nameless 1']);
  });
  it('전화번호와 주민등록번호는 어디에도 돌려주지 않는다', () => {
    const book = read(`
      연락처 010-0000-0000 | | | | |
      이름 | 연락처 | 주민등록번호 | 날짜 | 출근 | 퇴근 | 비고
      김보기(010-0000-0000) | 010-0000-0000 | 900101-1000000 | 2026-12-01 | 08:57 | 18:04 | 연락 01000000000
      이하늘 | 010-0000-0000 | 900101-1****** | 2026-12-01 | 08:51 | 18:02 |`);
    expect(said(book)).toEqual(['김보기 12-01 08:57~18:04', '이하늘 12-01 08:51~18:02']);
    expect(JSON.stringify(book)).not.toMatch(/0000|900101/);
  });
});

describe('기록이 아닌 표', () => {
  it('급여대장, 명단, 차량 일지에서 기록을 지어내지 않는다', () => {
    const tables = [
      '2026년 12월 급여대장 | | | | |\n성명 | 기본급 | 연장수당 | 연장시간 | 근무일수 | 실지급액\n김보기 | #2100000 | #150000 | #10 | #22 | #2050000\n이하늘 | #2100000 | #0 | #0 | #21 | #1900000',
      '번호 | 이름 | 입사일 | 부서\n1 | 김보기 | 2024-03-02 | 홀\n2 | 이하늘 | 2025-01-06 | 주방\n3 | 박구름 | 2025-07-14 | 홀',
      '날짜 | 차량 | 출발시각 | 도착시각 | 목적지 | 주행거리\n2026-12-01 | 1호차 | 09:10 | 10:25 | 하늘학원 | #32\n2026-12-02 | 1호차 | 13:05 | 14:00 | 보기물류 | #18',
      '품목 | 수량 | 단가 | 금액\n사과 | #10 | #900 | #9000\n배 | #18 | #1030 | #18540',
    ];
    expect(tables.map(x => read(x)).map(x => [x.shape === 'sums' ? 'none' : x.shape, x.people.length])).toEqual(tables.map(() => ['none', 0]));
  });
  it('빈 것과 이상한 것을 넣어도 오류가 없다', () => {
    const odd = [[], [[]], [['']], [[null, undefined, Number.NaN]], [['이름', '날짜', '출근', '퇴근']], [['이름'], ['김보기']], [['~'], ['-'], [':']], [['1', '2', '3'], ['4']], [[true, { a: 1 }, ['x']]], [['출근', '퇴근'], ['퇴근', '출근']]];
    odd.forEach((rows) => {
      const book = readFiles([{ name: '', sheets: [{ name: '', state: 'visible', rows, hidden: [], tucked: [], merges: [] }] }]);
      expect([book.shape, book.people]).toEqual(['none', []]);
    });
    expect(readFiles([]).shape).toBe('none');
    expect(readFiles([{ name: 'a', sheets: [] }]).people).toEqual([]);
  });
});
