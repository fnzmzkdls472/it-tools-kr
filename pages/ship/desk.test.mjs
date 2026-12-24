// @vitest-environment node
// 넣은 파일과 정한 것에서 화면에 보일 것이 모두 나오는지. 본보기 네 파일을 실제로 읽는다
import { beforeAll, describe, expect, it } from 'vitest';
import { open } from '../check/make.mjs';
import { cellsOf, reckon, roleOf, sheetOf, tableOf, typed, uploadRows } from './desk.js';
import { basicForm, formOf } from './form.js';
import { session } from './session.js';
import { smartForm } from './upload.js';

const DAY = { today: '2026-12-24' };
const all = {};
const files = (...names) => names.map((name, i) => ({ id: i + 1, picks: {}, ...all[name] }));
beforeAll(async () => {
  for (const [key, file, password] of [['smart', 'orders-smart.xlsx', '1234'], ['coupang', 'orders-coupang.xlsx'], ['form', 'courier-form.xlsx'], ['result', 'courier-result.xlsx']]) {
    all[key] = { name: file, info: (await session(open(file), { name: file, password })).info };
  }
});

describe('본보기 네 파일', () => {
  it('무슨 파일인지 저절로 안다', () => {
    expect(Object.values(all).map(roleOf)).toEqual(['orders', 'orders', 'form', 'tracks']);
    expect(roleOf({ ...all.form, role: 'none' })).toBe('none');
    expect(sheetOf({ info: { shut: 'password' } })).toBeUndefined();
  });

  it('주문과 양식을 넣으면 취소를 빼고, 묶고, 채운다', () => {
    const list = files('smart', 'coupang', 'form');
    const form = formOf(tableOf(list[2]), typed(list[2]));
    const now = reckon({ files: list, form }, DAY);
    expect([now.live.length, now.aside.map(x => x.aside), now.boxes.length]).toEqual([10, ['cancel'], 8]);
    expect(now.rows).toHaveLength(form.above.length + 8);
    expect(now.rows.slice(form.above.length).every(x => x.length === form.columns.length)).toBe(true);
    expect(now.missing).toEqual([]);
    expect(form.columns.find(x => x.name.includes('보내는') && x.source === 'fixed').value).toBe('귤밭상회');
    expect(now.doubts.map(x => [x.kind, x.list.map(y => y[0])])).toEqual([['phone', ['정다섯']], ['address', ['강여섯']], ['far', ['최네모']], ['picture', ['최네모']]]);
    expect(now.packing.reduce((n, x) => n + x.qty, 0)).toBe(now.live.reduce((n, x) => n + x.qty, 0));
    expect([now.got, now.tracks]).toEqual([undefined, []]);
  });

  it('빼 둔 주문을 다시 넣고, 묶지 않게 할 수 있다', () => {
    const list = files('smart', 'coupang');
    const { aside } = reckon({ files: list, form: basicForm() }, DAY);
    const now = reckon({ files: list, form: { ...basicForm(), together: false }, back: new Set([aside[0].key]) }, DAY);
    expect([now.live.length, now.boxes.length]).toEqual([11, 11]);
    expect(reckon({ files: list }, DAY)).toMatchObject({ rows: undefined, missing: [] });
  });

  it('송장 파일을 넣으면 번호를 붙이고, 헷갈리는 한 분은 묻는다', () => {
    const list = files('smart', 'coupang', 'result');
    const now = reckon({ files: list }, DAY);
    const { got, live } = now;
    expect([got.numbers.filter(Boolean).length, got.asks.length, got.left.map(i => live[i].name), got.lonely.map(t => now.tracks[t].name)]).toEqual([8, 1, ['임아홉'], ['조어제']]);
    const [{ t, who: [p] }] = got.asks;
    expect(got.people[p].name).toBe('정다섯');
    const after = reckon({ files: list, answers: { [now.tracks[t].key]: got.people[p].id } }, DAY);
    expect([after.got.numbers.filter(Boolean).length, after.got.asks]).toEqual([9, []]);
    const left = got.left[0];
    expect(reckon({ files: list, fixed: { [live[left].key]: '568012349999' } }, DAY).got.numbers[left]).toBe('568012349999');
    expect(now.orders.map(x => [x.smart, x.lines.length])).toEqual([[true, 6], [false, 4]]);
  });

  it('받은 파일의 제 칸에 적을 것과, 한꺼번에 올리는 파일을 만든다', () => {
    const now = reckon({ files: files('smart', 'coupang', 'result'), courier: 'CJ대한통운' }, DAY);
    now.orders.forEach((order) => {
      const { columns, head, rows } = order.table;
      const [track, by] = ['track', 'courier'].map(what => columns.find(x => x.what === what).i);
      const cells = cellsOf(order, now);
      expect(cells.filter(x => x[1] === track).map(([at, , text]) => [at, text])).toEqual(order.done.map(i => [now.live[i].at, now.got.numbers[i]]));
      expect(new Set(cells.filter(x => x[1] === by).map(x => x[2]))).toEqual(new Set(['CJ대한통운']));
      expect(cells.every(([at]) => at > head && rows.some(x => x.at === at))).toBe(true);
    });
    const { form, rows } = uploadRows(now.orders[0], now);
    expect([form, rows.length, rows[1][1], rows[1][2]]).toEqual([smartForm(), now.orders[0].done.length + 1, '택배,등기,소포', 'CJ대한통운']);
    expect(rows.slice(1).map(x => [x[0], x[3]])).toEqual(now.orders[0].done.map(i => [now.live[i].no, now.got.numbers[i]]));
  });
});

describe('드문 파일', () => {
  const HEAD = ['주문번호', '받는 분', '연락처', '주소', '상품명'];
  const row = (no, name) => [no, name, '010-0000-1111', `서울 중구 세종대로 ${no}`, '귤'];
  const csv = async (rows, name = '자사몰.csv') => ({ name, info: (await session(new TextEncoder().encode(rows.map(x => x.join(',')).join('\n')), { name })).info });
  const numbered = (...list) => csv([['운송장번호', '받는분', '주소', '고객주문번호'], ...list], '송장.csv');

  it('송장번호 칸이 없는 주문에는 끝에 택배사와 송장번호 칸을 늘린다', async () => {
    const list = [await csv([HEAD, row('1001', '홍길동'), row('1002', '이두리')]), await numbered(['568012340002', '이두리', '', '1002'])].map((x, id) => ({ id, picks: {}, ...x }));
    const now = reckon({ files: list, courier: '한진택배' }, DAY);
    expect(cellsOf(now.orders[0], now)).toEqual([[0, 5, '택배사'], [0, 6, '송장번호'], [2, 5, '한진택배'], [2, 6, '568012340002']]);
    const bare = reckon({ files: list }, DAY);
    expect(cellsOf(bare.orders[0], bare)).toEqual([[0, 5, '송장번호'], [2, 5, '568012340002']]);
  });

  it('번호를 고르지 않은 분은 찾지 못한 분으로 치지 않는다', async () => {
    const list = [await csv([HEAD, row('1', '홍길동'), row('2', '이두리')]), await csv([['운송장번호', '수하인명', '수하인주소'], ['568012340001', '홍길동', '서울 중구 태평로1가'], ['568012340002', '홍길동', '서울 중구 태평로1가']], '송장.csv')].map((x, id) => ({ id, picks: {}, ...x }));
    list[0].info.tables[0].rows[0].cells[3] = '서울 중구 세종대로 110 (태평로1가)';
    const { got, live } = reckon({ files: list }, DAY);
    expect([got.numbers, got.many.map(x => x.guessed), got.left.map(i => live[i].name)]).toEqual([['', ''], [true], ['이두리']]);
  });

  it('사람이 고른 칸과 시트를 따른다', async () => {
    const odd = { id: 1, picks: { 4: 'name' }, ...await csv([['번호', '전화', '주소', '물건', '보낼 사람'], ['1', '010-0000-1111', '서울 중구 세종대로 110', '귤', '홍길동']]) };
    expect(reckon({ files: [odd] }, DAY).live[0]).toMatchObject({ name: '홍길동', phone: '010-0000-1111' });
  });
});
