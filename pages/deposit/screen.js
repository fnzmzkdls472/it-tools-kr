// 통장 파일과 명단을 넣고, 누가 냈는지 보고, 모르는 입금을 골라 주고, 결과를 받는 화면. 파일에서 온 글은 모두 글자로만 넣는다
import { HANDED } from '../ask/rules.js';
import { dropping } from '../check/drop.js';
import { korean, today } from '../phone/core/day.js';
import { eul } from '../phone/core/josa.js';
import { copy, fileName } from '../phone/core/send.js';
import { button, h } from '../phone/core/ui.js';
import { letter } from '../phone/core/xlsx.js';
import { digits } from '../phone/core/phone.js';
import { fileOf, take } from '../rescue/shown.js';
import { isMobileish } from '../ship/people.js';
import { PICK as BANK, bankOf } from './bank.js';
import { halves, isEdited, reckon, roleOf } from './desk.js';
import { PICK as LIST, MOST, dueOf, listOf } from './list.js';
import { one as spotOf } from './match.js';
import { plain, tidy } from './names.js';
import { book } from './out.js';
import { rowsOf } from './paste.js';
import { hire } from './run.js';
import { HOWS, ROLES, WHYS, asking, calling, closed, comma, counting, dayWord, monthWord, monthly, short, title } from './words.js';

const FEW = 6; // 물을 것과 이름은 이만큼만 먼저 편다
const MANY = 300; // 접어 둔 목록에 보일 줄
const LONG = 200; // 명단이 이보다 길면 고르는 칸을 미리 채워 두지 않는다
const CHECK = ['won', 'level', 'cut', 'phone', 'month', 'purpose', 'early']; // 저절로 이었지만 한 번 볼 것
const EASY = ['slip', 'like', 'calls', 'cut', 'phone', 'part', 'door']; // 한 사람만 그럴듯하면 한꺼번에 맞다고 할 수 있는 것
const NEARLY = ['slip', 'like', 'calls']; // 이름이 비슷한 분 뒤에 금액만 맞는 분도 함께 보이는 물음
const OTHER = ['month', 'purpose', 'early']; // 이름은 맞지만 이번에 받을 돈이 아닐 수 있는 것
const STARTS = [1, 15, 16, 20, 21, 25, 26, 28]; // 한 달을 며칠부터 셀지
const EARLY = 21; // 앞 달 끝에 미리 받는 곳에 권하는 날
const TYPED = '적어 넣은 명단';
const PASTED = '붙여 넣은 통장';
const $ = id => document.getElementById(id);
const option = (value, words, now) => h('option', { value, selected: value === now }, words);
const isLocked = x => ['password', 'wrong'].includes(x.info?.shut);
const cut = (text, n = 28) => text.length > n ? `${text.slice(0, n - 1)}…` : text;
const byTouch = () => matchMedia('(hover: none)').matches;
const listing = (list, rest, most = 5) => `${list.slice(0, most).join(', ')}${list.length > most ? `, 그 밖에 ${rest(comma(list.length - most))}` : ''}`; // 앞의 몇만 적는다
const passed = (list, most = 3) => `이름으로 읽지 않은 줄: ${listing(list.map(x => `‘${cut(x, most > 3 ? 60 : 20)}’`), n => `${n}줄`, most)}`;

export function start(code) {
  const [drop, input, said, result] = ['drop', 'file', 'said', 'result'].map($);
  const area = h('textarea.sr', { 'hidden': true, 'tabIndex': -1, 'aria-label': '복사할 글' });
  document.body.append(area);
  let seen; // 지금 화면에 보이는 것
  let [files, count] = [[], 0]; // { id, name, bytes, worker, info, sheets, sheet, role, half, picks, open, all, sample, typed }
  let [answers, span, each, due, more] = [{}, undefined, undefined, 0, new Set()];
  let [begin, adds] = [1, undefined]; // 한 달을 며칠부터 세는지, 이름이 같은 줄을 더할지(정하지 않으면 알아서)
  let past = []; // 고르기 전의 것들. 잘못 눌렀을 때 하나씩 되돌린다
  let drafts = {}; // 적다 만 명단
  const words = new Set(); // 이 화면에서 맞았던 비밀번호

  // 버릇대로 두 번 톡톡 누르면 둘째 누름이 그 자리에 올라온 다른 단추에 닿는다. 다시 그리자마자 같은 자리를 또 누른 것은 없던 일로 한다
  let [turned, last] = [false, { at: 0, x: 0, y: 0 }];
  addEventListener('click', (event) => {
    const { timeStamp: at, clientX: x, clientY: y, detail } = event;
    if (detail && turned && at - last.at < 500 && Math.hypot(x - last.x, y - last.y) < 40) { // 자판이나 코드로 누른 것은 detail 이 0 이다
      event.preventDefault();
      event.stopPropagation();
    }
    else if (detail) {
      last = { at, x, y };
      turned = false;
    }
  }, true);
  // 사파리는 단추를 눌러도 초점을 주지 않는다. 초점이 없으면 다시 그릴 때 보던 자리를 잃는다
  result.addEventListener('click', event => event.target.closest('button')?.focus({ preventScroll: true }), true);
  result.addEventListener('change', event => event.target.matches('select') && event.target.focus({ preventScroll: true }), true);

  const say = (text, bad = false) => {
    said.replaceChildren(...[text].flat());
    said.classList.toggle('bad', bad);
  };
  const sample = () => files.some(x => x.sample);
  const pickFile = () => {
    input.value = '';
    input.click();
  };
  const opened = () => files.filter(x => x.sheets);
  const work = () => reckon({ files: opened(), answers, span, start: begin, monthly: each, due, sum: adds });

  // ---- 만들어서 받기. 컴퓨터에서는 바로 내려받고, 휴대폰에서는 보낼지 저장할지 고른다
  async function make(spot) {
    spot.replaceChildren(h('p.v-say', { role: 'status' }, '만들고 있습니다'));
    try {
      const now = work();
      const file = fileOf({ name: fileName(`입금 확인 ${now.span.length === 1 ? `${now.span[0].slice(0, 4)}년 ${monthWord(now.span[0], now.span[0])}` : korean(today())}.xlsx`), parts: await book(now) });
      spot.replaceChildren(h('p.v-small.s-made', file.name), ...take(file, !byTouch()).filter(Boolean));
    }
    catch {
      spot.replaceChildren(h('p.v-say.s-bad', { role: 'status' }, '만들지 못했습니다. 파일을 다시 넣고 해 보세요.'));
    }
  }
  function copier(words_, make_, key) {
    const hint = h('span.v-say', { role: 'status' });
    return h('p.d-copy', button('button.s-link', words_, async () => {
      hint.textContent = await copy(make_(), area) ? '복사했습니다.' : '복사하지 못했습니다.';
    }, { 'data-key': key }), hint);
  }

  // ---- 넣은 파일들
  const outButton = one => button('button.s-link', '빼기', () => {
    files = files.filter(x => x !== one); // 읽던 것은 다 읽고 스스로 멈춘다. 여기서 멈추면 기다리던 일이 끝나지 않는다
    say('');
    files.length ? draw().scrollIntoView({ block: 'center' }) : reset();
  }, { 'aria-label': `${one.name} 빼기`, 'data-key': `out${one.id}` });
  function lockedRow(one) {
    const box = h('input.s-text', { 'type': 'text', 'autocomplete': 'off', 'autocapitalize': 'off', 'spellcheck': false, 'aria-label': `${one.name} 비밀번호`, 'data-key': `word${one.id}` });
    const open = async (event) => {
      event.preventDefault();
      if (!box.value) {
        return;
      }
      Object.assign(event.target.querySelector('button'), { disabled: true, textContent: '여는 중' }); // 잠긴 파일을 여는 데는 1초쯤 걸린다
      await read(one, [box.value]);
      if (!files.includes(one)) { // 여는 동안에 뺐다
        return;
      }
      if (isLocked(one)) {
        draw(`word${one.id}`);
        return;
      }
      after(ready([one, ...await others()]));
    };
    return h('li', h('div.s-row', h('b.s-name', short(one.name)), outButton(one)),
      h('form.s-lock', { onsubmit: open }, h('label', h('span', one.info.shut === 'wrong' ? '비밀번호가 맞지 않습니다. 다시 적어 주세요.' : '비밀번호가 걸린 파일입니다. 파일을 열 때 쓰는 비밀번호를 적어 주세요. 은행에서 받은 파일이면 은행이 알려 준 것입니다. 이 화면 안에서만 쓰고 남기지 않습니다.'), box), h('button.btn', { type: 'submit' }, '열기')));
  }
  // 어느 칸을 읽었는지. 틀렸으면 여기서 바꾼다
  function columns(one, role, { sheet, table }) {
    const heads = Array.from({ length: Math.max(0, ...sheet.rows.slice(0, 60).map(x => x.length)) }, (_, i) => [String(i), cut(`${letter(i)} ${table?.columns[i]?.name || '(이름 없는 칸)'}`)]);
    const body = sheet.rows.slice((table?.head ?? -1) + 1);
    const set = (what, to) => {
      const picks = { ...one.picks[role] };
      to === '' ? picks[what] = -1 : to === '+' ? delete picks[what] : picks[what] = Number(to);
      one.picks = { ...one.picks, [role]: picks };
      const head = table?.head ?? -1;
      one.titles = { ...one.titles, [role]: { ...one.titles?.[role], [what]: to === '' ? '' : [head, head - 1].map(r => tidy(sheet.rows[r]?.[Number(to)])).find(Boolean) ?? '' } }; // 고쳐서 다시 넣은 파일에서도 같은 칸을 찾게
      draw();
    };
    const adding = role === 'list' && table?.plus.length > 1; // 여러 칸을 더해 보고 있다. 한 칸으로 바꿨다가 되돌릴 수도 있게 적어 둔다
    one.plus = adding ? table.plus.join(' + ') : 'due' in (one.picks.list ?? {}) ? one.plus : undefined;
    return h('div.s-fields', h('p.v-small', '파일의 어느 칸을 읽었는지입니다. 틀린 것만 바꿔 주세요.'),
      h('table.s-table', h('thead', h('tr', ...['찾는 것', '파일의 칸', '첫 줄에 든 것'].map(x => h('th', { scope: 'col' }, x)))), h('tbody', ...Object.entries(role === 'bank' ? BANK : LIST).map(([what, name]) => {
        const at = table?.columns.find(x => x.what === what || (what === 'in' && x.what === 'won'))?.i;
        const both = what === 'due' && role === 'list' && one.plus;
        const value = both && adding ? `${comma(table.people[0]?.due ?? 0)}` : at === undefined ? '' : body.map(x => tidy(x[at])).find(Boolean);
        return h('tr', h('th', { scope: 'row' }, name), h('td', h('select', { 'aria-label': `${name} 칸`, 'data-key': `field${one.id}${what}`, 'onchange': event => set(what, event.target.value) }, both && option('+', cut(both), adding ? '+' : undefined), option('', '없음', at === undefined ? '' : undefined), ...heads.map(([i, x]) => option(i, x, both && adding ? undefined : String(at))))), h('td', cut(value ?? '', 24)));
      }))));
  }
  // 명단을 어떻게 읽었는지. 달리 아셨으면 그 자리에서 바꾼다
  const told = (words_, ...rest) => h('p.v-small', words_, ...rest);
  const swap = (key, words_, go) => button('button.s-link', words_, () => {
    go();
    draw();
  }, { 'data-key': key });
  function listNotes(one, tables) {
    const all = tables.map(x => x.table);
    const people = all.flatMap(x => x.people);
    const sum = key => all.reduce((n, x) => n + (x[key] ?? 0), 0);
    const names = list => listing(list, n => `이름 ${n}개`, 3);
    const [rest, key] = [one.typed ? one.sheets[0].rest ?? [] : [], `rest${one.id}`];
    const times = new Map();
    people.forEach(x => times.set(plain(x.name), (times.get(plain(x.name)) ?? 0) + 1));
    const [joined, twins] = [people.filter(x => x.lines > 1), Array.from(times).filter(x => x[1] > 1)];
    const [plus, less, tens, basis] = ['plus', 'less', 'tens', 'basis'].map(key => all.find(x => x[key]?.length || x[key] === true));
    const away = all.flatMap(x => x.away);
    return [
      rest.length > 0 && told(`${passed(rest, more.has(key) ? rest.length : 3)} `, rest.length > 3 && !more.has(key) && swap(key, '모두 보기', () => more.add(key))),
      sum('hidden') > 0 && all.some(x => x.all) ? told(`엑셀에서 숨기거나 거른 ${comma(sum('hidden'))}줄도 함께 보았습니다. `, swap(`all${one.id}`, '빼고 보기', () => (one.all = false))) : sum('hidden') > 0 && told(`엑셀에서 숨기거나 거른 ${comma(sum('hidden'))}줄은 뺐습니다. `, swap(`all${one.id}`, '함께 보기', () => (one.all = true))),
      away.length > 0 && told(`쉬거나 그만둔 것, 취소한 것으로 적힌 ${comma(away.length)}줄은 뺐습니다: ${listing(away.map(x => x.name), n => `${n}줄`)}`),
      plus && told(`${plus.basis ? `‘${plus.basis}’ 칸의 ` : ''}${eul(plus.plus.join(', '))} 더한 것을 받을 돈으로 보았습니다.`),
      !plus && basis && told(`받을 돈은 ‘${basis.basis}’ 칸에 적힌 금액으로 보았습니다.`),
      all.some(x => x.fee) && told('받을 돈은 달마다 적힌 금액을 보고 정했습니다.'),
      less && told(`받을 돈에서 ‘${less.less}’ 칸에 적힌 만큼 뺐습니다.`),
      tens && told(`금액이 작은 숫자로 적혀 있어서 만 원 단위로 보았습니다${tens.people.filter(x => x.due).slice(0, 1).map(x => `(${x.name} ${comma(x.due)}원)`).join('')}.`),
      joined.length > 0 && told(`이름이 같은 줄은 더해서 보았습니다: ${names(joined.map(x => `${x.name} ${x.lines}줄`))}. `, swap(`sum${one.id}`, '따로 보기', () => (adds = false))),
      !joined.length && twins.length > 0 && told(`이름이 같은 줄이 있어 다른 분으로 보았습니다: ${names(twins.map(([name, n]) => `${name} ${n}줄`))}. `, swap(`sum${one.id}`, '한 분으로 더하기', () => (adds = true))),
      sum('cut') > 0 && h('p.s-bad', `명단은 ${comma(MOST)}줄까지만 읽습니다. 뒤의 ${comma(sum('cut'))}줄은 읽지 않았습니다. 나누어 넣어 주세요.`),
    ];
  }
  function fileRow(one, now) {
    if (!one.info) {
      return h('li', h('div.s-row', h('b.s-name', short(one.name)), h('span.s-count', '읽고 있습니다')));
    }
    if (isLocked(one)) {
      return lockedRow(one);
    }
    if (one.info.shut) {
      return h('li', h('div.s-row', h('b.s-name', short(one.name)), outButton(one)), h('p.s-bad', closed(one.info.shut)));
    }
    const role = roleOf(one);
    const tables = [...now.banks, ...now.lists].find(x => x.file === one)?.tables ?? [];
    const kind = h('select', {
      'aria-label': `${one.name} 파일의 종류`,
      'data-key': `role${one.id}`,
      'onchange': (event) => {
        one.role = event.target.value;
        draw();
      },
    }, ...ROLES.map(([key, name]) => option(key, name, role)));
    const n = tables.reduce((all, { table }) => all + (role === 'bank' ? table.lines.length : table.people.length), 0);
    const lent = now.lent.find(x => x.file === one);
    const sheets = one.sheets.map((x, i) => [x, i]).filter(([x]) => !/hidden/i.test(x.state ?? ''));
    const used = tables.map(x => x.i);
    const pages = role !== 'none' && sheets.length > 1 && h('label.s-sheet', h('span', '읽은 시트'), h('select', {
      'data-key': `sheet${one.id}`,
      'onchange': (event) => {
        one.sheet = event.target.value === '' ? undefined : Number(event.target.value);
        draw();
      },
    }, option('', used.length > 1 || !Number.isInteger(one.sheet) ? `알아서 고르기 (${used.map(i => cut(one.sheets[i].name, 14)).join(', ') || '없음'})` : '알아서 고르기', Number.isInteger(one.sheet) ? undefined : ''), ...sheets.map(([x, i]) => option(String(i), cut(x.name), String(one.sheet)))));
    const shows = role !== 'none' && !one.typed;
    const nameless = role === 'bank' && n > 0 && !tables.some(x => x.table.columns.some(y => y.what === 'name'));
    one.open ??= nameless || undefined; // 고르고 나서도 접히지 않게 펴 두었다고 적는다
    const open = one.open ?? !n;
    return h('li', h('div.s-row', h('b.s-name', short(one.name)), !one.typed && kind, role !== 'none' && h('span.s-count', role === 'bank' ? `들어온 돈 ${comma(n)}건` : `${comma(n)}줄`),
      one.typed && button('button.s-link', '고치기', () => {
        drafts = { ...drafts, [role]: one.text };
        more.add(`type${role}`);
        draw(`typed${role}`);
      }, { 'data-key': `edit${one.id}` }),
      shows && button('button.s-link', open ? '칸 접기' : '읽은 칸 보기', () => {
        one.open = !open;
        draw();
      }, { 'aria-expanded': String(open), 'data-key': `open${one.id}` }), outButton(one)),
    pages, one.info.locked && told('비밀번호를 풀고 읽었습니다.'),
    one.half === 'bank' && told('한 파일에 통장과 명단이 함께 있어서 두 줄로 나누어 읽었습니다.'),
    one.took && one.half !== 'list' && told('이름이 같은 앞의 파일은 빼고 이것으로 바꾸었습니다. 서로 다른 파일이면 둘을 한꺼번에 골라 넣어 주세요.'),
    ...role === 'list' && !lent ? listNotes(one, tables) : [],
    lent && h('p.v-small', lent.ours ? `지난번에 여기서 받은 파일입니다. 입금자 이름만 빌려 썼습니다.${lent.left.length ? ` 이 파일에만 있는 ${comma(lent.left.length)}명은 맞춰 보지 않았습니다: ${listing(lent.left, n => `${n}명`)}. 이분들도 보시려면 새로 오신 분을 이 파일 맨 아래에 적고, 명단으로는 이 파일만 넣어 주세요.` : ''}` : `다른 명단과 이름이 겹쳐서 쓰지 않았습니다. ${now.banks.length ? '' : '이 파일이 통장이면 위에서 ‘통장 입금내역’으로 바꾸세요. '}이 명단을 쓰시려면 다른 명단을 ‘쓰지 않기’로 바꾸세요.`),
    role !== 'none' && !n && h('p.s-bad', !tables.length ? '어느 칸에 무엇이 들었는지 알아보지 못했습니다. 아래에서 골라 주세요.' : role === 'bank' ? '들어온 돈이 한 건도 없는 파일입니다. 기간이나 계좌를 다시 보고 받아 주세요.' : '받을 분이 한 분도 남지 않은 명단입니다.'),
    shows && open && columnsPart(one, role, tables));
  }
  function columnsPart(one, role, tables) {
    if (tables.length) {
      return columns(one, role, tables[0]);
    }
    // 하나도 못 알아본 파일. 첫 시트의 칸을 그대로 보이고 고르게 한다
    const sheet = one.sheets[one.sheet ?? 0];
    const wide = Math.max(1, ...sheet.rows.slice(0, 60).map(x => x.length));
    const pickOf = role === 'bank' ? BANK : LIST;
    const list = Array.from({ length: wide }, (_, i) => [String(i), cut(`${letter(i)} ${sheet.rows.slice(0, 40).map(x => tidy(x[i])).find(Boolean) ?? ''}`)]);
    return h('div.s-fields', ...Object.entries(pickOf).map(([what, name]) => h('label.s-sheet', h('span', name), h('select', {
      'data-key': `field${one.id}${what}`,
      'onchange': (event) => {
        const picks = { ...one.picks[role], [what]: event.target.value === '' ? -1 : Number(event.target.value) };
        one.picks = { ...one.picks, [role]: picks };
        one.titles = { ...one.titles, [role]: { ...one.titles?.[role], [what]: '' } };
        one.role = role;
        draw();
      },
    }, option('', '고르기', ''), ...list.map(([i, x]) => option(i, x, String(one.picks[role]?.[what])))))));
  }

  // ---- 명단이나 통장 표를 적거나 붙여 넣는 칸
  function typeBox(kind) {
    const list = kind === 'list';
    const hint = h('p.v-small', { role: 'status' });
    const box = h('textarea.s-text.d-text', {
      'rows': 6,
      'autocomplete': 'off',
      'autocapitalize': 'off',
      'spellcheck': false,
      'aria-label': list ? '명단 적기' : '통장 표 붙여 넣기',
      'placeholder': list ? '김보기 50,000\n이하늘 50,000\n박구름 30,000' : '',
      'data-key': `typed${kind}`,
      'value': drafts[kind] ?? '',
      'oninput': () => {
        drafts = { ...drafts, [kind]: box.value };
        tell();
      },
    });
    function tell() {
      const sheet = list ? rowsOf(box.value, kind) : undefined;
      const n = sheet ? listOf(sheet)?.people.length ?? 0 : 0;
      hint.textContent = !box.value.trim() ? '' : list && n > 0 ? `${comma(n)}줄을 읽었습니다. ${sheet.rest.length ? passed(sheet.rest) : ''}`.trim() : list ? '이름을 찾지 못했습니다. 한 줄에 한 분씩 적어 주세요.' : '';
    }
    tell();
    const use = (event) => {
      event.preventDefault();
      const text = box.value;
      const sheet = rowsOf(text, kind);
      if (!text.trim() || !sheet.rows.length) {
        hint.textContent = list ? '이름을 한 줄에 한 분씩 적어 주세요.' : '표를 붙여 넣어 주세요.';
        box.focus();
        return;
      }
      if (!list && !bankOf(sheet, { loose: true })?.lines.length) { // 읽지 못한 글로 '들어온 돈이 없습니다' 라고 하지 않는다
        hint.textContent = '들어온 돈을 찾지 못했습니다. 은행 화면의 표를 제목 줄부터 잔액까지 통째로 복사해서 붙여 넣거나, 엑셀 파일을 넣어 주세요.';
        box.focus();
        return;
      }
      const old = files.find(x => x.typed === kind);
      count += 1;
      const one = { id: old?.id ?? count, name: list ? TYPED : PASTED, info: { type: 'text', sheets: [sheet] }, sheets: [sheet], picks: {}, role: kind, typed: kind, text };
      if (sample()) {
        reset();
      }
      files = [...files.filter(x => x !== old), one];
      due = sheet.fee && (sheet.fee !== old?.sheets[0].fee || !due) ? sheet.fee : due; // 글 위에 한 번만 적은 낼 돈. 그대로면 화면에서 바꾼 금액을 둔다
      more.delete(`type${kind}`);
      after([one]);
    };
    return h('form.d-type', { onsubmit: use },
      h('label', h('span', list ? '한 줄에 한 분씩, 이름과 받을 금액을 적거나 붙여 넣으세요. 모두 같은 금액이면 이름만 적어도 됩니다.' : '은행 화면의 거래내역 표를 날짜부터 잔액까지 긁어서 붙여 넣으세요.'), box), hint, h('button.btn.line', { 'type': 'submit', 'data-key': `use${kind}` }, list ? '이 명단으로 맞춰 보기' : '이 내역으로 맞춰 보기'));
  }
  // 하나만 넣었을 때 나머지를 달라고 한다
  function wants(kind) {
    const list = kind === 'list';
    return [
      h('p.v-text', list ? '회원 명단, 수강료 장부, 주문 목록, 세금계산서 목록처럼 이름과 받을 금액이 적힌 엑셀이면 됩니다.' : '인터넷뱅킹이나 은행 앱에서 받은 거래내역 엑셀을 넣으세요. 비밀번호가 걸려 있어도 됩니다.'),
      !list && h('p.v-text', '통장을 이미 넣으셨으면, 아래 ‘넣은 파일’에서 그 파일의 종류를 ‘통장 입금내역’으로 바꾸세요.'),
      h('div.go', button('button.btn', list ? '명단 파일 고르기' : '통장 파일 고르기', pickFile, { 'data-key': `pick${kind}` })),
      h('h3', list ? '파일이 없으면 여기에 적으세요' : '파일로 받기 어려우면 표를 붙여 넣으세요'),
      typeBox(kind),
    ];
  }

  // ---- 볼 기간과 받을 돈
  function periodPart(now) {
    const { months, span: now_, monthly: on, shown, until, nodue, firms, twice, unnamed, young, early, people } = now;
    const { many } = counting(firms);
    const flip = key => () => {
      const next = now.split ? [key] : now_.includes(key) ? now_.filter(x => x !== key) : [...now_, key].sort();
      if (next.length) {
        span = next;
        draw();
      }
    };
    const last = months.length > 0 && now_.includes(months[months.length - 1].key);
    const whole = now_.length === months.length;
    const far = now_.length && (x => (Number(x.slice(0, 4)) - Number(now_[0].slice(0, 4))) * 12 + Number(x.slice(5)) - Number(now_[0].slice(5)))(now_[now_.length - 1]); // 처음 달에서 마지막 달까지
    const from = (n) => {
      begin = n;
      span = undefined; // 달이 바뀌는 날이 달라졌으니 볼 달을 다시 정한다
      more.add('cycle');
    };
    const newest = months.filter(x => x.count).pop()?.key; // 이 달과 해가 다른 달에만 해를 적는다
    const hint = begin === 1 && early > 1;
    const box = h('input.s-text.d-won', { 'type': 'text', 'inputMode': 'numeric', 'autocomplete': 'off', 'value': due ? comma(due) : '', 'placeholder': '50,000', 'data-key': 'due' });
    const unread = h('p.v-small', { role: 'status' });
    return [
      months.length > 1 && h('div.d-months', { 'role': 'group', 'aria-label': '볼 달' }, h('span', '볼 달'), ...months.map(x => button('button.d-chip', monthWord(x.key, newest), flip(x.key), { 'aria-pressed': String(now_.includes(x.key)), 'data-key': `month${x.key}` })),
        months.length > 2 && !now.split && button('button.d-chip', '모두', () => {
          span = whole ? undefined : months.map(x => x.key);
          draw();
        }, { 'aria-pressed': String(whole), 'data-key': 'monthall' })),
      now.split && months.length > 1 && told('명단이 달마다 나뉘어 있어서 한 달씩 봅니다.'),
      now_.length > 1 && h('label.s-sheet', h('span', '명단의 금액은'), h('select', {
        'data-key': 'each',
        'onchange': (event) => {
          each = event.target.value === 'each';
          draw();
        },
      }, option('each', `다달이 내는 돈 (${now_.length}달 치를 받을 돈으로 봅니다)`, on ? 'each' : 'once'), option('once', '한 번 내는 돈', on ? 'each' : 'once'))),
      shown.from && h('p.v-text', `${far >= now_.length ? `${now_.map(x => monthWord(x, newest)).join(', ')}에` : `${dayWord(shown.from, shown.until)}부터 ${dayWord(shown.until, shown.from)}까지`} 들어온 돈으로 보았습니다.${last && shown.until === until ? ` ${far >= now_.length ? dayWord(until) : '그'} 뒤에 들어온 돈은 여기에 없습니다.` : ''}`),
      ...now_.length === 1 ? now.banks.map(x => ({ name: x.file.name, end: x.tables.map(y => y.table.until).sort().pop() ?? '' })).filter(x => x.end >= shown.from && x.end < shown.until).map(x => told(`그 가운데 ‘${cut(x.name)}’에는 ${dayWord(x.end, shown.until)}까지만 있습니다.`)) : [], // 통장마다 끝나는 날이 다르다
      young && told(`${monthWord(young.key, newest)}은 ${dayWord(until)}까지 ${comma(young.count)}건뿐이라 빼고 보았습니다. 위에서 누르면 함께 봅니다.`),
      hint && h('p.v-text', `아직 찾지 못했지만 바로 앞 달 끝에 받을 만큼 보내신 ${counting(firms).one}이 ${many(early)} 있습니다. 다음 달 것을 미리 받으시면 한 달을 앞 달 ${EARLY}일부터 세어 보세요. `, swap('early', `앞 달 ${EARLY}일부터 세기`, () => from(EARLY))),
      months.length > 0 && (more.has('cycle')
        ? h('label.s-sheet', h('span', '한 달은'), h('select', {
          'data-key': 'begin',
          'onchange': (event) => {
            from(Number(event.target.value));
            draw();
          },
        }, ...STARTS.map(n => option(String(n), n > 1 ? `앞 달 ${n}일부터 이달 ${n - 1}일까지` : '1일부터 말일까지', String(begin)))))
        : !hint && button('button.s-link', '한 달을 1일부터 세지 않으시면', () => {
            more.add('cycle');
            draw('begin');
          }, { 'data-key': 'cycle' })),
      twice > 0 && h('p.v-small', `두 파일에 똑같이 있는 입금 ${comma(twice)}건은 한 번만 세었습니다.`),
      unnamed && h('p.s-bad', '통장 파일에서 보낸 분의 이름이 적힌 칸을 찾지 못했습니다. 아래 ‘넣은 파일’에서 ‘보낸 분’ 칸을 골라 주세요. 그런 칸이 없으면 보낸 분까지 나오는 거래내역으로 다시 받아 주세요.'),
      nodue > 0 && h('form.d-due', {
        onsubmit: (event) => {
          event.preventDefault();
          const won = dueOf(box.value);
          if (!(won > 0) && /[^0\s]/.test(box.value)) { // 읽지 못했으면 적은 것을 지우지 않고 말해 준다
            unread.textContent = '금액을 읽지 못했습니다. 50,000처럼 숫자로 적어 주세요.';
            box.focus();
            return;
          }
          due = won;
          draw('due');
        },
      }, h('label', h('span', due ? '한 분이 낼 돈' : `받을 금액이 적히지 않은 ${counting(firms).one}이 ${many(nodue)} 있습니다. 한 ${counting(firms).one}이 낼 돈을 적으면 덜 내고 더 낸 것까지 봅니다.`), h('span.d-in', box, '원')), h('button.btn.line', { type: 'submit' }, '적용'), unread),
      people.some(x => x.lent) && told(`금액이 없는 ${counting(firms).one}은 ${comma(due)}원으로 보았습니다.${people.some(x => x.times > 1) ? ' 수량이나 인원이 적혀 있으면 그만큼 곱했습니다.' : ''} `, swap('due', '금액 바꾸기', () => (due = 0))),
    ];
  }
  function sumsPart(now) {
    const { sums, deposits, links, firms } = now;
    const { one, many } = counting(firms);
    const got = links.reduce((n, x) => n + x.who.reduce((m, y) => m + y.won, 0), 0);
    const all = deposits.reduce((n, x) => n + x.won, 0);
    const tell = state => sums.filter(x => x.state === state).length;
    const owes = state => sums.filter(x => x.state === state).reduce((n, x) => n + Math.max(0, x.want - x.got), 0);
    const [whole, part] = ['none', 'short'].map(owes);
    return h('dl.d-sums',
      h('div', h('dt', '명단에서 찾은 돈'), h('dd', `${comma(got)}원`), h('dd', `들어온 돈 모두 ${comma(all)}원`)),
      h('div', h('dt', `아직 찾지 못한 ${one}`), h('dd', many(tell('none'))), whole + part > 0 && h('dd', `${!part ? '받을 돈' : whole ? '덜 들어온 것까지' : '덜 들어온 돈'} ${comma(whole + part)}원`)),
      sums.some(x => x.want > 0) && h('div', h('dt', '금액이 다른 것'), h('dd', many(tell('short') + tell('over'))), h('dd', `덜 들어온 ${one} ${many(tell('short'))}, 더 들어온 ${one} ${many(tell('over'))}`)));
  }

  // ---- 누구의 것인지 묻기
  const nameOf = (now, p) => now.people[p].label;
  const choose = (more_) => {
    past.push(answers);
    answers = { ...answers, ...Object.fromEntries(Object.entries(more_).map(([key, x]) => [key, { ...x, from: seen.people }])) };
    draw();
  };
  const answer = (key, who, rest = {}) => choose({ [key]: { who, ...rest } });
  function askPart(now, ask, order) {
    const { deposits, people, sums } = now;
    const { payer, list, who, sets, why, chosen, left } = ask;
    const lines = list.map(d => deposits[d]);
    const [one] = lines;
    const already = chosen.map(p => people[p].key);
    const pick = p => () => answer(payer, [...already, people[p].key]);
    const label = p => `${nameOf(now, p)}${people[p].due ? ` ${comma(people[p].due)}원` : ''}`;
    const name = chosen.map(p => calling(people[p].name)).join(', ');
    const word = counting(now.firms).one;
    const others = () => [[`아직 찾지 못한 ${word}`, ['none']], [`덜 들어온 ${word}`, ['short']], [`명단에 카드나 완납으로 적힌 ${word}`, ['told']], [`그 밖의 ${word}`, ['ok', 'in', 'over', 'free']]].flatMap(([head, states]) => {
      const some = order.filter(p => states.includes(sums[p].state) && !chosen.includes(p));
      return some.length ? [h('optgroup', { label: head }, ...some.map(p => option(String(p), label(p))))] : [];
    });
    let moved = 0;
    const select = h('select', {
      'aria-label': '명단에서 고르기',
      'data-key': `any${payer}`,
      'onkeydown': (event) => { // 윈도우에서는 닫힌 목록에서 화살표만 눌러도 값이 바뀐다. 옮기기만 하고 엔터로 정한다
        moved = event.key === 'Enter' ? 0 : performance.now();
        event.key === 'Enter' && select.value !== '' && pick(Number(select.value))();
      },
      'onchange': event => performance.now() - moved > 100 && event.target.value !== '' && pick(Number(event.target.value))(),
      'onblur': () => (select.value = ''),
    }, option('', '명단에서 고르기', ''));
    const fill = () => select.children.length < 2 && select.append(...others());
    people.length > LONG ? ['pointerdown', 'touchstart', 'mousedown', 'focus'].forEach(x => select.addEventListener(x, fill)) : fill(); // 이름이 수백이면 누를 때 채운다
    const memo = Array.from(new Set(lines.flatMap(x => x.more))).slice(0, 3).join(', ');
    const what = lines.length > 1
      ? `${lines.length}번에 나누어 들어왔습니다: ${lines.slice(0, 4).map(x => `${dayWord(x.day)} ${comma(x.won)}원`).join(', ')}${lines.length > 4 ? ' …' : ''}`
      : `${dayWord(one.day)}${one.time ? ` ${one.time}` : ''}`;
    const row = (words, side, go, key, look = '') => button(`button.s-pick.d-pick${look}`, [h('b', words), side && h('span', side)], go, { 'data-key': `ask${payer}${key}` });
    return h('fieldset.s-ask', h('legend', `${one.name || '이름 없음'} ${comma(lines.reduce((n, x) => n + x.won, 0))}원`),
      h('p', [what, memo].filter(Boolean).join(', ')),
      h('p', why === 'left' ? `${name} 몫을 빼면 ${comma(left)}원이 남습니다. 남은 돈은 누구 몫인가요?` : `${!one.name && ['won', 'sets', ''].includes(why) ? `보낸 분의 이름이 찍히지 않았습니다${who.length + sets.length ? '. 금액이 맞는 분을 보여 드립니다' : ''}` : WHYS[why]}.`),
      h('div', ...sets.map(set => row(set.map(p => (people.some((x, q) => q !== p && x.name === people[p].name) ? nameOf(now, p) : people[p].name)).join(', '), set.map(p => comma(people[p].due)).join(' + '), () => answer(payer, set.map(p => people[p].key)), set.join('+'))),
        ...who.map(p => row(nameOf(now, p), [people[p].due ? `${comma(people[p].due)}원` : '', sums[p].got ? `이미 ${comma(sums[p].got)}원 들어옴` : ''].filter(Boolean).join(', '), pick(p), p)),
        why === 'left' ? row(`모두 ${name} 것`, '', () => answer(payer, already, { done: true }), 'all', '.s-none') : row(OTHER.includes(why) ? '이번에 받을 돈이 아님' : why === 'refund' ? '돌려준 돈이라 세지 않음' : '명단에 없는 돈', '', () => answer(payer, [], { stranger: ['won', 'sets', ''].includes(why) }), 'none', '.s-none')),
      h('label.s-choose', h('span', why === 'left' ? '다른 분이면' : who.length + sets.length ? '여기에 없으면' : '누구의 것인지 알면'), select));
  }
  function asksPart(now) {
    const { asks, people, deposits } = now;
    const undo = past.length > 0 && h('p.d-undo', button('button.s-link', '방금 고른 것 되돌리기', () => {
      answers = past.pop();
      draw();
    }, { 'data-key': 'undo' }), past.length > 1 && button('button.s-link', '고른 것 모두 지우기', () => {
      [answers, past] = [{}, []];
      draw();
    }, { 'data-key': 'undoall' }));
    if (!asks.length) {
      return undo;
    }
    const order = people.map((_, p) => p).sort((a, b) => people[a].name.localeCompare(people[b].name, 'ko') || a - b);
    const rank = x => (x.why === 'again' ? 0 : x.why === 'left' ? 1 : x.who.length + x.sets.length ? 2 : 3); // 다시 고르겠다고 한 것부터
    const list = asks.slice().sort((a, b) => rank(a) - rank(b));
    const easy = asks.filter(x => EASY.includes(x.why) && !x.sets.length && (NEARLY.includes(x.why) ? x.close : x.all) === 1 && x.list.every(d => people[x.who[0]].due > 0 && deposits[d].won === people[x.who[0]].due));
    const all = more.has('asks');
    return h('div.s-asks', h('h3', { tabIndex: -1 }, `누구의 것인지 보아 주세요 (${comma(asks.length)}건)`),
      h('p.v-text', '이름만으로 알 수 없는 입금입니다. 고르시면 위의 숫자와 아래 목록에 바로 더합니다. 같은 이름으로 온 다른 입금도 함께 바뀝니다.'),
      easy.length > 1 && h('div.go', button('button.btn.line', `누구인지 거의 알 만한 ${comma(easy.length)}건, 한꺼번에 고르기`, () => {
        choose(Object.fromEntries(easy.map(x => [x.payer, { who: [people[x.who[0]].key] }])));
      }, { 'data-key': 'easy' })),
      ...list.slice(0, all ? list.length : FEW).map(x => askPart(now, x, order)),
      !all && list.length > FEW && button('button.s-link', `나머지 ${comma(list.length - FEW)}건 보기`, () => {
        more.add('asks');
        draw();
      }, { 'data-key': 'moreasks' }), undo);
  }

  // ---- 찾지 못한 분, 금액이 다른 분, 찾은 분
  const rowOf = (now, p, ...rest) => h('li', h('b', nameOf(now, p)), ...rest.filter(Boolean));
  function long(key, list, row, most = 40) {
    const all = more.has(key);
    return [h('ul.d-list', ...list.slice(0, all ? list.length : most).map(row)), !all && list.length > most && button('button.s-link', `나머지 ${comma(list.length - most)}줄 보기`, () => {
      more.add(key);
      draw();
    }, { 'data-key': `more${key}` })];
  }
  // 고른 달의 바로 앞이나 뒤에 들어온 돈. 이번 것을 미리 보내셨을 수 있다
  const nearOf = x => x.near.length > 0 && h('small', `${x.near.slice(0, 2).map(y => `${dayWord(y.day)} ${comma(y.won)}원`).join(', ')} 들어옴`);
  function nonePart(now) {
    const { sums, people, firms, shown } = now;
    const list = people.map((_, p) => p).filter(p => sums[p].state === 'none');
    if (!list.length) {
      return [];
    }
    const { one, many } = counting(firms);
    return [
      h('h3', `아직 찾지 못한 ${one} (${many(list.length)})`),
      h('p.v-text', list.some(p => sums[p].maybe) ? '통장에서 이름을 찾지 못한 것이지 안 보내셨다는 뜻은 아닙니다. 위의 모르는 입금 가운데 이분들 것이 있을 수 있습니다.' : '통장에서 이름을 찾지 못한 것이지 안 보내셨다는 뜻은 아닙니다. 다른 이름으로 보내셨을 수 있습니다.'),
      list.some(p => sums[p].near.length) && h('p.v-text', '고르신 기간의 바로 앞이나 뒤에 들어온 돈이 있으면 그 날짜를 옆에 적었습니다. 이번 것을 미리 보내셨는지 보세요.'),
      ...long('none', list, p => rowOf(now, p, sums[p].want > 0 && h('span', `${comma(sums[p].want)}원`), nearOf(sums[p]), people[p].note && h('small', cut(people[p].note, 24)),
        byTouch() && isMobileish(people[p].phone) && h('a.s-link', { href: `sms:${digits(people[p].phone)}?&body=${encodeURIComponent(asking(shown.until, people[p].name, sums[p].want))}` }, '문자 쓰기'))),
      h('div.d-copies', copier('이름만 복사', () => list.map(p => people[p].name).join(', '), 'names'), copier('여쭙는 글 복사', () => asking(shown.until), 'words'), h('a.s-link', { href: '/guide/unpaid-fee-message', target: '_blank', rel: 'noopener' }, '다른 문구 보기')),
      h('p.v-small', '보내기 전에 가게 이름과 무슨 돈인지, 받을 계좌를 적어 주세요. 이름은 단체방에 올리지 마시고 한 분씩 여쭈어 보세요.'),
    ];
  }
  function differPart(now, state, head) {
    const { sums, people, firms } = now;
    const list = people.map((_, p) => p).filter(p => sums[p].state === state);
    const { one, many } = counting(firms);
    return list.length ? [h('h3', `${head} ${one} (${many(list.length)})`), ...long(state, list, p => rowOf(now, p, h('span', `받을 돈 ${comma(sums[p].want)}원, 들어온 돈 ${comma(sums[p].got)}원`), h('small', `${comma(Math.abs(sums[p].got - sums[p].want))}원 ${state === 'short' ? '모자랍니다' : '더 들어왔습니다'}`), nearOf(sums[p])))] : [];
  }
  // 카드나 현금으로 내거나 이미 받은 것으로 명단에 적힌 분
  function toldPart(now) {
    const { sums, people, firms } = now;
    const list = people.map((_, p) => p).filter(p => sums[p].state === 'told');
    const { one, many } = counting(firms);
    return list.length ? [h('h3', `통장에 없어도 되는 ${one} (${many(list.length)})`), h('p.v-text', '명단에 카드, 현금, 완납처럼 적혀 있어서 찾지 못한 분과 따로 두었습니다.'), ...long('told', list, p => rowOf(now, p, sums[p].want > 0 && h('span', `${comma(sums[p].want)}원`), h('small', `명단에 ‘${cut(people[p].told, 16)}’`)), 12)] : [];
  }
  const whose = (now, d) => now.links[d].who.map(({ p, won }) => now.links[d].who.length > 1 ? `${now.people[p].name} ${comma(won)}원` : nameOf(now, p)).join(', ');
  const again = (now, d) => button('button.s-link', '바꾸기', () => answer(spotOf(now.deposits[d]), [], { again: true }), { 'data-key': `again${now.deposits[d].at}`, 'aria-label': `${now.deposits[d].name} ${comma(now.deposits[d].won)}원 바꾸기` });
  function checkPart(now) {
    const list = now.links.flatMap((x, d) => CHECK.includes(x.how) ? [d] : []);
    return list.length
      ? [
          h('h3', `한 번 보아 주세요 (${comma(list.length)}건)`), h('p.v-text', '저절로 이었지만 이름이 똑같지 않거나 다른 돈일 수 있는 것입니다.'),
          ...long('check', list, d => h('li', h('b', `${now.deposits[d].name} ${comma(now.deposits[d].won)}원`), h('span', `→ ${whose(now, d)}`), h('small', HOWS[now.links[d].how]), again(now, d)), 12),
        ]
      : [];
  }
  const foldRow = (now, d) => h('li', h('b', `${now.deposits[d].name || '이름 없음'} ${comma(now.deposits[d].won)}원`), h('span', now.links[d].who.length ? `→ ${whose(now, d)}` : HOWS[now.links[d].how]), h('small', dayWord(now.deposits[d].day)), again(now, d));
  function foldParts(now) {
    const { people, sums, deposits, firms } = now;
    const { one, many } = counting(firms);
    const found = people.map((_, p) => p).filter(p => sums[p].got > 0);
    const rest = n => n > MANY && h('p.v-small', `앞의 ${comma(MANY)}줄만 보입니다. 받는 파일에는 모두 들어 있습니다.`);
    return [
      found.length > 0 && h('details.s-more', { 'data-key': 'found' }, h('summary', `입금을 찾은 ${one} ${many(found.length)}`), h('ul.d-list', ...found.slice(0, MANY).map(p => rowOf(now, p, h('span', `${comma(sums[p].got)}원`), h('small', [sums[p].days.slice(0, 4).map(x => dayWord(x)).join(', ') + (sums[p].days.length > 4 ? ' …' : ''), sums[p].payers.filter(x => tidy(x) !== people[p].name).slice(0, 3).join(', ')].filter(Boolean).join(' · '))))), rest(found.length)),
      deposits.length > 0 && h('details.s-more', { 'data-key': 'all' }, h('summary', `통장에 들어온 돈 ${comma(deposits.length)}건`), h('p.v-small', '잘못 이은 것이 있으면 ‘바꾸기’를 누르고 위에서 다시 고르세요.'), h('ul.d-list', ...deposits.slice(0, MANY).map((_, d) => foldRow(now, d))), rest(deposits.length)),
    ];
  }

  // ---- 맨 아래
  function footPart(now) {
    const one = now.people.length > 0 && now.deposits.length > 0 && $('fix')?.content.cloneNode(true);
    one && one.querySelector('a.btn').addEventListener('click', () => {
      try {
        sample() || sessionStorage.setItem(HANDED, monthly(now));
      }
      catch {
        // 저장이 막힌 브라우저에서는 신청 칸이 빈 채로 열린다
      }
    });
    return [
      h('div.go.s-end', button('button.btn.line', '파일 더 넣기', pickFile, { 'data-key': 'add' }), button('button.btn.line', '모두 비우기', reset, { 'data-key': 'clear' })),
      h('p.v-small', '이름과 금액은 이 화면을 닫으면 사라집니다. 아무 데도 남기지 않습니다.'),
      one,
    ];
  }
  function body(now) {
    const typing = need => ['list', 'bank'].filter(x => x !== need && more.has(`type${x}`)).flatMap(x => [h('h3', x === 'list' ? TYPED : PASTED), typeBox(x)]);
    if (!now.banks.length || !now.people.length) {
      const need = !opened().length || files.some(isLocked) ? '' : now.banks.length && !now.people.length ? 'list' : now.people.length && !now.banks.length ? 'bank' : '';
      return [...need ? wants(need) : [], ...!now.people.length && !now.banks.length && opened().length && !files.some(isLocked) ? [h('p.v-text', '넣으신 것이 통장이나 명단이면, 아래 ‘넣은 파일’에서 ‘쓰지 않기’를 알맞은 것으로 바꾸고 칸을 골라 주세요.')] : [], ...typing(need)];
    }
    const spot = h('div.s-spot');
    return [
      ...periodPart(now),
      sumsPart(now),
      asksPart(now), ...nonePart(now), ...differPart(now, 'short', '덜 들어온'), ...differPart(now, 'over', '더 들어온'), ...toldPart(now), ...checkPart(now), ...foldParts(now),
      h('div.go.s-get', button('button.btn', '결과를 엑셀로 받기', () => make(spot), { 'data-key': 'get' })), spot,
      h('p.v-small', '받은 파일의 ‘입금자 이름’ 칸에는 명단에 있던 보호자·대표자 이름과, 이번에 다른 이름으로 보내신 분의 이름이 적혀 있습니다. 다음 달에 그 파일을 함께 넣으면 그 이름으로 온 돈은 다시 고르지 않으셔도 됩니다.'),
      ...typing(''),
    ];
  }

  // ---- 그리기. 누르던 자리와 펴 둔 것은 그대로 둔다
  function draw(to) {
    const at = document.activeElement?.closest?.('[data-key]')?.dataset.key;
    const was = at && document.activeElement.closest('[data-key]').getBoundingClientRect().top;
    turned = true;
    const open = new Set(Array.from(result.querySelectorAll('details[open][data-key]'), x => x.dataset.key));
    const now = seen = work();
    const head = h('h2', { tabIndex: -1 }, title({ ...now, waiting: files.some(isLocked) && !(now.banks.length && now.people.length) }));
    result.replaceChildren(h('div.wrap', head, ...body(now).filter(Boolean), h('h3', '넣은 파일'), h('ul.s-files', ...files.map(x => fileRow(x, now))), ...footPart(now).filter(Boolean)));
    result.querySelectorAll('details[data-key]').forEach((x) => {
      x.open = open.has(x.dataset.key);
    });
    result.hidden = false;
    const target = to ?? at;
    const find = key => Array.from(result.querySelectorAll('[data-key]')).find(x => x.dataset.key === key);
    const redo = String(target).startsWith('again'); // '바꾸기' 를 누르면 물음이 있는 곳으로 올라간다
    const next = /^(?:ask|any|easy|again)/.test(target) && result.querySelector('.s-asks h3'); // 고른 물음은 사라지므로 다음 물음으로
    const same = (target && !redo && find(target)) || next;
    (same || head).focus({ preventScroll: Boolean(at) && !to && !redo });
    same && same !== next && target === at && scrollBy({ top: same.getBoundingClientRect().top - was, behavior: 'instant' }); // 누른 것이 그 자리에 그대로 있게 한다
    return head;
  }
  // 파일을 읽은 다음. 비밀번호를 물어야 하면 그 칸으로, 아니면 결과의 맨 위로 간다
  function after(list) {
    list.some(x => x.sheets && roleOf(x) === 'bank') && (span = undefined); // 새 통장을 넣었으면 볼 달을 다시 정한다
    const [bad, locked] = [list.filter(x => x.info.shut && !isLocked(x)), files.find(isLocked)];
    const head = draw(locked && `word${locked.id}`);
    say(bad.length ? `${short(bad[0].name)}: ${closed(bad[0].info.shut)}` : locked ? '비밀번호가 걸린 파일이 있습니다. 아래에 비밀번호를 적어 주세요.' : '읽었습니다. 아래에 적었습니다.', bad.length > 0);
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
      worker.stop(); // 읽은 다음에는 할 일이 없다
      one.sheets = one.info.sheets;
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
  // 통장과 명단을 한 파일의 두 시트에 적어 두신 것은 두 줄로 나눈다
  function settle(list) {
    return list.flatMap((one) => {
      const both = (one.sheets && !one.role ? halves(one) : []).map((role, i) => ({ ...one, id: i ? count + 1 : one.id, role, half: role }));
      if (!both.length) {
        return [one];
      }
      count += 1;
      files = files.flatMap(x => (x === one ? both : [x]));
      return both;
    });
  }
  // 다 읽은 파일들. 앞에 넣은 것을 바꾸는 파일이면 앞의 것을 뺀다
  function ready(list) {
    const now = settle(list);
    now.forEach(x => replace(x, now));
    return now.filter(x => files.includes(x));
  }
  let turn = 0;
  // 읽던 것만 그만두고, 앞에 넣은 것과 고른 것은 그대로 둔다
  function stop(made) {
    const rest = files.filter(x => !made.includes(x));
    if (!rest.length) {
      reset();
      return;
    }
    made.off = true; // 함께 읽던 다른 파일까지 그만두지 않는다
    made.forEach(x => x.worker?.stop());
    files = rest;
    drop.classList.remove('busy');
    say('');
    draw();
  }
  function reset() {
    turn += 1;
    turned = true;
    files.forEach(x => x.worker?.stop());
    [files, answers, past, span, each, due, more, drafts, begin, adds] = [[], {}, [], undefined, undefined, 0, new Set(), {}, 1, undefined];
    words.clear();
    drop.classList.remove('busy');
    result.hidden = true;
    result.replaceChildren();
    say('');
    $('pick').focus();
  }
  // 고쳐서 다시 넣은 명단은 앞의 것을 바꾼다. 고른 것은 그대로 남는다. 통장은 기간이 다를 수 있어서, 똑같은 파일일 때만 바꾼다
  function replace(one, now) {
    const same = x => x.bytes.length === one.bytes.length && x.bytes.every((y, i) => y === one.bytes[i]);
    // 함께 넣은 것(now)끼리는 이름이 같아도 다른 명단일 수 있어서 똑같은 파일일 때만 하나로 본다
    const old = files.includes(one) && files.find(x => x !== one && x.name === one.name && x.half === one.half && x.bytes && x.sheets && one.sheets && (same(x) || (!now.includes(x) && (one.half || (roleOf(x) === 'list' && roleOf(one) === 'list') || (roleOf(x) === 'bank' && roleOf(one) === 'bank' && isEdited(x, one))))));
    if (old) {
      [one.id, one.picks, one.titles, one.role, one.all, one.sheet, one.took] = [old.id, old.picks, old.titles, old.role, old.all, same(old) ? old.sheet : undefined, same(old) ? old.took : true];
      files = files.filter(x => x !== old);
    }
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
    const [made, lost] = [[], []];
    say(['읽고 있습니다. ', button('button', '그만두기', () => stop(made))]);
    for (const { name, load: open, password } of list) {
      const got = await open().catch(() => undefined);
      if (mine !== turn || made.off) {
        return;
      }
      if (!got) { // 폴더를 함께 끌어다 놓기도 한다. 나머지는 읽는다
        lost.push(name);
        continue;
      }
      count += 1;
      const one = { id: count, name, bytes: new Uint8Array(got), picks: {}, sample: Boolean(trying), password };
      files = [...files, one];
      made.push(one);
    }
    await Promise.all(made.map(one => read(one, [one.password])));
    words.size && await others();
    if (mine !== turn || made.off) {
      return;
    }
    drop.classList.remove('busy');
    made.length && after(ready(made));
    if (lost.length) {
      say(`${lost.map(x => short(x)).join(', ')}: 파일을 읽지 못했습니다. 다시 골라 주세요.`, true);
      said.scrollIntoView({ block: 'center' });
    }
  }
  const chosen = list => add(Array.from(list, one => ({ name: one.name, load: () => new Response(one).arrayBuffer() })));

  input.addEventListener('change', () => chosen(input.files));
  $('pick').addEventListener('click', pickFile);
  $('try').addEventListener('click', async ({ target: { dataset } }) => {
    const list = JSON.parse(dataset.files).map(([name, url, password]) => ({ name, password, url }));
    const [mine, had] = [turn, count];
    const got = await Promise.all(list.map(x => fetch(x.url).then(y => y.ok ? y.arrayBuffer() : undefined, () => undefined)));
    if (mine !== turn || had !== count) { // 받는 동안에 내 파일을 넣으셨다
      return;
    }
    if (got.some(x => !x)) {
      say('본보기를 받지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요.', true);
      return;
    }
    add(list.map((x, i) => ({ ...x, load: async () => got[i] })), true);
  });
  dropping(drop, (_, all) => chosen(all));
  drop.classList.add('ready');
}
