// 사진에서 가릴 곳을 손가락으로 칠한다. 칠한 채로 다시 그려 저장하므로 가린 글자는 사진에 남지 않는다.
import { button, h } from '../phone/core/ui.js';
import { loadImage } from '../phone/form/photo.js';

const THICK = 26; // 붓의 굵기(화면의 점). 손가락으로 한 줄을 덮을 만하다
const QUALITY = 0.85;

// 사진(blob)을 화면 가득 열고, 다 가리면 새 사진을, 그만두면 null 을 돌려준다
export async function hide(blob) {
  const url = URL.createObjectURL(blob);
  const img = await loadImage(url).finally(() => URL.revokeObjectURL(url));
  const canvas = h('canvas', { width: img.naturalWidth, height: img.naturalHeight, tabIndex: 0 });
  canvas.setAttribute('aria-label', '사진. 가릴 곳을 문지르세요');
  const ctx = canvas.getContext('2d', { alpha: false });
  const strokes = [];
  let finger = null; // 칠하고 있는 손가락. 손바닥이 함께 닿아도 처음 것만 따른다

  let close;
  const answer = new Promise((resolve) => {
    close = resolve;
  });

  const undo = button('button.btn.line', '한 번 되돌리기', () => {
    strokes.pop();
    draw();
  });
  const done = button('button.btn', '다 가렸습니다', () => canvas.toBlob(made => close(made?.size ? made : null), 'image/jpeg', QUALITY));
  const stop = button('button.quit', '그만두기', () => close(null));

  function paint({ thick, points }) {
    ctx.lineWidth = thick;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(...points[0], thick / 2, 0, 2 * Math.PI); // 한 번 누르기만 해도 점이 찍힌다. 길이가 없는 줄은 그려지지 않는다
    ctx.fill();
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
  }
  function draw() {
    ctx.drawImage(img, 0, 0);
    strokes.forEach(paint);
    undo.disabled = done.disabled = !strokes.length;
  }
  function spot({ clientX, clientY }) {
    const box = canvas.getBoundingClientRect();
    const scale = canvas.width / box.width;
    return { scale, at: [(clientX - box.left) * scale, (clientY - box.top) * scale] };
  }

  const title = h('h2', { tabIndex: -1 }, '가릴 곳을 문지르세요');
  const view = h('div.mask', { 'role': 'dialog', 'aria-modal': 'true', 'aria-label': '사진에서 가릴 곳 칠하기' },
    h('div.mask-top', title, stop),
    h('div.mask-see', canvas),
    h('div.acts', undo, done));

  canvas.addEventListener('pointerdown', (event) => {
    if (finger !== null || event.button > 0) {
      return;
    }
    event.preventDefault();
    finger = event.pointerId;
    const { scale, at } = spot(event);
    strokes.push({ thick: THICK * scale, points: [at] });
    paint(strokes.at(-1));
    try {
      canvas.setPointerCapture(finger);
    }
    catch {} // 손가락이 벌써 떨어졌다
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId === finger) {
      strokes.at(-1).points.push(spot(event).at);
      paint(strokes.at(-1));
    }
  });
  const lift = (event) => {
    if (event.pointerId === finger) {
      finger = null;
      draw();
    }
  };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(name => canvas.addEventListener(name, lift));

  const before = document.activeElement;
  const html = document.documentElement;
  const onKey = event => event.key === 'Escape' && close(null);
  document.addEventListener('keydown', onKey);
  draw();
  html.classList.add('masking');
  document.body.append(view);
  title.focus();
  try {
    return await answer;
  }
  finally {
    document.removeEventListener('keydown', onKey);
    html.classList.remove('masking');
    view.remove();
    canvas.width = canvas.height = 0; // 아이폰은 캔버스 메모리가 작다
    before?.focus?.({ preventScroll: true });
  }
}
