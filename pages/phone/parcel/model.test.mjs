// 모은 주문의 꼴과 셈: 살펴볼 까닭, 또 넣은 것 가려내기, 합치기, 손님에게 보낼 글, 택배 엑셀에 넣을 줄
import { describe, expect, it } from 'vitest';
import { FROM, basicForm, fill } from '../../ship/form.js';
import { parcels } from '../../ship/orders.js';
import { gather } from './gather.js';
import { askText, byDay, clean, earlier, empty, fromReading, isBlank, isUnsure, joined, linesOf, listText, mates, merge, newOrder, noRoom, others, reasons, renames, search, settled, shippedText, sortFresh, strangers, toPack, trackText, withoutForm } from './model.js';
import { long, short } from './why.js';

const PRODUCTS = [{ name: '감귤 5kg', also: '밀감' }, { name: '감귤 10kg', also: '' }, { name: '한라봉 3kg', also: '' }];
const read = (text, more = {}) => gather(text, more).orders.map(fromReading);
let made = 0;
const order = (values = {}) => ({ ...newOrder(), id: `o${made += 1}`, no: `0120-${String(made).padStart(3, '0')}`, wrote: '2027-01-20', name: '김보기', phone: '010-0000-0001', address: '서울 중구 세종대로 110', items: [{ name: '감귤 5kg', qty: 1, doubt: '', many: [] }], ...values });
const keys = x => reasons(x).map(y => y.key);

describe('살펴볼 까닭', () => {
  it('다 적힌 주문에는 없고, 빠진 것마다 하나씩 나온다', () => {
    expect(keys(order())).toEqual([]);
    expect(isUnsure(order())).toBe(false);
    expect(keys(order({ name: '', phone: '', address: '', items: [] }))).toEqual(['name', 'nophone', 'noaddress', 'noitem']);
    expect(keys(order({ phone: '010-0000-01' }))).toEqual(['phone']);
    expect(keys(order({ address: '서울 중구 세종대로' }))).toEqual(['door']);
    expect(keys(order({ address: '중구 중앙대로 100' }))).toEqual(['province']);
    expect(keys(order({ items: [{ name: '', qty: 2, doubt: '', many: [] }, { name: '귤', qty: 1, doubt: 'qty', many: [] }] }))).toEqual(['item-blank', 'item-qty']);
  });

  it('여러 집이 사는 곳인데 동과 호수가 없으면 알린다', () => {
    expect(['대전 서구 둔산로 100 보기아파트', '세종 한누리대로 2130 래미안보기', '서울 중구 세종대로 110 보기오피스텔 (태평로1가)'].map(noRoom)).toEqual([true, true, true]);
    expect(['대전 서구 둔산로 100 보기아파트 101동 1203호', '서울 중구 세종대로 110', '서울 중구 세종대로 110 3층', '부산 연제구 중앙대로 1001 보기빌라 302호'].map(noRoom)).toEqual([false, false, false, false]);
  });

  it('확인했거나 보낸 주문은 살펴볼 것이 아니다', () => {
    const one = order({ phone: '' });
    expect(isUnsure(one)).toBe(true);
    expect(isUnsure({ ...one, checked: true })).toBe(false);
    expect(isUnsure({ ...one, sent: '2027-01-20' })).toBe(false);
  });

  it('고친 칸에 걸린 까닭만 풀린다', () => {
    expect(settled(['names', 'who', 'again', 'shared', 'sender'], ['name'])).toEqual(['again', 'shared', 'sender']);
    expect(settled(['names', 'again', 'mix'], ['address', 'items'])).toEqual(['names', 'mix']);
    expect(settled(['mix', 'change'], ['name', 'phone', 'address', 'items', 'from'])).toEqual(['mix', 'change']); // 글 전체에 걸린 것은 사람이 보아야 풀린다
  });

  it('읽을 때 붙은 까닭을 모두 사람의 말로 적을 수 있다', () => {
    const one = order({ name: '박보기', phone: '010-00', from: { name: '최보기', phone: '' }, items: ['qty', 'many', 'new', 'size', 'maybe'].map(doubt => ({ name: '감귤', qty: 1, doubt, many: ['감귤 5kg'] })), was: { address: '서울 중구 세종대로 110', phone: '010-0000-0001', items: '감귤 5kg 2개' }, doubts: ['names', 'maybe', 'who', 'self', 'lent', 'again', 'shared', 'total', 'sender', 'mix', 'newaddr', 'newphone', 'newitem', 'change', 'resent', 'twice'] });
    const list = [...reasons(one), ...reasons(order({ name: '', phone: '', address: '', items: [] })), ...reasons(order({ address: '세종 한누리대로 2130 보기아파트' }))];
    expect(list.length).toBe(27);
    list.forEach((x) => {
      const at = keys(one).includes(x.key) ? one : order();
      expect(short(x)).toMatch(/^[가-힣·\s]{3,9}$/);
      expect(long(x, at)).toMatch(/[.’]$/);
      expect(long(x, at)).not.toMatch(/undefined|null|을\(를\)|\(이\)/);
    });
    expect(long({ key: 'names' }, one)).toBe('이름이 둘 이상 적혀 있어서 ‘박보기’를 받는 분으로 넣었습니다.');
  });
});

describe('또 붙여 넣은 글', () => {
  const TEXT = '김보기 010-0000-0001\n서울 중구 세종대로 110\n감귤 5kg 2박스\n\n이보기 010-0000-0002\n부산 연제구 중앙대로 1001\n감귤 10kg 1박스';
  const list = read(TEXT);

  it('아직 보내지 않은 주문과 같은 글은 뺀다. 모양이 달라도 받는 분과 상품이 같으면 같은 주문이다', () => {
    const orders = [{ ...list[0], id: 'a', wrote: '2027-01-10' }];
    const again = read('감귤 5kg 2박스 / 김보기 / 서울 중구 세종대로 110 / 01000000001\n\n이보기 010-0000-0002\n부산 연제구 중앙대로 1001\n감귤 10kg 1박스');
    const { fresh, twins } = sortFresh(again, orders, '2027-01-20');
    expect([fresh.map(x => x.name), twins.map(x => x.name)]).toEqual([['이보기'], ['김보기']]);
  });

  it('개수나 주소가 다르면 다른 주문이다', () => {
    const orders = [{ ...list[0], id: 'a' }];
    const next = read('김보기 010-0000-0001\n서울 중구 세종대로 110\n감귤 5kg 3박스\n\n김보기 010-0000-0001\n대전 서구 둔산로 100\n감귤 5kg 2박스');
    expect(sortFresh(next, orders, '2027-01-20').fresh.length).toBe(2);
  });

  it('보낸 지 사흘이 지났으면 새로 시킨 것으로 본다', () => {
    const sent = day => sortFresh(list.slice(0, 1), [{ ...list[0], id: 'a', sent: day }], '2027-01-20').fresh.length;
    expect([sent('2027-01-20'), sent('2027-01-17'), sent('2027-01-16')]).toEqual([0, 0, 1]);
  });

  it('카톡에 적힌 날짜를 알면 그 날짜로 가린다', () => {
    const old = { ...list[0], id: 'a', sent: '2027-01-10', day: '2027-01-09' };
    expect(sortFresh([{ ...list[0], day: '2027-01-09' }], [old], '2027-01-20').twins.length).toBe(1);
    expect(sortFresh([{ ...list[0], day: '2027-01-20' }], [old], '2027-01-20').fresh.length).toBe(1);
  });

  it('한꺼번에 넣은 글 안에서도 똑같은 것은 하나만 남긴다', () => {
    expect(sortFresh([...list, ...list], [], '2027-01-20')).toMatchObject({ fresh: [{ name: '김보기' }, { name: '이보기' }], twins: [{ name: '김보기' }, { name: '이보기' }] });
  });
});

describe('같은 대화를 다시 붙여 넣었을 때', () => {
  const FIRST = '김보기 010-0000-0001\n서울 중구 세종대로 110\n감귤 5kg 2박스';
  const say = (...texts) => texts.map((x, i) => `[별이맘] [오전 9:1${i}] ${x}`).join('\n');
  const start = more => ({ ...newOrder(), ...read(say(FIRST))[0], id: 'a', ...more });
  const again = (old, ...texts) => sortFresh(read(say(FIRST, ...texts)), [old], '2027-01-20', { products: PRODUCTS });

  it('새로 온 글이 있으면 그 주문을 고친다', () => {
    const { fresh, twins, grown } = again(start(), '주소 바뀌었어요 세종 한누리대로 2130', '문 앞에 놔주세요');
    expect([fresh.length, twins.length, grown.length]).toEqual([0, 0, 1]);
    expect(grown[0].old.id).toBe('a');
    expect({ ...start(), ...grown[0].next }).toMatchObject({ name: '김보기', address: '세종 한누리대로 2130', note: '문 앞에 놔주세요', was: { address: '서울 중구 세종대로 110' }, doubts: ['newaddr'], checked: false });
  });

  it('인사만 더 있으면 이미 넣은 주문이다. 취소한다는 말은 놓치지 않는다', () => {
    expect(again(start(), '네 감사합니다')).toMatchObject({ fresh: [], twins: [{ name: '김보기' }], grown: [] });
    expect(again(start(), '취소할게요').grown.map(x => x.next.doubts)).toEqual([['change']]);
  });

  it('손으로 고쳐 둔 칸은 그대로 둔다', () => {
    const typed = start({ name: '김별', items: [{ name: '감귤 10kg', qty: 1, doubt: '', many: [] }], checked: true });
    const { next } = again(typed, '010-0000-0001 말고 010-0000-0009 로 연락 주세요 번호 바뀌었어요').grown[0];
    expect({ ...typed, ...next }).toMatchObject({ name: '김별', items: [{ name: '감귤 10kg', qty: 1 }], checked: false });
  });

  it('이미 보낸 주문이면 새 주문으로 두고 물어본다', () => {
    const { fresh, grown } = again(start({ sent: '2027-01-20' }), '한 박스 더 추가요');
    expect([fresh.length, grown.length]).toEqual([1, 0]);
    expect(reasons(fresh[0]).map(x => x.key)).toContain('resent');
    expect(again(start({ sent: '2027-01-20' }), '감사합니다').twins.length).toBe(1);
  });

  it('다른 분의 글이나 짧은 글이 들어 있다고 같은 주문으로 보지 않는다', () => {
    const old = { ...newOrder(), ...read('감귤 5kg')[0], id: 'a' };
    expect(sortFresh(read('이보기 010-0000-0002 부산 연제구 중앙대로 1001 감귤 5kg'), [old], '2027-01-20', { products: PRODUCTS }).fresh.length).toBe(1);
  });
});

describe('같은 분의 다른 주문', () => {
  it('고쳐 보낸 글만 따로 넣었으면, 합칠 때 그 글의 것이 앞선다', () => {
    const old = order({ raw: '김보기 010-0000-0001 서울 중구 세종대로 110 감귤 5kg 2박스' });
    const [fix] = read('김보기 주소 바뀌었어요 세종 한누리대로 2130').map(x => ({ ...x, id: 'fix' }));
    expect(mates(fix, [old, fix])).toEqual([old]);
    [joined(fix, old), joined(old, fix)].forEach(x => expect(x).toMatchObject({ name: '김보기', phone: '010-0000-0001', address: '세종 한누리대로 2130', was: { address: old.address }, doubts: ['newaddr'], raw: `${old.raw}\n${fix.raw}` }));
    expect(joined(old, fix).items).toEqual(old.items);
  });

  it('한참 뒤에 온 글만 따로 넣어도 같은 분의 주문에 이어서 읽는다', () => {
    const chat = text => gather(`[별이맘] [오후 1:12] ${text}`, { products: PRODUCTS });
    const put = (text, id = 'o1') => chat(text).orders.map(x => ({ ...newOrder(), ...fromReading(x), id: `${id}${x.name}` }));
    const more = (old, text) => {
      const { orders, loose } = chat(text);
      const { fresh, grown, asks: left } = sortFresh(orders.map(fromReading), old, '2027-01-20', { products: PRODUCTS, loose });
      return [fresh.length, grown.map(({ old, next }) => ({ ...old, ...next })).map(x => [x.name, x.address, x.items.map(y => y.qty).join(), x.doubts.join()]), left.map(x => x.raw)];
    };
    const one = put('감귤 5kg 2박스요 김보기 010-0000-0001 서울 중구 세종대로 110 3층');
    expect(more(one, '주소 잘못 보냈어요 세종 한누리대로 2130이에요')).toEqual([0, [['김보기', '세종 한누리대로 2130', '2', 'newaddr']], []]);
    expect(more(one, '취소할게요')).toEqual([0, [['김보기', '서울 중구 세종대로 110 3층', '2', 'change']], []]);
    expect(more([{ ...one[0], sent: '2027-01-20' }], '취소할게요')).toEqual([0, [], ['취소할게요']]); // 이미 보냈으면 그렇다고 알리기만 한다
    expect(more(one, '세종 한누리대로 2130')).toEqual([1, [], []]); // 바꾼다는 말이 없으면 다른 곳에 또 보내는 것일 수 있다

    // 여러 번에 나누어 온 말도 차례로 다 들어간다
    const later = gather('[별이맘] [오전 9:12] 주소 잘못 보냈어요 세종 한누리대로 2130이에요\n[별이맘] [오후 5:12] 한 박스만 취소할게요', { products: PRODUCTS });
    const { fresh, grown: [{ next }], joins } = sortFresh(later.orders.map(fromReading), one, '2027-01-20', { products: PRODUCTS, loose: later.loose });
    expect([fresh.length, joins, next.address, next.doubts, next.raw.split('\n').length]).toEqual([0, 1, '세종 한누리대로 2130', ['newaddr', 'change'], 3]);
    const apart = sortFresh(later.orders.map(fromReading), one, '2027-01-20', { products: PRODUCTS, loose: later.loose, apart: true });
    expect([apart.fresh.map(x => x.address), apart.joins]).toEqual([['세종 한누리대로 2130'], 1]); // 새 주문으로 넣겠다고 하면 그대로 둔다

    const two = put('감귤 5kg 두 곳이요\n김보기 010-0000-0001 서울 중구 세종대로 110\n이보기 010-0000-0002 부산 연제구 중앙대로 1001');
    expect(more(two, '취소할게요')).toEqual([0, [], ['취소할게요']]); // 둘 가운데 누구인지 모른다
    expect(more(two, '이보기 주소 바뀌었어요 세종 한누리대로 2130')).toEqual([0, [['이보기', '세종 한누리대로 2130', '1', 'newaddr,shared']], []]);
  });

  it('대화를 여러 번에 나누어, 겹치게 넣어도 주문은 하나다', () => {
    const say = [[20, '오전 9:10', '안녕하세요 주문할게요'], [20, '오전 9:11', '김보기 010-0000-0001'], [20, '오전 9:12', '서울 중구 세종대로 110 3층'], [20, '오전 9:13', '감귤 5kg 2박스'], [20, '오전 9:20', '감사합니다'], [21, '오후 1:10', '주소 바뀌었어요 세종 한누리대로 2130'], [21, '오후 1:11', '한 박스 추가요']];
    const chat = list => list.map(([day, time, text], i) => `${i && list[i - 1][0] === day ? '' : `--------------- 2027년 1월 ${day}일 수요일 ---------------\n`}[별이맘] [${time}] ${text}`).join('\n');
    const paste = (...cuts) => cuts.reduce((orders, [from, to]) => {
      const { orders: list, loose } = gather(chat(say.slice(from, to)), { products: PRODUCTS });
      const { fresh, grown } = sortFresh(list.map(fromReading), orders, '2027-01-21', { products: PRODUCTS, loose });
      const next = new Map(grown.map(x => [x.old.id, x.next]));
      return [...orders.map(x => ({ ...x, ...next.get(x.id) })), ...fresh.map((x, i) => ({ ...newOrder(), ...x, id: `${from}-${to}-${i}` }))];
    }, []).map(x => [x.name, x.address, x.items.map(y => `${y.name}×${y.qty}`).join(), x.doubts.join()]);
    const [first, last] = [['김보기', '서울 중구 세종대로 110 3층', '감귤 5kg×2', ''], ['김보기', '세종 한누리대로 2130', '감귤 5kg×2,감귤 5kg×1', 'newaddr,change']];
    expect(paste([0, 5])).toEqual([first]);
    expect(paste([0, 5], [0, 5])).toEqual([first]);
    expect(paste([0, 5], [3, 5])).toEqual([first]); // 앞에 넣은 글의 끝만 다시 넣었다
    expect(paste([0, 2], [2, 5])).toEqual([first]); // 한 주문을 둘로 나누어 넣었다
    expect(paste([0, 3], [2, 5])).toEqual([first]);
    for (const cuts of [[[0, 7]], [[0, 5], [0, 7]], [[0, 5], [5, 7]], [[0, 5], [3, 7]], [[0, 2], [2, 6], [5, 7]], [[0, 4], [4, 7], [0, 7]]]) {
      expect([cuts, paste(...cuts)]).toEqual([cuts, [last]]);
    }
  });

  it('카톡의 날짜가 다르면 똑같은 글도 또 시킨 것일 수 있다', () => {
    const chat = day => `--------------- 2027년 1월 ${day}일 수요일 ---------------\n[별이맘] [오전 9:10] 김보기 010-0000-0001 서울 중구 세종대로 110 감귤 5kg 2박스`;
    const [old] = read(chat(20), { products: PRODUCTS });
    const again = day => sortFresh(read(chat(day), { products: PRODUCTS }), [{ ...newOrder(), ...old, id: 'o1' }], '2027-01-21');
    expect([again(20).twins.length, again(20).fresh.length]).toEqual([1, 0]);
    expect(again(21).fresh.map(x => reasons(x).map(y => y.key))).toEqual([['twice']]);
  });

  it('누구의 것인지 모르는 조각은 보내지 않은 주문 가운데서 고르게 한다', () => {
    const [a, b, c] = [order(), order({ sent: '2027-01-20' }), order({ name: '이보기' })];
    const [part] = read('세종 한누리대로 2130').map(x => ({ ...x, id: 'part' }));
    expect(others(part, [a, b, c, part])).toEqual([c, a]);
    expect(others(a, [a, b, c])).toEqual([]);
  });

  it('전에 받은 곳을 새것부터 준다', () => {
    const orders = [order({ address: '대전 서구 둔산로 100' }), order({ address: '울산 남구 중앙로 201', name: '다른 이름' }), order({ name: '이보기', phone: '010-0000-0002', address: '부산 연제구 중앙대로 1001' })];
    expect(earlier(order({ address: '' }), orders).map(x => x.address)).toEqual(['울산 남구 중앙로 201', '대전 서구 둔산로 100']);
    expect(earlier(order({ address: '', phone: '', name: '없는 분' }), orders)).toEqual([]);
  });

  it('빠진 것이 서로 채워지는 둘을 합친다', () => {
    const a = order({ address: '', items: [{ name: '감귤 5kg', qty: 2, doubt: '', many: [] }], raw: '감귤 5kg 2박스요 김보기 010-0000-0001', doubts: ['again'] });
    const b = order({ phone: '', items: [], raw: '김보기 서울 중구 세종대로 110', note: '문 앞' });
    const c = order({ name: '이보기', phone: '010-0000-0002', address: '' });
    expect(mates(a, [a, b, c]).map(x => x.id)).toEqual([b.id]);
    expect(mates(order(), [a, b, c].map(x => ({ ...x, sent: '2027-01-20' })))).toEqual([]);
    const one = { ...a, ...joined(a, b) };
    expect(one).toMatchObject({ name: '김보기', phone: '010-0000-0001', address: '서울 중구 세종대로 110', note: '문 앞', items: [{ name: '감귤 5kg', qty: 2 }], raw: '감귤 5kg 2박스요 김보기 010-0000-0001\n김보기 서울 중구 세종대로 110' });
  });

  it('둘 다 다 적힌 주문이면 합치자고 하지 않는다', () => {
    const [a, b] = [order(), order({ items: [{ name: '한라봉 3kg', qty: 1, doubt: '', many: [] }] })];
    expect(mates(a, [a, b])).toEqual([]);
  });
});

describe('나중에 온 글 붙이기', () => {
  const FIRST = '감귤 5kg 2박스 보내 주세요\n김보기';
  const add = (old, text) => ({ ...old, ...merge(old, read(old.raw)[0], read(`${old.raw}\n${text}`)[0]) });
  const start = () => ({ ...newOrder(), ...read(FIRST)[0], id: 'a' });

  it('빠졌던 전화와 주소가 들어간다', () => {
    const one = add(start(), '010-0000-0001\n서울 중구 세종대로 110');
    expect(one).toMatchObject({ name: '김보기', phone: '010-0000-0001', address: '서울 중구 세종대로 110', items: [{ name: '감귤 5kg', qty: 2 }] });
    expect(isUnsure(one)).toBe(false);
  });

  it('손으로 고친 것은 그대로 두고, 붙인 글에 새로 나온 것은 앞선다', () => {
    const typed = { ...start(), address: '대전 서구 둔산로 100', note: '벨 누르지 마세요', items: [{ name: '감귤 5kg', qty: 3, doubt: '', many: [] }] };
    expect(add(typed, '010-0000-0001')).toMatchObject({ phone: '010-0000-0001', address: '대전 서구 둔산로 100', note: '벨 누르지 마세요', items: [{ qty: 3 }] });
    expect(add(typed, '서울 중구 세종대로 110\n문 앞에 놔주세요')).toMatchObject({ address: '서울 중구 세종대로 110', note: '벨 누르지 마세요 / 문 앞에 놔주세요', items: [{ qty: 3 }] });
  });

  // 카톡 이름은 틀이 있을 때만 안다. 글만 다시 읽으면 잊기 쉽다
  it('카톡 이름을 받는 분으로 넣은 것은 글을 더 붙여도 확인하라고 한다', () => {
    const [chat] = read('[강보기] [오전 9:13] 한라봉 3kg 하나 부탁드려요', { products: PRODUCTS });
    const one = { ...newOrder(), ...chat, id: 'a' };
    expect([one.name, one.doubts]).toEqual(['강보기', ['who']]);
    const next = add(one, '010-0000-0006 세종 한누리대로 2130');
    expect(next).toMatchObject({ name: '강보기', phone: '010-0000-0006', address: '세종 한누리대로 2130', doubts: ['who'] });
    expect(add({ ...one, checked: true }, '010-0000-0006').doubts).toEqual([]); // 이미 맞다고 한 것은 다시 묻지 않는다
    expect(add(one, '받는 분: 박보기 / 010-0000-0003')).toMatchObject({ name: '박보기', doubts: [] });
  });
});

describe('상품 이름', () => {
  it('적어 둔 이름으로 맞추고, 적어 두지 않은 이름을 많이 나온 것부터 알려 준다', () => {
    const item = (name, qty = 1) => ({ name, qty, doubt: 'new', many: [] });
    const orders = [order({ items: [item('밀감 5키로', 2)] }), order({ items: [item('감귤 5kg')] }), order({ items: [item('곶감 1kg'), item('감귤 10키로')] }), order({ items: [item('곶감 1kg')] })];
    expect(renames(orders, PRODUCTS).map(([id, items]) => [id, items.map(x => `${x.name} ${x.qty}`)])).toEqual([[orders[0].id, ['감귤 5kg 2']], [orders[2].id, ['곶감 1kg 1', '감귤 10kg 1']]]);
    expect(renames(orders, [])).toEqual([]);
    expect(strangers(orders, PRODUCTS)[0]).toBe('곶감 1kg');
  });
});

describe('손님과 기사님께 보낼 글', () => {
  it('송장번호를 네 자리씩 끊고, 빈 것은 적지 않는다', () => {
    expect(['123456789012', '1234567890123', '1234-5678', '123456789012, 123456789013', '9400 1234'].map(trackText)).toEqual(['1234-5678-9012', '1234-5678-9012-3', '1234-5678', '1234-5678-9012, 1234-5678-9013', '9400 1234']);
    const shop = { ...empty().shop, name: '보기농장', courier: '우체국택배', phone: '010-0000-0009' };
    expect(shippedText(order({ track: '123456789012' }), shop)).toBe('[보기농장] 택배를 보냈습니다.\n받는 분: 김보기 님\n보낸 것: 감귤 5kg 1개\n택배사: 우체국택배\n송장번호: 1234-5678-9012\n문의: 010-0000-0009');
    expect(shippedText(order({ track: '' }), empty().shop)).toBe('택배를 보냈습니다.\n받는 분: 김보기 님\n보낸 것: 감귤 5kg 1개');
  });

  it('기사님께 보낼 글에는 보내는 분과 메모도 적는다', () => {
    expect(listText([order({ zip: '04524', note: '문 앞', from: { name: '최보기', phone: '010-0000-0004' } })], { name: '보기농장' }, '2027-01-20')).toBe('보기농장 택배 1건 (1월 20일)\n\n1. 김보기 010-0000-0001\n(04524) 서울 중구 세종대로 110\n감귤 5kg 1개\n메모: 문 앞\n보내는 분: 최보기 010-0000-0004');
  });

  // 손님이 양식을 채워 보냈을 때: 통째로, 채운 줄만, 카톡 대화째로
  it('손님이 채워 보낸 양식을 그대로 읽는다', () => {
    const form = askText({ name: '보기농장', products: PRODUCTS });
    const filled = Object.entries({ '상품과 개수: ': '감귤 5kg 2박스, 한라봉 3kg 1박스', '받는 분: ': '이보기', '받는 분 전화번호: ': '01000000002', '주소(동, 호수까지): ': '부산 연제구 중앙대로 1001 보기아파트 101동 1203호', '배송 메시지: ': '경비실에 맡겨 주세요' }).reduce((text, [label, value]) => text.replace(`\n${label}`, `\n${label}${value}`), form);
    const gift = filled.replace('보내는 분: ', '보내는 분: 최보기').replace('보내는 분 전화번호: ', '보내는 분 전화번호: 010-0000-0004');
    const want = { name: '이보기', phone: '010-0000-0002', address: '부산 연제구 중앙대로 1001 보기아파트 101동 1203호', note: '경비실에 맡겨 주세요' };
    for (const text of [filled, `[이보기] [오전 9:12] ${filled}`, filled.split('\n').filter(x => /: ./.test(x)).join('\n')]) {
      const list = read(withoutForm(text), { products: PRODUCTS });
      expect(list.length).toBe(1);
      expect(list[0]).toMatchObject(want);
      expect(list[0].items.map(x => [x.name, x.qty, x.doubt])).toEqual([['감귤 5kg', 2, ''], ['한라봉 3kg', 1, '']]);
      expect(isUnsure(list[0])).toBe(false);
    }
    expect(read(withoutForm(gift), { products: PRODUCTS })).toMatchObject([{ ...want, from: { name: '최보기', phone: '010-0000-0004' } }]);
  });

  it('채우지 않은 양식은 주문이 아니다', () => {
    expect(read(withoutForm(askText({ name: '', products: PRODUCTS })), { products: PRODUCTS })).toEqual([]);
  });
});

describe('택배 엑셀에 넣을 줄', () => {
  const cells = (orders, how = {}) => {
    const form = basicForm({ from: true });
    const at = name => form.columns.findIndex(x => x.name === name);
    form.columns[at('보내는분성명')].value = '보기농장';
    form.columns[at('보내는분전화번호')].value = '01000000009';
    return fill(form, parcels(linesOf(orders), { together: true, ...how }), { today: '2027-01-20' }).slice(1).map(row => Object.fromEntries(form.columns.map((x, i) => [x.name, row[i]])));
  };

  it('같은 분의 주문은 한 상자로 묶고, 상품과 개수를 이어 적는다', () => {
    const [one, ...rest] = cells([order({ no: '0120-001' }), order({ no: '0120-002', items: [{ name: '한라봉 3kg', qty: 2, doubt: '', many: [] }] })]);
    expect(rest).toEqual([]);
    expect(one).toMatchObject({ 받는분성명: '김보기', 받는분전화번호: '010-0000-0001', 받는분주소: '서울 중구 세종대로 110', 품목명: '감귤 5kg - 1개, 한라봉 3kg - 2개', 박스수량: 1, 보내는분성명: '보기농장', 보내는분전화번호: '01000000009' });
    expect(cells([order(), order()], { together: false }).length).toBe(2);
  });

  it('선물은 그분을 보내는 분으로 적는다. 양식이 숫자만 적으면 번호도 숫자만 적는다', () => {
    const [mine, gift] = cells([order(), order({ name: '이보기', phone: '010-0000-0002', from: { name: '최보기', phone: '010-0000-0004' } })]);
    expect([mine.보내는분성명, gift.보내는분성명, gift.보내는분전화번호]).toEqual(['보기농장', '최보기', '01000000004']);
    expect(basicForm({ from: true }).columns.slice(-3).map(x => x.title)).toEqual([FROM.name, FROM.phone, FROM.addr]);
  });

  it('보내는 분이 다르면 같은 분에게 가도 묶지 않는다', () => {
    expect(cells([order({ from: { name: '최보기', phone: '' } }), order({ from: { name: '정보기', phone: '' } })]).map(x => x.보내는분성명)).toEqual(['최보기', '정보기']);
  });

  it('포장할 것을 상품마다 더한다', () => {
    const item = (name, qty) => ({ name, qty, doubt: '', many: [] });
    expect(toPack([order({ items: [item('감귤 5kg', 2), item('한라봉 3kg', 1)] }), order({ items: [item('감귤 5kg', 3)] }), order({ items: [] })])).toEqual([{ name: '감귤 5kg', qty: 5 }, { name: '한라봉 3kg', qty: 1 }]);
  });
});

describe('보낸 주문 찾기', () => {
  const orders = [order({ sent: '2027-01-18', track: '123456789012' }), order({ name: '이보기', phone: '010-0000-0002', sent: '2027-01-20' }), order({ name: '박보기', phone: '010-0000-0003', from: { name: '최보기', phone: '010-0000-0004' }, sent: '2027-01-18' }), order({ name: '강보기' })];
  it('보낸 날로 모으고 새날이 앞에 온다', () => {
    expect(byDay(orders).map(([day, list]) => [day, list.map(x => x.name)])).toEqual([['2027-01-20', ['이보기']], ['2027-01-18', ['김보기', '박보기']]]);
  });
  it('이름, 보내는 분, 전화 끝 네 자리, 송장번호, 상품으로 찾는다', () => {
    const names = words => search(orders, words).map(x => x.name);
    expect([names('이보기'), names('최보기'), names('0004'), names('1234-5678'), names('강 보기'), names('')]).toEqual([['이보기'], ['박보기'], ['박보기'], ['김보기'], ['강보기'], []]);
    expect(names('감귤').length).toBe(4);
    expect(names('5')).not.toEqual([]); // 숫자 한둘은 번호가 아니라 글로 찾는다
  });
});

describe('저장된 것 읽기', () => {
  it('빈 주문을 알아본다', () => {
    expect(isBlank(newOrder())).toBe(true);
    expect(isBlank({ ...newOrder(), items: [{ name: '', qty: 1, doubt: '', many: [] }] })).toBe(true);
    expect(isBlank({ ...newOrder(), note: '문 앞' })).toBe(false);
  });

  it('제대로 적은 것은 그대로, 망가진 것은 맞는 꼴로 고친다', () => {
    const whole = { shop: { name: '보기농장', phone: '010-0000-0009', zip: '63219', address: '제주시 문연로 6', me: '보기농장', courier: '우체국택배', products: PRODUCTS }, made: { day: '2027-01-20', count: 3 }, orders: [order({ doubts: ['mix'], left: ['감사합니다'], sent: '2027-01-20', track: '123456789012', told: '2027-01-21', pictures: 2 })] };
    expect(clean(structuredClone(whole))).toEqual(whole);
    const odd = clean({ shop: { name: 3, products: [null, { name: ' ' }, { name: '감귤', also: 7 }] }, made: 'x', orders: [null, 5, { name: '김보기', phone: 1, items: [{ name: '감귤', qty: 'x' }, 7], from: null, doubts: 'mix', sent: '어제', left: [1, '글'] }] });
    expect(odd.shop).toEqual({ ...empty().shop, products: [{ name: '감귤', also: '' }] });
    expect(odd.made).toEqual({ day: '', count: 0 });
    expect(odd.orders.length).toBe(1);
    expect(odd.orders[0]).toMatchObject({ name: '김보기', phone: '', items: [{ name: '감귤', qty: 1 }], from: { name: '', phone: '' }, doubts: [], sent: '', left: ['글'] });
    expect(odd.orders[0].id).toBeTruthy();
    expect(clean({})).toEqual(empty());
  });
});
