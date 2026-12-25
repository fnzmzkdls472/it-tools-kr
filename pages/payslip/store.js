// 다음 달에 다시 묻지 않게 이 브라우저에 남겨 두는 것: 회사 이름(firm)과 그때 대장에 적혀 있던 이름(from), 고친 칸의 뜻, 항목마다 고른 것
// 직원의 이름, 금액, 시간은 남기지 않는다
const KEY = 'too-liz.payslip';
const MOST = 80; // 칸과 항목은 이만큼만
export const empty = () => ({ firm: '', from: '', kinds: {}, items: {} });
// 이번 달의 시간이나 금액이 든 글('10시간 × 12,000원 × 1.5')인지. 다음 달에 그대로 찍히면 틀린 명세서가 된다. '총매출의 3%', '기본급 ÷ 209시간 × 1.5' 는 달마다 같다
export const isOnce = x => /\d[\d,.]*\s*(?:시간|분|일|회|건|공수|명|개|만|천|원)|\d{3}/.test(String(x).replace(/209\s*(?:시간)?/g, ''));

const isText = x => typeof x === 'string' && x.length < 200;
const isMap = x => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
const some = (map, keep) => isMap(map) ? Object.fromEntries(Object.entries(map).filter(([key, x]) => key.length < 120 && isMap(x)).slice(-MOST).map(([key, x]) => [key, keep(x)]).filter(([, x]) => Object.keys(x).length)) : {};
const pick = tests => x => Object.fromEntries(Object.entries(tests).filter(([key, test]) => x[key] !== undefined && test(x[key])).map(([key]) => [key, x[key]]));
const isOf = (...list) => x => list.includes(x);

export function clean(data) {
  const { firm, from, kinds, items } = data ?? {};
  return {
    firm: isText(firm) ? firm : '',
    from: isText(from) ? from : '',
    kinds: some(kinds, pick({ kind: isText, key: isText, called: isText })),
    items: some(items, pick({ varies: x => typeof x === 'boolean', how: isOf('hours', 'text'), by: isOf(1.5, 1, 2, 0.5, 2.5), unit: isOf('시간', '일'), text: x => isText(x) && !isOnce(x) })),
  };
}

export function load() {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY)));
  }
  catch {
    return empty(); // 저장이 막힌 브라우저이거나 남은 것이 깨졌다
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
export function forget() {
  try {
    localStorage.removeItem(KEY);
  }
  catch {
    // 남은 것도 없다
  }
}
