// 바꾼 것(session.js 의 make)을 파일로 만든다
import { TYPE } from '../phone/core/xlsx.js';

const MACRO = 'application/vnd.ms-excel.sheet.macroEnabled.12';
export const fileOf = ({ name, parts }) => new File(parts, name, { type: /\.(?:xlsm|xltm)$/i.test(name) ? MACRO : TYPE });
