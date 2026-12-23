// 정의에 쓸 수 있는 말과 그 값. 말마다 [맞는 값인지 보는 함수, 틀렸을 때 알려 줄 맞는 값]
// 크기와 길이에는 모두 끝이 있다. 자릿수를 잘못 적거나 누가 고친 정의가 들어오면, 그리다가 휴대폰이 멈춘다
import { isDay } from '../core/day.js';
import { LATER } from './doc.js';
import { SHEETS } from './layout.js';

const isWords = v => typeof v === 'string' && v.length <= 1000;
export const isText = v => isWords(v) && v.trim() !== '';
const isSize = v => Number.isFinite(v) && v >= 0.05 && v <= 2000;
const isColor = v => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v);
const isThing = v => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const numbers = n => v => Array.isArray(v) && v.length === n && v.every(Number.isFinite);
const listOf = (right, least = 1) => v => Array.isArray(v) && v.length >= least && v.every(right);
const oneOf = (...words) => [v => words.includes(v), words.map(word => `'${word}'`).join(', ')];

const word = [isText, '빈칸이 아닌, 1000자까지의 글'];
const words = [v => listOf(isText)(v) && new Set(v).size === v.length, '겹치지 않는 말의 목록 [\'…\', \'…\']'];
const yes = [v => typeof v === 'boolean', 'true, false'];
const upTo = most => [v => Number.isInteger(v) && v > 0 && v <= most, `1부터 ${most}까지의 정수`];
const count = upTo(999);
const mm = [isSize, '0.05부터 2000까지의 수'];
const box = [numbers(4), '[왼쪽, 위, 너비, 높이]. 단위는 mm'];
const spot = [numbers(2), '[왼쪽, 위]. 단위는 mm'];
const color = [isColor, '\'#1F2933\' 처럼 적은 색'];
const when = [v => isThing(v) || listOf(isThing)(v), '{ 칸: \'말\' }, { 칸: true }, 또는 이런 것의 목록'];
const looks = [v => [v].flat().every(one => isText(one) || isThing(one)), 'styles 에 적은 이름, { 모양 }, 또는 이런 것의 목록'];
const things = [listOf(isThing), '[{ … }, { … }]'];
const sheet = [listOf(row => Array.isArray(row), 2), '[[칸 이름, …], [값, …], …]'];
const image = v => /^data:image\/(png|jpeg);base64,[\w+/=]+$/.test(v);

// 고르는 대로 달라지는 글. 맨 뒤의 글에는 when 이 없어야 어느 때나 하나는 맞는다
const either = [v => isText(v) || (Array.isArray(v) && v.length > 1 && v.every((one, i) => Array.isArray(one) && isText(one[0]) && (i === v.length - 1 ? one.length === 1 : one.length === 2 && when[0](one[1])))), '글, 또는 [[글, when], …, [글]]'];

export const TOP = {
  name: word,
  v: count,
  size: [v => (numbers(2)(v) && v.every(side => side >= 20 && side <= 600)) || (isText(v) && Boolean(SHEETS[v.replace(/ 가로$/, '')])), 'A4, A5, B5, \'A4 가로\', [너비, 높이]. 너비와 높이는 20부터 600까지'],
  copies: [isThing, '{ names, down, swap }'],
  kind: word,
  title: either,
  file: either,
  list: [v => Array.isArray(v) && v.length === 3 && v.every(isWords), '[날짜, 받는 곳, 금액] 으로 보일 글 셋. 없으면 \'\''],
  sort: words,
  send: oneOf('그림', 'PDF'),
  me: things,
  ask: things,
  styles: [v => isThing(v) && Object.values(v).every(isThing), '{ 이름: { … } }'],
  images: [v => isThing(v) && Object.values(v).every(image), '{ 이름: \'data:image/png;base64,…\' }. png 와 jpeg 만 됩니다'],
  pages: [v => things[0](v) && v.length <= 30, `${things[1]}. 30장까지`],
  example: [v => isThing(v) && Object.values(v).every(one => !Array.isArray(one?.[0]) || sheet[0](one)), `{ 칸: 값 }. 줄 표의 값은 ${sheet[1]}`],
};
export const COPIES = { names: words, down: mm, swap: [v => isThing(v) && Object.entries(v).flat().every(isColor), '{ \'#바꿀 색\': \'#바뀐 색\' }'] };
export const GROUP = { title: word, say: words, guest: yes, fields: things };
export const PAGE = { draw: things, again: word, when };

// ---- 적는 칸
const FIELD = { name: word, label: word, when };
const typed = more => ({ ...FIELD, type: word, must: yes, once: yes, hint: word, ...more });
const start = (right, hint) => ({ start: [v => v === 'last' || right(v), `'last'(지난번에 적은 값), ${hint}`] });
const text = typed({ max: count, ...start(isText, '처음부터 적혀 있을 글') });
const number = typed({ minus: word, ...start(Number.isFinite, '처음부터 적혀 있을 수') });
export const TYPES = {
  text,
  long: text,
  phone: text,
  bizno: text,
  serial: typed({ max: count, start: word }),
  number,
  money: number,
  date: typed(start(v => v === 'today' || LATER.test(v) || (isText(v) && isDay(v)), '\'today\'(오늘), \'14일 뒤\' \'12달 뒤\'(오늘에서), \'2026-12-31\' 처럼 적은 날')),
  time: typed(start(v => v === 'now' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), '\'now\'(지금), \'09:30\' 처럼 적은 시각')),
  pick: typed({ options: words, ...start(isText, 'options 에 있는 말') }),
  many: typed({ options: words, ...start(listOf(isText), 'options 에 있는 말의 목록') }),
  rows: typed({ cols: things, max: count, known: sheet, fixed: sheet }),
  photo: typed({ max: upTo(20) }),
  sign: typed({ say: word }),
  image: typed(),
  seal: typed(),
};
export const NEEDS = { pick: ['options'], many: ['options'], rows: ['cols'] };
export const NOT_IN = { me: ['rows', 'serial', 'photo', 'sign'], cols: ['rows', 'serial', 'sign', 'image', 'seal'], ask: [], guest: ['rows', 'serial', 'photo', 'image', 'seal'] }; // 거기에는 넣지 못하는 칸

const sums = [v => listOf(one => isText(one) || Number.isFinite(one))(v), '[칸 이름이나 수, …]'];
const won = oneOf('버림', '반올림');
const worked = more => ({ ...FIELD, quiet: yes, won, ...more });
const taxes = { vat: word, free: when };
export const CALC = {
  times: worked({ times: sums }),
  add: worked({ add: sums }),
  less: worked({ less: sums }),
  supply: worked({ supply: word, ...taxes }),
  tax: worked({ tax: word, ...taxes }),
  total: worked({ total: word, ...taxes }),
};

// ---- 종이
export const STYLE = {
  size: mm,
  bold: yes,
  color,
  align: oneOf('left', 'center', 'right', 'spread'),
  valign: oneOf('top', 'middle', 'bottom'),
  pad: [v => Number.isFinite(v) && v >= 0, '0 이상의 수'],
  drop: [Number.isFinite, '수'],
  lead: mm,
  min: mm,
  fill: color,
  line: [v => v === '' || isColor(v), '색. 테두리를 없애려면 \'\''],
  thick: mm,
  sides: [v => /^[tblr]+$/.test(v), '테두리를 그릴 쪽. 위 t, 아래 b, 왼쪽 l, 오른쪽 r 을 이어 적음'],
  dash: mm,
  split: count,
  ring: when,
  link: [v => /^https:\/\/[\w./#?=&%-]+$/.test(v), 'https:// 로 시작하는 주소'],
};
export const CELL = { ...STYLE, span: count, down: count };
const write = [isWords, '1000자까지의 글'];
export const DRAW = {
  image: { image: word, at: box, nth: count, each: upTo(20), text: write, head: mm, look: looks, align: oneOf('left', 'right'), when },
  table: { table: spot, cols: [listOf(v => isSize([v].flat()[0])), '[너비 또는 [너비, …모양], …]'], rows: [listOf(row => Array.isArray(row) && isSize(row[0]) && row.slice(1).every(cell => isWords([cell].flat()[0]))), '[[높이, …칸], …]. 칸은 \'글\' 이나 [\'글\', …모양]'], look: looks, when },
  lines: { lines: word, at: spot, cols: [listOf(col => Array.isArray(col) && isSize(col[0]) && col.length > 2 && col.slice(1, 3).every(isWords)), '[[너비, 머리글, 글, …모양], …]'], head: mm, row: mm, count, from: count, end: word, look: looks, when },
  at: { at: box, text: write, look: looks, ...STYLE, when },
};
export const DRAW_NEEDS = { image: ['at'], table: ['cols', 'rows'], lines: ['at', 'cols', 'row', 'count'], at: [] };
