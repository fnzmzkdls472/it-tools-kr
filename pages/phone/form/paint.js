// 서류를 종이에 그린다. 자리는 layout.js 가 정하고, 여기서는 칸, 글, 그림, 서명을 그리기만 한다.
import { print } from '../core/pdf.js';
import { drawNameSeal } from '../statement/seal.js';
import { calc, filled, matches } from './calc.js';
import { cellsOf, sheets } from './layout.js';
import { SLOT, fill } from './look.js';
import { loadImage } from './photo.js';

const PT = 25.4 / 72;
const PEN = 0.55; // 서명의 굵기(mm)
const UNBROKEN = ['number', 'money', 'date', 'time', 'phone', 'bizno', 'serial', 'sign']; // 줄을 바꾸느라 가운데를 자르면 안 되는 값

// ---- 글
// 글을 칸에 넣을 크기와 줄을 정한다. 낱말을 자르지 않고 8할까지 줄여 보고, 안 되면 낱말을 잘라 줄을 바꾸고, 그래도 넘치면 더 줄인다
function pack(p, str, w, h, { size, bold, lead, min, drop, line, valign, whole }) {
  const least = Math.min(size, min);
  const edge = valign === 'middle' ? (line ? 0.8 : 0) : 3; // 여러 줄이면 위아래로 이만큼 비운다. 테두리에 붙지 않게, 위나 아래에 붙여 쓰는 글은 write() 가 1.5mm 를 띄우는 만큼
  const high = edge ? h - edge - Math.abs(drop) * 2 : h;
  const wrap = now => str.split('\n').flatMap(part => p.fit(part, w, { size: now, min: now, bold, lines: Number.POSITIVE_INFINITY }).lines);
  const uncut = now => str.split(/[ \n]/).every(word => p.measure(word, now, bold) <= w);
  for (const [end, keep] of [[whole ? least : Math.max(least, size * 0.8), true], [least, whole]]) {
    for (let now = size; ; now = Math.max(end, now - 0.25)) {
      const lines = wrap(now);
      if ((lines.length === 1 || lines.length * now * PT * lead <= high) && (!keep || uncut(now))) {
        return { size: now, lines };
      }
      if (now === end) {
        break;
      }
    }
  }
  // 가장 작은 글자로도 넘친다. 한 줄짜리는 붓이 옆으로 눌러 담고, 여러 줄짜리는 끝을 줄인다
  const room = Math.floor(high / (least * PT * lead));
  const lines = wrap(least);
  return { size: least, over: true, lines: whole || room < 2 ? [str.replace(/\n/g, ' ')] : [...lines.slice(0, room - 1), `${lines[room - 1].slice(0, -1)}…`] };
}

function oval({ ctx, k }, x, y, wide, tall, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.35 * k;
  ctx.beginPath();
  ctx.ellipse(x * k, y * k, wide * k, tall * k, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// 글자를 하나씩 띄워 쓴다. spots 는 글자마다 [왼쪽, 너비]
function apart(p, chars, spots, y, h, s) {
  chars.forEach((char, i) => p.text(char, spots[i][0], y, spots[i][1], h, { ...s, align: 'center', pad: 0 }));
}

function write(p, str, [x, y, w, h], s, all) {
  const chars = [...str];
  const align = s.align === 'spread' ? 'center' : s.align;
  const { pad = align === 'center' ? 0.8 : 2 } = s;
  const room = w - pad * 2;
  const y0 = y + s.drop;
  if (chars.length <= s.split) { // 한 칸에 한 글자씩. 숫자는 align: 'right' 로 오른쪽부터 채운다
    const each = w / s.split;
    const skip = align === 'right' ? s.split - chars.length : 0;
    apart(p, chars, chars.map((_, i) => [x + (skip + i) * each, each]), y0, h, s);
    return;
  }
  if (s.align === 'spread' && chars.length > 1 && p.measure(str, s.size, s.bold) < room) { // 양쪽 끝에 맞춰 글자 사이를 벌린다
    const wides = chars.map(char => p.measure(char, s.size, s.bold)); // 한글과 영어, 숫자, 띄어쓰기의 너비가 모두 다르다
    const gap = (room - wides.reduce((a, b) => a + b)) / (chars.length - 1);
    apart(p, chars, wides.map((wide, i) => [wides.slice(0, i).reduce((a, b) => a + b + gap, x + pad), wide]), y0, h, { ...s, min: s.size });
    return;
  }
  // 붓은 띄어쓰기 여러 개를 하나로 줄이므로, 띄운 만큼 보이게 줄이 바뀌지 않는 빈칸으로 바꾼다
  const { size, lines, over } = pack(p, str.replace(/ {2,}/g, gap => `${'\u00A0'.repeat(gap.length - 1)} `), room, h, s);
  if (over) {
    s.onTight?.(str);
  }
  const step = size * PT * s.lead;
  const tall = step * lines.length;
  const top = { top: y0 + 1.5, middle: y0 + (h - tall) / 2, bottom: y0 + h - tall - 1.5 }[s.valign];
  lines.forEach((line, i) => p.text(line, x, top + i * step, w, step, { ...s, align, pad, size, min: size, lines: 1 }));
  if (s.ring && matches(s.ring, all)) { // 고른 말에 동그라미를 친다
    const half = Math.max(...lines.map(line => p.measure(line, size, s.bold))) / 2;
    const middle = { left: x + pad + half, center: x + w / 2, right: x + w - pad - half }[align];
    oval(p, middle, top + tall / 2, half + 1.5, tall / 2 + 0.3, s.color);
  }
}

// ---- 칸
// 테두리. 높이나 너비가 0 인 칸은 줄 하나로 그린다. 붓은 줄 끝을 굵기의 반만큼 더 긋는다. 모서리를 메우려는 것이라 줄 하나일 때는 그만큼 뺀다
function border(p, [x, y, w, h], { line, thick, sides = 'tblr', dash }) {
  const half = thick / 2;
  const edges = { t: [x, y, w, 0], b: [x, y + h, w, 0], l: [x, y, 0, h], r: [x + w, y, 0, h], flat: [x + half, y, w - thick, 0], tall: [x, y + half, 0, h - thick] };
  for (const side of h === 0 ? ['flat'] : w === 0 ? ['tall'] : sides) {
    const [x1, y1, dx, dy] = edges[side];
    const long = dx + dy;
    const step = dash ?? long;
    for (let from = 0; from < long; from += step * 2) {
      const to = Math.min(long, from + step);
      p.line(x1 + dx * from / long, y1 + dy * from / long, x1 + dx * to / long, y1 + dy * to / long, line, thick);
    }
  }
}

// 바탕, 테두리, 글의 차례로 그린다. 한 칸씩 그리면 옆 칸의 바탕이 테두리를 덮는다
function drawCells(p, cells, fields, all, onTight) {
  cells.forEach(({ at, s }) => s.fill && p.box(...at, { fill: s.fill }));
  cells.forEach(({ at, s }) => s.line && border(p, at, s));
  for (const { at, text, s, line, n } of cells) {
    const scope = line ? { ...all, ...line, '#': n } : all;
    const str = fill(text, fields, scope);
    if (str.trim()) {
      const whole = [...text.matchAll(SLOT)].some(([, name]) => UNBROKEN.includes(fields[name].type));
      write(p, str, at, { ...s, whole, onTight }, scope);
    }
  }
}

// ---- 그림과 서명
// 그림 여러 장을 가장 크게 보이도록 나눠 놓는다. 한 장이면 align 쪽에 붙인다
function arrange(images, [x, y, w, h], align, gap = 3) {
  if (images.length < 2) {
    return images.map((img) => {
      const wide = align ? Math.min(w, h * img.width / img.height) : w;
      return [img, align === 'right' ? x + w - wide : x, y, wide, h];
    });
  }
  const ways = images.map((_, i) => {
    const cols = i + 1;
    const rows = Math.ceil(images.length / cols);
    const [cw, ch] = [(w - gap * (cols - 1)) / cols, (h - gap * (rows - 1)) / rows];
    const area = images.reduce((sum, img) => sum + Math.min(cw / img.width, ch / img.height) ** 2 * img.width * img.height, 0);
    return { cols, cw, ch, area };
  });
  const { cols, cw, ch } = ways.reduce((a, b) => (b.area > a.area ? b : a));
  return images.map((img, i) => [img, x + (i % cols) * (cw + gap), y + Math.floor(i / cols) * (ch + gap), cw, ch]);
}

// 서명은 적힌 곳만 칸에 맞춰 넣고, 점 사이를 부드럽게 잇는다
function drawSign({ ctx, k }, { w: pad, strokes }, [x, y, w, h]) {
  const [xs, ys] = [0, 1].map(odd => strokes.flatMap(line => line.filter((_, i) => i % 2 === odd)));
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [wide, tall] = [Math.max(...xs) - left, Math.max(...ys) - top];
  const scale = Math.min(w / (wide || 1), h / (tall || 1), 2 * w / pad); // 작게 쓴 서명을 너무 키우지 않는다
  const at = (line, i) => [(x + w / 2 + (line[i * 2] - left - wide / 2) * scale) * k, (y + h / 2 + (line[i * 2 + 1] - top - tall / 2) * scale) * k];
  ctx.save();
  Object.assign(ctx, { strokeStyle: '#111', lineWidth: PEN * k, lineCap: 'round', lineJoin: 'round' });
  for (const line of strokes) {
    const last = line.length / 2 - 1;
    ctx.beginPath();
    ctx.moveTo(...at(line, 0));
    for (let i = 1; i < last; i++) {
      const [ax, ay] = at(line, i);
      const [bx, by] = at(line, i + 1);
      ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
    }
    ctx.lineTo(...at(line, last));
    ctx.stroke();
  }
  ctx.restore();
}

function drawImage(p, { image: name, at, nth, align }, form, all, images) {
  const type = form.map[name]?.type;
  const value = type ? all[name] : form.images[name];
  if (!filled(value)) {
    return;
  }
  if (type === 'sign') {
    drawSign(p, value, at);
  }
  else if (type === 'seal' && !value.startsWith('data:')) { // 이름으로 만드는 도장
    const [x, y, w, h] = at;
    const size = Math.min(w, h);
    drawNameSeal(p, value, x + (w - size) / 2, y + (h - size) / 2, size);
  }
  else {
    const list = [value].flat().map(one => images.get(one));
    arrange(nth ? list.slice(nth - 1, nth) : list, at, align).forEach(one => p.image(...one));
  }
}

// ---- 장
// 붓을 받아 장마다 그리는 함수의 목록을 돌려준다. images: Map(글자로 된 그림, 불러온 그림)
export function plan(p, form, values, images, onTight) {
  const all = calc(form, values);
  const { names = [''], down, swap = {} } = form.copies ?? {};
  const sets = names.map(name => sheets(form, { ...all, 보관용: name })); // 벌마다 다른 표를 그릴 수 있어서 따로 나눈다

  const draw = (copy, i) => {
    const { length, [i]: { page, start, more } } = sets[copy];
    const scope = { ...all, 쪽: length > 1 ? `${i + 1} / ${length}` : '', 보관용: names[copy], 이어짐: more };
    const tint = s => (copy ? { ...s, color: swap[s.color] ?? s.color, fill: swap[s.fill] ?? s.fill, line: swap[s.line] ?? s.line } : s);
    for (const el of page.draw.filter(one => matches(one.when, scope))) {
      if (el.image) {
        drawImage(p, el, form, scope, images);
        continue;
      }
      const cols = el.lines ? form.map[el.lines].cols.map(col => [col.name, col]) : [];
      const cells = cellsOf(el, form.styles, scope, start[el.lines]).map(cell => ({ ...cell, s: tint(cell.s) }));
      drawCells(p, cells, { ...form.map, ...Object.fromEntries(cols) }, scope, onTight);
    }
  };

  if (!down) { // 벌마다 종이를 따로 쓴다
    return sets.flatMap((list, copy) => list.map((_, i) => () => draw(copy, i)));
  }
  const most = Math.max(...sets.map(list => list.length));
  return Array.from({ length: most }, (_, i) => () => sets.forEach((list, copy) => { // 종이 한 장에 위아래로 놓는다
    if (i < list.length) {
      p.ctx.save();
      p.ctx.translate(0, Math.round(down * copy * p.k));
      draw(copy, i);
      p.ctx.restore();
    }
  }));
}

// 서류를 그려 { pngs: 장마다 PNG, pdf } 로 돌려준다. values 는 { ...우리 정보, ...서류 }
// onPage(png, 쪽, 모두 몇 쪽): 한 장이 끝날 때마다. onTight(글): 가장 작은 글자로도 칸에 다 들어가지 않은 글
export async function paint(form, values, { onPage, onTight } = {}) {
  const sources = [form.images, values].flatMap(Object.values).flat().filter(one => /^data:image\//.test(one));
  const images = new Map(await Promise.all([...new Set(sources)].map(async src => [src, await loadImage(src)])));
  return print(p => plan(p, form, values, images, onTight), onPage, form.paper);
}
