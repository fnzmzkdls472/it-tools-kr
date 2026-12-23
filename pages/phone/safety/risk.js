// 위험성평가표 한 장: 위험들을 보고 상·중·하를 정하는 화면과, 고르기, 적기, 표의 정보
import { full, korean, moveDay, today } from '../core/day.js';
import { drafter } from '../core/draft.js';
import { beforeWriting } from '../core/local.js';
import { back, button, choice, dayField, field, form, go, h, longInput, refresh, replace, textInput } from '../core/ui.js';
import { GRADES, KINDS, MANY, MAX, TRADES, WAYS, again, gradeText, isLate, itemOf, knownLeads, knownNames, lacks, meanings, needsFix, newItem, newSheet, samplesOf, sheetText, waysFor } from './model.js';
import { autoSaved, chips, gone, gradeChoice, link, maybeDay, mine, moveOut, screen, tell, toggles, trades, withChips } from './parts.js';
import { dropItem, dropSheet, putItem, putSheet, setSheet, sheetOf, store } from './state.js';

const draftOf = drafter({ store, tell });
const unique = list => [...new Set(list.filter(Boolean))];

// ---- 표 한 장. 위험마다 상·중·하를 바로 누른다
function card(sheet, item, i, now) {
  const { id } = sheet;
  const state = item.done
    ? `${korean(item.done)}에 끝냄${item.after ? `, 고친 뒤 ${gradeText(item.after)}` : ''}`
    : item.due && `${korean(item.due)}까지`;
  const set = grade => () => {
    putItem(id, { ...item, grade }, 0);
    refresh();
  };
  return h('div.danger',
    button('button.entry', [
      h('b', `${i + 1}. `, mine(item.risk)),
      item.work && h('small', mine(item.work)),
      item.now && h('small', '지금: ', mine(item.now)),
      item.plan ? h('small', '대책: ', mine(item.plan)) : needsFix(item) && h('small.minus', '줄일 대책을 적으세요'),
      (item.who || state) && h(isLate(item, now) ? 'small.minus' : 'small', item.who && [mine(item.who), state && ', '], state),
    ].flat(), () => go('item', { id, item: item.id })),
    h('div.grades', { 'role': 'group', 'aria-label': `${i + 1}번의 위험성` }, Object.keys(GRADES).map(key =>
      button(`button.${key}`, gradeText(key), set(key), { 'aria-pressed': String(item.grade === key) }))));
}

export function risk({ id }) {
  const sheet = sheetOf(id);
  if (!sheet) {
    return gone();
  }
  const now = today();
  const mean = meanings(store.data.site);
  const left = lacks(sheet);
  const full60 = sheet.items.length >= MANY.items;
  return screen([mine(sheet.title || '위험성평가표'), h('small', [KINDS[sheet.kind], sheet.day && full(sheet.day)].filter(Boolean).join(', '))], '',
    h('p.say', sheet.items.some(({ grade }) => !grade) ? '위험마다 상, 중, 하를 누르세요. 위험의 이름을 누르면 지금 하는 조치와 줄일 대책을 적습니다.' : sheetText(sheet, now)),
    sheet.items.length > 0 && [
      h('details.means', { open: sheet.items.some(({ grade }) => !grade) }, h('summary', '상, 중, 하는 이렇게 나눕니다'),
        h('dl', Object.keys(GRADES).flatMap(key => [h(`dt.${key}`, gradeText(key)), h('dd', mine(mean[key]))])),
        button('button.plain', '뜻 고치기', () => go('site'))),
      h('div.block', sheet.items.map((item, i) => card(sheet, item, i, now))),
    ],
    full60
      ? h('p.small', `한 표에 ${MANY.items}개까지 적습니다. 더 있으면 작업을 나누어 표를 하나 더 만드세요.`)
      : h('div.acts', button('button.btn.line', '예시에서 고르기', () => go('pick', { id })), button('button.btn.line', '＋ 직접 적기', () => go('item', { id }))),
    left.length > 0 && sheet.items.length > 0 && [
      h('h2', '남은 일'),
      h('ul.todo', left.map(([where, say]) => h('li', h('p', say), where !== 'item' && button('button.plain', '적기', () => go('about', { id, at: where }))))),
    ],
    h('div.more',
      link('표의 정보', '작업 이름, 평가한 날, 담당자, 함께한 직원, 알린 날', () => go('about', { id })),
      sheet.items.length > 0 && sheet.day < now && link('다시 평가하기', '해마다 하거나 일이 바뀌었을 때, 이 표를 이어받아 새 표를 만듭니다', () => {
        const next = { ...again(sheet), day: now, wrote: now };
        const undo = putSheet(next);
        replace('risk', { id: next.id });
        tell('새 표를 만들었습니다. 고친 것은 \'지금 하는 조치\'로 옮겼습니다. 위험성을 새로 정하세요.', () => {
          undo();
          replace('risk', { id });
        });
      })),
    button('button.btn.line.del', '이 표 지우기', () => {
      const undo = dropSheet(id);
      back();
      tell('표를 지웠습니다.', undo);
    }),
    h('div.dock', button('button.btn', 'A4로 보기', () => go('table', { id }), { disabled: !sheet.items.length })));
}

// ---- 업종별 예시에서 고르기. id 가 없으면 고른 것으로 새 표를 만든다
export function pick({ id }) {
  const { data } = store;
  const sheet = id && sheetOf(id);
  if (id && !sheet) {
    return gone();
  }
  const draft = draftOf(id ? `pick ${id}` : 'pick', { trade: data.site.trade || TRADES[0].key, picked: [] });
  const { f } = draft;
  const has = ({ risk }) => sheet?.items.some(item => item.risk === risk); // 이미 적은 것은 보이지 않는다
  const all = TRADES.flatMap(({ key, name }) => samplesOf(key).map((one, i) => ({ ...one, id: `${key} ${i}`, trade: name }))).filter(one => !has(one));
  const chosen = () => all.filter(one => f.picked.includes(one.id));
  const list = h('div.block');
  const count = h('p.small', { role: 'status' });
  const done = button('button.btn', '', () => make(chosen()));
  function paint() {
    const here = all.filter(one => one.id.startsWith(`${f.trade} `));
    list.replaceChildren(here.length
      ? toggles(here.map(one => ({ ...one, name: one.risk, small: one.work })), one => f.picked.includes(one.id), (one) => {
        f.picked = f.picked.includes(one.id) ? f.picked.filter(key => key !== one.id) : [...f.picked, one.id];
        update();
      })
      : h('p.empty', '이 업종의 예시는 모두 넣었습니다.'));
    update();
  }
  function update() {
    const { length } = chosen();
    count.textContent = length ? `${length}개 골랐습니다. 여러 업종에서 함께 고를 수 있습니다.` : '';
    done.textContent = id ? `${length || ''}${length ? '개 ' : ''}넣기` : `${length ? `${length}개로 ` : ''}표 만들기`;
    done.disabled = !length;
    draft.keep();
  }
  function make(picked) {
    const now = today();
    const items = picked.map(({ work, risk }) => ({ ...newItem(), work, risk }));
    store.change(({ site }) => (site.trade = f.trade), 0);
    draft.clear();
    if (id) {
      const last = sheetOf(id);
      const undo = last && putSheet({ ...last, items: [...last.items, ...items].slice(0, MANY.items) });
      back();
      return tell(`${items.length}개를 넣었습니다. 위험성을 정하세요.`, undo);
    }
    const next = { ...newSheet(), title: picked[0]?.trade ?? '', day: now, lead: data.site.lead, items, wrote: now };
    putSheet(next);
    replace('risk', { id: next.id });
    items.length || go('item', { id: next.id });
  }
  const first = !data.sheets.length && !data.meets.length;
  const view = screen(id ? '예시에서 고르기' : '위험성평가표 만들기', '', first && [moveOut(), beforeWriting()],
    h('p.say', '우리 일터에 있는 위험만 고르세요. 흔한 것만 모은 예시라서, 빠진 것은 직원과 함께 일터를 돌며 찾아 더 적습니다.'),
    h('div.block.trades', choice('업종', trades(), f.trade, (key) => {
      f.trade = key;
      paint();
    })),
    list,
    h('div.dock', count, done, !id && button('button.plain', '예시 없이 직접 적기', () => make([]))));
  paint();
  view.leave = () => f.picked.length > 0 && draft.leave();
  return view;
}

// ---- 위험 하나
export function item({ id, item: key }) {
  const sheet = sheetOf(id);
  const old = key && sheet && itemOf(sheet, key);
  if (!sheet || (key && !old)) {
    return gone();
  }
  const now = today();
  const draft = draftOf(`${id} ${key ?? 'new'}`, { ...old ?? newItem(), id: '' });
  const { f } = draft;
  const others = values => unique(sheet.items.filter(one => one !== old).map(values));

  const work = field('작업', textInput(f.work, { maxLength: MAX.spot, placeholder: '예: 튀김과 국물' }));
  const risk = field('위험 요인', longInput(f.risk, { maxLength: MAX.what, placeholder: '예: 바닥에 미끄러져 넘어짐' }), { hint: '무엇 때문에 어떻게 다치는지 적습니다.' });
  const doing = field('지금 하는 조치', longInput(f.now, { maxLength: MAX.how, placeholder: '예: 떨어지면 바로 닦기' }), { hint: '아직 없으면 비워 두세요.' });
  const plan = field('줄일 대책', longInput(f.plan, { maxLength: MAX.how, placeholder: '예: 미끄럼 방지 매트 깔기' }));
  const who = field('맡은 사람', textInput(f.who, { maxLength: MAX.name, enterkeyhint: 'done' }));
  const fields = { work, risk, now: doing, plan, who };

  // 예시의 막는 방법을 눌러서 덧붙인다. 두 칸이 같은 목록을 나누어 쓴다
  const [nowBox, planBox] = [h('div.known'), h('div.known')];
  function paintWays() {
    const free = waysFor(f.risk.trim()).filter(way => !f.now.includes(way) && !f.plan.includes(way));
    [[nowBox, doing, '흔히 하는 방법입니다. 이미 하고 있는 것을 누르세요.'], [planBox, plan, '흔히 하는 방법입니다. 앞으로 할 것을 누르세요.']].forEach(([box, { input }, say]) =>
      box.replaceChildren(...chips(say, free, (way) => {
        input.value = [input.value.trim(), way].filter(Boolean).join(', ').slice(0, MAX.how);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      })));
  }
  const grade = gradeChoice('위험성', f.grade, (value) => {
    f.grade = value;
    update();
  });
  const due = maybeDay('언제까지', f.due, (day) => {
    f.due = day;
    update();
  }, [[moveDay(now, 7), '일주일 뒤'], [moveDay(now, 30), '30일 뒤']], '아직 정하지 않았습니다.');
  const done = maybeDay('끝낸 날', f.done, (day) => {
    f.done = day;
    update();
  }, [[now, '오늘 끝냈습니다']], '고친 다음에 적습니다.');
  const after = gradeChoice('고친 뒤', f.after, (value) => {
    f.after = value;
    update();
  });
  const fix = h('div', h('h2', '덜 위험하게 고치기'), h('p.small', '위험한 일을 없애거나 바꾸기, 덮개나 환기 같은 장치, 순서와 규칙, 보호구의 차례로 생각하세요.'),
    h('div.block', plan, planBox, withChips(who, '전에 맡은 사람입니다.', () => others(one => one.who)), due, done, after));
  function update() {
    for (const [name, row] of Object.entries(fields)) {
      f[name] = row.input.value;
    }
    after.hidden = !f.done;
    fix.hidden = !needsFix({ ...f, done: '' }) && !f.plan && !f.due && !f.done; // '하' 이면 고칠 것이 없다
    paintWays();
    draft.keep();
  }

  function save() {
    update();
    const next = { ...old ?? newItem(), ...f, id: old?.id ?? newItem().id };
    for (const name of Object.keys(fields)) {
      next[name] = f[name].trim().replace(/\s+/g, ' ');
    }
    if (!next.risk) {
      return risk.say('무엇 때문에 어떻게 다치는지 적으세요.', true);
    }
    if (!next.done) {
      next.after = '';
    }
    draft.clear();
    const undo = putItem(id, next);
    back();
    tell(old ? '고쳤습니다.' : '넣었습니다.', undo);
  }
  const view = screen(old ? '위험 고치기' : '위험 적기', '',
    draft.left && h('p.left', '적다 만 것입니다. ', button('button', old ? '처음 것으로' : '비우기', () => {
      draft.clear();
      replace('item', { id, item: key });
    })),
    form(save,
      h('div.block', withChips(work, '이 표에 적은 작업입니다.', () => others(one => one.work)), risk, doing, nowBox, grade),
      fix,
      old && button('button.btn.line.del', '이 위험 지우기', () => {
        draft.clear();
        const undo = dropItem(id, key);
        back();
        tell('지웠습니다.', undo);
      }),
      h('div.dock', h('button.btn', { type: 'submit' }, '저장'))));
  view.addEventListener('input', update);
  update();
  view.leave = draft.leave;
  return view;
}

// ---- 표의 정보. 적는 대로 저장한다. at: 커서를 둘 칸
export function about({ id, at }) {
  const sheet = sheetOf(id);
  if (!sheet) {
    return gone();
  }
  const { data } = store;
  const now = today();
  const auto = (label, key, make, props, hint) => {
    const row = field(label, make(sheet[key], { ...at === key && { 'data-focus': '' }, ...props }), { hint });
    row.input.addEventListener('input', () => setSheet(id, { [key]: row.input.value.trim() }));
    return row;
  };
  const day = dayField('평가한 날', sheet.day || now);
  day.input.addEventListener('input', () => setSheet(id, { day: day.input.value }));
  const helped = auto('함께한 직원', 'with', longInput, { maxLength: MAX.with, placeholder: '예: 이하늘, 박바다' }, '그 일을 하는 직원과 함께 합니다. 근로자대표도 함께했으면 이름 옆에 적으세요.');
  const names = h('div.known');
  const paint = () => names.replaceChildren(...chips('회의에 모인 사람입니다. 누를 때마다 더해집니다.', knownNames(data).filter(name => !helped.input.value.includes(name)).slice(0, 6), (name) => {
    helped.input.value = [helped.input.value.trim(), name].filter(Boolean).join(', ').slice(0, MAX.with);
    helped.input.dispatchEvent(new Event('input', { bubbles: true }));
  }));
  helped.input.addEventListener('input', paint);
  paint();
  return screen('표의 정보', '', autoSaved(),
    h('div.block',
      auto('작업 (공정)', 'title', textInput, { maxLength: MAX.title, placeholder: '예: 주방' }, '작업마다 표를 따로 만들면 보기 쉽습니다.'),
      choice('종류', Object.entries(KINDS).map(([key, name]) => [key, name, {
        first: '이 일을 처음 평가합니다.',
        year: '해마다 한 번은 다시 합니다.',
        now: '기계나 재료, 일하는 방법이 바뀌거나 사람이 다쳤을 때 합니다.',
      }[key]]), sheet.kind, kind => setSheet(id, { kind })),
      day,
      withChips(auto('담당자', 'lead', textInput, { maxLength: MAX.lead, placeholder: '예: 김보기 대표' }), '전에 적은 사람입니다.', () => knownLeads(data)),
      helped, names),
    h('h2', '직원에게 알리기'),
    h('p.small', '찾은 위험과 대책, 고친 결과를 알린 날과 방법입니다. 새로 온 직원에게는 일을 시작하기 전에 알립니다.'),
    h('div.block', maybeDay('알린 날', sheet.told, told => setSheet(id, { told }), [[now, '오늘 알렸습니다']], '알린 다음에 적습니다.'),
      toggles(Object.entries(WAYS).map(([key, name]) => ({ key, name })), ({ key }) => sheetOf(id)?.ways.includes(key), ({ key }) => {
        const { ways } = sheetOf(id) ?? sheet;
        setSheet(id, { ways: Object.keys(WAYS).filter(one => (one === key) !== ways.includes(one)) });
      })));
}
