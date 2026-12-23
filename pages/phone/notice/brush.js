// 안내문을 그리는 붓. 어느 크기로 그리든 너비를 1080 으로 보고 자리와 글자 크기를 적는다. 무슨 안내인지는 모른다
import { wrap } from '../core/paper.js';
import { ICONS } from './icons.js';

export const WIDE = 1080;
const SYSTEM = '"Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR","Malgun Gothic",sans-serif';

// k: 1080 가운데 하나를 몇 점으로 그릴지. faces: { head, body, bold } 마다 [글꼴 이름(없으면 휴대폰 글꼴), 굵기]
export function brush(ctx, k, faces) {
  const font = (size, face) => {
    const [name, weight] = faces[face];
    return `${weight} ${size * k}px ${name ? `"${name}",` : ''}${SYSTEM}`;
  };
  // 알맞은 크기를 찾느라 같은 글을 수없이 잰다. 한 번 잰 것을 크기에 맞춰 늘려 쓴다
  const wides = {};
  const measure = (str, size, face = 'body') => {
    const known = wides[face] ??= new Map();
    if (!known.has(str)) {
      ctx.font = font(100, face);
      known.set(str, ctx.measureText(str).width / k / 100);
    }
    return known.get(str) * size;
  };

  // 글꼴마다 글자가 놓이는 높이가 달라서, 글자 하나를 재서 한가운데에 오게 한다. 돌려주는 값은 글자 크기의 몇 배를 내려야 하는지
  const middles = {};
  function middle(face, digit) {
    const key = `${face}${digit}`;
    if (!(key in middles)) {
      ctx.font = font(100, face);
      const { actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = ctx.measureText(digit ? '0' : '가');
      middles[key] = Number.isFinite(up) ? (up - down) / 2 / (100 * k) : 0.36;
    }
    return middles[key];
  }

  // 한 줄을 쓴다. y 는 글자의 한가운데. w 를 주면 그 너비를 넘지 않게 옆으로 누른다
  function text(str, x, y, { size, face = 'body', color, align = 'center', w }) {
    const base = y + size * middle(face, /^[\d\s:~–-]+$/.test(str)); // 재느라 글꼴이 바뀌니 먼저 잰다
    ctx.font = font(size, face);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(str, x * k, base * k, ...w ? [w * k] : []);
  }

  // 글을 너비 w 에 맞춰 줄로 나눈다. 줄이 여럿이면 길이를 비슷하게 맞춘다(마지막 줄에 한 낱말만 남지 않게)
  function lines(str, w, size, face = 'body') {
    const width = part => measure(part, size, face);
    // '3월 28일까지'는 한 덩어리로 둔다. 줄보다 길면 그대로 두어 띄어 쓴 곳에서 나뉘게 한다
    const held = part => part.replace(/\d+월 \d+일\S*/g, day => (width(day) > w ? day : day.replace(' ', '\u00A0')));
    return str.split('\n').map(held).flatMap((part) => {
      const first = wrap(part, w, width);
      if (first.length < 2) {
        return first;
      }
      let [low, high] = [w / 2, w];
      for (let i = 0; i < 7; i++) {
        const mid = (low + high) / 2;
        const tried = wrap(part, mid, width);
        // 낱말 하나가 줄보다 길어 글자에서 끊기는 것은 좁혀서 생긴 것이니 받지 않는다
        if (tried.length > first.length || part.split(/[ \t]+/).some(word => width(word) > mid)) {
          low = mid;
        }
        else {
          high = mid;
        }
      }
      return wrap(part, high, width);
    });
  }

  // 모서리가 둥근 네모의 길. 오래된 아이폰에는 roundRect 가 없다
  function path(x, y, w, h, r) {
    const [l, t, R, b] = [x, y, x + w, y + h].map(n => n * k);
    const c = Math.min(r, w / 2, h / 2) * k;
    ctx.beginPath();
    ctx.moveTo(l + c, t);
    ctx.arcTo(R, t, R, b, c);
    ctx.arcTo(R, b, l, b, c);
    ctx.arcTo(l, b, l, t, c);
    ctx.arcTo(l, t, R, t, c);
    ctx.closePath();
  }
  function ink({ fill, line, thick = 3, dash = [] }) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (line) {
      ctx.strokeStyle = line;
      ctx.lineWidth = thick * k;
      ctx.setLineDash(dash.map(n => n * k));
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  const box = (x, y, w, h, style) => {
    path(x, y, w, h, style.round ?? 0);
    ink(style);
  };
  const disc = (x, y, r, style) => {
    ctx.beginPath();
    ctx.arc(x * k, y * k, r * k, 0, Math.PI * 2);
    ink(style);
  };
  const line = (x1, y1, x2, y2, color, thick = 2, dash) => {
    ctx.beginPath();
    ctx.moveTo(x1 * k, y1 * k);
    ctx.lineTo(x2 * k, y2 * k);
    ink({ line: color, thick, dash });
  };

  // 선 그림. (x, y) 가 한가운데이고 size 는 24×24 자리를 얼마로 키울지
  function icon(name, x, y, size, color, thick = 2) {
    const s = size * k / 24;
    ctx.save();
    ctx.translate(x * k - 12 * s, y * k - 12 * s);
    ctx.scale(s, s);
    ctx.strokeStyle = color;
    ctx.lineWidth = thick;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(ICONS[name]));
    ctx.restore();
  }

  // 'M0 0L…' 처럼 적은 길을 칠하거나 긋는다
  function shape(d, { fill, line, thick = 3 }) {
    const path = new Path2D(d);
    ctx.save();
    ctx.scale(k, k);
    ctx.lineCap = ctx.lineJoin = 'round';
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(path);
    }
    if (line) {
      ctx.strokeStyle = line;
      ctx.lineWidth = thick;
      ctx.stroke(path);
    }
    ctx.restore();
  }
  // 여러 모양을 한 덩어리로 (x, y) 에 놓는다. 안에서는 그 자리를 0 으로 보고 그린다. 너비가 0 보다 작으면 좌우가 뒤집힌다
  function group(x, y, wide, tall, draw) {
    ctx.save();
    ctx.translate(x * k, y * k);
    ctx.scale(wide, tall);
    draw();
    ctx.restore();
  }

  return { ctx, k, measure, text, lines, box, disc, line, icon, shape, group };
}
