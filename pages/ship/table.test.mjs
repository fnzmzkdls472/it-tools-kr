// 파일에서 제목 줄을 찾고, 무슨 파일인지 가리는 일
import { describe, expect, it } from 'vitest';
import { chosen, pickOf } from './columns.js';
import { tableOf, tablesOf } from './table.js';

const HEAD = ['주문번호', '받는 분', '연락처', '우편번호', '주소', '상품명', '수량'];
const ROW = ['A-1', '홍길동', '010-0000-1111', '04524', '서울특별시 중구 세종대로 110', '사과 5kg', 1];
const ROW2 = ['A-2', '이두리', '010-0000-2222', '47545', '부산광역시 연제구 중앙대로 1001', '배 3kg', 2];
const page = (rows, more = {}) => ({ name: 'Sheet1', state: 'visible', rows, ...more });
const whats = table => table.columns.map(x => [x.what, x.who, x.part].filter(Boolean).join('.'));
const role = (head, ...rows) => tablesOf([page([head, ...rows])])[0].role;

describe('제목 줄', () => {
  it('안내 글이 위에 있어도 찾고, 그 위의 줄을 함께 기억한다', () => {
    const table = tableOf([page([['다운로드 받은 파일로 발송하세요. 이 줄은 지우지 마세요.'], [], HEAD, ROW, [], ROW2])]);
    expect(table).toMatchObject({ head: 2, sheet: 0, name: 'Sheet1' });
    expect(table.above).toHaveLength(3);
    expect(table.rows.map(x => x.at)).toEqual([3, 5]);
    expect(whats(table)).toEqual(['order', 'name.to', 'phone', 'zip', 'addr', 'item', 'qty']);
  });

  it('두 줄로 된 제목은 윗줄과 이어 읽는다', () => {
    const table = tableOf([page([['보내는 분', '', '', '받는 분', '', '', '물품'], ['성명', '전화번호', '주소', '성명', '전화번호', '주소', '품목명'], ['귤나라', '010-0000-0000', '제주 서귀포시 귤길 1', '홍길동', '010-0000-1111', '서울 중구 세종대로 110', '귤']])]);
    expect(table.head).toBe(1);
    expect(whats(table)).toEqual(['name.from', 'phone.from.tel', 'addr.from', 'name.to', 'phone.to.tel', 'addr.to', 'item']);
  });

  it('파일을 이어 붙이며 따라온 제목 줄은 주문이 아니다', () => {
    expect(tableOf([page([HEAD, ROW, HEAD, ROW2])]).rows.map(x => x.at)).toEqual([1, 3]);
  });

  it('이름만 전화번호이고 다른 것이 든 칸은 쓰지 않는다', () => {
    const table = tableOf([page([['주문번호', '받는 분', '전화번호', '휴대폰', '주소', '상품명'], ['1', '홍길동', '확인함', '010-0000-1111', ROW[4], '귤'], ['2', '이두리', '확인함', '010-0000-2222', ROW2[4], '귤']])]);
    expect(whats(table).slice(2, 4)).toEqual(['', 'phone.mobile']);
  });

  it('제목이 없으면 칸에 든 것으로 알고, 뜻 모를 제목은 주문에서 뺀다', () => {
    const [a, b] = [ROW, ROW2].map(x => x.slice(1));
    const bare = tableOf([page([a, b])]);
    expect([bare.head, bare.rows.length, bare.above]).toEqual([-1, 2, []]);
    expect(whats(bare)).toEqual(['name', 'phone', 'zip', 'addr', 'item', 'qty']);
    const odd = tableOf([page([['가', '나', '다', '라', '마', '바'], a, b])]);
    expect([odd.head, odd.rows.map(x => x.at), odd.columns[0].name]).toEqual([0, [1, 2], '가']);
  });

  it('알아볼 수 없으면 사람이 고르게 한다', () => {
    const [table] = tablesOf([page([['누구', '어디로', '무엇을'], ['홍길동', '시청 앞', '귤'], ['이두리', '역 앞', '배']])]);
    expect(table).toMatchObject({ unsure: true, role: 'orders', head: 0 });
    const picked = chosen(table, { 0: 'name', 1: 'address', 2: 'item' });
    expect(whats(picked)).toEqual(['name.to', 'addr.to', 'item']);
    expect(tablesOf([page([['안내']]), page([])])).toEqual([]);
  });

  it('시트가 여럿이면 모두 찾되 숨긴 시트는 뒤로 미룬다', () => {
    const list = tablesOf([page([['안내 글입니다']], { name: '안내' }), page([HEAD, ROW, ROW2], { name: '숨긴', state: 'hidden' }), page([HEAD, ROW], { name: '11월' }), page([HEAD, ROW, ROW2], { name: '12월' })]);
    expect(list.map(x => [x.name, x.sheet, x.rows.length])).toEqual([['11월', 2, 1], ['12월', 3, 2]]);
    expect(tablesOf([page([HEAD, ROW], { state: 'hidden' })])).toHaveLength(1); // 숨긴 것뿐이면 그것을 읽는다
  });
});

describe('사람이 고른 칸', () => {
  it('고른 뜻은 다른 칸에서 떼어 온다', () => {
    const table = tableOf([page([['주문번호', '받는 분', '연락처', '비상 연락', '주소', '상품명'], ['1', '홍길동', '010-0000-1111', '010-0000-9999', ROW[4], '귤']])]);
    const now = chosen(table, { 3: 'phone' });
    expect(now.columns.map(pickOf)).toEqual(['order', 'name', '', 'phone', 'address', 'item']);
    expect(chosen(table, { 1: '' }).columns.map(pickOf)[1]).toBe('');
    expect(chosen(table)).toBe(table);
  });
});

describe('무슨 파일인지', () => {
  it('주문, 택배 양식, 송장이 든 파일, 송장을 올리는 양식을 가린다', () => {
    expect(role(HEAD, ROW)).toBe('orders');
    const form = ['보내는분성명', '보내는분전화번호', '받는분성명', '받는분전화번호', '받는분주소', '품목명', '박스수량'];
    expect(role(form)).toBe('form');
    expect(role(form, ['귤나라', '010-0000-0000', '홍길동', '010-0000-1111', ROW[4], '귤', 1])).toBe('form');
    expect(role([...form, '운송장번호'], ['귤나라', '010-0000-0000', '홍길동', '010-0000-1111', ROW[4], '귤', 1, '568012340001'])).toBe('tracks');
    expect(role(['등기번호', '받는분', '받는분 전화번호'], ['6890012345678', '홍길동', '010-0000-1111'])).toBe('tracks');
    expect(role(['상품주문번호', '배송방법', '택배사', '송장번호'])).toBe('upload');
  });

  it('쇼핑몰 주문에 송장번호 칸이 있어도 주문으로 읽는다', () => {
    const head = ['상품주문번호', '주문번호', '택배사', '송장번호', '수취인명', '수취인연락처1', '통합배송지', '상품명', '수량', '주문상태'];
    const row = ['1', '1', 'CJ대한통운', '568012340001', '홍길동', '010-0000-1111', ROW[4], '귤', 1, '배송중'];
    expect(role(head, row, row)).toBe('orders');
    expect(role(head, row.map((x, i) => i === 3 ? '' : x))).toBe('orders');
  });
});
