// 붙여 넣은 주문 글을 제대로 나누는지. 글과 답은 letters.mjs 에 적어 두었다
import { describe, expect, it } from 'vitest';
import { gather } from './gather.js';
import { itemsIn, productOf } from './items.js';
import { FROM, MANY, MORE, ONE, PRODUCTS, TALK } from './letters.mjs';
import { namesOf, talkOf } from './talk.js';

const unique = list => Array.from(new Set(list));
const spare = text => text.replace(/(?: \| )+$/, '').replace(/ \|(?: {2}\|)+/g, x => ' |'.repeat(x.split('|').length - 1));
function say(x) {
  return spare([
    x.name,
    [x.phone, x.phone2].filter(Boolean).join(', '),
    `${x.zip ? `[${x.zip}] ` : ''}${x.address}`,
    x.items.map(y => `${y.name}×${y.qty}`).join(', '),
    [x.from.name, x.from.phone].filter(Boolean).join(' '),
    x.note,
    unique([...x.doubts, ...x.items.map(y => y.doubt).filter(Boolean)]).join(),
  ].join(' | '));
}
const read = (text, more) => gather(text, { products: PRODUCTS, ...more });

describe('글에서 주문 읽기', () => {
  it.each([['한 분', ONE], ['보내는 분이 따로 있는 글', FROM], ['여러 분', MANY], ['갖가지 말버릇', MORE]])('%s', (_, list) => {
    list.forEach(([text, want]) => expect(read(text).orders.map(say), text).toEqual(want));
  });

  it('주문이 아닌 글에서는 주문을 만들지 않는다', () => {
    TALK.forEach(text => expect(read(text).orders, text).toEqual([]));
    expect(read('').orders).toEqual([]);
  });

  it('적어 둔 상품이 없어도 읽는다', () => {
    const [order] = gather('홍길동 010-0000-1001 서울 중구 세종대로 110 손두부 2모, 순두부 3팩').orders;
    expect(order.items.map(x => [x.name, x.qty, x.doubt])).toEqual([['손두부', 2, ''], ['순두부', 3, '']]);
  });

  it('원래 글과 옮기지 않은 글을 함께 돌려준다', () => {
    const [order] = read('홍길동 010-0000-1001\n서울 중구 세종대로 110\n감귤 5kg 1박스\n초록색 상자에 담아 달라고 했어요').orders;
    expect(order.raw.split('\n')).toHaveLength(4);
    expect(`${order.left.join()} ${order.note}`).toContain('초록색 상자');
  });

  it('섬은 배송비를 물어야 하므로 알려 준다', () => {
    const [first, second] = read('홍길동 010-0000-1001 경북 울릉군 울릉읍 도동2길 70 감귤 5kg 1박스\n\n이영희 010-0000-1002 서울 중구 세종대로 110 감귤 5kg 1박스').orders;
    expect(first.far).toBeTruthy();
    expect(second.far).toBeFalsy();
  });
});

// 한 분의 '보내는 분'이 다른 분들의 주문에 들어가면 남의 이름으로 택배가 간다
describe('보내는 분을 누구에게 넣을지', () => {
  const [A, B, C] = ['감귤 5kg 2박스 주문이요\n김보기 010-0000-0001\n서울 중구 세종대로 110 3층', '이보기 / 01000000002 / 부산 연제구 중앙대로 1001 / 감귤 5kg 1박스', '받는분: 최보기 010-0000-0004 제주시 문연로 6 감귤 10kg 1박스'];
  const from = text => gather(text, { products: PRODUCTS }).orders.map(x => [x.name, x.from.name, x.doubts.includes('sender')]);

  it('저마다 다르게 적은 여러 분의 글이면, 적은 분의 주문에만 넣고 그렇다고 알려 준다', () => {
    for (const text of [[A, B, `${C}\n보내는분 정보기 010-0000-0005`], [A, B, `${C} 보내는분 정보기 010-0000-0005`], [`보내는분 정보기\n${C}`, A, B], [A, `${C}\n보내는분 정보기`, B]]) {
      const { orders, senders } = gather(text.join('\n\n'), { products: PRODUCTS });
      expect(orders.map(x => x.from.name)).toEqual(orders.map(x => x.name === '최보기' ? '정보기' : ''));
      expect(orders.flatMap(x => x.doubts)).toEqual([]);
      expect(senders.map(x => [orders[x.owner].name, x.others.map(i => orders[i].name).sort()])).toEqual([['최보기', ['김보기', '이보기']]]);
    }
  });

  it('보내는 분이 둘 이상이면 저마다의 것이다', () => {
    expect(from([`${A}\n보내는 분: 정보기`, B, `${C}\n보내는분 강보기`].join('\n\n'))).toEqual([['김보기', '정보기', false], ['이보기', '', false], ['최보기', '강보기', false]]);
  });

  it('한 분이 여러 곳에 보내는 글이면 모두에게 넣는다. 마지막 분의 것일 수도 있으면 물어본다', () => {
    const to = (name, n, address) => `${name} 010-0000-000${n}\n${address}\n감귤 5kg 1박스`;
    const list = [to('김보기', 1, '서울 중구 세종대로 110'), to('이보기', 2, '부산 연제구 중앙대로 1001'), to('박보기', 3, '대전 서구 둔산로 100')];
    expect(from(`${list.join('\n\n')}\n\n보내는 분: 정보기`)).toEqual([['김보기', '정보기', false], ['이보기', '정보기', false], ['박보기', '정보기', false]]);
    expect(from(`${list.join('\n\n')}\n보내는 분: 정보기`)).toEqual([['김보기', '정보기', true], ['이보기', '정보기', true], ['박보기', '정보기', false]]);
  });

  it('카톡 대화에서 한 분이 쓴 글은 모양이 달라도 한 분의 글이다', () => {
    const say = (text, at) => `[정보기네] [오전 9:1${at}] ${text}`;
    const { orders, senders } = gather([say(A, 1), say(B, 2), say(`${C}\n보내는분 정보기 010-0000-0005`, 3)].join('\n'), { products: PRODUCTS });
    expect(orders.map(x => [x.name, x.from.name, x.doubts.includes('sender')])).toEqual([['김보기', '정보기', true], ['이보기', '정보기', true], ['최보기', '정보기', false]]);
    expect(senders).toEqual([]);
  });
});

describe('말하듯 적은 글', () => {
  const PLAIN = [['감귤 5kg'], ['감귤 10kg'], ['한라봉 3kg']].map(([name]) => ({ name }));
  const say = (text, products = []) => gather(text, { products }).orders.map(x => [x.items.map(y => `${y.name}×${y.qty}`).join(), x.doubts.includes('again')]);

  it('\'저번에 보낸 주소로\' 같은 말은 상품 이름이 아니라 지난 주소로 보내 달라는 말이다', () => {
    for (const text of ['저번에 보낸 주소로 감귤 5키로 두 개 보내주세요', '감귤 5키로 두 개 지난번 주소로 보내주세요', '예전 그 주소로 감귤 5키로 두 개요']) {
      expect(say(text, PLAIN), text).toEqual([['감귤 5kg×2', true]]);
    }
    expect(say('지난번이랑 똑같이 감귤 5키로 하나요')).toEqual([['감귤 5키로×1', false]]);
    expect(say('같은 주소로 하나 더요')).toEqual([['×1', true]]); // 무엇인지는 적혀 있지 않다
  });

  it('크기도 개수도 없이 나온 상품 이름은 이야기일 뿐이고, 개수를 적은 것만 주문이다', () => {
    expect(say('지난번 귤 맛있어서 또 시켜요\n5키로 세 박스요', [{ name: '감귤 5kg', also: '귤' }, { name: '감귤 10kg', also: '귤' }])).toEqual([['감귤 5kg×3', false]]);
    expect(say('감귤 맛있어요! 감귤 5kg 2박스, 한라봉 3kg 1박스', PLAIN)).toEqual([['감귤 5kg×2,한라봉 3kg×1', false]]);
  });

  it('손님이 돌려보낸 글에 남은 채우지 않은 칸은 읽지 않는다', () => {
    expect(gather('받는 분: 김보기\n전화번호: 010-0000-0001\n주소: 서울 중구 세종대로 110\n상품: 감귤 5kg 1박스\n배송 메시지: \n보내는 분: \n보내는 분 전화번호: ', { products: PLAIN }).orders).toMatchObject([{ name: '김보기', note: '', from: { name: '', phone: '' }, doubts: [] }]);
  });
});

describe('카카오톡 대화에서 주문 읽기', () => {
  const order = (who, name, phone) => [`${who}`, `${name} 010-0000-${phone} 서울 중구 세종대로 110`, '감귤 5kg 1박스'];
  const [one, two] = [order('귤맘', '홍길동', 1001), order('행복', '이영희', 1002)];
  const pc = `한빛농원 단골 님과 카카오톡 대화
저장한 날짜 : 2027-01-20 18:00:00

--------------- 2027년 1월 20일 수요일 ---------------
[${one[0]}] [오전 9:10] ${one[1]}
[${two[0]}] [오전 9:11] ${two[1]}
[${one[0]}] [오전 9:12] ${one[2]}
[${two[0]}] [오전 9:12] ${two[2]}
[한빛농원] [오전 9:15] 네 감사합니다
홍길동 010-0000-9999 서울 중구 세종대로 1 감귤 5kg 9박스 맞으시죠?`;
  const android = `2027년 1월 20일 오전 9:10
2027년 1월 20일 오전 9:10, ${one[0]} : ${one[1]}
2027년 1월 20일 오전 9:11, ${two[0]} : ${two[1]}
2027년 1월 20일 오전 9:12, ${one[0]} : ${one[2]}
2027년 1월 20일 오전 9:12, ${two[0]} : ${two[2]}
2027년 1월 20일 오전 9:15, 한빛농원 : 네 감사합니다`;
  const iphone = android.replace(/2027년 1월 20일/g, '2027. 1. 20.');

  it.each([['컴퓨터', pc], ['안드로이드', android], ['아이폰', iphone]])('%s에서 내보낸 대화: 섞여서 온 말풍선을 사람마다 잇는다', (_, text) => {
    const { orders, rest } = read(text, { me: '한빛농원' });
    expect(orders.map(x => `${x.who} ${say(x)}`)).toEqual([
      '귤맘 홍길동 | 010-0000-1001 | 서울 중구 세종대로 110 | 감귤 5kg×1',
      '행복 이영희 | 010-0000-1002 | 서울 중구 세종대로 110 | 감귤 5kg×1',
    ]);
    expect(orders[0].day).toBe('2027-01-20');
    expect(rest).toEqual([]);
  });

  it('맥에서 내보낸 표', () => {
    const { orders } = read(`Date,User,Message
2027-01-20 09:10:00,"귤맘","홍길동 010-0000-1001
서울 중구 세종대로 110"
2027-01-20 09:12:00,"귤맘","감귤 5kg 1박스 ""특""으로요"
2027-01-20 09:15:00,"한빛농원","네"`, { me: '한빛농원' });
    expect(orders.map(x => `${x.who} ${x.day} ${x.name} ${x.items[0].name}`)).toEqual(['귤맘 2027-01-20 홍길동 감귤 5kg']);
  });

  it('밴드 댓글에 딸려 온 줄은 주문이 아니다', () => {
    const { orders } = read('귤맘\n홍길동 010-0000-1001 서울 중구 세종대로 110 감귤 5kg 1박스\n3분 전\n답글쓰기\n이영희 010-0000-1002 부산 연제구 중앙대로 1001 감귤 5kg 2박스\n좋아요');
    expect(orders.map(x => `${x.name} ${x.items[0].qty} ${x.left.join()}`.trim())).toEqual(['홍길동 1', '이영희 2']);
  });

  it('대화에 나온 이름을 많이 쓴 차례로 알려 준다', () => {
    expect(namesOf(talkOf(pc)).sort()).toEqual(['귤맘', '한빛농원', '행복']);
    expect(namesOf(talkOf('감귤 5kg 1박스요'))).toEqual([]);
  });

  it('고른 날부터 온 글만 읽는다', () => {
    const text = `--------------- 2027년 1월 18일 월요일 ---------------\n[가] [오전 9:10] ${one[1]} ${one[2]}\n--------------- 2027년 1월 20일 수요일 ---------------\n[나] [오전 9:10] ${two[1]} ${two[2]}`;
    const names = since => gather(talkOf(text), { products: PRODUCTS, since }).orders.map(x => [x.name, x.day]);
    expect(names('')).toEqual([['홍길동', '2027-01-18'], ['이영희', '2027-01-20']]);
    expect(names('2027-01-19')).toEqual([['이영희', '2027-01-20']]);
  });

  it('사진만 보낸 분도 알려 준다', () => {
    const { orders, pictures } = read(`[귤맘] [오전 9:10] 사진\n[${two[0]}] [오전 9:11] ${two[1]}\n[${two[0]}] [오전 9:12] ${two[2]}`);
    expect(orders).toHaveLength(1);
    expect(pictures.map(x => x.who)).toEqual(['귤맘']);
  });
});

describe('상품과 개수', () => {
  const items = (text, more = { products: PRODUCTS }) => itemsIn(text, more).items.map(x => `${x.name}×${x.qty}${x.doubt ? ` ${x.doubt}` : ''}`).join(', ');

  it('적는 버릇이 달라도 같은 상품으로 읽는다', () => {
    ['감귤 5kg 2박스', '감귤5키로2박스', '귤 5kg 두 박스', '밀감 5kg x2', '감귤(5kg) 2', '감귤 5kg 2상자요', '감귤 5kg : 2', '감귤 5키로 두개'].forEach(x => expect(items(x), x).toBe('감귤 5kg×2'));
  });

  it('여러 상품을 한 줄에 적어도 나눈다', () => {
    expect(items('감귤 5kg 1박스, 한라봉 3kg 2박스')).toBe('감귤 5kg×1, 한라봉 3kg×2');
    expect(items('감귤 5kg 1박스 한라봉 3kg 2박스')).toBe('감귤 5kg×1, 한라봉 3kg×2');
    expect(items('감귤 5kg랑 한라봉 3kg 한 박스씩')).toBe('감귤 5kg×1, 한라봉 3kg×1');
  });

  it('값은 개수로 보지 않는다', () => {
    expect(items('감귤 5kg 2박스 50,000원')).toBe('감귤 5kg×2');
    expect(items('감귤 5kg 25,000원 2박스')).toBe('감귤 5kg×2');
  });

  it('상품 이름에 든 숫자는 개수가 아니다', () => {
    expect(items('배즙 30포 2박스', {})).toBe('배즙 30포×2 qty'); // 숫자 둘이 붙어 있으면 보시게 한다
    expect(items('참기름 20개입 3박스', {})).toBe('참기름 20개입×3');
  });

  it('여러 상품과 비슷하면 고르게 한다', () => {
    const [one] = itemsIn('감귤 2박스', { products: PRODUCTS }).items;
    expect(one.doubt).toBe('many');
    expect(one.many).toEqual(['감귤 5kg', '감귤 10kg']);
    expect(productOf('사과 5kg', PRODUCTS)).toBeUndefined();
  });
});

describe('주소에 이어 적은 말', () => {
  const ADDRESS = '세종 한누리대로 2130 101동 1203호';
  it.each(['입니다', ' 입니다', '이에요', '예요', '요', '로요', '로 보내주세요', ' 로 부탁드려요', '로 바꿔주세요', '이고요', '로도 보내 주세요'])('주소 끝의 ‘%s’는 주소가 아니다', (end) => {
    [`${ADDRESS}${end}`, `주소는 ${ADDRESS}${end}`, `주소: ${ADDRESS}${end}`].forEach((line) => {
      expect(read(`김보기 010-0000-0001 감귤 5kg 2박스\n${line}`).orders.map(x => [x.name, x.address, x.items.map(y => y.qty)]), line).toEqual([['김보기', ADDRESS, [2]]]);
    });
  });

  it.each(['바뀌었어요 ', '변경이요: ', '변경 부탁드립니다. ', '잘못 보냈어요 ', '다시 보내드려요 ', '수정: ', '아래로 부탁드려요 ', '여기로 보내주세요 '])('주소 이름표 뒤의 ‘%s’도 주소가 아니다', (start) => {
    const [order, ...more] = read(`김보기 010-0000-0001 감귤 5kg 2박스\n주소 ${start}세종 한누리대로 2130 (어진동)`).orders;
    expect([order.name, order.address, order.items.length, more.length]).toEqual(['김보기', '세종 한누리대로 2130 (어진동)', 1, 0]);
  });

  it('길 이름과 다음 줄의 동호수는 그대로 읽는다', () => {
    const first = text => read(`김보기 010-0000-0001 감귤 5kg 2박스\n${text}`).orders[0].address;
    expect(first('경기 안산시 단원구 공단10로 22')).toBe('경기 안산시 단원구 공단10로 22');
    expect(first('서울 강남구 학동로 343')).toBe('서울 강남구 학동로 343');
    expect(first('성남시 수정구 산성대로 215')).toBe('성남시 수정구 산성대로 215');
    expect(first('세종 한누리대로 2130\n보기아파트 101동 1203호로 보내주세요')).toBe('세종 한누리대로 2130 보기아파트 101동 1203호');
    expect(first('서울 중구 세종대로 110 말고 세종 한누리대로 2130으로 보내주세요')).toBe('세종 한누리대로 2130');
  });
});

describe('나중에 고쳐 보낸 말', () => {
  const FIRST = '김보기 010-0000-0001\n서울 중구 세종대로 110\n감귤 5kg 2박스';
  const [OLD, NEW] = ['서울 중구 세종대로 110', '세종 한누리대로 2130'];
  const after = text => read(`${FIRST}\n${text}`).orders.map(x => [x.phone, x.address, x.items.map(y => `${y.name}×${y.qty}`).join(), x.was, x.doubts, x.left]);

  it.each([
    `주소 바뀌었어요 ${NEW}`, `주소 변경이요: ${NEW}`, `아까 주소 잘못 보냈어요 ${NEW}으로 보내주세요`, `죄송해요 주소가 ${NEW} 이에요`, `이사했어요 새 주소는 ${NEW}입니다`,
    `${NEW}으로 바꿔주세요`, `배송지 변경 부탁드립니다\n${NEW}`, `${NEW}\n이 주소로 바꿔주세요`, `바뀐 주소: ${NEW}`,
  ])('주소: %s', (text) => {
    expect(after(text)).toEqual([['010-0000-0001', NEW, '감귤 5kg×2', { address: OLD, zip: '' }, ['newaddr'], []]]);
  });

  it.each(['전화번호 바뀌었어요 010-0000-0009', '번호 잘못 적었어요 010-0000-0009 입니다', '010-0000-0009로 번호 바꿔주세요', '연락처 변경: 010-0000-0009'])('전화: %s', (text) => {
    expect(after(text)).toEqual([['010-0000-0009', OLD, '감귤 5kg×2', { phone: '010-0000-0001' }, ['newphone'], []]]);
  });

  it.each([['3박스로 바꿔주세요', '감귤 5kg×3'], ['네 박스로 해주세요', '감귤 5kg×4'], ['아니다 3박스요', '감귤 5kg×3'], ['수량 변경이요 3개로 부탁드려요', '감귤 5kg×3'], ['감귤 5kg 3박스로 변경할게요', '감귤 5kg×3'], ['한라봉 3kg 1박스로 바꿔주세요', '한라봉 3kg×1'], ['감귤 5kg 말고 한라봉 3kg으로 바꿔주세요', '한라봉 3kg×2']])('상품: %s', (text, items) => {
    expect(after(text)).toEqual([['010-0000-0001', OLD, items, { items: '감귤 5kg 2개' }, ['newitem'], []]]);
  });

  it('더하거나 물리는 말은 사장님이 보게 한다', () => {
    expect(after('한 박스 더 추가요')).toEqual([['010-0000-0001', OLD, '감귤 5kg×2,감귤 5kg×1', {}, ['change'], ['더 추가요']]]);
    expect(after('취소할게요').map(x => x[4])).toEqual([['change']]);
    expect(after(`주소 바뀌었어요 ${NEW}\n그리고 한 박스 취소해 주세요`).map(x => [x[1], x[4]])).toEqual([[NEW, ['newaddr', 'change']]]);
  });

  it('두 번 고치면 마지막 것이 맞다', () => {
    expect(after(`주소 잘못 적었어요 대전 서구 둔산로 100\n아 죄송해요 ${NEW}이에요`).map(x => x[1])).toEqual([NEW]);
  });

  it('동호수를 따로 적으면 주소에 붙인다', () => {
    ['101동 1203호요', '동호수는 101동 1203호입니다'].forEach(text => expect(after(text)).toEqual([['010-0000-0001', `${OLD} 101동 1203호`, '감귤 5kg×2', {}, [], []]]));
  });

  it('나누어 보내 달라는 말은 고친 것으로 보지 않는다', () => {
    expect(after(`한 박스는 ${NEW}으로 보내주세요`).length).toBe(2);
    expect(after(`${NEW}으로도 한 박스요`).map(x => x[1])).toEqual([OLD, NEW]);
    expect(after(`이보기 010-0000-0002 ${NEW} 감귤 5kg 1박스 주소 바뀐 분이에요`).map(x => x[1])).toEqual([OLD, NEW]);
  });

  it('여러 분의 글 뒤에 이름을 적어 고친 것은 그분의 주문에 넣는다', () => {
    const { orders } = read(`${FIRST}\n\n이보기 010-0000-0002\n부산 연제구 중앙대로 1001\n감귤 5kg 1박스\n\n김보기 주소 바뀌었어요 ${NEW}`);
    expect(orders.map(x => [x.name, x.address, x.doubts])).toEqual([['김보기', NEW, ['newaddr']], ['이보기', '부산 연제구 중앙대로 1001', []]]);
    expect(orders[0].raw).toContain('김보기 주소 바뀌었어요');
  });

  it('카톡에서 한참 뒤에 따로 보낸 말도 그분의 앞 주문에 이어서 읽는다', () => {
    const read = (...list) => gather(list.map(([day, time, text]) => `--------------- 2027년 1월 ${day}일 수요일 ---------------\n[별이맘] [${time}] ${text}`).join('\n'), { products: PRODUCTS });
    const brief = ({ orders, loose }) => [orders.map(x => [x.name, x.address, x.items.map(y => `${y.name}×${y.qty}`).join(), x.doubts.join()]), loose.filter(x => x.ask).map(x => x.raw)];
    const first = [20, '오전 9:10', '감귤 5kg 2박스요 김보기 010-0000-0001 서울 중구 세종대로 110 3층'];
    const [was, now] = ['서울 중구 세종대로 110 3층', '세종 한누리대로 2130'];
    expect(brief(read(first, [20, '오후 1:30', `주소 잘못 보냈어요 ${now}이에요`]))).toEqual([[['김보기', now, '감귤 5kg×2', 'newaddr']], []]);
    expect(brief(read(first, [22, '오후 1:30', `주소 잘못 보냈어요 ${now}이에요`]))).toEqual([[['김보기', now, '감귤 5kg×2', 'newaddr']], []]);
    expect(brief(read(first, [20, '오후 5:30', '한 박스만 취소할게요']))).toEqual([[['김보기', was, '감귤 5kg×2', 'change']], []]);
    expect(brief(read(first, [20, '오후 5:30', '감귤 10kg 1박스도 추가요']))).toEqual([[['김보기', was, '감귤 5kg×2,감귤 10kg×1', 'change']], []]);
    expect(brief(read([20, '오전 9:10', '감귤 5kg 2박스요'], [20, '오후 5:30', `김보기 010-0000-0001 ${was}`]))).toEqual([[['김보기', was, '감귤 5kg×2', '']], []]);
    expect(brief(read(first, [30, '오후 5:30', '취소할게요']))).toEqual([[['김보기', was, '감귤 5kg×2', '']], ['취소할게요']]); // 열흘 뒤의 말은 이 주문의 것인지 모른다
    expect(brief(read(first, [20, '오후 5:30', '잘 받았습니다 감사합니다']))).toEqual([[['김보기', was, '감귤 5kg×2', '']], []]);
    expect(read(first, [21, '오전 9:10', '감귤 10kg 1박스 이보기 010-0000-0002 부산 연제구 중앙대로 1001']).orders).toHaveLength(2); // 다 적힌 글은 새 주문이다
  });

  it('다 적힌 말풍선은 따로 한 주문이고, 고친다는 말은 앞 주문의 것이다', () => {
    const read = (...list) => gather(list.map((text, i) => `[별이맘] [오전 9:${10 + i}] ${text}`).join('\n'), { products: PRODUCTS }).orders.map(x => [x.name, x.address, x.items.map(y => `${y.name}×${y.qty}`).join(), x.doubts.join()]);
    const [kim, lee] = [['김보기 010-0000-0001', '서울 중구 세종대로 110', '감귤 5kg 2박스'], '이보기 010-0000-0002\n부산 연제구 중앙대로 1001\n한라봉 3kg 1박스'];
    const two = [['김보기', '서울 중구 세종대로 110', '감귤 5kg×2', ''], ['이보기', '부산 연제구 중앙대로 1001', '한라봉 3kg×1', '']];
    expect(read(...kim, lee)).toEqual(two);
    expect(read(...kim, '감사합니다', lee, '문앞에 놔주세요')).toEqual(two);
    expect(read(...kim, '취소할게요', lee)).toEqual([[...two[0].slice(0, 3), 'change'], two[1]]);
    expect(read(...kim, '죄송해요 주소가 세종 한누리대로 2130이에요', lee)).toEqual([['김보기', '세종 한누리대로 2130', '감귤 5kg×2', 'newaddr'], two[1]]);
    expect(read(...kim, '세 박스로 해주세요', ...lee.split('\n'))).toEqual([['김보기', '서울 중구 세종대로 110', '감귤 5kg×3', 'newitem'], two[1]]);
    expect(read('감귤 5kg 2박스 주문할게요', lee)).toEqual([['이보기', '부산 연제구 중앙대로 1001', '감귤 5kg×2,한라봉 3kg×1', 'mix']]); // 앞의 상품이 이분의 것인지 물어본다
    expect(read(`${kim.join('\n')}\n보내는 분 정보기 010-0000-0005`, lee).length).toBe(2);
  });

  it('이름이 수정이어도 고친다는 말로 보지 않는다', () => {
    ['김수정', '박정정', '최변경'].forEach(name => expect(read(`${name} 010-0000-0001\n${OLD}\n감귤 5kg 2박스`).orders.map(x => [x.name, x.doubts]), name).toEqual([[name, []]]));
  });
});
