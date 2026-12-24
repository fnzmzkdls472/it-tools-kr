// 안 열리는 엑셀 파일(/excel/repair)과 CSV 한글 깨짐(/excel/csv). 쪽과 작업자(worker)가 이 글 하나를 함께 쓴다
import { work } from './run.js';
import { start } from './screen.js';

if (typeof document === 'undefined') {
  work(globalThis);
}
else {
  start(document.currentScript?.textContent ?? '');
}
