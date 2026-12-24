// 다음에 다시 묻지 않게 기억하는 것: 양식의 칸과 보내는 분, 줄인 상품 이름, 택배사 이름. 주문과 비밀번호는 기억하지 않는다
import { formKey } from './form.js';

const KEY = 'too-liz.ship';
const MOST = 8; // 양식은 이만큼만
export const empty = () => ({ forms: [], shorts: {}, courier: '' });

const isText = x => typeof x === 'string';
const isCell = x => isText(x) || typeof x === 'number';
function isForm(x) {
  return Boolean(x) && isText(x.file) && ['xlsx', 'xls', 'csv'].includes(x.type) && isText(x.sheet)
  && Array.isArray(x.above) && x.above.every(y => Array.isArray(y) && y.every(isCell))
  && Array.isArray(x.columns) && x.columns.length > 0 && x.columns.every(y => y && isText(y.name) && isText(y.title) && isText(y.source) && isText(y.value));
}

function clean(data) {
  const { forms, shorts, courier } = data ?? {};
  return {
    forms: Array.isArray(forms) ? forms.filter(isForm).slice(0, MOST) : [],
    shorts: shorts && typeof shorts === 'object' ? Object.fromEntries(Object.entries(shorts).filter(([, x]) => isText(x) && x)) : {},
    courier: isText(courier) ? courier : '',
  };
}

export function load() {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY)));
  }
  catch {
    return empty(); // 저장이 막힌 브라우저이거나 남은 것이 깨졌다
  }
}
export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  }
  catch {
    // 저장이 막힌 브라우저에서는 이번에만 쓴다
  }
}
export function forget() {
  try {
    localStorage.removeItem(KEY);
  }
  catch {
    // 저장한 것도 없다
  }
}

// 방금 쓴 양식을 맨 앞에 둔다
export const withForm = (data, form) => ({ ...data, forms: [form, ...data.forms.filter(x => formKey(x) !== formKey(form))].slice(0, MOST) });
// 같은 양식을 전에 썼으면 그때 고른 것을 따른다. 파일에서 배운 값이 있으면 그것이 새것이다
export function recall(data, form) {
  const old = data.forms.find(x => formKey(x) === formKey(form));
  return old ? { ...form, together: old.together, columns: form.columns.map((x, i) => ({ ...old.columns[i], value: x.source === 'fixed' && old.columns[i].source === 'fixed' && x.value ? x.value : old.columns[i].value })) } : form;
}
