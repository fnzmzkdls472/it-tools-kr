// 화면과 결과 파일에 적을 말. 번호는 모두 지어낸 것이다
import { describe, expect, it } from 'vitest';
import { reckon } from './desk.js';
import { REASONS, closed, countText, mark, monthly, noteOf, reasonOf, seen, title, veil } from './words.js';

const TODAY = '2026-12-26';
const of = (kind, ...values) => reckon({ kind, rows: values.map((value, at) => ({ at, value, name: '김보기' })) }, TODAY);
const line = (kind, value) => of(kind, value).lines[0];

describe('화면에 보일 번호', () => {
  it('주민등록번호는 어떻게 적혀 있어도 뒤의 여섯 자리가 보이지 않는다', () => {
    const list = ['900101-1234567', '9001011234567', '900101 1234567', 9001011234567, '901332-1234567', '900101-12345678', '981231-3234567', '900101-I234567', '9OO101-1234567', '김보기 900101-1234567\n이하늘 910202-2345678'];
    list.forEach((x) => {
      const text = seen(line('person', x));
      expect(text, String(x)).not.toMatch(/234567|345678/);
      expect(text.replace(/\D/g, '').length, text).toBeLessThanOrEqual(14);
    });
    expect(seen(line('person', '900101-1234567'))).toBe('900101-1******');
  });

  it('사업자등록번호나 법인등록번호 칸에 잘못 적은 것도 가린다', () => {
    ['biz', 'both'].forEach(kind => ['900101-1234567', '9001011234567', '90010112345', '900101-123456', '대표 900101-1234567', '900101-1234567, 910202-2345678'].forEach((x) => {
      expect(seen(line(kind, x)), `${kind} ${x}`).not.toMatch(/12345|34567/);
    }));
    expect(veil('김보기(900101-1234567)')).toBe('김보기(900101-1******)');
    expect(veil('별빛상사 02-000-1234')).toBe('별빛상사 02-000-1234');
  });

  it('법인등록번호는 다 보인다', () => {
    expect(seen(line('firm', '0000110000007'))).toBe('000011-0000007');
    expect(seen(line('biz', '000011-0000007'))).toBe('000011-0000007');
  });

  it('자릿수가 다른 번호는 어디가 빠졌는지 볼 수 있게 적힌 대로 보인다', () => {
    expect(seen(line('biz', '000-12-3456'))).toBe('000-12-3456');
    expect(seen(line('biz', '000-2-34560'))).toBe('000-2-34560');
    expect(seen(line('person', '900101-12345678'))).toBe('900101-1*******');
    expect(seen(line('person', '90010-1234567'))).toBe('90010-1******');
    expect(seen(line('person', '900101123456'))).toBe('900101******');
  });

  it('글자가 섞인 번호는 적힌 대로 보인다', () => {
    expect(seen(line('biz', 'O00-12-34560'))).toBe('O00-12-34560');
    expect(seen(line('person', '9OO101-1234567'))).toBe('9OO101-1******');
  });

  it('사업자등록번호는 다 보인다', () => {
    expect(seen(line('biz', '0001234561'))).toBe('000-12-34561');
  });
});

describe('까닭', () => {
  it('모든 까닭에 제목이 있다', () => {
    const lines = [...of('biz', '000-12-34561', '000-12-3456', '000-12-345601', 'O00-12-34560', '미등록', '000-00-00000', '900101-1234567', '000-12-34560\n000-81-00009').lines, ...of('person', '900101-1234567', '900101-5234567', '901332-1234567', '981231-3234567', '900101-9234567', '8.00E+12').lines, ...of('firm', '000011-0000001').lines];
    lines.forEach((x) => {
      expect(REASONS[reasonOf(x)], x.state).toHaveLength(2);
      expect(mark(x), x.state).toMatch(/^확인: /);
    });
    expect(new Set(lines.map(reasonOf)).size).toBe(Object.keys(REASONS).length - 1); // 0이 빠진 것(zero)만 빼고
  });

  it('틀렸다고 잘라 말하지 않고, 맞는 숫자를 알려 주지 않는다', () => {
    const all = Object.values(REASONS).flat().join(' ');
    expect(all).not.toMatch(/틀렸습니다|가짜|위조|잘못된 번호입니다/);
    expect(mark(line('biz', '000-12-34561'))).toBe('확인: 검사 숫자가 맞지 않습니다. 사업자등록증과 견주어 보세요');
    expect(mark(line('person', '900101-5234567'))).toBe('확인: 검사 숫자가 맞지 않습니다. 외국인등록증과 똑같으면 그대로 두세요');
  });

  it('바른 번호여도 걸릴 수 있는 것은 그대로 두라고 적는다', () => {
    ['person', 'foreign', 'firm'].forEach(x => expect(REASONS[x][1], x).toContain('똑같으면 그대로 두세요'));
    expect(REASONS.biz[1]).not.toContain('그대로 두세요');
  });

  it('맨 앞의 0이 빠진 것이 분명하면 그렇게 적고, 그럴 수 있으면 그럴 수 있다고 적는다', () => {
    const [apart, joint] = of('person', '30405-3234567', 304053234567).lines;
    expect([apart.state, seen(apart), mark(apart)]).toEqual(['check', '030405-3******', '확인: 검사 숫자가 맞지 않습니다 (맨 앞의 0도 빠져 있음). 등본과 똑같으면 그대로 두세요']);
    expect([joint.state, seen(joint), mark(joint)]).toEqual(['short', '304053******', '확인: 자릿수가 모자랍니다 (13자리여야 하는데 12자리, 맨 앞의 0이 빠졌을 수 있음)']);
    // 0 을 넣어도 있는 날짜가 되지 않으면 그런 말을 하지 않는다
    expect(of('person', '34567-3234567', '30405-1234567', 345673234567).lines.map(x => mark(x))).toEqual(Array.from({ length: 3 }, () => '확인: 자릿수가 모자랍니다 (13자리여야 하는데 12자리)'));
  });

  it('덧붙이는 말', () => {
    expect(noteOf(line('biz', '000-12-3456'))).toBe('10자리여야 하는데 9자리');
    expect(noteOf(line('biz', '900101-1234567'))).toBe('주민등록번호로 보임');
    expect(noteOf(line('person', '981231-3234567'))).toBe('2098년생으로 읽힘');
    expect(noteOf(line('biz', 'O00-12-34560'))).toBe('섞인 글자: O');
    expect(noteOf(line('biz', '000-12-34560'))).toBe('');
  });

  it('결과 칸의 말. 주민등록번호가 결과 칸에 다시 적히지 않는다', () => {
    expect([mark(line('biz', '000-12-34560')), mark(line('biz', '')), mark(line('person', '210101-3000000')), mark(line('person', '900101-1******'))]).toEqual(['맞음', '비어 있음', '날짜와 자릿수 맞음(검사 숫자가 없는 번호)', '가린 번호']);
    expect(mark(line('biz', '000-12-34560'), 2)).toBe('맞음, 같은 번호가 모두 3번 적혀 있음'); // 2: 같은 번호가 적힌 다른 줄의 수. '2줄' 이라고 하면 둘째 줄로 읽는다
    expect(mark(line('person', '900101-1234567'))).not.toMatch(/\d{6}/);
  });
});

describe('읽지 못한 파일', () => {
  it('거래처나 직원 명단에는 없는 기간을 바꾸라고 하지 않는다', () => {
    expect([closed('long'), closed('blank')]).toEqual(['글이 든 줄이 6만 줄을 넘는 파일입니다. 파일을 나누어 넣어 주세요.', '적힌 것이 없는 파일입니다. 다른 파일인지 보아 주세요.']);
    ['xls', 'cipher', 'zip', 'torn', 'empty', 'zeros', 'packed', 'other', 'json', 'blank', 'page', 'xlsb', 'long', 'big'].forEach(why => expect(closed(why), why).not.toMatch(/기간|undefined/));
  });
});

describe('센 것', () => {
  it('맨 위의 제목', () => {
    expect(title([of('biz', '000-12-34560', '000-12-34561')])).toBe('번호 2개 가운데 1개를 다시 보세요');
    expect(title([of('biz', '000-12-34560', '000-81-00009')])).toBe('번호 2개가 모두 규칙에 맞습니다');
    expect(title([of('biz', '000-12-34560', '')])).toBe('적힌 번호 1개는 규칙에 맞고, 1줄은 비어 있습니다');
    expect(countText(of('biz', '000-12-34560', '000-12-34561', '').counts)).toBe('맞음 1, 다시 볼 것 1, 비어 있는 줄 1');
  });

  it('신청 칸에는 몇 줄인지만 옮긴다', () => {
    const text = monthly({ columns: [{ kind: 'person', ...of('person', '900101-1234567', '901332-1234567', '210101-3000000') }] });
    expect(text).toContain('주민등록번호 3줄(다시 볼 것 2)');
    expect(text).not.toMatch(/김보기|\d{5}/);
  });
});
