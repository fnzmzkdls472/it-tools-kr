// 점검하기: 하나씩 보고 ○ 나 × 를 누르고, 온도는 적는다. 한꺼번에 ○ 로 채우는 단추는 일부러 두지 않았다
import { isDay, today } from '../core/day.js';
import { drafter } from '../core/draft.js';
import { timeField, timeNow } from '../core/time.js';
import { back, button, dayField, field, finish, form, h, longInput, replace, textInput } from '../core/ui.js';
import { MAX, dayFor, dayText, dueOf, isBad, isNumber, knownNames, newId, problems, rangeText, runsOf, shopDay } from './model.js';
import { chips, figure, gone, mine, screen, tell, withChips } from './parts.js';
import { draftName, listOf, putRun, runOf, store } from './state.js';

const draftOf = drafter({ store, tell });
const MARKS = [['o', '○', '이상 없음'], ['x', '×', '이상 있음']];
const FIXES = ['바로 고쳤습니다', '수리를 맡겼습니다', '새것으로 바꿨습니다', '알리고 기다립니다'];
const PAUSE = 600; // 숫자를 다 적었다고 보는 틈(ms). '12' 를 적는 사이의 '1' 을 두고 벗어났다고 하지 않게
const TWICE = 700; // 이보다 빨리 다시 누른 것은 실수로 두 번 누른 것이다

// list: 점검표, day: 지난 날 것을 적을 때 그날, run: 고칠 점검
export function check({ list: id, day: asked, run: key }) {
  const { data } = store;
  const list = listOf(id);
  if (!list) {
    return gone();
  }
  const [now, daily] = [today(), list.often === 'day'];
  const first = asked ?? dayFor(data, list, now, timeNow());
  const old = key ? runOf(key) : daily ? runsOf(data, id, first)[0] : undefined; // 하루 한 번이면 그날 것을 이어서 고친다
  if (key && !old) {
    return gone();
  }
  const known = knownNames(data, list);
  const draft = draftOf(old ? `fix ${old.id}` : draftName(id, first), old ?? { day: first, at: '', who: known.length === 1 ? known[0] : '', marks: {}, says: {}, memo: '' });
  const { f } = draft;
  const state = () => ({ day: f.day, marks: f.marks, says: f.says });
  const items = dueOf(list, state()).filter(({ gone }) => !gone);

  // ---- 점검할 것 하나
  const line = h('p.small');
  const submit = h('button.btn', { type: 'submit' });
  let warned = 0; // 빠진 것이 있다고 알린 때
  function pointRow(item, i) {
    const { id } = item;
    const range = rangeText(item);
    const row = h('div.point');
    const why = field('어떻게 했나', longInput(f.says[id] ?? '', { maxLength: MAX.say, placeholder: '예: 닦고 수리를 불렀습니다' }));
    why.input.addEventListener('input', () => {
      f.says[id] = why.input.value;
      row.classList.remove('yet');
    });
    const ways = h('div.known', chips('', FIXES, (text) => {
      const { input } = why;
      input.value = [input.value.trim().replace(/[.,]$/, ''), !input.value.includes(text) && text].filter(Boolean).join(', ').slice(0, MAX.say);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }));
    const bad = h('div.why', why, ways);
    let timer;
    const set = (mark) => {
      f.marks[id] = mark;
      if (mark === null) {
        delete f.marks[id];
      }
      clearTimeout(timer);
      isNumber(item) ? timer = setTimeout(paint, PAUSE) : paint();
      row.classList.remove('yet');
      update();
    };
    const marks = isNumber(item)
      ? figure(f.marks[id] ?? null, { minus: item.high !== null && item.high <= 0, unit: item.unit, label: `${item.name} ${range}`.trim() }, set)
      : h('div.marks', MARKS.map(([mark, sign, say]) => button(`button.${mark}`, sign, () => set(f.marks[id] === mark ? null : mark), { 'aria-label': `${item.name} ${say}` })));
    row.append(h('div.spot', h('b', `${i + 1}`), h('p', mine(item.name), range && h('small', range)), marks), bad);
    function paint() {
      const mark = f.marks[id];
      isNumber(item) || [...marks.children].forEach((el, i) => el.setAttribute('aria-pressed', String(mark === MARKS[i][0])));
      const wrong = isBad(item, mark);
      bad.hidden = !wrong;
      row.classList.toggle('bad', wrong);
      row.classList.toggle('done', mark !== undefined && !wrong);
      wrong && row.isConnected && why.input.dispatchEvent(new Event('input')); // 숨어 있던 칸은 보인 다음에야 높이를 잴 수 있다
    }
    paint();
    return Object.assign(row, { item, why, first: marks.querySelector('input, button') });
  }
  const rows = items.map(pointRow);

  // ---- 점검한 사람과 때
  const who = field('점검한 사람', textInput(f.who, { maxLength: MAX.who, enterkeyhint: 'done', placeholder: '예: 김보기' }));
  const day = !daily && dayField('날짜', f.day, { ask: !old });
  const at = timeField('시각', f.at);
  const memo = field('남길 말', longInput(f.memo, { maxLength: MAX.memo, placeholder: '예: 필터를 갈았습니다' }));
  const title = h('small');
  function update() {
    f.who = who.input.value;
    f.memo = memo.input.value;
    f.at = at.input.value;
    if (day && isDay(day.input.value)) {
      f.day = day.input.value;
    }
    title.textContent = dayText(f.day);
    at.say(f.at || old ? '' : f.day === first && !asked ? '비워 두면 저장하는 시각이 들어갑니다.' : '모르면 비워 두세요.');
    const left = items.filter(({ id }) => f.marks[id] === undefined).length;
    const bad = problems({ items }, f).length;
    line.classList.remove('minus');
    line.textContent = `${items.length}개 가운데 ${items.length - left}개를 봤습니다${bad ? `, 이상 ${bad}개` : ''}`;
    submit.textContent = old ? '저장' : '다 봤습니다';
    warned = 0; // 무엇이든 고치면 다시 알린다
    draft.keep();
  }

  // 빠진 것이 있으면 한 번 알리고, 그래도 다시 누르면 빈칸으로 저장한다. 보지 않은 것을 ○ 로 채우지 않는다
  function warn() {
    const left = rows.filter(({ item }) => f.marks[item.id] === undefined);
    const mute = rows.filter(({ item }) => isBad(item, f.marks[item.id]) && !f.says[item.id]?.trim());
    const [row] = [...left, ...mute];
    if (!row || (warned && Date.now() - warned > TWICE)) {
      return false;
    }
    warned ||= Date.now();
    rows.forEach(one => one.classList.toggle('yet', left.includes(one) || mute.includes(one)));
    line.classList.add('minus');
    line.textContent = [left.length > 0 && `안 본 것이 ${left.length}개 있습니다.`, mute.length > 0 && `어떻게 했는지 적지 않은 것이 ${mute.length}개 있습니다.`].filter(Boolean).join(' ');
    submit.textContent = left.length ? '빈칸으로 두고 저장' : '이대로 저장';
    row.scrollIntoView?.({ block: 'center' });
    return true;
  }

  function save() {
    const odd = rows.find(({ item }) => isNumber(item) && typeof f.marks[item.id] === 'string');
    if (odd) {
      line.classList.add('minus');
      line.textContent = `${odd.item.name}: 숫자로 적으세요. 예: 3.5`;
      return odd.first.closest('.point').querySelector('input').focus();
    }
    if (items.every(({ id }) => f.marks[id] === undefined)) {
      line.classList.add('minus');
      line.textContent = '하나씩 보고 ○ 나 × 를 누르세요.';
      return rows[0].scrollIntoView?.({ block: 'center' });
    }
    if (!f.who.trim()) {
      return who.say('점검한 사람을 적으세요.', true);
    }
    if (f.day > now) {
      return day.say('아직 오지 않은 날입니다.', true);
    }
    if (warn()) {
      return;
    }
    const last = old && runOf(old.id); // 적는 사이에 다른 창에서 지웠을 수 있다
    if (!listOf(id) || (old && !last)) {
      return replace('check', { list: id, day: asked, run: key });
    }
    const other = daily && !old && runsOf(store.data, id, f.day)[0]; // 다른 창에서 그날 것을 먼저 저장했다
    if (other) {
      replace('seen', { id: other.id });
      return tell('그사이 이날 점검이 저장되어 있었습니다. 다르면 고치세요.');
    }
    const bad = problems(list, f).map(({ item }) => item.id);
    const run = {
      id: old?.id ?? newId(),
      list: id,
      day: f.day,
      at: f.at || (!old && f.day === first && !asked ? timeNow() : ''),
      who: f.who.trim(),
      marks: { ...last?.marks, ...f.marks },
      says: Object.fromEntries(bad.map(one => [one, (f.says[one] ?? '').trim().replace(/\s+/g, ' ')]).filter(([, say]) => say)),
      memo: f.memo.trim().replace(/\s+/g, ' '),
      wrote: shopDay(now, timeNow()),
    };
    for (const { id } of items) { // 고치면서 지운 것
      if (f.marks[id] === undefined) {
        delete run.marks[id];
      }
    }
    draft.clear();
    const undo = putRun(run);
    if (old) {
      back();
      return tell('고쳤습니다.', undo);
    }
    finish('seen', { id: run.id });
  }

  const view = screen([mine(list.name), title], '',
    list.place && h('p.say', mine(list.place)),
    draft.left && h('p.left', old ? '고치다 만 것입니다. ' : '점검하다 만 것입니다. ', button('button', '처음부터', () => {
      draft.clear();
      replace('check', { list: id, day: asked, run: key });
    })),
    form(save,
      h('div.block', rows),
      h('h2', '점검한 사람'),
      h('div.block', withChips(who, '전에 점검한 사람입니다.', () => known)),
      h('details', { open: Boolean(old || asked || f.memo) }, h('summary', daily ? '시각과 남길 말' : '날짜와 시각, 남길 말'), h('div.block', day, at, memo)),
      h('div.dock', line, submit)));
  view.addEventListener('input', update);
  update();
  view.leave = draft.leave;
  return view;
}
