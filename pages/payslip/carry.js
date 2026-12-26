// 앞에서 적던 것을 새로 연 대장에 옮긴다. 다른 회사, 다른 달의 것이 말없이 찍히지 않게 가리는 일은 모두 여기서 한다
import { flat } from './labels.js';
import { finder, isLasting, isOnce, isOther } from './store.js';

// 앞의 사람 번호 → 이번의 사람 번호. signs 차례로 견주고, 한 분으로 정해지지 않으면 잇지 않는다
function pair(old, people, signs) {
  const [to, taken] = [new Map(), new Set()];
  signs.forEach((sign) => {
    const [before, now] = [old, people].map((list) => {
      const found = new Map();
      list.forEach((x) => {
        const key = sign(x);
        key && found.set(key, [...found.get(key) ?? [], x.i]);
      });
      return found;
    });
    before.forEach((some, key) => {
      const same = now.get(key) ?? [];
      if (some.length === 1 && same.length === 1 && !to.has(some[0]) && !taken.has(same[0])) {
        to.set(some[0], same[0]);
        taken.add(same[0]);
      }
    });
  });
  return to;
}
// 같은 표를 다시 읽었을 때는 줄이 같으면 같은 분이다
export const byRow = (old, people) => pair(old, people, [x => `${x.table}|${x.at}|${x.name}`]);
// 고친 대장에서는 사번과 이름, 생년월일과 이름, 한 분뿐인 이름 차례로 본다. 사번은 줄 번호이기도 해서 그것만 같은 분은 잇지 않는다
export const byName = (old, people) => pair(old, people, [x => x.id && `${x.id}|${flat(x.name)}`, x => x.birth && `${x.birth}|${flat(x.name)}`, x => flat(x.name)]);

// 사람마다 적은 것을 이번 번호로 옮긴다. 사람이 빠지거나 늘면 번호가 밀린다
export function renumber({ typed, marks, left, forced, given }, to, keep = () => true) {
  const moved = list => list.map(([i, x]) => [to.get(Number(i)), x]).filter(([i]) => i !== undefined);
  const [out, sure] = [left, forced].map(set => new Set(moved(Array.from(set, i => [i])).map(([i]) => i)));
  return {
    typed: Object.fromEntries(Object.entries(typed).flatMap(([key, value]) => {
      const [, label, i, what] = key.match(/^([^]*)\|(\d+)\|(n|text)$/);
      const next = to.get(Number(i));
      return next === undefined || !keep({ label, what, value }, Number(i), next) ? [] : [[`${label}|${next}|${what}`, value]];
    })),
    marks: Object.fromEntries(moved(Object.entries(marks))),
    left: out,
    forced: sure,
    given: new Map(moved(Array.from(given))),
  };
}

// 앞에서 적던 대장(old)이 이 대장의 고치기 앞의 것인지. 'same' 같은 회사의 같은 달 것, 'maybe' 달이 적혀 있지 않아 다음 달 것일 수도 있음
export function kinOf(old, { month, bonus, firm, people }, isEdit = false) {
  const names = new Set(people.map(x => flat(x.name)));
  const both = old.people.filter(x => names.has(flat(x.name))).length * 2;
  const isNear = old.firm && firm ? both >= old.people.length : both > Math.max(old.people.length, people.length); // 회사 이름을 모르면 거의 모두 같은 분이어야 한다
  return old.month !== month || old.bonus !== bonus || isOther(old.firm, firm) || !isNear ? '' : month || isEdit ? 'same' : 'maybe';
}

const paidOf = ({ earn }, label) => earn.filter(x => x.label === label).reduce((sum, x) => sum + x.won, 0);
// 앞에서 적은 것 가운데 이 대장에 그대로 써도 되는 것. 금액이 달라진 분의 시간, 숫자가 든 글, 대장에 새로 적힌 날은 옮기지 않는다
export function carried(old, pack, isSure) {
  const { people } = pack;
  const to = byName(old.people, people);
  const before = new Map(Array.from(to, ([i, next]) => [next, old.people[i]]));
  const isNamed = finder(people.map(x => x.name));
  const isSteady = label => people.every(x => !paidOf(x, label) || (before.has(x.i) && paidOf(before.get(x.i), label) === paidOf(x, label)));
  const { typed, marks, given } = renumber(old, to, ({ label, what, value }, a, b) => paidOf(old.people[a], label) === paidOf(people[b], label) && (isSure || what === 'n' || !isOnce(value)));
  const { firm, month, payday, note } = old.head;
  return {
    typed,
    marks,
    given: isSure ? given : new Map(),
    // 빼신 분이 안 보이는데 모르는 분이 있으면, 이름을 고쳐 적으신 것일 수 있다. 말없이 넣지 않게 알린다
    lost: before.size < people.length ? old.people.filter(x => old.left.has(x.i) && !x.hidden && !to.has(x.i)).map(x => x.name) : [],
    // 뺀 분은 그대로 빼 둔다. 다만 이번에 새로 숨긴 줄의 분은 빼고, 숨겼다가 다시 보이게 한 줄의 분은 넣는다
    left: new Set(people.filter((x) => {
      const was = before.get(x.i);
      return was && Boolean(was.hidden) === Boolean(x.hidden) ? old.left.has(was.i) : x.hidden;
    }).map(x => x.i)),
    items: Object.fromEntries(Object.entries(old.items).map(([label, { text, ...x }]) => [label, text && ((isSure && isSteady(label)) || isLasting(text, isNamed)) ? { ...x, text } : x])),
    // 회사 이름과 준 날은 대장에 적힌 것이 그대로일 때만 고쳐 적으신 것을 쓴다
    head: isSure ? { firm: flat(old.firm) === flat(pack.firm) ? firm : undefined, month, payday: old.payday === pack.payday ? payday : undefined, note } : {},
  };
}
