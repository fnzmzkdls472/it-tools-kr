// 출퇴근 기록을 넣고, 이렇게 읽었다고 보이고, 규칙을 고르게 하고, 사람마다 센 시간을 주는 화면.
// 이름과 시각은 어디에도 남기지 않는다. 브라우저에 남기는 것은 세는 규칙뿐이다. 급여대장으로 넘길 때만 이름과 날마다의 시간을 이 창에 적어 둔다(pay.js)
import { HANDED } from '../ask/rules.js';
import { dropping } from '../check/drop.js';
import { rowsOf } from '../deposit/paste.js';
import { hire } from '../deposit/run.js';
import { today } from '../phone/core/day.js';
import { copy } from '../phone/core/send.js';
import { button, h } from '../phone/core/ui.js';
import { moveOut } from '../rescue/shown.js';
import { asksPart } from './asks.js';
import { basisPart, offPart, restPart } from './choose.js';
import { RULES } from './count.js';
import { guessRest, reckon } from './desk.js';
import { editsPart, givePart } from './give.js';
import { dropHand, payPart } from './pay.js';
import { readAll } from './read/read.js';
import { forget, load, save } from './store.js';
import { fixPart, jumpPart, peoplePart, topPart, troublePart } from './view.js';
import { closed, comma, monthly, noteText, short } from './words.js';

const PASTED = '붙여 넣은 기록';
const MOST = 12; // 함께 넣는 파일
const $ = id => document.getElementById(id);
const isLocked = x => ['password', 'wrong'].includes(x?.info?.shut);

export function start(code) {
  const [drop, input, said, result] = ['drop', 'file', 'said', 'result'].map($);
  const fresh = () => ({ files: [], book: null, answers: {}, edits: {}, pick: '', open: new Set(), more: new Set(), unfold: new Set(), hourly: new Set(), names: '', editing: '', guess: null, touched: false });
  let state = fresh();
  let rules = { ...RULES };
  let wrong = '';
  let turn = 0;
  let adding = false; // 새로 시작하지 않고 파일을 더하는 중
  let [turned, last] = [false, { at: 0, x: 0, y: 0 }]; // 마지막으로 누른 뒤에 화면이 바뀌었는지, 마지막으로 누른 때와 자리
  // 두 번 이어서 눌린 것이 그사이 바뀐 화면의 다른 단추를 누르지 않게 한다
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

  const say = (text, bad = false) => {
    said.replaceChildren(...[text].flat());
    said.classList.toggle('bad', bad);
    said.classList.remove('flash');
  };
  const pickFile = (more) => {
    adding = more;
    input.value = '';
    input.click();
  };

  const find = name => Array.from(result.querySelectorAll('[data-key]')).find(x => x.dataset.key === name);

  // ---- 바꾸고 다시 센다
  const read = () => {
    state.book = readAll(state.files.map(({ name, sheets }) => ({ name, sheets })), { today: today(), answers: state.answers });
  };
  function change(patch) {
    state = { ...state, ...patch };
    draw();
  }
  const flip = (set, key) => new Set(set.has(key) ? Array.from(set).filter(x => x !== key) : [...set, key]);
  function context() {
    const { book, answers, edits, pick, open, more, unfold, hourly, names, editing, guess, touched } = state;
    const has = book.people.some(x => x.days.some(y => y.break !== null || y.rest.length));
    return {
      book,
      answers,
      edits,
      pick,
      open,
      more,
      unfold,
      hourly,
      names,
      editing,
      guess,
      touched,
      rules,
      has,
      copy,
      sample: Boolean(state.files[0]?.sample),
      free: result.dataset.free,
      now: reckon({ book, rules, edits, pick }),
      set(patch) {
        rules = { ...rules, ...patch };
        save(rules);
        change({ touched: true });
      },
      answer(key, value) {
        state.answers = { ...state.answers, [key]: value };
        read();
        draw();
      },
      edit(key, date, one) {
        const mine = { ...edits[key] };
        if (one) {
          mine[date] = one;
        }
        else {
          delete mine[date];
        }
        change({ edits: { ...edits, [key]: mine }, editing: '' });
      },
      span: value => change({ pick: value }),
      toggle: key => change({ open: flip(open, key), editing: '' }),
      show: key => change({ more: new Set([...more, key]) }),
      fold(key, on) { // 접고 펴는 것은 다시 그리지 않는다
        on === state.unfold.has(key) || (state.unfold = flip(state.unfold, key));
      },
      openDay(key, date) {
        change({ editing: key && state.editing !== `${key}|${date}` ? `${key}|${date}` : '', open: key ? new Set([...open, key]) : open });
        key && find(`in${key}|${date}|0`)?.closest('li').scrollIntoView?.({ block: 'center' });
      },
      addDay(key, date) {
        change({ edits: { ...edits, [key]: { ...edits[key], [date]: { shifts: [] } } }, editing: `${key}|${date}` });
        find(`in${key}|${date}|0`)?.focus();
      },
      hour: key => change({ hourly: flip(hourly, key) }),
      name: value => change({ names: value }),
    };
  }

  // ---- 읽으면서 지나친 것과 넣은 파일
  function notesPart({ book }) {
    const lines = [...book.notes.map(x => ({ text: noteText(x), list: x.list })), ...book.tables.filter(x => !x.used && x.why).map(x => ({ text: `‘${short([x.sheet, x.title].filter(Boolean).join(' '), 30)}’ 표는 세지 않았습니다(${x.why}).`, list: [] }))].filter(x => x.text);
    const { unread } = book;
    return [
      unread.length > 0 && h('div.n-tell', h('p', `읽지 못한 칸이 ${comma(unread.length)}곳 있습니다. 세지 않았습니다.`), h('ul.n-own', ...unread.slice(0, 20).map(({ who, date, text }) => h('li', h('span', [who, date, `‘${short(String(text), 30)}’`].filter(Boolean).join(' '))))), unread.length > 20 && h('p.v-small', `밖에 ${comma(unread.length - 20)}곳`)),
      lines.length > 0 && h('details.n-fold', { open: state.unfold.has('notes'), ontoggle: event => context().fold('notes', event.target.open) }, h('summary', `읽으면서 지나친 것 ${comma(lines.length)}가지`), h('ul.n-notes', ...lines.map(({ text, list }) => h('li', text, list.length > 0 && h('small', list.slice(0, 6).map(x => [x.who, x.date, x.text && short(String(x.text), 20)].filter(Boolean).join(' ')).join(' / '), list.length > 6 ? ' …' : ''))))),
      book.empty.length > 0 && h('p.v-small', `이름만 있고 기록이 없는 분: ${book.empty.slice(0, 12).map(x => short(x, 12)).join(', ')}${book.empty.length > 12 ? ` 밖에 ${comma(book.empty.length - 12)}명` : ''}`),
    ];
  }
  function filePart() {
    const { files } = state;
    return [
      h('h3', '넣은 파일'),
      h('ul.s-files', ...files.map((x, i) => h('li', h('div.s-row', h('b.s-name', short(x.name || PASTED, 40)), x.text !== undefined && button('button.s-link', '고치기', () => pasting(x.text, i), { 'data-key': `again${i}` }), files.length > 1 && button('button.s-link', '빼기', () => {
        x.worker?.stop();
        state.files = files.filter(y => y !== x);
        read();
        draw();
      }, { 'data-key': `off-file${i}` }))))),
      wrong && h('p.v-say.s-bad', { role: 'status' }, wrong, ' 앞에서 읽은 것은 그대로 두었습니다.'),
      files.length < MOST && !files[0].sample && h('p.v-small', '앞 달 파일도 함께 넣으면 달을 걸친 주와 밤 근무가 이어집니다.'),
      h('div.go', files.length < MOST && !files[0].sample && button('button.btn.line', '파일 더 넣기', () => pickFile(true), { 'data-key': 'plus' }), button('button.btn.line', '다른 파일로 새로 하기', () => pickFile(false), { 'data-key': 'other' })),
    ];
  }
  function footPart(ctx) {
    const card = $('fix')?.content.cloneNode(true);
    card?.querySelector('a.btn')?.addEventListener('click', () => {
      try {
        state.files[0]?.sample || !ctx?.now.people.length || sessionStorage.setItem(HANDED, monthly(ctx));
      }
      catch {
        // 저장이 막힌 브라우저에서는 신청 칸이 빈 채로 열린다
      }
    });
    return [h('div.go.s-end', button('button.btn.line', '화면 비우기', reset, { 'data-key': 'clear' })), h('p.v-small', '급여대장으로 넘기신 것 말고는 이름도 시각도 남기지 않습니다. 이 화면을 닫으면 사라집니다. 고르신 규칙만 이 브라우저에 남아 다음 달에 다시 쓰입니다. ', button('button.s-link', '남긴 규칙 지우기', () => {
      forget();
      rules = { ...RULES };
      change({ touched: false });
    }, { 'data-key': 'forget' })), card];
  }
  const LOST = {
    plan: ['앞으로의 근무표로 보입니다', '이미 찍힌 출퇴근 기록을 넣어 주세요. 일할 시간을 짜시려면 근무표를 쓰시면 됩니다.'],
    sums: ['사람마다 모은 시간만 있습니다', '하루하루의 출근과 퇴근이 적힌 표가 있어야 셉니다. 기기나 앱에서 ‘날마다’ 또는 ‘찍힌 기록’으로 다시 받아 보세요.'],
    none: ['출퇴근 기록을 찾지 못했습니다', '이름과 날짜, 출근과 퇴근 시각이 적힌 표를 넣어 주세요. 표만 복사해서 붙여 넣으셔도 됩니다.'],
  };
  const lostPart = ({ shape }) => [h('h2', { tabIndex: -1 }, (LOST[shape] ?? LOST.none)[0]), h('p.v-text', (LOST[shape] ?? LOST.none)[1])];

  // ---- 그리기. 누르던 자리는 그대로 둔다
  function draw() {
    const active = document.activeElement?.closest?.('[data-key]');
    const name = active?.dataset.key;
    const top = active?.getBoundingClientRect().top;
    const ctx = context();
    const { now, book } = ctx;
    const pay = now.people.length ? payPart(ctx) : [];
    const parts = now.people.length
      ? [...topPart(ctx), jumpPart(ctx, pay.length > 0), ...asksPart(ctx, false), fixPart(ctx), ...restPart(ctx), ...offPart(ctx), ...basisPart(ctx), ...troublePart(ctx), ...peoplePart(ctx), editsPart(ctx), ...givePart(ctx), ...pay, ...notesPart(ctx)]
      : [...lostPart(book), ...asksPart(ctx, false), fixPart(ctx), ...notesPart(ctx)];
    result.replaceChildren(h('div.wrap', ...[...parts, ...filePart(), ...footPart(ctx)].filter(Boolean)));
    result.hidden = false;
    const target = name && find(name);
    if (target) {
      target.focus({ preventScroll: true });
      scrollBy({ top: target.getBoundingClientRect().top - top, behavior: 'instant' });
    }
    else if (name) { // 누른 것이 없어졌다(고친 날은 확인할 곳에서 빠진다). 자판으로 쓰는 분이 자리를 잃지 않게 그 묶음의 제목에 둔다
      document.getElementById(/^(?:put|sure|tin|tout|more)/.test(name) && now.troubles.length ? 'look' : 'people')?.focus({ preventScroll: true });
    }
    turned = true;
    return now;
  }

  // ---- 비밀번호
  function lockedPart(file, done) {
    const box = h('input.s-text', { 'type': 'text', 'autocomplete': 'off', 'autocapitalize': 'off', 'spellcheck': false, 'aria-label': '비밀번호', 'data-key': 'word' });
    result.replaceChildren(h('div.wrap', h('h2', { tabIndex: -1 }, '비밀번호를 적어 주세요'), h('p.v-text', short(file.name, 60)), h('form.s-lock', {
      onsubmit: async (event) => {
        event.preventDefault();
        if (box.value) {
          Object.assign(event.target.querySelector('button'), { disabled: true, textContent: '여는 중' });
          await open(file, box.value);
          isLocked(file) ? lockedPart(file, done) : done();
        }
      },
    }, h('label', h('span', file.info.shut === 'wrong' ? '비밀번호가 맞지 않습니다. 다시 적어 주세요.' : '파일을 열 때 쓰는 비밀번호입니다. 이 화면 안에서만 쓰고 남기지 않습니다.'), box), h('button.btn', { type: 'submit' }, '열기')), state.book && button('button.s-link', '이 파일은 넣지 않기', draw, { 'data-key': 'noword' })));
    result.hidden = false;
    box.focus();
    show();
  }

  // ---- 파일을 읽는다
  async function open(file, password) {
    file.worker?.stop();
    file.worker = hire(code, file.bytes, () => {}, { name: file.name, password });
    file.info = await file.worker.info.catch(error => ({ shut: error.message === 'big' ? 'big' : 'other' }));
    file.sheets = file.info.sheets;
    file.worker.stop();
  }
  function show() {
    result.style.scrollMarginTop = `${Math.max(0, document.querySelector('.top').offsetHeight - 76)}px`; // 좁은 화면에서는 위 띠가 두 줄이다
    result.scrollIntoView?.({ block: 'start' });
  }
  function clear() {
    turn += 1;
    state.files.forEach(x => x.worker?.stop());
    state = fresh();
    wrong = '';
    drop.classList.remove('busy');
    dropHand();
  }
  function reset() {
    clear();
    result.hidden = true;
    result.replaceChildren();
    say('');
    $('pick').focus();
  }
  // 다 읽은 파일을 놓는다. more: 하던 것에 더한다
  function put(list, more) {
    drop.classList.remove('busy');
    if (!more) {
      clear();
      const kept = load();
      rules = list[0].sample ? { ...RULES } : kept.rules;
      state.files = list;
      read();
      state.guess = state.book.people.length && !kept.kept ? guessRest(state.book, rules) : null;
      state.guess && (rules = { ...rules, ...state.guess.some });
      state.book.people.length === 1 && state.open.add(state.book.people[0].key); // 한 사람 것이면 하루하루를 바로 편다
    }
    else {
      state.files = [...state.files, ...list].slice(0, MOST);
      read();
    }
    const now = draw();
    say(now.people.length ? '읽었습니다. 아래에 적었습니다.' : '아래를 보아 주세요.', !now.people.length);
    result.querySelector('h2').focus({ preventScroll: true });
    show();
  }
  // 새 파일을 읽지 못했다. 하던 것이 있으면 그대로 둔다
  function fail(text) {
    drop.classList.remove('busy');
    say(text, true);
    if (state.book) {
      wrong = text;
      draw();
      wrong = '';
      return;
    }
    const { top, bottom } = said.getBoundingClientRect();
    (top < 80 || bottom > innerHeight) && said.scrollIntoView?.({ block: 'center' });
  }
  async function add(items, more) {
    turn += 1;
    const mine = turn;
    drop.classList.add('busy');
    say(['읽고 있습니다. ', button('button', '그만두기', () => {
      turn += 1;
      drop.classList.remove('busy');
      say('');
    })]);
    const good = [];
    const bad = [];
    for (const { name, load: get, sample = false } of items) {
      const got = await get().catch(() => undefined);
      if (mine !== turn) {
        return;
      }
      const file = { name, sample };
      if (!got) {
        fail(sample ? '본보기를 받지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요.' : '파일을 읽지 못했습니다. 다시 골라 주세요.');
        return;
      }
      file.bytes = new Uint8Array(got);
      await open(file);
      if (mine !== turn) {
        return;
      }
      if (isLocked(file)) {
        await new Promise((resolve) => {
          drop.classList.remove('busy');
          say('비밀번호가 걸린 파일입니다. 아래에 비밀번호를 적어 주세요.');
          lockedPart(file, resolve);
        });
        if (mine !== turn) {
          return;
        }
      }
      file.info.shut ? bad.push(`${short(name, 40)}: ${closed(file.info.shut)}`) : good.push(file);
    }
    if (!good.length) {
      fail(bad[0]);
      return;
    }
    wrong = bad.join(' ');
    put(good, more);
    wrong = '';
  }
  const chosen = (list, more) => list.length && add(list.slice(0, MOST).map(x => ({ name: x.name, load: () => new Response(x).arrayBuffer() })), more && Boolean(state.book) && !state.files[0].sample);

  // ---- 표나 글을 붙여 넣기
  function pasting(text = '', at = -1) {
    const box = h('textarea.s-text', { 'rows': 8, 'spellcheck': false, 'autocomplete': 'off', 'aria-label': PASTED, 'data-key': 'pasted', 'value': text });
    const warn = h('p.v-say.s-bad', { role: 'status' });
    const back = () => {
      if (state.book) {
        draw();
        return;
      }
      result.hidden = true;
      result.replaceChildren();
      $('paste').focus();
    };
    result.replaceChildren(h('div.wrap', h('h2', { tabIndex: -1 }, '출퇴근 기록을 붙여 넣어 주세요'), h('p.v-text', '엑셀이나 앱에서 표를 끌어서 고르고 복사한 다음, 아래 칸에 붙여 넣으세요. ‘4일 이하늘 22-8’처럼 한 줄에 한 사람씩 적으셔도 됩니다.'), h('form.n-paste', {
      onsubmit: (event) => {
        event.preventDefault();
        if (!/\d/.test(box.value)) {
          warn.textContent = '날짜와 시각이 보이지 않습니다. 이름, 날짜, 출근과 퇴근 시각이 든 곳을 복사해 주세요.';
          return;
        }
        const file = { name: '', text: box.value, sheets: [{ ...rowsOf(box.value), hidden: [], tucked: [], merges: [] }], info: {} };
        if (at >= 0) {
          state.files = state.files.map((x, i) => (i === at ? file : x));
          read();
          draw();
          show();
          return;
        }
        put([file], false);
      },
    }, box, h('div.go', h('button.btn', { type: 'submit' }, '세어 보기'), button('button.btn.line', '그만두기', back)), warn)));
    result.hidden = false;
    show();
    box.focus({ preventScroll: true });
  }

  $('pick').addEventListener('click', () => pickFile(false));
  $('paste').addEventListener('click', () => pasting());
  $('try').addEventListener('click', ({ target: { dataset } }) => {
    const [name, url] = JSON.parse(dataset.files)[0];
    add([{ name, sample: true, load: () => fetch(url).then(x => (x.ok ? x.arrayBuffer() : undefined)) }], false);
  });
  input.addEventListener('change', () => {
    chosen(Array.from(input.files), adding);
    adding = false;
  });
  dropping(drop, (_, all) => chosen(Array.from(all), false));
  drop.prepend(moveOut());
  drop.classList.add('ready');
}
