// 파일을 읽고 번호를 적어 넣는 일을 작업자(worker)에게 맡긴다
import { crew } from '../check/crew.js';
import { session } from './session.js';

export const { hire, work } = crew(session);
