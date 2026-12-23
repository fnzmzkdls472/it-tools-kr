// 이 휴대폰에 저장된 점검표와 점검한 것
import { moveDay, today } from '../core/day.js';
import { shelf } from '../core/shelf.js';
import { openStore } from '../core/store.js';
import { clean, empty, runsOf } from './model.js';

export const store = openStore({
  key: 'too-liz.check',
  version: 1,
  guide: 'too-liz.com 휴대폰 점검표에 적은 것을 보관하는 글입니다. 고치지 말고 그대로 두세요. 휴대폰을 바꾸거나 적은 것이 사라졌을 때, too-liz.com/phone/checklist 에서 \'전에 쓰던 자료 불러오기\'로 다시 넣습니다.',
  empty,
  clean,
});

// ---- 점검표(lists)와 점검한 것(runs)을 넣고, 고치고, 지운다. 돌려주는 것은 되돌리는 함수
const { find, put, drop } = shelf(store);
export const listOf = id => find('lists', id);
export const runOf = id => find('runs', id);
export const putList = list => put('lists', list);
export const putRun = run => put('runs', run);
export const dropRuns = ids => drop('runs', ids);
export function dropList(id) { // 이 점검표로 점검한 것도 함께 지운다
  const undos = [dropRuns(runsOf(store.data, id).map(run => run.id)), drop('lists', [id])];
  return () => undos.forEach(undo => undo());
}
export const setShop = shop => store.change(data => (data.shop = shop), 0);
export const setFoot = foot => store.change(data => (data.foot = foot), 0);

// ---- 점검하다 만 것. 날마다 따로 남긴다. 어제 하다 만 것이 오늘 것에 섞이면 안 된다. 일주일이 지나면 치운다
export const draftName = (list, day) => `check ${list} ${day}`;
export function tidy(now = today()) {
  Object.keys(store.drafts)
    .filter(name => name.startsWith('check ') && name.slice(-10) < moveDay(now, -7))
    .forEach(name => store.setDraft(name, null));
}
