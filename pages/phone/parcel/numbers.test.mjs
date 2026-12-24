// 송장번호의 주인 찾기: 글과 택배사 파일에서 번호를 읽어 주문에 붙인다
import { describe, expect, it } from 'vitest';
import { tracksOf } from '../../ship/match.js';
import { tableOf } from '../../ship/table.js';
import { newOrder } from './model.js';
import { place, tracksIn, waitingFor } from './numbers.js';

const DAY = '2027-01-20';
const order = (id, name, phone, address, more = {}) => ({ ...newOrder(), id, no: `0120-00${id}`, name, phone, address, items: [{ name: '감귤 5kg', qty: 1, doubt: '', many: [] }], ...more });
const ORDERS = [
  order('1', '김보기', '010-0000-0001', '서울 중구 세종대로 110 3층', { sent: DAY }),
  order('2', '이보기', '010-0000-0002', '부산 연제구 중앙대로 1001', { sent: DAY }),
  order('3', '박보기', '', '대전 서구 둔산로 100'),
  order('4', '최보기', '010-0000-0004', '제주시 문연로 6', { sent: DAY, items: [{ name: '한라봉 3kg', qty: 2, doubt: '', many: [] }] }),
];
const A = '123456789012';
const [B, C, D] = ['123456789013', '123456789014', '123456789015'];
const put = (text, orders = ORDERS, more = {}) => place(tracksIn(text, waitingFor(orders, DAY)), orders, { today: DAY, ...more });

describe('글에서 읽기', () => {
  it('한 줄에 이름과 번호가 함께 있어도, 줄이 나뉘어 있어도 찾는다', () => {
    const want = [['1', A], ['2', B]];
    for (const text of [`김보기 ${A}\n이보기 ${B}`, `김보기님\n${A}\n이보기님\n${B}`, `${A}\n김보기\n\n${B}\n이보기`, '1. 김보기 / 010-0000-0001 / 1234-5678-9012\n2. 이보기 / 010-0000-0002 / 1234 5678 9013', `송장번호 ${A} (김보기), 송장번호\n${B} (이보기)`]) {
      expect(put(text).found).toEqual(want);
    }
  });

  it('전화번호를 송장번호로 읽지 않는다', () => {
    expect(tracksIn('김보기 01000000001 서울 중구\n이보기 010-0000-0002', ORDERS)).toEqual([]);
    expect(tracksIn('문의 1588-0000, 031-000-0000, 0502-0000-0000', ORDERS)).toEqual([]);
  });

  it('우리 주문 번호가 있으면 그것으로 찾는다', () => {
    expect(put(`0120-003 ${A}`).found).toEqual([['3', A]]);
  });

  it('주문에 없는 이름은 따로 알리고, 아무 데나 넣지 않는다', () => {
    const { found, lonely, asks } = put(`홍길동 ${A}\n김보기 ${B}`);
    expect([found, asks, lonely.map(x => x.name)]).toEqual([[['1', B]], [], ['홍길동']]);
  });

  it('같은 이름이 둘이면 묻고, 고른 대로 넣는다', () => {
    const two = [...ORDERS, order('5', '김보기', '010-0000-0005', '울산 남구 중앙로 201', { sent: DAY })];
    const { found, asks } = put(`김보기 ${A}`, two);
    expect([found, asks.map(x => x.who.map(y => y.id))]).toEqual([[], [['1', '5']]]);
    expect(put(`김보기 ${A}`, two, { chosen: { 0: '5' } })).toMatchObject({ found: [['5', A]], asks: [] });
    expect(put(`김보기 ${A}`, two, { chosen: { 0: '' } })).toMatchObject({ found: [], asks: [] });
    expect(put(`김보기 010-0000-0005 ${A}`, two).found).toEqual([['5', A]]);
  });

  it('한 분에게 상자를 둘 보냈으면 번호도 둘 다 적는다', () => {
    expect(put(`김보기 ${A}\n김보기 ${B}`).found).toEqual([['1', `${A}, ${B}`]]);
  });

  it('이미 적은 번호와, 번호가 있는 주문은 건드리지 않는다', () => {
    const done = ORDERS.map(x => x.id === '1' ? { ...x, track: A } : x);
    expect(put(`김보기 ${A}\n이보기 ${B}`, done).found).toEqual([['2', B]]);
  });

  it('보낸 지 두 달이 넘은 주문은 기다리지 않는다', () => {
    expect(waitingFor([{ ...ORDERS[0], sent: '2026-11-01' }, ORDERS[1], { ...ORDERS[2], name: '' }], DAY).map(x => x.id)).toEqual(['2']);
  });
});

describe('택배사에서 받은 파일', () => {
  const file = rows => tracksOf(tableOf([{ name: 'Sheet1', state: 'visible', rows: [['운송장번호', '받는분성명', '받는분전화번호', '받는분주소', '품목명', '고객주문번호'], ...rows] }]), 'file');
  it('가린 이름과 전화도 주소와 함께 맞춘다', () => {
    const { found, asks } = place(file([[A, '김*기', '010-****-0001', '서울 중구 세종대로 110 3층', '감귤 5kg - 1개', ''], [B, '이보기', '010-0000-0002', '부산 연제구 중앙대로 1001', '감귤 5kg - 1개', '']]), ORDERS, { today: DAY });
    expect([found, asks]).toEqual([[['1', A], ['2', B]], []]);
  });

  it('고객주문번호가 돌아오면 이름이 같은 분이 있어도 헷갈리지 않는다', () => {
    const two = [...ORDERS, order('5', '김보기', '010-0000-0001', '울산 남구 중앙로 201', { sent: DAY })];
    expect(place(file([[C, '김보기', '', '', '', '0120-005'], [D, '김보기', '', '', '', '0120-001']]), two, { today: DAY }).found).toEqual([['1', D], ['5', C]]);
  });
});
