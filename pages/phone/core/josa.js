// 앞말의 받침에 따라 달라지는 말. '이름' 뒤에는 '을', '전화' 뒤에는 '를'
export function eul(word) {
  const code = word.charCodeAt(word.length - 1) - 0xAC00;
  return word + (code >= 0 && code < 11172 && code % 28 ? '을' : '를');
}
