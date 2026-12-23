// 사진. 적은 것에는 번호만 두고, 사진은 이 휴대폰의 다른 자리(IndexedDB)에 둔다. 글보다 훨씬 커서 한데 둘 수 없다. 무슨 사진인지는 모른다
import { disk, memory } from '../form/box.js';
import { loadImage, shrink } from '../form/photo.js';
import { newId } from './id.js';
import { button, h } from './ui.js';

const LONG = 1000; // 긴 쪽의 점 수. 크게 보아도 알아볼 만큼
const DAY = 864e5;

// name: 자리의 이름, spare: 자리가 모자랄 때 지우면 되는 것('지난 접수증을')
export function photoBox(name, spare) {
  let box; // 여는 중이거나 연 자리
  let blocked = false;

  function open() {
    return box ??= disk(name).catch(() => {
      blocked = true;
      return memory();
    });
  }

  // 고른 파일을 줄여서 넣고 번호를 돌려준다
  async function addPhoto(file) {
    const src = await shrink(file, LONG);
    const id = newId();
    try {
      await (await open()).write([['pictures', id, src]]);
    }
    catch {
      throw new Error(`사진을 넣을 자리가 모자랍니다. ${spare} 지운 다음 다시 넣어 주세요.`);
    }
    return id;
  }

  // 사진의 주소. 이 휴대폰에 없으면 '' 이다
  const srcOf = async id => (await (await open()).get('pictures', id).catch(() => '')) ?? '';

  // 그림에 넣을 수 있게 연 사진들. 이 휴대폰에 없는 것은 건너뛴다
  async function imagesOf(ids) {
    const found = await Promise.all(ids.map(async id => loadImage(await srcOf(id)).catch(() => null)));
    return found.filter(Boolean);
  }

  // 어디에도 쓰이지 않는 사진을 지운다. 방금 뺀 것은 되돌릴 수 있게 하루 동안 그대로 둔다. 번호의 앞이 넣은 때다
  async function sweep(used, now = Date.now()) {
    const place = await open();
    const left = (await place.keys('pictures')).filter(id => !used.has(id) && Number.parseInt(id, 36) < now - DAY);
    if (left.length) {
      await place.write(left.map(id => ['pictures', id]));
    }
  }

  // isBlocked: 창을 닫으면 사진이 사라지는 브라우저인지. 사진을 한 장 넣어 본 다음에 안다
  return { isBlocked: () => blocked, addPhoto, srcOf, imagesOf, sweep };
}

// 사진을 찍거나 골라 넣고 빼는 칸. box: photoBox 가 준 것, most: 몇 장까지, list(): 지금 넣은 번호들, put(번호들): 바뀐 것을 적는다
// lost: 사진이 남지 않는 브라우저에서 할 말
export function photoField({ box, most, list, put, lost }) {
  const shots = h('div.shots');
  const note = h('p.hint', { role: 'status' });
  let busy = false;

  // 고른 사진을 하나씩 줄여 넣는다. 다 넣을 때까지는 또 고르지 못한다
  async function take(files) {
    const room = most - list().length;
    let words = files.length > room ? `${most}장까지 넣을 수 있습니다. 앞에서부터 ${room}장만 넣었습니다.` : '';
    busy = true;
    paint();
    for (const file of files.slice(0, room)) {
      try {
        const id = await box.addPhoto(file);
        put([...list(), id]);
      }
      catch (error) {
        words = error.message;
      }
    }
    busy = false;
    await paint();
    note.textContent = words || (box.isBlocked() ? lost : '');
  }
  const picker = (text, props) => {
    const input = h('input', { type: 'file', accept: 'image/*', ...props });
    input.addEventListener('change', () => {
      const files = [...input.files];
      input.value = ''; // 같은 사진을 다시 골라도 알아차리게
      files.length && take(files);
    });
    return h('label.btn.line', input, text);
  };
  const picks = h('div.acts', picker('사진 찍기', { capture: 'environment' }), picker('앨범에서 고르기', { multiple: true }));
  async function paint() {
    const ids = list();
    picks.hidden = busy || ids.length >= most;
    note.textContent = busy ? '사진을 줄이고 있습니다.' : '';
    const srcs = await Promise.all(ids.map(box.srcOf));
    if (ids === list()) {
      shots.replaceChildren(...ids.map((photo, i) => h('figure',
        srcs[i] ? h('img', { src: srcs[i], alt: `사진 ${i + 1}` }) : h('p', '이 휴대폰에 없는 사진'),
        button('button', '빼기', () => {
          put(list().filter(one => one !== photo));
          paint();
        }, { 'aria-label': `사진 ${i + 1} 빼기` }))));
    }
  }
  paint();
  return h('div.photo-box', shots, picks, note);
}
