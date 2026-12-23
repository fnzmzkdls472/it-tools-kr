// 운행 적기와 고치기. 위에서 아래로: 언제 누가, 자주 적는 운행, 얼마나, 무슨 일로
import { isDay, korean, today } from '../core/day.js';
import { drafter } from '../core/draft.js';
import { comma } from '../core/money.js';
import { back, button, choice, dayField, field, form, h, numberInput, replace, textInput } from '../core/ui.js';
import { carNow, look } from './board.js';
import { LONG, MAX, USES, before, distance, kmOf, kmText, newId, partsText, people, tidy, tripsOf, useOf, usual } from './model.js';
import { gone, mine, screen, tell, unit } from './parts.js';
import { carOf, dropTrip, putTrip, store, tripOf } from './state.js';

const draftOf = drafter({ store, tell });
const digits = text => text.replace(/,/g, '');
const same = (a, b) => digits(a) === digits(b);

// 저장된 운행을 적는 칸의 글로 바꾼다
function texts(trip) {
  const { car, day, who, by, from, to, go, work, memo } = trip;
  const use = useOf(trip);
  return { car, day, who, by, from: comma(from), to: comma(to), km: comma(distance(trip)), use, go: use === 'mix' && go ? comma(go) : '', work: use === 'mix' && work ? comma(work) : '', memo };
}
// 이 차의 바로 앞 운행이 끝난 계기판. 앞 운행이 없으면 차에 적어 둔 것
function carried(car, day, id) {
  const last = before(store.data.trips, car, day, id);
  const from = last ? last.to : tripsOf(store.data.trips, car).length ? null : carOf(car)?.start ?? null;
  return { from: from === null ? '' : comma(from), day: last?.day };
}
// 새로 적을 때 미리 채워 둘 것: 날짜, 늘 쓰는 사람, 지난번에 끝난 계기판
function fresh(car) {
  const names = people(store.data.trips);
  return { car, day: today(), who: names.length === 1 ? names[0] : '', by: store.data.by, from: carried(car, today()).from, to: '', km: '', use: '', go: '', work: '', memo: '' };
}

// id: 고칠 운행, car: 새로 적을 때의 차
export function write({ id, car: at }) {
  const old = id && tripOf(id);
  const { cars } = store.data;
  if (id ? !old : !cars.length) {
    return gone();
  }
  const first = (carOf(at) ?? carNow())?.id;
  const draft = draftOf(id ?? 'new', old ? texts(old) : fresh(first));
  const { f } = draft;
  if (!carOf(f.car)) { // 적다 만 사이에 차를 지웠다
    f.car = first;
  }

  // ---- 언제 누가
  const day = dayField('날짜', f.day, { ask: !old });
  const who = field('쓴 사람', textInput(f.who, { maxLength: MAX.who, placeholder: '예: 영업팀 김하늘' }));
  const names = h('div.known');
  const meet = () => names.replaceChildren(...people(store.data.trips).filter(name => name !== who.input.value.trim()).slice(0, 6).map(name =>
    button('button', mine(name), () => {
      who.input.value = name;
      update();
      meet();
    })));
  who.input.addEventListener('input', meet);

  // ---- 자주 적는 운행. 누르면 거리와 쓴 일이 한꺼번에 들어간다
  const often = h('div.known');
  const oftenHead = h('h2', '자주 적는 운행');
  function paintOften() {
    const list = old ? [] : usual(store.data.trips, f.car);
    oftenHead.hidden = !list.length;
    often.hidden = !list.length;
    often.replaceChildren(...list.map((one) => {
      const { use, memo, km } = one;
      const on = f.by === 'km' && f.use === use && f.memo.trim() === memo && kmOf(f.km) === km;
      return button(`button${on ? '.on' : ''}`, [h('b', mine(memo || USES[use] || '나눠 적은 운행')), h('small', `${memo && USES[use] ? `${USES[use]} ` : ''}${kmText(km)}`)], () => {
        Object.assign(f, { by: 'km', km: comma(km), use, memo, go: use === 'mix' && one.go ? comma(one.go) : '', work: use === 'mix' && one.work ? comma(one.work) : '' });
        paint();
      }, { 'aria-pressed': String(on) });
    }));
  }

  // ---- 얼마나
  const from = field('주행 전', numberInput('', { placeholder: '떠날 때 계기판' }), { side: unit() });
  const to = field('주행 후', numberInput('', { placeholder: '도착해서 본 계기판' }), { side: unit() });
  const km = field('달린 거리', numberInput('', { placeholder: '예: 24' }), { side: unit() });
  const far = h('dd');
  const farName = h('dt');
  const ways = h('div');
  let auto = carried(f.car, f.day, id); // 저절로 넣은 주행 전. 손으로 고쳤으면 날짜를 바꿔도 건드리지 않는다
  function carry() {
    const next = carried(f.car, f.day, id);
    if (!old && (!from.input.value.trim() || same(from.input.value, auto.from))) {
      from.input.value = next.from;
      f.from = next.from;
    }
    auto = next;
  }

  // ---- 무슨 일로
  const uses = h('div');
  const [work, go] = [['업무', '일로 달린 거리'], ['출퇴근', '출퇴근한 거리']].map(([name, placeholder]) => field(name, numberInput('', { placeholder }), { side: unit() }));
  const rest = h('p.rest');
  const mix = h('div', work, go, rest);
  const memo = field('비고', textInput('', { maxLength: MAX.memo, placeholder: '예: 보기상사 납품', enterkeyhint: 'done' }), { hint: '어디에 무슨 일로 갔는지 적어 두면 나중에 설명하기 쉽습니다.' });
  const line = h('p.small', { role: 'status' });

  // 적은 것을 셈한다. 아직 모르는 것은 null, 못 읽은 것은 NaN 이다
  function made() {
    const start = kmOf(digits(f.from));
    const typed = kmOf(digits(f.by === 'km' ? f.km : f.to));
    const known = Number.isFinite(start) && Number.isFinite(typed);
    const end = known ? (f.by === 'km' ? tidy(start + typed) : typed) : null;
    const all = known ? tidy(end - start) : null;
    const [w, g] = [f.work, f.go].map(text => kmOf(digits(text)));
    const share = { work: { work: all, go: 0 }, go: { work: 0, go: all }, own: { work: 0, go: 0 }, mix: { work: w ?? 0, go: g ?? 0 } }[f.use];
    return { from: start, typed, to: end, all, ...share };
  }

  function update() {
    [f.day, f.who, f.from, f.memo] = [day, who, from, memo].map(({ input }) => input.value);
    [f.to, f.km, f.work, f.go] = [to, km, work, go].map(({ input }) => input.value);
    draft.keep();
    show();
  }
  function show() {
    const one = made();
    const good = one.all > 0;
    farName.textContent = f.by === 'km' ? '주행 후 계기판' : '달린 거리';
    far.textContent = good ? kmText(f.by === 'km' ? one.to : one.all) : '';
    mix.hidden = f.use !== 'mix';
    const own = good && f.use === 'mix' && Number.isFinite(one.work) && Number.isFinite(one.go) ? tidy(one.all - one.work - one.go) : null;
    rest.textContent = own === null ? '일로 달린 거리를 적으면 나머지는 개인이 쓴 거리가 됩니다.' : own < 0 ? `달린 거리 ${kmText(one.all)}보다 깁니다.` : `나머지 ${kmText(own)}는 개인이 쓴 거리입니다.`;
    rest.classList.toggle('minus', own !== null && own < 0);
    line.textContent = good ? (f.use && (f.use !== 'mix' || own >= 0) ? `${kmText(one.all)}: ${partsText({ ...one, go: one.go || 0, work: one.work || 0 })}` : kmText(one.all)) : '';
    fromSay();
    paintOften();
  }
  function fromSay() {
    if (!from.classList.contains('wrong')) {
      from.say(!old && auto.day && same(f.from, auto.from) ? `지난번(${korean(auto.day)})에 적은 계기판입니다. 다르면 고치세요.` : '');
    }
  }
  let chosen = false; // 적는 법을 손으로 골랐는지. 골랐으면 다음부터 그것으로 연다
  // 고른 것에 따라 달라지는 칸을 다시 놓는다
  function paint() {
    [from, to, km, work, go, memo].forEach((row, i) => {
      row.input.value = f[['from', 'to', 'km', 'work', 'go', 'memo'][i]];
      row.classList.contains('wrong') && row.say('');
    });
    ways.replaceChildren(choice('적는 법', [['odo', '계기판'], ['km', '거리']], f.by, (by) => {
      f.by = by;
      chosen = true;
      paint();
      (by === 'km' ? km : to).input.focus();
    }));
    [to.hidden, km.hidden] = [f.by === 'km', f.by !== 'km'];
    uses.replaceChildren(choice('쓴 일', [
      ['work', USES.work, '거래처, 현장, 회의, 납품처럼 일로 달린 것입니다.'],
      ['go', USES.go, '업무용 사용거리에 들어갑니다.'],
      ['own', USES.own, '총 주행 거리에만 들어갑니다.'],
      ['mix', '나눠 적기', '한 번에 달린 거리를 업무와 출퇴근, 개인으로 나눕니다.'],
    ], f.use, (use) => {
      f.use = use;
      update();
    }));
    update();
  }

  let sure = 0; // 아주 먼 거리를 한 번 더 확인했는지
  function save() {
    update();
    const one = made();
    if (!isDay(f.day)) {
      return day.say('날짜를 고르세요.', true);
    }
    if (one.from === null || Number.isNaN(one.from)) {
      return from.say(one.from === null ? '떠날 때 계기판을 적으세요. 모르면 도착해서 본 숫자에서 달린 거리를 뺀 것을 적으세요.' : '계기판의 숫자를 적으세요.', true);
    }
    const row = f.by === 'km' ? km : to;
    if (one.typed === null || Number.isNaN(one.typed)) {
      return row.say(f.by === 'km' ? '달린 거리를 숫자로 적으세요.' : '도착해서 본 계기판을 숫자로 적으세요.', true);
    }
    if (one.all <= 0) {
      return row.say(f.by === 'km' ? '0보다 큰 거리를 적으세요.' : `주행 전(${comma(one.from)})보다 커야 합니다. 숫자를 다시 보세요.`, true);
    }
    if (one.all > LONG && sure !== one.all) {
      sure = one.all;
      return row.say(`달린 거리가 ${kmText(one.all)}입니다. 맞으면 저장을 한 번 더 누르세요.`, true);
    }
    if (!f.use) {
      return uses.firstChild.say('무슨 일로 탔는지 고르세요.', true);
    }
    if (f.use === 'mix') {
      const wrong = Number.isNaN(one.work) ? work : Number.isNaN(one.go) ? go : null;
      if (wrong) {
        return wrong.say('거리를 숫자로 적으세요. 없으면 비워 두세요.', true);
      }
      if (!one.work && !one.go) {
        return work.say('일로 달린 거리를 적으세요. 없으면 위에서 \'개인\'을 고르세요.', true);
      }
      if (tidy(one.work + one.go) > one.all) {
        return work.say(`모두 더하면 달린 거리 ${kmText(one.all)}보다 깁니다.`, true);
      }
    }
    if (id && !tripOf(id)) { // 적는 사이에 다른 창에서 지웠다
      return replace('write', { id });
    }
    const next = {
      id: id ?? newId(),
      wrote: old?.wrote ?? Date.now(),
      car: f.car,
      day: f.day,
      who: f.who.trim().replace(/\s+/g, ' '),
      from: one.from,
      to: one.to,
      go: one.go,
      work: one.work,
      by: f.by,
      memo: f.memo.trim().replace(/\s+/g, ' '),
    };
    draft.clear();
    const { moved, undo } = putTrip(next);
    chosen && !old && f.by !== store.data.by && store.change(data => (data.by = f.by), 0);
    look(next);
    back();
    tell([`${kmText(one.all)}를 ${old ? '고쳤습니다' : '적었습니다'}.`, moved.length && `이어지는 운행 ${moved.length}개의 계기판도 맞췄습니다.`].filter(Boolean).join(' '), undo);
  }

  const view = screen(old ? '운행 고치기' : '운행 적기', '',
    draft.left && h('p.left', '적다 만 것입니다. ', button('button', old ? '처음 것으로' : '비우기', () => {
      draft.clear();
      replace('write', { id, car: at });
    })),
    form(save,
      h('div.block',
        cars.length > 1 && choice('차', cars.map(one => [one.id, one.plate || '차 번호 없음']), f.car, (car) => {
          f.car = car;
          carry();
          update();
        }),
        day, who, names),
      oftenHead, often,
      h('h2', '얼마나 달렸나요'),
      h('div.block', ways, from, to, km, h('dl.total', farName, far)),
      h('h2', '무슨 일로 탔나요'),
      h('div.block', uses, mix, memo),
      old && button('button.btn.line.del', '이 운행 지우기', () => {
        const { moved, undo } = dropTrip(id);
        draft.clear();
        back();
        tell([`${kmText(distance(old))}를 지웠습니다.`, moved.length && `이어지는 운행 ${moved.length}개의 계기판도 맞췄습니다.`].filter(Boolean).join(' '), undo);
      }),
      h('div.dock', line, h('button.btn', { type: 'submit' }, '저장'))));
  day.input.addEventListener('input', () => {
    f.day = day.input.value;
    isDay(f.day) && carry();
  });
  view.addEventListener('input', update);
  meet();
  paint();
  view.leave = draft.leave;
  return view;
}
