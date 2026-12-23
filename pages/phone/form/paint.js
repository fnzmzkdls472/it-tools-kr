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
const GAP = 3; // 그림 사이
// 그림들이 가장 크게 보이도록 count 칸으로 나눈다. head 는 칸마다 그림 위에 비울 높이
// wide 면 크기가 비슷할 때 옆으로 늘어놓는다. 영수증 두 장은 위아래보다 나란히 놓인 것이 보기 좋다
function grid(images, count, w, h, { head = 0, wide = false } = {}) {
  const ways = Array.from({ length: count }, (_, i) => {
    const [cols, rows] = [i + 1, Math.ceil(count / (i + 1))];
    const [cw, ch] = [(w - GAP * (cols - 1)) / cols, (h - GAP * (rows - 1)) / rows];
    const area = images.reduce((sum, img) => sum + Math.max(0, Math.min(cw / img.width, (ch - head) / img.height)) ** 2 * img.width * img.height, 0);
    return { cols, cw, ch, area };
  });
  const most = Math.max(...ways.map(({ area }) => area));
  const { cols, cw, ch } = wide ? ways.filter(({ area }) => area >= most * 0.9).pop() : ways.find(({ area }) => area === most);
  return i => [(i % cols) * (cw + GAP), Math.floor(i / cols) * (ch + GAP), cw, ch];
}

// 그림 여러 장을 나눠 놓는다. 한 장이면 align 쪽에 붙인다
function arrange(images, [x, y, w, h], align) {
  if (images.length < 2) {
    return images.map((img) => {
      const wide = align ? Math.min(w, h * img.width / img.height) : w;
      return [img, align === 'right' ? x + w - wide : x, y, wide, h];
    });
  }
  const spot = grid(images, images.length, w, h);
  return images.map((img, i) => {
    const [left, top, ...size] = spot(i);
    return [img, x + left, y + top, ...size];
  });
}

// 사진 칸의 사진들을 [{ src, line, n }] 으로. 줄 표에 든 사진('지출.영수증')이면 line 은 그 사진이 든 줄, n 은 몇째 줄인지다
function shots(name, all) {
  const [rows, col] = name.split('.');
  return col ? all[rows].flatMap((line, i) => line[col].map(src => ({ src, line, n: i + 1 }))) : all[name].map((src, i) => ({ src, line: {}, n: i + 1 }));
}

// 한 장에 each 장씩 놓는 사진. 돌려주는 값은 [그릴 그림들, 사진마다 위에 적을 글의 칸들]
// 칸은 모든 사진을 보고 한 번만 나눈다. 장마다 나누면 마지막 장에 남은 한 장만 커진다. 글과 줄이 맞게 사진은 칸의 왼쪽 위에 붙인다
function album({ at: [x, y, w, h], each, text = '', head = text ? 7 : 0, look }, list, start, images, styles) {
  const count = Math.min(each, Math.max(2, list.length)); // 한 장뿐이어도 반쪽만 쓴다. 영수증 한 장이 종이를 다 채우면 우습다
  const spot = grid(list.map(({ src }) => images.get(src)), count, w, h, { head, wide: true });
  const now = list.slice(start, start + each).map(({ src, ...own }, i) => {
    const [left, top, wide, high] = spot(i);
    const img = images.get(src);
    const scale = Math.min(wide / img.width, (high - head) / img.height);
    const [cell] = cellsOf({ at: [x + left, y + top, wide, head], text, look }, styles);
    return [[img, x + left, y + top + head, img.width * scale, img.height * scale], { ...cell, ...own }];
  });
  return [0, 1].map(i => now.map(one => one[i]));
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
  else { // 사진이나 로고, 양식에 든 그림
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
    // rows: 줄 표의 이름. 글에 그 줄의 칸을 바로 쓸 수 있다
    const drawWords = (cells, rows) => {
      const cols = (form.map[rows]?.cols ?? []).map(col => [col.name, col]);
      drawCells(p, cells.map(cell => ({ ...cell, s: tint(cell.s) })), { ...form.map, ...Object.fromEntries(cols) }, scope, onTight);
    };
    for (const el of page.draw.filter(one => matches(one.when, scope))) {
      if (el.each) {
        const list = shots(el.image, scope);
        const [now, words] = list.length ? album(el, list, start[el.image], images, form.styles) : [[], []];
        now.forEach(one => p.image(...one));
        drawWords(words, el.image.split('.')[0]);
      }
      else if (el.image) {
        drawImage(p, el, form, scope, images);
      }
      else {
        drawWords(cellsOf(el, form.styles, scope, start[el.lines]), el.lines);
      }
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
      const from = p.links.length;
      draw(copy, i);
      p.links.slice(from).forEach((link) => {
        link[1] += down * copy;
      });
      p.ctx.restore();
    }
  }));
}

// 값에 든 그림을 모두 찾는다. 줄 표의 줄에 든 것까지
const pictures = one => (typeof one === 'string' ? (one.startsWith('data:image/') ? [one] : []) : one && typeof one === 'object' ? Object.values(one).flatMap(pictures) : []);

// 서류를 그려 { pngs: 장마다 PNG, pdf } 로 돌려준다. values 는 { ...우리 정보, ...서류 }
// onPage(png, 쪽, 모두 몇 쪽): 한 장이 끝날 때마다. onTight(글): 가장 작은 글자로도 칸에 다 들어가지 않은 글
export async function paint(form, values, { onPage, onTight } = {}) {
  const images = new Map(await Promise.all([...new Set(pictures([form.images, values]))].map(async src => [src, await loadImage(src)])));
  return print(p => plan(p, form, values, images, onTight), onPage, form.paper);
}
