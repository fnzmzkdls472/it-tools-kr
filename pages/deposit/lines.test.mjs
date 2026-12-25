// 글로 적거나 카카오톡에서 복사해 온 명단을 표로 바꾸는 일
import { describe, expect, it } from 'vitest';
import { countOf, takeCount } from './count.js';
import { readLines } from './lines.js';
import { listOf } from './list.js';
import { rowsOf } from './paste.js';

const table = text => readLines(text).rows;
// '이름 금액'
const people = text => table(text).slice(1).map(x => [x[0], x[1]].join(' ').trim());
// 한 줄을 제목과 함께: { 이름: '김보기', … }
const first = text => Object.fromEntries(table(text)[0].map((title, i) => [title, table(text)[1][i]]));

describe('한 줄에 한 분', () => {
  it.each([
    ['김보기 5만원', '김보기 50000'],
    ['1. 김보기 50,000원', '김보기 50000'],
    ['① 김보기 5만', '김보기 50000'],
    ['- 김보기 : 50000', '김보기 50000'],
    ['김보기 3만 5천원', '김보기 35000'],
    ['김보기 오만원', '김보기 50000'],
    ['김보기/50,000', '김보기 50000'],
    ['총무 김보기 5만', '총무 김보기 50000'],
    ['(주)보기상사 330,000원', '(주)보기상사 330000'],
  ])('%s', (text, want) => {
    expect(people(`${text}\n이하늘 3만원`)).toEqual([want, '이하늘 30000']);
  });
  it('전화와 뒷자리, 호수, 수량, 표시를 따로 읽는다', () => {
    expect(first('김보기 010-0000-0001 50,000\n이하늘 010-0000-0002 30,000')).toEqual({ '이름': '김보기', '받을 금액': 50000, '전화': '010-0000-0001' });
    expect(first('김보기 5678 5만\n이하늘 4321 5만')).toEqual({ '이름': '김보기', '받을 금액': 50000, '전화': '5678' });
    expect(first('302호 김보기 45만\n303호 이하늘 50만')).toMatchObject({ 이름: '김보기', 동호수: '302호' });
    expect(first('김보기 두 박스\n이하늘 1박스')).toMatchObject({ 이름: '김보기', 수량: 2 });
    expect(first('김보기 완납\n이하늘 5만')).toMatchObject({ 이름: '김보기', 비고: '완납' });
    expect(table('✅ 김보기\n이하늘').map(x => x[3])).toEqual(['비고', '완납', '']);
    expect(table('✅ 김보기\n✅ 이하늘')[0]).not.toContain('비고'); // 모든 줄에 붙은 것은 꾸밈이다
  });
  it('인사말, 계좌, 합계, 제목은 사람이 아니다', () => {
    expect(people('안녕하세요 12월 회비 명단입니다\n보기은행 000-000-000000 예금주 정모아\n\n김보기 5만원\n이하늘 5만원\n\n합계 10만원\n총 2명\n12월 10일까지 입금 부탁드립니다')).toEqual(['김보기 50000', '이하늘 50000']);
  });
});

describe('한 줄에 여러 분', () => {
  it('쉼표로 나눈 이름과 한 번만 적은 금액', () => {
    expect(people('김보기, 이하늘, 박구름 각 5만원')).toEqual(['김보기 50000', '이하늘 50000', '박구름 50000']);
    expect(people('참석자: 김보기, 이하늘, 박구름 (3명)')).toEqual(['김보기', '이하늘', '박구름']);
    expect(people('김보기 5만 이하늘 3만')).toEqual(['김보기 50000', '이하늘 30000']);
  });
});

describe('모두가 낼 돈', () => {
  it('위에 한 번만 적은 금액을 읽는다. 값이 둘이면 쓰지 않는다', () => {
    expect(readLines('회비: 50,000원\n김보기\n이하늘\n박구름').fee).toBe(50000);
    expect(readLines('참가비 1인당 3만원\n김보기\n이하늘').fee).toBe(30000);
    expect(readLines('성인 5만원, 학생 3만원 회비\n김보기\n이하늘').fee).toBe(0);
    expect(readLines('회비 5만원\n김보기 3만원\n이하늘 5만원').fee).toBe(0); // 저마다 금액이 있다
  });
});

describe('카카오톡에서 복사한 말', () => {
  const TALK = ['[정모아] [오전 9:00] 귤 5kg 15,000원 신청받습니다. 개당 15,000원', '[김보기] [오전 9:10] 2박스요', '[이하늘] [오전 9:12] 저도 한 박스 부탁드려요', '[김보기] [오전 9:20] 한 박스 추가요', '[박구름] [오전 9:30] 저는 취소할게요'].join('\n');
  it('말한 분마다 한 줄로 모으고 수량을 센다', () => {
    const { rows } = readLines(TALK);
    const count = rows[0].indexOf('수량');
    expect(rows.slice(1).map(x => [x[0], x[count]]).filter(x => x[1] !== '')).toEqual([['김보기', 3], ['이하늘', 1]]);
  });
  const LIST = ['12월 송년 모임 참석자입니다', '회비 3만원', '', '1. 김보기', '2. 이하늘', '3. 박구름(+1)', '4. 최나무'].join('\n');
  it('말 하나에 적어 올린 명단은 그 명단을 읽는다', () => {
    const { rows, fee } = readLines(`[정모아] [오전 9:00] ${LIST}\n[김보기] [오전 9:10] 확인했습니다\n[이하늘] [오전 9:12] 감사합니다`);
    expect([rows.slice(1).map(x => x[0]), fee]).toEqual([['김보기', '이하늘', '박구름', '최나무'], 30000]);
  });
  it('물건값을 알린 분은 살 분이 아니다. 한 상자 값이면 모두가 낼 돈으로 쓴다', () => {
    const { rows, fee } = readLines('[정모아] [오후 8:12] 귤 1박스 12,000원\n[김보기] [오후 8:13] 2박스요\n[이하늘] [오후 8:14] 3박스 부탁드려요');
    expect([rows.slice(1).map(x => [x[0], x[rows[0].indexOf('수량')]]), fee]).toEqual([[['김보기', 2], ['이하늘', 3]], 12000]);
  });
});

describe('이름 옆의 수', () => {
  const count = text => table(text).slice(1).map(x => [x[0], x[table(text)[0].indexOf('수량')]].join(' '));
  it('물건값이 적혀 있으면 단위가 없어도 수량이다', () => {
    ['김보기 2', '김보기 - 2', '김보기: 2', '김보기 x2', '김보기(2)'].forEach(x => expect([x, count(`귤 공구 1박스 12,000원\n${x}\n이하늘 1`)]).toEqual([x, ['김보기 2', '이하늘 1']]));
  });
  it('물건값이 없으면 이름의 한 부분이다. 학년도 수량이 아니다', () => {
    expect(people('회비 3만원\n김보기\n이하늘\n박구름 2')).toEqual(['김보기', '이하늘', '박구름 2']);
    expect(people('수강료 10만원\n김보기 초3\n이하늘 중1')).toEqual(['김보기 초3', '이하늘 중1']);
    expect(people('회비 3만원\n김보기 3 (형제 2명)\n이하늘 5')).toEqual(['김보기 3', '이하늘 5']);
  });
});

describe('첫 줄에 적은 모임 이름', () => {
  it.each(['12월 정모 참석', '송년회 참석하실 분', '12월 19일(토) 정모', '라운딩 참석', '송년의 밤 참석', '보기배드민턴클럽 12월 회비'])('%s 은 사람이 아니다', (title) => {
    expect(people(`${title}\n김보기\n이하늘\n박구름`)).toEqual(['김보기', '이하늘', '박구름']);
    expect(people(`${title}\n1. 김보기\n2. 이하늘\n3. 박구름`)).toEqual(['김보기', '이하늘', '박구름']);
  });
  it('별명은 사람이다', () => {
    expect(people('별빛\n하늘이\n구름')).toEqual(['별빛', '하늘이', '구름']);
    expect(people('별빛 회비\n하늘이\n구름\n바람')).toHaveLength(4);
  });
});

describe('붙여 넣은 표', () => {
  it('엑셀에서 복사한 것은 탭으로 나누고 줄마다 칸 수를 맞춘다', () => {
    expect(rowsOf('이름\t회비\n김보기\t50,000\n이하늘', 'list')).toEqual({ name: '', state: 'visible', fee: 0, rest: [], rows: [['이름', '회비'], ['김보기', '50,000'], ['이하늘', '']] });
  });
  it('글로 적은 명단은 표로 바꾸어 명단으로 읽는다', () => {
    const sheet = rowsOf('회비 5만원\n김보기\n이하늘', 'list');
    expect([sheet.fee, listOf(sheet).people.map(x => x.name)]).toEqual([50000, ['김보기', '이하늘']]);
  });
  it('통장에 붙여 넣은 글은 쉼표로 나눈다', () => {
    expect(rowsOf('2026-12-05,김보기,"50,000"', 'bank').rows).toEqual([['2026-12-05', '김보기', '50,000']]);
  });
});

describe('수를 세는 말', () => {
  it.each([['2명', 2], ['두 박스', 2], ['김보기 외 1명', 2], ['김보기 부부', 2], ['김보기 +1', 2], ['사과 두 박스, 배 1박스', 3], ['김보기', undefined], ['내외상사', undefined], ['+82 10-0000-0001', undefined], ['3개월', undefined]])('%s → %s', (text, want) => {
    expect(takeCount(text).count).toBe(want);
  });
  it('칸 하나에 적힌 수', () => {
    expect(['2', '3개', '한 박스', '둘', '많이', ''].map(countOf)).toEqual([2, 3, 1, 2, undefined, undefined]);
  });
});
