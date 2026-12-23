// 정의가 맞는지 본다. 틀린 곳마다 어디가 왜 틀렸는지 우리말로 알린다.
import { checkPaper } from './check-paper.js';
import { OPS, VAT, calc, isNumber } from './calc.js';
import { clean, missing } from './doc.js';
import { build } from './form.js';
import { roomFor, sheets } from './layout.js';
import { CALC, COPIES, GROUP, NEEDS, NOT_IN, PAGE, TOP, TYPES, isText } from './rules.js';

// 틀린 곳을 모은다. bad(어디, 왜), values(어디, 자료, 쓸 수 있는 말, 꼭 있어야 하는 말)
function notes() {
  const wrong = [];
  const bad = (where, why) => {
    wrong.push(`${where}: ${why}`);
  };
  const values = (where, thing, rules, needs = []) => {
    needs.filter(key => thing[key] === undefined).forEach(key => bad(where, `${key} 를 적지 않았습니다`));
    for (const [key, value] of Object.entries(thing)) {
      if (!rules[key]) {
        bad(where, `모르는 말 '${key}'. 여기에 쓸 수 있는 말: ${Object.keys(rules).join(', ')}`);
      }
      else if (value !== undefined && !rules[key][0](value)) {
        bad(where, `${key} 의 값이 틀렸습니다. 맞는 값: ${rules[key][1]}`);
      }
    }
  };
  // 있는 칸이면 그 칸을 돌려준다
  const find = (where, name, map) => map[name] ?? bad(where, `'${name}' 라는 칸이 없습니다. 셈과 조건에는 위에서 이미 적은 칸만 쓸 수 있습니다`);
  const condition = (where, when, map) => {
    if (!PAGE.when[0](when)) { // 없거나, 꼴이 틀려서 이미 알린 것
      return;
    }
    for (const [name, want] of [when].flat().flatMap(Object.entries)) {
      const field = find(where, name, map);
      if (!field || typeof want === 'boolean') {
        continue;
      }
      const strange = [want].flat().filter(one => !field.options?.includes(one));
      if (strange.length) {
        bad(where, field.options ? `'${name}' 의 options 에 '${strange[0]}' 가 없습니다` : `'${name}' 는 고르는 칸이 아니라서 true(적었을 때)나 false(비었을 때)만 쓸 수 있습니다`);
      }
    }
  };
  return { wrong, bad, values, find, condition };
}

// 칸의 꼴: 쓸 수 있는 말과 값인지
function checkShape(note, fields, place) {
  const { bad, values } = note;
  for (const field of fields) {
    const { name, type, cols } = field;
    const where = [...place, name].join(' > ');
    const rules = type ? TYPES[type] : CALC[OPS.find(op => op in field)];
    if (!isText(name) || /[{}:=|.\n]/.test(name)) {
      bad(where, 'name 은 { } : = | . 을 쓰지 않은 글이어야 합니다');
    }
    if (!rules) {
      bad(where, type ? `type '${type}' 은 없습니다. 쓸 수 있는 것: ${Object.keys(TYPES).join(', ')}` : `type 을 적거나 셈(${OPS.join(', ')})을 하나 적어야 합니다`);
      continue;
    }
    values(where, field, rules, NEEDS[type]);
    if (type === 'rows' && rules.cols[0](cols)) {
      checkShape(note, cols, [...place, name]);
    }
  }
}

// 칸의 뜻: 이름이 겹치지 않는지, 조건과 셈에 쓴 칸이 있는지. 위에서 아래로 셈하므로 map 에는 위에 있는 칸만 들어 있다
// kind: 'me' 우리 정보, 'ask' 서류, 'guest' 서류에서 손님이 적는 묶음, 'cols' 줄 표 안
function checkFields(note, fields, map, place, kind) {
  const { bad, find, condition } = note;
  const names = new Set();
  for (const field of fields) {
    const { name, type, options, start, vat } = field;
    const where = [...place, name].join(' > ');
    if (names.has(name) || (kind !== 'cols' && map[name])) {
      bad(where, '이름이 같은 칸이 또 있습니다');
    }
    names.add(name);
    if (NOT_IN[kind].includes(type)) {
      bad(where, `${kind === 'guest' ? '손님이 적는 묶음(guest)' : kind} 에는 ${NOT_IN[kind].join(', ')} 를 넣을 수 없습니다`);
    }
    if (kind === 'me' && start === 'last') {
      bad(where, 'me 에는 start: \'last\' 를 쓸 수 없습니다');
    }
    if (options && start && start !== 'last' && ![start].flat().every(one => options.includes(one))) {
      bad(where, 'start 에 적은 말이 options 에 없습니다');
    }
    condition(where, field.when, { ...map, [name]: field }); // 제 이름도 쓸 수 있다. 그렇게 적혀 있는 동안에는 숨지 않는다
    condition(where, field.free, map);
    const op = OPS.find(one => one in field);
    for (const one of op ? [field[op]].flat().filter(isText) : []) {
      const used = find(where, one, map);
      if (used && !isNumber(used)) {
        bad(where, `'${one}' 는 숫자 칸이 아니라서 셈에 쓸 수 없습니다`);
      }
    }
    if (vat && !VAT[vat] && !map[vat]?.options?.every(one => VAT[one])) {
      bad(where, `vat 에는 ${Object.keys(VAT).join(', ')} 가운데 하나나, 이 말들로 고르는 칸의 이름을 적습니다`);
    }
    map[name] = op ? { type: 'money' } : field;
    if (type === 'rows') {
      const all = { ...map };
      checkFields(note, field.cols, all, [...place, name], 'cols');
      field.cols.forEach(col => (map[`${name}.${col.name}`] = all[col.name]));
      checkSheets(bad, where, field);
    }
  }
}

// known 과 fixed: 첫 줄은 칸의 이름, 그 아래는 값
function checkSheets(bad, where, { cols, known, fixed }) {
  if (fixed && cols.some(({ start }) => start === 'last')) {
    bad(where, '줄이 정해진 표(fixed)의 칸에는 start: \'last\' 를 쓸 수 없습니다');
  }
  for (const [key, table] of Object.entries({ known, fixed }).filter(([, one]) => one)) {
    const [head, ...rows] = table;
    const strange = head.find(name => !cols.some(col => col.name === name && col.type && col.type !== 'photo'));
    if (strange !== undefined) {
      bad(where, `${key} 의 첫 줄에 적은 '${strange}' 는 cols 에서 글이나 숫자를 적는 칸이 아닙니다`);
    }
    const long = rows.findIndex(row => row.length > head.length);
    if (long >= 0) {
      bad(where, `${key} 의 ${long + 2}째 줄에 값이 ${head.length}개보다 많습니다`);
    }
  }
}

const MOST = 40; // 서류 하나에 넣을 수 있는 사진. 이보다 많으면 오래된 휴대폰이 그리다가 멈춘다
// 사진이 너무 많거나, 나눠 놓는(each) 자리보다 많지 않은지
function checkPhotos({ bad }, form) {
  const photos = form.fields.flatMap(field => (field.cols ?? [field]).filter(({ type }) => type === 'photo').map(({ name, max }) => (field.cols
    ? { name: `${field.name}.${name}`, most: max * field.max }
    : { name, most: max })));
  const all = photos.reduce((sum, { most }) => sum + most, 0);
  if (all > MOST) {
    bad('사진', `한 서류에 ${all}장까지 넣을 수 있습니다. ${MOST}장을 넘지 않게 max 를 줄이세요. 줄 표에 든 사진은 줄 수를 곱해 셉니다`);
  }
  for (const { name, most } of photos.filter(({ name }) => form.pages.some(({ draw }) => draw.some(el => el.each && el.image === name)))) {
    const room = roomFor(form.pages, name);
    if (most > room) {
      bad(name, `사진은 ${most}장까지인데 종이에는 ${room}장까지 들어갑니다. 되풀이하는 장에 again: '${name}' 을 적으세요`);
    }
  }
}

// 예시. 지금 정의에 맞춰 보아 달라지는 값은 틀린 것이다
function checkExample({ bad }, form) {
  const { example } = form;
  const right = clean(form, example);
  const fits = ({ type, cols, options, max }, value, neat) => {
    if (value?.length > max) {
      return false;
    }
    if (type === 'rows') {
      return Array.isArray(value) && value.length === neat.length && value.every((line, i) => line && Object.entries(line).every(([name, one]) => {
        const col = cols.find(each => each.name === name && !each.op);
        return col && fits(col, one, neat[i][name]);
      }));
    }
    return JSON.stringify(value) === JSON.stringify(neat) && (!options || [value].flat().every(one => !one || options.includes(one)));
  };
  for (const [name, value] of Object.entries(example)) {
    const field = form.fields.find(one => one.name === name);
    if (!field || field.op) {
      bad('example', field ? `'${name}' 는 셈하는 칸이라 적지 않습니다` : `'${name}' 라는 칸이 없습니다`);
    }
    else if (!fits(field, value, right[name])) {
      bad('example', `'${name}' 의 값이 칸에 맞지 않습니다. 종류, 고를 말, 길이나 줄 수를 보세요`);
    }
  }
  missing(form, right).forEach(({ label }) => bad('example', `꼭 적어야 하는 '${label}' 이 비어 있습니다`));
}

// 고르는 대로 다른 표를 그리는 양식에서, 무엇을 고르든 비워 두든 줄이 모두 종이에 들어가는지
// when 에 쓴 칸을 모든 경우로 바꿔 가며, 줄과 나눠 놓을 사진을 가득 넣고 장을 나눠 본다. 경우가 너무 많으면 뒤의 칸은 예시대로 둔다
function checkChoices({ bad }, form) {
  const drawn = name => form.pages.some(({ draw }) => draw.some(el => el.each && el.image === name));
  const photos = ({ name, max }) => [name, Array.from({ length: max }, () => '사진')];
  const full = Object.fromEntries([
    ...form.fields.filter(({ name, type }) => type === 'photo' && drawn(name)).map(photos),
    ...form.fields.filter(({ type }) => type === 'rows').map(({ name, max, cols }) => {
      const line = Object.fromEntries(cols.filter(col => drawn(`${name}.${col.name}`)).map(photos));
      return [name, Array.from({ length: max }, () => line)];
    }),
  ]);
  const whens = form.pages.flatMap(({ when, draw }) => [when, ...draw.filter(el => el.lines || el.each).map(el => el.when)]);
  const names = [...new Set(whens.flat().flatMap(one => Object.keys(one ?? {})))];
  const cases = names.reduce((list, name) => {
    const field = form.map[name];
    const { options = [full[name] ?? 1], must } = field;
    // 우리 정보는 종이를 뽑기 전에 채우게 할 수 있지만(must), 서류의 칸은 빈 종이에서 늘 비어 있다
    const values = must && !form.ask.some(({ fields }) => fields.includes(field)) ? options : [...options, null];
    return list.length * values.length > 500 ? list : list.flatMap(one => values.map(value => ({ ...one, [name]: value })));
  }, [{}]);
  for (const one of cases) {
    try {
      sheets(form, calc(form, { 보관용: form.copies?.names[0], ...form.example, ...full, ...one }));
    }
    catch ({ message }) {
      const state = Object.entries(one).map(([name, value]) => `${name}: ${value === null ? '비어 있음' : isText(value) ? value : '적혀 있음'}`);
      bad('pages', `이럴 때(${state.join(', ')}) ${message} 이때 그릴 것을 적으세요. 빈 종이에도 있어야 합니다. 비었을 때는 when: { 칸: false } 입니다`);
      return;
    }
  }
}

// 돌려주는 값: 고칠 곳의 목록. 맞으면 빈 목록이다. 앞이 틀리면 뒤를 볼 수 없어서 거기까지만 알린다
export function check(def) {
  const note = notes();
  const { wrong, bad, values } = note;
  const taken = Object.getOwnPropertyNames(Object.prototype).find(word => JSON.stringify(def ?? '').includes(`"${word}"`));
  if (taken) {
    bad('정의', `'${taken}' 은 자바스크립트가 쓰는 말이라 쓸 수 없습니다`);
    return wrong;
  }
  values('정의', def ?? {}, TOP, ['name', 'v', 'size', 'file', 'list', 'ask', 'pages', 'example']);
  if (wrong.length) {
    return wrong;
  }
  values('copies', def.copies ?? {}, COPIES, def.copies ? ['names'] : []);
  def.ask.forEach((group, i) => values(`ask ${i + 1}째 묶음`, group, GROUP, ['title', 'fields']));
  def.pages.forEach((page, i) => values(`${i + 1}장`, page, PAGE, ['draw']));
  if (wrong.length) {
    return wrong;
  }
  checkShape(note, def.me ?? [], ['me']);
  def.ask.forEach(({ title, fields }) => checkShape(note, fields, [title]));
  if (wrong.length) {
    return wrong;
  }
  const map = {};
  checkFields(note, def.me ?? [], map, ['me'], 'me');
  def.ask.forEach(({ title, fields, guest }) => checkFields(note, fields, map, [title], guest ? 'guest' : 'ask'));
  if (def.kind && !def.ask.some(({ fields }) => fields.some(({ name, type }) => name === def.kind && type === 'pick'))) {
    bad('kind', '서류마다 고르는 칸(ask 의 pick)의 이름을 적습니다');
  }
  if (wrong.length) {
    return wrong;
  }
  const form = build(def);
  const [day, ...rest] = def.sort ?? [];
  const isKind = (name, type) => form.ask.some(({ fields }) => fields.some(field => field.name === name && field.type === type));
  if (day && !(isKind(day, 'date') && rest.every(name => isKind(name, 'time')))) {
    bad('sort', '서류의 날짜(date) 칸 하나, 그다음에 시각(time) 칸의 이름을 적습니다');
  }
  checkPaper(note, form);
  for (const { name, max } of form.fields.filter(({ type }) => type === 'rows')) {
    const room = roomFor(def.pages, name);
    if (max > room || !room) {
      bad(name, room ? `max 는 ${max}인데 종이에는 ${room}줄까지 들어갑니다` : '종이에 이 표를 그리는 lines 가 없습니다');
    }
  }
  checkPhotos(note, form);
  wrong.length || checkExample(note, form);
  wrong.length || checkChoices(note, form);
  return wrong;
}

// 정의를 읽어 화면과 종이가 쓰는 꼴로 돌려준다. 고칠 곳이 있으면 모두 적어 알린다
export function read(def) {
  const wrong = check(def);
  if (wrong.length) {
    throw new Error(`정의에 고칠 곳이 ${wrong.length}군데 있습니다.\n${wrong.map(line => `- ${line}`).join('\n')}`);
  }
  return build(def);
}
