// 두 파일을 넣고, 어느 시트를 무엇으로 짝지을지 보고, 달라진 것을 보고 받는 화면. 파일에서 온 글은 모두 글자로만 넣는다
import { dropping } from '../check/drop.js';
import { korean, today } from '../phone/core/day.js';
import { fileName } from '../phone/core/send.js';
import { button, h } from '../phone/core/ui.js';
import { fileOf, take } from '../rescue/shown.js';
import { closed, short } from '../ship/words.js';
import { bestPair, columnsOf, compare, fullName, gapOf, isBlank, rowName, tableOf } from './diff.js';
import { book } from './out.js';
import { hire } from './run.js';
import { comma, keyWords, show, signed, title } from './words.js';

const FEW = 30; // 목록은 이만큼만 먼저 편다
const MORE = 200;
const $ = id => document.getElementById(id);
const isLocked = x => ['password', 'wrong'].includes(x.info?.shut);
const cut = (text, n = 60) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);

export function start(code) {
  const [drop, input, said, result] = ['drop', 'file', 'said', 'result'].map($);
  let [files, count, turn] = [[], 0, 0]; // { id, name, bytes, when, info, sample }
  let sides = []; // [먼저 것, 나중 것]. { file, sheet: 시트의 자리, head: 고른 제목 줄(안 골랐으면 undefined) }
  let picked = {}; // { keys, skip }: 사람이 고른 칸들의 이름표
  let shown = {}; // 목록마다 몇 개까지 폈는지
  const words = new Set(); // 이 화면에서 맞았던 비밀번호

  const say = (text, bad = false) => {
    said.replaceChildren(...[text].flat());
    said.classList.toggle('bad', bad);
  };
  const pickFile = () => {
    input.value = '';
    input.click();
  };

  // ---- 견줄 두 시트
  const sheetsIn = file => (file.info?.sheets ?? []).map((sheet, i) => ({ sheet, i })).filter(({ sheet }) => sheet.rows.some(cells => cells.some(x => !isBlank(x))));
  const isOpen = file => Boolean(file.info?.sheets);
  function choose() {
    const open = files.filter(isOpen);
    sides = [];
    picked = {};
    shown = {};
    if (open.length > 1) {
      // 나중에 넣은 두 파일을 본다. 고친 때가 이른 것을 먼저 것으로 둔다
      const [a, b] = open.slice(-2).sort((x, y) => x.when - y.when || x.id - y.id);
      const [la, lb] = [a, b].map(file => sheetsIn(file).map(({ sheet, i }) => ({ name: sheet.name, i, table: tableOf(sheet) })));
      const [i, j] = bestPair(la, lb);
      sides = [{ file: a, sheet: la[i].i }, { file: b, sheet: lb[j].i }];
    }
    else if (open.length === 1 && sheetsIn(open[0]).length > 1) {
      const [x, y] = sheetsIn(open[0]);
      sides = [{ file: open[0], sheet: x.i }, { file: open[0], sheet: y.i }];
    }
  }
  const isPair = () => sides.length === 2;
  const tagOf = (column, n) => `${n}|${column.name}`;
  function work() {
    const [a, b] = sides.map(({ file, sheet, head }) => tableOf(file.info.sheets[sheet], head));
    const { both, onlyA, onlyB } = columnsOf(a, b);
    const tags = both.map(tagOf);
    const numbers = list => list?.map(x => tags.indexOf(x)).filter(n => n >= 0);
    const got = compare(a, b, both, { keys: numbers(picked.keys), skip: numbers(picked.skip) });
    const [from, to] = sides.map(({ file, sheet }) => ({ file: file.name, sheet: file.info.sheets[sheet].name }));
    return { a, b, both, onlyA, onlyB, tags, got, from, to };
  }

  // ---- 무엇과 무엇을 견주는지
  function sidePart(n, now) {
    const side = sides[n];
    const list = files.filter(isOpen).flatMap(file => sheetsIn(file).map(({ sheet, i }) => [`${file.id}/${i}`, `${short(file.name)}${file.info.type === 'csv' ? '' : ` · ${cut(sheet.name, 24)}`}`]));
    const table = [now.a, now.b][n];
    const { rows } = side.file.info.sheets[side.sheet];
    const top = Array.from({ length: Math.min(12, rows.length) }, (_, r) => r).filter(r => rows[r].some(x => !isBlank(x)));
    top.includes(table.head) || table.head < 0 || top.push(table.head);
    return h('div', h('label', h('span', n ? '나중 것' : '먼저 것'), h('select', {
      'data-key': `side${n}`,
      'onchange': ({ target }) => {
        const [id, sheet] = target.value.split('/').map(Number);
        sides[n] = { file: files.find(x => x.id === id), sheet };
        [picked, shown] = [{}, {}];
        draw();
      },
    }, ...list.map(([value, name]) => h('option', { value, selected: value === `${side.file.id}/${side.sheet}` }, name)))),
    h('label.c-heads', h('span', '제목 줄'), h('select', {
      'data-key': `head${n}`,
      'onchange': ({ target }) => {
        side.head = Number(target.value);
        [picked, shown] = [{}, {}];
        draw();
      },
    }, h('option', { value: '-1', selected: table.head < 0 }, '없음'), ...top.map(r => h('option', { value: String(r), selected: table.head === r }, `${r + 1}번째 줄: ${cut(rows[r].filter(x => !isBlank(x)).join(', '), 26)}`)))));
  }
  function boxes(what, title, note, now, on) {
    const { both, tags, got } = now;
    return h('details.s-more', { 'data-key': what }, h('summary', title), h('p.v-small', note), h('div.c-boxes', ...both.map((c, n) => h('label', h('input', {
      'type': 'checkbox',
      'checked': on.includes(n),
      'data-key': `${what}${n}`,
      'onchange': ({ target }) => {
        const list = target.checked ? [...on, n].sort((x, y) => x - y) : on.filter(x => x !== n);
        picked = { keys: got.keys.map(x => tags[x]), skip: got.skip.map(x => tags[x]), ...picked, [what]: list.map(x => tags[x]) };
        shown = {};
        draw();
      },
    }), h('span', c.name)))));
  }

  // ---- 찾은 것들
  function listPart(key, name, list, line) {
    const most = shown[key] ?? FEW;
    return list.length > 0 && [h('h3', `${name} ${comma(list.length)}개`), h('ul.c-list', ...list.slice(0, most).map(line)), list.length > most && h('p', button('button.s-link', `${comma(Math.min(MORE, list.length - most))}개 더 보기`, () => {
      shown[key] = most + MORE;
      draw();
    }, { 'data-key': `more${key}` }))];
  }
  const place = (...list) => h('small', list.join(' → '));
  function foundPart(now) {
    const { a, b, both, got } = now;
    const line = (table, side) => (r) => {
      const { at, cells } = table.rows[r];
      const rest = cells.map((x, i) => [table.names[i], x, i]).filter(([, x, i]) => !isBlank(x) && !got.keys.some(n => both[n][side] === i));
      return h('li', h('b', cut(rowName(table, side, r, both, got.keys), 120)), place(`${comma(at + 1)}번째 줄`), got.keys.length > 0 && rest.length > 0 && h('p', cut(rest.map(([name, x]) => (name ? `${name} ${show(x)}` : show(x))).join(' · '), 200)));
    };
    return [
      listPart('changed', '달라진 줄', got.changed, (x) => {
        const [from, to] = [a.rows[x.a].at + 1, b.rows[x.b].at + 1].map(n => `${comma(n)}번째 줄`);
        return h('li', h('b', cut(fullName(b, 'b', x.b, both, got.keys, x.cells.map(c => c.n)), 120)), from === to ? place(from) : place(from, to), ...x.cells.map((c) => {
          const gap = gapOf(c.from, c.to);
          return h('p', h('span', `${c.name}: `), h('del', cut(show(c.from), 200)), ' → ', h('ins', cut(show(c.to), 200)), gap !== undefined && h('span', ` (${signed(gap)})`));
        }));
      }),
      listPart('added', '새로 생긴 줄', got.added, line(b, 'b')),
      listPart('removed', '빠진 줄', got.removed, line(a, 'a')),
    ].flat();
  }

  function notes(now) {
    const { a, b, both, onlyA, onlyB, got } = now;
    const named = list => `‘${list.map(x => x.name).join('’, ‘')}’`;
    const hidden = sides.reduce((n, { file, sheet }) => n + (file.info.sheets[sheet].hidden?.length ?? 0), 0);
    // 식의 답이 "" 인 칸도 비어 있다. 한 칸 전체가 거의 다 그럴 때만 답이 저장되지 않은 파일로 본다
    const blind = sides.reduce((n, { file, sheet }, k) => {
      const counts = new Map();
      (file.info.sheets[sheet].blind ?? []).forEach(([, c]) => counts.set(c, (counts.get(c) ?? 0) + 1));
      return n + Array.from(counts.values()).filter(x => x > 1 && x >= [a, b][k].rows.length * 0.8).reduce((m, x) => m + x, 0);
    }, 0);
    return [
      both.length === 0 && '두 표에 함께 있는 칸이 없습니다. 시트나 제목 줄을 바꿔 보세요.',
      both.length > 0 && keyWords(got.keys.map(n => both[n].name)),
      both.length > 0 && got.changed.length + got.same === 0 && a.rows.length > 0 && b.rows.length > 0 && '짝이 맞는 줄이 하나도 없습니다. 시트나 짝지을 칸을 바꿔 보세요.',
      onlyA.length > 0 && `먼저 것에만 있는 칸: ${named(onlyA)}. 견주지 않았습니다.`,
      onlyB.length > 0 && `나중 것에만 있는 칸: ${named(onlyB)}. 견주지 않았습니다.`,
      got.skip.length > 0 && `${named(got.skip.map(n => both[n]))} 칸은 견주지 않았습니다.`,
      got.twice > 0 && `짝지을 칸의 글이 똑같은 줄이 여럿인 것이 ${comma(got.twice)}가지 있습니다. 가장 비슷한 줄끼리 짝지었으니 한 번 보아 주세요.`,
      got.looks > 0 && `쉼표, 띄어쓰기, 날짜와 전화번호의 줄표처럼 적은 모양만 다른 칸이 ${comma(got.looks)}개 있습니다. 내용은 같아서 세지 않았습니다.`,
      hidden > 0 && `숨기거나 걸러서 안 보이는 줄 ${comma(hidden)}개도 함께 견주었습니다.`,
      blind > 0 && `계산식의 답이 저장되지 않은 칸이 ${comma(blind)}개 있어 빈칸으로 보았습니다. 엑셀에서 열어 저장한 다음 다시 넣어 주세요.`,
    ].filter(Boolean).map(x => h('p.v-text', x));
  }

  // ---- 결과를 엑셀로. 컴퓨터에서는 바로 내려받고, 휴대폰에서는 보낼지 저장할지 고른다
  function getPart(now) {
    const spot = h('div.s-spot');
    const make = async () => {
      spot.replaceChildren(h('p.v-say', { role: 'status' }, '만들고 있습니다'));
      try {
        const one = fileOf({ name: fileName(`달라진 곳 ${korean(today())}.xlsx`), parts: await book(now) });
        spot.replaceChildren(h('p.v-small.s-made', one.name), ...take(one, !matchMedia('(hover: none)').matches).filter(Boolean));
      }
      catch {
        spot.replaceChildren(h('p.v-say.s-bad', { role: 'status' }, '만들지 못했습니다. 파일을 다시 넣고 해 보세요.'));
      }
    };
    const { changed, added, removed } = now.got;
    return changed.length + added.length + removed.length > 0 && [h('div.go', button('button.btn', '달라진 곳을 엑셀로 받기', make, { 'data-key': 'get' })), spot];
  }

  // ---- 넣은 파일들
  function fileRow(one) {
    const out = button('button.s-link', '빼기', () => {
      one.worker?.stop();
      files = files.filter(x => x !== one);
      choose();
      files.length ? draw() : reset();
    }, { 'aria-label': `${one.name} 빼기`, 'data-key': `out${one.id}` });
    const row = h('div.s-row', h('b.s-name', short(one.name)), out);
    if (isLocked(one)) {
      const box = h('input.s-text', { 'type': 'text', 'autocomplete': 'off', 'autocapitalize': 'off', 'spellcheck': false, 'aria-label': `${one.name} 비밀번호`, 'data-key': `word${one.id}` });
      const open = async (event) => {
        event.preventDefault();
        if (box.value) {
          await read(one, [box.value]);
          await others();
          choose();
          after();
        }
      };
      return h('li', row, h('form.s-lock', { onsubmit: open }, h('label', h('span', one.info.shut === 'wrong' ? '비밀번호가 맞지 않습니다. 다시 적어 주세요.' : '비밀번호가 걸린 파일입니다. 비밀번호를 적어 주세요.'), box), h('button.btn', { type: 'submit' }, '열기')));
    }
    return h('li', row, one.info.shut && h('p.s-bad', closed(one.info.shut)), one.info.locked && h('p.v-small', '비밀번호를 풀고 읽었습니다.'));
  }
  const filesPart = () => [h('h3', '넣은 파일'), h('ul.s-files', ...files.map(fileRow)),
    h('div.go.s-end', button('button.btn.line', '파일 더 넣기', pickFile, { 'data-key': 'add' }), button('button.btn.line', '모두 비우기', reset, { 'data-key': 'clear' })),
    h('p.v-small', '파일과 비밀번호는 어디에도 남기지 않습니다. 이 화면을 닫으면 사라집니다.')];

  function pairPart(now) {
    return [
      ...notes(now), getPart(now), foundPart(now),
      h('h3', '무엇을 견주었는지'),
      h('div.c-pick', sidePart(0, now), sidePart(1, now)),
      h('p', button('button.s-link', '먼저 것과 나중 것 바꾸기', () => {
        sides.reverse();
        [picked, shown] = [{}, {}];
        draw();
      }, { 'data-key': 'swap' })),
      now.both.length > 0 && boxes('keys', '짝지을 칸 바꾸기', '줄마다 다른 글이 든 칸을 고르세요. 번호, 전화, 이름 같은 칸입니다. 하나로 안 되면 둘을 고르세요.', now, now.got.keys),
      now.both.length > 0 && boxes('skip', '견주지 않을 칸 고르기', '순번이나 조회한 날짜처럼 늘 달라지는 칸은 여기서 빼세요.', now, now.got.skip),
      $('fix')?.content.cloneNode(true),
    ].flat();
  }
  // 누르던 자리와 펴 둔 것은 그대로 둔다
  function draw(to) {
    const at = document.activeElement?.closest?.('[data-key]')?.dataset.key;
    const opened = new Set(Array.from(result.querySelectorAll('details[open][data-key]'), x => x.dataset.key));
    const now = isPair() && work();
    const head = h('h2', { tabIndex: -1 }, now ? title(now.got) : files.some(isLocked) ? '비밀번호를 적어 주세요' : '견줄 파일이 하나 더 있어야 합니다');
    result.replaceChildren(h('div.wrap', head,
      ...(now ? pairPart(now) : [!files.some(isLocked) && h('p.v-text', '고치기 전 파일과 고친 다음 파일처럼 두 개를 넣어 주세요. 시트가 둘 이상인 파일이면 하나만 넣어도 시트끼리 견줍니다.')]).filter(Boolean),
      ...filesPart()));
    result.querySelectorAll('details[data-key]').forEach((x) => {
      x.open = opened.has(x.dataset.key);
    });
    result.hidden = false;
    const target = to ?? at;
    const same = target && Array.from(result.querySelectorAll('[data-key]')).find(x => x.dataset.key === target);
    (same || head).focus({ preventScroll: Boolean(at) && !to });
    return head;
  }
  function after() {
    const [bad, locked] = [files.find(x => x.info.shut && !isLocked(x)), files.find(isLocked)];
    const head = draw(locked && `word${locked.id}`);
    say(bad ? `${short(bad.name)}: ${closed(bad.info.shut)}` : locked ? '비밀번호가 걸린 파일이 있습니다. 아래에 비밀번호를 적어 주세요.' : isPair() ? '견주었습니다. 아래에 적었습니다.' : '파일을 하나 더 골라 주세요.', Boolean(bad));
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
      worker.stop();
      if (!isLocked(one)) {
        password && words.add(password);
        return;
      }
    }
  }
  async function others() {
    await Promise.all(files.filter(isLocked).map(async (one) => {
      const wrong = one.info.shut;
      await read(one, Array.from(words));
      isLocked(one) && (one.info = { shut: wrong });
    }));
  }
  function reset() {
    turn += 1;
    files.forEach(x => x.worker?.stop());
    files = [];
    choose();
    words.clear();
    drop.classList.remove('busy');
    result.hidden = true;
    result.replaceChildren();
    say('');
    $('pick').focus();
  }
  async function add(list, sample = false) {
    if (!list.length) {
      return;
    }
    if (sample || files.some(x => x.sample)) { // 본보기와 내 파일은 섞지 않는다
      reset();
    }
    const mine = turn;
    drop.classList.add('busy');
    say(['읽고 있습니다. ', button('button', '그만두기', reset)]);
    const made = [];
    for (const { name, load, when = 0 } of list) {
      const got = await load().catch(() => undefined);
      if (mine !== turn) {
        return;
      }
      if (!got) {
        drop.classList.remove('busy');
        say(`${short(name)}: 파일을 읽지 못했습니다. 다시 골라 주세요.`, true);
        return;
      }
      count += 1;
      made.push({ id: count, name, bytes: new Uint8Array(got), when, sample });
    }
    await Promise.all(made.map(one => read(one, [undefined])));
    if (mine !== turn) {
      return;
    }
    files = [...files, ...made];
    words.size && await others();
    drop.classList.remove('busy');
    choose();
    after();
  }
  const chosen = list => add(Array.from(list, one => ({ name: one.name, when: one.lastModified, load: () => new Response(one).arrayBuffer() })));

  input.addEventListener('change', () => chosen(input.files));
  $('pick').addEventListener('click', pickFile);
  $('try').addEventListener('click', async ({ target: { dataset } }) => {
    const list = JSON.parse(dataset.files);
    const got = await Promise.all(list.map(([, url]) => fetch(url).then(y => (y.ok ? y.arrayBuffer() : undefined), () => undefined)));
    if (got.some(x => !x)) {
      say('본보기를 받지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요.', true);
      return;
    }
    add(list.map(([name], i) => ({ name, load: async () => got[i] })), true);
  });
  dropping(drop, (_, all) => chosen(all));
  drop.classList.add('ready');
}
