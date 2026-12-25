// 이 휴대폰에 저장된 학원 정보와 아이들. 고치는 함수는 늘 새 것으로 바꿔 넣어서, 되돌릴 때 앞의 것이 그대로 남아 있다
import { parts, today } from '../core/day.js';
import { shelf } from '../core/shelf.js';
import { openStore } from '../core/store.js';
import { setShared, shared } from '../core/ui.js';
import { clean, empty, newKid, yearFor, yearOf } from './model.js';

export const store = openStore({
  key: 'too-liz.tuition',
  version: 1,
  guide: 'too-liz.com 교육비납입증명서에 적은 것을 보관하는 글입니다. 고치지 말고 그대로 두세요. 휴대폰을 바꾸거나 적은 것이 사라졌을 때, too-liz.com/phone/tuition-certificate 에서 \'전에 쓰던 자료 불러오기\'로 다시 넣습니다.',
  empty,
  clean,
});

const { find, drop } = shelf(store);
export const kidOf = id => find('kids', id);
export const dropKid = id => drop('kids', [id]);
export const setShop = values => store.change(data => (data.shop = { ...data.shop, ...values }), 0);
export const set = (key, value) => store.change(data => (data[key] = value), 0);

// 보고 있는 해. 고른 해는 그날 하루만 기억한다
export const lastYear = () => parts(today())[0];
export const year = () => (shared.on === today() && shared.year) || yearFor(today());
export const setYear = next => setShared({ year: next, on: today() });

// 아이 하나를 고친다. 그해에 낸 돈이 달라지면 보냈다는 표시를 지운다. 고친 것을 다시 보내야 한다
export const editKid = (id, values) => store.change(data => (data.kids = data.kids.map(kid => (kid.id === id ? { ...kid, ...values } : kid))), 0);
export function editYear(id, y, values) {
  const kid = kidOf(id);
  const fresh = values.won || values.extra ? { sent: '', saved: false } : {};
  kid && editKid(id, { years: { ...kid.years, [y]: { ...yearOf(kid, y), ...values, ...fresh } } });
}

// 이름도 돈도 적지 않은 아이. '아이 적기'를 눌렀다가 그냥 나온 것이다
export const isBlank = ({ name, parent, years }) => !name && !parent && Object.values(years).every(x => x.extra.length === 0 && x.won.every(n => !n));
export function addKid(values = {}) {
  const kid = newKid(values);
  store.change(data => (data.kids = [...data.kids, kid]));
  return kid.id;
}
export const dropBlank = () => store.data.kids.some(isBlank) && store.change(data => (data.kids = data.kids.filter(kid => !isBlank(kid))), 0);

// 읽은 명단(mix 의 list)을 넣는다. 돌려주는 것은 되돌리는 함수
export function putList(list, y) {
  const before = new Map(list.filter(x => x.id).map(({ id }) => [id, kidOf(id)]));
  const next = new Map(list.filter(x => x.id).map(x => [x.id, x]));
  const made = list.filter(x => !x.id).map(({ who, year: one }) => newKid({ ...who, years: { [y]: one } }));
  store.change((data) => {
    data.kids = [...data.kids.map((kid) => {
      const one = next.get(kid.id);
      return one ? { ...kid, ...one.who, years: { ...kid.years, [y]: one.year } } : kid;
    }), ...made];
  }, list.length);
  return () => store.change((data) => {
    const ids = new Set(made.map(kid => kid.id));
    data.kids = data.kids.filter(({ id }) => !ids.has(id)).map(kid => before.get(kid.id) ?? kid);
  });
}

// 보낸 날을 적는다. mark 가 없으면 지운다. 돌려주는 것은 되돌리는 함수
export function markSent(ids, y, mark) {
  const old = new Map(store.data.kids.filter(({ id }) => ids.includes(id)).map(kid => [kid.id, yearOf(kid, y)]));
  const put = get => store.change((data) => {
    data.kids = data.kids.map(kid => (old.has(kid.id) ? { ...kid, years: { ...kid.years, [y]: { ...yearOf(kid, y), ...get(kid.id) } } } : kid));
  }, 0);
  put(() => (mark ? { sent: mark.day, saved: mark.saved } : { sent: '', saved: false }));
  return () => put(id => ({ sent: old.get(id).sent, saved: old.get(id).saved }));
}
