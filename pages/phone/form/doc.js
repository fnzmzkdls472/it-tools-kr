// 서류 한 장의 값. { 칸 이름: 값 } 인 보통 자료라서 그대로 저장하고 파일로 내보낼 수 있다.
// 우리 정보(me)는 따로 저장해 두고, 셈하거나 그릴 때 { ...우리 정보, ...서류 } 로 합쳐 넘긴다.
import { date, isDay, moveDay, parts, today } from '../core/day.js';
import { calc, filled, matches, nothing } from './calc.js';

const clock = now => [now.getHours(), now.getMinutes()].map(n => String(n).padStart(2, '0')).join(':');
// 문서 번호는 앞 서류의 끝 숫자에 1 을 더한다. 2026-0012 다음은 2026-0013
const next = text => text.replace(/\d+(?=\D*$)/, n => String(Number(n) + 1).padStart(n.length, '0'));
// 칸마다 값을 만든다. 셈하는 칸은 저장하지 않으므로 뺀다
const each = (fields, make) => Object.fromEntries(fields.filter(field => !field.op).map(field => [field.name, make(field)]));

export const LATER = /^([1-9]\d{0,2})([일달]) 뒤$/; // 날짜 칸의 처음 값으로 쓰는 '14일 뒤', '12달 뒤'
// 오늘에서 센다. 몇 달 뒤면 같은 날이고, 그 달에 없는 날이면 그달의 마지막 날이다(1월 31일의 한 달 뒤는 2월 28일)
function later(now, start) {
  const [, count, unit] = start.match(LATER);
  if (unit === '일') {
    return moveDay(today(now), Number(count));
  }
  const [y, m, d] = parts(today(now));
  const [same, end] = [date(y, m + Number(count), d), date(y, m + Number(count) + 1, 0)];
  return same < end ? same : end;
}

function first(field, last, now) {
  const { name, type, start, fixed } = field;
  if (type === 'serial' && last[name]) {
    return next(last[name]);
  }
  if (fixed) {
    return fixed.map(line => ({ ...newLine(field, now), ...line }));
  }
  if (type === 'date' && LATER.test(start)) {
    return later(now, start);
  }
  const words = { today: today(now), now: clock(now), last: last[name] };
  const value = (start in words ? words[start] : start) ?? nothing(field);
  return Array.isArray(value) ? [...value] : value; // 같은 목록을 함께 쓰면, 고칠 때 앞 서류나 정의까지 바뀐다
}

// 새 서류. 처음 값이 들어 있다. last: 바로 앞에 쓴 서류('last' 와 문서 번호에 쓴다)
export const blank = (form, last = {}, now = new Date()) => each(form.ask.flatMap(group => group.fields), field => first(field, last, now));

// 앞 서류를 본떠 쓰는 새 서류. 날짜, 번호, 사진, 서명과 서류마다 다시 적어야 하는 칸(once)은 새 서류처럼 둔다. 줄 표 안의 once 칸과 사진도 줄마다 그렇게 한다
// 다만 줄마다 적는 날짜와 시각은 비운다. 줄이 여럿인데 모두 오늘일 리가 없다
const FRESH = ['date', 'time', 'serial', 'photo', 'sign'];
export function copy(form, doc, last, now) {
  const kept = form.ask.flatMap(group => group.fields).filter(field => !field.once && !FRESH.includes(field.type));
  const old = clean(form, doc);
  const start = now ?? new Date();
  const fresh = ({ type, cols }, value) => (type === 'rows' ? value.map(line => ({ ...line, ...each(cols.filter(col => col.once || col.type === 'photo'), col => (['date', 'time'].includes(col.type) ? '' : first(col, {}, start))) })) : value);
  return { ...blank(form, last, now), ...each(kept, field => fresh(field, old[field.name])) };
}

// 줄 표에 더할 새 줄. last: 바로 윗줄('last' 에 쓴다)
export function newLine(field, now = new Date(), last = {}) {
  return each(field.cols, col => first(col, last, now));
}

const isText = v => typeof v === 'string';
const isPicture = v => /^data:image\/(png|jpeg);base64,/.test(v);
const isAmount = v => Number.isFinite(v) && Math.abs(v) < 1e15; // 이보다 크면 원 단위까지 맞게 셈하지 못한다
const MANY = 1e5; // 서명의 점이 이보다 많으면 그리다가 멈춘다. 보통은 몇천 개다
const RIGHT = {
  number: isAmount,
  money: isAmount,
  date: v => isText(v) && isDay(v),
  time: v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v),
  sign: v => Number.isFinite(v?.w) && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v.at) && Array.isArray(v.strokes)
    && v.strokes.every(line => Array.isArray(line) && line.length > 1 && line.every(Number.isFinite)) && v.strokes.flat().length < MANY,
  image: isPicture,
};

function neat(field, value) {
  const { type, cols, fixed } = field;
  if (type === 'rows') {
    const lines = Array.isArray(value) ? value.filter(line => line && typeof line === 'object') : [];
    const whole = line => each(cols, col => neat(col, line[col.name]));
    // 줄이 정해진 표는 줄의 이름으로 찾아 넣는다. 판이 바뀌어 줄이 늘거나 자리를 옮겨도 적은 것이 제 줄로 간다
    const old = line => lines.find(one => Object.keys(line).every(key => one[key] === line[key])) ?? {};
    return fixed ? fixed.map(line => ({ ...whole(old(line)), ...line })) : lines.map(whole);
  }
  if (type === 'many' || type === 'photo') {
    return Array.isArray(value) ? value.filter(type === 'photo' ? isPicture : isText) : [];
  }
  return (RIGHT[type] ?? isText)(value) ? value : nothing(field);
}

// 저장해 둔 것이나 파일에서 읽은 것을 지금 정의에 맞춘다. 빠진 칸은 비워 두고, 지금 정의에 없는 칸도 버리지 않는다
// 우리 정보는 들어 있을 때만(서명해서 굳힌 서류) 맞춘다. 빈칸으로 채우면 따로 저장해 둔 우리 정보를 가린다
// clean(form, 우리 정보) 는 아무것도 적지 않은 빈 종이다
export function clean(form, raw = {}) {
  const fields = form.fields.filter(field => field.name in raw || !form.me.includes(field));
  return { ...raw, ...each(fields, field => neat(field, raw[field.name])) };
}

// 저장해 둔 우리 정보. 아직 적은 적이 없는 칸에는 처음 값을 넣는다
export function mine(form, saved = {}) {
  const now = clean(form, saved);
  return each(form.me, field => (field.name in saved ? now[field.name] : first(field, {}, new Date())));
}

// 꼭 적어야 하는데 비어 있는 칸들. 위에서 아래로 [{ name, label, mine, line, col }]
// mine: 우리 정보의 칸인지. 줄 표 안의 칸이면 line 은 몇째 줄(0부터), col 은 그 칸의 이름
export function missing(form, values) {
  const look = (fields, all, spot) => fields.filter(field => matches(field.when, all)).flatMap((field) => {
    const { name, label, must, cols } = field;
    const inside = (cols ? all[name] : []).flatMap((line, i) => look(cols, { ...all, ...line }, col => ({ name, label: `${label} ${i + 1}째 줄 ${col.label}`, mine: false, line: i, col: col.name })));
    return [...(must && !filled(all[name]) ? [spot(field)] : []), ...inside];
  });
  return look(form.fields, calc(form, values), field => ({ name: field.name, label: field.label, mine: form.me.includes(field) }));
}

// ---- 서명. 서명하면 그때의 내용(우리 정보까지)으로 굳힌다. 그 뒤에 내용을 고치면 서명을 지운다
// drawing: { w, h, strokes: [[x, y, x, y, …], …] }. 돌려주는 것을 서류로 저장한다
export const sign = (form, values, name, drawing, now = new Date()) => ({ ...clean(form, values), [name]: { ...drawing, at: `${today(now)}T${clock(now)}` } });

// 서명한 칸들의 이름. 하나라도 있으면 고치기 전에 서명이 지워진다고 알린다. 새 판에서 서명 칸의 이름을 바꾸거나 빼도 알아보게, 정의가 아니라 적힌 값으로 가린다
export const signed = doc => Object.keys(doc).filter(name => doc[name]?.strokes);

// 서명을 지우고, 굳혀 둔 우리 정보도 버려 지금 것을 다시 따르게 한다. 셈하는 방법은 서류의 것이라 남긴다
export function unsign(form, doc) {
  const gone = [...signed(doc), ...form.me.filter(field => !form.rules.includes(field)).map(field => field.name)];
  return Object.fromEntries(Object.entries(doc).filter(([name]) => !gone.includes(name)));
}
