// 앞말의 받침에 따라 달라지는 말. '이름' 뒤에는 '을', '전화' 뒤에는 '를'
export function eul(word) {
  const code = word.charCodeAt(word.length - 1) - 0xAC00;
  return word + (code >= 0 && code < 11172 && code % 28 ? '을' : '를');
}

// 숫자와 영어 글자, 따옴표로 끝나는 말까지. josa('‘수박’', '이라고', '라고'). 숫자와 영어는 읽는 소리로 본다(3 삼, L 엘)
export function josa(word, closed, open) {
  const last = word.replace(/[^가-힣a-z\d]+$/i, '').slice(-1);
  const code = last.charCodeAt(0) - 0xAC00;
  return word + ((code >= 0 && code < 11172 ? code % 28 > 0 : /[0136-8LMNR]/i.test(last)) ? closed : open);
}
