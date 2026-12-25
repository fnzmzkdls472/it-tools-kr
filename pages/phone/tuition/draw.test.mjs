// 교육비납입증명서 한 장: 법에 나온 글이 한 자도 빠지지 않는지, 적은 것이 제자리에 나오는지, 칸이나 종이 밖으로 나가지 않는지
import { describe, expect, it } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { A4, paper } from '../core/paper.js';
import { ASK, LAW, PAPER, SAY, certificate, oneOf, pageOf } from './draw.js';
import { examples } from './example.js';
import { MAX, empty, newKid } from './model.js';

const flat = text => text.replaceAll('\u00A0', ' ').replaceAll('\u2003', ' ');
const tight = text => flat(text).replace(/\s/g, '');
function look(one, stamp) {
  const ctx = fakeCanvas();
  const pictures = [];
  // 선과 도장은 그리는 시늉만 한다
  const quiet = new Proxy({ ...ctx, drawImage: (...x) => pictures.push(x) }, { get: (all, key) => (key in all ? all[key] : () => {}), set: (all, key, value) => Reflect.set(all, key, value) });
  certificate(paper(quiet, 1654, A4), one, stamp);
  const mm = A4.w / 1654;
  return {
    pictures,
    all: flat(ctx.drawn.map(({ str }) => str).filter(Boolean).join(' ')),
    drawn: ctx.drawn.map(x => ({ ...x, str: flat(x.str), top: x.y * mm })),
    over: ctx.drawn.filter(({ width, max, y }) => width > max + 0.5 || y < 0 || y * mm > A4.h - 5).map(({ str }) => str),
  };
}
const blank = oneOf(empty(), { name: '', parent: '', relation: '', years: {} }, 2026, '');
const made = (kid, more = {}) => oneOf({ ...empty(), kind: 'sport', shop: { name: '하늘태권도장', number: '000-00-00000', owner: '김대표', phone: '02-123-4567', address: '서울시 보기구 보기로 12, 2층' }, ...more }, newKid({ name: '김보기', parent: '김어른', ...kid }), 2026, '2027-01-12');
const full = Array.from({ length: 12 }, () => 150000);
const none = full.map(() => 0);

describe('법에 나온 서식', () => {
  it('빈 서식에 서식의 글이 모두 있다', () => {
    const { all, over } = look(blank);
    expect(over).toEqual([]);
    const official = [LAW, '(앞쪽)', '교육비납입증명서', '①상호', '②사업자등록번호', '③대표자', '④전화번호', '⑤주소', '신청인', '⑥성명', '⑦주민등록번호', '⑧주소', '대상자', '⑨성명', '⑩신청인과의관계',
      'Ⅰ.교육비부담명세', '⑪납부연월', '⑫종류', '⑬구분', '⑭총교육비(A)', '장학금등(B)', '학비감면등', '직접지급액', '공제대상', '교육비부담액(C=A-B)', '계',
      'Ⅱ.교복구입명세', '구입연월', '품목', '수량', '단가', '금액', '사용목적', '교육비공제신청용', ASK, '년월일', '(서명또는인)', SAY, '확인자', PAPER];
    expect(official.filter(text => !tight(all).includes(tight(text)))).toEqual([]);
    expect(tight(all).split('(서명또는인)').length - 1).toBe(2);
    expect(all).not.toContain('이하 여백');
  });

  it('작은 글씨를 빼면 우리 주소가 나오지 않는다', () => {
    expect(look(blank).all).toContain('too-liz.com');
    expect(look({ ...blank, foot: false }).all).not.toContain('too-liz');
    expect(look(blank).all).not.toContain('예시');
  });

  it('주민등록번호와 신청인의 주소는 언제나 비워 둔다', () => {
    const { drawn } = look(made({ years: { 2026: { won: full, extra: [] } } }));
    ['⑦ 주민등록번호', '⑧ 주소'].forEach((label) => {
      const at = drawn.find(x => x.str === label);
      expect(at, label).toBeTruthy();
      const beside = drawn.filter(x => Math.abs(x.top - at.top) < 3 && x.x > at.x).map(x => x.str);
      expect(beside, label).toEqual([]);
    });
  });
});

describe('적은 증명서', () => {
  it.each(Object.entries(examples))('예시 %s: 적은 것이 모두 나오고 예시라고 적혀 있다', (key, [, one]) => {
    const { all, over } = look(one);
    expect(over).toEqual([]);
    [...Object.values(one.shop), one.kid.name, ...one.lines.flatMap(x => [x.when, x.what, x.won.toLocaleString('ko-KR')])].filter(Boolean).forEach(text => expect(tight(all), text).toContain(tight(text)));
    expect(all).toContain('이름과 번호, 금액은 모두 예시입니다.');
    expect(all).toContain(one.lines.reduce((a, x) => a + x.won, 0).toLocaleString('ko-KR'));
  });

  it('달마다 한 줄씩, 총교육비와 공제대상에 같은 금액이 나오고 합계가 맞는다', () => {
    const { drawn, all } = look(made({ years: { 2026: { won: full, extra: [] } } }));
    expect(drawn.filter(x => x.str === '150,000')).toHaveLength(24);
    expect(drawn.filter(x => x.str === '1,800,000')).toHaveLength(2);
    expect(drawn.filter(x => x.str === '수업료')).toHaveLength(12);
    expect(drawn.filter(x => x.str === '체육시설')).toHaveLength(12);
    expect(drawn.filter(x => /^2026\. \d+\.$/.test(x.str)).map(x => x.str)).toEqual(full.map((_, i) => `2026. ${i + 1}.`));
    expect(all).not.toContain('이하 여백');
    // 금액은 그 달과 같은 줄에 있다
    const [march, money] = [drawn.find(x => x.str === '2026. 3.'), drawn.filter(x => x.str === '150,000')[4]];
    expect(Math.abs(march.top - money.top)).toBeLessThan(1);
  });

  it('줄이 남으면 이하 여백이라고 적고, 급식비는 1월부터 12월까지 한 줄로 적는다', () => {
    const { all, drawn } = look(made({ years: { 2026: { won: [150000, ...none.slice(1)], extra: [{ what: '급식비', won: 480000 }] } } }));
    expect(all).toContain('이하 여백');
    expect(all).toContain('2026. 1.~12. 체육시설 급식비 480,000');
    expect(drawn.filter(x => x.str === '630,000')).toHaveLength(2);
  });

  it('신청인을 모르면 신청인의 이름과 관계를 함께 비운다', () => {
    const { all } = look(made({ parent: '', years: { 2026: { won: full, extra: [] } } }));
    expect(all).not.toContain('자녀');
    expect(look(made({ years: { 2026: { won: full, extra: [] } } })).all.split('김어른').length - 1).toBe(2); // 위쪽의 신청인과 서명하는 자리
  });

  it('이름과 주소를 끝까지 길게 적고 줄이 가장 많아도 칸 밖으로 나가지 않는다', () => {
    const fill = (text, most) => text.repeat(40).slice(0, most);
    const shop = { name: fill('하늘바다국제태권도장', MAX.name), number: '000-00-00000', owner: fill('김보기', MAX.owner), phone: '010-0000-0000', address: fill('서울특별시 보기구 보기동로 12길 ', MAX.address) };
    const kid = { name: fill('김하늘', MAX.kid), parent: fill('김보기', MAX.parent), relation: fill('손자녀', MAX.relation), years: { 2026: { won: full.map(() => 99999999), extra: [{ what: '급식비', won: 99999999 }, { what: '특별활동비', won: 99999999 }] } } };
    const { over, drawn } = look(made(kid, { shop }));
    expect(over).toEqual([]);
    expect(drawn.filter(x => x.str === '99,999,999')).toHaveLength(28);
    expect(drawn.filter(x => x.str === '1,399,999,986')).toHaveLength(2);
    // 겹치는 줄이 없다: 같은 칸에서 위아래로 이어지는 금액의 간격이 글자보다 넓다
    const tops = drawn.filter(x => x.str === '99,999,999').map(x => x.top).sort((a, b) => a - b).filter((_, i) => i % 2 === 0);
    tops.slice(1).forEach((top, i) => expect(top - tops[i]).toBeGreaterThan(4));
  });

  it('적은 줄이 적을수록 종이를 고르게 채운다. 맨 아래의 줄은 늘 같은 자리에 있다', () => {
    const last = won => look(made({ years: { 2026: { won, extra: [] } } })).drawn.find(x => x.str === flat(PAPER)).top;
    const [one, six, all] = [last([150000, ...none.slice(1)]), last(full.map((n, i) => (i < 6 ? n : 0))), last(full)];
    [one, six, all].forEach(top => expect(top).toBeGreaterThan(262));
    [one, six, all].forEach(top => expect(top).toBeLessThan(291));
  });
});

describe('도장과 서명', () => {
  it('도장 사진은 고른 때만 확인자 자리에 그린다', () => {
    const stamp = { width: 200, height: 200 };
    expect(look(made({}, { seal: 'photo' }), stamp).pictures).toHaveLength(1);
    expect(look(made({}, { seal: '' }), stamp).pictures).toHaveLength(0);
    expect(look(made({}, { seal: 'photo' }), null).pictures).toHaveLength(0); // 그림이 망가졌어도 증명서는 나온다
  });
  it('서명은 고른 때만 딸려 간다', () => {
    const ink = { w: 300, h: 100, ink: 'x' };
    expect(made({}, { seal: 'ink', ink }).ink).toEqual(ink);
    expect(made({}, { seal: '', ink }).ink).toBeNull();
  });
  it('A4 한 장이고, 사진이 없으니 작게 담는다고 알려 준다', () => {
    const page = pageOf(blank);
    expect([page.height, page.sheet, page.pages.length, page.small]).toEqual([Number.POSITIVE_INFINITY, A4, 1, true]);
  });
});
