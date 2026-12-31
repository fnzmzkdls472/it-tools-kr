// 화면과 받는 파일에 함께 쓰는 말
export const comma = n => n.toLocaleString('ko-KR');
export const show = x => (x === '' || x === undefined || x === null ? '(빈칸)' : typeof x === 'number' ? (Number.isInteger(x) && Math.abs(x) < 1e15 ? comma(x) : String(Number(x.toPrecision(12)))) : String(x));
export const signed = n => `${n > 0 ? '+' : ''}${n.toLocaleString('ko-KR', { maximumFractionDigits: 6 })}`;

// 맨 위의 제목
export function title({ changed, added, removed }) {
  const list = [[changed.length, '달라진 줄'], [added.length, '새로 생긴 줄'], [removed.length, '빠진 줄']].filter(([n]) => n).map(([n, name]) => `${name} ${comma(n)}개`);
  return list.length ? list.join(', ') : '두 표의 내용이 같습니다';
}
// '이/가' 를 가리지 않아도 되게 적는다
export const keyWords = names => (names.length ? `‘${names.join('’, ‘')}’ 칸의 글이 같은 줄끼리 짝지어 견주었습니다.` : '줄을 가려낼 만한 칸을 찾지 못해서 줄 전체가 같은지만 보았습니다. 아래에서 번호나 이름처럼 줄마다 다른 칸을 고르시면 달라진 칸까지 찾습니다.');
