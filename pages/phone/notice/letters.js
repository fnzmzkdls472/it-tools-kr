// 고른 글씨를 받아 온다. 글씨마다 처음 한 번만 받는다
// 브라우저가 글꼴 파일을 한 해 동안 다시 받지 않으므로, 파일을 바꾸면 looks.js 의 파일 이름도 바꾼다
import { FONTS } from './looks.js';

const LONG = 8000; // 이만큼 기다려도 오지 않으면 휴대폰 글씨로 그린다
const got = {};

// 돌려주는 값: 고른 글씨로 그릴 수 있는지
export function letters(font) {
  const { file, faces } = FONTS[font];
  if (!file) {
    return Promise.resolve(true);
  }
  got[font] ??= new FontFace(faces.head[0], `url(/s/font/${file}) format("woff2")`).load().then((face) => {
    document.fonts.add(face);
    return true;
  }).catch(() => {
    got[font] = undefined; // 다음에 다시 받아 본다
    return false;
  });
  return Promise.race([got[font], new Promise(resolve => setTimeout(resolve, LONG, false))]);
}
