// 잘못 하나가 여러 검사에 걸린다. 같은 말을 두 번 하지 않게 까닭 하나로 모은다
export function join(found) {
  const get = id => found.find(x => x.id === id);
  const places = id => get(id)?.places ?? [];
  const error = get('error');
  // 이미 다른 까닭으로 설명한 오류 칸을 뺀다. 뺀 칸을 준다
  const take = test => (error?.groups ?? []).flatMap((group) => {
    const gone = group.places.filter(p => test(p, group));
    group.places = group.places.filter(p => !gone.includes(p));
    group.follow -= gone.reduce((n, p) => n + p.follow, 0);
    return gone;
  });
  const key = p => `${p.sheet}|${p.row}|${p.col}`;

  if (get('loop')) {
    take((p, { why }) => why === 'loop');
  }
  // $ 가 없어서 범위가 밀린 줄에서 못 찾은 것
  places('slides').forEach((one) => {
    one.lost = take((p, { why }) => why === 'outside' && p.sheet === one.sheet && p.col === one.col && p.row >= one.row && p.row <= one.last.row);
  });
  // 비슷한 것을 찾으라고 해서 못 찾은 것
  const near = new Set(places('near').map(key));
  if (near.size) {
    get('near').lost = take((p, { why }) => why === 'na' && near.has(key(p)));
  }
  // 범위가 모자라서 못 찾은 것. 범위를 늘리는 식 하나로 모두 고친다
  const short = get('short');
  if (short) {
    const askew = new Set(places('askew').map(x => x.formula));
    short.places = short.places.filter(one => !askew.has(one.formula));
    (error?.groups ?? []).filter(x => x.why === 'outside').forEach((group) => {
      const one = short.places.find(x => !x.adds && x.better && group.places.every(p => x.holds(p) && p.other.sheet === x.there));
      if (one) {
        group.wide = one;
        short.places = short.places.filter(x => x !== one);
      }
    });
    short.count = short.places.length;
  }
  // 다르게 적은 이름 가운데 그 때문에 이미 오류가 난 것
  const spelling = get('spelling');
  if (spelling) {
    const told = new Set((error?.groups ?? []).filter(x => x.why === 'space' || x.why === 'alike').flatMap(x => x.places.flatMap(p => [p.want, p.other.shown])));
    spelling.places = spelling.places.filter(x => !told.has(x.shown));
    spelling.count = spelling.places.length;
  }
  // 단가, 규격, 단위처럼 같은 말을 여러 열에서 찾다가 모두 못 찾은 것
  if (error) {
    const wants = new Map();
    error.groups = error.groups.filter((group) => {
      if (!group.places.length) {
        return false;
      }
      const same = group.why === 'none' && [group.places[0].sheet, ...Array.from(new Set(group.places.map(x => String(x.want)))).sort()].join('\n');
      const first = same && wants.get(same);
      if (first) {
        first.places.push(...group.places);
        first.follow += group.follow;
        return false;
      }
      same && wants.set(same, group);
      return true;
    });
    error.starts = error.groups.reduce((n, x) => n + x.places.length, 0);
  }
  return found.filter(x => x.count && (x.id !== 'error' || x.groups.length));
}
