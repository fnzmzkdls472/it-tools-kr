// 동의서의 자료와 셈. 화면과 종이는 여기서 나온 것만 쓴다
import { date, full, isDay, parts } from '../core/day.js';
import { newId } from '../core/id.js';
import { digits, phoneText } from '../core/phone.js';
import { isTime } from '../core/time.js';
import { INFOS, KINDS } from './kinds.js';

export { newId };

export const MAX = { shop: 30, tel: 20, about: 80, title: 30, close: 120, name: 30, option: 24, text: 200, more: 40, why: 100, what: 150, until: 60, no: 200, value: 60, long: 300, memo: 300 };
export const MANY = { forms: 20, fill: 20, ask: 16, note: 12, agree: 12, info: 5, options: 12 };
export const CLOSE = '위의 내용을 모두 읽었고, 적은 대로 동의합니다.';

// 동의서를 이루는 다섯 묶음. 이 차례로 나온다: [고치는 화면의 이름, 손님 화면과 종이의 제목]
export const PARTS = {
  fill: ['손님이 적는 칸', '적어 주세요'],
  ask: ['예, 아니요로 묻는 말', '여쭤봅니다'],
  note: ['알려 드릴 것', '알아 두실 것'],
  agree: ['확인하고 동의받을 것', '확인과 동의'],
  info: ['개인정보 동의', '개인정보'],
};
export const PART = Object.keys(PARTS);
export const HOWS = { text: '짧은 글', phone: '전화번호', long: '긴 글', day: '날짜', pick: '하나 고르기', many: '여러 개 고르기' };
export const KEEPS = [[6, '6개월'], [12, '1년'], [24, '2년'], [36, '3년'], [60, '5년']];
export const picks = ({ how }) => how === 'pick' || how === 'many';

// shop: 가게 이름, tel: 가게 전화, about: 주소나 등록번호, foot: 종이 맨 아래의 작은 글씨
// forms: 우리 동의서들
// sheets: 서명받을 때의 동의서를 그대로 남긴 것 { 번호: 동의서 }. 나중에 문장이나 가게 이름을 고쳐도 받은 것은 그대로다
// docs: 받은 동의서 { id, sheet, day, time, fill, ask, agree, info, guard 보호자, sign 서명(core/ink.js 의 pack), memo 가게만 보는 말 }
export function empty() {
  return { shop: '', tel: '', about: '', foot: true, forms: [], sheets: {}, docs: [] };
}

// ---- 동의서 한 벌
const withId = one => ({ id: newId(), ...(typeof one === 'string' ? { text: one } : one) });

export function newForm(kind) {
  const { title, guard = 'no', keep = 12, ...some } = KINDS[kind];
  return { id: newId(), kind, title, guard, keep, close: CLOSE, ...Object.fromEntries(PART.map(part => [part, some[part].map(withId)])) };
}
// 새로 더할 빈 줄. 개인정보 동의는 무엇에 관한 것인지(sort)에 따라 채워져 나온다
export function newItem(part, sort = 'base') {
  return withId({
    fill: { name: '', how: 'text', options: [], must: false },
    ask: { text: '', more: '무엇인지 적어 주세요' },
    note: { text: '' },
    agree: { text: '', must: true },
    info: INFOS[sort](),
  }[part]);
}

const wordOf = (part, one) => (part === 'fill' || part === 'info' ? one.name : one.text);
const isReady = (part, one) => Boolean(wordOf(part, one).trim()) && !(part === 'fill' && picks(one) && !one.options.length);

// 손님에게 보일 것. 적다 만 빈 줄은 빼고, 가게 이름과 전화를 함께 담는다. 서명을 받으면 이것이 그대로 남는다
export function frozen(form, { shop, tel, about }) {
  return JSON.parse(JSON.stringify({ ...form, ...Object.fromEntries(PART.map(part => [part, form[part].filter(one => isReady(part, one))])), shop, tel, about }));
}

const keepText = keep => (keep % 12 ? `${keep}개월` : `${keep / 12}년`);
// 이 이름의 날짜 칸이 있으면 보관 기간을 그날부터 센다. 애견 호텔은 계약이 끝난 날부터 2년 동안 계약서 사본을 둔다(동물보호법 시행규칙 별표 12)
const OVER = '데려가는 날';
const isOver = ({ name, how }) => name === OVER && how === 'day';
export const keepOf = ({ keep, fill }) => `${fill.some(isOver) ? OVER : '서명한 날'}부터 ${keepText(keep)}`;
// 개인정보를 얼마나 두는지. 따로 적지 않았으면 동의서의 보관 기간을 따른다
export const untilOf = ({ until }, form) => until || keepOf(form);

// ---- 손님이 적는 것. kid: 미성년자인지, guard: 보호자
export const blankAnswers = () => ({ fill: {}, ask: {}, agree: {}, info: {}, kid: null, guard: { name: '', tie: '', tel: '' } });
const filled = value => (Array.isArray(value) ? value.length > 0 : Boolean(value?.trim()));

// 보호자가 서명하는지. guard: 'no' 묻지 않는다, 'ask' 미성년자인지 묻는다, 'must' 늘 보호자가 서명한다
export const byGuard = ({ guard }, { kid }) => guard === 'must' || (guard === 'ask' && kid === true);

// 건강 정보에 동의하지 않았으면 여쭤본 것의 답을 남기지 않는다
export const refusedHealth = ({ info }, answers) => info.some(({ id, sort }) => sort === 'health' && answers.info[id] === false);

const GUARD = [['name', '보호자 이름을 적어 주세요.'], ['tie', '어떤 사이인지 적어 주세요.'], ['tel', '전화번호를 적어 주세요.']];
// 아직 적지 않은 것: [[묶음, 번호, 할 말], …]. 화면에 나오는 차례다. 서명하기 전에 모두 채워야 한다
export function lacks(form, answers) {
  const out = [];
  const add = (part, id, say) => out.push([part, id, say]);
  if (form.guard === 'ask' && answers.kid === null) {
    add('guard', 'kid', '하나를 골라 주세요.');
  }
  if (byGuard(form, answers)) {
    GUARD.forEach(([key, say]) => !filled(answers.guard[key]) && add('guard', key, say));
  }
  form.fill.forEach((one) => {
    if (one.must && !filled(answers.fill[one.id])) {
      add('fill', one.id, picks(one) ? '골라 주세요.' : one.how === 'day' ? '날짜를 골라 주세요.' : '적어 주세요.');
    }
  });
  if (!refusedHealth(form, answers)) {
    form.ask.forEach(({ id, more }) => {
      const { yes, more: said } = answers.ask[id] ?? {};
      if (typeof yes !== 'boolean') {
        add('ask', id, '예나 아니요를 눌러 주세요.');
      }
      else if (yes && more && !filled(said)) {
        add('ask', id, `${more}.`);
      }
    });
  }
  form.agree.forEach(({ id, must }) => {
    if (must ? !answers.agree[id] : typeof answers.agree[id] !== 'boolean') {
      add('agree', id, must ? '읽고 눌러 주세요.' : '하나를 골라 주세요.');
    }
  });
  form.info.forEach(({ id }) => typeof answers.info[id] !== 'boolean' && add('info', id, '하나를 골라 주세요.'));
  return out;
}

// 서명한 것을 남길 꼴로 바꾼다. 화면에 보이지 않게 된 답은 남기지 않는다
export function sealed(form, answers, { sheet, day, time, sign }) {
  const only = (part, change = one => one) => Object.fromEntries(form[part].filter(({ id }) => answers[part][id] !== undefined).map(({ id }) => [id, change(answers[part][id])]));
  const trimmed = value => (Array.isArray(value) ? value : value.trim());
  return {
    id: newId(),
    sheet,
    day,
    time,
    fill: only('fill', trimmed),
    ask: refusedHealth(form, answers) ? {} : only('ask', ({ yes, more = '' }) => ({ yes, more: yes ? more.trim() : '' })),
    agree: only('agree'),
    info: only('info'),
    guard: byGuard(form, answers) ? Object.fromEntries(Object.entries(answers.guard).map(([key, value]) => [key, value.trim()])) : null,
    sign,
    memo: '',
  };
}

// 전에 받은 동의서에서 적은 칸만 옮긴다. 날짜와 물음과 동의는 다시 받는다. 문장을 고쳤어도 이름이 같은 칸이면 옮긴다
export function again(form, doc, sheet) {
  const answers = blankAnswers();
  for (const { id, name, how, options = [] } of form.fill) {
    const old = sheet.fill.find(one => one.name === name && one.how === how);
    const value = old && doc.fill[old.id];
    if (how === 'day' || !filled(value)) {
      continue;
    }
    if (how === 'many') {
      answers.fill[id] = value.filter(word => options.includes(word));
    }
    else if (how !== 'pick' || options.includes(value)) {
      answers.fill[id] = value;
    }
  }
  return { ...answers, ...(doc.guard && { kid: true, guard: { ...doc.guard } }) };
}

// ---- 받은 동의서
// 짧은 글 칸에 적은 것들. 꼭 적는 칸이 있으면 그것만
function words({ fill }, sheet) {
  const said = sheet.fill.filter(({ id, how }) => how === 'text' && fill[id]?.trim());
  const main = said.filter(({ must }) => must);
  return (main.length ? main : said).map(({ id }) => fill[id].trim());
}
// 목록과 파일 이름에 쓸 이름: 앞의 둘. '김보기, 콩이'
export const nameOf = (doc, sheet) => words(doc, sheet).slice(0, 2).join(', ') || '이름 없음';
// 서명한 손님: 맨 앞의 것. 이름 칸이 맨 앞에 있다
export const signerOf = (doc, sheet) => words(doc, sheet)[0] ?? '';
// 가게가 살펴볼 것: '예' 라고 한 물음들
export const yeses = (doc, { ask }) => ask.filter(({ id }) => doc.ask[id]?.yes).map(({ id, text }) => ({ text, more: doc.ask[id].more }));
// 동의하지 않은 것들
export const refused = (doc, { agree, info }) => [...agree.filter(({ id }) => doc.agree[id] === false).map(({ text }) => text), ...info.filter(({ id }) => doc.info[id] === false).map(({ name }) => name)];

// 달을 더한 날. 그달에 없는 날이면 그달의 마지막 날이다
export function addMonths(day, n) {
  const [y, m, d] = parts(day);
  const last = Number(date(y, m + n + 1, 0).slice(8));
  return date(y, m + n, Math.min(d, last));
}
// 언제 지울지. 이름이 '쓰는 기간' 인 칸에서 손님이 고른 것(1년, 6개월)이 보관 기간보다 짧으면 그때다. 사진을 내릴 때이기도 하다
const PERIOD = '쓰는 기간';
function lent({ fill }, sheet) {
  const { id } = sheet.fill.find(({ name, how }) => name === PERIOD && how === 'pick') ?? {};
  const [, n, unit] = /^(\d{1,2}) ?(개월|년)$/.exec(fill[id] ?? '') ?? [];
  return n && Number(n) * (unit === '년' ? 12 : 1);
}
export const isLent = (doc, sheet) => Boolean(lent(doc, sheet));
export function endOf(doc, sheet) {
  const over = doc.fill[sheet.fill.find(isOver)?.id] ?? '';
  return addMonths(over > doc.day ? over : doc.day, Math.min(sheet.keep, lent(doc, sheet) || sheet.keep));
}
// 보관 기간이 지나 지워야 하는 것
export const overdue = ({ docs, sheets }, now) => docs.filter(doc => endOf(doc, sheets[doc.sheet]) < now);

// 이름이나 전화번호로 찾는다
export function search({ docs, sheets }, words) {
  const word = words.trim().toLowerCase();
  const number = /^[\d\s-]+$/.test(word) ? digits(word) : '';
  return docs.filter(({ sheet, fill, guard }) => {
    const all = [...Object.values(fill).flat(), ...Object.values(guard ?? {})];
    return !word || sheets[sheet].title.toLowerCase().includes(word) || all.some(value => value.toLowerCase().includes(word) || (number.length > 2 && digits(value).includes(number)));
  });
}
const compare = (a, b) => (a < b ? 1 : a > b ? -1 : 0);
export const newestFirst = docs => docs.map((doc, i) => [doc, i]).sort(([a, i], [b, j]) => compare(a.day, b.day) || compare(a.time, b.time) || j - i).map(([doc]) => doc);

// 서명받은 동의서를 남기고 그 번호를 돌려준다. 앞에 남긴 것과 같으면 그것을 쓴다
export function keepSheet(sheets, form) {
  const text = JSON.stringify(form);
  const same = Object.keys(sheets).find(key => JSON.stringify(sheets[key]) === text);
  const id = same ?? newId();
  sheets[id] = JSON.parse(text);
  return id;
}
// 아무 서류도 쓰지 않는 것은 버린다
export function tidySheets(data) {
  const used = new Set(data.docs.map(({ sheet }) => sheet));
  data.sheets = Object.fromEntries(Object.entries(data.sheets).filter(([id]) => used.has(id)));
}

export const fileOf = (doc, sheet) => `${sheet.title} ${nameOf(doc, sheet)} ${full(doc.day)}`;

// ---- 적으면 안 되는 말
// 통하지 않거나 손님에게 받으면 안 되는 말이 들어 있으면 까닭을 돌려준다. 적는 것을 막지는 않는다
const RISKS = [
  [/책임(?:을|은|도)?\s*(?:지지|지 지|묻지|물을 수 없|물지|없)|면책|이의(?:를|가|는)?\s*(?:제기|없|달지)/, '가게의 고의나 큰 잘못까지 책임지지 않는다는 말은 무효입니다(약관의 규제에 관한 법률 제7조). 무슨 일이 생길 수 있는지, 그때 어떻게 하는지를 적는 것이 낫습니다.'],
  [/(?:환불|환급|해지)[^.]{0,12}(?:불가|안 ?[되됩돼]|않|못|없)|취소(?:가|는|도)?\s*(?:불가|안 ?[되됩돼]|못)/, '한 달 넘게 이어지는 회원권이나 수강권은 손님이 언제든 그만둘 수 있습니다(방문판매 등에 관한 법률 제31조). 그래서 환불이 안 된다고 적어도 그대로 통하지 않습니다. 돈에 관한 것은 계약서에 따로 적으세요.'],
  [/(?:소송|고소|법적 ?조치|민형사|민·형사)[^.]{0,14}(?:않|못|없|포기)/, '소송을 하지 못하게 하는 말은 무효가 될 수 있습니다(약관의 규제에 관한 법률 제14조).'],
  [/주민 ?(?:등록 ?)?번호/, '주민등록번호는 동의를 받아도, 법에 정해진 때가 아니면 받을 수 없습니다(개인정보 보호법 제24조의2). 꼭 필요하면 생년월일을 받으세요.'],
];
export const risky = text => RISKS.find(([find]) => find.test(text))?.[1] ?? '';

// ---- 저장된 것을 맞는 꼴로
const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');
const line = (value, max) => text(value, max).replace(/\s+/g, ' ');
const list = value => (Array.isArray(value) ? value.filter(one => one && typeof one === 'object') : []);
const known = (value, words, other) => (Object.keys(words).includes(value) ? value : other);
const idOf = ({ id }) => (typeof id === 'string' && id ? id : newId());
const optionsOf = value => [...new Set((Array.isArray(value) ? value : []).map(word => line(word, MAX.option).trim()).filter(Boolean))].slice(0, MANY.options);

const CLEAN = {
  fill: one => ({ name: line(one.name, MAX.name), how: known(one.how, HOWS, 'text'), ...(picks(one) && { options: optionsOf(one.options) }), must: one.must === true }),
  ask: one => ({ text: line(one.text, MAX.text), more: line(one.more, MAX.more) }),
  note: one => ({ text: line(one.text, MAX.text) }),
  agree: one => ({ text: line(one.text, MAX.text), must: one.must === true }),
  info: one => ({ sort: known(one.sort, INFOS, 'base'), ...Object.fromEntries(['name', 'why', 'what', 'until', 'no'].map(key => [key, line(one[key], MAX[key])])) }),
};
export function cleanForm(one) {
  return {
    id: idOf(one),
    kind: known(one.kind, KINDS, 'own'),
    title: line(one.title, MAX.title).trim() || '동의서',
    guard: known(one.guard, { no: 1, ask: 1, must: 1 }, 'no'),
    keep: KEEPS.some(([n]) => n === one.keep) ? one.keep : 12,
    close: line(one.close, MAX.close).trim() || CLOSE,
    ...Object.fromEntries(PART.map(part => [part, list(one[part]).slice(0, MANY[part]).map(item => ({ id: idOf(item), ...CLEAN[part](item) }))])),
  };
}
const names = raw => ({ shop: line(raw.shop, MAX.shop), tel: phoneText(line(raw.tel, MAX.tel)), about: line(raw.about, MAX.about) });
export const cleanSheet = one => ({ ...cleanForm(one), ...names(one) });

const isInk = sign => Boolean(sign) && [sign.w, sign.h].every(n => n > 0 && n < 5000) && typeof sign.ink === 'string' && /^[\w.-]{4,40000}$/.test(sign.ink);
const pairs = value => Object.entries(Object(value));
const yesNo = value => Object.fromEntries(pairs(value).filter(([, yes]) => typeof yes === 'boolean'));

function cleanDoc(one, sheets) {
  if (!Object.keys(sheets).includes(one.sheet) || !isDay(one.day) || !isInk(one.sign)) {
    return null;
  }
  const { guard, sign } = one;
  return {
    id: idOf(one),
    sheet: one.sheet,
    day: one.day,
    time: isTime(one.time) ? one.time : '',
    fill: Object.fromEntries(pairs(one.fill).map(([id, value]) => [id, Array.isArray(value) ? optionsOf(value) : text(value, MAX.long)])),
    ask: Object.fromEntries(pairs(one.ask).filter(([, value]) => typeof value?.yes === 'boolean').map(([id, { yes, more }]) => [id, { yes, more: text(more, MAX.long) }])),
    agree: yesNo(one.agree),
    info: yesNo(one.info),
    guard: guard && typeof guard === 'object' ? { name: line(guard.name, MAX.value), tie: line(guard.tie, MAX.value), tel: line(guard.tel, MAX.tel) } : null,
    sign: { w: sign.w, h: sign.h, ink: sign.ink },
    memo: text(one.memo, MAX.memo),
  };
}
const once = items => [...new Map(items.map(one => [one.id, one])).values()];

export function clean(raw) {
  const sheets = Object.fromEntries(pairs(raw.sheets).filter(([, one]) => one && typeof one === 'object').map(([id, one]) => [id, cleanSheet(one)]));
  const data = {
    ...names(raw),
    foot: raw.foot !== false,
    forms: once(list(raw.forms).map(cleanForm)).slice(0, MANY.forms),
    sheets,
    docs: once(list(raw.docs).map(one => cleanDoc(one, sheets)).filter(Boolean)),
  };
  tidySheets(data);
  return data;
}
