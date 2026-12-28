// 다음 달에 다시 묻지 않게 이 브라우저에 남겨 두는 것: 회사 이름(firm)과 그때 대장에 적혀 있던 이름(from), 고친 칸의 뜻, 항목마다 고른 것
// 직원의 이름, 금액, 시간, 주민등록번호는 남기지 않는다. 글로 적은 계산방법은 모두에게 달마다 같은 것만 남긴다
import { FOLLOW, PLAIN, SURNAMES, givenLike } from '../mask/words.js';
import { unnumbered } from './amount.js';
import { flat, spaced } from './labels.js';

const KEY = 'too-liz.payslip';
const MOST = 80; // 칸과 항목은 이만큼만
const FIRMS = 5; // 다른 회사의 것은 이만큼만
export const empty = () => ({ firm: '', from: '', kinds: {}, items: {} });

// ---- 남겨도 되는 글인지
// 달마다 같은 숫자: 209시간, 3%, 기본급의 1/30, 1.5배
const SAME = [
  /(?:209|226|243)\s*(?:시간)?/g,
  /\d+(?:\.\d+)?\s*(?:%|퍼센트)/g,
  /(?:의|[×x*÷])\s*[1-9]\s*\/\s*(?:[2-8]|10|12|3[01]|209|226|243|365)(?![\d,./]|\s*(?:시간|h|일|월))/gi,
  /(?:[012]\.5|[123])\s*배/g,
];
const TIMES = /[×x*]\s*(?:[012]\.5|[12](?:\.0)?)(?![\d.,]|\s*(?:시간|분|일|회|건|공수|명|개|만|천|원|번|차|주|h))|[012]\.5\s*(?=[×x*])/i; // '× 1.5' 는 하나만 뺀다. 둘이면 하나는 시간이다
// '이틀', '두 시간', '이십만 원', '셋째 주', '크리스마스'. '하루 통상임금', '한 시간' 은 달마다 같다
const WORDS = /이틀|사흘|나흘|닷새|엿새|여드레|아흐레|열흘|보름|반나절|째\s?주|(?:^|[^가-힣])(?:(?:열|스물|서른|마흔)\s?(?:한|두|세|네|다섯|여섯|일곱|여덟|아홉)?|두|세|네|다섯|여섯|일곱|여덟|아홉|스무)\s?(?:시간|번|건|회|분|명|날|주|개|달|차례)|(?:^|[^가-힣])(?:[일이삼사오육칠팔구]?[십백천만])+[일이삼사오육칠팔구]?\s?(?:시간|원|일|건|명)/;
const HOLIDAYS = /크리스마스|성탄절|추석|설날|구정|신정|한글날|개천절|광복절|현충일|어린이날|삼일절|석가탄신일|부처님\s?오신|제헌절|선거일/;
// 이번 달의 시간, 날짜, 금액이 든 글('10시간 × 12,000원 × 1.5')인지. 다음 달에 그대로 찍히면 틀린 명세서가 된다. '총매출의 3%', '기본급 ÷ 209시간 × 1.5' 는 달마다 같다
export function isOnce(x) {
  const text = String(x).normalize('NFKC');
  const left = SAME.reduce((all, shape) => all.replace(shape, ' '), text);
  return /\d/.test(/\d\s*배/.test(text) ? left : left.replace(TIMES, ' ')) || WORDS.test(text) || HOLIDAYS.test(text);
}

// 사람 이름 뒤에 올 수 있는 말인지. '보기가', '보기 대신' 은 이름이고 '보기술' 은 아니다
const isEnd = rest => !/^[가-힣]/.test(rest) || FOLLOW.test(rest);
const ANYONE = /(?:손|고객|회원|환자|선생|사장|대표|원장|점장|실장|팀장|반장|부장|과장|대리|이사|기사|강사|매니저|담당자?|직원|사원|알바|어르신)$/; // '손님', '사장님' 은 누구인지 알 수 없다
// 이 대장에 없는 사람의 이름이 든 듯한 글. '김보기 님', '김씨', '김민수 대신 나온 날'
function isCalled(x) {
  const text = spaced(x);
  const called = Array.from(text.matchAll(/([가-힣]{1,4}|[A-Za-z]{2,20})\s*([님씨])/g)).some(([, name, call]) => call === '님' ? !ANYONE.test(name) && !PLAIN.has(name) : name.length > 1 ? !/[날말]$/.test(name) : SURNAMES.includes(name));
  return called || text.split(/[^가-힣]+/).some(word => word.length > 2 && SURNAMES.includes(word[0]) && givenLike(word.slice(1, 3)) && ![2, 3].some(n => PLAIN.has(word.slice(0, n))) && isEnd(word.slice(3)));
}
// 이 사람들의 이름이 든 글인지 보는 함수를 만든다. '보기가 나온 날', '하늘 씨' 처럼 성 없이 적은 것까지 본다. 사람이 수만이어도 글의 토막만 찾아본다
export function finder(names) {
  const [whole, given, parts] = [new Set(), new Set(), new Set()];
  names.forEach((name) => {
    const text = flat(name).toLowerCase();
    if (/[a-z]/.test(text)) {
      spaced(name).toLowerCase().split(/[^a-z]+/).forEach(x => x.length > 2 && parts.add(x));
    }
    else if (text.length === 2) {
      given.add(text);
    }
    else if (text) {
      whole.add(text);
      text.length < 5 && given.add(text.slice(-2));
    }
  });
  const long = Array.from(whole).reduce((most, x) => Math.max(most, x.length), 0);
  return (x) => {
    const [text, tight] = [spaced(x).toLowerCase(), flat(x).toLowerCase()];
    const has = (all, n) => Array.from({ length: Math.max(0, all.length - n + 1) }, (_, i) => i);
    return text.split(/[^a-z]+/).some(word => parts.has(word))
      || Array.from({ length: Math.max(0, long - 2) }, (_, i) => i + 3).some(n => has(tight, n).some(i => whole.has(tight.slice(i, i + n))))
      || has(text, 2).some(i => given.has(text.slice(i, i + 2)) && !/[가-힣]/.test(text[i - 1] ?? '') && isEnd(text.slice(i + 2)));
  };
}
// 모두에게 달마다 같은 글인지. 이것만 남기고, 다른 달로 옮긴다
export const isLasting = (x, isNamed = () => false) => !isOnce(x) && !isCalled(x) && !isNamed(x);

// ---- 어느 회사의 것인지
const firmly = x => flat(x).replace(/주식회사|유한회사|\(주\)|\(유\)|㈜/g, '').toLowerCase();
// 두 이름이 서로 다른 회사인지. 한쪽을 모르거나 '별빛상사' 와 '별빛상사 본점' 이면 다르다고 하지 않는다
export function isOther(a, b) {
  const [one, two] = [firmly(a), firmly(b)];
  return Boolean(one && two) && !one.includes(two) && !two.includes(one);
}
// 남겨 둔 것 가운데 이 회사의 것을 맨 앞에 둔다. 다른 회사에서 고른 것은 섞어 쓰지 않는다
export function turnTo(data, firm) {
  const { more = [], ...top } = data;
  const isTheirs = x => isOther(x.from || x.firm, firm) && isOther(x.firm || x.from, firm);
  if (!isTheirs(top)) {
    return data;
  }
  const mine = more.find(x => !isTheirs(x));
  return { ...(mine ?? { ...empty(), from: firm }), more: [top, ...more.filter(x => x !== mine)] };
}

// ---- 읽고 쓰기
const isText = x => typeof x === 'string' && x.length < 200;
const isMap = x => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
const isTitle = x => x.length < 120 && unnumbered(x) === x && !isCalled(x) && !/\d[\d,]{3}/.test(x); // '김보기 대타수당' 처럼 이름이 든 칸도 있고, 제목 줄에 금액이 적힌 칸도 있다
const some = (map, keep) => isMap(map) ? Object.fromEntries(Object.entries(map).filter(([key, x]) => isTitle(key) && isMap(x)).slice(-MOST).map(([key, x]) => [key, keep(x)]).filter(([, x]) => Object.keys(x).length)) : {};
const pick = tests => x => Object.fromEntries(Object.entries(tests).filter(([key, test]) => x[key] !== undefined && test(x[key])).map(([key]) => [key, x[key]]));
const isOf = (...list) => x => list.includes(x);
const isYes = x => typeof x === 'boolean';

function cleanOne(data) {
  const { firm, from, kinds, items } = data ?? {};
  return {
    firm: isText(firm) ? unnumbered(firm) : '',
    from: isText(from) ? unnumbered(from) : '',
    kinds: some(kinds, pick({ kind: isText, key: isText, called: x => isText(x) && isLasting(x), beyond: isYes })),
    items: some(items, pick({ varies: isYes, how: isOf('hours', 'text'), by: isOf(1.5, 1, 2, 0.5, 2.5), unit: isOf('시간', '일'), text: x => isText(x) && isLasting(x) })),
  };
}
// 남길 것만 추린다. more: 다른 회사의 것들
export function clean(data) {
  const more = (Array.isArray(data?.more) ? data.more : []).map(cleanOne).filter(({ firm, kinds, items }) => firm || Object.keys(kinds).length || Object.keys(items).length).slice(0, FIRMS);
  return { ...cleanOne(data), ...(more.length ? { more } : {}) };
}

export function forget() {
  try {
    localStorage.removeItem(KEY);
  }
  catch {
    // 남은 것도 없다
  }
}
export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(clean(data)));
  }
  catch {
    // 저장이 막힌 브라우저에서는 이번에만 쓴다
  }
}
export function load() {
  try {
    const text = localStorage.getItem(KEY);
    const data = clean(JSON.parse(text));
    text && JSON.stringify(data) !== text && save(data); // 앞서 남은 이름과 시간은 읽을 때 바로 지운다
    return data;
  }
  catch {
    return empty(); // 저장이 막힌 브라우저이거나 남은 것이 깨졌다
  }
}
