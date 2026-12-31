// 자동차세와 한꺼번에 낼 때(연납) 깎이는 돈. 화면은 모르고, 원 단위 정수로만 계산한다. 개인과 가게가 쓰는 비영업용만 다룬다
// 근거: 지방세법 제127조(세율, 차령에 따라 깎는 식), 제128조 제3항(연납의 식), 제150조와 제151조(지방교육세 30%는 비영업용 승용차에만), 시행령 제122조(차령), 제125조 제6항(이자율 5%)
// 끝수: 10원 아래는 버린다(지방세 고지서와 같다). 1월분의 마감 1월 31일이 일요일이라 2월 1일까지 받지만, 깎는 날은 법의 식대로 2월 1일부터 센다
export const YEAR = 2027;
export const OLDEST = 2000;
export const TRUCKS = [[1, 28500], [2, 34500], [3, 48000], [4, 63000], [5, 79500], [8, 130500], [10, 157500]]; // [톤까지, 한 해 세금]
export const VAN = 65000; // 소형일반버스. 11인승부터의 승합차
const ELECTRIC = 100000;
const INTEREST = 5; // 퍼센트

const ten = n => Math.floor(Math.round(n * 100) / 1000) * 10; // 소수를 곱해 생긴 끝수를 먼저 없앤다
const perCc = cc => (cc <= 1000 ? 80 : cc <= 1600 ? 140 : 200);

// 차령. half 는 처음 등록한 때가 상반기(1)인지 하반기(2)인지다. [상반기분, 하반기분]
export function ages(year, half) {
  const age = YEAR - year + 1;
  return half === 1 ? [age, age] : [age - 1, age];
}
const cut = n => (n < 3 ? 0 : 5 * (Math.min(n, 12) - 2)); // 깎는 퍼센트

// kind: 'car' | 'electric' | 'truck' | 'van'. 돌려주는 halves 는 지방교육세를 더하기 전의 상반기분과 하반기분이다
export function halves({ kind, cc = 0, ton = 1, year, half = 1 }) {
  if (kind === 'car') {
    const base = cc * perCc(cc) / 2;
    return ages(year, half).map(n => base * (100 - cut(n)) / 100);
  }
  const all = kind === 'electric' ? ELECTRIC : kind === 'van' ? VAN : TRUCKS.find(([most]) => ton <= most)[1];
  return [all / 2, all / 2];
}

export function carTax(car) {
  const [first, second] = halves(car);
  const all = first + second;
  const school = car.kind === 'car' || car.kind === 'electric' ? 30 : 0;
  const pay = (tax) => {
    const own = ten(tax);
    return own + ten(own * school / 100);
  };
  const june = pay(first);
  const december = pay(second);
  const whole = june + december;
  // 언제 한꺼번에 내는지: [달, 깎이기 전 세금에서 빼는 돈]. 9월에는 하반기분만 남아 있다
  const off = [
    [1, all * 334 / 365 * INTEREST / 100],
    [3, all * 275 / 365 * INTEREST / 100],
    [6, second * INTEREST / 100],
    [9, second * 92 / 184 * INTEREST / 100],
  ];
  const ways = off.map(([month, less]) => {
    const now = month === 9 ? june + pay(second - less) : pay(all - less);
    return { month, pay: now, less: Math.max(0, whole - now) };
  });
  return { june, december, whole, ways, once: all <= 100000, cuts: car.kind === 'car' ? ages(car.year, car.half).map(cut) : [0, 0] };
}
