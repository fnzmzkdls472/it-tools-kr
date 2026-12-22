// 돈 계산. 엑셀의 ROUND, ROUNDDOWN 과 같은 답이 나온다.

// 소수 계산에 붙는 꼬리를 엑셀처럼 15자리에서 끊는다. 1.005 x 1000 은 1004.9999999999999 가 아니라 1005 다
const tidy = x => Number(x.toPrecision(15));

// 원 단위로 반올림. 0 에서 먼 쪽으로 간다(-2.5 는 -3)
export function round(x) {
  const n = tidy(x);
  return Math.sign(n) * Math.round(Math.abs(n)) + 0; // + 0 은 -0 이 나오지 않게
}

// 원 미만을 버린다. 0 쪽으로 간다(-2.5 는 -2)
export function cut(x) {
  return Math.trunc(tidy(x)) + 0;
}

// 금액을 공급가액과 세액으로 나눈다
// vat: 'out' 금액에 부가세를 더함, 'in' 금액에 부가세가 들어 있음, 'none' 세액을 적지 않음
// up: 세액의 원 미만을 반올림할지. free: 면세인지
export function tax(amount, { vat, up = false, free = false }) {
  const won = up ? round : cut;
  const vatWon = free || vat === 'none' ? 0 : won(amount / (vat === 'in' ? 11 : 10));
  const supply = vat === 'in' ? amount - vatWon : amount;
  return { supply, tax: vatWon, total: supply + vatWon };
}

// '1억 2,000만', '3만5천', '이백만', '1200.5' 를 큰 단위부터 나눈다
const DIGIT = '영일이삼사오육칠팔구';
const NUMBER = String.raw`(\d+\.?\d*|\.\d+)`;
const WRITTEN = /^(-?)(?:([^억만]*)억)?(?:([^억만]*)만)?([^억만]*)$/;
const PART = new RegExp(`^(?:${NUMBER}?천)?(?:${NUMBER}?백)?(?:${NUMBER}?십)?${NUMBER}?$`);

// 만보다 작은 덩어리. '2천5백' 은 2500, 숫자가 없는 '천' 은 1000
function part(text) {
  const m = text.match(PART);
  if (!m) {
    return Number.NaN;
  }
  return ['천', '백', '십'].reduce((sum, unit, i) => sum + (text.includes(unit) ? Number(m[i + 1] ?? 1) * 10 ** (3 - i) : 0), Number(m[4] ?? 0));
}

// 사람이 적은 숫자를 읽는다. '1,200원', '18만원', '5천만', '이백만원' 도 된다. 소수는 셋째 자리까지. 빈칸은 null, 숫자가 아니면 NaN
export function read(text) {
  const s = String(text ?? '').normalize('NFKC').replace(/[,\s원]/g, '').replace(/[영일이삼사오육칠팔구]/g, c => DIGIT.indexOf(c));
  if (!s) {
    return null;
  }
  const [, minus, eok, man, rest] = s.match(WRITTEN) ?? [];
  if (rest === undefined || !/[\d억만천백십]/.test(s)) {
    return Number.NaN;
  }
  const count = said => (said === undefined ? 0 : said === '' ? 1 : part(said));
  // '1억 2천' 과 '1억 2000' 은 1억 2천만 원을 말한다. '1억 2,000원' 처럼 숫자로 끝까지 적었으면 그대로 읽는다
  const short = eok !== undefined && man === undefined && (/[천백십]/.test(rest) || (/^\d{1,4}$/.test(rest) && !/원\s*$/.test(text)));
  const n = count(eok) * 1e8 + count(man) * 1e4 + part(rest) * (short ? 1e4 : 1);
  return Number(`${minus}${n.toFixed(3)}`) + 0;
}

// 1234.5 를 '1,234.5' 로
export function comma(n) {
  const [whole, dot] = String(Math.abs(n)).split('.');
  return (n < 0 ? '-' : '') + whole.replace(/\B(?=(\d{3})+$)/g, ',') + (dot ? `.${dot}` : '');
}
