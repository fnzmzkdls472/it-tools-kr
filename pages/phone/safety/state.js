// 이 휴대폰에 저장된 안전회의와 위험성평가표
import { openStore } from '../core/store.js';
import { clean, empty } from './model.js';
import { sweep } from './photos.js';

export const store = openStore({
  key: 'too-liz.safety',
  version: 1,
  guide: 'too-liz.com 휴대폰 TBM 일지와 위험성평가표에 적은 것을 보관하는 글입니다. 고치지 말고 그대로 두세요. 휴대폰을 바꾸거나 적은 것이 사라졌을 때, too-liz.com/phone/tbm-log 에서 \'전에 쓰던 자료 불러오기\'로 다시 넣습니다. 사진은 들어 있지 않습니다.',
  empty,
  clean,
});

// ---- 회의(meets)와 표(sheets)를 넣고, 고치고, 지운다. 돌려주는 것은 되돌리는 함수
const find = (kind, id) => store.data[kind].find(one => one.id === id);
export const meetOf = id => find('meets', id);
export const sheetOf = id => find('sheets', id);

// count: 보관하라고 알릴 때 셀 것인지. 서명과 상·중·하는 한 번에 여럿을 누르므로 세지 않는다
function put(kind, one, count = 1) {
  const old = find(kind, one.id);
  store.change((data) => {
    const at = data[kind].findIndex(({ id }) => id === one.id);
    data[kind].splice(at < 0 ? data[kind].length : at, 1, one);
  }, count);
  return () => (old ? put(kind, old) : drop(kind, [one.id]));
}
function drop(kind, ids) {
  const old = store.data[kind];
  store.change(data => (data[kind] = data[kind].filter(({ id }) => !ids.includes(id))));
  return () => store.change((data) => { // 지운 것을 있던 자리에 되돌린다. 그사이 고치거나 더 적은 것은 그대로 둔다
    const now = data[kind];
    data[kind] = [...old.map(one => now.find(({ id }) => id === one.id) ?? one).filter(({ id }) => ids.includes(id) || now.some(one => one.id === id)), ...now.filter(({ id }) => !old.some(one => one.id === id))];
  });
}
export const putMeet = meet => put('meets', meet);
export const dropMeets = ids => drop('meets', ids);
export const putSheet = sheet => put('sheets', sheet);
export const dropSheet = id => drop('sheets', [id]);

// 한 사람의 서명이나, 왔는지를 고친다. 다른 창에서 지웠으면 아무 일도 하지 않는다
export function setPerson(id, name, values) {
  const meet = meetOf(id);
  return meet ? put('meets', { ...meet, people: meet.people.map(one => (one.name === name ? { ...one, ...values } : one)) }, 0) : () => {};
}
// 표의 정보를 고친다. 적는 대로 저장한다
export const setSheet = (id, values) => store.change(({ sheets }) => Object.assign(sheets.find(sheet => sheet.id === id) ?? {}, values), 0);
// 위험 하나를 넣거나 고친다
export function putItem(id, item, count) {
  const sheet = sheetOf(id);
  if (!sheet) {
    return () => {};
  }
  const found = sheet.items.some(one => one.id === item.id);
  return put('sheets', { ...sheet, items: found ? sheet.items.map(one => (one.id === item.id ? item : one)) : [...sheet.items, item] }, count);
}
export function dropItem(id, item) {
  const sheet = sheetOf(id);
  return sheet ? put('sheets', { ...sheet, items: sheet.items.filter(one => one.id !== item) }) : () => {};
}

// 쓰이지 않는 사진을 치운다. 자료를 제대로 읽었을 때만 한다. 읽지 못했으면 어느 사진이 쓰이는지 알 수 없다
export async function tidy() {
  if (store.trouble || store.broken) {
    return;
  }
  const boxes = [store.data, ...store.olds.map(({ box }) => box?.data)];
  const kept = [...boxes.flatMap(data => data?.meets ?? []), ...Object.values(store.drafts)].flatMap(({ photos }) => photos ?? []);
  await sweep(new Set(kept)).catch(() => {}); // 다음에 열 때 다시 한다
}
