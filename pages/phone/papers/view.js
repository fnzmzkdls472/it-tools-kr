// 양식의 그림 위에 적은 것을 얹어 보인다. PDF 에 찍힐 모습과 같다
import { h } from '../core/ui.js';
import { partsOf } from './model.js';
import { fit, lookOf, ruler, write } from './place.js';

const WIDE = 1200; // 가까이 보는 그림의 너비(점)
const TALL = 0.42; // 가까이 보는 그림의 높이. 너비의 몇 배인지
const NEAR = 100; // 가까이 볼 때 보이는 종이의 너비(mm). 글이 길면 더 넓게 본다
const FAR = 130; // 이보다 넓어지면 글자가 작아져서, 다른 칸까지 함께 보이려고 넓히지는 않는다
const EMPTY = '#fff0a1'; // 아직 적지 않은 자리
const MM = { long: 297, short: 210 };

// 그림이 오면 { image, w, h } 를 준다. w 와 h 는 종이의 크기(mm)
export function load(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const flat = image.naturalWidth > image.naturalHeight;
      resolve({ image, w: flat ? MM.long : MM.short, h: flat ? MM.short : MM.long });
    };
    image.onerror = reject;
    image.src = src;
  });
}

// part: 종이에서 보일 자리 { x, y, w, h }. k 는 1mm 가 점 몇 개인지
function paint(canvas, { image, w }, places, part, own) {
  const ctx = canvas.getContext('2d');
  const k = canvas.width / part.w;
  const dots = image.naturalWidth / w;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, part.x * dots, part.y * dots, part.w * dots, part.h * dots, 0, 0, canvas.width, canvas.height);
  for (const place of places) {
    ctx.save();
    ctx.translate((place.x - part.x) * k, (place.y - part.y) * k);
    const fitted = fit(place, own, ruler(place, ctx));
    ctx.fillStyle = fitted ? '#fff' : EMPTY;
    ctx.globalCompositeOperation = fitted ? 'source-over' : 'multiply'; // 칸에 찍힌 작은 글은 비쳐 보이게 한다
    ctx.fillRect(0, 0, place.w * k, place.h * k);
    ctx.globalCompositeOperation = 'source-over';
    if (fitted) {
      write(ctx, k, place, fitted, `rgb(${lookOf(place).color})`);
    }
    ctx.restore();
  }
}

const between = (n, most) => Math.max(0, Math.min(n, most));

// 한 자리를 알아보려면 종이의 어디부터 어디까지 보여야 하는지. 왼쪽에 있는 칸의 이름까지 넣는다
function need(place, own) {
  const { x, y, w, h, mid } = place;
  const long = fit(place, own, ruler(place))?.long ?? Math.min(w, 40);
  const left = mid ? x + (w - long) / 2 : x;
  return { left: left - (mid ? 15 : 32), right: left + long + 12, top: y - 2, bottom: y + h + 2 };
}

// 적고 있는 칸이 크게 보이게 자를 자리를 정한다. 가까이 있는 다른 칸도 들어오면 함께 보여서, 칸을 옮겨 적어도 그림이 덜 움직인다
function around(place, places, own, sheet) {
  const far = one => Math.abs(one.y - place.y);
  let box = need(place, own);
  for (const one of places.filter(one => one !== place).sort((a, b) => far(a) - far(b))) {
    const more = need(one, own);
    const both = { left: Math.min(box.left, more.left), right: Math.max(box.right, more.right), top: Math.min(box.top, more.top), bottom: Math.max(box.bottom, more.bottom) };
    const wide = both.right - both.left;
    if (wide <= FAR && both.bottom - both.top <= Math.max(NEAR, wide) * TALL) {
      box = both;
    }
  }
  const w = Math.min(sheet.w, Math.max(NEAR, box.right - box.left));
  const h = w * TALL;
  return {
    x: between(place.mid ? (box.left + box.right - w) / 2 : box.left, sheet.w - w), // 왼쪽부터 적는 칸은 적는 동안 옆으로 밀리지 않게 왼쪽을 맞춘다
    y: between((box.top + box.bottom - h) / 2, sheet.h - h),
    w,
    h,
  };
}

// 적는 칸을 가까이 보는 그림. draw(own, 적고 있는 것)
export function closeUp(places, alt) {
  const canvas = h('canvas.near', { 'width': WIDE, 'height': WIDE * TALL, 'role': 'img', 'aria-label': alt });
  let last;
  let sheet;
  function draw(own, key) {
    last = [own, key];
    if (sheet) {
      const place = places.find(({ what }) => partsOf(what).includes(key)) ?? places[0];
      paint(canvas, sheet, places, around(place, places, own, sheet), own);
    }
  }
  return Object.assign(canvas, {
    draw,
    show(next) {
      sheet = next;
      draw(...last);
    },
  });
}

// 종이 한 장을 모두 보는 그림
export function whole(places, alt) {
  const canvas = h('canvas.whole', { 'width': 210, 'height': 297, 'role': 'img', 'aria-label': alt });
  let last;
  let sheet;
  function draw(own) {
    last = own;
    if (sheet) {
      paint(canvas, sheet, places, { x: 0, y: 0, w: sheet.w, h: sheet.h }, own);
    }
  }
  return Object.assign(canvas, {
    draw,
    show(next) {
      sheet = next;
      canvas.width = sheet.image.naturalWidth;
      canvas.height = sheet.image.naturalHeight;
      draw(last);
    },
  });
}
