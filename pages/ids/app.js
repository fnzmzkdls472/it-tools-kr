// 번호 한꺼번에 검사하기(/excel/numbers). 쪽과 작업자(worker)가 이 글 하나를 함께 쓴다
import { start } from './screen.js';
import { work } from './session.js';

if (typeof document === 'undefined') {
  work(globalThis);
}
else {
  start(document.currentScript?.textContent ?? '');
}
