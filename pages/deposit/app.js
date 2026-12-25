// 통장 입금내역과 받을 명단 맞춰 보기(/excel/deposits). 쪽과 작업자(worker)가 이 글 하나를 함께 쓴다
import { work } from './run.js';
import { start } from './screen.js';

if (typeof document === 'undefined') {
  work(globalThis);
}
else {
  start(document.currentScript?.textContent ?? '');
}
