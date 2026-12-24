import { describe, expect, it } from 'vitest';
import { changer } from './fake.js';

// 하나씩 새로 만들어 바꿔 본다
const fake = (kind, text, label) => changer().cell(kind, text, label);
const star = (kind, text, label) => changer({ star: true }).cell(kind, text, label);

describe('이름', () => {
  it.each([
    ['홍길동', '김가나', '홍*동'],
    ['김수', '김가', '김*'],
    ['남궁민수', '김가나다', '남**수'],
    ['홍길동님', '김가나님', '홍*동님'],
    ['보호자 홍길동', '보호자 김가나', '보호자 홍*동'],
    ['홍길동(배우자)', '김가나(배우자)', '홍*동(배우자)'],
    ['홍 길 동', '김 가 나', '홍 * 동'],
    ['홍길동 ', '김가나 ', '홍*동 '], // 뒤에 붙은 띄어쓰기는 그대로 둔다. 식이 틀린 까닭이 거기 있을 수 있다
    ['John Smith', 'Duqi Bibun', 'J*** S****'],
  ])('%s', (text, made, stars) => {
    const got = fake('name', text);
    /[a-z]/i.test(text) ? expect(got).toMatch(/^[A-Z][a-z]{3} [A-Z][a-z]{4}$/) : expect(got).toBe(made);
    expect(got).not.toBe(text);
    expect(star('name', text)).toBe(stars);
  });

  it('한 칸에 여럿을 적었으면 따로따로 바뀐다', () => {
    const by = changer();
    expect(by.cell('name', '홍길동, 김예시')).toBe('김가나, 이다라');
    expect(by.cell('name', '김예시')).toBe('이다라');
    expect(by.cell('name', '홍길동 김예시')).toBe('김가나 이다라');
    expect(by.cell('name', '홍길동 외 2명')).toBe('김가나 외 2명');
  });

  it('같은 이름은 같은 것으로, 다른 이름은 다른 것으로 바뀐다', () => {
    const by = changer();
    const list = Array.from({ length: 3000 }, (_, i) => `홍${String.fromCharCode(44032 + i)}동`);
    const made = list.map(x => by.cell('name', x));
    expect(new Set(made).size).toBe(3000);
    expect(list.map(x => by.cell('name', x))).toEqual(made);
    expect(made.every(x => /^[가-힣]{3}$/.test(x))).toBe(true);
  });

  it('파일에 이미 있는 이름은 지어내지 않는다', () => {
    const by = changer({ taken: key => key === '김가나' });
    expect(by.cell('name', '홍길동')).toBe('이다라');
  });

  it('이름이 아닌 말은 그대로 둔다', () => {
    ['합계', '-', '미정', '없음', '일반'].forEach(text => expect([text, fake('name', text)]).toEqual([text, text]));
  });
});

describe('가게와 회사', () => {
  it.each([
    ['한빛식당', '가나식당', '한**당'],
    ['(주)한빛상사', '(주)가나상사', '(주)한**사'],
    ['한빛상사 주식회사', '가나상사 주식회사', '한**사 주식회사'],
    ['주식회사 두리', '주식회사 김가', '주식회사 두*'],
  ])('%s', (text, made, stars) => {
    expect(fake('firm', text)).toBe(made);
    expect(star('firm', text)).toBe(stars);
  });
});

describe('번호', () => {
  it.each([
    ['phone', '010-1234-5678', '010-0000-0001', '010-****-5678'],
    ['phone', '01012345678', '01000000001', '010****5678'],
    ['phone', '02-123-4567', '02-000-0001', '02-***-4567'],
    ['phone', '031) 123-4567', '031) 000-0001', '031) ***-4567'],
    ['phone', '+82-10-1234-5678', '+82-10-0000-0001', '+82-10-****-5678'],
    ['phone', '010.1234.5678 / 02-123-4567', '010.0000.0001 / 02-000-0002', '010.****.5678 / 02-***-4567'],
    ['rrn', '900203-1234567', '900101-1000001', '900203-1******'],
    ['rrn', '900203', '900101', '90****'],
    ['account', '110-234-567890', '000-000-000001', '***-***-**7890'],
    ['account', '예시은행 110-234-567890 홍길동', '예시은행 000-000-000001 김가나', '예시은행 ***-***-**7890 홍*동'],
    ['card', '1234-5678-9012-3456', '0000-0000-0000-0001', '1234-****-****-3456'],
    ['bizno', '123-45-67890', '000-00-00001', '123-45-*****'],
    ['car', '12가 3456', '00가 0001', '12가 **56'],
    ['car', '123나4567', '000가0001', '123나**67'],
  ])('%s %s', (kind, text, made, stars) => {
    expect(fake(kind, text)).toBe(made);
    expect(star(kind, text)).toBe(stars);
  });

  it('붙임표를 다르게 적어도, 나라 번호를 붙여도 같은 번호는 같은 것으로 바뀐다', () => {
    const by = changer();
    expect(['010-1234-5678', '01012345678', '010 1234 5678', '+82 10-1234-5678'].map(x => by.cell('phone', x))).toEqual(['010-0000-0001', '01000000001', '010 0000 0001', '+82 10-0000-0001']);
    expect(by.number('phone', 1012345678)).toEqual({ n: 1000000001 }); // 숫자로 적어 앞의 0이 없어진 것
    expect(by.cell('phone', '010-1234-5679')).toBe('010-0000-0002');
  });

  it('지어낸 번호가 그 파일에 이미 있으면 건너뛴다', () => {
    expect(changer({ taken: key => key === '01000000001' }).cell('phone', '010-1234-5678')).toBe('010-0000-0002');
  });
});

describe('주소, 생년월일, 메일', () => {
  it.each([
    ['address', '서울시 강남구 예시로 12, 3층', '서울시 강남구 가나로 1', '서울시 강남구 예시로 ***'],
    ['address', '경기도 성남시 분당구 견본로 34-5', '경기도 성남시 분당구 가나로 1', '경기도 성남시 분당구 견본로 ***'],
    ['address', '강원 춘천시 보기면 연습리 12', '강원 춘천시 가나로 1', '강원 춘천시 보기면 ***'],
    ['address', '서울시 강남구', '서울시 강남구', '서울시 강남구'],
    ['birth', '1990-02-03', '1990-01-01', '1990-**-**'],
    ['birth', '1990년 2월 3일', '1990년 1월 1일', '1990년 *월 *일'],
    ['birth', '900203', '900101', '90****'],
    ['mail', 'hong@example.com', 'user1@example.com', 'ho***@example.com'],
  ])('%s %s', (kind, text, made, stars) => {
    expect(fake(kind, text)).toBe(made);
    expect(star(kind, text)).toBe(stars);
  });

  it('날짜로 적은 생일은 해만 남기고 1월 1일로 바뀐다. 별표는 글자가 된다', () => {
    const n = Date.UTC(1990, 1, 3) / 864e5 + 25569;
    expect(changer().number('birth', n, true)).toEqual({ n: Date.UTC(1990, 0, 1) / 864e5 + 25569 });
    expect(changer({ star: true }).number('birth', n, true)).toEqual({ t: '1990-**-**' });
  });
});

describe('글 속에 섞인 것', () => {
  it('바꾸기로 한 이름과, 모양이 뚜렷한 번호와 메일을 바꾼다', () => {
    const by = changer();
    by.cell('name', '홍길동');
    expect(by.text('홍길동 3월 회비')).toBe('김가나 3월 회비');
    expect(by.text('홍길동님이 다녀감(010-1234-5678)')).toBe('김가나님이 다녀감(010-0000-0001)');
    expect(by.text('홍길동에게 hong@example.com 으로')).toBe('김가나에게 user1@example.com 으로');
    expect(by.text('12월 5일 3,000원 1234-5678')).toBe('12월 5일 3,000원 1234-5678'); // 주문번호나 날짜는 건드리지 않는다
  });

  it('두 글자 이름은 다른 말 속에 든 것과 헷갈리면 바꾸지 않는다', () => {
    const by = changer();
    by.cell('name', '이수');
    expect(by.text('이수 과목')).toBe('김가 과목');
    expect(by.text('이수역 앞')).toBe('이수역 앞');
  });
});

describe('보기로 보여 준 것과 파일에 든 것', () => {
  it('먼저 만든 것을 넘겨주면 똑같이 바뀐다', () => {
    const one = changer();
    const list = [['name', '홍길동'], ['phone', '010-1234-5678'], ['address', '서울시 강남구 예시로 12'], ['mail', 'a@b.co'], ['memo', '단골']];
    const made = list.map(([kind, text]) => one.cell(kind, text, '비고'));
    const two = changer({ like: one });
    expect(list.slice().reverse().map(([kind, text]) => two.cell(kind, text, '비고')).reverse()).toEqual(made);
    expect(two.cell('name', '김예시')).not.toBe(made[0]);
  });
});
