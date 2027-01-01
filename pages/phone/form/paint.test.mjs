import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { paper } from '../core/paper.js';
import expense from '../forms/expense-report.js';
import quote from '../forms/quote.js';
import receipt from '../forms/delivery-receipt.js';
import rice from '../forms/rice-cake.js';
import work from '../forms/work-report.js';
import { read } from './check.js';
import { clean } from './doc.js';
import { plan } from './paint.js';
import { tiny } from './tiny.mjs';

const samples = Object.fromEntries(await Promise.all(readdirSync(new URL('./samples/', import.meta.url)).map(async file => [file.slice(0, -3), (await import(`./samples/${file}`)).default])));
const K = 1654 / 210; // 1mm 가 몇 점인지
const LEAST = 6.5 * 25.4 / 72 * K; // 가장 작은 글자

// 그려 보고 장마다 쓴 글, 부른 일, 칸에 다 들어가지 않은 글을 돌려준다. values 를 주지 않으면 예시로 그린다
function draw(def, values) {
  const form = read(def);
  const done = [];
  const calls = ['save', 'restore', 'translate', 'scale', 'beginPath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'stroke', 'arc', 'ellipse', 'drawImage'];
  const ctx = { ...fakeCanvas(), ...Object.fromEntries(calls.map(name => [name, (...args) => done.push([name, ...args])])) };
  const tight = [];
  const brush = paper(ctx, form.paper.w * K, form.paper);
  const pages = plan(brush, form, clean(form, values ?? form.example), { get: () => ({ width: 360, height: 480 }) }, text => tight.push(text));
  const links = [];
  const drawn = pages.map((page) => {
    const from = ctx.drawn.length;
    page();
    links.push(brush.links.splice(0));
    return ctx.drawn.slice(from).filter(({ max }) => max !== undefined); // 도장의 글자는 빼고
  });
  return { pages: drawn, words: drawn.map(page => page.map(({ str }) => str)), done, tight, links };
}
const one = (el, fields = [{ name: '글', type: 'text', max: 200 }], values = {}) => draw(tiny(fields, [el]), values);
const example = (def, more) => ({ ...read(def).example, ...more });

describe('양식마다', () => {
  // [정의, 빈 종이가 몇 장, 예시가 몇 장]
  const forms = [[expense, 1, 2], [rice, 1, 1], [work, 1, 2], ...Object.values(samples).map(def => [def, 1, 1])];
  it.each(forms.map(row => [row[0].name, ...row]))('%s: 장 수가 맞고, 글이 줄거나 넘치지 않고 칸에 들어간다', (_, def, blank, full) => {
    for (const [values, count] of [[{}, blank], [undefined, full]]) {
      const { pages, tight } = draw(def, values);
      expect(pages).toHaveLength(count);
      expect(tight).toEqual([]);
      for (const { str, width, max, size } of pages.flat()) {
        expect(width, str).toBeLessThanOrEqual(max + 0.01);
        expect(size, str).toBeGreaterThanOrEqual(LEAST - 0.01);
      }
    }
  });

  it('떡집 주문서의 합계는 301,000원이다', () => {
    expect(draw(rice).words[0]).toEqual(expect.arrayContaining(['301,000원', '100,000원', '201,000원', '□ 찾아가심\u00A0\u00A0\u00A0 ■ 배달']));
  });

  it('작업확인서: 부가세를 고르는 대로 나온다', () => {
    const words = more => draw(work, example(work, more)).words[0];
    expect(words()).toEqual(expect.arrayContaining(['350,000원', '250,000원', '일금 삼십오만원정', '1 / 2']));
    expect(words({ '부가세 방식': '별도' })).toEqual(expect.arrayContaining(['35,000', '385,000원', '285,000원']));
    expect(words({ '부가세 방식': '포함', '받은 돈': 400000 })).toEqual(expect.arrayContaining(['318,182', '31,818', '350,000원', '더 받은 돈 50,000원']));
  });

  it('작업확인서: 금액을 적지 않으면 돈이 하나도 나오지 않고, 사진이 없으면 한 장이다', () => {
    const { words } = draw(work, example(work, { '금액 칸': '없음', '작업 전 사진': [], '작업 후 사진': [] }));
    expect(words).toHaveLength(1);
    expect(words[0]).toContain('벽걸이 에어컨 떼어 내기');
    expect(words[0].filter(word => /\d,\d{3}|합계|단가|계좌/.test(word))).toEqual([]);
  });

  it('작업확인서: 줄이 많으면 이어지는 장에 빠짐없이, 겹치지 않게 나온다', () => {
    const names = Array.from({ length: 45 }, (_, i) => `작업 ${i + 1}번째`);
    const { words } = draw(work, example(work, { 작업: names.map(내용 => ({ 내용, 수량: 1, 단가: 1000 })) }));
    expect(words.map(page => page.filter(word => names.includes(word)).length)).toEqual([10, 29, 6, 0]);
    expect(words.flat().filter(word => names.includes(word))).toEqual(names);
    expect(words.map(page => page.includes('작업 내용이 다음 장에 이어집니다'))).toEqual([true, false, false, false]);
  });

  it('합계를 마지막 장에만 둘 수 있다', () => {
    const lines = { lines: '떡', at: [0, 0], cols: [[90, '이름', '{이름}']], row: 8, count: 2 };
    const sum = { text: '모두 {떡.수량}', at: [0, 90, 90, 10], when: { 이어짐: false } };
    const cols = [{ name: '이름', type: 'text' }, { name: '수량', type: 'number' }];
    const def = tiny([{ name: '떡', type: 'rows', cols }], [], { pages: [{ draw: [lines, sum] }, { again: '떡', draw: [lines, sum] }] });
    const where = n => draw(def, { 떡: Array.from({ length: n }, (_, i) => ({ 이름: `떡${i}`, 수량: 1 })) }).words.map(page => page.includes(`모두 ${n}`));
    expect([where(2), where(3), where(5)]).toEqual([[true], [false, true], [false, false, true]]);
  });

  it('두 벌: 한 종이에 위아래로 그리고, 색과 보관용 이름을 바꾼다', () => {
    const { pages: [page], done } = draw(samples.invoice);
    expect(page.filter(({ str }) => str.includes('보관용')).map(({ str }) => str)).toEqual(['(공급받는자 보관용)', '(공급자 보관용)']);
    expect(new Set(page.filter(({ str }) => str === '품명').map(({ color }) => color)).size).toBe(2);
    expect(done.filter(([name, , y]) => name === 'translate' && y === Math.round(148.5 * K))).toHaveLength(1);
  });

  it('두 벌: 종이를 따로 쓰면 벌마다 한 장씩 나온다', () => {
    const def = tiny([{ name: '글', type: 'text' }], [{ text: '{보관용}', at: [0, 0, 90, 10] }], { copies: { names: ['고객 보관용', '업체 보관용'] } });
    expect(draw(def).words).toEqual([['고객 보관용'], ['업체 보관용']]);
  });

  it('두 벌: 누르면 열리는 자리도 벌마다 제자리에 온다', () => {
    const def = tiny([{ name: '글', type: 'text' }], [{ text: '누리집', at: [0, 20, 90, 10], link: 'https://too-liz.com/' }], { copies: { names: ['위', '아래'], down: 148.5 } });
    expect(draw(def).links.map(page => page.map(([, y,, h, url]) => [y, h, url]))).toEqual([[[20, 10, 'https://too-liz.com/?from=doc'], [168.5, 10, 'https://too-liz.com/?from=doc']]]);
  });

  it.each([['expense-report', expense], ['work-report', work], ['quote', quote], ['delivery-receipt', receipt]])('%s: 맨 아랫줄을 누르면 그 서류를 만드는 쪽이 열리고, 숨기면 없다', (name, def) => {
    const shown = draw(def).links;
    expect(shown.flat().length).toBeGreaterThan(0);
    for (const [x, y, w, h, url] of shown.flat()) {
      expect(url).toBe(`https://too-liz.com/phone/${name}?from=doc`);
      expect(x > 0 && x + w < 210 && y > 275 && y + h < 297 && h >= 10 && w > 30).toBe(true);
    }
    expect(draw(def, example(def, { '맨 아랫줄': '숨기기' })).links.flat()).toEqual([]);
  });
});

describe('글 쓰기', () => {
  it('두 벌: 벌마다 다른 표를 그릴 수 있다', () => {
    const table = (name, cols, count) => ({ lines: '떡', at: [0, 0], cols, row: 8, count, when: { 보관용: name } });
    const def = tiny([{ name: '떡', type: 'rows', cols: [{ name: '이름', type: 'text' }, { name: '값', type: 'money' }] }], [], {
      copies: { names: ['손님', '가게'] },
      pages: [{ again: '떡', draw: [table('손님', [[60, '이름', '{이름}']], 3), table('가게', [[60, '이름', '{이름}'], [30, '값', '{값}']], 2)] }],
    });
    expect(draw(def, { 떡: ['쑥떡', '절편', '꿀떡'].map(이름 => ({ 이름, 값: 500 })) }).words).toEqual([['쑥떡', '절편', '꿀떡'], ['쑥떡', '500', '절편', '500'], ['꿀떡', '500']]);
  });

  it('긴 글은 줄을 바꾸고 줄이고, 그래도 넘치면 끝을 줄이고 알린다', () => {
    const long = '방수 시트를 걷고 바탕을 말린 다음 새 시트를 겹쳐 붙였습니다 '.repeat(3).trim();
    const roomy = one({ text: '{글}', at: [0, 0, 60, 40] }, undefined, { 글: long });
    expect(roomy.words[0].join(' ')).toBe(long);
    expect(roomy.tight).toEqual([]);
    const narrow = one({ text: '{글}', at: [0, 0, 30, 8] }, undefined, { 글: long });
    expect(narrow.words[0][narrow.words[0].length - 1]).toMatch(/…$/);
    expect(narrow.tight).toEqual([long]);
  });

  it('숫자와 날짜는 줄을 바꾸느라 가운데가 잘리지 않는다', () => {
    const { words, tight } = one({ text: '{돈:#원}', at: [0, 0, 26, 20] }, [{ name: '돈', type: 'money' }], { 돈: 1234567890 });
    expect(words[0]).toEqual(['1,234,567,890원']);
    expect(tight).toEqual([]);
  });

  it('띄어쓰기를 여러 번 한 만큼 띄운다', () => {
    expect(one({ text: '합     계', at: [0, 0, 40, 8] }).words[0]).toEqual(['합\u00A0\u00A0\u00A0\u00A0 계']);
  });

  it('spread: 첫 글자와 끝 글자가 칸의 양쪽 끝에 닿는다', () => {
    const [page] = one({ text: '견적서', at: [10, 0, 100, 20], size: 20, align: 'spread', pad: 0 }).pages;
    const [first, middle, last] = page;
    expect(first.x - first.width / 2).toBeCloseTo(10 * K);
    expect(middle.x).toBeCloseTo(60 * K);
    expect(last.x + last.width / 2).toBeCloseTo(110 * K);
  });

  it('spread: 영어와 숫자, 띄어쓰기가 섞여도 글자를 누르지 않고 같은 사이로 벌린다', () => {
    const [page] = one({ text: 'AS 확인서 (갑)', at: [10, 0, 100, 20], size: 20, align: 'spread', pad: 0 }).pages;
    const spots = page.map(({ x, max }) => [x - max / 2, x + max / 2]);
    const gaps = spots.slice(1).map(([left], i) => left - spots[i][1]);
    page.filter(({ str }) => str).forEach(({ str, width, max }) => expect(width, str).toBeCloseTo(max)); // 띄어쓰기는 빈 글로 온다
    gaps.forEach(gap => expect(gap).toBeCloseTo(gaps[0]));
    expect([spots[0][0], spots[spots.length - 1][1]].map(x => Math.round(x / K))).toEqual([10, 110]);
  });

  it('위나 아래에 붙여 쓰는 글도 칸을 넘지 않는다', () => {
    const long = '냉매가 새는 곳을 찾아 배관을 바꾸고 다시 채웠습니다 '.repeat(4).trim();
    for (const valign of ['top', 'bottom', 'middle']) {
      const { pages: [page], tight } = one({ text: '{글}', at: [10, 20, 60, 24], line: '#000000', valign }, undefined, { 글: long });
      const ends = page.flatMap(({ y, size }) => [y - size * 0.36 - size / 2, y - size * 0.36 + size / 2]); // 글자의 위와 아래
      expect(tight).toEqual([]);
      expect(Math.min(...ends) / K, valign).toBeGreaterThan(20.4);
      expect(Math.max(...ends) / K, valign).toBeLessThan(43.6);
    }
  });

  it('split: 한 칸에 한 글자씩, 숫자는 오른쪽부터 채운다', () => {
    const [page] = one({ text: '{돈:0}', at: [0, 0, 100, 10], split: 10, align: 'right' }, [{ name: '돈', type: 'money' }], { 돈: 4050 }).pages;
    expect(page.map(({ str, x }) => [str, Math.round(x / K)])).toEqual([['4', 65], ['0', 75], ['5', 85], ['0', 95]]);
  });

  it('ring: 고른 말에만 동그라미를 친다', () => {
    const pick = [{ name: '방법', type: 'pick', options: ['영수', '청구'] }];
    const rings = 방법 => one({ text: '청구', at: [0, 0, 20, 8], ring: { 방법: '청구' } }, pick, { 방법 }).done.filter(([name]) => name === 'ellipse').length;
    expect([rings('청구'), rings('영수'), rings('')]).toEqual([1, 0, 0]);
  });
});

describe('그림', () => {
  const photos = (n, more) => {
    const { done } = one({ image: '사진', at: [10, 10, 100, 60], ...more }, [{ name: '사진', type: 'photo' }], { 사진: Array.from({ length: n }, () => 'data:image/png;base64,AAAA') });
    return done.filter(([name]) => name === 'drawImage').map(([,, ...box]) => box.map(v => Math.round(v / K)));
  };

  it('비율을 지켜 칸 안에 크게 놓는다', () => {
    expect(photos(0)).toEqual([]);
    expect(photos(1)).toEqual([[38, 10, 45, 60]]);
    expect(photos(1, { align: 'left' })).toEqual([[10, 10, 45, 60]]);
    expect(photos(2).map(([x, y, w, h]) => [x > 10, y, w, h])).toEqual([[true, 10, 45, 60], [true, 10, 45, 60]]);
    expect(photos(2, { nth: 2 })).toHaveLength(1);
    expect(photos(1, { nth: 2 })).toEqual([]);
  });

  it('each: 줄마다 든 사진을 장에 나눠 놓고, 위에 그 줄의 글을 적는다. 마지막 장에 한 장만 남아도 크기가 같다', () => {
    const def = tiny([{ name: '지출', type: 'rows', max: 9, cols: [{ name: '영수증', type: 'photo', max: 2 }, { name: '쓴 곳', type: 'text' }, { name: '금액', type: 'money' }] }], [], {
      pages: [
        { draw: [{ lines: '지출', at: [10, 10], cols: [[40, '쓴 곳', '{쓴 곳}'], [30, '영수증', '{영수증}']], row: 8, count: 9 }] },
        { again: '지출.영수증', draw: [{ image: '지출.영수증', at: [10, 10, 190, 270], each: 4, text: '{#}. {쓴 곳} {금액:#원}' }] },
      ],
    });
    const line = (곳, 금액, n) => ({ '쓴 곳': 곳, 금액, '영수증': Array.from({ length: n }, () => 'data:image/png;base64,AAAA') });
    const { words, done } = draw(def, { 지출: [line('가', 1000, 1), line('나', 2000, 0), line('다', 3000, 2), line('라', 4000, 2)] });
    expect(words).toEqual([['가', '1장', '나', '다', '2장', '라', '2장'], ['1. 가 1,000원', '3. 다 3,000원', '3. 다 3,000원', '4. 라 4,000원'], ['4. 라 4,000원']]);
    const spots = done.filter(([name]) => name === 'drawImage').map(([,, ...box]) => box.map(v => Math.round(v / K)));
    expect(spots).toHaveLength(5);
    expect(new Set(spots.map(([,, w, h]) => `${w} ${h}`)).size).toBe(1);
    expect(spots[4]).toEqual(spots[0]);
    expect(spots[0].slice(0, 2)).toEqual([10, 17]); // 글의 높이 7mm 아래
  });

  it('서명은 비율을 지켜 칸 안에 넣는다. 점 하나만 찍어도 멈추지 않는다', () => {
    const lines = strokes => one({ image: '서명', at: [10, 10, 60, 20] }, [{ name: '서명', type: 'sign' }], { 서명: { w: 300, strokes, at: '2026-12-22T10:00' } }).done.filter(([name]) => ['moveTo', 'lineTo'].includes(name)).map(([, ...spot]) => spot.map(v => Number((v / K).toFixed(3))));
    for (const [x, y] of lines([[0, 0, 100, 200, 300, 50], [20, 20, 280, 190]])) {
      expect(x).toBeGreaterThanOrEqual(10);
      expect(x).toBeLessThanOrEqual(70);
      expect(y).toBeGreaterThanOrEqual(10);
      expect(y).toBeLessThanOrEqual(30);
    }
    const [dot] = lines([[50, 50]]);
    expect(dot).toEqual([40, 20]);
  });
});
