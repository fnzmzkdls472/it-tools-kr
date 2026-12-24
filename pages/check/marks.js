// 두 식을 견주어 바뀐 자리를 찾는다. [[글, 바뀌었는지], …]
const pieces = text => text.match(/"(?:[^"]|"")*"|[$A-Za-z_가-힣][\w$.가-힣]*|\d+(?:\.\d+)?|\s+|./g) ?? [];

export function marks(from, to) {
  const [a, b] = [pieces(from), pieces(to)];
  if (!from || a.length * b.length > 250000) {
    return [[to, false]];
  }
  // 가장 긴 같은 차례
  const long = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let k = b.length - 1; k >= 0; k--) {
      long[i][k] = a[i] === b[k] ? long[i + 1][k + 1] + 1 : Math.max(long[i + 1][k], long[i][k + 1]);
    }
  }
  const list = [];
  const add = (text, changed) => {
    const last = list[list.length - 1];
    last && last[1] === changed ? (last[0] += text) : list.push([text, changed]);
  };
  let [i, k] = [0, 0];
  while (k < b.length) {
    if (i < a.length && a[i] === b[k]) {
      add(b[k], false);
      i += 1;
      k += 1;
    }
    else if (i < a.length && long[i + 1][k] >= long[i][k + 1]) {
      i += 1;
    }
    else {
      add(b[k], true);
      k += 1;
    }
  }
  return list;
}
