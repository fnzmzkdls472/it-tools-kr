// 처음 열었을 때 보이는 메뉴. 지어낸 값이다. 파는 엑셀의 예시(제육덮밥, 재료 아홉 가지)와 원가가 달라서 이름을 다르게 둔다
const line = (name, paid, amount, unit, use, more = {}) => ({ name, known: false, paid, amount, unit, use, waste: '', taxed: false, out: false, sample: true, ...more });

export const NAME = '제육정식';
export const PRICE = '9,500';
export const LINES = [
  line('돼지 앞다리살', '9,800', '1', 'kg', '150'),
  line('쌀', '56,000', '20', 'kg', '100'),
  line('양파', '5,400', '3', 'kg', '60', { waste: '10' }),
  line('매운 양념', '12,000', '2', 'kg', '40'),
  line('달걀', '7,800', '30', '개', '1'),
  line('포장 용기', '66,000', '300', '개', '1', { taxed: true, out: true }),
];
