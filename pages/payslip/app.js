// 급여대장으로 임금명세서 만들기(/excel/payslips). 쪽과 작업자(worker)가 이 글 하나를 함께 쓴다
import { work } from '../deposit/run.js';
import { start } from './screen.js';

if (typeof document === 'undefined') {
  work(globalThis);
}
else {
  start(document.currentScript?.textContent ?? '');
}
