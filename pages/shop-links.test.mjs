// @vitest-environment node
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { shopLinks, written } from '../scripts/shop-links.mjs';
import { guidesFor, inSearch, shopGroups, shopPaid, shopSold } from '../src/shop-links.ts';
import { BUSINESS, ON_SALE } from './config.mjs';
import { GUIDES } from './guides.mjs';
import { guidePath, story } from './guide.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf-8');
const shown = JSON.parse(read('../src/shown-tools.json'));
const folder = new URL('../src/tools/', import.meta.url);
const tools = readdirSync(folder)
  .map(name => new URL(`${name}/index.ts`, folder))
  .filter(file => existsSync(file))
  .map(file => readFileSync(file, 'utf-8').match(/path:\s*['"`](\/[^'"`]+)/)[1]);

describe('옛 도구 쪽에서 새 쪽으로 가는 링크', () => {
  it('새 쪽을 더하거나 이름을 고치면 목록도 다시 적는다 (node scripts/shop-links.mjs)', () => {
    expect(read('../src/shop-links.json')).toBe(written());
  });

  it('같은 주소를 두 번 적지 않는다', () => {
    const { groups, guides, paid, sold } = shopLinks();
    const paths = [...groups.flatMap(g => g.links), ...guides, ...paid.links, ...sold.links].map(([path]) => path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(shopGroups).toHaveLength(4);
    expect(paths.every(path => /^\/[a-z0-9/-]+$/.test(path))).toBe(true);
  });

  it('돈을 받는 일은 무료로 쓰는 것과 섞지 않고, 유료라고 적는다', () => {
    expect(shopPaid.title).toContain('(유료)');
    expect(shopPaid.links.map(([path]) => path)).toEqual(BUSINESS ? ['/custom/phone', '/custom/sign', '/custom/excel'] : []);
    expect(shopGroups.flatMap(g => g.links).filter(([path]) => path.startsWith('/custom'))).toEqual([]);
  });

  it('파는 엑셀은 파는 것만, 유료라는 말과 값을 적어 따로 둔다', () => {
    expect(shopSold.title).toContain('유료');
    expect(shopSold.links.map(([path]) => path)).toEqual(ON_SALE.map(({ path }) => path));
    expect(shopSold.links.every(([, name]) => /\d원\)$/.test(name))).toBe(true);
  });

  it('한 쪽에는 서로 다른 글 여섯을 보이고, 검색에 남는 쪽들만으로도 모든 글이 이어진다', () => {
    for (const path of [...shown, ...tools]) {
      expect(new Set(guidesFor(path, tools).map(([to]) => to)).size).toBe(6);
    }
    const seen = new Set(shown.flatMap(path => guidesFor(path, tools)).map(([to]) => to));
    expect(GUIDES.map(guidePath).filter(path => !seen.has(path))).toEqual([]);
  });
});

describe('검색에 남겨 두는 옛 도구', () => {
  it('적어 둔 주소는 모두 있는 쪽이다', () => {
    expect(shown.filter(path => !tools.includes(path))).toEqual(['/tools', '/about', '/privacy']);
    expect(new Set(shown).size).toBe(shown.length);
  });

  it('검색으로 사람이 들어온 쪽과 가게에서 쓰는 도구는 남긴다', () => {
    for (const path of ['/korean-business-number', '/korean-rrn-validator', '/mac-address-lookup', '/text-to-nato-alphabet', '/korean-age-calculator', '/math-evaluator', '/korean-vat-calculator', '/korean-salary-calculator']) {
      expect(inSearch(path)).toBe(true);
    }
    expect(inSearch('/bcrypt')).toBe(false);
  });
});

describe('글 목록에 담는 글', () => {
  it('안내 글을 통째로 담고, 꾸밈과 단추는 뺀다', () => {
    for (const g of GUIDES) {
      const text = story(g);
      expect(text).not.toMatch(/<(?:button|svg|script|div|span)\b| class=| data-/);
      expect(text).not.toMatch(/ (?:href|src)="(?!https:\/\/|tel:|sms:|mailto:)/);
      expect(g.blocks.every(({ h2 }) => text.includes('<h2>') && text.includes(h2.replaceAll('&', '&amp;')))).toBe(true);
      expect(text.length).toBeGreaterThan(1500);
    }
  });
});
