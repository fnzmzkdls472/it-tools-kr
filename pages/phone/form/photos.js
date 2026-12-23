// 그림을 넣는 칸들: 사진 여러 장, 로고 하나, 도장
import { button, choice, field, h, textInput, toast } from '../core/ui.js';
import { drawNameSeal, photoSeal } from '../statement/seal.js';
import { shrink } from './photo.js';
import { now } from './state.js';
import { takenOn } from './taken.js';

// 파일을 고르는 단추. 고른 파일들을 run 에 넘긴다
function picker(look, text, props, run) {
  const input = h('input', { type: 'file', accept: 'image/*', ...props });
  input.addEventListener('change', async () => {
    const files = [...input.files];
    input.value = ''; // 같은 사진을 다시 골라도 알아차리게
    await run(files);
  });
  return h(look, input, text);
}

let busy = null;
// 사진을 줄이고 있으면 끝날 때 풀리는 약속, 아니면 null
export const shrinking = () => busy;
const rows = new Map(); // 사진 칸마다 다시 그리는 함수. 사진을 줄이는 동안 다른 화면에 다녀오면 칸이 새로 만들어져서, 지금 화면에 있는 것을 찾아 그린다
const drawAll = () => rows.forEach(draw => draw());

// 고른 사진을 하나씩 줄여 put(사진, 찍은 날) 에 넘긴다. id 는 서류, room() 은 더 넣을 수 있는 장 수(지워진 서류면 없다), row 는 다 넣지 못했을 때 왜인지 알릴 칸
// 사진을 줄이는 동안 다른 화면에 다녀올 수 있어서, 넣을 때마다 지금 것을 다시 읽는다. 다 넣을 때까지는 또 고르지 못한다. 화면마다 따로 줄이면 메모리도 모자란다
async function take(files, { id, room, put, row, full }) {
  const most = room();
  if (most === undefined) { // 고르는 사이에 다른 창에서 지운 서류다. 화면은 이미 지워졌다고 말하고 있다
    return;
  }
  row.classList.remove('wrong');
  const shrinkAll = async () => {
    let words = files.length > most ? `${full} 앞에서부터 ${most}장만 넣었습니다.` : '';
    for (const file of files.slice(0, most)) {
      try {
        const [photo, day] = [await shrink(file), await takenOn(file)];
        await now.keep.open(id);
        room() > 0 && put(photo, day);
      }
      catch (error) {
        words = error.message;
      }
    }
    return words;
  };
  busy = shrinkAll();
  drawAll();
  const words = await busy;
  busy = null;
  drawAll();
  if (words) {
    row.isConnected ? row.say(words) : toast(words, null, true);
  }
}

// 사진 여러 장을 골라 한 장마다 put(사진, 찍은 날) 을 부르는 단추. 줄 표에서 사진마다 한 줄씩 만들 때 쓴다. key 는 이 단추의 이름, done 은 다 넣은 뒤에 할 일, 나머지는 take 를 보라
export function photoLines(key, text, { done, ...options }) {
  const one = picker('label.btn.line.many', text, { multiple: true }, async (files) => {
    await take(files, options);
    done();
  });
  const wait = h('p.hint', { role: 'status' }, '사진을 줄이고 있습니다.');
  rows.set(key, () => {
    one.hidden = Boolean(busy) || !(options.room() > 0);
    wait.hidden = !busy;
  });
  rows.get(key)();
  return [one, wait];
}

// 사진 칸. get() 은 지금 들어 있는 사진들(지워진 서류면 없다), put(사진들) 은 저장하는 함수
export function photoField({ name, label, max, hint = '' }, id, get, put) {
  const row = h('div.photos');
  const shots = h('div.shots');
  const say = h('p.hint', { role: 'status' });
  const save = (list) => {
    put(list.slice(0, max)); // 뺀 것을 되돌리기 전에 다른 사진을 넣었을 수도 있다
    drawAll();
  };
  const swap = (i, j) => {
    const list = [...get()];
    [list[i], list[j]] = [list[j], list[i]];
    save(list);
  };
  function remove(i) {
    const old = get()[i];
    save(get().filter((_, n) => n !== i));
    toast('사진을 뺐습니다.', async () => {
      await now.keep.open(id);
      get() && save([...get().slice(0, i), old, ...get().slice(i)]);
    });
  }
  const add = files => take(files, { id, row, room: () => get() && max - get().length, put: photo => save([...get(), photo]), full: `${max}장까지 넣을 수 있습니다.` });

  const adds = h('div.acts',
    picker('label.btn.line', '사진 찍기', { capture: 'environment' }, add),
    picker('label.btn.line', '앨범에서 고르기', { multiple: max > 1 }, add));
  function draw() {
    const list = get() ?? [];
    shots.classList.toggle('one', max === 1); // 한 장만 넣는 칸이면 크게 보인다. 영수증은 보면서 나머지를 적는다
    shots.replaceChildren(...list.map((src, i) => h('figure',
      h('img', { src, alt: max > 1 ? `${label} ${i + 1}` : label }),
      h('div',
        max > 1 && button('button', '‹', () => swap(i, i - 1), { 'aria-label': '앞으로', 'disabled': i === 0 }),
        button('button', '빼기', () => remove(i)),
        max > 1 && button('button', '›', () => swap(i, i + 1), { 'aria-label': '뒤로', 'disabled': i === list.length - 1 })))));
    adds.hidden = Boolean(busy) || list.length >= max;
    say.textContent = busy ? '사진을 줄이고 있습니다.' : hint;
  }
  rows.set(name, draw);

  row.append(h('p.label', label, max > 1 && h('small', `${max}장까지`)), shots, adds, say);
  row.say = (words, wrong = false) => {
    say.textContent = words;
    row.classList.toggle('wrong', wrong);
    if (wrong) {
      adds.querySelector('input').focus();
    }
  };
  draw();
  return row;
}

// 로고처럼 그림 하나
export function imageField({ label, hint = '' }, value, put) {
  const say = h('p.small', { role: 'status' }, hint);
  const picture = h('img.stamp.logo', { alt: label });
  const drop = button('button.plain', '빼기', () => use(''));
  function show(src) {
    picture.src = src;
    picture.hidden = drop.hidden = !src;
    say.textContent = hint;
  }
  function use(src) {
    show(src);
    put(src);
  }
  show(value);
  return h('div.photo', h('p.label', label), picture, picker('label.btn.line', '사진에서 고르기', {}, async ([file]) => {
    try {
      use(await shrink(file, 640));
    }
    catch (error) {
      say.textContent = error.message;
    }
  }), drop, say);
}

// 도장. 값은 새길 이름이거나, 사진에서 도장만 남긴 그림이다. name() 은 처음에 넣어 줄 이름
export function sealField({ label }, value, put, name) {
  const isPhoto = value.startsWith('data:');
  const left = { name: isPhoto ? '' : value, photo: isPhoto ? value : '' }; // 이리저리 골라도 앞의 것이 남아 있게
  const say = h('p.small', { role: 'status' });
  const picture = h('img.stamp', { alt: '고른 도장' });
  const canvas = h('canvas.stamp', { width: 192, height: 192 });
  const [named, shot] = [h('div'), h('div.photo')];
  const letters = field('새길 이름', textInput(left.name, { maxLength: 12, oninput: () => use('name', letters.input.value.trim()) }));

  function use(kind, now = left[kind]) {
    left[kind] = now;
    put(now ?? '');
    show(kind);
  }
  function show(kind) {
    named.hidden = kind !== 'name';
    shot.hidden = kind !== 'photo';
    picture.hidden = !left.photo;
    picture.src = left.photo;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 192, 192);
    drawNameSeal({ ctx, k: 1 }, left.name, 0, 0, 192);
  }
  named.append(letters, h('div.photo', canvas));
  shot.append(picture, picker('label.btn.line', '도장 사진 고르기', {}, async ([file]) => {
    say.textContent = '도장만 남기고 있습니다.';
    try {
      use('photo', await photoSeal(file));
      say.textContent = '바탕을 지웠습니다. 종이에 이렇게 들어갑니다.';
    }
    catch (error) {
      say.textContent = error.message;
    }
  }), say);

  const kind = isPhoto ? 'photo' : value ? 'name' : '';
  const row = h('div', choice(label, [
    ['', '없음'],
    ['name', '이름으로', '동그란 도장을 만들어 넣습니다.'],
    ['photo', '사진에서', '흰 종이에 찍은 도장의 사진을 고르세요. 종이는 지우고 도장만 남깁니다.'],
  ], kind, (next) => {
    if (next === 'name' && !left.name) {
      left.name = letters.input.value = name();
    }
    use(next);
  }), named, shot);
  show(kind);
  return row;
}
