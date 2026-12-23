// 이 휴대폰에 저장된 가게 정보와 세부점검표
import { today } from '../core/day.js';
import { shelf } from '../core/shelf.js';
import { openStore } from '../core/store.js';
import { clean, empty, quarterOf } from './model.js';

export const store = openStore({
  key: 'too-liz.fire',
  version: 1,
  guide: 'too-liz.com 휴대폰 세부점검표에 적은 것을 보관하는 글입니다. 고치지 말고 그대로 두세요. 휴대폰을 바꾸거나 적은 것이 사라졌을 때, too-liz.com/phone/fire-check 에서 \'전에 쓰던 자료 불러오기\'로 다시 넣습니다.',
  empty,
  clean,
});

// ---- 점검표(sheets)를 넣고, 고치고, 지운다. 돌려주는 것은 되돌리는 함수
const { find, put, drop } = shelf(store);
export const sheetOf = id => find('sheets', id);
export const putSheet = sheet => put('sheets', sheet);
export const dropSheet = id => drop('sheets', [id]);
// 가게 정보를 고치면 이번 분기의 점검표에도 넣는다. 지난 것과 서명한 것은 그때 그대로 둔다
export function setShop(values) {
  const now = quarterOf(today());
  store.change((data) => {
    Object.assign(data.shop, values);
    data.sheets.filter(({ day, ink }) => !ink && quarterOf(day) === now).forEach(sheet => (sheet.shop = { ...data.shop }));
  }, 0);
}
export const setUntil = until => store.change(data => (data.until = until), 0);
export const setFoot = foot => store.change(data => (data.foot = foot), 0);

// ---- 점검하다 만 것. 분기마다 따로 남긴다. 지난 분기에 하다 만 것이 이번 것에 섞이면 안 된다
export const draftName = quarter => `check ${quarter}`;
export function tidy(now = today()) {
  Object.keys(store.drafts)
    .filter(name => (name.startsWith('fix ') ? !sheetOf(name.slice(4)) : name !== draftName(quarterOf(now))))
    .forEach(name => store.setDraft(name, null));
}
