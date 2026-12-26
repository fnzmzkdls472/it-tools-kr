// 작은 장부들을 만들어 찾고, 가리고, 다시 열어 본다. 이름과 번호는 모두 지어낸 것이다
import { describe, expect, it } from 'vitest';
import { make, open, times } from '../check/make.mjs';
import { cover, coverSheets, found, read } from './try.mjs';

const PEOPLE = ['홍길동', '김예시', '이견본', '박보기', '최샘플', '정연습'];
const phone = i => `010-12${10 + i}-34${50 + i}`;
const ROADS = ['서울시 강남구 예시로 12', '경기도 성남시 분당구 견본로 34-5', '부산 해운대구 보기로 140', '대전시 서구 연습길 7', '인천시 남동구 샘플로 88, 2층', '광주시 북구 예시길 3'];
const day = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5 + 25569;

const LIST = { rows: [['예시미용실 고객 명단'], ['번호', '고객명', '연락처', '주소', '비고'], ...PEOPLE.map((name, i) => [i + 1, name, phone(i), ROADS[i], i ? null : `홍길동님 어머니 ${phone(7)}`])] };

describe('찾기: 머리글을 보고', () => {
  it('고객 명단', async () => {
    const { info } = await coverSheets({ 고객: LIST });
    expect(found(info)).toEqual(['고객명 6', '연락처 6', '주소 6']);
    expect(info.groups[0].seen).toEqual([['홍길동', '김가나', '홍*동'], ['김예시', '이다라', '김*시'], ['이견본', '박마바', '이*본']]);
    expect(info.mixed.count).toBe(1);
    expect(info.said).toEqual([['예시미용실', expect.stringMatching(/^[가-힣]{2}미용실$/), '예***실', true]]);
    expect(info.others.map(x => [x.title, x.note])).toEqual([['비고', true]]);
    expect(info.done).toEqual([]);
  });

  it('학원 출석부: 학생, 학부모, 두 줄로 적은 머리글', async () => {
    const { info } = await coverSheets({
      출석부: {
        rows: [
          ['학생 정보', null, null, '학부모', null, '출석'],
          ['번호', '이름', '학교', '성함', '휴대폰', '1일', '2일'],
          ...PEOPLE.map((name, i) => [i + 1, name, '예시초', PEOPLE[(i + 1) % 6].replace(/^./, '강'), phone(i), 'O', 'X']),
        ],
      },
    });
    expect(found(info)).toEqual(['이름 6', '성함 6', '휴대폰 6']);
  });

  it('급여대장: 직원, 주민등록번호, 계좌', async () => {
    const { info } = await coverSheets({ 급여: { rows: [['성명', '주민등록번호', '부서', '계좌번호', '기본급', '합계'], ...PEOPLE.map((name, i) => [name, `90020${i + 1}-123456${i}`, '영업부', `예시은행 110-234-56789${i}`, 2000000, { f: `E${i + 2}*1`, v: 2000000 }])] } });
    expect(found(info)).toEqual(['성명 6', '주민등록번호 6', '계좌번호 6']);
    expect(info.others.map(x => x.title)).toContain('부서');
  });

  it('주문서: 이름표 옆 칸, 한 칸에 이어 적은 것, 귀하', async () => {
    const { info } = await coverSheets({
      주문서: {
        rows: [
          ['홍길동 귀하'],
          ['주문자', '김예시', null, '전화', phone(1)],
          ['받는 분', '이견본', null, '받는 곳 주소', ROADS[2]],
          ['담당자: 박보기'],
          ['품목', '수량', '단가', '금액'],
          ['예시 케이크', 2, 30000, { f: 'B6*C6', v: 60000 }],
          ['견본 쿠키', 1, 5000, { f: 'B7*C7', v: 5000 }],
        ],
      },
    });
    expect(found(info).sort()).toEqual(['귀하 1', '담당자 1', '받는 곳 주소 1', '받는 분 1', '전화 1', '주문자 1']);
  });

  it('거래처 카드: 법인등록번호가 옆에 있어도 이름표 줄을 표의 제목 줄로 보지 않는다', async () => {
    const cards = {
      가: [['상호', '별빛상사', '법인등록번호', '000011-0000007'], ['개업일', '2020-01-02', '업태', '도매']],
      나: [['상호', '별빛상사', '법인등록번호'], ['개업일', '2020-01-02', '000011-0000007']],
      다: [['대표자', '김보기', '법인등록번호', '000011-0000007'], ['자본금', '5000만', '종업원', '6명']],
    };
    for (const [name, rows] of Object.entries(cards)) {
      const { value } = await coverSheets({ [name]: { rows } });
      expect([value('A1'), value('A2'), value('B2')], name).toEqual([rows[0][0], rows[1][0], rows[1][1]]);
      expect(value('B1'), name).not.toBe(rows[0][1]);
    }
  });

  it('근무표: 이름이 옆으로 늘어선 줄', async () => {
    const { info } = await coverSheets({ 근무표: { rows: [['날짜', ...PEOPLE.slice(0, 5)], ...times(7, r => [r, '9-18', '휴무', '9-18', '12-21', '휴무'])] } });
    expect(found(info)).toEqual(['옆으로 적힌 이름 5']);
  });

  it('영어 머리글과 영어 이름', async () => {
    const { info } = await coverSheets({ List: { rows: [['No', 'Customer', 'Phone', 'E-mail'], [1, 'John Smith', '010-1234-5678', 'john@example.com'], [2, 'Mary Jones', '010-2345-6789', 'mary@example.com'], [3, 'Paul Green', '010-3456-7891', 'paul@example.com']] } });
    expect(found(info)).toEqual(['Customer 3', 'Phone 3', 'E-mail 3']);
  });

  it('숫자로 적은 전화번호와 날짜로 적은 생일', async () => {
    const { info, value } = await coverSheets({ 고객: { rows: [['이름', '전화', '생년월일'], ...PEOPLE.map((name, i) => [name, 1012345670 + i, { v: day(1980 + i, 3, 2), s: 1 }])] } }, {}, { styles: ['yyyy-mm-dd'] });
    expect(found(info)).toEqual(['이름 6', '전화 6', '생년월일 6']);
    expect([value('B2'), value('B7'), value('C2'), value('C7')]).toEqual([1000000001, 1000000006, day(1980, 1, 1), day(1985, 1, 1)]);
  });

  it('머리글이 없어도 모양으로 찾는다', async () => {
    const { info } = await coverSheets({ 표: { rows: PEOPLE.map((name, i) => [name, phone(i), ROADS[i], 3000 + i]) } });
    expect(found(info)).toEqual(['이름 같은 것 6', '전화번호 같은 것 6', '주소 같은 것 6']);
  });

  it('메모에 섞어 적은 이름과 번호', async () => {
    const { info, value } = await coverSheets({ 장부: { rows: [['날짜', '내용', '금액'], ['12/1', '홍길동님 3월 회비', 30000], ['12/2', `김예시 고객님 ${phone(1)} 환불`, -30000], ['12/3', '전기 요금', -50000]] } });
    expect(info.said.map(([name]) => name).sort()).toEqual(['김예시', '홍길동']);
    expect([value('B2'), value('B3'), value('B4')]).toEqual([expect.stringMatching(/^[가-힣]{3}님 3월 회비$/), expect.stringMatching(/^[가-힣]{3} 고객님 010-0000-000\d 환불$/), '전기 요금']);
  });
});

describe('찾기: 사람과 상관없는 것은 건드리지 않는다', () => {
  it.each([
    ['품목과 숫자뿐인 매출표', [['품목명', '규격', '수량', '단가', '금액'], ['두부 한 판', '3kg', 2, 3000, 6000], ['계란 30구', '특란', 1, 7000, 7000], ['참기름', '1.8L', 1, 32000, 32000]]],
    ['고객 수를 세는 표', [['날짜', '고객', '매출'], ['12/1', 32, 320000], ['12/2', 28, 280000], ['12/3', 41, 410000]]],
    ['담당 부서만 있는 표', [['항목', '담당', '마감'], ['재고 조사', '물류팀', '금요일'], ['단가 확인', '구매팀', '월요일'], ['청소', '전체', '매일']]],
  ])('%s', async (_, rows) => {
    const { info } = await coverSheets({ 표: { rows } });
    expect([found(info), info.said, info.mixed.count]).toEqual([[], [], 0]);
  });
});

describe('바꾸기', () => {
  const book = {
    고객: LIST,
    찾기: { rows: [['이름', '전화'], ['홍길동', { f: 'VLOOKUP(A2,고객!$B$3:$C$8,2,FALSE)', v: phone(0) }], ['최샘플 ', { f: 'VLOOKUP(A3,고객!$B$3:$C$8,2,FALSE)', e: '#N/A' }], [{ f: 'COUNTIF(고객!B3:B8,"김예시")', v: 1 }, { f: 'RIGHT(고객!C4,4)', v: '3451' }]] },
  };

  it('이름으로 찾는 식은 그대로 맞고, 틀려 있던 식은 그대로 틀려 있다', async () => {
    const { value, formula, made } = await coverSheets(book);
    expect([value('A2', '찾기'), value('A3', '찾기')]).toEqual([value('B3'), `${value('B7')} `]);
    expect([value('B2', '찾기'), value('B3', '찾기')]).toEqual([value('C3'), '오류 #N/A']);
    expect(formula('A4', '찾기')).toBe(`=COUNTIF(고객!B3:B8,"${value('B4')}")`);
    expect(value('A4', '찾기')).toBe(1);
    expect(value('B4', '찾기')).toBe(value('C4').slice(-4));
    expect(made.left).toEqual([]);
  });

  it('원래 이름과 번호가 파일 어디에도 없다', async () => {
    const { inside } = await coverSheets(book);
    const gone = [...PEOPLE, ...times(6, i => phone(i - 1)), phone(7), ...ROADS.map(x => x.split(' ').pop()).filter(x => x.length > 2), '예시미용실', '3451'];
    expect(gone.filter(x => inside.includes(x))).toEqual([]);
  });

  it('별표로 가리면 보여 준 그대로 가려진다', async () => {
    const { value, inside } = await coverSheets(book, { star: true });
    expect([value('B3'), value('C3'), value('D3')]).toEqual(['홍*동', '010-****-3450', '서울시 강남구 예시로 ***']);
    expect([value('A2', '찾기'), value('A3', '찾기')]).toEqual(['홍*동', '최*플 ']);
    expect([...PEOPLE, ...times(6, i => phone(i - 1))].filter(x => inside.includes(x))).toEqual([]);
  });

  it('끈 것은 그대로 둔다', async () => {
    const { value } = await coverSheets({ 고객: LIST }, { on: ['phone|연락처'], loose: false, said: [], tabs: false });
    expect([value('A1'), value('B3'), value('C3'), value('D3')]).toEqual(['예시미용실 고객 명단', '홍길동', '010-0000-0001', ROADS[0]]);
  });

  it('더 가릴 말을 적으면 그것도 바뀐다', async () => {
    const { value } = await coverSheets({ 장부: { rows: [['날짜', '내용'], ['12/1', '두리네 외상 3만 원'], ['12/2', '전기 요금']] } }, { extra: ['두리네'] });
    expect(value('B2')).toMatch(/^(?!두리네)[가-힣]{3} 외상 3만 원$/);
    expect(value('B3')).toBe('전기 요금');
  });

  it('파일 이름에 든 이름도 바뀌고, 끝에 가림이 붙는다', async () => {
    const { made } = await coverSheets({ 고객: LIST }, { name: '홍길동 상담.xlsx' });
    expect(made.name).toBe('김가나 상담 가림.xlsx');
  });

  it('원래 파일은 한 글자도 바뀌지 않는다', async () => {
    const bytes = make(book);
    const before = bytes.slice();
    await cover(bytes);
    expect(bytes).toEqual(before);
  });

  it('금액, 날짜, 개수는 그대로다', async () => {
    const rows = [['이름', '날짜', '금액', '횟수'], ...PEOPLE.map((name, i) => [name, { v: day(2026, 12, i + 1), s: 1 }, 10000 * (i + 1), i])];
    rows.push(['합계', null, { f: 'SUM(C2:C7)', v: 210000 }, { f: 'SUM(D2:D7)', v: 15 }]);
    const { book: after } = await coverSheets({ 매출: { rows } }, {}, { styles: ['yyyy-mm-dd'] });
    const before = (await read(make({ 매출: { rows } }, { styles: ['yyyy-mm-dd'] }))).book;
    const pick = one => one.sheets[0].value.filter((_, i) => one.sheets[0].col[i] > 1);
    expect(pick(after)).toEqual(pick(before));
    expect(after.sheets[0].value.at(-3)).toBe('합계');
  });
});

describe('이미 가린 파일', () => {
  it.each([false, true])('한 번 더 넣으면 가렸다고 하고, 더 가릴 것이 없다(별표 %s)', async (star) => {
    const once = await cover(open('mask-sample.xlsx'), { star });
    expect(once.info.done).toEqual([]);
    const twice = await cover(once.bytes, { star });
    expect(found(twice.info)).toEqual([]);
    expect(twice.info.done).toEqual(expect.arrayContaining(['name', 'phone', 'address']));
    expect([twice.info.mixed.count, twice.info.said, twice.info.tabs]).toEqual([0, [], []]);
  });

  it('하나라도 가리지 않은 것이 있으면 가렸다고 하지 않는다', async () => {
    const rows = [['이름', '전화'], ['김가나', '010-0000-0001'], ['이다라', '010-0000-0002'], ['홍길동', '010-1234-5678']];
    const { info } = await coverSheets({ 고객: { rows } });
    expect([found(info), info.done]).toEqual([['이름 3', '전화 3'], []]);
  });
});
