// 세부점검표의 쪽과 안내 글, 빈 양식이 도구와 맞는지 본다. 글에 적은 단추 이름이 화면에 없으면 따라 할 수 없다
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import guide from '../../guide/quarterly-fire-safety-checklist.mjs';
import { facility } from '../../../scripts/blank-fire.mjs';
import { fireCheck } from '../fire-check.mjs';
import { GROUPS, LAW, PAPER } from './form.js';
import { keepUntil, quarterOf } from './model.js';
import { FILE, GOOGLE } from './remind.js';

const plain = html => html.replaceAll('\u00A0', ' ').replaceAll('&#39;', '\'').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, '');
const page = plain(fireCheck({ script: '', css: '' }));
const tool = ['fire/home', 'fire/check', 'fire/sheet', 'fire/shop', 'fire/keep', 'fire/parts', 'core/keep'].map(name => readFileSync(`pages/phone/${name}.js`, 'utf-8')).join('\n');
const all = [...guide.blocks.map(({ html }) => html), ...guide.faq.flat()].join('\n');

describe('세부점검표 쪽의 글', () => {
  it('글에 나온 단추가 도구에 있다', () => {
    const words = ['양호', '불량', '해당 없음', '조치사항', '가게 정보', '적은 것 보관하기', '전에 쓰던 자료 불러오기'];
    expect(words.filter(word => !page.includes(word))).toEqual([]);
    expect(words.filter(word => !tool.includes(word))).toEqual([]);
  });

  it('지킬 수 없는 말을 하지 않는다', () => {
    [page, plain(all), plain(facility())].forEach(text => expect(text).not.toMatch(/법적 효력|과태료를 (?:막|피할 수|면)|대신 (?:점검|신고)해 드|걸리지 않/));
  });
});

describe('세부점검표 쓰는 법', () => {
  it('열다섯 가지의 글과 보는 법이 도구와 빈 양식에 있는 것과 같다', () => {
    const paper = facility();
    expect(GROUPS.length).toBe(15);
    expect((all.match(/<details>/g) ?? []).length).toBe(15);
    GROUPS.forEach(({ no, text, only, points }) => {
      [all, paper].forEach((html) => {
        expect(html).toContain(`${no} ${text}`);
        [only, ...points.flatMap(point => [point.text, point.only, point.look, point.help])].filter(Boolean).forEach(line => expect(html, line).toContain(line));
      });
    });
    expect(paper).toContain(LAW);
    expect(paper).toContain(PAPER);
  });

  it('빈 양식의 첫 쪽에 가게 이름, 전화번호, 주소, 대표자를 찍을 자리가 하나씩 있다', () => {
    const [first, second] = facility().split('하나씩 보는 법</h1>');
    ['name', 'tel', 'addr', 'owner'].forEach(what => expect(first.split(`data-own="${what}`).length, what).toBe(2));
    expect(second).not.toContain('data-own');
  });

  it('과태료 표의 금액이 세 줄 모두 100만, 200만, 300만 원이다', () => {
    const rows = [...all.matchAll(/<td class="r">([^<]+)<\/td><td class="r">([^<]+)<\/td><td class="r">([^<]+)<\/td>/g)].map(([, ...cells]) => cells);
    expect(rows).toEqual(Array.from({ length: 3 }, () => ['100만 원', '200만 원', '300만 원']));
  });
});

describe('석 달마다 알림', () => {
  const file = readFileSync(`pages/assets/files/${FILE.split('/').pop()}`, 'utf-8');

  it('달력 파일이 규칙대로 적혀 있다', () => {
    const lines = file.split('\r\n');
    expect(file.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/);
    expect(lines.at(-1)).toBe('');
    expect(lines.filter(line => new TextEncoder().encode(line).length > 75)).toEqual([]);
    expect([lines[0], lines.at(-2)]).toEqual(['BEGIN:VCALENDAR', 'END:VCALENDAR']);
    expect(file).toContain('RRULE:FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=10');
    expect(file.replaceAll('\r\n ', '')).toContain('https://too-liz.com/phone/fire-check');
  });

  it('첫 알림은 분기의 마지막 달이고, 구글 달력으로 여는 것과 같은 날이다', () => {
    const [, day] = file.match(/DTSTART;VALUE=DATE:(\d{8})/);
    const date = day.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3');
    expect(Number(day.slice(4, 6)) % 3).toBe(0);
    expect(new URL(GOOGLE).searchParams.get('dates').startsWith(day)).toBe(true);
    expect(quarterOf(date)).toBeTruthy();
    expect(keepUntil(date) > date).toBe(true);
  });
});
