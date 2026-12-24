// 이름, 전화, 주소, 상품이 줄줄이 적힌 글을 어디서 나누어야 한 분씩이 되는지 찾는다.
// 나눌 수 있는 모든 길에 값을 매겨 가장 싼 길을 고르고, 그만큼 그럴듯한 다른 길이 있으면 헷갈리는 곳으로 적는다.
// 조각: { kind: S 보내는 분, N 이름, P 전화, A 주소, I 상품, text, gap: 앞 조각과의 사이, numbered: 번호로 시작한 줄 }
const INSIDE = { same: 0, next: 0, bubble: 0.5, blank: 1.5, turn: 3, rule: 8 }; // 한 주문 안에 이런 사이가 있을 때
const BETWEEN = { same: 8, next: 1, bubble: 0.5, blank: 0, turn: 0, rule: 0 }; // 이런 사이에서 주문을 나눌 때
const MISSING = { N: 3, P: 3, A: 5, I: 2 };
const MOST = 14; // 한 주문에 드는 조각의 가장 많은 수
const ALIKE = 1.3; // 다른 길과 값이 이만큼도 벌어지지 않으면 헷갈리는 것
const WAYS = 32; // 적는 차례: 이름-전화, 이름-주소, 전화-주소, 상품이 앞인지, 보내는 분이 앞인지

// 조각 i 부터 j 까지를 한 주문으로 볼 때의 값. order[b] 는 적는 차례마다 어긋난 만큼
function weigh(list, wantItems) {
  return list.map((_, i) => {
    const row = [];
    const seen = { S: 0, N: 0, P: 0, A: 0, I: 0 };
    const texts = { N: new Set(), P: new Set(), A: new Set(), S: new Set() };
    const order = Array.from({ length: 5 }, () => [0, 0]);
    const pairs = new Set();
    let [inner, extra] = [0, 0];
    const mark = (first, then) => { // first 가 then 보다 앞에 있다
      if (pairs.has(first + then)) {
        return;
      }
      pairs.add(first + then);
      const plain = ['NP', 'NA', 'PA'].indexOf(first + then);
      const turned = ['PN', 'AN', 'AP'].indexOf(first + then);
      plain >= 0 && (order[plain][1] += 1);
      turned >= 0 && (order[turned][0] += 1);
      if (first === 'S' || then === 'S') {
        order[4][first === 'S' ? 1 : 0] += 0.6;
      }
      else if (first === 'I' || then === 'I') {
        order[3][first === 'I' ? 1 : 0] += 0.8;
      }
    };
    for (let j = i; j < Math.min(list.length, i + MOST); j++) {
      const { kind, text, gap, numbered } = list[j];
      if (j > i) {
        inner += INSIDE[gap] + (numbered ? 8 : 0);
      }
      Object.keys(seen).forEach(x => seen[x] && x !== kind && mark(x, kind));
      if (kind !== 'I' && seen[kind] && !texts[kind].has(text)) {
        extra += kind === 'A' ? 1000 : kind === 'N' ? 7 : kind === 'S' ? 5 : seen.P > 1 ? 10 : list[j - 1].kind === 'P' ? 1 : 6;
      }
      texts[kind]?.add(text);
      seen[kind] += 1;
      const lack = Object.entries(MISSING).reduce((sum, [x, n]) => sum + (seen[x] || (x === 'I' && !wantItems) ? 0 : n), 0);
      row.push({ base: 0.5 + inner + extra + lack, order: order.map(x => [...x]) });
    }
    return row;
  });
}

// → { groups: [[처음, 끝+1]], unsure: 헷갈리는 묶음의 번호 }
export function split(list) {
  const n = list.length;
  if (!n) {
    return { groups: [], unsure: new Set() };
  }
  const lots = list.filter((x, i) => x.kind === 'I' && list[i - 1]?.kind !== 'I').length;
  const rows = weigh(list, lots > 1);
  const cut = i => i === 0 || i === n ? 0 : list[i].numbered ? 0 : BETWEEN[list[i].gap];
  const cost = (row, way) => row.base + row.order.reduce((sum, x, b) => sum + x[(way >> b) & 1], 0);
  const far = () => list.map(() => Number.POSITIVE_INFINITY);
  const [without, withCut] = [far(), far()];
  let best = Number.POSITIVE_INFINITY;
  let path = [];
  for (let way = 0; way < WAYS; way++) {
    const costs = rows.map(row => row.map(x => cost(x, way)));
    const [front, back, from] = [[0], far().concat(0), []];
    for (let j = 1; j <= n; j++) {
      front[j] = Number.POSITIVE_INFINITY;
      for (let i = Math.max(0, j - MOST); i < j; i++) {
        const now = front[i] + cut(i) + costs[i][j - i - 1];
        if (now < front[j]) {
          [front[j], from[j]] = [now, i];
        }
      }
    }
    for (let i = n - 1; i >= 0; i--) {
      costs[i].forEach((x, k) => {
        back[i] = Math.min(back[i], x + cut(i + k + 1) + back[i + k + 1]);
      });
    }
    costs.forEach((row, i) => row.forEach((x, k) => {
      const whole = front[i] + cut(i) + x + cut(i + k + 1) + back[i + k + 1];
      for (let at = i + 1; at <= i + k; at++) {
        without[at] = Math.min(without[at], whole);
      }
    }));
    for (let at = 1; at < n; at++) {
      withCut[at] = Math.min(withCut[at], front[at] + cut(at) + back[at]);
    }
    if (front[n] < best - 1e-9) {
      best = front[n];
      path = [];
      for (let at = n; at > 0; at = from[at]) {
        path.unshift([from[at], at]);
      }
    }
  }
  const starts = new Set(path.map(([a]) => a));
  const unsure = new Set();
  const groupOf = at => path.findIndex(([a, b]) => at >= a && at < b);
  for (let at = 1; at < n; at++) {
    if ((starts.has(at) ? without : withCut)[at] - best < ALIKE) {
      unsure.add(groupOf(at));
      starts.has(at) && unsure.add(groupOf(at) - 1);
    }
  }
  return { groups: path, unsure };
}
