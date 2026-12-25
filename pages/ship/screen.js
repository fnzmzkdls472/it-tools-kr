// 주문 파일과 택배사 양식, 송장번호 파일을 넣고, 확인하고, 받는 화면. 파일에서 온 글은 모두 글자로만 넣는다
import { HANDED } from '../ask/rules.js';
import { dropping } from '../check/drop.js';
import { korean, today } from '../phone/core/day.js';
import { copy, fileName } from '../phone/core/send.js';
import { button, h } from '../phone/core/ui.js';
import { letter } from '../phone/core/xlsx.js';
import { fileOf, grid, take } from '../rescue/shown.js';
import { PICKS, pickOf } from './columns.js';
import { cellsOf, reckon, roleOf, sheetOf, tableOf, typed, uploadRows } from './desk.js';
import { SOURCES, basicForm, formKey, formOf } from './form.js';
import { shortKey } from './orders.js';
import { sheetFile } from './out.js';
import { tidy } from './people.js';
import { hire } from './run.js';
import { empty, forget, load, recall, save, withForm } from './store.js';
import { ASIDE, COURIERS, ROLES, closed, comma, daily, doubtText, packed, short, title } from './words.js';

const FEW = 8; // 미리보기와 물어볼 것은 이만큼만 먼저 편다
const FIELDS = {
  orders: ['name', 'phone', 'phone2', 'zip', 'address', 'detail', 'note', 'item', 'option', 'extra', 'qty', 'order', 'line', 'status', 'track'],
  tracks: ['track', 'courier', 'name', 'phone', 'address', 'item', 'order', 'line'],
  upload: ['line', 'order', 'courier', 'track'],
};
const LABELS = Object.fromEntries(PICKS.map(([key, words]) => [key, words]));
const $ = id => document.getElementById(id);
const stem = name => name.replace(/\.[a-z0-9]{1,10}$/i, '');
const option = (value, words, now) => h('option', { value, selected: value === now }, words);
const copyOf = x => JSON.parse(JSON.stringify(x));
const isLocked = x => ['password', 'wrong'].includes(x.info?.shut);
const cut = (text, n = 28) => text.length > n ? `${text.slice(0, n - 1)}…` : text;

export function start(code) {
  const [drop, input, said, result] = ['drop', 'file', 'said', 'result'].map($);
  const area = h('textarea.sr', { 'hidden': true, 'tabIndex': -1, 'aria-label': '복사할 글' });
  document.body.append(area);
  let [files, count] = [[], 0]; // { id, name, bytes, worker, info, sheet, role, picks, open, sample }
  let [memory, quiet] = [load(), false]; // quiet: 남긴 것을 지우라고 했으니 이 화면에서는 더 남기지 않는다
  let trial = empty(); // 본보기로 해 보는 동안에 정한 것. 남기지 않는다
  let [choice, back, answers, fixed, more] = ['', new Set(), {}, {}, new Set()];
  let forms = new Map(); // 양식을 고르는 이름 → 양식
  let asked = new Map(); // 양식 → 물어본 칸들. 적은 다음에도 자리에 남아 있게
  const words = new Set(); // 이 화면에서 맞았던 비밀번호

  const say = (text, bad = false) => {
    said.replaceChildren(...[text].flat());
    said.classList.toggle('bad', bad);
  };
  const sample = () => files.some(x => x.sample);
  const kept = () => sample() ? trial : memory;
  const keep = (data) => {
    if (sample()) {
      trial = data;
      return;
    }
    memory = data;
    quiet || save(data);
  };
  const pickFile = () => {
    input.value = '';
    input.click();
  };

  // ---- 지금 쓸 택배사 양식
  function choices() {
    const now = files.filter(x => sheetOf(x) && roleOf(x) === 'form').reverse();
    const list = now.map(x => [`file:${x.id}`, short(x.name), () => recall(kept(), formOf(tableOf(x), typed(x)))]);
    const here = new Set(now.map(x => formKey(formOf(tableOf(x)))));
    kept().forms.filter(x => !here.has(formKey(x)) && !x.basic).forEach(x => list.push([`old:${formKey(x)}`, `지난번에 쓴 ${short(x.file) || '양식'}`, () => x]));
    list.push(['basic', '양식 없이 기본 칸으로', () => kept().forms.find(x => x.basic) ?? basicForm()]);
    return list;
  }
  function formNow() {
    const list = choices();
    const one = list.find(([key]) => key === choice) ?? list.find(([key]) => (key === 'basic') === Boolean(kept().forms[0]?.basic));
    if (!one) {
      return undefined;
    }
    const [key, , make] = one;
    forms.has(key) || forms.set(key, copyOf(make()));
    return { key, form: forms.get(key) };
  }
  const remember = form => form && keep(withForm(kept(), form));
  function work() {
    const { form } = formNow() ?? {};
    const { shorts, courier } = kept();
    return { ...reckon({ files, back, form, shorts, answers, fixed, courier }, { today: today() }), form };
  }

  // ---- 만들어서 받기. 컴퓨터에서는 바로 내려받고, 휴대폰에서는 보낼지 저장할지 고른다
  const direct = () => !matchMedia('(hover: none)').matches;
  async function make(spot, name, job, note) {
    spot.replaceChildren(h('p.v-say', { role: 'status' }, '만들고 있습니다'));
    try {
      const made = await job();
      if (!made) {
        spot.replaceChildren(h('p.v-say.s-bad', { role: 'status' }, '옛 엑셀(.xls)에는 65,536줄, 256칸까지만 들어갑니다. 주문 파일을 나누어 넣어 주세요.'));
        return;
      }
      const { parts, lost } = made;
      const one = fileOf({ name: fileName(name), parts });
      spot.replaceChildren(h('p.v-small.s-made', one.name), ...take(one, direct()).filter(Boolean), ...lost ? [h('p.v-small', `옛 방식(CP949)에 없는 글자 ${comma(lost)}자는 ? 로 적었습니다.`)] : [], ...note ? [h('p.v-small', note)] : []);
    }
    catch {
      spot.replaceChildren(h('p.v-say.s-bad', { role: 'status' }, '만들지 못했습니다. 파일을 다시 넣고 해 보세요.'));
    }
  }

  // ---- 넣은 파일들
  const outButton = one => button('button.s-link', '빼기', () => {
    one.worker?.stop();
    files = files.filter(x => x !== one);
    forms.delete(`file:${one.id}`);
    files.length ? draw() : reset();
  }, { 'aria-label': `${one.name} 빼기`, 'data-key': `out${one.id}` });
  function lockedRow(one) {
    const box = h('input.s-text', { 'type': 'text', 'autocomplete': 'off', 'autocapitalize': 'off', 'spellcheck': false, 'aria-label': `${one.name} 비밀번호`, 'data-key': `word${one.id}` });
    const open = async (event) => {
      event.preventDefault();
      if (!box.value) {
        return;
      }
      await read(one, [box.value]);
      if (isLocked(one)) {
        draw(`word${one.id}`);
        return;
      }
      after([one, ...await others()]);
    };
    return h('li', h('div.s-row', h('b.s-name', short(one.name)), outButton(one)),
      h('form.s-lock', { onsubmit: open }, h('label', h('span', one.info.shut === 'wrong' ? '비밀번호가 맞지 않습니다. 다시 적어 주세요.' : '비밀번호가 걸린 파일입니다. 쇼핑몰에서 내려받을 때 정한 비밀번호를 적어 주세요.'), box), h('button.btn', { type: 'submit' }, '열기')));
  }
  // 무엇을 어느 칸에서 읽었는지. 틀렸으면 여기서 바꾼다
  function columns(one) {
    const table = tableOf(one);
    const heads = table.columns.map((x, i) => [String(i), cut(`${letter(i)} ${x.name || '(이름 없는 칸)'}`)]);
    const set = (field, to) => {
      const picks = { ...one.picks };
      Object.keys(picks).forEach((i) => {
        picks[i] === field && delete picks[i];
      });
      to === ''
        ? table.columns.filter(x => pickOf(x) === field).forEach((x) => {
          picks[x.i] = '';
        })
        : picks[to] = field;
      one.picks = picks;
      draw();
    };
    return h('div.s-fields', h('p.v-small', '파일의 어느 칸을 읽었는지입니다. 틀린 것만 바꿔 주세요.'),
      h('table.s-table', h('thead', h('tr', ...['찾는 것', '파일의 칸', '첫 줄에 든 것'].map(x => h('th', { scope: 'col' }, x)))), h('tbody', ...FIELDS[roleOf(one)].map((field) => {
        const found = table.columns.filter(x => pickOf(x) === field).sort((a, b) => b.rank - a.rank || a.i - b.i)[0];
        const value = found && table.rows.map(x => tidy(x.cells[found.i])).find(Boolean);
        return h('tr', h('th', { scope: 'row' }, LABELS[field]), h('td', h('select', { 'aria-label': `${LABELS[field]} 칸`, 'data-key': `field${one.id}${field}`, 'onchange': event => set(field, event.target.value) }, option('', '없음', found ? undefined : ''), ...heads.map(([i, name]) => option(i, name, String(found?.i))))), h('td', value ? cut(value, 24) : ''));
      }))));
  }
  function fileRow(one) {
    const { info } = one;
    if (!info) {
      return h('li', h('div.s-row', h('b.s-name', short(one.name)), h('span.s-count', '읽고 있습니다')));
    }
    if (isLocked(one)) {
      return lockedRow(one);
    }
    if (info.shut) {
      return h('li', h('div.s-row', h('b.s-name', short(one.name)), outButton(one)), h('p.s-bad', closed(info.shut)));
    }
    const [role, table] = [roleOf(one), sheetOf(one)];
    const kind = h('select', {
      'aria-label': `${one.name} 파일의 종류`,
      'data-key': `role${one.id}`,
      'onchange': (event) => {
        one.role = event.target.value;
        one.open = false;
        choice = one.role === 'form' ? `file:${one.id}` : choice;
        draw();
      },
    }, ...ROLES.map(([key, name]) => option(key, name, role)));
    const shows = role in FIELDS;
    const pages = info.tables.length > 1 && h('label.s-sheet', h('span', '읽은 시트'), h('select', {
      'data-key': `sheet${one.id}`,
      'onchange': (event) => {
        Object.assign(one, { sheet: Number(event.target.value), role: undefined, picks: {} });
        forms.delete(`file:${one.id}`);
        draw();
      },
    }, ...info.tables.map((x, i) => option(String(i), `${cut(x.name)} (${comma(x.rows.length)}줄)`, String(one.sheet ?? 0)))));
    return h('li', h('div.s-row', h('b.s-name', short(one.name)), kind, h('span.s-count', role === 'form' || role === 'upload' ? `칸 ${comma(table.columns.length)}개` : `${comma(table.rows.length)}줄`),
      shows && button('button.s-link', one.open ? '칸 접기' : '읽은 칸 보기', () => {
        one.open = !one.open;
        draw();
      }, { 'aria-expanded': String(Boolean(one.open)), 'data-key': `open${one.id}` }), outButton(one)),
    pages, info.locked && h('p.v-small', '비밀번호를 풀고 읽었습니다.'),
    table.unsure && !Object.keys(one.picks).length && role !== 'none' && h('p.s-bad', '어느 칸에 무엇이 들었는지 알아보지 못했습니다. 아래에서 골라 주세요.'),
    shows && one.open && columns(one));
  }

  // 같은 표가 든 시트가 여럿이면 어느 것을 읽었는지 먼저 알린다
  const sheetNote = () => files.filter(x => x.info?.tables?.filter(y => y.role === roleOf(x)).length > 1).map(x => h('p.v-text', `${short(x.name)}에는 표가 든 시트가 여럿입니다. 지금은 ‘${cut(sheetOf(x).name)}’ 시트만 읽었습니다. 아래 ‘넣은 파일’에서 바꿀 수 있습니다.`));

  // ---- 빼 둔 주문
  function asidePart({ aside }) {
    if (!aside.length) {
      return false;
    }
    const kinds = Object.keys(ASIDE).map(kind => [kind, aside.filter(x => x.aside === kind)]).filter(([, list]) => list.length);
    const flip = list => () => {
      const on = list.every(x => back.has(x.key));
      list.forEach(x => on ? back.delete(x.key) : back.add(x.key));
      draw();
    };
    const left = aside.filter(x => !back.has(x.key)).length;
    return h('details.s-more', { 'data-key': 'aside' }, h('summary', left ? `빼 둔 주문 ${comma(left)}줄` : '뺐다가 다시 넣은 주문'),
      ...kinds.flatMap(([kind, list]) => [
        h('h4', `${ASIDE[kind]} ${comma(list.length)}줄`),
        list.length > 3 && button('button.s-link', list.every(x => back.has(x.key)) ? '모두 다시 빼기' : '모두 넣기', flip(list), { 'data-key': `all${kind}` }),
        h('ul.s-checks', ...list.slice(0, 200).map(x => h('li', h('label', h('input', { 'type': 'checkbox', 'checked': back.has(x.key), 'data-key': `back${x.key}`, 'onchange': flip([x]) }), h('span', [x.name || '이름 없음', x.item, x.status || x.track].filter(Boolean).join(', '))))),
          list.length > 200 && h('li', `밖에 ${comma(list.length - 200)}줄`)),
      ]));
  }

  // ---- 택배로 보낼 것
  let preview = h('div');
  // 받는 분부터 보이게 민다. 보내는 분은 줄마다 똑같다. 글꼴이 늦게 오면 칸 너비가 달라지므로 한 번 더 민다
  function slide({ columns }) {
    const [box, at] = [preview.querySelector('.v-scroll'), columns.findIndex(x => x.source !== 'fixed')];
    const [corner, cell] = [0, at + 1].map(i => box?.querySelectorAll('thead th')[i]);
    if (at < 1 || !cell) {
      return;
    }
    const move = () => {
      box.scrollLeft += cell.getBoundingClientRect().left - corner.getBoundingClientRect().right;
      return box.scrollLeft;
    };
    const left = move();
    document.fonts?.ready.then(() => box.scrollLeft === left && move());
  }
  function showRows({ rows, form }) {
    const top = form.above.length;
    const wide = Math.max(...rows.slice(0, top + FEW).map(x => x.length));
    preview.replaceChildren(h('div.v-book', h('div.v-view', grid(Array.from({ length: wide }, (_, i) => h('th', { scope: 'col' }, letter(i))), rows.slice(0, top + FEW).map((cells, i) => [i + 1, Array.from({ length: wide }, (_, c) => cells[c] ?? ''), i === top - 1 ? '.v-top' : '']), x => typeof x === 'number'),
      rows.length > top + FEW && h('p.v-small', `앞의 ${FEW}건만 보입니다. 받는 파일에는 ${comma(rows.length - top)}건이 다 들어 있습니다.`))));
  }
  const refresh = () => {
    const now = work();
    const [left, pack] = [preview.querySelector('.v-scroll')?.scrollLeft, result.querySelector('[data-key=packing]')];
    now.form && showRows(now);
    left && (preview.querySelector('.v-scroll').scrollLeft = left);
    if (pack) {
      const fresh = packPart(now);
      fresh.open = pack.open;
      pack.replaceWith(fresh);
    }
  };
  // 양식의 칸 하나를 바꾼다. 글을 적는 동안에는 화면을 새로 그리지 않는다. 그러면 누르던 단추가 사라진다
  const valueBox = (form, i, key) => h('input.s-text', {
    'type': 'text',
    'autocomplete': 'off',
    'value': form.columns[i].value,
    'aria-label': form.columns[i].title,
    'data-key': `${key}${i}`,
    'data-column': String(i),
    'oninput': ({ target }) => {
      form.columns[i].value = target.value;
      result.querySelectorAll(`[data-column="${i}"]`).forEach(x => x === target || (x.value = target.value)); // 같은 칸이 두 군데에 보인다
      remember(form);
      refresh();
    },
  });
  function fixedPart({ form, missing }, key) {
    const list = asked.get(key) ?? new Set();
    missing.forEach(x => list.add(form.columns.indexOf(x)));
    asked.set(key, list);
    const now = Array.from(list).filter(i => form.columns[i]?.source === 'fixed').sort((a, b) => a - b);
    return now.length > 0 && h('div.s-fixed', h('h4', '늘 같은 칸'), h('p.v-small', '줄마다 똑같이 들어갈 것을 적으세요. 한 번 적으면 다음부터 저절로 들어갑니다. 안 적어도 되는 칸은 비워 두세요.'),
      h('div.s-boxes', ...now.map(i => h('label', h('span', form.columns[i].title), valueBox(form, i, 'fixed')))));
  }
  function sources({ form, rows }) {
    const examples = rows[form.above.length] ?? [];
    return h('details.s-more', { 'data-key': 'sources' }, h('summary', '칸마다 넣는 것 바꾸기'),
      h('p.v-small', '양식의 칸 이름을 보고 고른 것입니다. 틀린 것만 바꿔 주세요. 바꾼 것은 다음에도 그대로 씁니다.'),
      h('table.s-table', h('thead', h('tr', ...['양식의 칸', '넣는 것', '첫 줄에 들어갈 것'].map(x => h('th', { scope: 'col' }, x)))), h('tbody', ...form.columns.map((x, i) => h('tr', h('th', { scope: 'row' }, x.name || `${letter(i)} 칸`),
        h('td', h('select', {
          'aria-label': `${x.name || letter(i)} 칸에 넣을 것`,
          'data-key': `source${i}`,
          'onchange': (event) => {
            form.columns[i] = { name: x.name, title: x.title, source: event.target.value, value: x.value, number: x.number };
            remember(form);
            draw();
          },
        }, ...SOURCES.map(([key, name]) => option(key, name, x.source)))),
        h('td', x.source === 'fixed' ? valueBox(form, i, 'value') : cut(String(examples[i] ?? ''), 24)))))));
  }

  function shortsPart({ names }) {
    const { shorts } = kept();
    return h('details.s-more', { 'data-key': 'shorts' }, h('summary', '상품 이름 줄여 적기'),
      h('p.v-small', '송장에 적을 이름을 따로 정합니다. 비워 두면 쇼핑몰에 올린 이름 그대로 들어갑니다. 다음에도 그대로 씁니다.'),
      names.length > 100 && h('p.v-small', `많이 팔린 것부터 100가지만 보입니다. 모두 ${comma(names.length)}가지입니다.`),
      h('ul.s-shorts', ...names.slice(0, 100).map(({ key, count: n }) => h('li', h('label', h('span', key, h('small', ` ${comma(n)}줄`)), h('input.s-text', {
        'type': 'text',
        'autocomplete': 'off',
        'value': shorts[key] ?? '',
        'data-key': `short${key}`,
        'oninput': (event) => {
          const next = { ...kept().shorts, [key]: event.target.value.trim() };
          next[key] || delete next[key];
          keep({ ...kept(), shorts: next });
          refresh();
        },
      }))))));
  }
  function packPart({ packing }) {
    const text = packing.map(x => `${x.name}: ${x.qty}개`).join('\n');
    const hint = h('span.v-say', { role: 'status' });
    return h('details.s-more', { 'data-key': 'packing' }, h('summary', `포장할 물건 ${comma(packing.length)}가지`),
      h('ul.s-pack', ...packing.map(x => h('li', h('span', x.name), h('b', `${comma(x.qty)}개`)))),
      h('p', button('button.s-link', '글로 복사', async () => {
        hint.textContent = await copy(text, area) ? '복사했습니다.' : '복사하지 못했습니다. 길게 눌러 복사해 주세요.';
      }), hint));
  }
  function shipPart(now) {
    const { live, form, boxes, got, tracks } = now;
    if (!live.length) {
      return [form && !tracks.length && !now.aside.length && h('div.go', button('button.btn', '주문 파일 고르기', pickFile, { 'data-key': 'orders' })), asidePart(now)];
    }
    const list = choices();
    if (!form && got) { // 번호까지 받았으니 양식은 없어도 된다
      return [asidePart(now)];
    }
    if (!form) {
      return [h('h3', '택배사 양식을 넣어 주세요'),
        h('p.v-text', '지난번에 택배사에 올린 파일이 가장 좋습니다. 보내는 분과 운임 칸까지 그대로 따라 적습니다. 빈 양식도 됩니다.'),
        h('div.go', button('button.btn', '택배사 양식 고르기', pickFile, { 'data-key': 'form' }), button('button.btn.line', '양식 없이 기본 칸으로', () => {
          choice = 'basic';
          draw();
        }, { 'data-key': 'basic' })), asidePart(now)];
    }
    const { key } = formNow();
    const spot = h('div.s-spot');
    const [top, type] = [form.above.length, form.type];
    const kinds = h('select', {
      'aria-label': '받을 파일 형식',
      'data-key': 'type',
      'onchange': (event) => {
        form.type = event.target.value;
        remember(form);
      },
    }, ...[['xlsx', '엑셀 (.xlsx)'], ['xls', '옛 엑셀 (.xls)'], ['csv', 'CSV']].map(([x, name]) => option(x, name, type)));
    preview = h('div');
    showRows(now);
    const body = [
      h('div.s-line', h('label', h('span', '택배사 양식'), h('select', {
        'data-key': 'choice',
        'onchange': (event) => {
          choice = event.target.value;
          draw();
        },
      }, ...list.map(([x, name]) => option(x, name, key)))), button('button.s-link', '다른 양식 넣기', pickFile, { 'data-key': 'other' })),
      fixedPart(now, key),
      ...now.doubts.length ? [h('ul.s-doubts', ...now.doubts.map(x => (([what, who, how]) => h('li', h('b', what), h('span', who), h('span', how)))(doubtText(x))))] : [],
      preview,
      h('label.s-one', h('input', {
        'type': 'checkbox',
        'checked': form.together,
        'data-key': 'together',
        'onchange': (event) => {
          form.together = event.target.checked;
          remember(form);
          draw();
        },
      }), h('span', '같은 분, 같은 주소로 가는 주문은 한 줄로 묶기')),
      h('div.go.s-get', button('button.btn', `택배사에 올릴 파일 받기 (${comma(boxes.length)}건)`, () => {
        const { rows, form: { sheet, type: ext, csv } } = work();
        make(spot, `택배 ${korean(today())} ${rows.length - top}건.${ext}`, () => sheetFile({ sheet, rows, head: top - 1, type: ext, csv: csv ?? { code: 'cp949' } }));
      }, { 'data-key': 'get' }), kinds),
      spot,
      h('p.v-small', '택배사에서 송장번호가 든 파일을 받으면 여기에 더 넣어 주세요. 주문마다 번호를 붙여 드립니다.'),
      asidePart(now), sources(now), shortsPart(now), packPart(now),
    ];
    return got
      ? [h('details.s-more.s-ship', { 'data-key': 'ship', 'ontoggle': () => slide(form) }, h('summary', `택배사에 올릴 파일 다시 받기 (${comma(boxes.length)}건)`), ...body)]
      : [h('p.v-text', boxes.length < live.length ? `주문은 ${comma(live.length)}줄이고, 같은 분에게 가는 것을 한 줄로 묶었습니다.` : `주문 ${comma(live.length)}줄을 한 줄씩 적었습니다.`), ...body];
  }

  // ---- 송장번호 붙이기
  const itemsOf = (now, person) => packed(person.at.map(i => shortKey(now.live[i])));
  function asksPart(now) {
    const { got: { asks, people }, tracks } = now;
    if (!asks.length) {
      return false;
    }
    const easy = asks.filter(x => x.who.length === 1);
    const all = more.has('asks');
    return h('div.s-asks', h('h3', { tabIndex: -1 }, `어느 분 것인지 보아 주세요 (${comma(asks.length)}건)`),
      h('p.v-text', '이름이나 전화 한쪽만 맞거나, 같은 이름이 여럿이라서 붙이지 않았습니다.'),
      easy.length > 1 && h('div.go', button('button.btn.line', `한 분씩만 맞은 ${comma(easy.length)}건 모두 붙이기`, () => {
        answers = { ...answers, ...Object.fromEntries(easy.map(({ t, who }) => [tracks[t].key, people[who[0]].id])) };
        draw();
      }, { 'data-key': 'easy' })),
      ...asks.slice(0, all ? asks.length : FEW).map(({ t, who }) => {
        const track = tracks[t];
        const pick = id => () => {
          answers = { ...answers, [track.key]: id };
          draw();
        };
        return h('fieldset.s-ask', h('legend', `송장 ${track.track}`), h('p', [track.name, ...track.phones, track.address, track.item].filter(Boolean).join(', ')),
          h('div', ...who.map(p => button('button.s-pick', [h('b', people[p].name || '이름 없음'), h('span', [people[p].phones[0], cut(people[p].address, 40), itemsOf(now, people[p])].filter(Boolean).join(', '))], pick(people[p].id), { 'data-key': `ask${track.key}${p}` })), button('button.s-pick.s-none', '여기에 없습니다', pick(''), { 'data-key': `no${track.key}` })));
      }),
      !all && asks.length > FEW && button('button.s-link', `나머지 ${comma(asks.length - FEW)}건 보기`, () => {
        more.add('asks');
        draw();
      }, { 'data-key': 'moreasks' }));
  }
  function manyPart(now) {
    const { live, tracks: all, got: { many, people, numbers } } = now;
    const list = many.filter(x => x.guessed);
    const blank = list.some(({ who }) => people[who].at.some(i => !numbers[i]));
    const about = ({ day, item, address }) => [day, cut(item, 18), cut(address, 22)].filter(Boolean).join(', ');
    return list.length > 0 && h('div.s-asks', h('h3', `송장이 둘 이상인 분이 있습니다 (${comma(list.length)}분)`),
      h('p.v-text', `나누어 보냈거나 지난번에도 보낸 분입니다. 어느 번호를 적을지 보아 주세요.${blank ? ' 이름이 같은 다른 분의 것일 수도 있으면 고르실 때까지 비워 둡니다.' : ''}`),
      ...list.map(({ who, tracks }) => h('fieldset.s-ask', h('legend', people[who].name), ...people[who].at.map(i => h('label.s-choose', h('span', shortKey(live[i])), h('select', {
        'data-key': `many${live[i].key}`,
        'onchange': (event) => {
          fixed = { ...fixed, [live[i].key]: event.target.value };
          draw();
        },
      }, option('', numbers[i] ? '비워 두기' : '번호 고르기', numbers[i]), ...tracks.map(t => option(all[t].track, [all[t].track, about(all[t])].filter(Boolean).join(' · '), numbers[i]))))))));
  }
  const listPart = (key, name, list, note) => list.length > 0 && h('details.s-more', { 'data-key': key }, h('summary', name), note && h('p.v-small', note), h('ul.s-plain', ...list.slice(0, 200).map(x => h('li', x)), list.length > 200 && h('li', `밖에 ${comma(list.length - 200)}건`)));

  function trackPart(now) {
    const { got, live, tracks, orders, courier, uploads } = now;
    if (!got && orders.length && tracks.length) {
      return [h('p.v-text', `송장번호 ${comma(tracks.length)}개를 읽었습니다. 넣으신 주문은 이미 보냈거나 취소된 것이라 모두 빼 두었습니다. 번호를 적을 주문을 아래 ‘빼 둔 주문’에서 골라 주세요.`)];
    }
    if (!got) {
      return tracks.length ? [h('p.v-text', `송장번호 ${comma(tracks.length)}개를 읽었습니다. 어느 주문의 것인지 알려면 쇼핑몰에서 받은 주문 파일이 있어야 합니다.`), h('div.go', button('button.btn', '주문 파일 고르기', pickFile, { 'data-key': 'orders' }))] : [];
    }
    const done = got.numbers.filter(Boolean).length;
    if (!done && !got.asks.length && !got.many.length) {
      return [h('p.v-text', `송장번호 ${comma(tracks.length)}개를 읽었지만 넣으신 주문과 맞는 것이 하나도 없습니다. 날짜가 다른 파일은 아닌지 보아 주세요. 지난번에 올린 파일을 양식으로 쓰려고 넣으셨으면 아래를 누르세요.`),
        h('div.go', button('button.btn.line', '이 파일을 택배사 양식으로 쓰기', () => {
          files.filter(x => sheetOf(x) && roleOf(x) === 'tracks').forEach((x) => {
            x.role = 'form';
            choice = `file:${x.id}`;
          });
          draw();
        }, { 'data-key': 'asform' }))];
    }
    const typedIn = Object.keys(answers).length + Object.keys(fixed).length;
    const company = h('input.s-text', { 'type': 'text', 'autocomplete': 'off', 'value': courier, 'list': 's-couriers', 'data-key': 'courier', 'oninput': event => keep({ ...kept(), courier: event.target.value.trim() }) });
    return [
      asksPart(now), manyPart(now),
      got.shared.length > 0 && h('p.v-text', `한 번호를 두 분에게 적었습니다: ${got.shared.map(({ track, who }) => `${track}(${who.map(p => got.people[p].name).join(', ')})`).slice(0, 5).join(', ')}. 한 상자로 보내신 것이 맞는지 보아 주세요.`),
      typedIn > 0 && h('p', button('button.s-link', `고른 것 ${comma(typedIn)}개 처음으로 되돌리기`, () => {
        [answers, fixed] = [{}, {}];
        draw();
      }, { 'data-key': 'undo' })),
      done > 0 && h('h3', '쇼핑몰에 올릴 파일'),
      done > 0 && h('div.s-line', h('label', h('span', '택배사 이름'), company), h('datalist', { id: 's-couriers' }, ...COURIERS.map(x => h('option', { value: x }))), h('p.v-small', '쇼핑몰의 양식에 적힌 이름과 똑같이 적어 주세요. 주문 파일에 이미 적혀 있으면 그대로 둡니다.')),
      done > 0 && h('ul.s-files', ...orders.filter(x => x.lines.length).map((order) => {
        const { file, smart, lines } = order;
        const spot = h('div.s-spot');
        const n = order.done.length;
        const again = () => {
          const fresh = work();
          return [fresh, fresh.orders.find(x => x.file === file)];
        };
        const upload = (smart || uploads.length > 0) && button('button.btn', uploads.length ? '송장 올리는 양식에 채워 받기' : '일괄발송 파일 받기', () => {
          const [fresh, one] = again();
          if (!fresh.courier) {
            spot.replaceChildren(h('p.v-say.s-bad', { role: 'status' }, '택배사 이름을 먼저 적어 주세요.'));
            company.focus();
            return;
          }
          const { form, rows } = uploadRows(one, fresh);
          make(spot, `${uploads.length ? '송장 등록' : '일괄발송'} ${korean(today())} ${one.done.length}줄.${form.type}`, () => sheetFile({ sheet: form.sheet, rows, head: form.above.length - 1, type: form.type, csv: form.csv }));
        }, { 'data-key': `upload${file.id}` });
        const filled = button(upload ? 'button.btn.line' : 'button.btn', '받은 파일에 번호 채워 받기', () => {
          const [fresh, one] = again();
          const bare = !fresh.courier && one.done.some(i => !fresh.live[i].courier);
          make(spot, `${stem(file.name)} (송장).${file.info.type}`, () => file.worker.make({ sheet: one.table.sheet, cells: cellsOf(one, fresh) }), bare && '택배사 칸은 비어 있습니다. 위에 택배사 이름을 적고 다시 받으면 채워집니다.');
        }, { 'data-key': `fill${file.id}` });
        return h('li', h('div.s-row', h('b.s-name', short(file.name)), h('span.s-count', n === lines.length ? `${comma(n)}줄 모두` : `${comma(lines.length)}줄 가운데 ${comma(n)}줄`)), n > 0 && h('div.go', upload, filled), spot);
      })),
      done > 0 && h('p.v-small', '손님 이름과 주소가 든 파일입니다. 다 올리셨으면 지우세요. 비밀번호가 걸려 있던 파일도 여기서 받은 것은 비밀번호 없이 열립니다.'),
      listPart('left', `번호가 없는 주문 ${comma(got.left.length)}줄`, got.left.map(i => [live[i].name, shortKey(live[i])].filter(Boolean).join(', ')), '송장 파일에서 이분들을 찾지 못했습니다.'),
      listPart('lonely', `넣으신 주문에 없는 송장 ${comma(got.lonely.length)}개`, got.lonely.map(t => [tracks[t].track, tracks[t].name, tracks[t].item].filter(Boolean).join(', ')), '다른 날이나 다른 쇼핑몰의 것일 수 있습니다. 아무 데도 적지 않았습니다.'),
    ];
  }

  // ---- 맨 아래
  function footPart(now) {
    const one = now.live.length > 0 && $('fix')?.content.cloneNode(true);
    one && one.querySelector('a.btn').addEventListener('click', () => {
      try {
        sample() || sessionStorage.setItem(HANDED, daily(now));
      }
      catch {
        // 저장이 막힌 브라우저에서는 신청 칸이 빈 채로 열린다
      }
    });
    const some = memory.forms.length + Object.keys(memory.shorts).length + memory.courier.length > 0;
    return [
      h('div.go.s-end', button('button.btn.line', '파일 더 넣기', pickFile, { 'data-key': 'add' }), button('button.btn.line', '모두 비우기', reset, { 'data-key': 'clear' })),
      h('p.v-small', sample() ? '본보기로 해 보시는 동안에는 아무것도 남기지 않습니다.' : quiet ? '이 브라우저에 남긴 것을 지웠습니다. 이 화면을 닫을 때까지 새로 남기지도 않습니다.' : '양식과 보내는 분, 줄인 상품 이름, 택배사 이름은 다음에 다시 쓰려고 이 브라우저에 남겨 둡니다. 주문과 비밀번호는 남기지 않습니다. ', !sample() && some && !quiet && button('button.s-link', '남긴 것 지우기', () => {
        forget();
        quiet = true;
        draw();
      }, { 'data-key': 'forget' })),
      one,
    ];
  }

  // ---- 그리기. 누르던 자리와 펴 둔 것은 그대로 둔다
  function draw(to) {
    const at = document.activeElement?.closest?.('[data-key]')?.dataset.key;
    const opened = new Set(Array.from(result.querySelectorAll('details[open][data-key]'), x => x.dataset.key));
    const used = formNow();
    used && !sample() && files.length && remember(used.form);
    const now = work();
    const waiting = files.some(isLocked);
    const head = h('h2', { tabIndex: -1 }, title({ ...now, waiting }));
    result.replaceChildren(h('div.wrap', head, ...sheetNote(), ...trackPart(now).filter(Boolean), ...shipPart(now).filter(Boolean),
      h('h3', '넣은 파일'), h('ul.s-files', ...files.map(fileRow)), ...footPart(now).filter(Boolean)));
    result.querySelectorAll('details[data-key]').forEach((x) => {
      x.open = opened.has(x.dataset.key);
    });
    result.hidden = false;
    now.form && slide(now.form);
    const target = to ?? at;
    const next = /^(?:ask|no|easy)/.test(target) && result.querySelector('.s-asks h3'); // 고른 물음은 사라지므로 다음 물음으로
    const same = (target && Array.from(result.querySelectorAll('[data-key]')).find(x => x.dataset.key === target)) || next;
    (same || head).focus({ preventScroll: Boolean(at) && !to });
    return head;
  }
  // 파일을 읽은 다음. 비밀번호를 물어야 하면 그 칸으로, 아니면 결과의 맨 위로 간다
  function after(list) {
    const [bad, locked] = [list.filter(x => x.info.shut && !isLocked(x)), files.find(isLocked)];
    list.filter(x => sheetOf(x)?.unsure).forEach((x) => {
      x.open = true;
    });
    const form = list.filter(x => sheetOf(x) && roleOf(x) === 'form').pop();
    choice = form ? `file:${form.id}` : choice;
    const head = draw(locked && `word${locked.id}`);
    say(bad.length ? `${short(bad[0].name)}: ${closed(bad[0].info.shut)}` : locked ? '비밀번호가 걸린 파일이 있습니다. 아래에 비밀번호를 적어 주세요.' : `파일 ${comma(list.length)}개를 읽었습니다. 아래에 적었습니다.`, bad.length > 0);
    if (!locked) {
      head.focus({ preventScroll: true });
      result.style.scrollMarginTop = `${Math.max(0, document.querySelector('.top').offsetHeight - 76)}px`; // 좁은 화면에서는 위 띠가 두 줄이다
      result.scrollIntoView?.({ block: 'start' });
    }
  }

  // ---- 파일을 읽는다. 잠긴 파일은 이 화면에서 맞았던 비밀번호를 먼저 넣어 본다
  async function read(one, tries) {
    for (const password of tries) {
      one.worker?.stop();
      const worker = hire(code, one.bytes, () => {}, { name: one.name, password });
      one.worker = worker;
      one.info = await worker.info.catch(error => ({ shut: error.message === 'big' ? 'big' : 'other' }));
      if (!isLocked(one)) {
        password && words.add(password);
        return;
      }
    }
  }
  // 한 파일에서 맞은 비밀번호로 다른 파일도 열어 본다. 안 맞아도 틀렸다고 말하지 않는다
  async function others() {
    const list = files.filter(isLocked);
    await Promise.all(list.map(one => read(one, Array.from(words))));
    list.filter(isLocked).forEach((one) => {
      one.info = { shut: 'password' };
    });
    return list.filter(x => !isLocked(x));
  }
  let turn = 0;
  function reset() {
    turn += 1;
    files.forEach(x => x.worker?.stop());
    [files, forms, asked, more] = [[], new Map(), new Map(), new Set()];
    [choice, back, answers, fixed, trial] = ['', new Set(), {}, {}, empty()];
    words.clear();
    drop.classList.remove('busy');
    result.hidden = true;
    result.replaceChildren();
    say('');
    $('pick').focus();
  }
  async function add(list, trying) {
    if (!list.length) {
      return;
    }
    if (trying ? files.length : sample()) { // 본보기와 내 파일은 섞지 않는다
      reset();
    }
    const mine = turn;
    drop.classList.add('busy');
    say(['읽고 있습니다. ', button('button', '그만두기', () => reset())]);
    const made = [];
    for (const { name, load: open, password } of list) {
      const got = await open().catch(() => undefined);
      if (mine !== turn) {
        return;
      }
      if (!got) {
        drop.classList.remove('busy');
        say(`${short(name)}: 파일을 읽지 못했습니다. 다시 골라 주세요.`, true);
        return;
      }
      const bytes = new Uint8Array(got);
      const old = files.find(x => x.name === name && x.bytes.length === bytes.length); // 같은 파일을 또 넣었다
      old?.worker?.stop();
      count += 1;
      const one = { id: count, name, bytes, picks: {}, sample: Boolean(trying), password };
      files = [...files.filter(x => x !== old), one];
      made.push(one);
    }
    await Promise.all(made.map(one => read(one, [one.password])));
    words.size && await others();
    if (mine !== turn) {
      return;
    }
    drop.classList.remove('busy');
    after(made);
  }
  const chosen = list => add(Array.from(list, one => ({ name: one.name, load: () => new Response(one).arrayBuffer() })));

  input.addEventListener('change', () => chosen(input.files));
  $('pick').addEventListener('click', pickFile);
  $('try').addEventListener('click', async ({ target: { dataset } }) => {
    const list = JSON.parse(dataset.files).map(([name, url, password]) => ({ name, password, url }));
    const got = await Promise.all(list.map(x => fetch(x.url).then(y => y.ok ? y.arrayBuffer() : undefined, () => undefined)));
    if (got.some(x => !x)) {
      say('본보기를 받지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요.', true);
      return;
    }
    add(list.map((x, i) => ({ ...x, load: async () => got[i] })), true);
  });
  dropping(drop, (_, all) => chosen(all));
  drop.classList.add('ready');
}
