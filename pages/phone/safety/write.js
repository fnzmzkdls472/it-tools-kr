// 회의 적기와 고치기. 모여 있는 동안 적으므로, 지난번에 적은 것과 예시는 눌러서 넣는다
import { isDay, today } from '../core/day.js';
import { drafter } from '../core/draft.js';
import { beforeWriting } from '../core/local.js';
import { photoField } from '../core/photos.js';
import { clockText, isTime, timeField, timeNow } from '../core/time.js';
import { back, button, dayField, field, finish, form, h, longInput, replace, textInput } from '../core/ui.js';
import { CHECKS, MANY, MAX, TRADES, between, fromItem, fromSample, knownLeads, knownNames, knownPlaces, knownWorks, namesOf, newMeet, risksOf, samplesOf, startOf } from './model.js';
import { chips, gone, mine, moveOut, screen, tell, toggles, withChips } from './parts.js';
import { box } from './photos.js';
import { meetOf, putMeet, store } from './state.js';

const draftOf = drafter({ store, tell });

// 저장된 회의에서 적는 칸에 넣을 것. 서명은 넣지 않는다
const texts = ({ day, from, to, place, lead, work, risks, checks, talk, people, photos }) => ({ day, from, to, place, lead, work, risks, checks, talk, people: people.map(({ name, here }) => ({ name, here })), photos });
// 서명한 사람이 들은 것. 이것이 바뀌면 서명한 뒤에 고친 것이다
const said = ({ day, from, to, place, lead, work, risks, talk }) => JSON.stringify([day, from, to, place, lead, work, risks, talk]);

export function write({ id }) {
  const { data } = store;
  const old = id && meetOf(id);
  if (id && !old) {
    return gone();
  }
  const now = today();
  const draft = draftOf(id ?? 'new', texts(old ?? { ...newMeet(), ...startOf(data), day: now, from: timeNow() }));
  const { f } = draft;
  if (!old && draft.left && f.day !== now && !f.to) { // 적다 만 사이에 날이 바뀌었다. 오늘 회의로 이어 적는다
    Object.assign(f, { day: now, from: timeNow() });
  }

  // ---- 오늘 조심할 것
  const list = Object.assign(h('div'), { show: () => list.firstChild?.show() }); // 골라 넣을 것들
  const rows = h('div.risks');
  const riskNote = h('p.hint.wrongs', { role: 'alert' });
  const written = () => f.risks.filter(({ what, how }) => what.trim() || how.trim());
  const sayRisk = (text, input) => {
    riskNote.textContent = text;
    input?.focus();
  };
  function riskRow(risk, i) {
    const input = (key, props) => {
      const el = longInput(risk[key], { maxLength: MAX[key], ...props });
      el.addEventListener('input', () => {
        risk[key] = el.value;
        riskNote.textContent = '';
        list.show();
      });
      return el;
    };
    const what = input('what', { 'placeholder': '무엇 때문에 어떻게 다치나', 'aria-label': `조심할 것 ${i + 1}` });
    return Object.assign(h('div.risk', h('b', `${i + 1}`), what, button('button', '빼기', () => {
      f.risks.splice(f.risks.indexOf(risk), 1);
      paintRisks();
      draft.keep();
    }, { 'aria-label': `${i + 1}번 빼기` }), input('how', { 'placeholder': '그래서 이렇게 합니다', 'aria-label': `${i + 1}번은 이렇게 합니다` })), { what });
  }
  function paintRisks() {
    rows.replaceChildren(...f.risks.map(riskRow));
    riskNote.textContent = '';
    list.show();
  }
  const add = button('button.add', '＋ 직접 적기', () => {
    if (f.risks.length >= MANY.risks) {
      return sayRisk(`한 번에 ${MANY.risks}가지까지 적습니다.`);
    }
    f.risks.push({ what: '', how: '' });
    paintRisks();
    rows.lastChild.what.focus();
  });

  // 위험성평가표나 업종별 예시에서 골라 넣기
  const sheets = data.sheets.filter(({ items }) => items.length).reverse();
  const from = h('select', { 'aria-label': '어디에서 고를지' },
    sheets.length > 0 && h('optgroup', { label: '우리 위험성평가표' }, sheets.map(sheet => h('option', { value: sheet.id }, sheet.title || '이름 없는 표'))),
    h('optgroup', { label: '업종별 예시' }, TRADES.map(({ key, name }) => h('option', { value: key }, name))));
  from.value = sheets[0]?.id ?? (data.site.trade || 'works'); // 처음에는 이 회의를 가장 많이 하는 공사 현장
  function paintList() {
    const sheet = sheets.find(({ id }) => id === from.value);
    const options = sheet ? sheet.items.map(fromItem) : samplesOf(from.value).map(fromSample);
    const at = ({ what }) => f.risks.findIndex(risk => risk.what === what);
    list.replaceChildren(toggles(options.map(one => ({ ...one, name: one.what, small: one.how })), one => at(one) >= 0, (one) => {
      const found = at(one);
      if (found >= 0) {
        f.risks.splice(found, 1);
      }
      else if (written().length >= MANY.risks) {
        return sayRisk(`한 번에 ${MANY.risks}가지까지 적습니다.`);
      }
      else {
        f.risks = [...written(), { what: one.what, how: one.how }];
      }
      paintRisks();
      draft.keep();
    }));
  }
  from.addEventListener('change', () => {
    if (TRADES.some(({ key }) => key === from.value)) {
      store.change(({ site }) => (site.trade = from.value), 0);
    }
    paintList();
  });
  const choose = h('details', { open: !written().length }, h('summary', '골라 넣기'), h('div.block', field('어디에서', from), list));

  // ---- 오늘 할 일. 전에 한 일을 누르면 그때 조심한 것까지 넣는다
  const work = field('오늘 할 일', longInput(f.work, { maxLength: MAX.work, placeholder: '예: 2층 천장에 석고보드 붙이기' }));
  const worked = withChips(work, '전에 한 일입니다. 누르면 그때 조심한 것도 들어갑니다.', () => knownWorks(data), (text) => {
    if (!written().length) {
      f.risks = risksOf(data, text).map(risk => ({ ...risk }));
      paintRisks();
    }
  });

  // ---- 함께 확인
  const checks = toggles(Object.entries(CHECKS).map(([key, name]) => ({ key, name })), ({ key }) => f.checks.includes(key), ({ key }) => {
    f.checks = Object.keys(CHECKS).filter(one => (one === key) !== f.checks.includes(one));
    draft.keep();
  });

  // ---- 모인 사람. 지난번 사람이 들어 있고, 못 온 사람을 눌러서 뺀다
  let editing = false; // 명단에서 빼는 중
  const [crowd, others] = [h('div.crowd'), h('div.known')];
  const headNote = h('p.head-count', { role: 'status' });
  const name = field('사람 더하기', textInput('', { maxLength: 200, enterkeyhint: 'done', placeholder: '예: 김보기' }), { side: button('button.plus', '＋', () => addNames(), { 'aria-label': '더하기' }), hint: '쉼표로 여러 명을 한 번에 적습니다.' });
  const edit = button('button.plain', '', () => {
    editing = !editing;
    paintPeople();
  });
  function paintPeople() {
    const { length } = f.people;
    editing &&= length > 0;
    crowd.replaceChildren(...f.people.map(one => button(editing ? 'button.cut' : 'button', [mine(one.name), h('small', editing ? '빼기' : one.here ? '왔음' : '빠짐')], () => {
      if (editing) {
        f.people.splice(f.people.indexOf(one), 1);
      }
      else {
        one.here = !one.here;
      }
      paintPeople();
      update();
    }, editing ? { 'aria-label': `${one.name} 명단에서 빼기` } : { 'aria-pressed': String(one.here) })));
    const here = f.people.filter(({ here }) => here).length;
    headNote.textContent = !length ? '모인 사람의 이름을 적으세요. 다음 회의부터는 저절로 나옵니다.' : editing ? '명단에서 뺄 사람을 누르세요.' : `${length}명 가운데 ${here}명이 왔습니다. 못 온 사람을 누르세요.`;
    edit.hidden = !length;
    edit.textContent = editing ? '다 뺐습니다' : '명단에서 빼기';
    others.replaceChildren(...editing ? [] : chips('전에 모인 사람입니다.', knownNames(data).filter(one => !f.people.some(({ name }) => name === one)).slice(0, 6), one => join([one])));
  }
  function join(names) {
    const fresh = names.filter(one => !f.people.some(({ name }) => name === one));
    const room = MANY.people - f.people.length;
    f.people.push(...fresh.slice(0, room).map(one => ({ name: one, here: true })));
    paintPeople();
    update();
    name.say(fresh.length > room
      ? `한 회의에 ${MANY.people}명까지 적습니다. 더 많으면 조를 나누세요.`
      : fresh.length < names.length ? '이미 있는 이름은 넣지 않았습니다. 이름이 같은 사람이 둘이면 \'김보기2\'처럼 적으세요.' : '');
  }
  function addNames(stay = true) {
    const names = namesOf(name.input.value);
    name.input.value = '';
    names.length && join(names);
    stay && name.input.focus();
  }
  name.input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing) { // 다음 칸으로 가지 않고 이름을 이어 적는다
      event.preventDefault();
      event.stopPropagation();
      addNames();
    }
  });

  // ---- 때와 곳
  const day = dayField('날짜', f.day, { ask: !old });
  const begun = timeField('시작', f.from);
  const ended = timeField('끝', f.to);
  const nowBox = h('div.known', !old && button('button', '시작을 지금으로', () => {
    begun.input.value = timeNow();
    begun.input.dispatchEvent(new Event('input', { bubbles: true }));
  }));
  const place = field('장소', textInput(f.place, { maxLength: MAX.place, placeholder: '예: 2층 현장' }));
  const lead = field('진행한 사람', textInput(f.lead, { maxLength: MAX.lead, enterkeyhint: 'done', placeholder: '예: 김보기 반장' }));

  // ---- 나온 의견과 사진
  const talk = field('나온 의견', longInput(f.talk, { maxLength: MAX.talk, placeholder: '예: 계단이 어두움 → 전구를 바꿈' }), { hint: '어떻게 고쳤는지까지 적으세요. 나중에 적어도 됩니다.' });
  const photos = photoField({
    box,
    most: MANY.photos,
    list: () => f.photos,
    put(ids) {
      f.photos = ids;
      draft.keep();
    },
    lost: '이 브라우저는 사진을 보관하지 못합니다. 창을 닫기 전에 일지를 PDF로 보내거나 저장하세요.',
  });

  const line = h('p.small');
  const fields = { work, place, lead, talk };
  function update() {
    for (const [key, row] of Object.entries(fields)) {
      f[key] = row.input.value;
    }
    f.day = isDay(day.input.value) ? day.input.value : now;
    [f.from, f.to] = [begun, ended].map(({ input }) => input.value);
    ended.say(old || f.to || f.day !== now ? '' : '비워 두면 \'회의 끝내기\'를 누른 시각이 들어갑니다.');
    line.textContent = [f.from && `${clockText(f.from)}에 시작`, f.people.length > 0 && `${f.people.filter(({ here }) => here).length}명`].filter(Boolean).join(', ');
    draft.keep();
  }

  function save(sign) {
    name.input.value.trim() && addNames(false); // 적기만 하고 ＋ 를 누르지 않은 이름
    update();
    const next = { ...texts(f), risks: written().map(({ what, how }) => ({ what: what.trim(), how: how.trim() })), to: f.to || (!old && f.day === now ? timeNow() : '') };
    for (const [key, row] of Object.entries(fields)) {
      next[key] = row.input.value.trim().replace(/\s+/g, ' ');
    }
    if (!next.work) {
      return work.say('오늘 무슨 일을 하는지 적으세요.', true);
    }
    if (!next.risks.length) {
      choose.open = true;
      return sayRisk('조심할 것을 하나는 적거나 아래에서 고르세요.', choose.querySelector('summary'));
    }
    const bare = f.risks.findIndex(({ what, how }) => how.trim() && !what.trim());
    if (bare >= 0) {
      return sayRisk('무엇을 조심할지 적으세요.', rows.children[bare].what);
    }
    if (!next.people.some(({ here }) => here)) {
      return name.say('모인 사람을 한 명은 적으세요.', true);
    }
    if (next.day > now) {
      return day.say('아직 오지 않은 날입니다.', true);
    }
    if (!isTime(next.from)) {
      return begun.say('시작한 시각을 고르세요.', true);
    }
    if (!isTime(next.to)) {
      return ended.say('끝난 시각을 고르세요.', true);
    }
    if (between(next.from, next.to) < 0) {
      return ended.say(f.to ? '시작보다 이르거나, 세 시간이 넘었습니다. 시작과 끝을 다시 보세요.' : '시작한 지 세 시간이 넘었습니다. 시작과 끝을 고르세요.', true);
    }
    const last = id && meetOf(id); // 적는 사이에 다른 창에서 서명을 받았을 수 있다
    if (id && !last) {
      return replace('write', { id });
    }
    const inks = new Map(last?.people?.map(({ name, ink }) => [name, ink]));
    const meet = { ...last ?? newMeet(), ...next, people: next.people.map(one => ({ ...one, ink: one.here ? inks.get(one.name) ?? null : null })), wrote: last?.wrote || now };
    if (last && meet.people.some(({ ink }) => ink) && said(meet) !== said(last)) {
      meet.fixed = now;
    }
    draft.clear();
    const undo = putMeet(meet);
    if (last) {
      back();
      return tell('고쳤습니다.', undo);
    }
    sign ? replace('signs', { id: meet.id }) : finish('log', { id: meet.id });
  }

  const first = !data.meets.length;
  const view = screen(old ? '고치기' : '작업 전 안전회의', '', first && [moveOut(), beforeWriting()],
    draft.left && h('p.left', '적다 만 것입니다. ', button('button', id ? '처음 것으로' : '비우기', () => {
      draft.clear();
      replace('write', { id });
    })),
    form(() => save(true),
      h('div.block', worked),
      h('h2', '오늘 조심할 것'),
      h('p.small', '두세 가지만 고르세요. 어제와 달라진 것부터 봅니다.'),
      h('div.block', rows, riskNote, add),
      choose,
      h('h2', '함께 확인'),
      h('div.block', checks),
      h('h2', '모인 사람'),
      h('div.block', headNote, crowd, name, others),
      edit,
      h('h2', '때와 곳'),
      h('div.block', day, begun, nowBox, ended, withChips(place, '전에 적은 곳입니다.', () => knownPlaces(data)), withChips(lead, '전에 진행한 사람입니다.', () => knownLeads(data))),
      h('details', { open: Boolean(old || f.talk || f.photos.length) }, h('summary', '나온 의견과 사진'), h('div.block', talk, photos)),
      h('div.dock', line, old
        ? h('button.btn', { type: 'submit' }, '저장')
        : [h('button.btn', { type: 'submit' }, '회의 끝내고 서명받기'), button('button.plain', '서명 없이 끝내기', () => save(false))])));
  view.addEventListener('input', update);
  paintList();
  paintRisks();
  paintPeople();
  update();
  view.leave = draft.leave;
  return view;
}
