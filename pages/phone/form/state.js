// 지금 연 양식과, 이 휴대폰에 적어 둔 서류. 화면들은 모두 여기를 거쳐 읽고 고친다.
import { today } from '../core/day.js';
import { refresh, toast } from '../core/ui.js';
import { calc, matches } from './calc.js';
import { read } from './check.js';
import { blank, clean, copy, mine, missing, sign, signed, unsign } from './doc.js';
import { fill, titleOn } from './look.js';

export const now = {
  def: null, // 양식의 정의
  form: null, // 정의를 편 것
  keep: null, // 적은 서류. keep.js 의 openKeep() 이 연 것
  url: '', // 이 화면을 여는 주소
  closed: false, // 닫은 양식인지. 적어 둔 서류를 보고 보낼 수만 있다
  turn: 0, // 무엇이든 바뀔 때마다 커진다. 그려 둔 종이가 아직 맞는지 볼 때 쓴다
};

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---- 우리 정보
export const us = () => mine(now.form, now.keep.rest.us);
export function setUs(name, value) {
  now.turn++;
  return now.keep.set('us', { ...now.keep.rest.us, [name]: value });
}

// ---- 서류
export const isSigned = doc => signed(doc.values).length > 0;

// 서명한 서류는 서명할 때의 판으로 보이고 그린다. 그 판의 정의는 이 휴대폰에 남아 있다
const olds = new Map();
export function formOf(doc) {
  if (!doc || doc.v === now.form.v || !isSigned(doc)) {
    return now.form;
  }
  if (!olds.has(doc.v)) {
    try {
      olds.set(doc.v, read(now.keep.rest.forms[doc.v]));
    }
    catch {
      olds.set(doc.v, now.form); // 남아 있지 않으면 지금 판으로 보인다
    }
  }
  return olds.get(doc.v);
}

let begun = {}; // 새로 쓰기 시작했지만 아직 아무것도 적지 않은 서류

// 날이 바뀌었으면 어제 시작해 둔 빈 서류는 잊는다. 다시 시작하면 오늘 날짜가 들어간다
export function forget() {
  begun = {};
}

// 새 서류를 시작한다. like 를 주면 그 서류를 본떠 쓴다. as 는 본뜨면서 바꿀 서류의 이름(kind). 무엇이든 적으면 그때 저장된다
// 부가세 방식처럼 셈을 바꾸는 우리 정보는 서류에 함께 적는다. 나중에 우리 정보를 바꿔도 전에 쓴 서류의 금액은 그대로다
export function begin(id, like, as) {
  const { form, keep } = now;
  const last = [...keep.docs.values()].reduce((a, b) => (a?.made > b.made ? a : b), null)?.values;
  const old = keep.docs.has(like) ? keep.whole(like) : null;
  const rules = form.rules.map(({ name }) => [name, { ...us(), ...old }[name]]);
  begun = { id, values: { ...Object.fromEntries(rules), ...(old ? copy(form, old, last) : blank(form, last)), ...(as && { [form.kind]: as }) } };
}

// 서류 하나의 값. 저장된 것이면 사진까지 꺼낸(keep.open) 다음에 부른다. 지워졌으면 null
export function whole(id) {
  const doc = now.keep.docs.get(id);
  return doc ? clean(formOf(doc), now.keep.whole(id)) : begun.id === id ? begun.values : null;
}

// 셈한 값까지 모두
export const allOf = id => calc(formOf(now.keep.docs.get(id)), { ...us(), ...whole(id) });

// 서류의 이름. 한 양식으로 여러 서류를 쓰면(kind) 고른 말이, 아니면 종이에 찍히는 제목이 이름이다
export function nameOf(id) {
  const form = formOf(now.keep.docs.get(id));
  const all = allOf(id);
  return all[form.kind] || titleOn(form, all);
}

// 목록에 보일 [날짜, 이름, 금액]. 사진을 꺼내지 않아도 된다
export function rowOf(id) {
  const form = formOf(now.keep.docs.get(id));
  const all = allOf(id);
  return form.list.map(text => fill(text, form.map, all).trim());
}

// 꼭 적어야 하는데 비어 있는 칸들. mine 은 우리 정보의 칸을 볼지. 서명은 서류를 본 다음에 받으므로 뺀다
export function lacks(id, mine) {
  const form = formOf(now.keep.docs.get(id));
  return missing(form, { ...us(), ...whole(id) }).filter(one => one.mine === mine && form.map[one.name].type !== 'sign');
}

// 서류를 보이기 전에 우리 정보를 물어야 하는지. 꼭 있어야 하는 것이 비었거나, 묻는 화면에서 적다가 '다음' 을 누르지 않았을 때(asking)다
// 이미 서명하거나 보낸 서류에는 묻지 않는다
export function asks(id) {
  const { closed, keep } = now;
  const doc = keep.docs.get(id);
  return !closed && !(doc && (doc.sent || isSigned(doc))) && (Boolean(keep.rest.asking) || lacks(id, true).length > 0);
}

// 저장한다. v 는 이 서류를 그릴 판
function store(id, v, values) {
  now.turn++;
  return now.keep.put({ id, v, made: now.keep.docs.get(id)?.made ?? Date.now(), at: Date.now(), values });
}

// 서류를 고치고 저장한다. edit(지금 값) 이 새 값을 돌려준다
// 그 사이에 다른 창에서 지웠거나 서명을 받았으면 넣지 않는다. 알리고, 지금 있는 대로 다시 보인다. 이때는 돌려주는 것이 없다
export function change(id, edit) {
  const { form, keep } = now;
  const doc = keep.docs.get(id);
  if (whole(id) && !(doc && (isSigned(doc) || !keep.isOpen(id)))) {
    return store(id, form.v, edit(whole(id)));
  }
  document.activeElement.blur();
  refresh();
  toast('이미 지워졌거나 서명을 받은 서류라, 방금 적은 것을 넣지 않았습니다.', null, true);
}

// 서명을 넣고 그때의 내용으로 굳힌다. 나중에도 이 판으로 그려야 해서 정의를 남겨 둔다
export function addSign(id, name, drawing) {
  const { def, keep } = now;
  const form = formOf(keep.docs.get(id));
  if (!keep.rest.forms?.[form.v]) {
    keep.set('forms', { ...keep.rest.forms, [form.v]: def });
  }
  return store(id, form.v, sign(form, { ...us(), ...whole(id) }, name, drawing));
}

// 서명을 지운다. 지금 판과 지금의 우리 정보를 다시 따른다
export const dropSign = id => store(id, now.form.v, unsign(formOf(now.keep.docs.get(id)), whole(id)));

// ---- 손님에게 건넨 서류. 적어 두어서, 창을 닫았다 열어도 직원이 받을 때까지는 그 서류만 보인다
// { id, depth, done }. depth 는 건넬 때의 화면이 몇 째였는지, done 은 손님이 다 적었는지
export const held = () => now.keep.rest.guest;
export const hold = some => now.keep.set('guest', some && { ...held(), ...some });

// 손님이 서명할 칸 가운데 아직 비어 있는 것
export function unsigned(id) {
  const all = allOf(id);
  return now.form.ask.filter(({ guest }) => guest).flatMap(({ fields }) => fields).filter(({ name, type, when }) => type === 'sign' && matches(when, all) && !all[name]);
}

// 보내거나(saved 면 휴대폰에 저장한) 날을 적어 둔다. 여러 장을 보내다가 돌아와도 어디까지 보냈는지 목록에 보인다. 내용을 고치면 사라진다
export function setSent(id, saved) {
  const { keep } = now;
  const doc = keep.docs.get(id);
  if (doc && !(saved && doc.sent)) {
    keep.put({ ...doc, values: keep.whole(id), sent: { day: today(), saved } });
  }
}

// 서류의 지금 모습을 들고 있다가, 부르면 그때로 되돌리는 함수
export function snapshot(id) {
  const { keep } = now;
  const old = { ...keep.docs.get(id), values: keep.whole(id) };
  return () => {
    now.turn++;
    return keep.put(old);
  };
}
