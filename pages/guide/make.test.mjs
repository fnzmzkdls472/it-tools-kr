// @vitest-environment node
// 맡기려는 분이 찾는 안내 글 셋(제작 비용, 종이 양식을 엑셀로, 종이 동의서를 태블릿으로): 식이 식으로 읽히고 옛 엑셀에도 있는 함수만 쓰는지,
// 우리 값이 config.mjs 와 같은지, 길이 모두 닿는지, 맞춤 제작을 닫으면 파는 말이 빠지는지 본다. 식의 답은 LibreOffice 로 따로 셈했다
import { existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { pages } from '../../scripts/pages.mjs';
import { parse, show } from '../check/formula.js';
import { since } from '../check/names.js';
import { BUSINESS, EXCEL_PRICE, LINKED_PRICE, MERGED_PRICE, PRICE } from '../config.mjs';
import { guidePath } from '../guide.mjs';
import cost from './excel-file-cost.mjs';
import tablet from './paper-consent-to-tablet.mjs';
import * as paper from './paper-form-to-excel.mjs';

const [COST, PAPER, TABLET] = [cost, paper.default, tablet].map(guidePath);
const ALL = [['제작 비용', COST], ['종이를 엑셀로', PAPER], ['동의서를 태블릿으로', TABLET]];
const written = text => text.replaceAll('\u00A0', ' ').replaceAll('\u2060', '').trim();
const won = n => `${n.toLocaleString('ko-KR')}원`;

const docs = new Map(); // 주소 → 쪽
beforeAll(async () => {
  (await pages()).forEach(([name, html]) => docs.set(`/${name.replace(/\.html$/, '').replace(/^index$/, '')}`, html));
});
function open(path) { // 볼 때에만 읽는다
  const page = docs.get(path);
  typeof page === 'string' && docs.set(path, new JSDOM(page).window.document);
  return docs.get(path);
}
const read = path => written(open(path).querySelector('main article').textContent);

describe('종이 양식을 엑셀로 옮기는 글의 식', () => {
  const { AMOUNT, LEFT, LIST, PRICE: COLUMN, TOTAL, UNIT, WIDTHS } = paper;
  const FORMULAS = [['금액', AMOUNT, 10, 6], ['합계', TOTAL, 20, 6], ['남은 돈', LEFT, 22, 6], ['목록', LIST, 10, 1], ['단위', UNIT, 10, 3], ['값', COLUMN, 10, 5]];

  it.each(FORMULAS)('%s: 엑셀이 식으로 읽고, 오래된 함수만 쓴다', (_, text, row, col) => {
    const bare = text.replace(/"[^"]*"/g, '""');
    expect(show(parse(text.slice(1), row, col), row, col)).toBe(text);
    expect(bare.split('(').length).toBe(bare.split(')').length);
    (bare.match(/[A-Z]+(?=\()/g) ?? []).forEach(name => expect(since(name) ?? 0, name).toBeLessThanOrEqual(2007));
  });

  it('글에 있는 식은 모두 내보낸 식이다', () => {
    const codes = [...open(PAPER).querySelectorAll('main code')].map(x => written(x.textContent));
    expect([...codes].sort()).toEqual(FORMULAS.map(x => x[1]).sort());
  });

  it('그림의 주문서와 숫자가 같고, 열 너비를 더하면 A4에 들어간다', () => {
    const order = [[3, 18000], [0.5, 110000], [2, 20000], [2, 25000], [30, 2500], [6, 4500]].reduce((n, [count, each]) => n + count * each, 0);
    expect(order).toBe(301000);
    expect(read(PAPER)).toContain(`손으로 더한 합계는 298,000원, 엑셀은 ${won(order)}입니다. 손으로 더하다 ${won(order - 298000)}을 빠뜨렸습니다`);
    expect(WIDTHS).toHaveLength(7);
    expect(WIDTHS.reduce((n, w) => n + w, 0)).toBeCloseTo(21 - 1.5 * 2, 6);
    const drawn = [...open(PAPER).querySelectorAll('figure svg text')].map(x => x.textContent);
    ['A', 'B', 'C', 'D', 'E', 'F', 'G', ...WIDTHS.map(String), '품목', '단위', '수량', '값', '금액', '비고'].forEach(x => expect(drawn).toContain(x));
  });
});

describe('값과 하는 일', () => {
  it('우리 값은 맞춤 제작 쪽과 같다', () => {
    if (!BUSINESS) {
      return;
    }
    const custom = written(open('/custom/excel').querySelector('main').textContent);
    [EXCEL_PRICE, LINKED_PRICE, MERGED_PRICE].forEach((n) => {
      expect(read(COST)).toContain(won(n));
      expect(custom).toContain(won(n));
    });
    expect(read(PAPER)).toContain(won(EXCEL_PRICE));
    expect(read(TABLET)).toContain(won(PRICE));
    expect(written(open('/custom/sign').querySelector('main').textContent)).toContain(won(PRICE));
    expect([COST, PAPER, TABLET].map(path => open(path).querySelector('main article .btn[href^="/custom"]')?.getAttribute('href'))).toEqual(['/custom/excel', '/custom/excel', '/custom/sign']);
  });

  it('다른 곳의 값에는 언제 찾은 것인지 적는다', () => {
    expect(read(COST)).toContain('2026년 12월 말에 찾은 값입니다');
    expect(read(TABLET)).toContain('2026년 12월에 찾은 값이고');
  });

  it('견적 문의 글은 그대로 복사되고, 바꿀 곳이 칠해져 있다', () => {
    const said = open(COST).querySelectorAll('.says li');
    expect(said).toHaveLength(1);
    expect(said[0].querySelector('button[data-copy]')).toBeTruthy();
    expect(said[0].querySelectorAll('mark').length).toBeGreaterThan(7);
    expect(said[0].querySelector('p').innerHTML.split('<br>')).toHaveLength(10);
  });

  it('동의서 글이 도구가 하지 않는 일을 숨기지 않는다', () => {
    ['앞에 계신 손님에게 기기를 건네고 받습니다', '주소를 보내 받지는 못하고', '받은 기기에만 남습니다', '정말 그 손님이 서명했는지를 보여 주는 것은 다른 일입니다'].forEach(x => expect(read(TABLET)).toContain(x));
  });
});

describe('맞춤 제작을 닫으면', () => {
  afterEach(() => {
    vi.doUnmock('../config.mjs');
    vi.resetModules();
  });

  it('파는 말과 길이 모두 빠지고, 이어 갈 곳은 남는다', async () => {
    vi.resetModules();
    vi.doMock('../config.mjs', async () => ({ ...await vi.importActual('../config.mjs'), BUSINESS: null }));
    const closed = await Promise.all([import('./excel-file-cost.mjs'), import('./paper-form-to-excel.mjs'), import('./paper-consent-to-tablet.mjs')]);
    closed.forEach(({ default: g }) => {
      const all = JSON.stringify(g);
      expect(all, g.slug).not.toMatch(/\/custom|이 사이트에서는|이 사이트도 돈을|만들어 드립니다/);
      [EXCEL_PRICE, LINKED_PRICE, MERGED_PRICE].forEach(n => expect(all, g.slug).not.toContain(won(n)));
      expect(docs.has(g.next.href), g.next.href).toBe(true);
    });
  });
});

describe.each(ALL)('%s 글의 길과 말', (_, path) => {
  const HOSTS = ['kmong.com', 'learn.microsoft.com', 'modusign.co.kr', 'support.apple.com', 'support.google.com', 'support.microsoft.com', 'www.eformsign.com', 'www.law.go.kr', 'www.samsung.com'];

  it('누를 곳이 모두 있다', () => {
    [...open(path).querySelectorAll('main article a[href]')].map(a => a.getAttribute('href')).forEach((href) => {
      if (/^https?:/.test(href)) {
        expect(HOSTS, href).toContain(new URL(href).host);
        return;
      }
      const [page, id] = href.split('#');
      const at = page || path;
      expect(docs.has(at), href).toBe(true);
      id && !/^\/phone\//.test(at) && expect(open(at).getElementById(id), href).toBeTruthy();
    });
  });

  it('그림이 모두 있고 설명이 붙어 있다', () => {
    const list = [...open(path).querySelectorAll('main article img')];
    expect(list.length).toBeGreaterThan(0);
    list.forEach((img) => {
      expect(img.getAttribute('alt')?.length, img.src).toBeGreaterThan(10);
      expect(existsSync(new URL(`../assets/img/${img.getAttribute('src').split('/').pop().split('?')[0]}`, import.meta.url)), img.src).toBe(true);
    });
  });

  it('안내 글 목록에 있고, 장담하는 말이 없다', () => {
    expect(open('/guide').querySelector(`main a[href="${path}"]`)).toBeTruthy();
    expect(read(path)).not.toMatch(/법적 효력|유일|환불 불가|절대|무조건|100% 보장|업계 최저|크몽|undefined|NaN|\[object|&\w+;/);
    [...open(path).querySelectorAll('main article table')].forEach(table => expect(new Set([...table.rows].map(row => row.cells.length)).size).toBe(1));
  });
});

it('동의서 글이 받아 쓰라고 한 쪽에는 정말 빈 양식이 있다', () => {
  const list = [...open(TABLET).querySelectorAll('#pdf ~ p a[href^="/guide/"]')].map(a => a.getAttribute('href')).slice(0, 3);
  expect(list).toHaveLength(3);
  list.forEach(path => expect([...open(path).querySelectorAll('main a[href*=".pdf"]')].length, path).toBeGreaterThan(0));
});
