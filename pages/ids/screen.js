// 명단 엑셀을 넣고, 번호가 든 칸을 보고, 다시 볼 줄을 알려 주고, 결과를 적은 파일을 주는 화면. 파일에서 온 글은 모두 글자로만 넣는다.
// 아무것도 남기지 않는다. 주민등록번호의 뒷자리는 화면에 다 보이지 않게 한다
import { HANDED } from '../ask/rules.js';
import { dropping } from '../check/drop.js';
import { letter } from '../phone/core/xlsx.js';
import { rowsOf } from '../deposit/paste.js';
import { today } from '../phone/core/day.js';
import { copy } from '../phone/core/send.js';
import { button, h } from '../phone/core/ui.js';
import { fileOf, moveOut, take } from '../rescue/shown.js';
import { short } from '../ship/words.js';
import { reckon, tidyOf } from './desk.js';
import { columnsOf } from './find.js';
import { fresh, hire } from './session.js';
import { KINDS, PICKS, REASONS, closed, comma, countText, mark, monthly, noteOf, reasonOf, seen, title, veil } from './words.js';

const FEW = 12; // 까닭마다 먼저 보일 줄
const MOST = 500; // 다 펴도 이보다 많이 그리지 않는다. 나머지는 결과 파일에서 본다
const PASTED = '붙여 넣은 표';
const $ = id => document.getElementById(id);
const option = (value, words, now) => h('option', { value, selected: value === now }, words);
const isLocked = x => ['password', 'wrong'].includes(x?.info?.shut);
const cut = (text, n = 30) => (veil(text).length > n ? `${veil(text).slice(0, n - 1)}…` : veil(text));

export function start(code) {
  const [drop, input, said, result] = ['drop', 'file', 'said', 'result'].map($);
  let one; // 넣은 파일 { name, bytes, worker, info, sheets, sample, text: 붙여 넣은 글 }
  let kinds = {}; // 칸마다 사람이 바꾸어 고른 종류
  let more = new Set(); // 펴 둔 까닭
  let how = 'mark'; // 결과 파일에 적을 것: mark 결과만, dash 하이픈을 넣은 번호까지, bare 숫자만 남긴 번호까지
  let wrong = '';
  let spot = h('div.s-spot');

  const say = (text, bad = false) => {
    said.replaceChildren(...[text].flat());
    said.classList.toggle('bad', bad);
    said.classList.remove('flash');
  };
  const pickFile = () => {
    input.value = '';
    input.click();
  };

  // ---- 읽은 것으로 셈한다
  const keyOf = x => `${x.sheet}.${x.col}.${x.head}.${x.rows[0].at}`;
  function work() {
    const day = today();
    one.found ??= columnsOf(one.sheets); // 큰 파일은 한 번만 찾는다
    const { found, others } = one.found;
    const all = [...found, ...others.map(x => ({ ...x, kind: '', aside: true }))].map(x => ({ ...x, key: keyOf(x) }));
    const picked = all.map(x => ({ ...x, kind: kinds[x.key] ?? x.kind }));
    const columns = picked.filter(x => x.kind && x.kind !== 'skip').map(x => ({ ...x, ...reckon(x, day, x.kind) }));
    columns.forEach(({ sheet, lines }) => {
      const hidden = new Set(one.sheets[sheet].hidden);
      hidden.size && lines.forEach(x => hidden.has(x.at) && Object.assign(x, { veiled: true }));
    });
    return { columns, left: picked.filter(x => !x.kind || x.kind === 'skip') };
  }
  const placeOf = ({ sheet, col, label }) => [one.sheets.filter(x => x.state === 'visible').length > 1 && `‘${cut(one.sheets[sheet].name, 16)}’ 시트`, label ? `‘${cut(label.replace(/\s+/g, ' '), 24)}’ 칸` : `${letter(col)}열`].filter(Boolean).join('의 ');

  // ---- 위: 몇 개를 보았고 몇 개를 다시 볼지
  function topPart({ columns }) {
    return [
      h('h2', { tabIndex: -1 }, title(columns)),
      h('p.v-text', '번호의 모양만 본 것입니다. 정말 등록된 번호인지, 그분의 번호인지는 여기서 알 수 없습니다.'),
    ];
  }

  // ---- 칸 하나
  const rowText = ({ at }) => `${comma(at + 1)}줄`;
  const numberOf = x => h('span.k-num', ...(x.state === 'letter' ? seen(x).split(/([^\d\s*-]+)/).map((bit, i) => (i % 2 ? h('mark', bit) : bit)) : [seen(x)])); // 섞인 글자는 0과 O처럼 닮은 것이 많아 노랗게 칠한다
  const lineRow = x => h('tr', h('th', { scope: 'row' }, rowText(x), x.veiled && h('small', '숨긴 줄')), h('td', x.name && h('b', cut(x.name))), h('td', numberOf(x), noteOf(x) && h('small', noteOf(x))));
  const twinRow = ({ lines }) => h('tr', h('td', { colSpan: 3 }, h('span.k-num', seen(lines[0])), h('ul.k-same', ...lines.slice(0, FEW).map(y => h('li', h('span', rowText(y)), y.name && h('b', cut(y.name, 24)))), lines.length > FEW && h('li', `밖에 ${comma(lines.length - FEW)}줄`))));
  function group(key, rows, make, words) {
    const open = more.has(key);
    return h('div.k-why',
      h('h4', words[0], h('span', `${comma(rows.length)}${words[2] ?? '줄'}`)),
      words[1] && h('p.v-small', words[1]),
      h('table.k-table', h('tbody', ...rows.slice(0, open ? MOST : FEW).map(make))),
      !open && rows.length > FEW && button('button.s-link', `나머지 ${comma(rows.length - FEW)}줄 보기`, () => {
        more.add(key);
        draw();
      }, { 'data-key': key }),
      open && rows.length > MOST && h('p.v-small', `밖에 ${comma(rows.length - MOST)}줄은 아래에서 받는 결과 파일에서 보세요.`));
  }
  function columnPart(x) {
    const { key, kind, lines, twins, split, counts, repeated } = x;
    const rows = lines.map(y => y.at);
    const reasons = Object.entries(REASONS).map(([why, words]) => [why, words, lines.filter(y => !['ok', 'free', 'mask', 'blank'].includes(y.state) && reasonOf(y) === why)]).filter(([,, list]) => list.length);
    const blank = lines.filter(y => y.state === 'blank');
    const [free, masked] = ['free', 'mask'].map(state => lines.filter(y => y.state === state).length);
    return h('div.k-part',
      h('h3', placeOf(x)),
      h('p.v-small', rows.length > 1 ? `${comma(rows[0] + 1)}줄부터 ${comma(rows[rows.length - 1] + 1)}줄까지 보았습니다. ${countText(counts)}.` : `${comma(rows[0] + 1)}줄. ${countText(counts)}.`),
      h('label.k-pick', h('span', '이 칸에 적힌 것'), h('select', {
        'data-key': `kind${key}`,
        'onchange': (event) => {
          kinds = { ...kinds, [key]: event.target.value };
          draw();
        },
      }, ...PICKS.map(([value, words]) => option(value, words, kind)))),
      ...reasons.map(([why, words, list]) => group(`${key}${why}`, list, lineRow, words)),
      split.length > 0 && !repeated && kind !== 'person' && group(`${key}split`, split, ({ name, lines: list }) => h('tr', h('th', { scope: 'row' }, h('b', cut(name))), h('td', { colSpan: 2 }, ...list.slice(0, 4).map(y => h('span.k-num', `${rowText(y)} ${seen(y)}`)))), ['이름은 같은데 번호가 다릅니다', '지점이 따로 있는 곳이면 그대로 두세요.', '곳']),
      twins.length > 0 && group(`${key}twin`, twins, twinRow, twins.some(y => y.names.length > 1) ? ['같은 번호가 여러 줄에 있습니다', '이름이 다른데 번호가 같으면 한쪽을 잘못 옮긴 것일 수 있습니다.', '가지'] : ['같은 번호가 여러 줄에 있습니다', '두 번 적은 것인지 보세요.', '가지']),
      blank.length > 0 && group(`${key}blank`, blank, lineRow, ['번호가 비어 있습니다', '']),
      free > 0 && h('p.v-small.k-more', `${comma(free)}줄은 2020년 10월 5일부터 태어난 분의 번호입니다. 뒤의 여섯 숫자를 아무렇게나 정하는 번호라, 날짜와 자릿수까지만 볼 수 있습니다.`),
      masked > 0 && h('p.v-small.k-more', `${comma(masked)}줄은 뒷자리를 가린 번호라 볼 수 없습니다.`));
  }
  const columnsPart = ({ columns }) => columns.map(columnPart);

  // ---- 보지 않은 칸을 골라 넣는다
  function morePart({ left }) {
    return left.length > 0 && h('label.k-pick.k-add', h('span', '다른 칸도 보려면'), h('select', {
      'data-key': 'add',
      'onchange': (event) => {
        const [key, kind] = event.target.value.split('|');
        kinds = { ...kinds, [key]: kind };
        draw();
      },
    }, option('', '칸 고르기', ''), ...left.map(x => h('optgroup', { label: placeOf(x) }, ...PICKS.filter(([kind]) => kind !== 'skip').map(([kind, words]) => option(`${x.key}|${kind}`, `${placeOf(x)}: ${words}`, ''))))));
  }

  // ---- 결과를 적은 파일
  const markOf = (x) => {
    const again = new Map(x.twins.flatMap(({ lines }) => lines.map(y => [y.at, lines.length - 1])));
    return y => mark(y, again.get(y.at));
  };
  // 표의 오른쪽 첫 빈 칸부터 적는다
  function plansOf({ columns }) {
    const next = new Map();
    const plans = new Map();
    const nameOf = (x) => {
      const same = columns.filter(y => y.kind === x.kind && y.sheet === x.sheet);
      return same.length < 2 ? KINDS[x.kind] : same.filter(y => y.label === x.label).length > 1 || !x.label ? `${letter(x.col)}열 ${KINDS[x.kind]}` : cut(x.label, 20);
    };
    columns.forEach((x) => {
      const { rows, merges = [], blind = [], shut = [] } = one.sheets[x.sheet];
      const list = [x.head, ...x.lines.map(y => y.at)].filter(at => at >= 0);
      const [from, to] = list.reduce(([a, b], at) => [Math.min(a, at), Math.max(b, at)], [Infinity, 0]);
      const free = rows.slice(from, to + 1).reduce((most, cells) => Math.max(most, cells.reduce((n, y, i) => (y === '' ? n : i + 1), 0)), 0);
      // 값이 빈 식과, 옆으로 합친 칸도 찬 것으로 본다. 두 줄짜리 제목은 윗줄까지 본다
      const high = [from - 1, from - 2].filter(at => at >= 0 && rows[at].filter(y => y !== '').length > 1).reduce((a, b) => Math.min(a, b), from);
      const more_ = [
        ...rows.slice(high, from).map(cells => cells.reduce((n, y, i) => (y === '' ? n : i + 1), 0)),
        ...blind.filter(([row]) => row >= high && row <= to).map(([, col]) => col + 1),
        ...merges.filter(([a,, b, right]) => a <= to && b >= high && right < 16000).map(([,,, right]) => right + 1),
      ].reduce((a, b) => Math.max(a, b), 0);
      let at = Math.max(next.get(x.sheet) ?? 0, free, more_);
      const closedCol = col => shut.find(([a, b]) => col + 1 >= a && col + 1 <= b);
      while (closedCol(at) && closedCol(at)[1] < 16000) { // 숨긴 열은 건너뛴다. 끝까지 숨겼으면 그 자리에 적고 알린다
        at = closedCol(at)[1];
      }
      const said_ = markOf(x);
      const wide = how === 'mark' ? 1 : 2;
      if (at + wide > 16384) { // 엑셀의 마지막 칸(XFD)을 넘는다. 제목 오른쪽의 첫 빈 자리에 적는다
        const busy = col => rows.slice(from, to + 1).some(cells => (cells[col] ?? '') !== '');
        at = Math.max(next.get(x.sheet) ?? 0, rows[from].findIndex((y, i) => i > x.col && y === ''));
        while (busy(at) || busy(at + wide - 1)) {
          at++;
        }
      }
      next.set(x.sheet, at + wide);
      plans.has(x.sheet) || plans.set(x.sheet, { sheet: x.sheet, head: Math.max(0, x.head), cells: [], spots: [] });
      const { cells, spots } = plans.get(x.sheet);
      spots.push([at, Boolean((one.sheets[x.sheet].shut ?? []).some(([a, b]) => at + 1 >= a && at + 1 <= b))]);
      if (x.head >= 0) {
        cells.push([x.head, at + wide - 1, columns.length > 1 ? `검사 결과(${nameOf(x)})` : '검사 결과']);
        const fixed = { person: '주민등록번호(고친 번호)', both: '사업자·주민등록번호(고친 번호)' }[x.kind] ?? (columns.length > 1 ? `고친 번호(${nameOf(x)})` : '고친 번호'); // 가리기 도구가 제목으로 알아본다
        wide > 1 && cells.push([x.head, at, fixed]);
      }
      x.lines.forEach((y) => {
        cells.push([y.at, at + wide - 1, said_(y)]);
        wide > 1 && y.state !== 'blank' && cells.push([y.at, at, tidyOf(y, how === 'dash')]);
      });
    });
    return Array.from(plans.values());
  }
  let making = 0;
  async function make(now) {
    making += 1;
    const mine = making;
    spot.replaceChildren(h('p.v-say', { role: 'status' }, '만들고 있습니다.'));
    const plans = plansOf(now);
    const own = one.worker && one.info.own;
    const made = await (one.worker ? one.worker.make({ plans }) : fresh(one.sheets, plans)).catch(() => undefined);
    if (mine !== making) {
      return;
    }
    if (!made) {
      spot.replaceChildren(h('p.v-say.s-bad', { role: 'status' }, '이 파일에는 결과를 적지 못했습니다. ‘결과 칸만 복사하기’를 눌러 원래 파일 옆에 붙여 넣어 주세요.'));
      return;
    }
    const stem = one.text === undefined ? one.name.replace(/\.[a-z0-9]{1,10}$/i, '') : '번호 명단';
    const file = fileOf({ name: `${stem} (번호 검사).${own && /\.xlsm$/i.test(one.name) ? 'xlsm' : 'xlsx'}`, parts: made.parts });
    const where = plans.map(({ sheet, spots }) => `${plans.length > 1 ? `‘${cut(one.sheets[sheet].name, 16)}’ 시트의 ` : ''}${spots.map(([at, hid]) => `${letter(at)}열${hid ? '(숨긴 열이라 펼쳐야 보입니다)' : ''}`).join(', ')}`).join(', ');
    spot.replaceChildren(h('p.v-small.s-made', file.name), h('p.v-small', `결과는 ${where}부터 적었습니다.`), ...take(file, !matchMedia('(hover: none)').matches).filter(Boolean), ...one.info?.locked ? [h('p.v-small', '받은 파일에는 비밀번호가 걸려 있지 않습니다. 엑셀에서 다시 걸어 두세요.')] : []);
  }
  function getPart(now) {
    const { columns } = now;
    if (!columns.length) {
      return [];
    }
    const own = one.info?.own;
    const pick = (value, words) => h('label.s-one', h('input', {
      'type': 'radio',
      'name': 'how',
      'value': value,
      'checked': how === value,
      'data-key': `how${value}`,
      'onchange': () => {
        how = value;
        making += 1;
        spot.replaceChildren();
      },
    }), h('span', words));
    const area = h('textarea.copy', { 'readOnly': true, 'hidden': true, 'rows': 4, 'aria-label': '복사할 결과' });
    const told = h('p.v-say', { role: 'status' });
    const copies = columns.map(x => button('button.s-link', columns.length > 1 ? `${placeOf(x)}의 결과만 복사하기` : '결과 칸만 복사하기', async () => {
      const said_ = markOf(x);
      const by = new Map(x.lines.map(y => [y.at, y]));
      const last = x.lines[x.lines.length - 1].at;
      const from = x.lines[0].at;
      const text = Array.from({ length: last - from + 1 }, (_, i) => (by.has(from + i) ? said_(by.get(from + i)) : '')).join('\r\n');
      told.textContent = await copy(text, area)
        ? `복사했습니다. 원래 엑셀의 ${comma(from + 1)}줄에 맞춰 빈 칸에 붙여 넣으세요.`
        : '여기서는 저절로 복사되지 않습니다. 아래 글을 길게 눌러 모두 고른 다음 복사하세요.';
    }, { 'data-key': `copy${x.key}` }));
    return [
      h('h3', '줄마다 결과를 적은 엑셀 받기'),
      h('p.v-text', own ? '넣으신 파일의 표 오른쪽 빈 칸에 적어 드립니다. 다른 칸은 그대로입니다.' : one.info?.type === 'xls' ? '값만 옮긴 새 엑셀 파일로 드립니다. 색과 금액·날짜 서식은 옮기지 못합니다. 원래 모양까지 두시려면 엑셀에서 .xlsx로 저장한 다음 넣어 주세요.' : '값만 옮긴 새 엑셀 파일로 드립니다. 맨 앞의 0은 사라지지 않습니다.'),
      h('div.k-how', { 'role': 'radiogroup', 'aria-label': '적을 것' }, pick('mark', '검사 결과만'), pick('dash', '검사 결과와, 하이픈을 넣어 고친 번호'), pick('bare', '검사 결과와, 숫자만 남겨 고친 번호')),
      h('div.go', button('button.btn', '결과 파일 만들기', () => make(now), { 'data-key': 'make' })),
      spot, ...copies, told, area,
    ];
  }

  // ---- 넣은 파일과 맨 아래
  function filePart() {
    return [
      h('h3', '넣은 파일'),
      h('ul.s-files', h('li', h('div.s-row', h('b.s-name', short(one.name)),
        one.text !== undefined && button('button.s-link', '붙여 넣은 것 고치기', () => pasting(one.text), { 'data-key': 'again' }),
        button('button.s-link', '다른 파일 넣기', pickFile, { 'data-key': 'other' })),
      wrong && h('p.v-say.s-bad', { role: 'status' }, wrong, ' 앞에서 읽은 것은 그대로 두었습니다.'),
      one.info?.locked && h('p.v-small', '비밀번호를 풀고 읽었습니다.'))),
    ];
  }
  function footPart({ columns }) {
    const card = $('fix')?.content.cloneNode(true);
    card && card.querySelector('a.btn').addEventListener('click', () => {
      try {
        one?.sample || !columns.length || sessionStorage.setItem(HANDED, monthly({ columns }));
      }
      catch {
        // 저장이 막힌 브라우저에서는 신청 칸이 빈 채로 열린다
      }
    });
    return [h('div.go.s-end', button('button.btn.line', '화면 비우기', reset, { 'data-key': 'clear' })), h('p.v-small', '이름과 번호는 어디에도 남기지 않습니다. 이 화면을 닫으면 사라집니다.'), card];
  }
  function lostPart({ left }) {
    return [
      h('h2', { tabIndex: -1 }, left.length ? '어느 칸을 볼지 골라 주세요' : '번호가 든 칸을 찾지 못했습니다'),
      h('p.v-text', left.length ? '무슨 번호인지 알 수 없는 칸만 있습니다. 아래에서 칸과 번호의 종류를 고르시면 봅니다.' : '사업자등록번호나 주민등록번호가 줄마다 하나씩 적힌 엑셀이면 읽습니다. 번호가 든 칸만 복사해서 붙여 넣으셔도 됩니다.'),
    ];
  }

  // ---- 그리기. 누르던 자리는 그대로 둔다
  const find = name => Array.from(result.querySelectorAll('[data-key]')).find(x => x.dataset.key === name);
  function draw() {
    const active = document.activeElement?.closest?.('[data-key]');
    const name = active?.dataset.key;
    const top = active?.getBoundingClientRect().top;
    const now = work();
    making += 1;
    spot = h('div.s-spot');
    result.replaceChildren(h('div.wrap', ...[...(now.columns.length ? topPart(now) : lostPart(now)), ...columnsPart(now), morePart(now), ...getPart(now), ...filePart(), ...footPart(now)].filter(Boolean)));
    result.hidden = false;
    const target = name && find(name);
    if (target) {
      target.focus({ preventScroll: true });
      scrollBy({ top: target.getBoundingClientRect().top - top, behavior: 'instant' });
    }
    return now;
  }

  // ---- 비밀번호
  function lockedPart() {
    const box = h('input.s-text', { 'type': 'text', 'autocomplete': 'off', 'autocapitalize': 'off', 'spellcheck': false, 'aria-label': '비밀번호', 'data-key': 'word' });
    result.replaceChildren(h('div.wrap', h('h2', { tabIndex: -1 }, '비밀번호를 적어 주세요'), h('p.v-text', short(one.name)), h('form.s-lock', {
      onsubmit: async (event) => {
        event.preventDefault();
        if (box.value) {
          Object.assign(event.target.querySelector('button'), { disabled: true, textContent: '여는 중' });
          await readFile(one, box.value);
          after();
        }
      },
    }, h('label', h('span', one.info.shut === 'wrong' ? '비밀번호가 맞지 않습니다. 다시 적어 주세요.' : '파일을 열 때 쓰는 비밀번호입니다. 이 화면 안에서만 쓰고 남기지 않습니다.'), box), h('button.btn', { type: 'submit' }, '열기'))));
    result.hidden = false;
    box.focus();
  }

  // ---- 파일을 읽는다
  let turn = 0;
  let reading;
  async function readFile(file, password) {
    file.worker?.stop();
    const worker = hire(code, file.bytes, () => {}, { name: file.name, password });
    file.worker = worker;
    file.info = await worker.info.catch(error => ({ shut: error.message === 'big' ? 'big' : 'other' }));
    file.sheets = file.info.sheets;
  }
  function clear() {
    turn += 1;
    making += 1;
    one?.worker?.stop();
    reading?.worker?.stop();
    [one, reading, kinds, more, how, wrong] = [undefined, undefined, {}, new Set(), 'mark', ''];
    drop.classList.remove('busy');
  }
  function reset() {
    clear();
    result.hidden = true;
    result.replaceChildren();
    say('');
    $('pick').focus();
  }
  function after() {
    drop.classList.remove('busy');
    if (isLocked(one)) {
      say('비밀번호가 걸린 파일입니다. 아래에 비밀번호를 적어 주세요.');
      lockedPart();
    }
    else if (one.info.shut) {
      say(`${short(one.name)}: ${closed(one.info.shut)}`, true);
      result.hidden = true;
      result.replaceChildren();
      return;
    }
    else {
      let now;
      try {
        now = draw();
      }
      catch {
        say(`${short(one.name)}: ${closed('other')}`, true); // 까닭을 모를 때도 ‘읽고 있습니다’로 멈춰 있지 않는다
        return;
      }
      const { columns, left } = now;
      say(columns.length ? '읽었습니다. 아래에 적었습니다.' : left.length ? '아래에서 볼 칸을 골라 주세요.' : '번호가 든 칸을 찾지 못했습니다. 아래를 보아 주세요.', !columns.length);
      result.querySelector('h2').focus({ preventScroll: true });
    }
    result.style.scrollMarginTop = `${Math.max(0, document.querySelector('.top').offsetHeight - 76)}px`; // 좁은 화면에서는 위 띠가 두 줄이다
    result.scrollIntoView?.({ block: 'start' });
  }
  // 새 파일을 읽지 못했다. 하던 것이 있으면 그대로 둔다
  function fail(text) {
    drop.classList.remove('busy');
    say(text, true);
    if (find('other')) {
      wrong = text;
      draw();
      wrong = '';
      return;
    }
    const { top, bottom } = said.getBoundingClientRect();
    (top < 80 || bottom > innerHeight) && said.scrollIntoView?.({ block: 'center' });
  }
  async function add({ name, load, sample = false }) {
    turn += 1;
    reading?.worker?.stop();
    const mine = turn;
    const file = reading = { name, sample };
    drop.classList.add('busy');
    say(['읽고 있습니다. ', button('button', '그만두기', () => {
      turn += 1;
      file.worker?.stop();
      drop.classList.remove('busy');
      say('');
    })]);
    const got = await load().catch(() => undefined);
    if (mine !== turn) {
      return;
    }
    if (!got) {
      fail(sample ? '본보기를 받지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요.' : '파일을 읽지 못했습니다. 다시 골라 주세요.');
      return;
    }
    file.bytes = new Uint8Array(got);
    await readFile(file);
    if (mine !== turn) {
      return;
    }
    if (file.info.shut && !isLocked(file)) {
      file.worker.stop();
      fail(`${short(name)}: ${closed(file.info.shut)}`);
      return;
    }
    reading = undefined;
    clear();
    one = file;
    after();
  }
  const chosen = list => list.length && add({ name: list[0].name, load: () => new Response(list[0]).arrayBuffer() });

  // ---- 표나 번호를 붙여 넣기
  function pasting(text = '') {
    const box = h('textarea.s-text', { 'rows': 8, 'spellcheck': false, 'autocomplete': 'off', 'aria-label': PASTED, 'data-key': 'pasted', 'value': text });
    const warn = h('p.v-say.s-bad', { role: 'status' });
    const back = () => { // 하던 것이 있으면 그 자리로 돌아간다
      if (!one) {
        result.hidden = true;
        result.replaceChildren();
        $('paste').focus();
      }
      else if (isLocked(one)) {
        lockedPart();
      }
      else {
        draw();
      }
    };
    result.replaceChildren(h('div.wrap', h('h2', { tabIndex: -1 }, '번호를 붙여 넣어 주세요'), h('p.v-text', '엑셀에서 번호가 든 칸이나 표를 끌어서 고르고 복사한 다음, 아래 칸에 붙여 넣으세요. 한 줄에 하나씩 적으셔도 됩니다.'), h('form.k-paste', {
      onsubmit: (event) => {
        event.preventDefault();
        if (one?.text === box.value) {
          back();
          return;
        }
        const made = rowsOf(box.value, 'bank');
        if (!/\d{6}/.test(box.value.replace(/[^\d\n\t]/g, ''))) {
          warn.textContent = '번호가 보이지 않습니다. 번호가 든 칸을 복사해 주세요.';
          return;
        }
        clear();
        one = { name: PASTED, text: box.value, info: {}, sheets: [{ ...made, name: '', state: 'visible' }] };
        after();
      },
    }, box, warn, h('div.go', h('button.btn', { type: 'submit' }, '번호 검사하기'), button('button.btn.line', '그만두기', back)))));
    result.hidden = false;
    box.focus({ preventScroll: true });
    result.scrollIntoView?.({ block: 'start' });
  }

  input.addEventListener('change', () => chosen(input.files));
  $('pick').addEventListener('click', pickFile);
  $('paste').addEventListener('click', () => pasting());
  $('try').addEventListener('click', ({ target: { dataset } }) => {
    const [name, url] = JSON.parse(dataset.files)[0];
    add({ name, sample: true, load: () => fetch(url).then(x => (x.ok ? x.arrayBuffer() : undefined)) });
  });
  dropping(drop, (_, list) => chosen(list));
  drop.prepend(moveOut());
  drop.classList.add('ready');
}
