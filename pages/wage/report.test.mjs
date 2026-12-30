import { existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';
import { SHELF } from '../config.mjs';
import { guide, guidePath, story } from '../guide.mjs';
import { GUIDES } from '../guides.mjs';
import statement from '../guide/monthly-wage-statement.mjs';
import filing, { LATE } from '../guide/withholding-tax-return.mjs';
import { filings } from '../phone/payroll/filing.js';
import { empty, settlement } from '../phone/payroll/model.js';
import { MANY } from '../phone/payroll/range.js';
import { DUES, FREE, LEFT, LIMIT, MONTH, PAYDAY, STAFF, YEAR, cell, dayText, slipDue, sum, taxDue } from './report.mjs';

const TAX = '/guide/withholding-tax-return';
const SLIP = '/guide/monthly-wage-statement';
const of = path => GUIDES.find(g => guidePath(g) === path);
const pages = Object.fromEntries([TAX, SLIP].map(path => [path, new JSDOM(guide(of(path))).window.document]));
const plain = text => text.replace(/\s+/g, ' ').trim();
const read = path => plain(pages[path].querySelector('main').textContent);
const won = n => `${n.toLocaleString('ko-KR')}원`;
const rows = (path, id) => [...pages[path].querySelectorAll('main h2')].find(x => x.id === id).nextElementSibling.ownerDocument && tableAfter(path, id);
function tableAfter(path, id, nth = 0) {
  const all = [...pages[path].querySelectorAll('main h2, main table')];
  const at = all.findIndex(x => x.id === id);
  const end = all.findIndex((x, i) => i > at && x.tagName === 'H2');
  return [...all.slice(at + 1, end === -1 ? undefined : end)[nth].querySelectorAll('tbody tr')].map(tr => [...tr.cells].map(td => plain(td.innerHTML.replace(/<br>/g, ' ').replace(/<[^>]+>|&nbsp;/g, x => (x === '&nbsp;' ? ' ' : '')))));
}

describe('내는 날', () => {
  // 달력을 보고 손으로 적은 날. 10일이나 말일이 토요일, 일요일, 공휴일(삼일절, 한글날 대체공휴일)이면 그다음 날이다
  const TAXES = ['2027-01-11', '2027-02-10', '2027-03-10', '2027-04-12', '2027-05-10', '2027-06-10', '2027-07-12', '2027-08-10', '2027-09-10', '2027-10-12', '2027-11-10', '2027-12-10', '2028-01-10'];
  const SLIPS = ['2027-02-01', '2027-03-02', '2027-03-31', '2027-04-30', '2027-05-31', '2027-06-30', '2027-08-02', '2027-08-31', '2027-09-30', '2027-11-01', '2027-11-30', '2027-12-31', '2028-01-31'];

  it('손으로 적은 날과 같다', () => {
    expect(DUES.map(x => x.month)).toEqual(['2026-12', ...Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, '0')}`)]);
    expect(DUES.map(x => x.tax)).toEqual(TAXES);
    expect(DUES.map(x => x.slip)).toEqual(SLIPS);
  });

  it('글의 표에 그대로 있다', () => {
    const line = day => dayText(day);
    const names = ['2026년 12월', ...Array.from({ length: 12 }, (_, i) => `${i + 1}월`)];
    expect(rows(TAX, 'when')).toEqual(names.map((name, i) => [name, line(TAXES[i]), line(SLIPS[i])]));
    expect(rows(SLIP, 'when')).toEqual([['2026년 7월부터 12월까지', line(SLIPS[0])], ...names.slice(1).map((name, i) => [name, line(SLIPS[i + 1])])]);
    expect(rows(TAX, 'when')[12]).toEqual(['12월', '2028년 1월 10일 (월)', '2028년 1월 31일 (월)']);
  });

  it('쉬는 날로 밀린 날도 요일이 맞다', () => {
    [...TAXES, ...SLIPS].forEach((day) => {
      const name = '일월화수목금토'[new Date(`${day}T00:00:00Z`).getUTCDay()];
      expect('토일').not.toContain(name);
      expect(dayText(day).endsWith(`(${name})`), day).toBe(true);
    });
    expect(cell('2028년 1월 10일 (월)')).toBe('2028년<br>1월 10일 (월)');
    expect(cell('1월 10일 (월)')).toBe('1월 10일 (월)');
  });
});

describe('지어낸 가게의 숫자', () => {
  // 급여대장에 그대로 적었을 때 '신고할 때 적을 것'에 나오는 숫자와 같은지
  const hours = (...list) => list.map(x => x * 60);
  const terms = more => ({ from: MONTH, way: 'hour', pay: 10700, hours: hours(0, 5, 0, 5, 0, 5, 0), packed: false, cut: 'all', off: [], told: 0, family: 1, kids: 0, meal: 0, ...more });
  const person = (id, name, more) => ({ id, name, first: '', last: '', bank: '', plan: '', clock: '', marks: {}, gives: {}, own: {}, terms: [terms(more)] });
  const shop = {
    ...empty(),
    payday: { next: true, day: 10 },
    people: [
      person('a', STAFF[0].name, { way: 'month', pay: STAFF[0].gross - STAFF[0].meal, meal: STAFF[0].meal, hours: hours(8, 8, 8, 8, 8, 0, 0) }),
      person('b', STAFF[1].name, {}),
      person('c', FREE[0].name, { cut: 'free', way: 'sum', hours: hours(0, 0, 0, 0, 0, 0, 0) }),
    ],
    months: { [MONTH]: { payday: '', who: { c: { sum: FREE[0].gross } } } },
  };
  const jobs = Object.fromEntries(filings(shop, '2027-02-15').filter(x => x.months?.includes(MONTH)).map(x => [x.kind, x]));

  it('급여대장과 같다', () => {
    const { tax, local, slip, free } = jobs;
    expect(tax.payday).toBe(PAYDAY);
    expect([tax.due, local.due, slip.due, free.due]).toEqual([taxDue('2027-02'), taxDue('2027-02'), slipDue('2027-02'), slipDue('2027-02')]);
    expect(tax.work).toMatchObject({ many: STAFF.length, gross: sum(STAFF, 'gross'), meal: sum(STAFF, 'meal'), tax: sum(STAFF, 'tax'), local: sum(STAFF, 'local') });
    expect(tax.free).toMatchObject({ many: FREE.length, gross: sum(FREE, 'gross'), tax: sum(FREE, 'tax'), local: sum(FREE, 'local') });
    expect(slip.lines.map(x => [x.person.name, x.won, x.from, x.to])).toEqual(STAFF.map(x => [x.name, x.gross - x.meal, '2027-01-01', '2027-01-31']));
    expect(free.lines.map(x => [x.person.name, x.won, x.rate, x.tax, x.local])).toEqual(FREE.map(x => [x.name, x.gross, 2, x.tax, x.local]));
  });

  it('글의 표에 그대로 있다', () => {
    expect(tableAfter(TAX, 'boxes', 1)).toEqual([
      ['근로소득 간이세액 A01', '2', '3,956,000', '65,360'],
      ['사업소득 매월징수 A25', '1', '700,000', '14,000'],
      ['총합계 A99', '3', '4,656,000', '79,360'],
    ]);
    expect(tableAfter(TAX, 'local')).toEqual([['근로소득', '65,360원', '6,530원'], ['사업소득', '14,000원', '1,400원'], ['낼 지방소득세', '', '7,930원']]);
    expect(tableAfter(SLIP, 'what')).toEqual([['이하늘', '1월 1일 ~ 1월 31일', '2,900,000원'], ['정바다', '1월 1일 ~ 1월 31일', '856,000원']]);
    expect(read(SLIP)).toContain('지급액 700,000원, 세율 2%, 소득세 14,000원, 지방소득세 1,400원');
  });

  it('그만둔 분의 연말정산: 손으로 센 값, 급여대장, 글의 표가 모두 같다', () => {
    // 세금이 붙는 급여 17,400,000. 근로소득공제 7,500,000 + 2,400,000 × 15% = 7,860,000, 본인 공제 1,500,000 을 빼면 8,040,000.
    // 6% 는 482,400, 근로소득세액공제 55% 는 265,320, 표준세액공제 130,000 → 87,080
    const [due, back] = [482400 - 265320 - 130000, 65360 * 6 - 87080];
    expect(LEFT).toMatchObject({ gross: 3100000 * 6, tax: 65360 * 6, local: 6530 * 6, due, dueLocal: 8708, back, backLocal: Math.floor((6530 * 6 - 8708) / 10) * 10 });
    const sky = { ...shop.people[0], first: LEFT.first, last: LEFT.last, quit: { settle: true } };
    const left = { ...shop, people: [{ ...sky, terms: [{ ...sky.terms[0], from: '2026-12' }] }] };
    const r = settlement(left, left.people[0]);
    expect([r.why, r.gross, r.taken, r.year.due, r.tax, r.local]).toEqual(['', LEFT.gross, { tax: LEFT.tax, local: LEFT.local }, LEFT.due, -LEFT.back, -LEFT.backLocal]);
    const { leave, work, flow } = filings(left, '2027-07-15').find(x => x.key === 'tax:2027-06');
    expect([leave, [work.many, work.gross, work.tax], flow.over]).toEqual([{ many: 1, gross: LEFT.gross, tax: -LEFT.back, local: -LEFT.backLocal }, [1, 3100000, 65360], 239720]);
    expect(tableAfter(TAX, 'leaver')).toEqual([
      ['1월부터 6월까지 준 급여', '18,600,000원'],
      ['다시 셈한 소득세', '87,080원'],
      ['그동안 뗀 소득세', '392,160원'],
      ['돌려줄 소득세', '305,080원'],
      ['돌려줄 지방소득세', '30,470원'],
    ]);
    expect(tableAfter(TAX, 'leaver', 1)).toEqual([['근로소득 간이세액 A01', '1', '3,100,000', '65,360'], ['근로소득 중도퇴사 A02', '1', '18,600,000', '△305,080']]);
    expect(read(TAX)).toContain('65,360원을 떼고 305,080원을 돌려주었으니 낼 소득세는 없고 239,720원이 남습니다.');
  });

  it('늦게 낸 돈과 가산세, 세액공제를 손으로 셈한 값과 같다', () => {
    // 79,360 × 3% = 2,380.8, 하루 0.022% 로 열흘 174.592 → 2,555.392
    expect(LATE).toBe(2550);
    expect(read(TAX)).toContain('79,360원을 열흘 늦게 내면 2,550원쯤');
    expect([3000000 * 0.0025, 3000000 * 0.00125].map(won).every(x => read(SLIP).includes(x))).toBe(true);
    expect(read(SLIP)).toContain(`세 명을 열두 번 냈으면 ${won(3 * 12 * 200)}이라 1만 원을 뺍니다`);
  });
});

describe('두 글', () => {
  it.each([TAX, SLIP])('%s 의 링크가 모두 있는 곳으로 간다', (path) => {
    const links = [...pages[path].querySelectorAll('main article a')].map(a => a.getAttribute('href'));
    links.filter(x => x.startsWith('http')).forEach(x => expect(x).toMatch(/^https:\/\/(?:(?:www\.)?law\.go\.kr|(?:www\.|call\.|s\.)?nts\.go\.kr|hometax\.go\.kr|www\.wetax\.go\.kr|etax\.seoul\.go\.kr)(?:\/|$)/));
    links.filter(x => x.startsWith('/guide/')).forEach(x => expect(of(x.split('#')[0]), x).toBeTruthy());
    expect(links).toContain(path === TAX ? SLIP : TAX);
    expect(links).toContain('/phone/payroll');
    ['local', 'leaver', 'steps', 'what'].filter(id => (path === TAX ? id !== 'what' : !['local', 'leaver'].includes(id))).forEach(id => expect(pages[path].getElementById(id), id).toBeTruthy()); // 급여대장에서 이 자리로 온다
  });

  it.each([TAX, SLIP])('%s 의 그림이 모두 있다', (path) => {
    const pics = [...pages[path].querySelectorAll('main article img')];
    expect(pics).toHaveLength(2);
    pics.forEach((x) => {
      expect(existsSync(new URL(`../assets${x.getAttribute('src').slice(2).split('?')[0]}`, import.meta.url)), x.src).toBe(true);
      expect(x.alt.length).toBeGreaterThan(30);
    });
    expect(story(of(path)).length).toBeGreaterThan(3000);
  });

  it('급여대장을 몇 명까지 그냥 쓰는지 숨기지 않는다', () => {
    expect(MANY.free).toBe(2);
    expect(SHELF ? LIMIT : '두 명까지').toContain('두 명까지');
    [TAX, SLIP].forEach((path) => {
      const buys = [...pages[path].querySelectorAll('main article a[href="/excel/staff-pay"]')];
      expect(buys).toHaveLength(SHELF ? 1 : 0);
      SHELF && expect(read(path)).toContain(`두 명까지 무료입니다. 세 명부터는 저희가 파는 ${SHELF.name}(${won(SHELF.price)})을 사신 분이 씁니다.`);
    });
  });

  it('팔지 않을 때는 파는 엑셀을 말하지 않는다', async () => {
    vi.resetModules();
    vi.doMock('../config.mjs', async () => ({ ...(await vi.importActual('../config.mjs')), SHELF: null }));
    expect((await import('./report.mjs')).LIMIT).toBe('무료입니다.');
    vi.doUnmock('../config.mjs');
  });

  it('신고를 대신 한다거나 안 해도 된다고 하지 않고, 겁주지 않는다', () => {
    [TAX, SLIP].forEach((path) => {
      const text = read(path);
      expect(text).not.toMatch(/유일|하나뿐|완벽|100%|과태료|벌금|징역|불법|틀림없|걱정 없|대신 신고해|신고 대행|안 해도 됩니다|안 내도/);
      expect(text).toContain('이 글은 세금 상담이 아');
      expect(text).toMatch(/국번 없이 126/);
    });
    expect(read(TAX)).toContain('신고가 저절로 되지는 않으니');
    expect(read(TAX)).toContain('뗀 세금이 0원이어도 신고는 합니다');
    expect(read(SLIP)).toContain('원천세는 반년에 한 번 내더라도 간이지급명세서는 매달 냅니다');
    expect(YEAR).toBe(2027);
    expect([filing.law, statement.law]).toEqual([true, true]);
  });
});
