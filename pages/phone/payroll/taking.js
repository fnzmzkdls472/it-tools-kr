// 다른 도구에서 센 시간을 달력으로 가져오는 화면. 휴대폰 근무표(plan.js)와 출퇴근 기록(clock.js)이 함께 쓴다. 셈은 take.js 에 있다
// 두 도구가 다른 것은 무엇을 어떻게 읽는지와 부르는 말뿐이라, 그것만 kind 로 받는다
import { korean } from '../core/day.js';
import { back, button, choice, field, forget, go, h, refresh, replace } from '../core/ui.js';
import { timeText } from '../../wage/month.js';
import { hasRoom, limit } from './gate.js';
import { CUTS, FIRST, LAST, MANY, WAYS, isIn } from './model.js';
import { beforeWriting, called, lowText, mine, moneyRow, monthNav, monthText, moveOut, nameOf, picker, screen, tell, tick, weekText, won } from './parts.js';
import { edit, month, setMonth, store } from './state.js';
import { CLOSE, NEW, compare, putAll } from './take.js';

const [ASK, NOT, PAID] = ['ask', 'not', 'paid']; // 고르는 칸에서 아직 고르지 않은 것, 가져오지 않는 것, 월급을 받는 분으로 새로 적는 것
const nth = day => `${Number(day.slice(8))}일`;
const daysText = list => `${nameOf(list[0])} ${list.map(nth).join(', ')}`;
const spanText = list => `${korean(list[0])}${list.length > 1 ? `~${nth(list[list.length - 1])}` : ''}`;
const markText = mark => (mark ? { gone: '결근', off: '쉼', paid: '돈 주고 쉼' }[mark.kind] ?? timeText(mark.minutes) : '정한 대로');

// kind: { name 화면과 주소에 쓰는 이름, saved() 와 read(글) 은 take.js 의 source 나 null, take(read) 붙여 넣는 자리, nothing(taker) 읽을 것이 없을 때의 화면, 나머지는 말 }
// 주는 것: view 화면, open(달) 처음부터 열기, from(글) 주소로 넘어왔으면 열기, word(달) 목록의 줄에 쓰는 말, first() 처음 온 분에게 열 달
export function taking(kind) {
  const { name, title, saved } = kind;
  let given = null; // 붙여 넣거나 파일로 준 것
  let chosen; // 고르던 것. 셋째 분부터 쓰는 법을 보고 돌아와도 남아 있게 화면 밖에 둔다. 모양은 compare 가 받는 것이다
  const reset = () => (chosen = { picks: {}, ways: {}, pays: {}, firsts: {}, overs: {}, whys: {}, usual: false, ids: {} });
  reset();

  // 나온 날이 있는 달 가운데 when 이거나 그 뒤에서 가장 가까운 달. 뒤에 없으면 마지막 달
  const near = ({ months }, when) => months.find(x => x >= when) ?? months[months.length - 1];

  // when: 보던 달이 아닌 다른 달을 열 때
  function open(when = month()) {
    reset();
    given = null;
    setMonth(when);
    go(name);
  }

  // 그 도구에서 '급여 계산하기'를 눌러 왔을 때. text 는 'plan-2027-01'
  function from(text) {
    const [, when] = new RegExp(`^${name}-(\\d{4}-\\d\\d)$`).exec(text) ?? [];
    if (when) {
      const close = [FIRST, when, LAST].sort()[1];
      open(close);
      close !== when && tell(`급여대장은 ${monthText(FIRST)}부터 ${monthText(LAST)}까지 적습니다.`);
    }
  }

  // 급여 목록에서 이 화면을 여는 줄에 쓰는 말. 달력과 같은지 알린다
  function word(when) {
    const source = saved();
    if (!source) {
      return kind.offer;
    }
    const { rows } = compare(store.data, source, when, { most: limit() });
    const only = rows.filter(x => x.fresh || x.full || x.to === undefined).length;
    const other = rows.filter(x => x.differs && !x.fresh && (x.changed || x.before.net !== x.now.net)).length;
    return !rows.length
      ? kind.none(when)
      : [other && `시간이 다른 분 ${other}명`, only && kind.only(only)].filter(Boolean).join(', ') || (rows.some(x => x.stamped?.length) ? '출퇴근 기록에서 가져온 시간을 씁니다' : kind.same);
  }

  // 그 도구를 쓰던 분이 처음 왔을 때 열 달. 읽을 것이 없으면 undefined
  function first() {
    const source = saved();
    return source ? near(source, month()) : undefined;
  }

  // ---- 붙여 넣는 자리
  function taker() {
    const wrong = h('p.say.minus', { role: 'status' });
    return [
      ...kind.take((text) => {
        const source = kind.read(text);
        if (!source) {
          wrong.textContent = kind.wrong;
          return;
        }
        reset();
        given = source;
        setMonth(near(source, month()) ?? month());
        forget();
        replace(name);
      }),
      wrong,
    ];
  }

  // ---- 한 분을 가져오면 어떻게 되는지
  function result(row, when) {
    const { duty, to, old, fixed, full, fresh, before, now, person, entry, kept, stamped, out, lacks, usual, half, close, even, night, dark, put, changed, differs } = row;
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
      !fresh && !changed && h('p', `${stamped.length ? '달력은 그대로입니다' : kind.same}.`),
      !fresh && changed > 0 && h('p', `달력에서 ${changed}일이 바뀝니다.`),
      differs && h('p.p-net', '실수령액 ', !fresh && before.net !== now.net && `${won(before.net)} → `, h('b', won(now.net))),
      small(!old, `이렇게 적습니다: ${weekText(hours) || '요일은 정하지 않고 날마다 적음'}, ${CUTS[cut]} 떼기.`),
      small(old && fresh, `${nameOf(when)}에도 다닌 것으로 적습니다.`),
      minus(low, low),
      small(put && now.five && night > 0, `밤 10시부터 아침 6시까지 일한 ${timeText(night)}도 적습니다.${kind.night}`),
      small(stamped.length, `출퇴근 기록에서 가져온 ${stamped.length}일은 그대로 둡니다. 짜 둔 시간보다 찍힌 시간이 맞습니다.`),
      small(kept.length, `직접 고친 날은 그대로 둡니다: ${nameOf(when)} ${kept.map(({ day, mark }) => `${nth(day)} ${markText(mark)}`).join(', ')}.`),
      small(dark !== undefined, `밤에 일한 시간은 직접 적은 ${timeText(night)} 그대로 둡니다(${kind.by} ${timeText(dark ?? 0)}).`),
      small(even && close.length, `정한 시간과 ${CLOSE}분 안쪽으로 달라 정한 대로 적은 날: ${even && close.length && daysText(close.map(x => x.day))}.`),
      small(half.length, `반차라고 적힌 날은 일한 시간만 넣습니다: ${half.length && daysText(half)}. 쉰 시간에도 돈을 주면 가져온 다음 달력에서 고치세요.`),
      small(usual.length, `${kind.unknown} 정한 대로 둔 날: ${usual.length && daysText(usual)}.`),
      minus(lacks.length, `${kind.unknown} 넣지 못한 날: ${lacks.length && daysText(lacks)}. 가져온 다음 달력에서 적으세요.`),
      minus(out.length, `다니지 않은 때라 넣지 않은 날: ${out.length && daysText(out)}. 처음 나온 날이나 마지막 날을 확인하세요.`),
      small(duty.gone && !person.last, `${kind.gone(duty)} 그만두었으면 가져온 다음 마지막 날을 적으세요.`),
      minus(differs && !fresh && entry.sent && entry.sent.won !== now.net, '이미 보낸 명세서와 금액이 달라집니다.'),
    ].filter(Boolean);
  }

  function view() {
    const when = month();
    const source = given ?? saved();
    const isNew = !store.data.people.length;
    const top = [isNew && moveOut(), isNew && beforeWriting()];
    if (!source) {
      return screen(title, '', top, kind.nothing(taker));
    }

    let all;
    const views = new Map(); // 그 도구의 번호 → { block, pick, wage }
    const list = h('div');
    const ask = h('div');
    const more = h('div', { role: 'status' });
    const act = button('button.btn', '', put);
    const count = () => (all = compare(store.data, source, when, { ...chosen, most: limit() }));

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
        [NEW, '새로 적기 (시급)'],
        [PAID, '새로 적기 (월급)'],
        ...store.data.people.filter(one => one === old || !used.includes(one)).map(one => [one.id, `${called(one)}${isIn(one, when) ? '' : ` (${nameOf(when)}에 없는 분)`}`]),
        [NOT, '가져오지 않기'],
      ];
    }

    function line(row) {
      const { duty, to, old, first: start, kept = [], stamped = [], empty = [], why, now, dark } = row;
      const hasClock = kind.name === 'plan' && Object.entries(old?.marks ?? {}).some(([day, x]) => x.clock && day.startsWith(when)); // 이달에 출퇴근 기록에서 가져온 날이 있다
      const { id, count: many, sum, since } = duty;
      const way = to === NEW ? row.person.terms[0].way : '';
      const choose = (value) => {
        const next = { [NEW]: 'hour', [PAID]: 'month' }[value];
        if (next && next !== (chosen.ways[id] ?? 'hour')) {
          chosen.ways[id] = next;
          delete chosen.pays[id];
        }
        change('picks', id, { [NOT]: '', [PAID]: NEW }[value] ?? value);
      };
      const pick = field('급여대장', picker(choices(row), to === undefined ? ASK : way === 'month' ? PAID : to || NOT, choose));
      pick.input.setAttribute('aria-label', `${duty.name} 님을 급여대장의 누구에게 넣을지`);
      const under = h('div.p-get', result(row, when));
      const wage = to === NEW && moneyRow(WAYS[way], row.person.terms[0].pay || '', (pay) => { // 적는 동안에는 이 칸을 다시 그리지 않는다
        chosen.pays[id] = pay;
        count();
        under.replaceChildren(...result(all.rows.find(x => x.duty.id === id), when));
      }, way === 'hour' ? { hint: `${when.slice(0, 4)}년 최저시급을 적어 두었습니다. 다르면 고치세요.` } : { placeholder: '예: 2,500,000' });
      const lost = empty.length > 0 && field('기록 없는 날', picker([
        ['off', '쉬기로 한 날'],
        ['gone', '결근'],
        ['paid', now.five ? '연차' : '돈 주고 쉰 날'],
        ['work', '나왔는데 안 찍음'],
      ], why, value => change('whys', id, value)), { hint: `${daysText(empty)}. ${to === NEW ? '늘 나오던' : '나오기로 한'} 요일인데 기록이 없습니다.` });
      const ticks = [
        to === NEW && since && tick(`${korean(since)}에 처음 나온 분입니다`, Boolean(start), value => change('firsts', id, value)),
        (kept.length > 0 || stamped.length > 0 || dark !== undefined || chosen.overs[id]) && tick(hasClock ? '출퇴근 기록과 직접 고친 것도 근무표대로 바꾸기' : kind.over, Boolean(chosen.overs[id]), value => change('overs', id, value)),
      ].filter(Boolean);
      const block = h('div.block.p-plan',
        h('p.p-who', mine(duty.name), h('b', `${many}일${sum ? `, ${timeText(sum)}` : ''}`)),
        pick,
        wage,
        lost,
        ticks.length > 0 && h('div.p-ticks', ticks),
        under);
      views.set(id, { block, pick, wage });
      return block;
    }

    // 모두에게 한 번만 묻는 것. key 는 chosen 의 이름이다
    const once = (key, label, value, options) => h('div.block.p-plan', { 'data-ask': key }, choice(label, options, value, (next) => {
      chosen[key] = next;
      draw();
      ask.querySelector(`[data-ask=${key}] :checked`)?.focus({ preventScroll: true });
    }));

    function draw() {
      count();
      const { rows, blank, idle, early } = all;
      const away = blank.length ? kind.blank(blank) : '';
      const left = rows.filter(x => x.full).length;
      const many = rows.filter(x => x.differs).length;
      const hasOld = rows.some(x => x.old);
      const firsts = rows.filter(x => x.early).map(x => x.person.terms[0].hours.some(Boolean)); // 요일을 정한 분인지
      const closes = rows.reduce((n, x) => n + (x.close?.length ?? 0), 0);
      list.replaceChildren(...rows.map(line));
      ask.replaceChildren(...[
        closes > 0 && once('even', '몇 분 다르게 찍힌 날', rows.some(x => x.even), [
          [false, '찍힌 대로', `정한 시간과 ${CLOSE}분 안쪽으로 다르게 찍힌 날이 모두 ${closes}일입니다. 찍힌 시간을 그대로 급여에 넣습니다.`],
          [true, '정한 대로', '일찍 와서 기다린 몇 분처럼 일하지 않은 시간일 때만 고르세요. 일한 시간은 몇 분이라도 급여에 넣어야 합니다.'],
        ]),
        rows.some(x => x.gap) && once('usual', kind.gap, chosen.usual, [
          [false, '안 나왔음', `${kind.away(away)} 새로 적는 분은 이때 안 나온 것으로 적습니다.`],
          [true, '똑같이 나왔음', `${kind.away(away)} 새로 적는 분은 이때도 같은 요일에 나온 것으로 적습니다.`],
        ]),
      ].filter(Boolean));
      more.replaceChildren(...[
        left > 0 && h('div.notice.tip', h('p', limit() === MANY.free
          ? [`무료로는 한 달에 두 명까지라 ${left}명은 넣지 않습니다. `, button('button', '세 명부터 쓰려면', () => go('open'))]
          : `한 달에 ${MANY.people}명까지 적을 수 있어서 ${left}명은 넣지 않습니다.`)),
        rows.some(x => x.to === NEW) && h('p.small', '새로 적는 분의 요일, 떼는 돈, 처음 나온 날이 다르면, 가져온 다음 이름을 눌러 \'약속 고치기\'에서 고치세요.'),
        firsts.includes(true) && h('p.small', `첫 주의 ${spanText(early)}은 ${kind.lost} 새로 적는 분은 정한 요일에 나온 것으로 봅니다. 다르면 가져온 다음 달력에서 고치세요. 그 주의 주휴수당이 달라집니다.`),
        firsts.includes(false) && h('p.small', `요일을 정하지 않은 분이 첫 주의 ${spanText(early)}에도 일했으면 가져온 다음 달력에 적으세요. 그 주의 주휴수당이 달라집니다.`),
        blank.length > 0 && (hasOld || !rows.some(x => x.gap)) && h('p.small', kind.rest(away, hasOld)), // 새로 적는 분뿐이면 위에서 고르는 자리에 이미 적혀 있다
        idle.length > 0 && h('div.notice.tip', h('p', h('b', `${kind.idle(when)}: ${idle.map(called).join(', ')}. `), '급여대장에는 정한 대로 나온 것으로 되어 있습니다. 쉬었거나 그만두었으면 목록에서 이름을 눌러 고치세요.')),
      ].filter(Boolean));
      act.textContent = many || rows.some(x => x.to === undefined) ? `${many ? `${many}명의 ` : ''}시간 가져오기` : '목록으로';
    }

    function put() {
      const { rows } = all;
      const wrong = rows.find(({ to, person }) => to === undefined || (to === NEW && !person.terms[0].pay));
      if (wrong) {
        const { pick, wage } = views.get(wrong.duty.id);
        return wrong.to === NEW ? wage.say(`${WAYS[wrong.person.terms[0].way]}을 적으세요.`, true) : pick.say('누구인지 고르세요.', true);
      }
      const some = rows.filter(x => x.differs);
      const fresh = rows.filter(x => x.fresh).map(x => x.person);
      if (fresh.length && !hasRoom(fresh)) {
        return;
      }
      const undo = edit(['people', 'months', 'aside'], data => putAll(data, all, when));
      reset();
      back();
      some.length && tell(kind.done(some.length, when), undo);
    }

    draw();
    const move = (next) => {
      reset();
      setMonth(next);
      refresh();
    };
    const many = all.rows.length;
    const other = near(source, when);
    return screen(title, '', top,
      h('div.block', monthNav(when, move, many > 0 && kind.many(many, Boolean(given))), !many && h('p.p-none', `${kind.none(when)}.`)),
      many > 0 && kind.lead(source),
      many > 0 && [list, ask, more],
      !many && other && button('button.btn', kind.other(other), () => move(other)),
      h('details.p-fold', h('summary', kind.fold),
        kind.how(),
        taker(),
        kind.back && given && saved() && button('button.plain', kind.back, () => {
          given = null;
          move(when);
        })),
      many > 0 && h('div.dock', act));
  }

  return { view, open, from, word, first };
}
