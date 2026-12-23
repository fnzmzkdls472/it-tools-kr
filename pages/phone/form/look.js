// 적은 값을 보일 글로 바꾼다. 글 속의 {칸 이름:보이는 꼴} 자리에 값을 넣는다. 쓰는 법은 definition.md 의 '글 속의 칸'.
import { parts, weekday } from '../core/day.js';
import { comma } from '../core/money.js';
import { matches } from './calc.js';

// {이름} {이름:꼴} {이름=말:켬끔} {이름|비었을 때}
export const SLOT = /\{([^{}:=|]+)(?:=([^{}:|]+))?(?::([^{}|]*))?(?:\|([^{}]*))?\}/g;

const two = n => String(n).padStart(2, '0');

// 네 자리까지 읽는다. 십, 백, 천 앞의 '일' 은 뺀다
function read(four) {
  return [...String(four)].map((digit, i, all) => {
    const place = all.length - 1 - i;
    const word = digit === '1' && place ? '' : '영일이삼사오육칠팔구'[digit];
    return digit === '0' ? '' : word + ['', '십', '백', '천'][place];
  }).join('');
}

// 301000 을 '삼십만천' 으로. 만은 '일만' 으로 적는다. 원 미만은 읽지 않는다
export function hangul(n) {
  let left = Math.trunc(Math.abs(n));
  let out = '';
  for (const unit of ['', '만', '억', '조', '경']) {
    const four = left % 10000;
    out = four ? read(four) + unit + out : out;
    left = Math.floor(left / 10000);
  }
  return (n < 0 ? '마이너스 ' : '') + (out || '영');
}

// '#원;돌려드릴 돈 #원' 처럼 ; 뒤에 음수일 때의 꼴을 따로 적을 수 있다
function number(look, n) {
  const [plus, minus] = look.split(';');
  const [shape, value] = n < 0 && minus ? [minus, -n] : [plus, n];
  return shape.replace(/#|0|한글/g, word => ({ '#': comma, '0': String, '한글': hangul })[word](value));
}

function moment(look, day, time) {
  const words = {};
  if (day) {
    const [y, m, d] = parts(day);
    Object.assign(words, { YYYY: y, YY: two(y % 100), MM: two(m), M: m, DD: two(d), D: d, W: weekday(day) });
  }
  if (time) {
    const [h, m] = time.split(':').map(Number);
    Object.assign(words, { A: h < 12 ? '오전' : '오후', HH: two(h), H: h, h: h % 12 || 12, mm: two(m), m });
    look = m ? look : look.replace(/ ?mm?분/, ''); // 정각이면 '오전 10시' 까지만
  }
  return look.replace(/YYYY|YY|MM?|DD?|W|A|HH?|h|mm?/g, word => words[word] ?? word);
}

function show({ type, options }, value, word, look) {
  const chosen = [value].flat();
  if (word) { // {칸=말:■□}
    const [on, off = ''] = look ?? '○';
    return chosen.includes(word) ? on : off;
  }
  if (options && look) { // {칸:□} 고를 말을 모두 적고 고른 것만 ■ 로
    return options.map(one => `${chosen.includes(one) ? '■' : '□'}\u00A0${one}`).join('  ');
  }
  if ([undefined, null, ''].includes(value)) {
    return '';
  }
  if (type === 'number' || type === 'money') {
    return number(look ?? '#', value);
  }
  if (type === 'photo') { // 사진은 몇 장인지
    return value.length ? number(look ?? '#장', value.length) : '';
  }
  if (type === 'date') {
    return moment(look ?? 'YYYY년 M월 D일', value);
  }
  if (type === 'time') {
    return moment(look ?? 'A h시 m분', '', value);
  }
  if (type === 'sign') { // 서명한 때
    return moment(look ?? 'YYYY년 M월 D일 A h시 m분', ...value.at.split('T'));
  }
  return chosen.join(', ');
}

// fields: { 이름: 칸 }, all: calc() 가 돌려준 값
export function fill(text, fields, all) {
  return text.replace(SLOT, (_, name, word, look, empty = '') => show(fields[name], all[name], word, look) || empty);
}

// title 과 file 은 글 하나이거나 [[글, when], …, [글]] 이다. 목록이면 처음으로 맞는 글을 쓴다
const which = (words, all) => (Array.isArray(words) ? words.find(([, when]) => matches(when, all))[0] : words);

// 종이에 찍히는 제목. 고르거나 고쳐 쓰는 양식은 정의의 title 에 적은 대로, 아니면 양식의 이름이다
export const titleOn = (form, all) => fill(which(form.title ?? form.name, all), form.map, all).trim() || form.name;
// 보낼 파일의 이름. 확장자는 보낼 때 붙인다
export const fileOn = (form, all) => fill(which(form.file, all), form.map, all);
