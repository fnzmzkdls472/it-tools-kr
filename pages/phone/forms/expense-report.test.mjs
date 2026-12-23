import { describe, expect, it } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { paper } from '../core/paper.js';
import { calc } from '../form/calc.js';
import { unprinted } from '../form/check-paper.js';
import { check, read } from '../form/check.js';
import { clean, copy, missing } from '../form/doc.js';
import { fileOn, titleOn } from '../form/look.js';
import { plan } from '../form/paint.js';
import expense from './expense-report.js';

const form = read(expense);
const photo = 'data:image/png;base64,iVBORw0KGgo=';
const line = (금액, 결제 = '개인카드', more = {}) => ({ '영수증': [], '쓴 곳': '보기상점', '쓴 날': '2026-12-15', '내용': '자재', 금액, 결제, ...more });

// 종이에 적힌 글을 장마다 모은다. 칸에 다 들어가지 않은 글이 있으면 멈춘다
function words(more) {
  const lines = ['save', 'restore', 'translate', 'scale', 'beginPath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'stroke', 'arc', 'ellipse', 'drawImage'];
  const ctx = Object.assign(fakeCanvas(), Object.fromEntries(lines.map(name => [name, () => {}])));
  const pages = plan(paper(ctx, 1654, form.paper), form, clean(form, { ...form.example, ...more }), { get: () => ({ width: 960, height: 1280 }) }, (text) => {
    throw new Error(`칸이 좁습니다: ${text}`);
  });
  return pages.map((page) => {
    const from = ctx.drawn.length;
    page();
    return ctx.drawn.slice(from).map(({ str }) => str.replaceAll('\u00A0', ' '));
  });
}
const sums = more => calc(form, clean(form, { ...form.example, ...more }));
const TRIP = { '서류 종류': '출장비 정산서', '간 곳': '예시시 보기전시장', '떠난 날': '2026-12-15', '돌아온 날': '2026-12-18' };

it('정의에 고칠 곳이 없고, 종이에 빠진 칸도 없다', () => {
  expect(check(expense)).toEqual([]);
  expect(unprinted(form)).toEqual([]);
});

describe('돌려받을 돈', () => {
  const back = (지출, 받은 = null) => sums({ 지출, '미리 받은 돈': 받은 })['돌려받을 돈'];

  it('예시: 135,500원 가운데 회사 카드로 낸 12,000원과 미리 받은 50,000원을 뺀다', () => {
    const all = sums();
    expect([all['합계'], all['회사 돈으로 낸 것'], all['미리 받은 돈'], all['돌려받을 돈']]).toEqual([135500, 12000, 50000, 73500]);
    expect(words()[0]).toEqual(expect.arrayContaining(['일금 십삼만오천오백원정', '135,500원', '12,000원', '50,000원', '73,500원']));
  });

  it('회사 돈으로만 냈으면 돌려받을 돈이 없다', () => {
    expect(back([line(10000, '회사카드'), line(5000, '회사현금')])).toBe(null);
  });

  it('미리 받은 돈으로 낸 것을 개인현금으로 골라도, 회사현금으로 골라도 남은 돈이 맞다', () => {
    for (const cash of ['개인현금', '회사현금']) {
      expect(back([line(60000, cash), line(20000, cash), line(9000, '회사카드')], 100000)).toBe(-20000);
      expect(back([line(60000, cash), line(70000, '개인카드')], 100000)).toBe(30000);
    }
    expect(back([line(60000, '회사현금')])).toBe(null); // 미리 받은 돈이 없으면 회사 금고에서 낸 것이다
    expect(words({ '지출': [line(80000, '개인현금')], '미리 받은 돈': 100000 })[0]).toContain('돌려줄 돈 20,000원');
  });

  it('취소한 것은 뺀다', () => {
    expect(back([line(30000), line(-30000), line(12000)])).toBe(12000);
  });
});

describe('영수증', () => {
  it('네 장씩 뒤에 붙고, 위에 몇째 줄의 것인지 적힌다. 영수증이 없는 줄은 건너뛴다', () => {
    const [first, slips, ...rest] = words();
    expect(rest).toEqual([]);
    expect(first).toEqual(expect.arrayContaining(['영수증 4장을 뒤에 붙였습니다', '1 / 2']));
    expect(slips.filter(text => /^\d\. /.test(text))).toEqual(['1. 12월 15일  보기주유소  52,000원', '2. 12월 16일  예시공구  38,500원', '3. 12월 16일  보기식당  27,000원', '5. 12월 18일  보기택배  12,000원']);
  });

  it('영수증이 없으면 한 장이다', () => {
    const pages = words({ 지출: [line(1000)] });
    expect(pages).toHaveLength(1);
    expect(pages[0].join(' ')).not.toMatch(/붙였습니다|1 \/ 1/);
  });

  it('서른 줄에 모두 붙여도 다 나온다', () => {
    const pages = words({ 지출: Array.from({ length: 30 }, (_, i) => line(1000 + i, '개인카드', { 영수증: [photo] })) });
    expect(pages).toHaveLength(2 + 8);
    expect(pages.flat().filter(text => /^\d+\. 12월/.test(text))).toHaveLength(30);
    expect(pages[0]).toContain('지출이 다음 장에 이어집니다');
    expect(pages.slice(1).flat()).not.toContain('지출이 다음 장에 이어집니다');
  });
});

describe('제목', () => {
  it.each([
    ['지출결의서', '위와 같이 지출했으니 확인해 주시기 바랍니다.'],
    ['경비 청구서', '위와 같이 쓴 경비를 청구합니다.'],
    ['출장비 정산서', '위와 같이 출장비를 정산합니다.'],
  ])('%s: 종이와 파일 이름, 맺음말이 바뀐다', (title, end) => {
    const all = sums({ '서류 종류': title });
    expect([titleOn, fileOn].map(of => of(form, all))).toEqual([title, `2026-12-22 ${title} 김예시 과장`]);
    const [page] = words({ '서류 종류': title });
    expect(page).toEqual(expect.arrayContaining([title, end]));
    expect(page.filter(text => text.startsWith('위와 같이'))).toHaveLength(1);
  });

  it('간 곳과 기간은 출장비 정산서에만 나온다', () => {
    expect(words(TRIP)[0]).toEqual(expect.arrayContaining(['간 곳', '예시시 보기전시장', '12월 15일 ~ 12월 18일']));
    expect(words({ ...TRIP, '서류 종류': '지출결의서' })[0]).not.toContain('간 곳');
  });
});

it('결재 칸을 고르는 대로 그리고, 없음이면 그리지 않는다', () => {
  const names = ['담당', '팀장', '부장', '대표', '작성', '검토', '승인'];
  const boxes = 칸 => words({ '결재 칸': 칸 })[0].filter(text => names.includes(text));
  expect(boxes('담당·대표')).toEqual(['담당', '대표']);
  expect(boxes('작성·검토·승인')).toEqual(['작성', '검토', '승인']);
  expect(boxes('')).toEqual(['담당', '팀장', '대표']); // 빈 종이
  expect(boxes('없음')).toEqual([]);
});

it('본떠 쓰면 쓴 곳, 내용, 결제는 남고 금액, 쓴 날, 영수증, 미리 받은 돈, 메모는 비워진다', () => {
  const next = copy(form, form.example, {}, new Date(2027, 0, 5));
  expect(next['지출'][0]).toEqual({ '영수증': [], '쓴 곳': '보기주유소', '금액': null, '쓴 날': '', '내용': '현장 오가는 기름값', '결제': '개인카드' });
  expect([next['날짜'], next['미리 받은 돈'], next['메모'], next['제목']]).toEqual(['2027-01-05', null, '', '']);
  expect(missing(form, { ...form.example, ...next }).map(({ label }) => label)).toEqual([1, 2, 3, 4, 5].flatMap(n => [`지출 ${n}째 줄 금액`, `지출 ${n}째 줄 쓴 날`]));
});
