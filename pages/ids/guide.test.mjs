// @vitest-environment node
// 번호를 다루는 안내 글 둘과 도구 쪽: 길이 모두 닿는지, 식이 식으로 읽히고 보기의 답과 맞는지, 하지 않을 말을 적지 않았는지
import { existsSync, readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import { parse, show } from '../check/formula.js';
import { since } from '../check/names.js';
import { openZip } from '../check/zip.js';
import { excelNumbers } from '../excel-numbers.mjs';
import { FIX_LINKS } from '../excel-tools.mjs';
import { guide, guidePath } from '../guide.mjs';
import * as formulas from '../guide/check-id-numbers-in-excel.mjs';
import wrong, { ZERO } from '../guide/resident-number-looks-wrong.mjs';
import { GUIDES } from '../guides.mjs';
import { reckon } from './desk.js';
import { mark } from './words.js';

const inExcel = formulas.default;
const { BIZ, DASH, DASHES, DAY, FIRM, FULL, PEOPLE, PERSON, PLAIN, RED, SHOPS, STOP, TWICE } = formulas;
const ALL = { BIZ, DASH, DASHES, DAY, FIRM, FULL, PERSON, PLAIN, RED, STOP, TWICE, ZERO };
const TOOL = '/excel/numbers';
const TODAY = '2026-12-26';
const written = text => text.replaceAll('\u00A0', ' ').replaceAll('\u2060', '').trim();
const docs = new Map();
beforeAll(async () => {
  GUIDES.forEach(g => docs.set(guidePath(g), new JSDOM(guide(g)).window.document));
  docs.set(TOOL, new JSDOM(await excelNumbers()).window.document);
});
const of = one => docs.get(guidePath(one));
function read(page) {
  const main = page.querySelector('main').cloneNode(true);
  main.querySelectorAll('style, script').forEach(x => x.remove());
  return written(main.textContent);
}

describe('가는 길', () => {
  it.each([[wrong.slug, () => of(wrong)], [inExcel.slug, () => of(inExcel)], [TOOL, () => docs.get(TOOL)]])('%s: 글 안의 길이 모두 닿는다', (_, page) => {
    const links = [...page().querySelectorAll('main a[href^="#"], main a[href^="/guide/"], main a[href^="/excel/numbers"]')];
    expect(links.length).toBeGreaterThan(1);
    links.forEach((a) => {
      const [path, id] = a.getAttribute('href').split('#');
      const there = path ? docs.get(path) : page();
      expect(there, a.outerHTML).toBeTruthy();
      id && expect(there.getElementById(id), a.outerHTML).toBeTruthy();
    });
  });

  it('도구와 두 글이 서로 이어지고, 식이 든 엑셀을 받을 수 있다', () => {
    const goes = (page, to) => page.querySelectorAll(`main a[href^="${to}"]`).length > 0;
    expect([goes(of(wrong), TOOL), goes(of(wrong), guidePath(inExcel)), goes(of(inExcel), TOOL), goes(of(inExcel), guidePath(wrong)), goes(docs.get(TOOL), guidePath(wrong)), goes(docs.get(TOOL), guidePath(inExcel))]).toEqual(Array.from({ length: 6 }, () => true));
    const file = of(inExcel).querySelector('main a[href*="number-check-blank.xlsx"]').getAttribute('href');
    expect(file).toMatch(/^\/s\/files\/number-check-blank\.xlsx\?v=\w+$/);
    expect(existsSync(new URL('../assets/files/number-check-blank.xlsx', import.meta.url))).toBe(true);
    expect(FIX_LINKS.map(([path]) => path)).toContain(TOOL);
  });
});

describe('엑셀 식', () => {
  it.each(Object.entries(ALL))('%s: 엑셀이 식으로 읽고, 2007에도 있는 함수만 쓴다', (_, text) => {
    const [row, col] = [2, 3];
    expect(show(parse(text.slice(1), row, col), row, col)).toBe(text);
    (text.match(/[A-Z]+(?=\()/g) ?? []).forEach(name => expect(since(name) ?? 0, name).toBeLessThanOrEqual(2007));
  });

  it('글에 식이 빠짐없이 있고, 줄이 나뉘어도 복사하면 그대로다', () => {
    const codes = [of(inExcel), of(wrong)].flatMap(page => [...page.querySelectorAll('main code')].map(x => written(x.textContent)));
    Object.entries(ALL).forEach(([name, text]) => expect(codes, name).toContain(text));
  });

  it('적지 못하게 막는 식은 255자를 넘지 않고, 배열 상수를 쓰지 않는다', () => {
    expect(STOP.length).toBeLessThanOrEqual(255);
    [STOP, RED].forEach(x => expect(x).not.toContain('{'));
  });

  it('보기의 답은 도구가 본 것과 같다', () => {
    const say = (kind, value) => mark(reckon({ kind, rows: [{ at: 0, value, name: '' }] }, TODAY).lines[0]);
    const same = { '맞음': /^맞음$/, '확인': /^확인: (?:검사 숫자|없는 날짜)/, '자릿수': /자릿수/, '글자': /글자/, '볼 수 없음': /검사 숫자가 없는 번호/ };
    SHOPS.forEach(([value, answer]) => expect(say('biz', value), value).toMatch(same[answer]));
    PEOPLE.forEach(([value, answer]) => expect(say('person', value), value).toMatch(same[answer]));
    PEOPLE.forEach(([value, , day]) => expect(say('person', value).includes('없는 날짜'), value).toBe(day === '없는 날짜'));
  });
});

describe('식을 쓰는 법', () => {
  const told = (page, id) => { // 그 제목 아래부터 다음 제목 앞까지의 글
    let text = '';
    for (let x = page.getElementById(id).nextElementSibling; x && x.tagName !== 'H2'; x = x.nextElementSibling) {
      text += x.textContent;
    }
    return written(text);
  };

  it('사라진 0을 넣는 식은 식보다 먼저 누구의 줄에만 쓰는지 말하고, 다른 분의 줄까지 채우라고 하지 않는다', () => {
    [[of(inExcel), FULL], [of(wrong), ZERO]].forEach(([page, text]) => {
      const zero = told(page, 'zero');
      expect(zero.indexOf('2000년부터 2009년까지 태어난 분의 줄에만')).toBeGreaterThan(-1);
      expect(zero.indexOf('2000년부터 2009년까지 태어난 분의 줄에만')).toBeLessThan(zero.indexOf(text));
      expect(zero).toContain('다른 분의 번호가 열두 자리이면 0이 아니라 숫자를 빠뜨린 것이니 서류를 보고 고치세요.');
      expect(zero).not.toMatch(/그대로 둡니다|아래로 채우세요/);
    });
  });

  it('막는 식은 번호가 A열이 아닐 때 어디를 바꾸는지 말하고, 그 수가 식과 맞는다', () => {
    expect(STOP.match(/\$A2/g)).toHaveLength(5);
    expect(STOP.replace(/\$A2/g, '')).not.toMatch(/\$?A\$?\d/);
    expect(told(of(inExcel), 'stop')).toContain('번호가 C열에 있으면 C2부터 고르고, 식의 $A2 다섯 곳을 모두 $C2로 바꾸세요.');
  });

  it('같은 번호를 세는 식은 글에 적은 대로 번호 1,000개를 모두 본다', () => {
    const [, first, last] = TWICE.match(/\$B\$(\d+):\$B\$(\d+)/).map(Number);
    expect([first, last - first + 1]).toEqual([2, 1000]);
    expect(told(of(inExcel), 'twice')).toContain(`번호가 1,000개보다 많으면 식의 ${last}을 더 큰 수로 바꾸세요.`);
  });

  it('식이 글자로 보일 때는 칸을 고치는 상태로 열거나 다시 붙이라고 한다', () => {
    const text = read(of(inExcel));
    expect(text).toContain('F2 키와 Enter 키를 차례로 누르거나 식을 다시 붙여 넣으세요.');
    expect(text).not.toContain('다시 눌러 엔터');
  });
});

describe('식이 든 엑셀', () => {
  // 노란 칸을 잘라 다른 줄로 옮기면 $B5 처럼 적은 식은 옮긴 칸을 따라가서, 틀린 번호에 다른 줄의 '맞음'이 붙는다
  it('줄마다 제 줄의 번호를 본다. 칸을 옮겨도 따라가지 않는다', () => {
    const files = openZip(new Uint8Array(readFileSync(new URL('../assets/files/number-check-blank.xlsx', import.meta.url))));
    for (const sheet of [1, 2, 3]) {
      const xml = new TextDecoder().decode(files.get(`xl/worksheets/sheet${sheet}.xml`).read());
      const cells = [...xml.matchAll(/<c r="([CD])(\d+)"[^>]*><f>([^<]*)<\/f>/g)].filter(([, , row]) => Number(row) > 4);
      expect(cells).toHaveLength(4000);
      const odd = cells.filter(([, , row, text]) => {
        const own = `INDEX($B$1:$B$2005,ROWS($F$1:$F${row}))`;
        return !text.includes(own) || /B\$?\d/.test(text.split(own).join(''));
      });
      expect(odd.map(([, col, row]) => col + row)).toEqual([]);
    }
  });
});

describe('하지 않을 말', () => {
  it('없다거나 유일하다고 하지 않고, 겁주지 않고, 맞는 끝자리를 알려 주지 않는다', () => {
    [of(wrong), of(inExcel), docs.get(TOOL)].map(read).forEach((text) => {
      expect(text).not.toMatch(/유일|완벽|100%|국내 최초|반드시 가산세|무조건|생성기|번호 만들기|실명 확인/);
      expect(text).not.toMatch(/undefined|NaN|\[object/);
    });
  });

  it('셈하는 방법이 법에 없다는 것과, 모양만 본다는 것을 알린다', () => {
    expect(read(of(inExcel))).toContain('마지막 숫자를 셈하는 방법은 법에 적혀 있지 않아서');
    expect(read(of(wrong))).toContain('모양만 맞는 것입니다.');
    expect(read(docs.get(TOOL))).toContain('정말 등록된 번호인지, 그분의 번호인지 확인하는 일');
  });

  it('보기의 번호는 모두 실제로 없거나 일부러 틀리게 적은 것이다', () => {
    const text = [of(wrong), of(inExcel), docs.get(TOOL)].map(read).join(' ');
    (text.match(/\b\d{3}-\d{2}-\d{5}\b/g) ?? []).forEach(x => expect(Number(x.slice(0, 3)), x).toBeLessThan(101));
    (text.match(/\b\d{6}-\d{7}\b/g) ?? []).forEach(x => expect(x.slice(8), x).toMatch(/^(?:234567|345678|000000)$/)); // 000000-0000000 은 식 속의 모양이다
  });
});
