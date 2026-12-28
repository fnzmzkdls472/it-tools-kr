// 빈 양식에 찍을 가게 정보. 무엇을 적을 수 있는지와, 적은 것을 다듬는 법
import { digits, phoneText } from '../core/phone.js';

export const MAX = { name: 30, tel: 20, addr: 70, owner: 20, bizno: 12, permit: 30, mail: 40 };
export const KEYS = Object.keys(MAX);
export const empty = () => Object.fromEntries(KEYS.map(key => [key, '']));

const text = (value, most) => (typeof value === 'string' ? value : '').replace(/\s+/g, ' ').trim().slice(0, most);
export const clean = raw => Object.fromEntries(KEYS.map(key => [key, text(raw[key], MAX[key])]));

// 사업자등록번호는 숫자 열 개다. 다 적었으면 123-45-67890 으로 끊어 준다
function biznoText(value) {
  const found = digits(value).match(/^(\d{3})(\d{2})(\d{5})$/);
  return found ? found.slice(1).join('-') : value.trim();
}

// 칸마다 부르는 이름과, 적은 다음 다듬는 법
export const FIELDS = {
  name: { label: '가게 이름', props: { autocomplete: 'organization' } },
  tel: { label: '전화번호', props: { inputmode: 'tel', autocomplete: 'tel' }, tidy: phoneText },
  addr: { label: '주소', long: true, props: { autocomplete: 'street-address' } },
  owner: { label: '대표자', props: { autocomplete: 'name' } },
  bizno: { label: '사업자등록번호', props: { inputmode: 'numeric' }, tidy: biznoText },
  permit: { label: '등록번호' },
  mail: { label: '전자우편', props: { inputmode: 'email', autocomplete: 'email', autocapitalize: 'none' } },
};
// 양식에 찍힌 말과 같게 부른다
const CALLED = {
  academy: { name: '학원 이름', owner: '원장', permit: '학원 등록번호' },
  proof: { name: '상호' },
  tuition: { name: '학원 이름' },
  dojang: { name: '도장 이름', owner: '관장' },
  kids: { name: '교실 이름' },
  hotel: { permit: '영업 등록번호' },
  expense: { name: '회사 이름' },
  dayoff: { name: '회사 이름' },
  push: { name: '회사 이름' },
  leave: { name: '회사 이름' },
  leaves: { name: '회사 이름' },
  clock: { name: '회사 이름' },
  payslip: { name: '회사 이름' },
  payroll: { name: '회사 이름' },
  car: { name: '상호' },
  risk: { name: '사업장 이름' },
  rule: { name: '사업장 이름', owner: '대표' },
  tbm: { name: '사업장 이름' },
  lesson: { name: '사업장 이름' },
  forklift: { name: '사업장 이름' },
  machines: { name: '사업장 이름' },
  vending: { name: '상호', permit: '영업신고번호' },
};
export const labelOf = (paper, key) => CALLED[paper]?.[key] ?? FIELDS[key].label;

// 한 자리에 찍는 것들. 'all' 은 이름과 전화번호와 주소다
export const partsOf = what => (what === 'all' ? ['name', 'tel', 'addr'] : what.split(' '));
// 이 양식에 찍을 수 있는 것
export const neededBy = places => KEYS.filter(key => places.some(({ what }) => partsOf(what).includes(key)));

// 다른 휴대폰 도구에 이미 적어 둔 가게 정보. read(이름) 은 localStorage 에서 꺼낸 글이다. 앞의 것이 이긴다
const ELSEWHERE = {
  'too-liz.statement': ({ me }) => ({ name: me.name, tel: me.phone, addr: me.address, owner: me.owner, bizno: me.number }),
  'too-liz.tuition': ({ shop }) => ({ name: shop.name, tel: shop.phone, addr: shop.address, owner: shop.owner, bizno: shop.number }),
  'too-liz.claim': ({ shop }) => ({ name: shop.name, tel: shop.phone, addr: shop.place }),
  'too-liz.order': ({ shop }) => ({ name: shop.name, tel: shop.phone }),
  'too-liz.parcel': ({ shop }) => ({ name: shop.name, tel: shop.phone, addr: shop.address }),
  'too-liz.consent': ({ shop, tel }) => ({ name: shop, tel }),
  'too-liz.vehicle': ({ name, no }) => ({ name, bizno: no }),
  'too-liz.notice': ({ shop }) => ({ name: shop }),
  'too-liz.schedule': ({ shop }) => ({ name: shop }),
  'too-liz.closing': ({ shop }) => ({ name: shop }),
  'too-liz.fire': ({ shop }) => ({ name: shop.name, tel: shop.tel, addr: shop.addr, owner: shop.owner }),
  'too-liz.safety': ({ site }) => ({ name: site.name }),
  'too-liz.check': ({ shop }) => ({ name: shop }),
};
export function known(read) {
  const all = Object.entries(ELSEWHERE).map(([key, pick]) => {
    try {
      return clean(pick(JSON.parse(read(key)).data));
    }
    catch {
      return empty(); // 쓴 적이 없는 도구다
    }
  });
  return Object.fromEntries(KEYS.map(key => [key, all.find(one => one[key])?.[key] ?? '']));
}
