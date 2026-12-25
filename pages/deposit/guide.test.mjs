// @vitest-environment node
// 회비와 수강료를 받는 곳을 위한 안내 글 둘: 가는 길이 모두 있는지, 적은 식이 식으로 읽히는지, 보기의 답이 식대로인지, 보낼 글에 바꿀 곳이 바로 표시되는지 본다
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import { parse, show } from '../check/formula.js';
import { BUSINESS, MERGED_PRICE } from '../config.mjs';
import { excelDeposits } from '../excel-deposit.mjs';
import { guide, guidePath } from '../guide.mjs';
import deposits, { ALL, BANK, COUNT, EXACT, FIXED, FOUND, GOT, LIST, LOST, MONTH, REAL, STATE, TWICE } from '../guide/match-bank-deposits-in-excel.mjs';
import dues, { SAYS } from '../guide/unpaid-fee-message.mjs';
import { GUIDES } from '../guides.mjs';
import { reckon } from './desk.js';

const TOOL = '/excel/deposits';
const TWO = [deposits, dues];
const written = text => text.replaceAll('\u00A0', ' ').replaceAll('\u2060', '').trim();
const docs = new Map(); // 주소 → 쪽
beforeAll(async () => {
  GUIDES.forEach(g => docs.set(guidePath(g), new JSDOM(guide(g)).window.document));
  docs.set(TOOL, new JSDOM(await excelDeposits()).window.document);
});
const of = one => docs.get(guidePath(one));

describe('가는 길', () => {
  it.each(TWO.map(x => [x.slug, x]))('%s: 글 안의 길이 모두 닿는다', (_, one) => {
    const links = [...of(one).querySelectorAll('main a[href^="#"], main a[href^="/guide/"], main a[href="/excel/deposits"]')];
    expect(links.length).toBeGreaterThan(5);
    links.forEach((a) => {
      const [path, id] = a.getAttribute('href').split('#');
      const page = path ? docs.get(path) : of(one);
      expect(page, a.outerHTML).toBeTruthy();
      id && expect(page.getElementById(id)?.tagName, a.outerHTML).toBe('H2');
    });
  });

  it('도구와 두 글이 서로 이어진다', () => {
    const goes = (page, to) => page.querySelectorAll(`main a[href^="${to}"]`).length;
    expect([goes(of(deposits), TOOL), goes(of(dues), TOOL)].every(n => n > 1)).toBe(true);
    expect([goes(of(deposits), `${guidePath(dues)}#`), goes(of(dues), `${guidePath(deposits)}#`)].every(n => n > 0)).toBe(true);
    expect([goes(docs.get(TOOL), guidePath(deposits)), goes(docs.get(TOOL), guidePath(dues))].every(n => n > 0)).toBe(true);
  });
});

describe('통장과 명단을 맞추는 식', () => {
  const at = { col: 9, row: 1 };
  const inside = (text, name) => name !== '' && text.includes(name); // "*"&A2&"*"

  it('글에 적힌 것이 여기서 시험한 것과 같고, 모두 식으로 읽힌다', () => {
    const list = [...of(deposits).querySelectorAll('main code')].map(x => written(x.textContent));
    expect(list).toEqual([GOT, STATE, COUNT, EXACT, TWICE, MONTH, REAL, FIXED, ALL, FOUND, LOST]);
    list.forEach(x => expect(show(parse(x.slice(1), at.row, at.col), at.row, at.col)).toBe(x));
  });

  it('보기의 답이 식대로다. 김산 님은 내지 않았는데 더해진다', () => {
    LIST.forEach(([name, , other, got]) => expect(BANK.reduce((sum, [who, won]) => sum + (inside(who, name) ? won : 0) + (inside(who, other) ? won : 0), 0), name).toBe(got));
    BANK.forEach(([who, , count]) => expect(LIST.flatMap(([name, , other]) => [name, other]).filter(x => inside(who, x)).length, who).toBe(count));
    expect(LIST.filter(x => x[3] !== x[4]).map(x => x[0])).toEqual(['김산']);
    const rows = [...of(deposits).querySelectorAll('.table')].find(x => x.textContent.includes('최모름')).querySelectorAll('tbody tr');
    expect([...rows].map(tr => [...tr.cells].map(td => written(td.textContent)))).toEqual(BANK.map(([who, won, count, why]) => [who, won.toLocaleString('ko-KR'), String(count), why]));
  });

  it('같은 보기를 도구에 넣으면 정말로 낸 돈만 더해진다', () => {
    const sheet = (id, name, rows) => ({ id, name: `${name}.xlsx`, sheets: [{ name, state: 'visible', rows }] });
    const now = reckon({
      files: [
        sheet(1, '통장', [['날짜', '보낸 분', '입금금액', '출금금액', '잔액'], ...BANK.map(([who, won], i) => [`2026-12-0${i + 1}`, who, won, '', 1000000 + won * i])]),
        sheet(2, '명단', [['이름', '받을 금액', '입금자 이름'], ...LIST.map(([name, due, other]) => [name, due, other])]),
      ],
    });
    expect(now.people.map((x, p) => [x.name, now.sums[p].got])).toEqual(LIST.map(x => [x[0], x[4]]));
    expect(now.asks.map(x => now.deposits[x.list[0]].name)).toEqual(['최모름']);
  });

  it('그림의 크기와 비율이 같다', () => {
    const img = of(deposits).querySelector('.probe img');
    const [width, height] = ['width', 'height'].map(x => Number(img.getAttribute(x)));
    const bytes = readFileSync(new URL('../assets/img/xl-found-deposits.webp', import.meta.url));
    const bits = bytes.readUInt32LE(bytes.indexOf(Buffer.from('VP8L')) + 9);
    expect([((bits & 0x3FFF) + 1) / width, (((bits >> 14) & 0x3FFF) + 1) / height]).toEqual([2, 2]);
  });
});

describe('입금을 부탁하는 글', () => {
  it('글마다 복사 단추가 있고, 바꿀 곳의 표시가 글자로 남지 않는다', () => {
    const list = [...of(dues).querySelectorAll('.says li')];
    expect(list.map(x => x.querySelector('b').textContent).sort()).toEqual(Object.values(SAYS).map(x => x[0]).sort());
    list.forEach((li) => {
      expect([li.querySelectorAll('p').length, li.querySelectorAll('button[data-copy]').length]).toEqual([1, 1]);
      expect(li.textContent).not.toMatch(/\[\[|\]\]|undefined/);
    });
    expect(list[0].querySelector('mark').textContent).toBe('[보기태권도장]');
  });

  it('안 냈다고 하지 않는다. 계좌와 전화는 지어낸 것이다', () => {
    Object.values(SAYS).forEach(([name, text]) => {
      expect(text, name).not.toMatch(/안 ?내|미납|연체|독촉|내지 않으/);
      (text.match(/\d[\d-]{7,}/g) ?? []).forEach(x => expect(['000-000-000000', '02-123-4567']).toContain(x));
      expect(text, name).not.toMatch(/https?:|\.com/);
    });
  });

  it('이름 뒤에 전화 끝자리를 붙여 달라고 한 대로 보내면 도구가 그분의 것으로 안다', () => {
    const said = /'(김보기\d{4})'/.exec(SAYS.same[1])[1];
    const now = reckon({
      files: [
        { id: 1, name: '통장.xlsx', sheets: [{ name: '통장', state: 'visible', rows: [['거래일시', '내용', '입금금액', '출금금액', '잔액'], ['2026-12-03', said, 50000, '', 50000]] }] },
        { id: 2, name: '명단.xlsx', sheets: [{ name: '명단', state: 'visible', rows: [['이름', '회비', '전화'], ['김보기', 50000, '010-0000-0099'], ['김보기', 50000, '010-0000-0012']] }] },
      ],
    });
    expect(now.sums.map(x => x.got)).toEqual([0, 50000]);
  });
});

describe('적은 말', () => {
  it('값은 한곳에서 온다', () => {
    BUSINESS && TWO.forEach(one => expect(written(of(one).querySelector('main').textContent)).toContain(`${MERGED_PRICE.toLocaleString('ko-KR')}원부터`));
  });

  it('찾아보지 않은 것을 아는 것처럼 적지 않는다', () => {
    [...TWO.map(of), docs.get(TOOL)].forEach((page) => {
      const main = page.querySelector('main').cloneNode(true);
      main.querySelectorAll('style, script').forEach(x => x.remove());
      expect(main.textContent).not.toMatch(/가장 (?:흔|많)|100%|완벽|유일|절대|법적 효력|처벌됩니다/);
    });
  });
});
