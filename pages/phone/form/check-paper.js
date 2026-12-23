// 종이에 그릴 것이 맞는지 본다. check.js 가 적는 칸을 다 본 뒤에 부른다.
import { cellsOf } from './layout.js';
import { SLOT } from './look.js';
import { CELL, DRAW, DRAW_NEEDS, STYLE } from './rules.js';

const PICTURES = ['photo', 'sign', 'image', 'seal'];
const NOT_WORDS = ['rows', 'image', 'seal']; // 글로 적을 수 없는 칸
const COLORED = /[☐☑✓✔✅❌]|\p{Emoji_Presentation}/u; // 휴대폰이 색깔 있는 그림으로 바꿔 그리는 글자
const LOOKS = { // 칸의 종류마다 {칸:꼴} 에 있어야 하는 것과 있으면 안 되는 것
  number: [/[#0]|한글/, /^$/, '#, 0, 한글'],
  date: [/[YMDW]/, /[AHhm]/, 'YYYY, YY, MM, M, DD, D, W'],
  time: [/[AHhm]/, /[YMDW]/, 'A, HH, H, h, mm, m'],
  sign: [/[YMDWAHhm]/, /^$/, 'YYYY, M, D, W, A, h, m'],
  pick: [/^□$/, /^$/, '□'],
  photo: [/#/, /^$/, '#(몇 장인지)'],
};
Object.assign(LOOKS, { money: LOOKS.number, many: LOOKS.pick });

export function checkPaper({ wrong, bad, values, find, condition }, form) {
  const { styles, images, pages, paper, copies: { names = [''], down = 0 } = {} } = form;
  const { '#': _, ...map } = form.map; // {#} 은 줄 표에서만 쓴다
  const low = paper.h - down * (names.length - 1);

  // 글 속의 { }
  function words(where, text, fields) {
    if (COLORED.test(text)) {
      bad(where, `'${text}' 에 휴대폰이 그림으로 바꾸는 글자가 있습니다. □ ■ ○ ● 를 쓰세요`);
    }
    const rest = text.replace(SLOT, (slot, name, word, look) => {
      const field = find(`${where} ${slot}`, name, fields);
      const [need, never, right] = LOOKS[field?.type] ?? [/^$/, /^$/, ''];
      if (NOT_WORDS.includes(field?.type)) {
        bad(where, `'${name}' 는 글로 적을 수 없는 칸입니다. ${field.type === 'rows' ? 'lines' : 'image'} 로 그립니다`);
      }
      else if (word && !field?.options?.includes(word)) {
        bad(where, `${slot} 의 '${word}' 가 '${name}' 의 options 에 없습니다`);
      }
      else if (field && !word && look && (!need.test(look) || never.test(look))) {
        bad(where, right ? `${slot} 의 꼴에 쓸 수 있는 것: ${right}` : `'${name}' 에는 꼴을 적지 않습니다`);
      }
      return '';
    });
    if (/[{}]/.test(rest)) {
      bad(where, `'${text}' 의 { } 를 읽을 수 없습니다. {칸 이름} 이나 {칸 이름:꼴} 로 적습니다`);
    }
  }

  // 줄 표의 줄에서 바로 쓸 수 있는 칸들
  const colsOf = name => Object.fromEntries((map[name]?.cols ?? []).map(col => [col.name, col]));

  // 장이나 줄 표를 그릴지는 장을 나누기 전에 정해져야 한다. 나눈 뒤에 정해지는 것으로 가르면 적은 줄이 종이에서 빠진다
  function early(where, when = []) {
    const late = ['쪽', '이어짐'].find(name => [when].flat().some(one => name in one));
    late && bad(where, `장과 lines 의 when 에는 '${late}' 을 쓸 수 없습니다. 장을 나눈 뒤에야 정해집니다`);
  }

  // 모양들. 글자로 적은 것은 styles 의 이름이다
  function looks(where, list, rules) {
    for (const look of [list ?? []].flat()) {
      if (typeof look !== 'string') {
        values(where, look ?? {}, rules);
        condition(where, look?.ring, map);
      }
      else if (!styles[look]) {
        bad(where, `styles 에 '${look}' 라는 모양이 없습니다`);
      }
    }
  }

  // 표의 줄마다 칸 수가 맞는지. 위에서 내려온 칸까지 더해 센다
  function wide(where, cells, { cols, rows }) {
    rows.forEach((_, r) => {
      const count = cells.filter(({ r: at, s }) => at <= r && r < at + (s.down ?? 1)).reduce((sum, { s }) => sum + (s.span ?? 1), 0);
      if (count !== cols.length) {
        bad(where, `${r + 1}째 줄은 ${cols.length}칸이어야 하는데 ${count}칸입니다. span 과 down 까지 세어 맞추세요`);
      }
    });
  }

  function inPaper(where, boxes) {
    const [left, top] = [0, 1].map(i => Math.min(...boxes.map(box => box[i])));
    const [right, bottom] = [0, 1].map(i => Math.max(...boxes.map(box => box[i] + box[i + 2])));
    if (left < 0 || top < 0 || right > paper.w + 0.01 || bottom > low + 0.01) {
      bad(where, `종이(${paper.w}x${low}mm) 밖으로 나갑니다. 오른쪽 끝 ${right.toFixed(1)}, 아래 끝 ${bottom.toFixed(1)}`);
    }
  }

  const kinds = {
    image(where, { image, nth, each, text, when }) {
      const { type } = map[image] ?? {};
      if (!images[image] && !PICTURES.includes(type)) {
        bad(where, `'${image}' 는 images 에도 없고, 그림이 되는 칸(${PICTURES.join(', ')})도 아닙니다`);
      }
      else if ((nth || each) && type !== 'photo') {
        bad(where, 'nth 와 each 는 photo 칸에만 씁니다');
      }
      else if (text && !each) {
        bad(where, '그림의 text 는 each 와 함께 씁니다');
      }
      else if (each) {
        early(where, when);
        words(where, text ?? '', { ...form.map, ...colsOf(image.split('.')[0]) });
      }
    },
    table(where, { cols, rows }) {
      cols.forEach(col => looks(where, [col].flat().slice(1), STYLE));
      rows.forEach(([, ...cells], r) => cells.map(cell => [cell].flat()).forEach(([text, ...list]) => {
        words(`${where} ${r + 1}째 줄`, text, map);
        looks(`${where} ${r + 1}째 줄 '${text}'`, list, CELL);
      }));
    },
    lines(where, { lines, cols, when, from = 1, end = '' }, page) {
      early(where, when);
      words(where, end, map);
      if (from > 1 && !page.draw.some(el => el.lines === lines && (el.from ?? 1) + el.count === from)) {
        bad(where, `from 이 ${from}인데 ${from - 1}째 줄에서 끝나는 앞의 표가 없습니다. from 은 앞의 표가 그리는 마지막 줄의 다음입니다`);
      }
      const field = map[lines];
      if (field?.type !== 'rows') {
        bad(where, `'${lines}' 는 줄 표(rows)가 아닙니다`);
        return;
      }
      const inside = { ...form.map, ...colsOf(lines) };
      for (const [, title, text, ...list] of cols) {
        words(where, title, map);
        words(where, text, inside);
        looks(`${where} '${title}'`, list, STYLE);
      }
    },
    at(where, { text = '', ring }) {
      words(where, text, map);
      condition(where, ring, map);
    },
  };

  Object.entries(styles).forEach(([name, style]) => looks(`styles 의 ${name}`, [style], CELL));
  if (wrong.length) { // 틀린 모양으로는 표를 펴 볼 수 없다
    return;
  }
  form.fields.filter(({ say }) => say).forEach(({ name, say }) => words(`${name} 의 say`, say, map));
  form.ask.forEach(({ title, say = [] }) => say.forEach(text => words(`${title} 의 say`, text, map)));
  Object.entries({ title: form.title ?? '', file: form.file }).forEach(([where, value]) => (Array.isArray(value) ? value : [[value]]).forEach(([text, when]) => {
    words(where, text, map);
    condition(where, when, map);
  }));
  form.list.forEach(text => words('list', text, map));
  pages.forEach((page, i) => {
    condition(`${i + 1}장`, page.when, map);
    early(`${i + 1}장`, page.when);
    if (page.again && !page.draw.some(el => el.lines === page.again || (el.each && el.image === page.again))) {
      bad(`${i + 1}장`, `again 에 적은 '${page.again}' 표를 그리는 lines 나, 그 사진을 나눠 놓는 each 가 이 장에 없습니다`);
    }
    page.draw.forEach((el, j) => {
      const kind = Object.keys(DRAW).find(one => el[one] !== undefined);
      const where = `${i + 1}장 ${j + 1}번째 ${kind === 'at' ? `'${el.text ?? '상자'}'` : `${kind} ${kind === 'table' ? '' : `'${el[kind]}'`}`}`.trim();
      if (!kind) {
        bad(where, `${Object.keys(DRAW).join(', ')} 가운데 하나를 적어야 합니다`);
        return;
      }
      const before = wrong.length;
      values(where, el, DRAW[kind], DRAW_NEEDS[kind]);
      condition(where, el.when, map);
      looks(where, el.look, STYLE);
      if (wrong.length > before) { // 꼴이 틀리면 그 속을 볼 수 없다
        return;
      }
      kinds[kind](where, el, page);
      if (wrong.length > before) {
        return;
      }
      const cells = kind === 'image' ? [el] : cellsOf(el, styles);
      kind === 'table' && wide(where, cells, el);
      inPaper(where, cells.map(({ at }) => at));
    });
  });
}

// 적기만 하고 종이에도 셈에도 조건에도 쓰지 않은 칸의 이름. 틀린 것은 아니지만 그리는 것을 잊었을 때가 많다
export function unprinted(form) {
  const uses = fields => fields.map(field => [field.when, field.free, field.vat, field[field.op], uses(field.cols ?? [])]);
  const used = JSON.stringify([form.pages, uses(form.fields)]);
  const idle = (name, whole = name) => ![`"${whole}"`, `"${name}"`, ...['}', ':', '=', '|'].map(mark => `{${name}${mark}`)].some(one => used.includes(one));
  return form.fields.flatMap(({ name, cols }) => (cols
    ? cols.filter(col => idle(col.name, `${name}.${col.name}`)).map(col => `${name} > ${col.name}`)
    : idle(name) ? [name] : []));
}
