const VAT_RATE = 0.1;

export interface VatResult {
  supply: number // 공급가액
  vat: number // 부가세
  total: number // 합계금액 (공급가액 + 부가세)
}

// "2천5백"처럼 만보다 작은 덩어리. 앞에 숫자가 없으면 하나로 본다("천" = 1,000). 못 읽으면 NaN.
function parsePart(text: string): number {
  const match = text.match(/^(?:([\d.]*)천)?(?:([\d.]*)백)?(?:([\d.]*)십)?([\d.]+)?$/);
  if (!match) {
    return Number.NaN;
  }
  const [, cheon, baek, sip, rest = '0'] = match;
  const count = (value?: string) => (value === undefined ? 0 : Number(value || 1));
  return count(cheon) * 1000 + count(baek) * 100 + count(sip) * 10 + Number(rest);
}

export function parseAmount(raw: string): number {
  // "1,000,000원", "₩10,000", "110만", "1억 2,000만", "3만 5천", "이백만원"을 읽는다. 못 읽는 글이면 0.
  // 첫 화면(pages/app.js 의 read)도 같은 규칙을 쓴다. 하나를 고치면 둘 다 고친다.
  // 전각 숫자("５０만")는 보통 숫자로 바꾸고, "400.000"의 점은 쉼표로 본다. 원에는 소수가 없다
  const plain = String(raw).normalize('NFKC').replace(/^\s*\d{1,3}(?:\.\d{3})+\s*원?\s*$/, all => all.replace(/\./g, ''));
  // "1월 50만원", "3회 50만원"처럼 다른 수가 섞이면 어느 것이 금액인지 알 수 없어 읽지 않는다
  if (/\d(?:(?![억만천백십원정])[가-힣%/:]|\s*[^\d.,억만천백십원\s][^]*\d)/.test(plain)) {
    return 0;
  }
  const text = plain
    // 한글 숫자는 단위 옆에 있을 때만 바꾼다. "100,000원 이상"의 "이"는 숫자가 아니다
    .replace(/([억만천백십]\s*)?([일이삼사오육칠팔구])(?=\s*(?:([억만천백십원])|$))/g, (all, before = '', digit, after) => (before || after ? `${before}${'일이삼사오육칠팔구'.indexOf(digit) + 1}` : all))
    .replace(/[^0-9.억만천백십원-]/g, '')
    .replace(/^원+|[.-]+$/g, '')
    // "1억 5천"과 "1억 5000"은 1억 5,000만이다
    .replace(/억(?!\d{5})(?:([\d.천백십]+)|([\d.천백십]*[천백십])원)$/, '억$1$2만');
  // 원 뒤에 수가 또 있거나 만 뒤에 다섯 자리 수가 오면 금액이 둘이다. 어느 쪽인지 알 수 없어 읽지 않는다
  const match = text.match(/^(?:([^억만원]*)억)?(?:([^억만원]*)만(?!\d{5}))?([^억만원]*)원?$/);
  if (!match) {
    return 0;
  }
  const [, eok, man, won] = match;
  const count = (value?: string) => (value === undefined ? 0 : parsePart(value || '1'));
  return Math.round(count(eok) * 100000000 + count(man) * 10000 + parsePart(won)) || 0;
}

export function calcFromSupply(supply: number): VatResult {
  const vat = Math.round(supply * VAT_RATE);
  return { supply: Math.round(supply), vat, total: Math.round(supply) + vat };
}

export function calcFromTotal(total: number): VatResult {
  const supply = Math.round(total / (1 + VAT_RATE));
  return { supply, vat: Math.round(total) - supply, total: Math.round(total) };
}

export function formatWon(value: number): string {
  return `${value.toLocaleString('ko-KR')}원`;
}
