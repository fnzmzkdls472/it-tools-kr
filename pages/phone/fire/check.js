// 점검하기: 가게를 돌면서 하나씩 보고 양호, 불량, 해당 없음 가운데 하나를 누른다. 한꺼번에 양호로 채우는 단추는 일부러 두지 않았다
import { isDay, today } from '../core/day.js';
import { drafter } from '../core/draft.js';
import { back, button, dayField, field, finish, form, h, longInput, replace, textInput } from '../core/ui.js';
import { GROUPS, INSURED, MARKS, MAX, POINTS, WAYS, knownNames, lately, newId, quarterOf, quarterText, startOf } from './model.js';
import { chips, gone, screen, tell, withChips } from './parts.js';
import { draftName, putSheet, setUntil, sheetOf, store } from './state.js';

const draftOf = drafter({ store, tell });
const TWICE = 700; // 이보다 빨리 다시 누른 것은 실수로 두 번 누른 것이다
const tidy = text => text.trim().replace(/\s+/g, ' ');
const content = ({ day, who, marks, fixes, until }) => JSON.stringify([day, who, until, POINTS.map(({ id }) => [marks[id] ?? '', fixes[id] ?? ''])]);

// id: 고칠 점검표. 없으면 새로 점검한다
export function check({ id }) {
  const { data } = store;
  const old = id && sheetOf(id);
  if (id && !old) {
    return gone();
  }
  const [now, names] = [today(), knownNames(data)];
  const start = startOf(data);
  const quarter = quarterOf(now);
  const draft = draftOf(old ? `fix ${id}` : draftName(quarter), old
    ? { day: old.day, who: old.who, marks: old.marks, fixes: old.fixes, until: old.until || data.until }
    : { ...start, day: now, who: names.length === 1 ? names[0] : '' });
  const { f } = draft;

  // ---- 점검할 것 하나
  const line = h('p.small', { role: 'status' });
  const submit = h('button.btn', { type: 'submit' });
  let warned = 0; // 빠진 것이 있다고 알린 때
  function pointRow({ id, title, text, only, look, must, help, ways = WAYS }) {
    const row = h('div.point');
    const why = field('조치사항', longInput(f.fixes[id] ?? '', { maxLength: MAX.fix, placeholder: `예: ${ways[0]}` }));
    why.input.addEventListener('input', () => {
      f.fixes[id] = why.input.value;
      row.classList.remove('yet');
    });
    const quick = h('div.known', chips('', ways, (say) => {
      const { input } = why;
      input.value = [input.value.trim().replace(/[.,]$/, ''), !input.value.includes(say) && say].filter(Boolean).join(', ').slice(0, MAX.fix);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }));
    const bad = h('div.why', why, quick);
    const odd = must && h('p.odd', '모든 다중이용업소에 있어야 하는 것입니다. 없으면 불량입니다.');
    const until = id === INSURED && dayField('끝나는 날', f.until, { hint: '두 달 전부터 여기서 알려 드립니다.' });
    until && until.input.addEventListener('input', () => {
      f.until = isDay(until.input.value) ? until.input.value : '';
      f.until && f.until < f.day && until.say('이미 지난 날입니다. 계약이 끝났으면 불량입니다.');
    });
    const same = !old && start.marks[id] === 'n';
    const marks = h('div.marks', Object.entries(MARKS).map(([mark, say]) => button(`button.${mark}`, say, () => {
      f.marks[id] === mark ? delete f.marks[id] : f.marks[id] = mark;
      row.classList.remove('yet');
      paint();
      update();
    }, { 'aria-label': `${text ?? title}: ${say}` })));
    row.append(
      h('div.look',
        text && h('b', text),
        only && h('p.only', only),
        look && h('p', look),
        help && h('p.help', help),
        id === '14' && lately(data, quarter).length > 0 && h('p', `이 휴대폰에는 ${lately(data, quarter).map(quarterText).join(', ')} 것이 있습니다.`)),
      same ? h('p.same', '지난번에 해당 없음이었습니다. 그대로면 두세요.') : '',
      marks, odd || '', bad, until || '');
    function paint() {
      const mark = f.marks[id];
      [...marks.children].forEach(el => el.setAttribute('aria-pressed', String(el.matches(`.${mark ?? 'none'}`))));
      bad.hidden = mark !== 'x';
      odd && (odd.hidden = mark !== 'n');
      until && (until.hidden = mark !== 'o');
      row.classList.toggle('bad', mark === 'x');
      row.classList.toggle('done', Boolean(mark) && mark !== 'x');
      mark === 'x' && row.isConnected && why.input.dispatchEvent(new Event('input')); // 숨어 있던 칸은 보인 다음에야 높이를 잴 수 있다
    }
    paint();
    return Object.assign(row, { id, why });
  }
  const groups = GROUPS.map(({ no, text, only, points }) => ({
    head: h('h2.cap', h('span', no), text),
    whose: only && h('p.whose', only),
    rows: points.map(point => pointRow({ title: text, ...point })),
  }));
  const rows = groups.flatMap(({ rows }) => rows);

  // ---- 점검한 날과 사람
  const day = dayField('점검일자', f.day, { ask: !old });
  const who = field('점검자', textInput(f.who, { maxLength: MAX.who, enterkeyhint: 'done', placeholder: '예: 김보기' }), { hint: '사장님, 건물의 소방안전관리자, 소방안전관리자 자격이 있는 직원, 소방시설관리업체가 할 수 있습니다.' });
  const title = h('small');
  function update() {
    f.who = who.input.value;
    if (isDay(day.input.value)) {
      f.day = day.input.value;
    }
    title.textContent = quarterText(quarterOf(f.day));
    const [left, bad] = [undefined, 'x'].map(mark => POINTS.filter(({ id }) => f.marks[id] === mark).length);
    line.classList.remove('minus');
    line.textContent = [left ? `${left}개 남았습니다` : '모두 봤습니다', bad && `불량 ${bad}개`].filter(Boolean).join(', ');
    submit.textContent = old ? '저장' : '점검표 만들기';
    warned = 0; // 무엇이든 고치면 다시 알린다
    draft.keep();
  }

  // 빠진 것이 있으면 한 번 알리고, 그래도 다시 누르면 빈칸으로 저장한다. 보지 않은 것을 양호로 채우지 않는다
  function warn() {
    const left = rows.filter(({ id }) => !f.marks[id]);
    const mute = rows.filter(({ id }) => f.marks[id] === 'x' && !f.fixes[id]?.trim());
    const [row] = [...left, ...mute];
    if (!row || (warned && Date.now() - warned > TWICE)) {
      return false;
    }
    warned ||= Date.now();
    rows.forEach(one => one.classList.toggle('yet', left.includes(one) || mute.includes(one)));
    line.classList.add('minus');
    line.textContent = [left.length > 0 && `안 본 것이 ${left.length}개 있습니다.`, mute.length > 0 && `조치사항을 적지 않은 것이 ${mute.length}개 있습니다.`].filter(Boolean).join(' ');
    submit.textContent = left.length ? '빈칸으로 두고 만들기' : '이대로 만들기';
    row.scrollIntoView?.({ block: 'center' });
    return true;
  }

  function save() {
    if (!Object.keys(f.marks).length) {
      line.classList.add('minus');
      line.textContent = '하나씩 보고 양호, 불량, 해당 없음을 누르세요.';
      return rows[0].scrollIntoView?.({ block: 'center' });
    }
    if (f.day > now) {
      return day.say('아직 오지 않은 날입니다.', true);
    }
    if (!f.who.trim()) {
      return who.say('점검한 사람을 적으세요.', true);
    }
    if (warn()) {
      return;
    }
    const last = old && sheetOf(id); // 적는 사이에 다른 창에서 지웠을 수 있다
    if (old && !last) {
      return replace('check', { id });
    }
    const sheet = {
      id: old ? id : newId(),
      day: f.day,
      who: tidy(f.who),
      marks: { ...f.marks },
      fixes: Object.fromEntries(POINTS.filter(({ id }) => f.marks[id] === 'x').map(({ id }) => [id, tidy(f.fixes[id] ?? '')]).filter(([, fix]) => fix)),
      until: f.until,
      shop: last?.shop ?? { ...store.data.shop },
      ink: null,
    };
    const signed = last?.ink;
    if (signed && content(sheet) === content(last)) { // 고친 것이 없으면 서명도 그대로다
      sheet.ink = signed;
    }
    draft.clear();
    f.marks[INSURED] === 'o' && setUntil(f.until);
    const undo = putSheet(sheet);
    if (old) {
      back();
      return tell(signed && !sheet.ink ? '고쳤습니다. 서명은 다시 하세요.' : '고쳤습니다.', undo);
    }
    finish('sheet', { id: sheet.id });
  }

  const view = screen(['세부점검', title], '',
    draft.left
      ? h('p.left', old ? '고치다 만 것입니다. ' : '점검하다 만 것입니다. ', button('button', '처음부터', () => {
        draft.clear();
        replace('check', { id });
      }))
      : !old && h('p.say', '가게를 돌면서 하나씩 보고 누르세요. 우리 가게에 없는 것은 해당 없음입니다.'),
    form(save,
      groups.map(({ head, whose, rows }) => h('div.block.group', head, whose, rows)),
      h('h2', '점검한 날과 사람'),
      h('div.block', day, withChips(who, '', () => names)),
      h('div.dock', line, submit)));
  view.addEventListener('input', update);
  update();
  view.leave = draft.leave;
  return view;
}
