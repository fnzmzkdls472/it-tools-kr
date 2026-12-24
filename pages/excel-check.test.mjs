// @vitest-environment node
// 엑셀 파일 검사 쪽에 적은 말, 그리고 거기서 엑셀 고치기 신청으로 넘어가는 길
import { existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import { openPage } from './calc/open.js';
import { EXCEL_PRICE } from './config.mjs';
import { customExcel } from './custom-excel.mjs';
import { excelCheck } from './excel-check.mjs';
import { excel } from './excel.mjs';
import { FILES } from './files.mjs';
import { home } from './home.mjs';

const parse = html => new JSDOM(html).window.document;
const price = `${EXCEL_PRICE.toLocaleString('ko-KR')}원`;
let check, paid, form;

beforeAll(async () => {
  check = parse(await excelCheck());
  form = await customExcel();
  paid = parse(form);
});

describe('검사 쪽', () => {
  it('파일이 어디로도 안 간다는 말이 고르는 칸 안에 있고, 스크립트가 다른 곳에 묻지 않는다', () => {
    expect(check.querySelector('#drop').textContent).toContain('파일은 어디로도 올라가지 않습니다.');
    const script = [...check.querySelectorAll('script:not([type])')].map(x => x.textContent).join('\n');
    expect(script).toContain('new Worker(');
    expect(script).not.toMatch(/XMLHttpRequest|sendBeacon|WebSocket|importScripts/);
    expect(script.match(/\bfetch\(/g)).toHaveLength(1); // 본보기를 받는 것 하나뿐이다
  });

  it('고를 수 있는 파일과 본보기, 검색에 보일 묻고 답하기', () => {
    expect(check.querySelector('#file').accept.split(',')).toEqual(expect.arrayContaining(['.xlsx', '.xlsm']));
    const sample = /^\/s\/(files\/check-sample\.xlsx)\?v=/.exec(check.querySelector('#try').dataset.file);
    expect(existsSync(new URL(`./assets/${sample[1]}`, import.meta.url))).toBe(true);
    const ld = [...check.querySelectorAll('script[type="application/ld+json"]')].map(x => JSON.parse(x.textContent)).flat();
    const asked = ld.find(x => x['@type'] === 'FAQPage').mainEntity;
    expect(asked.map(x => x.name)).toEqual([...check.querySelectorAll('.faq summary')].map(x => x.textContent.trim()));
  });

  it('고치는 값이 맞춤 제작 쪽과 같다', () => {
    const box = parse(check.querySelector('#fix').innerHTML);
    expect(box.body.textContent).toContain(`${price}부터`);
    expect(box.querySelector('a').getAttribute('href')).toBe('/custom/excel#ask');
    expect(paid.querySelector('#ask')).toBeTruthy();
    expect(paid.querySelector('#fix').textContent).toContain(`이만한 일이면 ${price}입니다`);
    expect(paid.querySelector('#fix a[href="/excel/check"]')).toBeTruthy();
  });
});

describe('검사 쪽으로 오는 길', () => {
  it('첫 화면의 엑셀 목록 아래와 엑셀 쪽마다 있다', () => {
    expect(parse(home()).querySelector('#files a[href="/excel/check"]')).toBeTruthy();
    FILES.forEach(f => expect(parse(excel(f)).querySelector('main a[href="/excel/check"]'), f.name).toBeTruthy());
  });
});

describe('신청 칸', () => {
  const HANDED = '엑셀 파일 검사에서 이런 것이 나왔습니다.\n- 합계 범위에 들지 않은 줄이 있습니다';

  it('검사에서 찾은 것이 미리 적혀 있고, 한 번만 쓴다', () => {
    const p = openPage(form, '/custom/excel', '2026-12-24', { restored: `sessionStorage.setItem('too-liz.say', ${JSON.stringify(HANDED)})` });
    expect(p.$('ask-say').value).toBe(HANDED);
    expect(p.window.sessionStorage.getItem('too-liz.say')).toBeNull();
    expect(p.seen('ask-form')).toBe(true);
  });

  it('검사를 거치지 않았으면 비어 있다', () => {
    expect(openPage(form, '/custom/excel', '2026-12-24').$('ask-say').value).toBe('');
  });

  it('검사에서 오신 분께만 설명을 건너뛰고 신청 칸부터 보인다', async () => {
    const moved = async (restored) => {
      const p = openPage(form, '/custom/excel#ask', '2026-12-24', { restored: `window.moves = []; Element.prototype.scrollIntoView = function () { moves.push(this.id) }; ${restored}` });
      await new Promise(resolve => setTimeout(resolve, 200));
      return Array.from(p.window.moves);
    };
    expect(await moved(`sessionStorage.setItem('too-liz.say', ${JSON.stringify(HANDED)})`)).toEqual(['ask-form']);
    expect(await moved('')).toEqual([]);
  });

  it('너무 길면 적을 수 있는 만큼만 넣는다', () => {
    const p = openPage(form, '/custom/excel', '2026-12-24', { restored: 'sessionStorage.setItem(\'too-liz.say\', \'가\'.repeat(9000))' });
    expect(p.$('ask-say').value).toHaveLength(2000);
  });
});
