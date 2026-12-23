// QR 그림의 점들. 만드는 일은 qrcode(MIT, Copyright (c) 2012 Ryan Day)의 셈 부분만 쓴다
import { create } from 'qrcode/lib/core/qrcode.js';

// 돌려주는 값: 한 변의 점 수와, 그 자리가 검은지
export function qr(text) {
  const { modules } = create(text, { errorCorrectionLevel: 'M' });
  return { size: modules.size, dark: (row, col) => Boolean(modules.get(row, col)) };
}
