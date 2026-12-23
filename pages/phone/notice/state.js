// 이 휴대폰에 저장된 안내문과 가게 이름
import { openStore } from '../core/store.js';
import { MANY, clean, empty } from './model.js';

export const store = openStore({
  key: 'too-liz.notice',
  version: 1,
  guide: 'too-liz.com 가게 안내문 만들기에 적은 것을 보관하는 글입니다. 고치지 말고 그대로 두세요. 휴대폰을 바꾸거나 적은 것이 사라졌을 때, too-liz.com/phone/shop-notice 에서 \'전에 쓰던 자료 불러오기\'로 다시 넣습니다.',
  empty,
  clean,
});

export const noteOf = id => store.data.notes.find(one => one.id === id);

// 안내문 하나를 넣거나 고친다. 새것은 맨 뒤에 두고, 너무 많아지면 옛것부터 뺀다. 돌려주는 것은 되돌리는 함수
export function putNote(one) {
  const old = noteOf(one.id);
  store.change((data) => {
    const at = data.notes.findIndex(({ id }) => id === one.id);
    data.notes.splice(at < 0 ? data.notes.length : at, 1, one);
    data.notes = data.notes.slice(-MANY.notes);
  });
  return () => (old ? putNote(old) : dropNote(one.id));
}

export function dropNote(id) {
  const at = store.data.notes.findIndex(one => one.id === id);
  const old = store.data.notes[at];
  store.change(data => (data.notes = data.notes.filter(one => one.id !== id)));
  return () => old && store.change(({ notes }) => notes.splice(at, 0, old));
}
