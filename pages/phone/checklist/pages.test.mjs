// 점검표 쪽의 글이 도구의 화면과 맞는지 본다. 글에 적은 단추 이름이 화면에 없으면 따라 할 수 없다
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HOW as TOILET } from '../../guide/toilet-cleaning-checklist.mjs';
import { HOW as FORKLIFT } from '../../guide/forklift-checklist.mjs';
import { HOW as KITCHEN } from '../../guide/food-shop-checklists.mjs';
import { GUIDES } from '../../guides.mjs';
import { checklist } from '../checklist.mjs';
import { askedFor } from '../notice/words.js';
import { KINDS, TRADES } from './model.js';

const plain = html => html.replaceAll('\u00A0', ' ').replaceAll('&#39;', '\'').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, '');
const page = plain(checklist({ script: '', css: '' }));
const tool = ['home', 'edit', 'check', 'seen', 'past', 'out', 'shop', 'keep', 'parts', 'board'].map(name => readFileSync(`pages/phone/checklist/${name}.js`, 'utf-8')).join('\n')
  + readFileSync('pages/phone/core/keep.js', 'utf-8');

describe('점검표 쪽의 글', () => {
  it('글에 나온 단추가 도구에 있다', () => {
    const words = ['점검하기', '바로 고쳤습니다', '다 봤습니다', '표 보기', '가게 이름', '적은 것 보관하기', '전에 쓰던 자료 불러오기'];
    expect(words.filter(word => !page.includes(word))).toEqual([]);
    expect(words.filter(word => !tool.includes(word))).toEqual([]);
  });

  it('들어 있다고 한 점검표가 모두 있고, 빠뜨린 것이 없다', () => {
    const line = page.split('\n').find(text => text.includes('점검표가 들어 있습니다'));
    const said = { vending: '커피 자판기', open: '오픈', close: '마감' };
    Object.keys(KINDS).filter(key => key !== 'own').forEach(key => expect(line).toContain(said[key] ?? KINDS[key].pick));
  });

  it('지킬 수 없는 말을 하지 않는다', () => {
    expect(page).not.toMatch(/법적 효력|과태료|의무|단속|걸리지 않|HACCP 인증/);
  });
});

describe('점검표 안내 글', () => {
  const guides = GUIDES.filter(({ og }) => og === 'checklist');
  const all = guides.map(({ blocks, faq, next }) => [...blocks.map(({ html }) => html), ...faq.flat(), next.href].join('\n')).join('\n');

  it('볼 것마다 보는 법이 하나씩 있다', () => {
    const rows = { toilet: TOILET, forklift: FORKLIFT, kitchen: KITCHEN };
    Object.entries(rows).forEach(([kind, how]) => expect(how.length, kind).toBe(KINDS[kind].items.length));
  });

  it('점검표로 이어지는 주소가 모두 있는 종류와 업종을 가리킨다', () => {
    const asked = [...new Set([...all.matchAll(/\/phone\/checklist#([\w-]+)/g)].map(([, hash]) => hash))];
    expect(asked.filter((hash) => {
      const [kind, trade] = hash.split('-');
      return !KINDS[kind] || (trade && !TRADES[kind]?.[trade]);
    })).toEqual([]);
    expect(guides.length).toBe(6);
    expect(guides.filter(({ make }) => !KINDS[make]).map(({ slug }) => slug)).toEqual([]);
    // 업종마다 만든 목록은 모두 글에 있다
    expect(Object.entries(TRADES).flatMap(([kind, trades]) => Object.keys(trades).map(trade => `${kind}-${trade}`)).filter(hash => !asked.includes(hash))).toEqual([]);
  });

  it('화장실에 붙일 글의 그림으로 만들기는 바로 앞에 적힌 글로 열린다', () => {
    const rows = [...all.matchAll(/<li><b>[^<]*<\/b><p>((?:(?!<\/p>).)*)<\/p>(?:(?!<\/li>).)*shop-notice(#toilet-\d+)"/g)];
    expect(rows.length).toBe(6);
    rows.forEach(([, html, hash]) => expect(html.replaceAll('<br>', '\n').replace(/<\/?mark>/g, ''), hash).toBe(askedFor(hash).say));
  });
});
