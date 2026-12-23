import { describe, expect, it } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { paper } from '../core/paper.js';
import { calc } from '../form/calc.js';
import { unprinted } from '../form/check-paper.js';
import { check, read } from '../form/check.js';
import { clean, copy } from '../form/doc.js';
import { fileOn, titleOn } from '../form/look.js';
import { plan } from '../form/paint.js';
import receipt from './delivery-receipt.js';

const form = read(receipt);
const ALONE = '받는 분 없이 두고 옴';
const photo = 'data:image/png;base64,iVBORw0KGgo=';

// 종이에 적힌 글을 장마다 모은다. 칸에 다 들어가지 않은 글이 있으면 멈춘다
function words(more) {
  const lines = ['save', 'restore', 'translate', 'scale', 'beginPath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'stroke', 'arc', 'ellipse', 'drawImage'];
  const ctx = Object.assign(fakeCanvas(), Object.fromEntries(lines.map(name => [name, () => {}])));
  const pages = plan(paper(ctx, 1654, form.paper), form, clean(form, { ...form.example, ...more }), new Map([[photo, { width: 4, height: 3 }]]), (text) => {
    throw new Error(`칸이 좁습니다: ${text}`);
  });
  return pages.map((page) => {
    const from = ctx.drawn.length;
    page();
    return ctx.drawn.slice(from).map(({ str }) => str);
  });
}
const names = more => [titleOn, fileOn].map(on => on(form, calc(form, { ...form.example, ...more })));
const things = count => Array.from({ length: count }, (_, i) => ({ 품명: `물건 ${i + 1}`, 규격: '', 수량: 1.5, 단위: '박스', 비고: '' }));

it('정의에 고칠 곳이 없고, 종이에 빠진 칸도 없다', () => {
  expect(check(receipt)).toEqual([]);
  expect(unprinted(form)).toEqual([]);
});

describe('제목', () => {
  it.each(['납품확인서', '인수증', '물품수령증'])('%s 를 고르면 종이와 파일 이름, 서명하는 화면이 그 제목이다', (title) => {
    expect(names({ '서류 제목': title })).toEqual([title, `2026-12-22 ${title} 보기식당`]);
    const [page] = words({ '서류 제목': title });
    expect(page).toEqual(expect.arrayContaining([...title]));
  });

  it('받는 분 없이 두고 왔으면 무엇을 골랐든 납품확인서다', () => {
    expect(names({ '서류 제목': '인수증', '받은 상태': ALONE })).toEqual(['납품확인서', '2026-12-22 납품확인서 보기식당']);
    const [page] = words({ '서류 제목': '인수증', '받은 상태': ALONE });
    expect(page.slice(0, 5).join('')).toBe('납품확인서');
  });
});

describe('받은 상태', () => {
  const SIGNED = '2026년 12월 22일 오후 2시 8분';

  it.each(['모두 맞음', '모자라거나 흠 있음', '겉만 보고 받음'])('%s: 받은 사람과 서명한 때가 나온다', (state) => {
    const [page] = words({ '받은 상태': state });
    expect(page).toEqual(expect.arrayContaining(['위 물건을 위에 적은 상태로 받았습니다.', '이보기 주방장', '010-0000-0021', SIGNED]));
    expect(page.some(text => text.includes(`■\u00A0${state}`))).toBe(true);
    expect(page.some(text => text.startsWith('물티슈 10상자'))).toBe(state === '모자라거나 흠 있음'); // 설명은 모자랄 때만
  });

  it('두고 왔으면 받은 사람과 서명이 적혀 있었어도 나오지 않고, 두고 온 사진이 나온다', () => {
    const [page, more] = words({ '받은 상태': ALONE, '두고 온 시각': '15:20', '두고 온 사진': [photo] });
    expect(page).toEqual(expect.arrayContaining(['받는 분이 없어 위 장소에 물건을 두고 왔습니다.', '2026년 12월 22일 오후 3시 20분']));
    expect(page.filter(text => text.includes('2시 5분'))).toEqual([]); // 앞서 적어 둔 시각이 함께 나오면 어느 것이 맞는지 알 수 없다
    expect(page.filter(text => ['이보기 주방장', '010-0000-0021', SIGNED, '(서명)', '받은 사람', '위 물건을 위에 적은 상태로 받았습니다.'].includes(text))).toEqual([]);
    expect(page).toEqual(expect.arrayContaining(['납품한 사람', '김예시', '차량 번호']));
    expect(more.filter(text => text.endsWith('사진'))).toEqual(['두고 온 사진']);
  });

  it('장소를 적지 않았으면 \'위 장소\'라고 하지 않는다', () => {
    const [page] = words({ '받은 상태': ALONE, '두고 온 시각': '15:20', '장소': '' });
    expect(page.filter(text => text.startsWith('받는 분이 없어'))).toEqual(['받는 분이 없어 물건을 두고 왔습니다.']);
  });

  it('빈 종이에는 서명할 자리가 있다', () => {
    const [page] = words({ '받은 상태': '', '받은 사람 서명': null });
    expect(page).toEqual(expect.arrayContaining(['위 물건을 위에 적은 상태로 받았습니다.', '(서명)']));
  });
});

it('본떠 쓰면 받는 곳과 물건은 남고, 그날 일은 모두 비운다', () => {
  const next = copy(form, { ...form.example, '두고 온 시각': '15:20', '물건 사진': [photo] }, form.example, new Date(2027, 0, 4));
  expect(next).toMatchObject({ '받는 곳': '보기식당', '장소': '예시시 보기동 12-3 주방 뒷문', '건넨 사람': '김예시', '차량 번호': '00가 0000', '번호': '0013', '날짜': '2027-01-04' });
  expect(next.물건.map(({ 품명, 수량, 비고 }) => [품명, 수량, 비고])).toEqual(form.example.물건.map(({ 품명, 수량 }) => [품명, 수량, '']));
  expect(['시각', '두고 온 시각', '받은 상태', '상태 설명', '물건 사진', '두고 온 사진', '받은 사람', '받은 사람 전화', '받은 사람 서명'].filter(name => next[name]?.length)).toEqual([]);
});

it('물건이 많으면 다음 장에 이어진다', () => {
  expect([0, 1, 14, 15, 43, 44].map(count => words({ 물건: things(count) }).length)).toEqual([1, 1, 1, 2, 2, 3]);
  const [first, second] = words({ 물건: things(15) });
  expect(first).toContain('물건이 다음 장에 이어집니다');
  expect(second).toEqual(expect.arrayContaining(['물건 15', '1.5', '박스', '이하 여백']));
});
