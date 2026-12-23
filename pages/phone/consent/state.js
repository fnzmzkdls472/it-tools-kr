// 이 휴대폰에 저장된 동의서와, 지금 손님이 적고 있는 것
import { today } from '../core/day.js';
import { openStore } from '../core/store.js';
import { timeNow } from '../core/time.js';
import { blankAnswers, clean, empty, frozen, keepSheet, newForm, sealed, tidySheets } from './model.js';

export const store = openStore({
  key: 'too-liz.consent',
  version: 1,
  guide: 'too-liz.com 휴대폰 동의서에 적은 것을 보관하는 글입니다. 고치지 말고 그대로 두세요. 휴대폰을 바꾸거나 적은 것이 사라졌을 때, too-liz.com/phone/consent-form 에서 \'전에 쓰던 자료 불러오기\'로 다시 넣습니다.',
  empty,
  clean,
});

export const formOf = id => store.data.forms.find(one => one.id === id);
export const docOf = id => store.data.docs.find(one => one.id === id);
export const sheetOf = doc => store.data.sheets[doc.sheet];

// ---- 우리 동의서. 고치는 함수들은 되돌리는 함수를 돌려준다
function setForms(edit) {
  let old;
  store.change((data) => {
    old = data.forms;
    data.forms = edit(old);
  });
  return () => store.change(data => (data.forms = old));
}
export function addForm(kind) {
  const form = newForm(kind);
  setForms(forms => [...forms, form]);
  return form.id;
}
export const editForm = (id, some) => setForms(forms => forms.map(one => (one.id === id ? { ...one, ...some } : one)));
export const dropForm = id => setForms(forms => forms.filter(one => one.id !== id));

const editPart = (id, part, edit) => editForm(id, { [part]: edit(formOf(id)[part]) });
export const putItem = (id, part, item) => editPart(id, part, items => (items.some(one => one.id === item.id) ? items.map(one => (one.id === item.id ? item : one)) : [...items, item]));
export const dropItem = (id, part, item) => editPart(id, part, items => items.filter(one => one.id !== item));
// 한 줄 위나 아래로 옮긴다. step 은 -1 이나 1
export function moveItem(id, part, item, step) {
  return editPart(id, part, (items) => {
    const [next, at] = [[...items], items.findIndex(one => one.id === item)];
    next.splice(at + step, 0, ...next.splice(at, 1));
    return next;
  });
}

// ---- 손님이 적고 있는 것 { form 동의서, answers 적은 것, open 손님 손에 있는지, done 서명을 받은 서류의 번호 }
// 저장된 자료가 아니라 '적다 만 것' 에 둔다. 창을 닫아도 남고, 서명을 받아야 자료로 옮겨진다
export const guestNow = () => store.drafts.guest;
export const keepGuest = some => store.setDraft('guest', some && { ...guestNow(), ...some });
export const hand = (id, answers = blankAnswers()) => store.setDraft('guest', { form: frozen(formOf(id), store.data), answers, open: true });

// ---- 받은 동의서
export function addDoc(form, answers, sign) {
  let id;
  store.change((data) => {
    const doc = sealed(form, answers, { sheet: keepSheet(data.sheets, form), day: today(), time: timeNow(), sign });
    data.docs.push(doc);
    ({ id } = doc);
  });
  return id;
}
export function dropDocs(ids) {
  let old;
  store.change((data) => {
    const { docs, sheets } = data;
    old = { docs, sheets };
    data.docs = docs.filter(({ id }) => !ids.includes(id));
    tidySheets(data);
  });
  return () => store.change(data => Object.assign(data, old));
}
export function setMemo(id, memo) {
  if (docOf(id)) { // 적자마자 지웠을 수 있다
    store.change(() => (docOf(id).memo = memo), 0);
  }
}
