// 적은 이름과 전화번호를 양식의 칸에 맞춘다. 칸이 좁으면 줄을 나누고, 그래도 넘치면 글자를 줄이고, 그래도 넘치면 옆으로 누른다
// 자리(place)는 pages/papers-own.json 에 있다. 잰 것은 scripts/blank-own.mjs 다. 길이는 모두 mm 다
import { wrap } from '../core/paper.js';
import { picture, stamp } from './stamp.js';

const FONT = '"Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR","Malgun Gothic",sans-serif';
const LOOKS = {
  plain: { font: FONT, bold: 700, color: [26, 26, 26] },
  fest: { font: `"TL Batang",${FONT}`, bold: 400, color: [168, 35, 28] }, // 설날 안내문. 글씨는 app.js 가 받아 온다(notice/looks.js 의 batang)
};
const LEAD = 1.28; // 줄과 줄 사이. 글자 크기의 몇 배인지
const SMALL = 2; // 이보다 작게는 줄이지 않는다(mm). 6pt 가 조금 못 된다
const GAP = 0.9; // 한 줄에 둘을 적을 때 그 사이. 글자 크기의 몇 배인지
const FINE = 24; // 1mm 에 점 스물네 개. 600dpi 쯤이다

export const lookOf = place => LOOKS[place.look ?? 'plain'];

// 한 자리에 여럿을 적을 때 줄을 나누는 법. 앞의 것부터 해 본다
const LINES = {
  all: [[['name', 'tel'], ['addr']], [['name'], ['tel'], ['addr']]],
};
const linesOf = what => LINES[what] ?? (what.includes(' ') ? [[what.split(' ')], what.split(' ').map(one => [one])] : [[[what]]]);

// measure(글, 굵은지): 글자 크기가 1 일 때의 너비
// 돌려주는 값: { size, lines: [[{ str, bold }, …], …], tight, long }. tight 는 옆으로 얼마나 누를지, long 은 가장 긴 줄의 길이. 적을 것이 없으면 null
export function fit(place, own, measure) {
  const { what, w, h, size: most } = place;
  const ways = linesOf(what).map(way => way.map(line => line.filter(key => own[key])).filter(line => line.length));
  if (!ways[0].length) {
    return null;
  }
  const part = key => ({ str: own[key], bold: key === 'name' });
  const wide = line => line.reduce((sum, { str, bold }) => sum + measure(str, bold), (line.length - 1) * GAP);
  // 한 줄에 하나만 있으면 띄어쓴 곳에서 나누어 여러 줄로 적을 수 있다. 가게 이름은 글자를 꽤 줄인 다음에야 나눈다
  const split = (line, size, room) => {
    const [{ str, bold }] = line;
    return line.length > 1 || (bold && size > most * 0.75) ? [line] : wrap(str, room / size, text => measure(text, bold)).map(text => [{ str: text, bold }]);
  };
  const lay = (way, size, room) => way.flatMap(line => split(line.map(part), size, room));
  const longest = lines => Math.max(...lines.map(wide));
  const fits = (lines, size, room) => longest(lines) * size <= room && ((lines.length - 1) * LEAD + 1) * size <= h;
  const smallest = Math.min(SMALL, most);
  for (let size = most; size > smallest; size -= 0.1) {
    for (const way of ways) {
      const lines = lay(way, size, w);
      if (fits(lines, size, w)) {
        return { size, lines, tight: 1, long: longest(lines) * size };
      }
    }
  }
  for (let tight = 1; ; tight -= 0.05) {
    const lines = lay(ways[ways.length - 1], smallest, w / tight);
    if (tight < 0.4 || fits(lines, smallest, w / tight)) {
      const long = longest(lines) * smallest;
      return { size: smallest, lines, tight: Math.min(1, w / long), long: Math.min(w, long) };
    }
  }
}

// 맞춘 글을 그린다. 자리의 왼쪽 위가 0, 0 이고 k 는 1mm 가 점 몇 개인지
export function write(ctx, k, place, { size, lines, tight }, color) {
  const { w, h, mid } = place;
  const { font, bold: heavy } = lookOf(place);
  const look = bold => (ctx.font = `${bold ? heavy : 400} ${size * k}px ${font}`);
  const wide = ({ str, bold }) => {
    look(bold);
    return ctx.measureText(str).width * tight / k;
  };
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  lines.forEach((line, i) => {
    const gap = GAP * size * tight;
    const long = line.reduce((sum, one) => sum + wide(one), (line.length - 1) * gap);
    const base = h / 2 + ((i - (lines.length - 1) / 2) * LEAD + 0.36) * size;
    let x = mid ? (w - long) / 2 : 0;
    for (const one of line) {
      const room = wide(one);
      ctx.fillText(one.str, x * k, base * k, room * k + 1);
      x += room + gap;
    }
  });
}

// 글자 너비를 재는 자. 크기 100 으로 재어 나눈다
export function ruler(place, ctx = document.createElement('canvas').getContext('2d')) {
  const { font, bold: heavy } = lookOf(place);
  return (str, bold) => {
    ctx.font = `${bold ? heavy : 400} 100px ${font}`;
    return ctx.measureText(str).width / 100;
  };
}

// 자리 하나를 흰 바탕에 검은 글자로 그린다. PDF 에 넣을 것이라 곱게 그린다
function sheet(place, fitted) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(place.w * FINE);
  canvas.height = Math.round(place.h * FINE);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  write(ctx, FINE, place, fitted, '#000');
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

// 양식 PDF 에 적은 것을 모두 찍는다. 같은 크기의 자리에는 같은 그림을 쓴다. 찍을 것이 없으면 받은 그대로 돌려준다
export function stamped(bytes, places, own) {
  const seen = new Map();
  const marks = [];
  for (const place of places) {
    const { page, x, y, w, h, what, size, mid, look } = place;
    const fitted = fit(place, own, ruler(place));
    if (!fitted) {
      continue;
    }
    const key = [what, w, h, size, mid, look].join();
    if (!seen.has(key)) {
      seen.set(key, picture(sheet(place, fitted), lookOf(place).color));
    }
    marks.push({ page, x, y, w, h, picture: seen.get(key), words: fitted.lines.map(line => line.map(({ str }) => str).join(' ')).join(' ') });
  }
  return marks.length ? stamp(bytes, marks) : bytes;
}
