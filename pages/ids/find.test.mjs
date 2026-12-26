// 명단에서 번호가 든 칸을 찾는다. 이름과 번호는 모두 지어낸 것이다
import { describe, expect, it } from 'vitest';
import { columnsOf, guess, joined, kindOf, triedIn } from './find.js';

const look = (...sheets) => columnsOf(sheets.map((rows, i) => (Array.isArray(rows) ? { name: `시트${i + 1}`, state: 'visible', rows } : rows)));
const brief = ({ found }) => found.map(x => [x.sheet, x.col, x.kind, x.label, x.rows.map(y => y.at + 1)]);
const BIZ = ['000-12-34560', '000-81-00009', '000-90-00001'];

describe('제목', () => {
  it.each([
    ['biz', ['사업자등록번호', '사업자 번호', '사업자등록번호(필수)', '* 공급받는자 사업자등록번호', '거래처 사업자번호', 'Business No.', '사업자등록번호\n(\'-\' 없이 숫자만)', '사업자등록번호 [예: 000-00-00000]', '사업자등록번호(10자리)', '사업자등록번호 필수']],
    ['person', ['주민등록번호', '주민번호', '주민등록번호 (외국인등록번호)', '외국인등록번호', '국내거소신고번호', '소득자 주민등록번호', '주민등록 번호', '주민등록번호(하이픈 포함)', '(필수) 주민등록번호']],
    ['firm', ['법인등록번호', '법인 등록번호']],
    ['both', ['주민(사업자)등록번호', '사업자/주민번호', '주민(법인)등록번호']],
    ['no', ['사업자등록상태', '사업자명', '종사업장번호', '내외국인 구분', '전화번호', '계좌번호', '송장번호', '주문번호', '주민등록번호 앞자리', '거래일시', '사업자 과세유형', '사업자 수', '법인 건수', '사업자등록일', '상호', '금액']],
    ['', ['번호', '비고', '등록 번호', '']],
  ])('%s', (kind, labels) => {
    labels.forEach(x => expect(kindOf(x), x).toBe(kind));
  });
});

describe('칸 찾기', () => {
  it('제목 줄이 몇째 줄이든 찾고, 비어 있는 줄도 함께 본다. 합계와 표 밖의 글은 세지 않는다', () => {
    const got = look([
      ['거래처 명단', '', ''],
      ['2026년 12월', '', ''],
      ['번호', '상호', '사업자등록번호'],
      [1, '별빛상사', BIZ[0]],
      [2, '하늘공방', ''],
      [3, '구름식품', BIZ[1]],
      ['합계', '3곳', ''],
      ['', '', ''],
      ['작성: 김보기', '', ''],
    ]);
    expect(brief(got)).toEqual([[0, 2, 'biz', '사업자등록번호', [4, 5, 6]]]);
    expect(got.found[0].rows.map(x => x.name)).toEqual(['별빛상사', '하늘공방', '구름식품']);
  });

  it('두 줄짜리 제목과 쪽마다 되풀이한 제목을 지난다', () => {
    const head = ['상호', '사업자등록번호'];
    expect(brief(look([head, ['', '(하이픈 포함)'], ['별빛', BIZ[0]], head, ['하늘', BIZ[1]]]))).toEqual([[0, 1, 'biz', '사업자등록번호', [3, 5]]]);
  });

  it('사업자등록번호 옆에는 대표자보다 상호를, 주민등록번호 옆에는 사람 이름을 적는다', () => {
    const got = look([['대표자', '사업자등록번호', '상호', '성명', '주민등록번호'], ['김보기', BIZ[0], '별빛', '이하늘', '901301-1234567']]);
    expect(got.found.map(x => [x.kind, x.rows[0].name])).toEqual([['biz', '별빛'], ['person', '이하늘']]);
  });

  it('번호 칸이 여럿이고 시트가 여럿이면 모두 본다. 숨긴 시트는 보지 않는다', () => {
    const rows = [['상호', '법인등록번호', '사업자등록번호'], ['별빛', '000011-0000007', BIZ[1]]];
    const hidden = { name: '옛것', state: 'hidden', rows };
    expect(brief(look(rows, hidden, rows)).map(x => x.slice(0, 3))).toEqual([[0, 1, 'firm'], [0, 2, 'biz'], [2, 1, 'firm'], [2, 2, 'biz']]);
  });

  it('제목이 없어도 생김새로 안다', () => {
    expect(brief(look([['별빛상사', BIZ[0]], ['하늘공방', BIZ[1]], ['구름식품', BIZ[2]]]))).toEqual([[0, 1, 'biz', '', [1, 2, 3]]]);
    expect(guess(['900101-1234567', '910202-2345678', '920303-1456780'])).toBe('person');
    expect(guess([])).toBe('');
  });

  it('바코드, 송장번호, 전화번호, 계좌번호를 번호로 보지 않는다', () => {
    const got = look([['상품', '바코드', '송장번호', '전화번호', '계좌번호'], ['가', '8801043014830', '568000000011', '010-0000-0001', '000-000-000000'], ['나', '8801043015830', '568000000022', '010-0000-0002', '000-000-000001']]);
    expect([got.found, got.others.map(x => x.label)]).toEqual([[], []]);
  });

  it('무슨 번호인지 모르는 칸은 고르게 남겨 둔다', () => {
    const got = look([['이름', '고유번호'], ['가', '0001234561'], ['나', '0001234562'], ['다', '0001234563']]);
    expect([got.found.length, got.others.map(x => [x.col, x.label, x.rows.length])]).toEqual([0, [[1, '고유번호', 3]]]);
  });

  it('양식에 하나씩 적힌 번호는 왼쪽에 적힌 말을 제목으로 삼는다', () => {
    expect(brief(look([['거래명세서', '', '', ''], ['등록번호', BIZ[0], '등록번호', BIZ[1]], ['상호', '별빛', '상호', '하늘']])).map(x => [x[1], x[3], x[4]])).toEqual([[1, '등록번호', [2]], [3, '등록번호', [2]]]);
    expect(brief(look([['상호', '별빛'], ['사업자등록번호', BIZ[0]], ['주소', '별빛로 1']]))).toEqual([[0, 1, 'biz', '사업자등록번호', [2]]]);
  });

  it('한 사람이 세 줄을 쓰는 급여대장에서는 번호가 있는 줄만 보고, 위에 적힌 이름을 찾는다', () => {
    const one = (code, name, number, pay = 3000000) => [[code, pay, 0, 200000], [name, '', '', ''], [number, 135000, 106350, 27000]];
    const rows = [
      ['급여대장', '', '', ''],
      ['사원코드', '기본급', '상여', '식대'], ['사원명', '휴일근로수당', '연차수당', '가족수당'], ['주민등록번호', '국민연금', '건강보험', '고용보험'],
      ...one('0001', '김보기', '900101-1234567'), ...one('0002', '이하늘', ''), ...one('0003', '박구름', '901332-2******'), ...one('0004', '최나무', '900101-12345'),
      ['합계', 12000000, 0, 800000], ['4 명', '', '', ''], ['', 540000, 425400, 108000],
    ];
    const [got] = look(rows).found;
    expect(got.rows.map(x => [x.at + 1, x.name, x.value])).toEqual([[7, '김보기', '900101-1234567'], [10, '이하늘', ''], [13, '박구름', '901332-2******'], [16, '최나무', '900101-12345']]);
    // 한 사람뿐인 표
    expect(look(rows.slice(0, 7)).found[0].rows.map(x => [x.at + 1, x.name])).toEqual([[7, '김보기']]);
  });

  it('제목이 두 줄이어도 한 사람이 한 줄을 쓰는 표는 줄마다 본다', () => {
    const rows = [['번호', '성명', '인적 사항', '지급액', '비고'], ['', '', '주민등록번호', '', ''], [1, '김보기', '900101-1234567', 100, ''], [2, '이하늘', '', 100, ''], [3, '박구름', '미제출', 100, ''], [4, '최나무', '901332-2234567', 100, '']];
    expect(look(rows).found[0].rows.map(x => [x.at + 1, x.name])).toEqual([[3, '김보기'], [4, '이하늘'], [5, '박구름'], [6, '최나무']]);
  });

  it('주민세와 그 옆의 금액을 이어 붙이지 않는다. 날짜도 번호가 아니다', () => {
    expect(brief(look([['성명', '소득세', '주민세', '차인지급액'], ['김보기', 84850, 8480, 2700980], ['이하늘', 104310, 10430, 2954210], ['박구름', 52850, 5280, 2354210]]))).toEqual([]);
    expect(brief(look([['등록번호', '금액'], [123456, 1000000], [567890, 2000000]]))).toEqual([]);
    expect(brief(look([['운행기록부', '', ''], ['사업자등록번호', '', BIZ[0]], ['날짜', '부서', '성명'], ['2027-01-04', '영업', '김보기'], ['2027. 1. 5.', '영업', '김보기']]))).toEqual([[0, 2, 'biz', '사업자등록번호', [2]]]);
  });

  it('앞자리와 뒷자리를 나누어 적은 표는 붙여서 본다', () => {
    const rows = [['성명', '주민등록번호', '', '지급액'], ['', '앞자리', '뒷자리', ''], ['김보기', '901301', '1234567', 100], ['이하늘', 50101, 3234567, 200], ['박구름', '920101', '', 300]];
    expect(joined(rows).map(x => x[1])).toEqual(['주민등록번호', '주민등록번호', '901301-1234567', '50101-3234567', '920101']);
    expect(brief(look(rows)).map(x => x.slice(1, 3))).toEqual([[1, 'person']]);
    const other = [['우편번호', '금액'], ['123456', '1234567']];
    expect(joined(other)).toBe(other);
  });
});

const NAMES = ['김보기', '이하늘', '박구름', '최나무', '정바다', '강새봄', '조여름', '윤가을', '장겨울', '정모아'];
const person = i => `9001${32 + i}-1234567`; // 32일부터
const biz = i => BIZ[i % 3];
const named = ({ found: [x] }) => x.rows.map(y => [y.at + 1, y.name, y.value]);

describe('한 사람이 두세 줄을 쓰는 표', () => {
  const people = NAMES.slice(0, 6);
  it('제목이 어떻게 적혀 있든 이름, 전화번호, 주소를 번호로 세지 않는다', () => {
    const want = (from, step) => people.map((x, i) => [from + i * step, x, person(i)]);
    // 성명 아래에 주민등록번호. 다른 칸은 두 줄을 합쳤다
    expect(named(look([['성 명', '직종', '일수'], ['주민등록번호', '', ''], ...people.flatMap((x, i) => [[x, '보통인부', 20], [person(i), '', '']])]))).toEqual(want(4, 2));
    // 성명, 주민등록번호, 연락처를 세 줄에
    expect(named(look([['성명', '일당'], ['주민등록번호', ''], ['연락처', ''], ...people.flatMap((x, i) => [[x, 150000], [person(i), ''], ['010-0000-0000', '']])]))).toEqual(want(5, 3));
    // 제목은 한 줄인데 아래에 전화번호를 함께 적었다
    expect(named(look([['성명', '주민등록번호', '주소'], ...people.flatMap((x, i) => [[x, person(i), '보기로 1'], ['', '010-0000-0000', '']])]))).toEqual(want(2, 2));
    // 번호 아래에 주소
    expect(named(look([['성명', '주민등록번호', '일수'], ['', '주소', ''], ...people.flatMap((x, i) => [[x, person(i), 20], ['', `보기시 보기로 ${i + 1}`, '']])]))).toEqual(want(3, 2));
    // 제목 한 칸에 둘을 함께
    expect(named(look([['번호', '성명\n(주민등록번호)', '일수'], ...people.flatMap((x, i) => [[i + 1, x, 20], ['', person(i), '']])]))).toEqual(want(3, 2));
    // 사업자등록번호 아래에 전화번호. 031-000-0000 은 열 자리다
    expect(named(look([['상호', '사업자등록번호', '업태'], ...people.flatMap((x, i) => [[`${x}상사`, biz(i), '도매'], ['', '031-000-0000', '']])])).map(x => x[0])).toEqual([2, 4, 6, 8, 10, 12]);
  });

  it('둘째 제목 줄에 낯선 말만 적혀 있어도 한 사람을 한 번만 센다', () => {
    [['', '은행 계좌', '일당'], ['호칭', '거주지', '비율'], ['', '국적', '']].forEach((under) => {
      const rows = [['성명', '주민등록번호', '등급'], under, ...people.slice(0, 4).flatMap((x, i) => [[x, person(i), '가'], [under[0] && '님', under[1] === '국적' ? '대한민국' : `별빛 ${i + 1}`, under[2] && 30]])];
      expect(named(look(rows)).map(x => x[0]), under.join()).toEqual([3, 5, 7, 9]);
    });
  });

  it('번호 자리에 미제출이나 여권번호를 적은 사람도 센다', () => {
    ['미제출', '추후 제출', 'M00000013', ''].forEach((text) => {
      const rows = [['번호', '성명', '일수'], ['', '주민등록번호', ''], ...NAMES.flatMap((x, i) => [[i + 1, x, 20], ['', [4, 9].includes(i) ? text : person(i), '']])];
      expect(named(look(rows)).map(x => [x[0], x[1]]), text).toEqual(NAMES.map((x, i) => [4 + i * 2, x]));
      expect(named(look(rows))[4], text).toEqual([12, '정바다', text]);
    });
    // 첫 사람이 번호 대신 다른 것을 적은 보통 표
    ['M00000013', '외국인(여권)'].forEach(text => expect(named(look([['번호', '성명', '주민등록번호', '지급액'], ...people.map((x, i) => [i + 1, x, i ? person(i) : text, 100000])]))[0], text).toEqual([2, '김보기', text]));
  });

  it('위 칸과 합쳐서 빈 칸은 번호를 안 적은 것이 아니다', () => {
    const rows = [['성명', '주민등록번호', '일수'], ['직종', '', ''], ...people.flatMap((x, i) => [[x, person(i), 20], ['보통인부', '', '']])];
    const merges = people.map((_, i) => [2 + i * 2, 1, 3 + i * 2, 1]);
    expect(named(look({ name: '', state: 'visible', rows, merges })).map(x => x[0])).toEqual([3, 5, 7, 9, 11, 13]);
  });

  it('한 사람이 한 줄을 쓰는 표에서 하나 걸러 다르게 적은 줄을 말없이 빼지 않는다', () => {
    const lines = odd => look([['성명', '주민등록번호', '지급액'], ...NAMES.map((x, i) => [x, i % 2 ? odd(i) : person(i), 100000])]).found[0].rows.length;
    // 여권번호, 같은 말, 한 자리 모자란 번호, 사업자등록번호
    expect([i => `M0000001${i}`, () => '외국인', i => person(i).slice(0, -1), i => biz(i)].map(lines)).toEqual([10, 10, 10, 10]);
    // 첫 줄부터 말을 적은 짧은 명단
    const short = [['상호', '사업자등록번호', '부서'], ...NAMES.slice(0, 8).map((x, i) => [`${x}상사`, i % 2 ? biz(i) : ['개인', '면세', '위와 같음', '폐업'][i / 2], '영업부'])];
    expect(look(short).found.map(x => x.rows.length)).toEqual([8]);
  });
});

describe('제목인지 적은 말인지', () => {
  const rows = (title, note, at = 3) => [['상호', title, '지역'], ...NAMES.map((x, i) => [`${x}상사`, i === at ? note : biz(i), '서울'])];
  it('보기 번호가 든 제목을 번호로 세지 않는다', () => {
    ['사업자등록번호(예:000-12-34560)', '사업자등록번호 예) 000-12-34560', '사업자등록번호\n(ex. 000-12-34560)', '3. 세금계산서 발행을 위한 사업자등록번호를 적어 주세요 (예: 000-12-34560)'].forEach((title) => {
      const [got] = look(rows(title, BIZ[0])).found;
      expect([got.kind, got.label, got.rows.length, got.rows[0].at], title).toEqual(['biz', title, 10, 1]);
    });
    // 구글 설문의 긴 물음은 예순 자가 넘는다
    const long = '여행자보험에 들기 위해 주민등록번호가 필요합니다. 하이픈을 넣어 정확하게 적어 주세요. 행사가 끝나면 바로 지웁니다. (예: 900132-1234567)';
    expect(look([['성명', long], ...NAMES.map((x, i) => [x, `9801${10 + i}-3000001`])]).found.map(x => [x.kind, x.rows.length, x.rows[0].at])).toEqual([['person', 10, 1]]);
    // 붙여 넣은 표
    expect(columnsOf([{ rows: rows('사업자등록번호(예:000-12-34560)', BIZ[0]) }], true).found.map(x => x.rows.length)).toEqual([10]);
    // 번호를 이렇게 적은 자료는 제목이 아니다
    const data = look([['거래처', '메모'], ...NAMES.map((x, i) => [x, `사업자번호(${biz(i)})`])]);
    expect([...data.found, ...data.others].map(x => [x.label, x.rows.length])).toEqual([['메모', 10]]);
  });

  it('번호 대신 적은 말을 새 제목으로 보지 않는다', () => {
    ['사업자번호 없음', '주민번호로 발행', '사업자등록번호 확인중', '주민번호 미제출'].forEach((text) => {
      [0, 3].forEach((at) => {
        const got = look(rows('사업자등록번호', text, at));
        expect(got.found.map(x => [x.label, x.rows.length, x.rows[at].value]), text).toEqual([['사업자등록번호', 10, text]]);
      });
    });
    // 비고에 적은 말은 그 옆의 금액을 번호로 만들지 않는다
    const noted = [['상호', '사업자등록번호', '비고', '지급액'], ...NAMES.map((x, i) => [`${x}상사`, biz(i), i === 4 ? '사업자번호 변경됨' : '', 15000000])];
    expect(brief(look(noted)).map(x => x.slice(1, 3))).toEqual([[1, 'biz']]);
  });

  it('제목이 ‘번호’나 빈칸이어도 첫 사람부터 적은 말을 제목으로 보지 않는다', () => {
    ['등록번호', '번호', '', '거래처등록번호', '사업자', '사업자등록번호'].forEach((title) => {
      ['사업자번호 없음', '주민번호로 발행', '사업자번호 미등록', '개인'].forEach((text) => {
        [2, 3, 4, 10].forEach((count) => {
          const got = look(rows(title, text, 0).slice(0, count + 1)).found.map(x => [x.kind, x.label, x.rows.length, x.rows[0].value]);
          expect(got, `${title} ${text} ${count}`).toEqual([['biz', title, count, text]]);
        });
      });
    });
    // 말이 여러 줄 이어지고 비고가 드문드문 적힌 명단, 번호보다 말이 많은 짧은 명단
    const words = ['면세', '추후 제출', '주민번호로 발행', '미제출', '위와 같음'];
    const long = [['상호', '등록번호', '비고'], ...NAMES.map((x, i) => [`${x}상사`, words[i] ?? biz(i), i === 5 ? '확인함' : ''])];
    const few = [['상호', '등록번호'], ...NAMES.slice(0, 5).map((x, i) => [`${x}상사`, i % 2 ? biz(i) : words[i]])];
    expect([long, few].map(x => look(x).found.map(y => [y.kind, y.label, y.rows.length]))).toEqual([[['biz', '등록번호', 10]], [['biz', '등록번호', 5]]]);
  });

  it('표 위에 회사 이름을 적은 줄이 있어도 표의 제목 줄을 사람으로 세지 않는다', () => {
    ['사업자', '번호(10자리)', '등록증', '사업자 번호'].forEach((title) => {
      [[], ['', '', '', '']].forEach((gap) => {
        const got = look([['회사명', '별빛상사', '작성일', '2026-12-01'], ...(gap.length ? [gap] : []), ['가게', title, '동네', '메모'], ...NAMES.map((x, i) => [`${x}네`, biz(i), '별빛동', ''])]).found;
        expect(got.map(x => [x.label, x.rows.length]), title).toEqual([[title, 10]]);
      });
    });
  });

  it('‘폐업 사업자등록번호’처럼 그런 말로 시작하는 제목은 제목으로 본다', () => {
    ['폐업 사업자등록번호', '(미확인) 사업자번호', '확인 필요 사업자등록번호', '확인필요(사업자등록번호)'].forEach((title) => {
      const got = look([['상호', title, '지역'], ...NAMES.map((x, i) => [`${x}상사`, biz(i).replaceAll('-', ''), '서울'])]).found;
      expect(got.map(x => [x.kind, x.label, x.rows.length]), title).toEqual([['biz', title, 10]]);
    });
  });

  it('표 위에 적은 글과 안내 문장 때문에 그 아래의 날짜나 전화번호를 번호로 보지 않는다', () => {
    ['거래처 사업자등록번호 목록', '※ 주민등록번호가 들어 있으니 밖으로 보내지 마세요', '사업자등록번호 확인 명단'].forEach((text) => {
      ['2026-12-01', '010-0000-0000', 20260001].forEach((first) => {
        const got = look([[text, '', ''], ['', '', ''], ['거래일자', '상호', '사업자등록번호'], ...NAMES.map((x, i) => [first, `${x}상사`, biz(i)])]);
        expect(brief(got).map(x => [x[1], x[2], x[4].length]), `${text} ${first}`).toEqual([[2, 'biz', 10]]);
      });
    });
    expect(look([['1. 사업자등록번호는 하이픈(-)을 넣어 적어 주십시오.'], ['2. 주민등록번호는 적지 마십시오.'], ['3. 문의: 02-000-0000'], ['보기) 000-00-00000']]).found).toEqual([]);
  });

  it('아래로 이어진 다른 표는 따로 본다', () => {
    const two = look([['상호', '사업자등록번호'], ['별빛', BIZ[0]], ['하늘', BIZ[1]], ['', ''], ['성명', '주민등록번호'], ['김보기', person(0)], ['이하늘', person(1)]]);
    expect(brief(two)).toEqual([[0, 1, 'biz', '사업자등록번호', [2, 3]], [0, 1, 'person', '주민등록번호', [6, 7]]]);
    const next = look([['주민등록번호', '성명', '지급액'], [person(0), '김보기', 100], [person(1), '이하늘', 100], ['사업자번호', '공급가액', '세액'], [BIZ[0], 100, 10], [BIZ[1], 100, 10]]);
    expect(brief(next)).toEqual([[0, 0, 'person', '주민등록번호', [2, 3]], [0, 0, 'biz', '사업자번호', [5, 6]]]);
  });
});

describe('나누어 적은 번호', () => {
  it('사업자등록번호를 세 칸에 나누어 적은 표를 붙여서 본다. 한 칸의 자릿수가 틀린 줄도 함께 본다', () => {
    const parts = i => biz(i).split('-');
    const rows = [['상호', '사업자등록번호', '', '', '대표자'], ...NAMES.map((x, i) => [`${x}상사`, ...parts(i), x])];
    rows[4][3] = '3456';
    const [got] = look(rows).found;
    expect([got.rows.length, got.rows[0].value, got.rows[3].value]).toEqual([10, BIZ[0], `${BIZ[0].slice(0, 7)}3456`]);
    // 수로 저장되어 앞의 0이 사라진 것
    expect(look([['사업자등록번호', '', ''], [0, 12, 34560], [0, 81, 9], [0, 90, 1]]).found[0].rows.map(x => x.value)).toEqual(BIZ);
    // 붙여 넣은 세 칸
    expect(columnsOf([{ rows: [['사업자등록번호', '', ''], ...[0, 1, 2].map(parts)] }], true).found[0].rows.map(x => x.value)).toEqual(BIZ);
    // 제목이 세 칸을 합친 것이 아니면 붙이지 않는다
    const other = [['사업자등록번호', '수량', '금액'], ['100', '12', '34560']];
    expect(joined(other)).toBe(other);
  });

  it('앞자리와 뒷자리를 나누어 적은 표 아래에 거래처 표가 이어지면 붙이지 않는다', () => {
    const got = look([['성명', '주민등록번호', ''], ['', '앞자리', '뒷자리'], ['김보기', '900132', '1234567'], ['이하늘', '900133', '1234567'], ['', '', ''], ['번호', '사업자번호', '상호'], [1, BIZ[0], '별빛상사'], [2, BIZ[1], '하늘공방']]);
    expect(got.found.map(x => [x.kind, x.rows.map(y => [y.at + 1, y.value])])).toEqual([['person', [[3, '900132-1234567'], [4, '900133-1234567']]], ['biz', [[7, BIZ[0]], [8, BIZ[1]]]]]);
  });

  it('카톡으로 받은 글처럼 한 줄에 하나씩 적은 것을 읽는다', () => {
    const talk = [0, 1, 2].flatMap(i => [[`상호: ${['별빛상사', '하늘공방', '구름식품'][i]}`], [`사업자번호: ${biz(i)}`], [`대표: ${NAMES[i]}`], ['']]);
    const { found: [got] } = columnsOf([{ rows: talk }], true);
    expect(got.rows.map(x => [x.at + 1, x.name, x.value])).toEqual([[2, '별빛상사', BIZ[0]], [6, '하늘공방', BIZ[1]], [10, '구름식품', BIZ[2]]]);
  });
});

describe('번호 칸이 둘 넘는 표', () => {
  it('둘 가운데 하나만 적는 표에서 다른 쪽을 비었다고 하지 않는다. 둘 다 비어 있으면 알린다', () => {
    const rows = [['상호', '사업자등록번호', '주민등록번호'], ...NAMES.map((x, i) => [`${x}상사`, i % 2 ? biz(i) : '', i % 2 || i === 6 ? '' : person(i)])];
    const got = look(rows).found;
    expect(got.map(x => [x.kind, x.rows.map(y => y.at)])).toEqual([['biz', [2, 4, 6, 7, 8, 10]], ['person', [1, 3, 5, 7, 9]]]);
    expect(got[0].rows.filter(x => x.value === '').map(x => x.at)).toEqual([7]);
    // 두 칸을 다 적는 표에서는 빈 칸을 알린다
    const both = [['상호', '사업자등록번호', '주민등록번호'], ...NAMES.map((x, i) => [`${x}상사`, biz(i), i === 3 ? '' : person(i)])];
    expect(look(both).found[1].rows.filter(x => x.value === '').map(x => x.at)).toEqual([4]);
  });

  it('법인이 아닌 곳의 법인등록번호는 비어 있어도 빠진 것이 아니다', () => {
    const rows = [['상호', '사업자등록번호', '법인등록번호'], ['별빛', '000-81-00009', '000011-0000007'], ['하늘', '000-12-34560', ''], ['구름', '000-81-00009', '']];
    expect(look(rows).found[1].rows.map(x => x.at)).toEqual([1, 3]);
  });

  it('이름 칸을 바르게 고른다', () => {
    const own = (cells, row, from = 1) => look([...cells, ...Array.from({ length: 3 }, () => row)]).found.map(x => [x.kind, x.rows[0].name]).slice(0, from);
    // 대표자 주민번호는 이름이 아니다
    expect(own([['상호', '대표자 주민번호', '사업자등록번호']], ['별빛상사', person(0), BIZ[0]], 2)).toEqual([['person', '별빛상사'], ['biz', '별빛상사']]);
    // 영문 이름은 외국인에게만 적혀 있다
    expect(own([['성명', '영문 성명', '주민등록번호']], ['김보기', '', person(0)])).toEqual([['person', '김보기']]);
    expect(own([['차량번호', '차주', '상호', '주민등록번호']], ['00가0000', '김보기', '별빛상사', person(0)])).toEqual([['person', '김보기']]);
    // 두 줄짜리 제목에서 위아래로 합친 칸의 말은 윗줄에 있다
    expect(own([['번호', '상호', '사업자 정보', ''], ['', '', '사업자등록번호', '대표자 성명']], [1, '별빛상사', BIZ[0], '김보기'])).toEqual([['biz', '별빛상사']]);
  });
});

describe('끝자리만 바꾸어 여럿 적은 것', () => {
  const ends = Array.from({ length: 10 }, (_, i) => `980101-300000${i}`); // 2098년생이라 아직 없는 번호다
  it('여러 칸이나 시트에 나누어 적어도 앞의 열두 자리를 함께 센다', () => {
    const [cols, tabs] = [[{ rows: [['성명', ...ends.map(() => '번호')], ['김보기', ...ends]] }], ends.map(x => ({ rows: [['성명', '번호'], ['김보기', x]] }))];
    [cols, tabs].forEach(x => expect(Array.from(triedIn(x))).toEqual(['980101300000']));
    expect(triedIn([{ rows: ends.slice(0, 2).map(x => [x]) }]).size).toBe(0);
    expect(triedIn([{ rows: Array.from({ length: 9 }, (_, i) => [Number(`900132123456${i}`)]) }]).size).toBe(0); // 날짜가 아니면 주민등록번호가 아니다
  });

  it('검사 숫자로 칸을 고르지 않는다. 골라 보인 칸이 맞는 끝자리를 알려 주게 된다', () => {
    ['번호', '관리번호', ''].forEach((title) => {
      const got = look([['성명', ...ends.map(() => title)], ...NAMES.slice(0, 3).map(x => [x, ...ends])]);
      expect([got.found.length, got.others.length], title).toEqual([0, 10]);
    });
  });
});
