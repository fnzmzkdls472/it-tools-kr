// 주문 줄을 읽고, 보내지 않을 것을 빼고, 같은 분의 것을 묶는 일
import { describe, expect, it } from 'vitest';
import { doubts, goods, ordersOf, packing, parcels, sort, unpicture } from './orders.js';
import { tableOf } from './table.js';

const HEAD = ['상품주문번호', '주문번호', '수취인명', '수취인연락처1', '수취인연락처2', '통합배송지', '우편번호', '배송메세지', '상품명', '옵션정보', '수량', '주문상태'];
const HONG = ['홍길동', '010-0000-1111', '', '서울특별시 중구 세종대로 110 (태평로1가) 3층', '04524', '문 앞에 놔 주세요'];
const LEE = ['이두리', '010-0000-2222', '02-000-1234', '부산광역시 연제구 중앙대로 1001', '47545', ''];
const line = (no, who, item, { option = '', qty = 1, status = '발송대기', order = `N${no}` } = {}) => [no, order, ...who, item, option, qty, status];
const linesOf = (rows, head = HEAD) => ordersOf(tableOf([{ name: 'Sheet1', state: 'visible', rows: [head, ...rows] }]));
const boxesOf = (rows, how) => parcels(linesOf(rows).lines, how);

describe('주문 줄', () => {
  it('칸마다 든 것을 다듬어 읽는다', () => {
    const [one] = linesOf([line('11', HONG, '제주 감귤 5kg', { option: '크기: 로얄과', qty: '1,200개' })]).lines;
    expect(one).toMatchObject({ at: 1, no: '11', order: 'N11', name: '홍길동', phone: '010-0000-1111', phone2: '', zip: '04524', address: HONG[3], note: '문 앞에 놔 주세요', item: '제주 감귤 5kg', option: '크기: 로얄과', qty: 1200, status: '발송대기' });
  });

  it('기본주소와 상세주소를 잇고, 받는 분이 비었으면 주문한 분을 쓴다', () => {
    const head = ['주문번호', '구매자명', '구매자연락처', '수취인명', '수취인연락처1', '기본배송지', '상세배송지', '우편번호', '상품명', '수량'];
    const { lines } = linesOf([['1', '홍길동', '1000001111', '', '', '서울 중구 세종대로 110', '3층', 4524, '귤', 2], ['2', '홍길동', '1000001111', '이두리', '1000002222', '부산 연제구 중앙대로 1001', '', 47545, '귤', '']], head);
    expect(lines[0]).toMatchObject({ name: '홍길동', phone: '010-0000-1111', address: '서울 중구 세종대로 110 3층', base: '서울 중구 세종대로 110', detail: '3층', zip: '04524', buyer: '홍길동' });
    expect(lines[1]).toMatchObject({ name: '이두리', phone: '010-0000-2222', address: '부산 연제구 중앙대로 1001', qty: 1 });
  });

  it('손님이 적어 보낸 명단에 수량 대신 박스 수만 있으면 그것을 개수로 읽는다', () => {
    const of = (name, ...more) => linesOf([['홍길동', '010-0000-1111', '서울 중구 세종대로 110', '귤', 3, ...more.map(x => x[1])]], ['성함', '핸드폰', '주소', '상품', name, ...more.map(x => x[0])]).lines[0].qty;
    expect(['박스', '상자', '박스수', '박스수량', '개수', '몇 박스'].map(name => of(name))).toEqual([3, 3, 3, 3, 3, 3]);
    expect(of('박스수량', ['수량', 7])).toBe(7);
  });

  it('뜻 없는 옵션은 버리고, 덤은 따로 둔다', () => {
    const head = [...HEAD, '사은품'];
    const { lines } = linesOf([[...line('1', HONG, '귤', { option: '단일상품' }), '없음'], [...line('2', HONG, '귤 5kg', { option: '귤 5kg' }), '손편지']], head);
    expect(lines.map(x => [x.option, x.extra])).toEqual([['', ''], ['', '손편지']]);
    expect(lines.map(x => goods(x))).toEqual(['귤', '귤 5kg + 손편지']);
  });

  it('셀 병합으로 비어 있는 받는 분은 윗줄을 잇고, 합계 줄과 빈 줄은 뺀다', () => {
    const { lines, dropped } = linesOf([line('1', HONG, '감귤'), ['', '', '', '', '', '', '', '', '한라봉', '', 3, ''], ['합계', '', '', '', '', '', '', '', '', '', 4, '']]);
    expect(lines.map(x => [x.at, x.name, x.item, x.qty])).toEqual([[1, '홍길동', '감귤', 1], [2, '홍길동', '한라봉', 3]]);
    expect(dropped).toBe(0);
    expect(linesOf([line('1', HONG, '감귤'), ['', 'N9', '', '', '', '', '', '', '한라봉', '', 3, '']]).dropped).toBe(1); // 주문번호가 다르면 이어 쓰지 않는다
  });
});

describe('보내지 않을 것', () => {
  it('취소와 입금 전, 이미 보낸 것, 다른 파일에도 있는 것을 가린다', () => {
    const state = status => sort(linesOf([line('1', HONG, '감귤', { status })]).lines)[0].aside;
    expect(['취소요청', '반품완료', '교환', '입금대기', '입금 확인 중', '미결제'].map(state)).toEqual(Array.from({ length: 6 }, () => 'cancel'));
    expect(['배송중', '배송완료', '구매확정', '발송처리'].map(state)).toEqual(Array.from({ length: 4 }, () => 'sent'));
    expect(['발송대기', '배송준비중', '결제완료', '신규주문', ''].map(state)).toEqual(Array.from({ length: 5 }, () => ''));
    const [a, b] = [linesOf([line('1', HONG, '감귤')]).lines, linesOf([line('1', HONG, '감귤'), line('2', LEE, '감귤')]).lines.map(x => ({ ...x, file: 1 }))];
    expect(sort([...a, ...b]).map(x => x.aside)).toEqual(['', 'twice', '']);
  });

  it('상품주문번호가 없는 쇼핑몰에서 한 주문에 같은 상품이 두 줄이면 둘 다 보낸다', () => {
    const head = ['주문번호', '수령인', '수령인 휴대폰', '주소', '상품명', '수량'];
    const row = ['A1', '홍길동', '010-0000-1111', HONG[3], '귤', 1];
    const { lines } = linesOf([row, row], head);
    expect(sort(lines).map(x => x.aside)).toEqual(['', '']);
    expect(sort([...lines, ...lines.map(x => ({ ...x, file: 1 }))]).map(x => x.aside)).toEqual(['', '', 'twice', 'twice']);
  });
});

describe('한 상자로 묶기', () => {
  it('이름, 전화, 주소가 같으면 적은 모양이 달라도 한 상자다', () => {
    const other = ['홍 길동', '1000001111', '', '서울 중구 세종대로 110(태평로1가), 3층', '', '문 앞에 놔 주세요'];
    const [box, ...rest] = boxesOf([line('1', HONG, '감귤', { qty: 1 }), line('2', other, '감귤', { qty: 2 }), line('3', HONG, '한라봉')]);
    expect(rest).toEqual([]);
    expect(box).toMatchObject({ name: '홍길동', phone: '010-0000-1111', zip: '04524', qty: 4, note: '문 앞에 놔 주세요', no: '1', order: 'N1' });
    expect(box.items.map(x => [x.item, x.qty])).toEqual([['감귤', 3], ['한라봉', 1]]);
    expect(box.lines).toHaveLength(3);
  });

  it('하나라도 다르거나 모르면 따로 둔다', () => {
    const near = [...HONG.slice(0, 3), '서울특별시 중구 세종대로 110 (태평로1가) 4층', '', ''];
    expect(boxesOf([line('1', HONG, '감귤'), line('2', near, '감귤'), line('3', ['홍길동', '010-0000-9999', ...HONG.slice(2)], '감귤')])).toHaveLength(3);
    const blank = ['홍길동', '010-0000-1111', '', '', '', ''];
    expect(boxesOf([line('1', blank, '감귤'), line('2', blank, '감귤')])).toHaveLength(2);
    expect(boxesOf([line('1', HONG, '감귤'), line('2', HONG, '감귤')], { together: false })).toHaveLength(2);
  });

  it('보내는 분이 주문마다 적혀 있으면 보내는 분까지 같아야 한 상자다', () => {
    const { lines } = linesOf([line('1', HONG, '귤'), line('2', HONG, '배'), line('3', HONG, '감'), line('4', HONG, '밤')]);
    const from = [{ name: '이두리', phone: '010-0000-2222' }, { name: ' 이두리', phone: '01000002222' }, { name: '이두리', phone: '010-0000-3333' }];
    const boxes = parcels(lines.map((x, i) => from[i] ? { ...x, from: from[i] } : x));
    expect(boxes.map(x => [x.items.map(({ item }) => item), x.from?.phone])).toEqual([[['귤', '배'], '010-0000-2222'], [['감'], '010-0000-3333'], [['밤'], undefined]]);
  });

  it('배송 메시지가 다르면 나란히 적는다', () => {
    expect(boxesOf([line('1', HONG, '감귤'), line('2', [...HONG.slice(0, 5), '경비실 🙏'], '감귤')])[0].note).toBe('문 앞에 놔 주세요 / 경비실');
  });
});

describe('사람이 볼 것', () => {
  const kinds = rows => Object.fromEntries(doubts(boxesOf(rows)).map(x => [x.kind, x.list]));

  it('이상한 전화와 주소, 먼 곳, 줄어든 번호, 그림 문자를 알린다', () => {
    const got = kinds([
      line('1', ['정다섯', '010-0000-555', '', HONG[3], '', ''], '감귤'),
      line('2', ['강여섯', '010-0000-6666', '', '광주광역시 서구 치평동 시청 옆', '', ''], '감귤'),
      line('5.68012E+11', ['윤일곱', '010-0000-7777', '', '대전 유성구 대덕대로 481', '', ''], '감귤'),
      line('4', ['최네모', '010-0000-4444', '', '제주특별자치도 제주시 노형로 12', '63100', '감사합니다 😊'], '감귤'),
    ]);
    expect(got).toEqual({
      phone: [['정다섯', '010-0000-555']],
      address: [['강여섯', '광주광역시 서구 치평동 시청 옆']],
      shrunk: [['윤일곱', '5.68012E+11']],
      far: [['최네모', '제주특별자치도 제주시']],
      picture: [['최네모', '']],
    });
  });

  it('같은 분일 수도 있는 것과 취소를 묻는 것, 착불을 알린다', () => {
    const near = [...HONG.slice(0, 3), '서울특별시 중구 세종대로 110 (태평로1가) 4층', '', ''];
    expect(kinds([line('1', HONG, '감귤'), line('2', near, '감귤')]).near).toEqual([['홍길동', '이름과 전화는 같은데 주소가 다릅니다']]);
    expect(kinds([line('1', HONG, '감귤'), line('2', ['홍길순', ...HONG.slice(1)], '감귤')]).near).toEqual([['홍길순', '주소는 같은데 이름이나 전화가 다릅니다']]);
    const head = [...HEAD, '수량클레임 여부', '배송비 유형'];
    const boxes = parcels(linesOf([[...line('1', HONG, '감귤'), 'Y', '착불'], [...line('2', LEE, '감귤'), 'N', '선불']], head).lines);
    expect(doubts(boxes).map(x => [x.kind, x.list])).toEqual([['pay', [['홍길동', '착불']]], ['claim', [['홍길동', '']]]]);
  });
});

describe('적을 말', () => {
  it('줄인 이름을 쓰고, 무엇을 몇 개 싸야 하는지 많은 것부터 센다', () => {
    const { lines } = linesOf([line('1', HONG, '제주 감귤 5kg', { option: '로얄과', qty: 2 }), line('2', LEE, '제주 감귤 5kg', { option: '로얄과', qty: 3 }), line('3', LEE, '한라봉', { qty: 9 })]);
    expect(packing(lines, {})).toEqual([{ name: '한라봉', qty: 9 }, { name: '제주 감귤 5kg (로얄과)', qty: 5 }]);
    expect(packing(lines, { '제주 감귤 5kg / 로얄과': '귤5로' })).toEqual([{ name: '한라봉', qty: 9 }, { name: '귤5로', qty: 5 }]);
  });

  it('그림 문자만 빼고 흔한 기호는 둔다', () => {
    expect(unpicture('문 앞 🙏🏻 부탁 ❤️ ★ ① ☎ 02-000-1234 👨‍👩‍👧 🇰🇷')).toBe('문 앞 부탁 ★ ① ☎ 02-000-1234');
    expect(unpicture('♥ 2+1 ♥')).toBe('♥ 2+1 ♥');
  });
});
