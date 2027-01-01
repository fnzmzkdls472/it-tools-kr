// @vitest-environment node
// 월급을 주는 곳을 위한 안내 글 둘과 무료 급여대장 엑셀 쪽: 가는 길이 모두 있는지, 예의 금액이 적은 식대로인지, 엑셀 식이 식으로 읽히는지, 하지 않는 일을 한다고 적지 않았는지 본다
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import { openBook } from '../check/book.js';
import { parse, show } from '../check/formula.js';
import { make, open } from '../check/make.mjs';
import { since } from '../check/names.js';
import { tracer } from '../check/trace.js';
import { evaluator } from '../check/value.js';
import { BUSINESS, EXCEL_PRICE } from '../config.mjs';
import { excel } from '../excel.mjs';
import { excelPayslips } from '../excel-payslip.mjs';
import { FILES } from '../files.mjs';
import { guide, guidePath } from '../guide.mjs';
import payslip, { WAYS } from '../guide/how-to-write-payslips.mjs';
import * as sheet from '../guide/payslips-from-payroll-excel.mjs';
import { GUIDES } from '../guides.mjs';
import { readFile } from '../ship/read.js';
import { itemsOf, slipOf } from './desk.js';
import { packsOf } from './pay.js';

const payslips = sheet.default;
const [TOOL, BOOK, FORM] = ['/excel/payslips', '/excel/payroll', '/excel/payslip-form'];
const { BASE, CHECK, HEAD, ITEM, LEDGER, LOWER, PAGE, PAID, PAID_NEW, SLIP, SUMS, TITLES, TOTAL, WAY, ZERO, toCut } = sheet;
const written = text => text.replaceAll('\u00A0', ' ').replaceAll('\u2060', '').trim();
const won = n => `${n.toLocaleString('ko-KR')}원`;
const count = (all, bit) => all.split(bit).length - 1;
const docs = new Map(); // 주소 → 쪽
beforeAll(async () => {
  GUIDES.forEach(g => docs.set(guidePath(g), new JSDOM(guide(g)).window.document));
  docs.set(TOOL, new JSDOM(await excelPayslips()).window.document);
  docs.set(BOOK, new JSDOM(excel(FILES.find(x => x.path === BOOK))).window.document);
  docs.set(FORM, new JSDOM(excel(FILES.find(x => x.path === FORM))).window.document);
});
const of = one => docs.get(guidePath(one));
function read(page) { // 눈에 보이는 글만. 쪽 안의 스타일과 스크립트는 뺀다
  const main = page.querySelector('main').cloneNode(true);
  main.querySelectorAll('style, script').forEach(x => x.remove());
  return written(main.textContent);
}

describe('가는 길', () => {
  it.each([[payslip.slug, () => of(payslip)], [payslips.slug, () => of(payslips)], [TOOL, () => docs.get(TOOL)], [BOOK, () => docs.get(BOOK)]])('%s: 글 안의 길이 모두 닿는다', (_, page) => {
    const links = [...page().querySelectorAll('main a[href^="#"], main a[href^="/guide/"], main a[href^="/excel/pay"]')];
    expect(links.length).toBeGreaterThan(2);
    links.forEach((a) => {
      const [path, id] = a.getAttribute('href').split('#');
      const there = path ? docs.get(path) : page();
      expect(there, a.outerHTML).toBeTruthy();
      id && expect(there.getElementById(id), a.outerHTML).toBeTruthy();
    });
  });

  it('도구, 무료 엑셀, 두 글이 서로 이어진다', () => {
    const goes = (page, to) => page.querySelectorAll(`main a[href^="${to}"]`).length > 0;
    const [one, two, tool, book] = [of(payslip), of(payslips), docs.get(TOOL), docs.get(BOOK)];
    expect([goes(one, TOOL), goes(one, BOOK), goes(one, guidePath(payslips))]).toEqual([true, true, true]);
    expect([goes(two, TOOL), goes(two, BOOK), goes(two, guidePath(payslip))]).toEqual([true, true, true]);
    expect([goes(tool, BOOK), goes(tool, guidePath(payslip)), goes(tool, guidePath(payslips))]).toEqual([true, true, true]);
    expect([goes(book, TOOL), goes(book, guidePath(payslip)), goes(book, guidePath(payslips))]).toEqual([true, true, true]);
    expect(goes(docs.get('/guide/january-2027-changes'), TOOL)).toBe(true);
  });

  it('값은 세 쪽에서 같고, 급여를 셈하거나 보아 준다고 적지 않는다', () => {
    const pages = [of(payslip), of(payslips), docs.get(TOOL), docs.get(BOOK)].map(read);
    BUSINESS && pages.slice(0, 3).forEach(text => expect(text).toContain(`${won(EXCEL_PRICE)}부터`));
    pages.forEach(text => expect(text).not.toMatch(/유일|완벽|100%|법을 다 지킨|법에 맞(?:게|춰)|급여(?:를|가 맞는지) (?:계산|봐|보아) 드립니다|노무 상담|작성 대행|세무사에게 .{0,12}명세서|undefined|NaN/));
  });
});

describe('임금명세서 쓰는 법', () => {
  it('예의 금액이 적은 식을 그대로 셈한 값이다', () => {
    const sums = WAYS.filter(x => x[3]);
    expect(sums.length).toBeGreaterThan(12);
    sums.forEach(([name, when, words, sum]) => {
      const bare = words.replaceAll('<br>', ' ').replace(/[가-힣]+ (?=\d)/g, '').replace(/(\d)(?:시간|원|일|주|명)/g, '$1').replaceAll(',', '').replaceAll('×', '*').replaceAll('÷', '/');
      expect(bare, name).toMatch(/^[\d.+*/ ]+$/);
      const total = bare.split('+').reduce((all, part) => all + part.trim().split(/ (?=[*/])/).reduce((n, x) => (x.startsWith('/') ? n / Number(x.slice(1)) : n * Number(x.replace('*', ''))), 1), 0);
      expect(Math.round(total * 100) / 100, `${name} ${when}`).toBe(sum);
    });
  });

  it('연장 16시간의 예가 무엇인지 보이고, 직원이 4명 이하인 가게의 예는 지어낸 것이라고 적혀 있다', () => {
    const [official, small] = ['16시간 × 12,000원 × 1.5', '16시간 × 12,000원'];
    expect(WAYS.filter(x => x[2].startsWith(small))).toEqual([['연장근로수당', '직원이 5명 이상인 가게', official, 288000], ['연장근로수당', '직원이 4명 이하인 가게', small, 192000]]);
    const text = [...of(payslip).querySelectorAll('figcaption')].map(x => written(x.textContent)).find(x => x.startsWith('한 사람의 명세서가 아니라'));
    const [real, made] = [text.indexOf(`'${official}'로 적은 연장근로수당`), text.indexOf('직원이 4명 이하인 가게의 예와 나머지는 같은 방법으로 저희가 지어냈습니다.')];
    expect(real).toBeGreaterThan(0);
    expect(text.slice(real, made)).toContain('고용노동부의 임금명세서 만들기에');
  });

  it('표에 그대로 나오고, 시급은 어느 예에서나 2027년 최저임금보다 높다', () => {
    const rows = [...of(payslip).querySelectorAll('.table')].find(x => x.textContent.includes('계산방법에 적는 말')).querySelectorAll('tbody tr');
    expect(rows).toHaveLength(WAYS.length);
    WAYS.forEach(([name, , words, sum], i) => {
      const text = written(rows[i].textContent);
      expect(text.startsWith(name), text).toBe(true);
      sum && expect(text).toContain(`= ${won(sum)}`);
      [...words.matchAll(/시간 × ([\d,]+)원/g)].forEach(x => expect(Number(x[1].replace(',', ''))).toBeGreaterThanOrEqual(10700));
    });
  });

  it('법 이름과 조문마다 볼 수 있는 곳이 있다', () => {
    const links = [...of(payslip).querySelectorAll('.text a[href*="law.go.kr"]')].map(a => decodeURI(a.getAttribute('href')));
    ['근로기준법시행령/제27조의2', '근로기준법시행령/제7조', '근로기준법시행령/제7조의2', '근로기준법시행령/제22조', '근로기준법시행령/제60조', '근로기준법/제11조', '근로기준법/제36조', '근로기준법/제48조', '근로기준법/제56조'].forEach(x => expect(links.some(href => href.endsWith(x)), x).toBe(true));
  });
});

describe('무료 급여대장 엑셀 쪽', () => {
  it('월급이 오를 때와 해가 바뀔 때 통상시급과 줄을 어떻게 적는지 알려 준다. 엑셀 속의 쓰는 법과 같은 말이다', async () => {
    const { sheets } = await readFile(open('payroll-blank.xlsx'), { name: 'payroll-blank.xlsx' });
    const inside = sheets.find(x => x.name === '쓰는 법').rows.flat().join('\n');
    const text = read(docs.get(BOOK));
    ['통상시급도 오른 월급에 맞게 그 줄에 함께 적으세요. 비워 두면 연장근로수당처럼 시간으로 셈하는 항목이 옛 통상시급으로 나옵니다.', '월급이 바뀌어 같은 이름이 여러 줄인 사람은 한 줄로 합칩니다. 첫 줄을 옮긴 다음 나중 줄에 적은 대로 금액과 통상시급을 고치고', '여러 줄을 그대로 옮기면 1월 명세서가 오르기 전 금액으로 나옵니다.']
      .forEach(x => expect([text.includes(x), inside.includes(x)], x).toEqual([true, true]));
  }, 20000);

  it('메모는 도구의 PDF에 나오지 않는다고 적혀 있고, 정말 나오지 않는다', async () => {
    expect(read(docs.get(BOOK))).toContain('메모는 그 PDF에 나오지 않으니, 메모를 적은 사람의 것은 이 엑셀의 명세서에서 뽑으세요.');
    const { sheets } = await readFile(open('payroll-sample.xlsx'), { name: 'payroll-sample.xlsx' });
    expect(sheets.find(x => x.name === '급여대장').rows.flat().join()).toContain('가불금은');
    const [pack] = packsOf(sheets, { today: '2026-12-28', file: 'payroll-sample.xlsx' });
    expect(JSON.stringify(pack.people.map(x => slipOf(x, { month: pack.month }, itemsOf(pack.people))))).not.toContain('가불금은'); // 옮기게 되면 이 엑셀의 쪽에 적은 말도 고친다
  }, 20000);
});

describe('급여대장에서 명세서를 뽑는 식', () => {
  const FORMULAS = [ITEM, ZERO, WAY, BASE, PAID, PAID_NEW, CHECK, PAGE, TOTAL, HEAD, LOWER];

  it('글에 적힌 것이 여기서 보는 것과 같고, 모두 식으로 읽힌다', () => {
    expect([...of(payslips).querySelectorAll('main code')].map(x => written(x.textContent))).toEqual(FORMULAS);
    [...FORMULAS, toCut(PAID), toCut(PAID_NEW)].forEach((x) => {
      const got = parse(x.slice(1), 100, 30);
      expect(show(got, 100, 30)).toBe(x);
      got.parts.filter(p => p.kind === 'call').forEach(p => expect(since(p.name), p.name).toBeDefined());
      const bare = x.replace(/"[^"]*"/g, '');
      expect(count(bare, '('), x).toBe(count(bare, ')'));
    });
  });

  it('바꾸라고 한 글자가 식에 정말 그만큼 있다', () => {
    const text = read(of(payslips));
    ['B8 세 곳', '$L$ 두 곳을 $S$로', '$Q$ 두 곳을 $X$로'].forEach(x => expect(text).toContain(x));
    expect([count(ZERO, '$B12'), count(WAY, 'B8'), count(WAY, 'B8&'), count(WAY, '1.5')]).toEqual([2, 3, 1, 1]);
    expect([PAID, PAID_NEW].map(x => [count(x, '$L$'), count(x, '$Q$')])).toEqual([[2, 2], [2, 2]]);
    expect([count(ITEM, '$A$1:$A$100'), count(ITEM, 'Z'), count(ITEM, '100'), count(LOWER, '+1'), count(LOWER, '$2:$2'), count(LOWER, 'A5')]).toEqual([1, 1, 2, 1, 1, 2]);
    expect(ITEM.endsWith('$1:$1,0)))')).toBe(true); // 식 끝의 제목 줄
    [ITEM, PAID].forEach(x => expect(count(x, '$1:$1')).toBe(1)); // Ctrl+H 로 모두 바꾸어도 제목 줄만 바뀐다
    [WAY, BASE].forEach(x => expect(count(x, '"#,##0"')).toBe(1));
    ['$Z$100을 $AG$300으로', '$A$100을 $A$300으로', '100 두 곳을 같은 수로'].forEach(x => expect(text).toContain(x));
    expect([count(ITEM, '$Z$100'), count(ITEM, '$A$100'), count(PAID, '100'), count(PAID_NEW, '100')]).toEqual([1, 1, 2, 2]);
    ['D7*D9를 D7*24*D9로', '>D7을 >D7*24로', 'D7&를 ROUND(D7*24,2)&로'].forEach(x => expect(text).toContain(x));
    expect([count(BASE, 'D7*D9'), count(BASE, '>D7'), count(BASE, 'D7&')]).toEqual([1, 1, 1]);
    [ITEM, PAID, PAID_NEW].forEach(x => expect([count(x, '$B$4'), /\$B\$4\d/.test(x)]).toEqual([1, false])); // 모두 시트에서 B4 로 바꾼다
  });

  it('기본급의 계산방법은 시간에 시급을 곱한 값이 기본급과 맞는 분에게만 나온다', async () => {
    // TEXT 는 여기서 셈하지 못해 쉼표만 빼고 본다. 쉼표까지는 LibreOffice 24.2 와 26.2 로 보았다(2026년 12월)
    const [bare, blank] = [BASE.replace('TEXT(D9,"#,##0")', 'D9'), { f: '""', v: '' }];
    const says = async (hours, rate, pay) => {
      const book = await openBook(make({ 명세서: { cells: { D7: hours, D9: rate, B12: pay } } }));
      return evaluator(book, tracer(book))(0, 24, 2, parse(bare.slice(1), 24, 2));
    };
    expect([await says(48, 11000, 528000), await says(209, 11000, 2299000), await says(65.5, 11200, 733600)]).toEqual(['48시간 × 11000원', '209시간 × 11000원', '65.5시간 × 11200원']);
    expect([await says(209, 13876, 2700000), await says(209, 15000, 2735000)]).toEqual(['', '']); // 시급에 식대나 직책수당이 들어 있다. 곱하면 2,900,084원과 3,135,000원이다
    expect(await says(209, 11005, 2300000)).toBe('209시간 × 11005원'); // 2,300,000 ÷ 209 를 원으로 끊은 시급
    expect([await says(blank, 11000, 528000), await says(48, blank, 528000), await says(48, 11000, blank), await says(null, 11000, 2299000), await says(48, 11000, null)]).toEqual(['', '', '', '', '']);
  });

  it('기본급의 식은 둘째 표에서 근무시간, 시급, 기본급의 값이 있는 칸을 본다', () => {
    const at = name => [...SLIP, ...SUMS].flatMap(([row, a, b]) => [[a, `B${row}`], [b, `D${row}`]]).find(x => x[0] === name)[1];
    expect([...new Set(BASE.replace(/"[^"]*"/g, '').match(/[A-Z]+\d+/g))]).toEqual([at('근무시간'), at('시급'), at('기본급')]);
    sheet.WAYS.forEach(([, , time, cell]) => expect(cell).toBe(at(time)));
    const text = read(of(payslips));
    ['시급으로 주는 분의 기본급도 계산방법을 적습니다', '최나무 님은 \'48시간 × 11,000원\'으로 나옵니다', '월급으로 정해 매달 같은 기본급은 적지 않아도 됩니다', '식대나 직책수당까지 넣어서 구한 시급이면'].forEach(x => expect(text).toContain(x));
  });

  it('보기의 급여대장은 항목을 더한 것이 합계이고, 둘째 표가 첫 분의 것이다', () => {
    const at = title => TITLES.indexOf(title);
    const plus = (row, a, z) => row.slice(at(a), at(z) + 1).reduce((n, x) => n + (x ?? 0), 0);
    LEDGER.forEach((row) => {
      expect(row).toHaveLength(TITLES.length);
      expect([row[at('지급합계')], row[at('공제합계')], row[at('실지급액')]]).toEqual([plus(row, '기본급', '상여금'), plus(row, '국민연금', '지방소득세'), row[at('지급합계')] - row[at('공제합계')]]);
      [['연장수당', '연장시간', 1.5], ['야간수당', '야간시간', 0.5], ['휴일수당', '휴일시간', 1.5]].forEach(([pay, time, x]) => expect(row[at(pay)] ?? 0).toBe((row[at(time)] ?? 0) * row[at('시급')] * x));
      expect(row[at('기본급')]).toBe(row[at('근무시간')] * row[at('시급')]);
    });
    const rows = [...of(payslips).querySelectorAll('.table')][1].querySelectorAll('tbody tr');
    const shown = Object.fromEntries([...rows].map(tr => [tr.cells[0].textContent, [...tr.cells].slice(1).map(td => written(td.textContent))]));
    const say = (title) => {
      const x = LEDGER[0][at(title)];
      return typeof x === 'number' ? x.toLocaleString('ko-KR') : x;
    };
    [...SLIP, ...SUMS].forEach(([row, a, b]) => expect(shown[row], a).toEqual([a, say(a), ...b ? [b, say(b)] : ['', '']]));
  });
});
