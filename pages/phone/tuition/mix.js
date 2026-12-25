// 읽은 명단(roster.js)을 목록에 넣기 전에 나눈다: 새로 넣을 아이, 이미 있어서 고칠 아이, 넣지 않을 아이
import { TUITION, blankYear, yearOf } from './model.js';
import { doubtText } from './why.js';

const total = ({ won, extra }) => [...won, ...extra.map(x => x.won)].reduce((a, b) => a + b, 0);

// '한 아이로 합치기'를 누른 이름들을 하나로 더한다
function joined(kids, names) {
  const all = [];
  kids.forEach((kid) => {
    const same = names.includes(kid.name) && all.find(x => x.name === kid.name);
    if (!same) {
      all.push({ ...kid, doubts: names.includes(kid.name) ? kid.doubts.filter(x => x.kind !== 'same') : kid.doubts });
      return;
    }
    Object.assign(same, {
      won: same.won.map((n, i) => n + kid.won[i]),
      extra: [...same.extra, ...kid.extra],
      parent: same.parent || kid.parent,
      fee: Math.max(same.fee, kid.fee),
      old: same.old && kid.old,
      doubts: [...same.doubts, ...kid.doubts.filter(x => x.kind !== 'same')].filter(x => x.kind !== 'none'),
    });
  });
  return all;
}

// 올해 입학한 아이는 1월과 2월에 낸 것만 남긴다
function untilSchool(kid) {
  const won = kid.won.map((n, i) => (i < 2 ? n : 0));
  const cut = won.some((n, i) => n !== kid.won[i]);
  return { ...kid, won, cut, doubts: [...kid.doubts, kid.extra.length > 0 && { kind: 'enter' }].filter(Boolean) };
}

// 이름이 같은 아이 가운데 보호자가 같거나, 한쪽의 보호자를 모르는 아이
function known(kid, kids, used) {
  const all = kids.filter(x => x.name === kid.name && !used.has(x.id));
  return all.find(x => x.parent && x.parent === kid.parent) ?? all.find(x => !x.parent || !kid.parent);
}
const same = (a, b) => JSON.stringify([a.won, a.extra]) === JSON.stringify([b.won, b.extra]);

// got: roster 가 준 것, kids: 목록에 있는 아이들
// choices: { join 하나로 합칠 이름들, old 나이가 넘은 아이도 넣을지, all 입학한 뒤에 낸 것도 넣을지 }
// → { list: [{ id 이미 있는 아이(새 아이면 빈 글), who: { name, parent, relation, fee }, year: 그해의 자료, doubts: 까닭들, was: 고치기 전의 그해 }],
//     kept: 이미 있고 달라진 것이 없는 아이 수, none: 낸 돈이 없는 아이의 이름들, old: 나이가 넘어 뺀 아이의 이름들, cut: 입학하기 전 것만 남긴 아이의 이름들 }
export function mix(got, kids, year, { join = [], old = false, all = false } = {}) {
  const used = new Set();
  const out = { list: [], kept: 0, none: [], old: [], cut: [] };
  joined(got.kids, join).forEach((one) => {
    const kid = one.fresh && !all ? untilSchool(one) : one;
    if (one.old && !old && total(one)) {
      out.old.push(one.name);
      return;
    }
    kid.cut && total(kid) && out.cut.push(kid.name);
    const found = known(kid, kids, used);
    found && used.add(found.id);
    const was = found && yearOf(found, year);
    // 이 명단이 다룬 달만 바꾼다. 한 해 합계는 달마다 적은 것과 함께 두면 두 번 더해진다
    const next = {
      won: kid.won.map((n, i) => (got.covers.includes(i + 1) || !was ? n : was.won[i])),
      extra: [...(was?.extra ?? []).filter(x => x.what !== TUITION), ...kid.extra],
    };
    if (!total(next) && !(was && total(was))) {
      out.none.push(kid.name);
      return;
    }
    if (was && same(was, next)) {
      out.kept += 1;
      return;
    }
    const doubts = kid.doubts.filter(x => x.kind !== 'none' && !(x.kind === 'fee' && !total(next)));
    out.list.push({
      id: found?.id ?? '',
      who: { name: kid.name, parent: kid.parent || found?.parent || '', relation: kid.parent ? kid.relation : found?.relation ?? kid.relation, fee: kid.fee || found?.fee || 0 },
      year: { ...blankYear(), ...next, look: doubts.map(doubtText) },
      doubts,
      was,
    });
  });
  return out;
}
