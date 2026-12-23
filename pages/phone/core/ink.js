// 손가락 서명: 받는 판, 화면에 작게 보이기, 종이에 그리기. 어느 서류의 서명인지는 모른다
const SMALL = 24; // 가로세로가 모두 이보다 작으면(화면의 점) 잘못 닿은 것으로 본다
const PEN = 0.55; // 서명의 굵기(mm)

function svg(name, props) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', name);
  Object.entries(props).forEach(([key, value]) => el.setAttribute(key, value));
  return el;
}

// [x, y, x, y, …] 로 적은 한 획을 잇는다. 종이에 그릴 때(drawSign)와 같은 방법으로 점 사이를 둥글린다
export function curve(line) {
  const last = line.length / 2 - 1;
  const at = i => [line[i * 2], line[i * 2 + 1]];
  let path = `M${at(0)}`;
  for (let i = 1; i < last; i++) {
    path += `Q${at(i)} ${at(i).map((n, side) => (n + at(i + 1)[side]) / 2)}`;
  }
  return `${path}L${at(last)}`;
}

// 받은 서명을 화면에 작게 보인다
export function drawing({ w, h: tall, strokes }) {
  const view = svg('svg', { viewBox: `0 0 ${w} ${tall}`, class: 'ink' });
  view.append(...strokes.map(line => svg('path', { d: curve(line) })));
  return view;
}

// 서명판. read() 는 { w, h, strokes }, 아무것도 쓰지 않았으면 null. onDraw 는 획을 하나 쓸 때마다 부른다
export function pad(onDraw) {
  const view = svg('svg', { 'class': 'ink', 'role': 'img', 'aria-label': '서명하는 곳' });
  let size; // 첫 획을 쓸 때의 크기. 그 뒤에 휴대폰을 돌리면 그림째 줄이거나 늘려 보인다
  let strokes = [];
  let finger = null; // 쓰고 있는 손가락. 손바닥이 함께 닿아도 처음 것만 따른다
  let path;

  function clear() {
    strokes = [];
    finger = null;
    view.replaceChildren();
  }
  function add(line, { clientX, clientY }) {
    const box = view.getBoundingClientRect();
    const scale = Math.max(size.w / box.width, size.h / box.height);
    line.push(...[
      (clientX - box.left - box.width / 2) * scale + size.w / 2,
      (clientY - box.top - box.height / 2) * scale + size.h / 2,
    ].map(n => Math.round(n * 10) / 10));
  }

  view.addEventListener('pointerdown', (event) => {
    if (finger !== null) {
      return;
    }
    event.preventDefault();
    if (!strokes.length) {
      const { width, height } = view.getBoundingClientRect();
      size = { w: Math.round(width), h: Math.round(height) };
      view.setAttribute('viewBox', `0 0 ${size.w} ${size.h}`);
    }
    finger = event.pointerId;
    view.setPointerCapture(finger); // 판 밖으로 나가도 이어 쓴다
    const line = [];
    add(line, event);
    line.push(line[0] + 0.5, line[1]); // 점 하나만 찍어도 보이게
    path = svg('path', { d: curve(line) });
    strokes.push(line);
    view.append(path);
  });
  view.addEventListener('pointermove', (event) => {
    if (event.pointerId !== finger) {
      return;
    }
    const line = strokes[strokes.length - 1];
    const points = event.getCoalescedEvents?.() ?? []; // 빠르게 그으면 화면을 그리는 사이에 지나간 점도 넣는다
    (points.length ? points : [event]).forEach(one => add(line, one));
    path.setAttribute('d', curve(line));
  });
  for (const end of ['pointerup', 'pointercancel']) {
    view.addEventListener(end, (event) => {
      if (event.pointerId === finger) {
        finger = null;
        onDraw();
      }
    });
  }
  // 오래된 아이폰은 touch-action 만으로는 화면이 따라 움직일 때가 있다
  view.addEventListener('touchmove', event => event.preventDefault(), { passive: false });

  return Object.assign(view, { clear, read: () => (strokes.length ? { ...size, strokes } : null) });
}

// 잘못 닿은 것처럼 작은 서명인지
export function tooSmall({ strokes }) {
  return [0, 1].every((side) => {
    const spots = strokes.flatMap(line => line.filter((_, i) => i % 2 === side));
    return Math.max(...spots) - Math.min(...spots) < SMALL;
  });
}

// 서명은 적힌 곳만 칸에 맞춰 넣고, 점 사이를 부드럽게 잇는다
export function drawSign({ ctx, k }, { w: pad, strokes }, [x, y, w, h]) {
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

// ---- 저장할 자리를 아끼는 꼴: { w, h, ink }. 점을 솎고, 앞의 점에서 움직인 만큼을 글자로 적는다. 획과 획 사이는 점(.)이다
// 조금 움직이면 글자 하나, 멀리 움직이면 둘이다. 서명 하나가 몇백 자가 된다
const NEAR = 3; // 앞의 점에서 이보다 가까운 점은 뺀다(화면의 점). 눈에 보이는 모양은 그대로다
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function letters(n) {
  let left = Math.abs(n) * 2 + (n < 0 ? 1 : 0);
  let out = '';
  do {
    const low = left % 32;
    left = (left - low) / 32;
    out += LETTERS[low + (left ? 32 : 0)];
  } while (left);
  return out;
}

function packLine(line) {
  const end = line.length - 2;
  let [x, y, count, out] = [0, 0, 0, ''];
  for (let i = 0; i <= end; i += 2) {
    const [dx, dy] = [Math.round(line[i]) - x, Math.round(line[i + 1]) - y];
    if (i === 0 || i === end || Math.hypot(dx, dy) >= NEAR) {
      const dot = i === end && count === 1 && !dx && !dy; // 점 하나만 찍은 획. 길이가 없으면 종이에 그려지지 않는다
      out += letters(dot ? 1 : dx) + letters(dy);
      [x, y, count] = [x + dx, y + dy, count + 1];
    }
  }
  return out;
}
export const pack = ({ w, h, strokes }) => ({ w, h, ink: strokes.map(packLine).join('.') });

function unpackLine(text) {
  const line = [];
  let [n, unit] = [0, 1];
  for (const letter of text) {
    const code = LETTERS.indexOf(letter);
    n += (code % 32) * unit;
    unit *= 32;
    if (code < 32) { // 수 하나가 끝났다. 가로와 세로가 번갈아 나온다
      line.push((line[line.length - 2] ?? 0) + (n % 2 ? (1 - n) / 2 : n / 2));
      [n, unit] = [0, 1];
    }
  }
  return line;
}
export const unpack = ({ w, h, ink }) => ({ w, h, strokes: ink.split('.').map(unpackLine) });
