// @vitest-environment node
// 안 열리는 엑셀, 깨진 CSV, 저장 안 한 엑셀을 다룬 안내 글 셋: 가는 길이 모두 있는지, 적은 보기가 정말 그런지 본다
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import { parse, show } from '../check/formula.js';
import { EXCEL_PRICE, LINKED_PRICE } from '../config.mjs';
import { CSV, REPAIR, excelCsv, excelRepair } from '../excel-rescue.mjs';
import { guide, guidePath } from '../guide.mjs';
import garbled, { SHAPES, WORD } from '../guide/csv-korean-garbled.mjs';
import broken, { SAYS } from '../guide/excel-file-does-not-open.mjs';
import unsaved, { LOST } from '../guide/recover-unsaved-excel-file.mjs';
import { GUIDES } from '../guides.mjs';
import { fromKorean, toKorean, unmix } from './letters.js';

const THREE = [broken, garbled, unsaved];
const written = text => text.replaceAll('\u00A0', ' ').replaceAll('\u2060', '').trim();
const docs = new Map(); // 주소 → 쪽
beforeAll(async () => {
  GUIDES.forEach(g => docs.set(guidePath(g), new JSDOM(guide(g)).window.document));
  docs.set(REPAIR, new JSDOM(await excelRepair()).window.document);
  docs.set(CSV, new JSDOM(await excelCsv()).window.document);
});
const of = one => docs.get(guidePath(one));

describe('가는 길', () => {
  it('증상을 적은 표의 자리가 모두 있다', () => {
    [[broken, SAYS], [unsaved, LOST]].forEach(([one, list]) => {
      const shown = [...of(one).querySelectorAll('table.where tbody tr')].map(tr => [...tr.children].map(td => written(td.textContent)));
      expect(shown).toEqual(list.map(([say, what]) => [say, what]));
      list.forEach(([say, , to]) => {
        const [path, id] = to.split('#');
        const page = path ? docs.get(path) : of(one);
        expect(page, say).toBeTruthy();
        id && expect(page.getElementById(id)?.tagName, say).toBe('H2');
      });
    });
  });

  it.each(THREE.map(x => [x.slug, x]))('%s: 글 안의 길이 모두 닿는다', (_, one) => {
    [...of(one).querySelectorAll('main a[href^="#"], main a[href^="/guide/"], main a[href^="/excel/repair"], main a[href^="/excel/csv"]')].forEach((a) => {
      const [path, id] = a.getAttribute('href').split('#');
      const page = path ? docs.get(path) : of(one);
      expect(page, a.outerHTML).toBeTruthy();
      id && expect(page.getElementById(id), a.outerHTML).toBeTruthy();
    });
  });

  it('도구와 글이 서로 이어진다', () => {
    const goes = (page, to) => page.querySelectorAll(`main a[href="${to}"]`).length;
    expect(goes(of(broken), REPAIR)).toBeGreaterThan(2);
    expect(goes(of(garbled), CSV)).toBeGreaterThan(1);
    expect(goes(of(unsaved), REPAIR)).toBeGreaterThan(1);
    expect(goes(docs.get(REPAIR), guidePath(broken))).toBeGreaterThan(0);
    expect(goes(docs.get(REPAIR), guidePath(unsaved))).toBeGreaterThan(0);
    expect(goes(docs.get(CSV), guidePath(garbled))).toBeGreaterThan(0);
    expect(goes(of(broken), guidePath(garbled)) + goes(of(broken), guidePath(unsaved))).toBeGreaterThan(1);
  });
});

describe('적은 보기', () => {
  it('깨진 글자의 모양은 정말 그렇게 읽은 것이고, 도구가 되돌린다', () => {
    const [eight, old] = [new TextEncoder().encode(WORD), toKorean(WORD).bytes];
    const west = bytes => new TextDecoder('windows-1252').decode(bytes);
    expect(SHAPES.map(([shape]) => shape)).toEqual([fromKorean(eight), new TextDecoder().decode(old), west(eight), west(old)]);
    [0, 2, 3].forEach(i => expect(unmix(SHAPES[i][0])).toMatchObject({ text: WORD, lost: 0 }));
    expect(SHAPES.map(([, , pick]) => pick)).toEqual(['65001', '949', '65001', '949']);
  });

  it('0을 되붙이는 식이 식으로 읽힌다', () => {
    const list = [...of(garbled).querySelectorAll('main code')].map(x => written(x.textContent));
    expect(list).toEqual(['=TEXT(A2,"00000000000")', '=TEXT(A2,"00000")']);
    list.forEach(text => expect(show(parse(text.slice(1), 100, 30), 100, 30)).toBe(text));
  });

  it.each([['repair', broken], ['csv', garbled]])('그림 xl-found-%s.webp 의 크기와 비율이 같다', (name, one) => {
    const img = of(one).querySelector('.probe img');
    expect(img.getAttribute('src')).toContain(`xl-found-${name}.webp`);
    const bytes = readFileSync(new URL(`../assets/img/xl-found-${name}.webp`, import.meta.url));
    const bits = bytes.readUInt32LE(bytes.indexOf(Buffer.from('VP8L')) + 9);
    expect([((bits & 0x3FFF) + 1) / Number(img.getAttribute('width')), (((bits >> 14) & 0x3FFF) + 1) / Number(img.getAttribute('height'))]).toEqual([2, 2]);
  });

  it('값은 한곳에서 온다', () => {
    const said = one => written(of(one).querySelector('main').textContent);
    expect(said(broken)).toContain(`${EXCEL_PRICE.toLocaleString('ko-KR')}원부터`);
    expect(said(garbled)).toContain(`${LINKED_PRICE.toLocaleString('ko-KR')}원부터`);
  });

  it('찾아보지 않은 것을 아는 것처럼 적지 않는다', () => {
    [...THREE.map(of), docs.get(REPAIR), docs.get(CSV)].forEach((page) => {
      const main = page.querySelector('main').cloneNode(true);
      main.querySelectorAll('style, script').forEach(x => x.remove());
      expect(main.textContent).not.toMatch(/가장 (?:흔|많)|100%|완벽|반드시 살|모두 살려|\D4일/);
    });
  });
});
