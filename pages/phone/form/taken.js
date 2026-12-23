// 사진 파일에 적혀 있는 찍은 날(EXIF). 날짜만 꺼내고, 찍은 곳 같은 나머지는 보지 않는다. 서류에 넣는 사진은 새로 그려서 이런 정보가 남지 않는다
import { isDay } from '../core/day.js';

const HEAD = 128 * 1024; // 파일의 앞쪽에 적혀 있어서 끝까지 읽지 않는다
const EXIF = 0x45786966; // 'Exif'
const [MORE, SHOT] = [0x8769, 0x9003]; // 더 적은 표가 있는 자리, 찍은 때

// 표에서 그 번호로 적힌 값
function value(view, at, id, little) {
  const count = view.getUint16(at, little);
  const spots = Array.from({ length: count }, (_, i) => at + 2 + i * 12);
  return view.getUint32(spots.find(spot => view.getUint16(spot, little) === id) + 8, little);
}

function dayIn(buffer) {
  const view = new DataView(buffer);
  let at = 2;
  while (view.getUint16(at) !== 0xFFE1 || view.getUint32(at + 4) !== EXIF) {
    at += 2 + view.getUint16(at + 2);
  }
  const start = at + 10;
  const little = view.getUint16(start) === 0x4949;
  const more = value(view, start + view.getUint32(start + 4, little), MORE, little);
  const shot = value(view, start + more, SHOT, little);
  return String.fromCharCode(...new Uint8Array(buffer, start + shot, 10)).replaceAll(':', '-');
}

// '2026-12-15'. 적혀 있지 않으면 ''
export async function takenOn(file) {
  try {
    const day = dayIn(await file.slice(0, HEAD).arrayBuffer());
    return isDay(day) ? day : '';
  }
  catch { // 적혀 있지 않거나 깨진 파일이면 없는 자리를 읽다가 멈춘다
    return '';
  }
}
