// 이름 칸에 다른 것을 함께 적은 대장: 생년월일, 사번, 직급, 부서, 연락처. 이름만 이름으로 찍고 나머지는 제자리에 둔다
import { describe, expect, it } from 'vitest';
import { callOf, slipOf, twinsOf, unclear } from './desk.js';
import { packsOf } from './pay.js';

const TITLE = ['별빛상사 2026년 12월 급여대장'];
const PEOPLE = [['김보기', '1990-01-05', '900105', '대리', '영업부', '2026001'], ['이하늘', '1991-02-02', '910202', '사원', '홀', '2026002'], ['박구름', '1993-03-03', '930303', '과장', '주방', '2026003']];
const sheet = rows => ({ name: '12월', state: 'visible', hidden: [], merges: [], rows });
function read(head, call) {
  const heads = Array.isArray(head) ? head : [head];
  const rows = PEOPLE.map((x, i) => [...[call(x)].flat(), 2600000 - i * 100000, 200000, 2800000 - i * 100000, 120000, 120000, 2680000 - i * 100000]);
  return packsOf([sheet([TITLE, [], [...heads, '기본급', '식대', '지급합계', '국민연금', '공제합계', '실지급액'], ...rows])], { today: '2026-12-28' })[0];
}
const seen = (pack, key) => pack.people.map(x => [x.name, x[key], x.state]);
const all = key => PEOPLE.map(x => [x[0], { birth: x[1], rank: x[3], dept: x[4], id: x[5], none: undefined }[key], 'ok']);

describe('이름과 한 칸에 적은 것', () => {
  it.each([
    ['성명\n생년월일', x => `${x[0]}\n${x[1]}`],
    ['성명 / 생년월일', x => `${x[0]} / ${x[1]}`],
    ['성명\n생년월일', x => `${x[0]}\n${x[2]}`],
    ['성 명\n생년월일', x => `${x[0]}\n${x[1].replace(/-/g, '.')}`],
    ['생년월일\n성명', x => `${x[1]}\n${x[0]}`],
    ['사원명\n생년월일', x => `${x[0]}\n${x[1]}`],
    ['성명', x => `${x[0]} ${x[2]}`],
    ['성명', x => `${x[0]}(${x[2]})`],
  ])('%s: 생년월일은 생년월일 자리에', (head, call) => {
    expect(seen(read(head, call), 'birth')).toEqual(all('birth'));
  });
  it.each([
    ['성명\n사번', x => `${x[0]}\n${x[5]}`],
    ['사번\n성명', x => `${x[5]}\n${x[0]}`],
    ['사번/성명', x => `${x[5]}/${x[0]}`],
    ['성명(사번)', x => `${x[0]}(${x[5]})`],
    ['성명', x => `${x[5]} ${x[0]}`],
    ['성명', x => `${x[5]}${x[0]}`],
  ])('%s: 사번은 사번 자리에', (head, call) => {
    expect(seen(read(head, call), 'id')).toEqual(all('id'));
  });
  it.each([
    ['성명\n직급', x => `${x[0]}\n${x[3]}`, 'rank'],
    ['직급\n성명', x => `${x[3]}\n${x[0]}`, 'rank'],
    ['직급/성명', x => `${x[3]}/${x[0]}`, 'rank'],
    ['부서\n성명', x => `${x[4]}\n${x[0]}`, 'dept'],
    ['부서/성명', x => `${x[4]}/${x[0]}`, 'dept'],
  ])('%s: 직급과 부서도 제자리에', (head, call, key) => {
    expect(seen(read(head, call), key)).toEqual(all(key));
  });
  it('연락처와 입사일은 이름에 붙이지 않고 생년월일로도 보지 않는다', () => {
    [read('성명\n연락처', x => `${x[0]}\n010-0000-0000`), read('성명\n입사일', x => `${x[0]}\n2020-03-02`), read('성명', x => `${x[0]} 2010-03-02`)].forEach((pack) => {
      expect(seen(pack, 'birth')).toEqual(PEOPLE.map(x => [x[0], '', 'ok']));
      expect(JSON.stringify(pack.people.map(x => [x.name, x.id, x.birth, x.dept, x.rank, x.aside]))).not.toMatch(/010-|2020-03|2010-03/);
    });
  });
  it('한두 자리 번호는 차례일 뿐이라 사번으로 적지 않는다', () => {
    const pack = read('성명', x => `${PEOPLE.indexOf(x) + 1} ${x[0]}`);
    expect(seen(pack, 'id')).toEqual(PEOPLE.map(x => [x[0], '', 'ok']));
  });
  it('팀이나 층의 숫자는 떼지 않는다', () => {
    const rows = [TITLE, [], ['구분', '기본급', '식대', '지급합계', '국민연금', '공제합계', '실지급액'], ['1팀 김보기', 2600000, 200000, 2800000, 120000, 120000, 2680000], ['2팀 이하늘', 2500000, 200000, 2700000, 120000, 120000, 2580000]];
    const names = (packsOf([sheet(rows)], { today: '2026-12-28' })[0]?.people ?? []).map(x => x.name);
    names.forEach(x => expect(x).toMatch(/김보기|이하늘/));
  });
});

describe('사번과 생년월일을 가리기', () => {
  const book = (head, cells) => read(['성명', head], x => [x[0], cells[PEOPLE.indexOf(x)]]).people.map(x => [x.id, x.birth]);
  it('2013년 뒤의 날짜로 보이는 여섯 자리는 사번이다', () => {
    expect(book('생년월일 또는 사번', ['230101', '900105', '1001'])).toEqual([['230101', ''], ['', '1990-01-05'], ['1001', '']]);
  });
  it('열 자리 사번을 앞의 0 이 빠진 주민등록번호로 읽지 않는다', () => {
    expect(book('사번', [2026010001, 2024120015, 2023050007])).toEqual([['2026010001', ''], ['2024120015', ''], ['2023050007', '']]);
  });
  it('주민등록번호는 어떤 줄표로 적어도 찍지 않고 생년월일만 쓴다', () => {
    const pack = read(['성명', '주민등록번호'], x => [x[0], ['900101-1234567', '900101–1234567', '900101·1234567'][PEOPLE.indexOf(x)]]);
    expect(pack.people.map(x => [x.id, x.birth])).toEqual([['', '1990-01-01'], ['', '1990-01-01'], ['', '1990-01-01']]);
    expect(JSON.stringify(pack.people.map(x => slipOf(x, {}, [])))).not.toMatch(/1234567/);
  });
});

describe('이름도 사번도 같은 두 분', () => {
  it('손님이 적은 말로 갈리고, 그 말이 명세서와 파일 이름에 함께 찍힌다', () => {
    const rows = [TITLE, [], ['사번', '성명', '기본급', '국민연금', '실지급액'], ['101', '김보기', 2600000, 120000, 2480000], ['101', '김보기', 2300000, 110000, 2190000], ['102', '이하늘', 2200000, 100000, 2100000]];
    const { people } = packsOf([sheet(rows)], { today: '2026-12-28' })[0];
    expect(unclear(people, {})).toHaveLength(2);
    const marks = { [people[0].i]: '홀', [people[1].i]: '주방' };
    expect(unclear(people, marks)).toEqual([]);
    expect(people.slice(0, 2).map(x => callOf(x, twinsOf(people), marks))).toEqual(['김보기 101 홀', '김보기 101 주방']);
    expect(slipOf(people[0], {}, [], marks).facts).toEqual([['성명', '김보기'], ['사번', '101'], ['구별', '홀']]);
  });
});
