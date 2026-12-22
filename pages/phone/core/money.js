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

// '1억', '18만', '3만5천', '1200.5' 를 큰 단위부터 나눈다
const NUMBER = String.raw`(\d+\.?\d*|\.\d+)`;
const WRITTEN = new RegExp(`^(-?)(?:${NUMBER}억)?(?:${NUMBER}만)?(?:${NUMBER}천)?${NUMBER}?$`);

// 사람이 적은 숫자를 읽는다. '1,200원', '18만원' 도 된다. 소수는 셋째 자리까지. 빈칸은 null, 숫자가 아니면 NaN
export function read(text) {
  const s = String(text ?? '').normalize('NFKC').replace(/[,\s원]/g, '');
  if (!s) {
    return null;
  }
  const [, minus, ...said] = s.match(WRITTEN) ?? [];
  if (!said.some(Boolean)) {
    return Number.NaN;
  }
  const n = [1e8, 1e4, 1e3, 1].reduce((sum, unit, i) => sum + unit * Number(said[i] ?? 0), 0);
  return Number(`${minus}${n.toFixed(3)}`) + 0;
}

// 1234.5 를 '1,234.5' 로
export function comma(n) {
  const [whole, dot] = String(Math.abs(n)).split('.');
  return (n < 0 ? '-' : '') + whole.replace(/\B(?=(\d{3})+$)/g, ',') + (dot ? `.${dot}` : '');
}
