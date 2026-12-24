// 택배사 양식을 보고 칸마다 무엇을 넣을지 정하고 채우는 일
import { describe, expect, it } from 'vitest';
import { basicForm, fill, formKey, formOf, missing } from './form.js';
import { ordersOf, parcels } from './orders.js';
import { tableOf } from './table.js';

const read = rows => tableOf([{ name: '접수', state: 'visible', rows }]);
const FORM = ['예약구분', '집하예정일', '보내는분성명', '보내는분전화번호', '받는분성명', '받는분전화번호', '받는분기타연락처', '받는분우편번호', '받는분주소', '품목명', '박스수량', '운임구분', '기본운임', '배송메세지', '고객주문번호'];
const sent = (name, phone, item) => ['일반', '2026.12.23', '귤나라', '0100000000', name, phone, '', '04524', '서울 중구 세종대로 110', item, 1, '신용', 3000, '문 앞', '1'];
const YESTERDAY = [FORM, sent('김하나', '01000000001', '귤'), sent('이둘', '01000000002', '배'), sent('박셋', '01000000003', '귤')];
const ORDERS = [
  ['상품주문번호', '주문번호', '수취인명', '수취인연락처1', '수취인연락처2', '통합배송지', '우편번호', '배송메세지', '상품명', '옵션정보', '수량', '구매자명'],
  ['11', '1', '홍길동', '010-0000-1111', '02-000-1234', '서울특별시 중구 세종대로 110 (태평로1가) 3층', '04524', '문 앞에 놔 주세요', '감귤', '로얄과', 1, '홍길순'],
  ['12', '1', '홍길동', '010-0000-1111', '02-000-1234', '서울특별시 중구 세종대로 110 (태평로1가) 3층', '04524', '', '한라봉', '', 2, '홍길순'],
  ['21', '2', '이두리', '0502-0000-2222', '', '부산 연제구 중앙대로 1001', '47545', '', '감귤', '소과', 3, '이두리'],
];
const boxes = how => parcels(ordersOf(read(ORDERS)).lines, how);
function filled(rows, how = { today: '2026-12-24' }) {
  const form = formOf(read(rows));
  return fill(form, boxes(), how).slice(form.above.length).map(x => Object.fromEntries(x.map((value, i) => [form.columns[i].name, value])));
}

describe('지난번에 올린 파일', () => {
  it('늘 같던 것을 배우고, 받는 분의 것은 배우지 않는다', () => {
    const form = formOf(read(YESTERDAY), { file: '어제.xlsx' });
    const of = name => form.columns.find(x => x.name === name);
    expect([of('예약구분'), of('보내는분성명'), of('운임구분'), of('기본운임')].map(x => [x.source, x.value])).toEqual([['fixed', '일반'], ['fixed', '귤나라'], ['fixed', '신용'], ['fixed', '3000']]);
    expect(of('집하예정일')).toMatchObject({ source: 'today', shape: '.' });
    expect(of('받는분주소')).toMatchObject({ source: 'address', value: '' });
    expect(of('배송메세지')).toMatchObject({ source: 'note', value: '' });
    expect(JSON.stringify(form)).not.toMatch(/김하나|이둘|박셋|0100000000[123]/);
    expect(form).toMatchObject({ sheet: '접수', above: [FORM], together: true });
  });

  it('같은 모양으로 한 상자씩 적는다', () => {
    const [a, b] = filled(YESTERDAY);
    expect(a).toEqual({ 예약구분: '일반', 집하예정일: '2026.12.24', 보내는분성명: '귤나라', 보내는분전화번호: '0100000000', 받는분성명: '홍길동', 받는분전화번호: '01000001111', 받는분기타연락처: '02-000-1234', 받는분우편번호: '04524', 받는분주소: '서울특별시 중구 세종대로 110 (태평로1가) 3층', 품목명: '감귤 (로얄과) - 1개, 한라봉 - 2개', 박스수량: 1, 운임구분: '신용', 기본운임: 3000, 배송메세지: '문 앞에 놔 주세요', 고객주문번호: '1' });
    expect(b).toMatchObject({ 받는분전화번호: '050200002222', 품목명: '감귤 (소과) - 3개', 고객주문번호: '21' });
  });

  it('두 줄뿐이면 같아 보여도 늘 같은 것으로 여기지 않는다. 보내는 분과 운임은 다르다', () => {
    const form = formOf(read(YESTERDAY.slice(0, 3)));
    expect(form.columns.map(x => x.source).slice(0, 3)).toEqual(['', 'today', 'fixed']);
    expect(form.columns[2].value).toBe('귤나라');
  });
});

describe('빈 양식', () => {
  it('보내는 분과 모르는 칸은 늘 같은 것인지 물어본다', () => {
    const form = formOf(read([['받는 분', '우편번호', '주소(시도+시군구+도로명+건물번호)', '상세주소(동, 호수, 아파트)', '일반전화(02-1234-5678)', '휴대전화(010-1234-5678)', '중량(kg)', '내용물', '배달방식', '배송시요청사항']]));
    expect(form.columns.map(x => x.source)).toEqual(['name', 'zip', 'base', 'detail', 'phone2', 'phone', 'fixed', 'items', 'fixed', 'note']);
    expect(missing(form).map(x => x.name)).toEqual(['중량(kg)', '배달방식']);
    form.columns[6].value = '5';
    expect(missing(form).map(x => x.name)).toEqual(['배달방식']);
    const [row] = fill(form, boxes(), { today: '2026-12-24' }).slice(1);
    expect(row).toEqual(['홍길동', '04524', '서울특별시 중구 세종대로 110', '(태평로1가) 3층', '02-000-1234', '010-0000-1111', '5', '감귤 (로얄과) - 1개, 한라봉 - 2개', '', '문 앞에 놔 주세요']);
  });

  it('상품, 옵션, 수량이 따로 있으면 나누어 적는다', () => {
    const [a, b] = filled([['주문번호', '주문자', '받는분성명', '받는분연락처', '받는분주소', '상품명', '옵션', '수량']]);
    expect(a).toMatchObject({ 주문번호: '1', 주문자: '홍길순', 상품명: '감귤 - 1개, 한라봉 - 2개', 옵션: '로얄과', 수량: 3 });
    expect(b).toMatchObject({ 주문번호: '21', 상품명: '감귤', 옵션: '소과', 수량: 3 });
    expect(formOf(read([['받는분성명', '받는분주소', '상품명', '수량']])).together).toBe(false); // 한 줄에 물건 하나인 발주서
  });

  it('제목 위의 안내 줄까지 그대로 옮긴다', () => {
    const above = [['□ 대량 접수 양식입니다'], [], ['받는분성명', '받는분전화번호', '받는분주소', '품목명']];
    const form = formOf(read(above));
    expect(fill(form, boxes()).slice(0, 3)).toEqual(above);
  });
});

describe('주문마다 다른 보내는 분', () => {
  const FROM = { name: '박넷', phone: '010-0000-0004' };
  const lines = () => ordersOf(read(ORDERS)).lines.map((x, i) => i === 2 ? { ...x, from: FROM } : x);
  const senders = form => fill(form, parcels(lines()), { today: '2026-12-24' }).slice(form.above.length).map(x => form.columns.flatMap(({ title }, i) => title.startsWith('보내는 분') ? [x[i]] : []));

  it('그 주문에만 그분을 적고, 나머지는 늘 적던 것을 적는다. 번호의 모양은 양식을 따른다', () => {
    expect(senders(formOf(read(YESTERDAY)))).toEqual([['귤나라', '0100000000'], ['박넷', '01000000004']]);
    const dashed = YESTERDAY.map((x, i) => i ? x.map(v => v === '0100000000' ? '010-000-0000' : v) : x);
    expect(senders(formOf(read(dashed)))[1]).toEqual(['박넷', '010-0000-0004']);
  });

  it('기본 칸에는 달라고 할 때만 보내는 분의 칸이 있다', () => {
    const names = how => basicForm(how).columns.map(x => x.name).filter(x => x.startsWith('보내는분'));
    expect(names()).toEqual([]);
    expect(names({ from: true })).toEqual(['보내는분성명', '보내는분전화번호', '보내는분주소']);
    expect(senders(basicForm({ from: true }))).toEqual([['', '', ''], ['박넷', '010-0000-0004', '']]);
  });
});

describe('기본 칸', () => {
  it('양식이 없어도 받는 분과 물건이 다 들어간다', () => {
    const form = basicForm();
    const rows = fill(form, boxes(), { shorts: { '감귤 / 로얄과': '귤 큰 것' } });
    expect(rows[1]).toEqual(['홍길동', '010-0000-1111', '02-000-1234', '04524', '서울특별시 중구 세종대로 110 (태평로1가) 3층', '귤 큰 것 - 1개, 한라봉 - 2개', 1, '문 앞에 놔 주세요', '1']);
    expect(missing(form)).toEqual([]);
    expect(formKey(form)).toBe(form.columns.map(x => x.name).join('|'));
  });
});
