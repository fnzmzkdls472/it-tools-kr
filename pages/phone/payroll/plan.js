// 휴대폰 근무표에 적은 근무를 달력으로 가져오는 화면. 이 브라우저에 저장된 근무표를 읽고, 없으면 근무표에서 보관한 글을 받는다. 셈은 roster.js 에 있다
import { korean } from '../core/day.js';
import { textIn } from '../core/keep.js';
import { standalone } from '../core/local.js';
import { isIPhone } from '../core/send.js';
import { back, button, choice, field, forget, go, h, refresh, replace } from '../core/ui.js';
import { timeText } from '../../wage/month.js';
import { weekName } from '../schedule/model.js';
import { hasRoom, limit } from './gate.js';
import { CUTS, FIRST, LAST, MANY, isIn } from './model.js';
import { beforeWriting, called, lowText, mine, moneyRow, monthNav, monthText, moveOut, nameOf, picker, screen, tell, tick, weekText, won } from './parts.js';
import { KEY, NEW, compare, monthsOf, planOf, putAll } from './roster.js';
import { edit, month, setMonth, store } from './state.js';

const [ASK, NOT] = ['ask', 'not']; // 고르는 칸에서 아직 고르지 않은 것과 가져오지 않는 것
let given = null; // 붙여 넣거나 파일로 준 근무표
let chosen; // 고르던 것. 셋째 분부터 쓰는 법을 보고 돌아와도 남아 있게 화면 밖에 둔다. 모양은 compare 가 받는 것이다
const reset = () => (chosen = { picks: {}, pays: {}, firsts: {}, overs: {}, usual: false, ids: {} });
reset();

function saved() {
  try {
    return planOf(localStorage.getItem(KEY) ?? '');
  }
  catch { // 저장이 막힌 브라우저다
    return null;
  }
}
// 근무를 적은 달 가운데 when 이거나 그 뒤에서 가장 가까운 달. 뒤에 없으면 마지막 달
function near(plan, when) {
  const list = monthsOf(plan);
  return list.find(x => x >= when) ?? list[list.length - 1];
}
const nth = day => `${Number(day.slice(8))}일`;
const daysText = list => `${nameOf(list[0])} ${list.map(nth).join(', ')}`;
const markText = mark => (mark ? { gone: '결근', off: '쉼', paid: '돈 주고 쉼' }[mark.kind] ?? timeText(mark.minutes) : '정한 대로');

// when: 보던 달이 아닌 다른 달을 열 때
export function openPlan(when = month()) {
  reset();
  given = null;
  setMonth(when);
  go('plan');
}

// 휴대폰 근무표에서 '급여 계산하기'를 눌러 왔을 때. text 는 'plan-2027-01'
export function planFrom(text) {
  const [, when] = /^plan-(\d{4}-\d\d)$/.exec(text) ?? [];
  if (when) {
    const close = [FIRST, when, LAST].sort()[1];
    openPlan(close);
    close !== when && tell(`급여대장은 ${monthText(FIRST)}부터 ${monthText(LAST)}까지 적습니다.`);
  }
}

// 급여 목록에서 이 화면을 여는 줄에 쓰는 말. 근무표와 같은지 알린다
export function planWord(when) {
  const plan = saved();
  if (!plan) {
    return '휴대폰 근무표에 적은 근무를 달력에 넣습니다';
  }
  const { rows } = compare(store.data, plan, when, { most: limit() });
  const only = rows.filter(x => x.fresh || x.full || x.to === undefined).length;
  const other = rows.filter(x => x.differs && !x.fresh).length;
  return !rows.length
    ? `근무표에 ${nameOf(when)} 근무가 없습니다`
    : [other && `시간이 다른 분 ${other}명`, only && `근무표에만 있는 분 ${only}명`].filter(Boolean).join(', ') || '근무표와 같습니다';
}

// 근무표를 쓰던 분이 처음 왔을 때 열 달. 근무표가 없으면 undefined
export function planMonth() {
  const plan = saved();
  return plan ? near(plan, month()) : undefined;
}

// ---- 근무표를 받는 자리
const HOW = '근무표의 \'적은 것 보관하기\'에서 저장한 파일을 고르거나, 거기서 복사한 글을 붙여 넣으세요.';
function taker() {
  const wrong = h('p.say.minus', { role: 'status' });
  return [
    ...textIn('label.btn.line', (text) => {
      const plan = planOf(text);
      if (!plan) {
        wrong.textContent = '휴대폰 근무표에서 보관한 것이 아닙니다. 보관한 글을 처음부터 끝까지 넣으세요.';
        return;
      }
      reset();
      given = plan;
      setMonth(near(plan, month()) ?? month());
      forget();
      replace('plan');
    }),
    wrong,
  ];
}

// 읽을 근무표가 없을 때
function nothing() {
  return [
    h('p.say', '이 브라우저에 적은 휴대폰 근무표가 없습니다. 근무표를 적으면 그 시간을 여기로 가져와 급여를 계산합니다.'),
    h('a.btn', { href: '/phone/staff-schedule' }, '휴대폰 근무표 열기'),
    h('h2', '근무표를 다른 곳에 적어 두었으면'),
    h('p.small', isIPhone() && standalone() && '아이폰의 홈 화면에서 연 근무표는 여기서 보이지 않을 수 있습니다. ', HOW),
    ...taker(),
  ];
}

// ---- 한 분을 가져오면 어떻게 되는지
function result({ duty, to, old, fixed, full, fresh, before, now, person, entry, kept, out, lacks, usual, night, dark, put, changed, differs }, when) {
  if (to === undefined) {
    return [];
  }
  if (!person || fixed) {
    return [h('p', fixed ? '급여를 금액으로 적는 분이라 가져올 시간이 없습니다.' : full ? `한 달에 ${limit()}명까지 적을 수 있어서 넣지 않습니다.` : '급여대장에 넣지 않습니다.')];
  }
  const { hours, cut } = person.terms[0];
  const low = !old && now.wage > 0 && lowText(now);
  const small = (some, ...text) => some && h('p.small', text);
  const minus = (some, ...text) => some && h('p.small.minus', text);
  return [
    !fresh && !changed && !differs && h('p', '근무표와 같습니다.'),
    !fresh && changed > 0 && h('p', `달력에서 ${changed}일이 바뀝니다.`),
    differs && h('p.p-net', '실수령액 ', !fresh && before.net !== now.net && `${won(before.net)} → `, h('b', won(now.net))),
    small(!old, `이렇게 적습니다: ${weekText(hours) || '요일은 정하지 않고 날마다 적음'}, ${CUTS[cut]} 떼기.`),
    small(old && fresh, `${nameOf(when)}에도 다닌 것으로 적습니다.`),
    minus(low, low),
    small(put && night > 0, `밤 10시부터 아침 6시까지 일한 ${timeText(night)}도 적습니다. 쉬는 시간은 밤이 아닌 때로 보았습니다.`),
    small(kept.length, `직접 고친 날은 그대로 둡니다: ${nameOf(when)} ${kept.map(({ day, mark }) => `${nth(day)} ${markText(mark)}`).join(', ')}.`),
    small(dark !== undefined, `밤에 일한 시간은 직접 적은 ${timeText(night)} 그대로 둡니다(근무표로는 ${timeText(dark ?? 0)}).`),
    small(usual.length, `근무표에 시간이 없어서 정한 대로 둔 날: ${usual.length && daysText(usual)}.`),
    minus(lacks.length, `근무표에 시간이 없어서 넣지 못한 날: ${lacks.length && daysText(lacks)}. 가져온 다음 달력에서 적으세요.`),
    minus(out.length, `다니지 않은 때라 넣지 않은 날: ${out.length && daysText(out)}. 처음 나온 날이나 마지막 날을 확인하세요.`),
    small(duty.gone && !person.last, '근무표에서 뺀 분입니다. 그만두었으면 가져온 다음 마지막 날을 적으세요.'),
    minus(differs && !fresh && entry.sent && entry.sent.won !== now.net, '이미 보낸 명세서와 금액이 달라집니다.'),
  ].filter(Boolean);
}

export function plan() {
  const when = month();
  const paper = given ?? saved();
  const isNew = !store.data.people.length;
  const top = [isNew && moveOut(), isNew && beforeWriting()];
  if (!paper) {
    return screen('근무표에서 시간 가져오기', '', top, nothing());
  }

  let all;
  const views = new Map(); // 근무표의 번호 → { block, pick, wage }
  const list = h('div');
  const ask = h('div');
  const more = h('div', { role: 'status' });
  const act = button('button.btn', '', put);
  const count = () => (all = compare(store.data, paper, when, { ...chosen, most: limit() }));

  // 고른 것을 적고 다시 보인다. 커서는 누른 칸에 남긴다
  function change(key, id, value) {
    const controls = () => [...views.get(id).block.querySelectorAll('select, input')];
    const at = controls().indexOf(document.activeElement);
    chosen[key][id] = value;
    draw();
    controls()[at]?.focus({ preventScroll: true });
  }

  function choices({ to, old }) {
    const used = all.rows.map(x => x.old);
    return [
      ...to === undefined ? [[ASK, '누구인지 고르세요']] : [],
      [NEW, '새로 적기'],
      ...store.data.people.filter(one => one === old || !used.includes(one)).map(one => [one.id, `${called(one)}${isIn(one, when) ? '' : ` (${nameOf(when)}에 없는 분)`}`]),
      [NOT, '가져오지 않기'],
    ];
  }

  function line(row) {
    const { duty, to, first, kept = [], dark } = row;
    const { id, count: many, sum, since } = duty;
    const pick = field('급여대장', picker(choices(row), to === undefined ? ASK : to || NOT, value => change('picks', id, value === NOT ? '' : value)));
    pick.input.setAttribute('aria-label', `${duty.name} 님을 급여대장의 누구에게 넣을지`);
    const under = h('div.p-get', result(row, when));
    const wage = to === NEW && moneyRow('시급', row.person.terms[0].pay || '', (pay) => { // 적는 동안에는 이 칸을 다시 그리지 않는다
      chosen.pays[id] = pay;
      count();
      under.replaceChildren(...result(all.rows.find(x => x.duty.id === id), when));
    }, { hint: `${when.slice(0, 4)}년 최저시급을 적어 두었습니다. 다르면 고치세요.` });
    const ticks = [
      to === NEW && since && tick(`${korean(since)}에 처음 나온 분입니다`, Boolean(first), value => change('firsts', id, value)),
      (kept.length > 0 || dark !== undefined || chosen.overs[id]) && tick('직접 고친 것도 근무표대로 바꾸기', Boolean(chosen.overs[id]), value => change('overs', id, value)),
    ].filter(Boolean);
    const block = h('div.block.p-plan',
      h('p.p-who', mine(duty.name), h('b', `${many}일${sum ? `, ${timeText(sum)}` : ''}`)),
      pick,
      wage,
      ticks.length > 0 && h('div.p-ticks', ticks),
      under);
    views.set(id, { block, pick, wage });
    return block;
  }

  function draw() {
    count();
    const { rows, blank, idle } = all;
    const empty = blank.map(weekName).join(', ');
    const left = rows.filter(x => x.full).length;
    const many = rows.filter(x => x.differs).length;
    list.replaceChildren(...rows.map(line));
    ask.replaceChildren(...rows.some(x => x.gap)
      ? [h('div.block.p-plan', choice('빈 주', [
          [false, '안 나왔음', `${empty}에는 근무표에 아무도 없습니다. 새로 적는 분은 이때 안 나온 것으로 적습니다.`],
          [true, '똑같이 나왔음', `${empty}에는 근무표에 아무도 없습니다. 새로 적는 분은 이때도 같은 요일에 나온 것으로 적습니다.`],
        ], chosen.usual, (value) => {
          chosen.usual = value;
          draw();
          ask.querySelector(':checked').focus({ preventScroll: true });
        }))]
      : []);
    more.replaceChildren(...[
      left > 0 && h('div.notice.tip', h('p', limit() === MANY.free
        ? [`무료로는 한 달에 두 명까지라 ${left}명은 넣지 않습니다. `, button('button', '세 명부터 쓰려면', () => go('open'))]
        : `한 달에 ${MANY.people}명까지 적을 수 있어서 ${left}명은 넣지 않습니다.`)),
      rows.some(x => x.to === NEW) && h('p.small', '새로 적는 분이 월급을 받거나 떼는 돈이 다르면, 가져온 다음 이름을 눌러 \'약속 고치기\'에서 고치세요.'),
      blank.length > 0 && !rows.every(x => x.gap) && h('p.small', `근무표에 아무도 적지 않은 주는 가져오지 않습니다: ${empty}. 마저 적은 다음 다시 가져오세요.`),
      idle.length > 0 && h('div.notice.tip', h('p', h('b', `근무표에 ${nameOf(when)} 근무가 하나도 없는 분: ${idle.map(called).join(', ')}. `), '급여대장에는 정한 대로 나온 것으로 되어 있습니다. 쉬었거나 그만두었으면 목록에서 이름을 눌러 고치세요.')),
    ].filter(Boolean));
    act.textContent = many || rows.some(x => x.to === undefined) ? `${many ? `${many}명의 ` : ''}시간 가져오기` : '목록으로';
  }

  function put() {
    const { rows } = all;
    const wrong = rows.find(({ to, person }) => to === undefined || (to === NEW && !person.terms[0].pay));
    if (wrong) {
      const { pick, wage } = views.get(wrong.duty.id);
      return wrong.to === NEW ? wage.say('시급을 적으세요.', true) : pick.say('누구인지 고르세요.', true);
    }
    const some = rows.filter(x => x.differs);
    const fresh = rows.filter(x => x.fresh).map(x => x.person);
    if (fresh.length && !hasRoom(fresh)) {
      return;
    }
    const undo = edit(['people', 'months', 'aside'], data => putAll(data, rows, when));
    reset();
    back();
    some.length && tell(`${some.length}명의 ${nameOf(when)} 근무를 근무표에서 가져왔습니다.`, undo);
  }

  draw();
  const move = (next) => {
    reset();
    setMonth(next);
    refresh();
  };
  const many = all.rows.length;
  const other = near(paper, when);
  return screen('근무표에서 시간 가져오기', '', top,
    h('div.block', monthNav(when, move, many > 0 && `${given ? '가져온 근무표에' : '근무표에'} 적은 분 ${many}명`), !many && h('p.p-none', `근무표에 ${nameOf(when)} 근무가 없습니다.`)),
    many > 0 && h('p.small', '근무표대로 나온 것으로 달력을 맞춥니다. 결근했거나 시간이 달랐던 날은 가져온 다음 달력에서 고치세요.'),
    many > 0 && [list, ask, more],
    !many && other && button('button.btn', `${nameOf(other)} 근무 보기`, () => move(other)),
    h('details.p-fold', h('summary', '다른 곳에 적은 근무표에서 가져오기'),
      h('p.small', HOW),
      taker(),
      given && saved() && button('button.plain', '이 브라우저에 적은 근무표로 돌아가기', () => {
        given = null;
        move(when);
      })),
    many > 0 && h('div.dock', act));
}
