// 파일 하나를 보고 화면에 그대로 쓸 글로 만든다. 작업자(worker)와 주고받을 수 있게 함수가 없는 값만 준다
import { Shut } from './book.js';
import { inspect } from './inspect.js';
import { before, bytes, sizes, summary, words } from './words.js';

export async function answer(file, options) {
  const report = await inspect(file, options);
  return { cards: words(report), ...summary(report), sizes: sizes(report), before: before(report), size: report.size, bytes: bytes(report.size) };
}

// 못 읽은 까닭. words.js 의 shut() 이 말로 바꾼다
export const reason = error => error instanceof Shut ? error.message : error instanceof RangeError ? 'big' : 'other';
