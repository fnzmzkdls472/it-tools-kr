// @vitest-environment node
// 안내 글(엑셀에서 이름과 번호를 별표로 가리는 식)에 적은 식이 적은 대로 되는지, 도구로 가는 길이 맞는지 본다
import { Buffer } from 'node:buffer';
import { existsSync, readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import { openBook } from '../check/book.js';
import { parse, show } from '../check/formula.js';
import { make } from '../check/make.mjs';
import { tracer } from '../check/trace.js';
import { evaluator } from '../check/value.js';
import { excelMask } from '../excel-mask.mjs';
import { guide } from '../guide.mjs';
import mask, { WAYS } from '../guide/mask-names-in-excel.mjs';
import { GUIDES } from '../guides.mjs';
import { changer } from './fake.js';

let page, tool;
const written = text => text.replace(/\u00A0/g, ' ').trim();

beforeAll(async () => {
  page = new JSDOM(guide(GUIDES.find(g => g.slug === mask.slug))).window.document;
  tool = new JSDOM(await excelMask()).window.document;
});

// A2 에 적고 식을 계산한 값. 모르는 함수가 있으면 undefined
async function result(text, formula) {
  const book = await openBook(make({ 표: { rows: [['적은 것'], [text]] } }));
  return evaluator(book, tracer(book))(0, 2, 2, parse(formula.slice(1), 2, 2));
}

describe('적은 식', () => {
  it.each(WAYS.filter(([what]) => !/생년월일|앞의 0/.test(what)))('%s', async (_, from, formula, to) => {
    const [texts, made] = [from.split(', '), to.split(', ')];
    expect(texts).toHaveLength(made.length);
    for (const [i, text] of texts.entries()) {
      expect(await result(text, formula)).toBe(made[i]);
    }
  });

  it('날짜와 TEXT를 쓰는 둘은 여기서 못 본다. 리브레오피스에서 1990년생과 010-****-5678 이 나왔다(2026년 12월)', async () => {
    const rest = WAYS.filter(([what]) => /생년월일|앞의 0/.test(what));
    expect(rest.map(([, , formula, to]) => [formula, to])).toEqual([['=REPLACE(TEXT(A2,"000-0000-0000"),5,4,"****")', '010-****-5678'], ['=YEAR(A2)&"년생"', '1990년생']]);
  });

  it('네 글자까지 되는 식은 두 글자와 세 글자 이름도 가린다', async () => {
    const [, , formula] = WAYS.find(([what]) => what.startsWith('네 글자'));
    expect([await result('홍길동', formula), await result('김수', formula)]).toEqual(['홍*동', '김*']);
  });

  it('쪽에 보이는 식이 모두 식으로 읽힌다', () => {
    const list = [...page.querySelectorAll('main code')].map(x => written(x.textContent)).filter(x => x.startsWith('='));
    expect(list).toEqual(expect.arrayContaining(WAYS.map(([, , formula]) => formula)));
    list.forEach(text => expect(show(parse(text.slice(1), 100, 30), 100, 30)).toBe(text));
  });

  it('식만 있는 줄에는 안 보이는 글자가 따라붙지 않는다', () => {
    [...page.querySelectorAll('td code')].forEach(x => expect(x.nextSibling?.nodeType === 3 ? x.nextSibling.data : '').toBe(''));
  });

  it('별표 식의 결과가 도구의 별표와 같다(이름, 전화번호, 주민등록번호)', () => {
    const by = changer({ star: true });
    [['이름', 'name'], ['전화번호', 'phone'], ['주민등록번호', 'rrn']].forEach(([what, kind]) => {
      const [, from, , to] = WAYS.find(x => x[0] === what);
      expect(from.split(', ').map(x => by.cell(kind, x))).toEqual(to.split(', '));
    });
  });
});

describe('도구로 가는 길', () => {
  it('글 앞과 끝, 지어낸 이름 자리에 단추가 있고, 도구에서도 이 글로 온다', () => {
    expect(page.querySelectorAll('a.btn[href="/excel/mask"]').length).toBeGreaterThan(2);
    expect(tool.querySelector(`main a[href="/guide/${mask.slug}"]`)).toBeTruthy();
    expect(page.querySelector('a[href="/excel/check"].btn')).toBeNull();
  });

  it('그림이 있고, 적은 크기와 비율이 같다', () => {
    const img = page.querySelector('.probe img');
    const file = new URL('../assets/img/xl-found-mask.webp', import.meta.url);
    expect(img.getAttribute('src')).toContain('xl-found-mask.webp');
    expect(existsSync(file)).toBe(true);
    const bytes = readFileSync(file);
    const bits = bytes.readUInt32LE(bytes.indexOf(Buffer.from('VP8L')) + 9);
    expect([((bits & 0x3FFF) + 1) / Number(img.getAttribute('width')), (((bits >> 14) & 0x3FFF) + 1) / Number(img.getAttribute('height'))]).toEqual([2, 2]);
  });

  it('찾아보지 않은 것을 아는 것처럼 적지 않는다', () => {
    [page, tool].forEach((x) => {
      x.querySelectorAll('style, script').forEach(one => one.remove());
      expect(x.querySelector('main').textContent).not.toMatch(/가장 (?:흔|많)|100%|완벽|안전합니다|법적|과태료|개인정보보호법/);
    });
  });
});
