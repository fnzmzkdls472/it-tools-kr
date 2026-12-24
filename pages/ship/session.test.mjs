// @vitest-environment node
// 파일 하나를 읽어 표를 찾고, 받은 파일에 송장번호를 적어 돌려주는 일. 새 엑셀, 옛 엑셀, CSV, 웹 화면을 모두 넣어 본다
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { make, open } from '../check/make.mjs';
import { join, read } from '../mask/try.mjs';
import { openOle } from '../office/ole.js';
import { xls } from '../office/xls-write.js';
import { readXls } from '../office/xls.js';
import { read as letters, toKorean } from '../rescue/letters.js';
import { session } from './session.js';

const HEAD = ['주문번호', '받는 분', '연락처', '주소', '상품명', '수량', '송장번호'];
const HONG = ['20261224001', '홍길동', '010-0000-1111', '서울특별시 중구 세종대로 110', '감귤 5kg', 1, ''];
const LEE = ['20261224002', '이두리', '010-0000-2222', '부산 연제구 중앙대로 1001', '배 3kg', 2, ''];
const utf8 = text => new TextEncoder().encode(text);
const lines = rows => rows.map(x => x.join(',')).join('\r\n');
const shut = async (...x) => (await session(...x)).info.shut;
const old = name => new Uint8Array(readFileSync(new URL(`../office/samples/${name}`, import.meta.url)));
const PLAN = { sheet: 0, cells: [[1, 6, '568012340001'], [2, 6, '568012340002']] };

describe('어떤 파일이든 같은 표가 된다', () => {
  it('새 엑셀: 날짜는 글로, 글이 든 줄의 자리는 그대로', async () => {
    const bytes = make({ 안내: { rows: [['읽어 보세요']] }, 주문: { rows: [['12월 주문'], [], HEAD, HONG, LEE], cells: { H3: '주문일', H4: { v: 46380, s: 1 }, H5: { v: 46380.5, s: 1 }, I4: true } } }, { styles: ['yyyy-mm-dd'] });
    const { info } = await session(bytes, { name: '주문.xlsx' });
    expect([info.type, info.locked, info.csv]).toEqual(['xlsx', false, undefined]);
    const [table] = info.tables;
    expect([info.tables.length, table.sheet, table.name, table.head, table.role]).toEqual([1, 1, '주문', 2, 'orders']);
    expect(table.rows.map(x => [x.at, x.cells[1], x.cells[5], x.cells[7]])).toEqual([[3, '홍길동', 1, '2026-12-24'], [4, '이두리', 2, '2026-12-24 12:00']]);
    expect(table.rows[0].cells[8]).toBe('TRUE');
  });

  it('옛 엑셀, CSV 두 가지 방식, 엑셀이라고 적힌 웹 화면', async () => {
    const rows = [HEAD, HONG, LEE];
    const html = `<html><head><meta charset="utf-8"></head><body><table>${rows.map(x => `<tr>${x.map(y => `<td>${y}</td>`).join('')}</tr>`).join('')}</table></body></html>`;
    const list = [['주문.xls', xls([{ name: '주문', rows }])], ['주문.csv', utf8(`\uFEFF${lines(rows)}`)], ['주문.csv', toKorean(lines(rows)).bytes], ['주문.xls', utf8(html)]];
    const got = await Promise.all(list.map(([name, bytes]) => session(bytes, { name })));
    expect(got.map(x => x.info.type)).toEqual(['xls', 'csv', 'csv', 'xls']);
    expect(got[1].info.csv).toEqual({ code: 'utf-8', bom: true, sign: ',' });
    expect(got[2].info.csv).toMatchObject({ code: 'cp949', bom: false });
    got.forEach(({ info: { tables: [table] } }) => {
      expect([table.head, table.role, table.columns.map(x => x.what)]).toEqual([0, 'orders', ['order', 'name', 'phone', 'addr', 'item', 'qty', 'track']]);
      expect(table.rows.map(x => [String(x.cells[0]), x.cells[1], x.cells[2]])).toEqual([['20261224001', '홍길동', '010-0000-1111'], ['20261224002', '이두리', '010-0000-2222']]);
    });
  });
});

describe('비밀번호', () => {
  it('없으면 묻고, 틀리면 틀렸다고 하고, 맞으면 연다', async () => {
    for (const [bytes, name] of [[open('orders-smart.xlsx'), 'a.xlsx'], [old('locked.xlsx'), 'b.xlsx'], [old('locked.xls'), 'c.xls']]) {
      expect(await shut(bytes, { name }), name).toBe('password');
      expect(await shut(bytes, { name, password: '9999' }), name).toBe('wrong');
      expect((await session(bytes, { name, password: '1234' })).info.tables.length, name).toBeGreaterThan(0);
    }
    expect((await session(open('orders-smart.xlsx'), { password: '1234' })).info).toMatchObject({ type: 'xlsx', locked: true });
  });

  it('잠긴 파일에 번호를 적으면 잠기지 않은 엑셀이 된다', async () => {
    const one = await session(open('orders-smart.xlsx'), { password: '1234' });
    const [table] = one.info.tables;
    const track = table.columns.find(x => x.what === 'track').i;
    const made = await one.make({ sheet: table.sheet, cells: [[table.rows[0].at, track, '568012340001']] });
    expect(made.kept).toBe(true);
    const again = await session(join(made.parts), {});
    expect([again.info.locked, again.info.tables[0].rows[0].cells[track]]).toEqual([false, '568012340001']);
    expect(again.info.tables[0].rows.slice(1)).toEqual(table.rows.slice(1));
  });
});

describe('번호를 적어 돌려주기', () => {
  const rows = [HEAD, HONG, LEE];

  it('새 엑셀은 적은 칸만 바뀐다', async () => {
    const { value } = await read(join((await (await session(make({ 주문: { rows } }))).make(PLAN)).parts));
    expect(['G1', 'G2', 'G3', 'F3', 'A2'].map(x => value(x))).toEqual(['송장번호', '568012340001', '568012340002', 2, '20261224001']);
  });

  it('옛 엑셀은 모든 줄을 다시 적는다', async () => {
    const one = await session(xls([{ name: '주문', rows }]), { name: '주문.xls' });
    const [{ name, rows: got }] = readXls(openOle(join((await one.make(PLAN)).parts))).sheets;
    expect([name, got]).toEqual(['주문', [HEAD, [...HONG.slice(0, 6), '568012340001'], [...LEE.slice(0, 6), '568012340002']]]);
  });

  it('CSV는 받은 방식대로 적고, 새 칸은 끝에 붙인다', async () => {
    const short = rows.map(x => x.slice(0, 6));
    const one = await session(toKorean(lines(short)).bytes, { name: '주문.csv' });
    const made = await one.make({ sheet: 0, cells: [[0, 6, '송장번호'], ...PLAN.cells] });
    const { text, code } = letters(join(made.parts));
    expect([code, text]).toEqual(['cp949', `${lines([HEAD, [...HONG.slice(0, 6), '568012340001'], [...LEE.slice(0, 6), '568012340002']])}\r\n`]);
  });
});

describe('읽지 못하는 파일', () => {
  it('까닭을 알려 준다', async () => {
    const page = '<!DOCTYPE html><html><body><form>로그인 <input type="password"></form></body></html>';
    expect(await shut(new Uint8Array(0))).toBe('empty');
    expect(await shut(new Uint8Array(4096))).toBe('zeros');
    expect(await shut(utf8(page), { name: '주문.xls' })).toBe('page');
    expect(await shut(utf8('{"code":401,"message":"로그인이 필요합니다"}'), { name: '주문.xls' })).toBe('json');
    expect(await shut(make({ 빈: { rows: [] } }))).toBe('blank');
    expect(await shut(old('plain.xls').subarray(0, 900), { name: '주문.xls' })).toBe('xls');
    expect(await shut(Uint8Array.from([0x89, 0x50, 0x4E, 0x47, 13, 10, 26, 10, ...Array.from({ length: 200 }, () => 1)]), { name: '사진.png' })).toBe('picture');
  });

  it('6만 줄이 넘으면 자르지 않고 나누어 달라고 한다. 빈 줄은 세지 않는다', async () => {
    const many = n => utf8([HEAD.join(','), ...Array.from({ length: n }, (_, i) => `${i},홍길동,01000001111,서울 중구 세종대로 110,귤,1,`)].join('\n'));
    expect(await shut(many(60001), { name: '주문.csv' })).toBe('long');
    const blank = utf8(`${lines([HEAD, HONG])}\r\n${',,,,,,\r\n'.repeat(61000)}`);
    expect((await session(blank, { name: '주문.csv' })).info.tables[0].rows).toHaveLength(1);
  });
});
