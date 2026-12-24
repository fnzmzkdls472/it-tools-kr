// @vitest-environment node
// 온라인에서 파는 가게를 위한 안내 글 둘: 가는 길이 모두 있는지, 적은 식이 식으로 읽히는지, 보기의 답이 식대로인지 본다
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import { parse, show } from '../check/formula.js';
import { LINKED_PRICE, MERGED_PRICE } from '../config.mjs';
import { ORDERS as HERE, TRACKING, excelOrders, excelTracking } from '../excel-ship.mjs';
import { guide, guidePath } from '../guide.mjs';
import tracking, { BY_KEY, BY_ORDER, KEY, MASKED, NAMED, ORDERS, RESULTS, TWICE } from '../guide/match-tracking-numbers-in-excel.mjs';
import parcels, { FIXED, HEADS, JOIN, LAST, LINES, PHONE, SAME, SHORT, TAKE, ZIP } from '../guide/order-file-to-courier-form.mjs';
import { GUIDES } from '../guides.mjs';
import { label } from './heads.js';
import { attach, tracksOf } from './match.js';
import { ordersOf } from './orders.js';
import { tableOf } from './table.js';

const TWO = [tracking, parcels];
const written = text => text.replaceAll('\u00A0', ' ').replaceAll('\u2060', '').trim();
const docs = new Map(); // 주소 → 쪽
beforeAll(async () => {
  GUIDES.forEach(g => docs.set(guidePath(g), new JSDOM(guide(g)).window.document));
  docs.set(HERE, new JSDOM(await excelOrders()).window.document);
  docs.set(TRACKING, new JSDOM(await excelTracking()).window.document);
});
const of = one => docs.get(guidePath(one));

describe('가는 길', () => {
  it.each(TWO.map(x => [x.slug, x]))('%s: 글 안의 길이 모두 닿는다', (_, one) => {
    const links = [...of(one).querySelectorAll('main a[href^="#"], main a[href^="/guide/"], main a[href="/excel/orders"], main a[href="/excel/tracking"]')];
    expect(links.length).toBeGreaterThan(5);
    links.forEach((a) => {
      const [path, id] = a.getAttribute('href').split('#');
      const page = path ? docs.get(path) : of(one);
      expect(page, a.outerHTML).toBeTruthy();
      id && expect(page.getElementById(id)?.tagName, a.outerHTML).toBe('H2');
    });
  });

  it('도구와 글이 서로 이어진다', () => {
    const goes = (page, to) => page.querySelectorAll(`main a[href="${to}"]`).length;
    expect(goes(of(tracking), TRACKING)).toBeGreaterThan(1);
    expect(goes(of(parcels), HERE)).toBeGreaterThan(1);
    expect(goes(of(tracking), guidePath(parcels))).toBeGreaterThan(0);
    expect(goes(of(parcels), guidePath(tracking))).toBeGreaterThan(0);
    expect(goes(docs.get(TRACKING), guidePath(tracking))).toBe(1);
    expect(goes(docs.get(HERE), guidePath(parcels))).toBe(1);
  });
});

describe('적은 식', () => {
  // 식이 놓이는 칸(세는 것은 0부터). K1, J3 처럼 위아래 줄을 보는 식이 있어서 자리가 있어야 한다
  const at = { col: 11, row: 1 };
  const text = one => [...of(one).querySelectorAll('main code')].map(x => written(x.textContent));

  it('글에 적힌 것이 여기서 시험한 것과 같고, 모두 식으로 읽힌다', () => {
    expect(text(tracking)).toEqual([BY_ORDER, KEY, BY_KEY, MASKED, NAMED, TWICE]);
    expect(text(parcels)).toEqual([TAKE, '&""', SAME, JOIN, LAST, FIXED, SHORT, PHONE, ZIP]);
    [...text(tracking), ...text(parcels)].filter(x => x !== '&""').forEach(x => expect(show(parse(x.slice(1), at.row, at.col), at.row, at.col)).toBe(x));
  });

  it('송장번호 보기의 답이 식대로다', () => {
    const key = ([name, phone]) => name.trim() + phone.trim().slice(-4);
    const [all, list] = [RESULTS.map(key), written(of(tracking).querySelector('main').textContent)];
    ORDERS.forEach((x) => {
      const same = all.filter(k => k === key(x));
      expect(x[2], x[0]).toBe(RESULTS.find(([name]) => name === x[0])[2]); // 이름으로만 찾으면 맨 위의 것
      expect(x[3], x[0]).toBe(same.length === 1 ? RESULTS[all.indexOf(key(x))][2] : '직접 보기');
      expect(list).toContain(x[2]);
    });
    expect(ORDERS.filter(([, , wrong, right]) => wrong !== right && right !== '직접 보기')).toHaveLength(1);
    expect(of(tracking).querySelectorAll('.table td b')).toHaveLength(1);
  });

  it('같은 보기를 도구에 넣으면 식과 어긋나는 번호가 없다', () => {
    const table = (heads, rows) => tableOf([{ name: '주문', state: 'visible', rows: [heads, ...rows] }]);
    const { lines } = ordersOf(table(['주문번호', '수취인명', '수취인연락처1', '배송지', '상품명', '수량'], ORDERS.map(([name, phone], i) => [`20261224${i}`, name, phone, `서울특별시 중구 세종대로 ${i + 1}`, '감귤', 1])), 'a');
    const tracks = tracksOf(table(['받는분', '받는분전화', '운송장번호'], RESULTS), 'b');
    const { numbers } = attach(lines, tracks);
    expect(numbers.slice(0, 3)).toEqual(ORDERS.slice(0, 3).map(x => x[3]));
    expect(RESULTS.filter(([name]) => name === '박네모').map(x => x[2])).toContain(numbers[3]); // 상자가 둘이면 하나를 적고 보아 달라고 한다
  });

  it('묶은 상품과 보낼 줄이 식대로다', () => {
    const key = ([name, phone, zip]) => name + phone.slice(-4) + zip;
    let before = '';
    LINES.forEach((x, i) => {
      const own = `${`${x[3]} ${x[4]}`.trim()} ${x[5]}개`;
      before = i && key(LINES[i - 1]) === key(x) ? `${before}, ${own}` : own;
      expect(x[6]).toBe(before);
      expect(x[7]).toBe(LINES[i + 1] && key(LINES[i + 1]) === key(x) ? '' : '보냄');
    });
    expect([...LINES].sort((a, b) => key(a) < key(b) ? -1 : 1)).toEqual(LINES); // 정렬한 다음의 모습
  });

  it('보기로 든 제목을 도구도 그 뜻으로 읽는다', () => {
    expect(HEADS.map(([, from]) => label(from).what)).toEqual(['name', 'phone', 'zip', 'addr', 'note']);
  });
});

describe('적은 말', () => {
  it.each([['tracking', tracking, 520], ['orders', parcels, 534]])('그림 xl-found-%s.webp 의 크기와 비율이 같다', (name, one, height) => {
    const img = of(one).querySelector('.probe img');
    expect([img.getAttribute('src').includes(`xl-found-${name}.webp`), Number(img.getAttribute('height'))]).toEqual([true, height]);
    const bytes = readFileSync(new URL(`../assets/img/xl-found-${name}.webp`, import.meta.url));
    const bits = bytes.readUInt32LE(bytes.indexOf(Buffer.from('VP8L')) + 9);
    expect([((bits & 0x3FFF) + 1) / Number(img.getAttribute('width')), (((bits >> 14) & 0x3FFF) + 1) / height]).toEqual([2, 2]);
  });

  it('값은 한곳에서 온다', () => {
    const said = one => written(of(one).querySelector('main').textContent);
    expect(said(tracking)).toContain(`${MERGED_PRICE.toLocaleString('ko-KR')}원부터`);
    expect(said(parcels)).toContain(`${LINKED_PRICE.toLocaleString('ko-KR')}원부터`);
  });

  it('찾아보지 않은 것을 아는 것처럼 적지 않는다', () => {
    [...TWO.map(of), docs.get(HERE), docs.get(TRACKING)].forEach((page) => {
      const main = page.querySelector('main').cloneNode(true);
      main.querySelectorAll('style, script').forEach(x => x.remove());
      expect(main.textContent).not.toMatch(/가장 (?:흔|많)|100%|완벽|유일|절대|판매자센터|판매자 센터|WING/);
    });
  });
});
