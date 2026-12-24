// 사진이나 파일을 고르는 칸. 사진은 줄이고 다시 그려서, 찍은 곳(위치) 같은 정보가 남지 않는다.
import { cover as coverExcel, isExcel, look } from '../mask/cover.js';
import { button, h } from '../phone/core/ui.js';
import { loadImage } from '../phone/form/photo.js';
import { hide } from './mask.js';
import { ACCEPT, MAX_FILES, MAX_SIZE, fits, isPhoto, newTag } from './rules.js';

const LONG = 2200; // 긴 쪽의 점 수. A4 종이의 작은 글씨까지 읽힌다
const QUALITY = 0.85;

async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, LONG / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
    canvas.width = canvas.height = 0; // 아이폰은 캔버스 메모리가 작다
    return blob?.size ? blob : null;
  }
  catch {
    return null; // 이 브라우저가 못 여는 사진(HEIC 등)
  }
  finally {
    URL.revokeObjectURL(url);
  }
}

const OLD = '손님 이름이나 번호가 들어 있으면, 엑셀에서 .xlsx로 저장해 다시 골라 주세요. 그러면 여기서 가릴 수 있습니다.';
const mb = size => size < 1024 * 1024 ? `${Math.max(1, Math.round(size / 1024))}KB` : `${(size / 1024 / 1024).toFixed(1)}MB`;

// 고른 파일 하나를 보낼 모양으로 바꾼다. 못 보내는 것이면 까닭(글)을 돌려준다
export async function ready(file) {
  const photo = isPhoto(file.type) && await shrink(file);
  const one = photo
    ? { name: `${file.name.replace(/\.[^.]*$/, '')}.jpg`, type: 'image/jpeg', blob: photo, photo: true }
    : { name: file.name, type: file.type, blob: file, photo: false };
  if (fits({ name: one.name, type: one.type, size: one.blob.size })) {
    return { ...one, tag: newTag() };
  }
  if (!one.blob.size) {
    return `'${one.name}'은(는) 비어 있는 파일입니다. 다시 고르거나 다른 파일을 골라 주세요.`;
  }
  if (one.blob.size > MAX_SIZE) {
    return `'${one.name}'은(는) ${mb(MAX_SIZE)}가 넘어서 여기로는 보낼 수 없습니다. 메일로 보내 주세요.`;
  }
  return `'${one.name}'은(는) 받을 수 없는 파일입니다. 사진, PDF, 엑셀, 한글, 워드 파일을 골라 주세요.`;
}

// 고르는 칸을 만든다. files 에는 보낼 것이 차례로 들어 있다
export function picker({ onchange = () => {} } = {}) {
  const files = [];
  const list = h('ul.picked');
  const hint = h('p.said', { role: 'status' });
  let busy = 0;

  function draw() {
    list.replaceChildren(...files.map((one) => {
      const see = h('span.see');
      if (one.photo) {
        one.url ??= URL.createObjectURL(one.blob);
        see.append(h('img', { src: one.url, alt: '' }));
      }
      else {
        see.textContent = one.name.split('.').at(-1).toUpperCase().slice(0, 4);
      }
      const drop = button('button', '빼기', () => {
        files.splice(files.indexOf(one), 1);
        URL.revokeObjectURL(one.url);
        hint.textContent = '';
        draw();
        onchange();
      }, { 'aria-label': `${one.name} 빼기` });
      const cover = (one.photo || one.job) && button('button', '가리기', () => conceal(one), { 'aria-label': `${one.name} 에서 이름이나 번호 가리기` });
      return h('li', see, h('span.name', one.name, h('small', one.hidden ? '가렸습니다' : mb(one.blob.size))), h('span.do', cover, drop),
        one.told?.text && h(one.told.sure ? 'p.x-told.x-sure' : 'p.x-told', { role: 'status' }, one.told.text));
    }));
  }

  // 손님 이름이나 번호를 가린다. 사진은 칠하고, 엑셀은 지어낸 것으로 바꾼다. 가린 것이 먼저 것을 대신한다
  async function conceal(one) {
    const made = await (one.photo ? hide(one.blob) : coverExcel(one.name, one.job)).catch(() => null);
    if (made) {
      URL.revokeObjectURL(one.url);
      Object.assign(one, { blob: made, name: made.name ?? one.name, url: undefined, tag: newTag(), sent: undefined, hidden: true, told: undefined }, one.job && { job: look(made) });
      hint.textContent = '';
      draw();
      onchange();
    }
  }

  // 엑셀은 고르자마자 살펴서, 이름이나 번호가 들어 있으면 알린다
  async function examine(one) {
    if (!isExcel(one.name)) {
      one.told = /\.(?:xlsb?|csv)$/i.test(one.name) ? { sure: false, text: OLD } : undefined;
      return;
    }
    one.job = look(one.blob);
    const { told } = one.job;
    one.told = await told;
    files.includes(one) && draw();
  }

  async function add(event) {
    const chosen = [...event.target.files];
    event.target.value = ''; // 같은 것을 다시 골라도 알 수 있게
    if (!chosen.length) {
      return;
    }
    busy += 1;
    hint.textContent = '사진을 준비하고 있습니다.';
    hint.className = 'said';
    const said = [];
    for (const file of chosen) {
      if (files.length >= MAX_FILES) {
        said.push(`한 번에 ${MAX_FILES}개까지 보낼 수 있습니다. 더 있으면 보내신 뒤에 이어서 보내 주세요.`);
        break;
      }
      const one = await ready(file);
      if (typeof one === 'string') {
        said.push(one);
      }
      else {
        files.push(one);
        examine(one);
        draw();
      }
    }
    busy -= 1;
    hint.textContent = said.join(' ');
    hint.className = said.length ? 'said no' : 'said';
    onchange();
  }

  // 휴대폰에서는 단추를 셋으로 나눈다. 파일 단추에 종류를 적지 않는 것은, 한글 파일을 모르는 휴대폰에서 고를 수 없게 되기 때문이다
  const input = (label, look, props) => h(`label.btn.line.${look}`, label, h('input', { type: 'file', onchange: add, ...props }));
  const box = h('div.pick-files',
    h('div.acts',
      input('사진 찍기', 'touch', { accept: 'image/*', capture: 'environment' }),
      input('앨범에서 고르기', 'touch', { accept: 'image/*', multiple: true }),
      input('엑셀, PDF, 한글 파일 고르기', 'touch', { multiple: true }),
      input('사진이나 파일 고르기', 'mouse', { accept: ACCEPT, multiple: true })),
    list, hint);
  return {
    box,
    files,
    busy: () => busy > 0,
    // 가리지 않은 채 보내려는 것이 있으면 한 번 알린다. 다시 누르면 보낸다
    bare() {
      const seen = files.filter(one => one.told?.sure && !one.warned);
      if (seen.length) {
        seen.forEach(one => one.warned = true);
        return '가리지 않은 엑셀이 있습니다. 가리기를 눌러 주세요. 손님 것이 아니면 보내기를 한 번 더 누르세요.';
      }
      const slow = files.filter(one => one.job && !one.hidden && !one.told && !one.waited); // 큰 파일이라 아직 살펴보는 중이다
      slow.forEach(one => one.waited = true);
      return slow.length ? '엑셀에 이름이나 번호가 있는지 아직 보고 있습니다. 조금 뒤에 다시 눌러 주세요.' : '';
    },
    clear() {
      files.splice(0).forEach(one => URL.revokeObjectURL(one.url));
      hint.textContent = '';
      draw();
    },
  };
}
