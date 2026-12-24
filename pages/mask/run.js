// 이름과 번호를 찾고 바꾸는 일을 작업자(worker)에게 맡긴다. 작업자를 못 쓰는 곳(신청 칸)에서는 그 자리에서 한다
import { crew } from '../check/crew.js';
import { session } from './session.js';

export { Refused } from '../check/crew.js';
export const { hire, work } = crew(session);
