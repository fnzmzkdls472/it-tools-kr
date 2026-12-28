// 블로그에 올릴 글을 꺼내는 화면(/post). 사진을 휴대폰에 저장하고 글을 복사한다. 올린 글은 이 휴대폰에만 표시해 둔다.
import { copy, save } from '../phone/core/send.js';

const KEY = 'too-liz.post';
const root = document.getElementById('posts');
const all = [...root.querySelectorAll('.b-one')];
const $ = (post, look) => post.querySelector(look);

// ---- 올린 글. { 글 이름: 올린 날 }
let memory = {}; // 저장이 막힌 브라우저에서는 창이 열려 있는 동안만 기억한다
function posted() {
  try {
    memory = JSON.parse(localStorage.getItem(KEY)) ?? memory;
  }
  catch {}
  return memory;
}
function mark(key, day) {
  memory = { ...posted(), [key]: day };
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  }
  catch {}
}
const today = () => (d => `${d.getMonth() + 1}월 ${d.getDate()}일`)(new Date());

// ---- 사진. 단추를 누르고 나서 받아 오면 공유창이 열리지 않으므로, 글을 펼칠 때 미리 받아 둔다
const taken = new Map(); // 글 이름 → 파일들(받는 중이면 약속)
function fetchPics(post) {
  if (!taken.has(post.id)) {
    const files = Promise.all([...post.querySelectorAll('.b-pics img')].map(async (img, i) => {
      const got = await fetch(img.src);
      if (!got.ok) {
        throw new Error(`사진 ${i + 1}: ${got.status}`);
      }
      return new File([await got.blob()], `${post.id}-${i + 1}.png`, { type: 'image/png' });
    }));
    taken.set(post.id, files);
    files.then(list => taken.set(post.id, list), () => taken.delete(post.id));
  }
  return taken.get(post.id);
}

const SAVED = {
  kept: '\'이미지 저장\'을 누르셨으면 사진 앱에 들어 있습니다.',
  saved: '사진을 받았습니다. 다운로드 폴더에 있습니다.',
  closed: '저장하지 않고 닫혔습니다. 다시 눌러 주세요.',
};
const BY_HAND = '여기서는 한꺼번에 저장되지 않습니다. 아래 사진을 하나씩 길게 눌러 저장해 주세요.';

function say(post, text) {
  $(post, '.b-said').textContent = text;
}
function did(button, label) {
  button.closest('li').classList.add('did');
  button.textContent = label;
}

async function savePics(post, button) {
  let files = fetchPics(post);
  if (!Array.isArray(files)) {
    say(post, '사진을 불러오고 있습니다. 잠시 뒤에 다시 눌러 주세요.');
    files = await files.catch(() => null);
    say(post, files ? '사진이 준비되었습니다. 다시 눌러 주세요.' : '사진을 불러오지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요.');
    return;
  }
  const result = await save(files);
  if (result === 'hold') {
    $(post, '.b-see').open = true;
    say(post, BY_HAND);
    return;
  }
  say(post, SAVED[result]);
  if (result !== 'closed') {
    did(button, '사진을 저장했습니다');
  }
}

async function copyThis(post, button, text, label) {
  const ok = await copy(text, $(post, '.b-hand'));
  say(post, ok ? '' : '저절로 복사되지 않습니다. 아래 글을 길게 눌러 모두 고른 다음 복사해 주세요.');
  if (ok) {
    did(button, label);
  }
}

const DO = {
  pics: savePics,
  title: (post, button) => copyThis(post, button, $(post, 'h2').textContent, '제목을 복사했습니다'),
  text: (post, button) => copyThis(post, button, $(post, '.b-words').textContent, '글을 복사했습니다'),
  link: (post, button) => copyThis(post, button, post.dataset.link, '주소를 복사했습니다'),
  done(post) {
    mark(post.id, today());
    history.replaceState(null, '', location.pathname);
    draw();
    scrollTo(0, 0);
  },
};

// ---- 주소에 적힌 글을, 없으면 아직 안 올린 첫 글을 펼친다
function draw() {
  const up = posted();
  const asked = all.find(post => `#${post.id}` === location.hash);
  const now = asked ?? all.find(post => !up[post.id]);
  for (const post of all) {
    post.hidden = post !== now;
  }
  $(root, '.b-end').hidden = Boolean(now);
  for (const small of root.querySelectorAll('[data-of]')) {
    const day = up[small.dataset.of];
    small.textContent = day ? `${day}에 올렸습니다` : '아직 안 올린 글';
    small.classList.toggle('b-up', Boolean(day));
    const link = small.closest('a');
    if (small.dataset.of === now?.id) {
      link.setAttribute('aria-current', 'true');
    }
    else {
      link.removeAttribute('aria-current');
    }
  }
  if (now) {
    Promise.resolve(fetchPics(now)).catch(() => {});
  }
}

root.addEventListener('click', (event) => {
  const button = event.target.closest('[data-do]');
  if (button) {
    DO[button.dataset.do](button.closest('.b-one'), button);
  }
});
addEventListener('hashchange', () => {
  draw();
  scrollTo(0, 0);
});
draw();
