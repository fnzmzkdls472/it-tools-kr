// @vitest-environment node
// 안내 글 '교육비납입증명서 쓰는 법'과 빈 양식: 도구가 쓰는 말, 셈, 해, 가는 길, 그림이 서로 맞는지 본다
import { Buffer } from 'node:buffer';
import { existsSync, readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { proof } from '../../../scripts/blank-proof.mjs';
import guide, { PARENT, SAYS, YEAR } from '../../guide/tuition-payment-certificate.mjs';
import { GUIDES } from '../../guides.mjs';
import { PAPERS } from '../../papers.mjs';
import { PHONES } from '../../phones.mjs';
import { examples } from './example.js';
import { declining, handingOver, inviting } from './letters.js';
import { EXTRAS, KINDS, TUITION, bornFrom } from './model.js';

const page = new JSDOM(`<main>${guide.blocks.map(b => `<section${b.id ? ` id="${b.id}"` : ''}><h2>${b.h2}</h2>${b.html}</section>`).join('')}${guide.faq.map(([q, a]) => `<details><summary>${q}</summary>${a}</details>`).join('')}</main>`).window.document;
const blank = new JSDOM(`<main>${proof()}</main>`).window.document;
const says = [...page.querySelectorAll('.says li')];
const written = li => li.querySelector('p').innerHTML.replace(/<br>/g, '\n').replace(/<\/?mark>/g, '');
const marks = li => [...li.querySelectorAll('mark')].map(m => m.textContent);
const number = text => Number(text.replaceAll(',', ''));
const tidy = text => text.replace(/\s+/g, ' ').trim();
const [y, m, d] = bornFrom(YEAR).split('-').map(Number);

describe('교육비납입증명서 안내 글', () => {
  it('학원이 보낼 글은 도구에서 복사하는 글과 같고, 바꿀 곳만 노랗다', () => {
    expect(says.length).toBe(5);
    says.forEach((li) => {
      expect([li.querySelectorAll('b').length, li.querySelectorAll('p').length, li.querySelectorAll('button[data-copy]').length]).toEqual([1, 1, 1]);
      expect(li.textContent).not.toMatch(/\[\[|\]\]|undefined|○/);
    });
    const shop = name => ({ name, phone: '010-0000-0000' });
    expect(says.slice(0, 4).map(written)).toEqual([
      inviting({ shop: shop('보기태권도장'), kind: 'sport' }, YEAR),
      inviting({ shop: shop('보기영어학원'), kind: 'study' }, YEAR),
      handingOver({ shop: shop('보기태권도장') }, YEAR, '김보기'),
      declining({ shop: shop('보기태권도장'), kind: 'sport' }, YEAR, '김보기'),
    ]);
    expect(says.slice(0, 4).map(written)).toEqual(SAYS.map(([, text]) => text));
    expect(says.map(marks)).toEqual([['[보기태권도장]', '010-0000-0000'], ['[보기영어학원]', '010-0000-0000'], ['[보기태권도장]', '김보기'], ['[보기태권도장]', '김보기'], ['김보기', '김어른']]);
    // 아래에 학부모가 보내는 글에는 이 글의 주소가 있다
    expect(PARENT[1]).toContain(`https://too-liz.com/guide/${guide.slug}`);
  });
  it('보기의 셈이 맞고, 그림과 도구의 보기와 같다', () => {
    const rows = [...page.querySelectorAll('#how tbody tr')].map(tr => [...tr.children].map(td => tidy(td.textContent)));
    const sample = Object.fromEntries(rows.map(([name, text]) => [name.replace(/^[^가-힣]+/, ''), text]));
    const [, one] = examples.dojang;
    const won = one.lines.map(x => x.won);
    expect(new Set(won)).toEqual(new Set([number(sample['총교육비(A)'])]));
    expect(sample['공제대상 교육비부담액(C)']).toBe(sample['총교육비(A)']);
    expect(number(sample['계'])).toBe(won.reduce((a, b) => a + b, 0));
    expect(one.lines[0].when).toBe(sample['납부연월']);
    expect([sample['종류'], sample['구분']]).toEqual([KINDS.sport.says, TUITION]);
    expect([sample['상호'], sample['대상자 성명'], sample['신청인 성명'], sample['신청인과의 관계']]).toEqual([one.shop.name, one.kid.name, one.kid.parent, one.kid.relation]);
    expect(page.querySelector('#how img').getAttribute('alt')).toContain(`${sample['상호']}이 ${sample['대상자 성명']} 어린이의 ${YEAR}년 수업료를`);
    expect(page.querySelector('#how img').getAttribute('alt')).toContain(`${sample['총교육비(A)']}원씩, 모두 ${sample['계']}원`);
    EXTRAS.forEach(what => expect(page.querySelector('#money').textContent).toContain(what));
  });
  it('해와 태어난 날이 도구, 빈 양식과 같다', () => {
    Object.values(examples).forEach(([, one]) => expect(one.lines.every(x => x.when.startsWith(`${YEAR}. `))).toBe(true));
    const day = `${y}년 ${m}월 ${d}일부터 태어난 아이`;
    [page.querySelector('#who'), page.querySelector('#says'), blank].forEach(one => expect(tidy((one.querySelector('main') ?? one).textContent)).toContain(day));
    expect(tidy(blank.querySelector('main').textContent)).toContain(`${YEAR}년 증명서라면 ${day}`);
    // 처음 된 해를 2025년까지와 견주어 적었다
    expect(page.querySelector('#who').textContent).toContain('2025년까지 낸 돈은 초등학교에 들어가기 전인 아이 것만 됩니다');
  });
  it('가는 길이 있다', () => {
    const at = [...page.querySelectorAll('a')].map(a => a.getAttribute('href'));
    at.filter(href => href.startsWith('#')).forEach(href => expect(page.getElementById(href.slice(1)), href).toBeTruthy());
    const ours = new Set([...GUIDES.map(g => `/guide/${g.slug}`), ...PHONES.map(p => p.path), '/custom/excel', '/excel/deposits']);
    [...at.filter(href => href.startsWith('/')), guide.next.href, guide.phone].forEach(href => expect(ours.has(href.split('#')[0]), href).toBe(true));
    expect(GUIDES.find(g => g.slug === guide.slug)).toMatchObject({ phone: '/phone/tuition-certificate', paper: 'proof', og: 'tuition' });
    // 법과 국세청의 쪽은 모두 https 다
    at.filter(href => !/^[/#]|^img\//.test(href)).forEach(href => expect(href).toMatch(/^https:\/\/(?:www\.law|www\.nts|call\.nts|taxlaw\.nts)\.go\.kr\//));
  });
  it('채운 보기 그림이 있고, 적은 크기와 모양이 같다', () => {
    const img = page.querySelector('#how img');
    const file = new URL(`../../assets/${img.getAttribute('src')}`, import.meta.url);
    expect(existsSync(file)).toBe(true);
    expect(img.closest('a').getAttribute('href')).toBe(img.getAttribute('src'));
    const bits = Buffer.from(readFileSync(file)).readUInt32LE(21); // webp(VP8L)의 머리에 적힌 크기
    const [w, h] = [(bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1];
    expect(w).toBeGreaterThan(1200); // 눌러서 크게 볼 그림이다
    expect(w / h).toBeCloseTo(img.getAttribute('width') / img.getAttribute('height'), 2);
    expect(existsSync(new URL(`../../assets/files/${PAPERS.proof.file}`, import.meta.url))).toBe(true);
  });
});

describe('교육비납입증명서 빈 양식', () => {
  it('첫 쪽에 열두 달을 적을 줄이 있고, 둘째 쪽의 보기는 셈이 맞는다', () => {
    const [form, how, ...more] = blank.querySelectorAll('.proved');
    expect(more).toEqual([]);
    const months = [...form.querySelectorAll('table')].find(t => t.textContent.includes('납부연월')).querySelectorAll('tr');
    expect(months.length).toBe(3 + 12 + 1); // 머리 세 줄, 열두 달, 계
    const filled = [...how.querySelectorAll('.filled tr')].map(tr => [...tr.children].map(td => tidy(td.textContent)));
    const paid = filled.slice(1, -1).map(row => number(row[3]));
    expect(number(filled[filled.length - 1][3])).toBe(paid.reduce((a, b) => a + b, 0));
    filled.slice(1).forEach(row => expect(row[6]).toBe(row[3]));
    filled.slice(1, -1).forEach(row => expect(row.slice(1, 3)).toEqual([KINDS.sport.says, TUITION]));
    expect(filled[1][0]).toBe(`${YEAR}. 1.`);
  });
  it('마지막 줄에서 도구로 간다', () => {
    const [link] = blank.querySelectorAll('a[href*="tuition-certificate"]');
    expect(link.getAttribute('href')).toBe('https://too-liz.com/phone/tuition-certificate');
  });
});
