// 쉼표나 탭으로 나눈 글(CSV)을 줄과 칸으로 나눈다. 따옴표를 잘못 닫은 파일도 읽는다
const MOST = 32767; // 엑셀 칸 하나에 담을 수 있는 글자. 따옴표 안이 이보다 길면 닫히지 않은 따옴표로 본다
const SIGNS = [',', '\t', ';', '|'];

// from 부터 줄을 하나씩 부른다: row(칸들). most 줄까지만 읽고, 다음에 읽을 자리를 준다. 다 읽었으면 -1
export function scan(text, sign, row, { from = 0, most = Number.POSITIVE_INFINITY } = {}) {
  const end = text.length;
  let [at, count, sep, line] = [from, 0, -2, -2];
  // at 뒤의 첫 나눔 기호와 줄바꿈. 찾은 자리를 기억해 두고 지나쳤을 때만 다시 찾는다
  const find = (char, was, start) => {
    if (was >= start || was === end) {
      return was;
    }
    const found = text.indexOf(char, start);
    return found < 0 ? end : found;
  };
  while (at < end && count < most) {
    const cells = [];
    for (let open = true; open;) {
      let [start, some] = [at, ''];
      if (text[at] === '"') {
        // 뒤에 나눔 기호나 줄바꿈이 오는 따옴표가 닫는 따옴표다. "" 는 따옴표 하나다
        let close = at;
        do {
          close = text.indexOf('"', close + 1);
          while (close >= 0 && text[close + 1] === '"') {
            close = text.indexOf('"', close + 2);
          }
        } while (close >= 0 && close + 1 < end && text[close + 1] !== sign && text[close + 1] !== '\n' && text[close + 1] !== '\r' && close - at < MOST);
        if (close > at && close - at <= MOST) {
          some = text.slice(at + 1, close).replaceAll('""', '"').replace(/\r\n?/g, '\n');
          start = close + 1;
        }
      }
      sep = find(sign, sep, start);
      line = find('\n', line, start);
      const stop = Math.min(sep, line);
      const rest = text.slice(start, stop);
      open = sep < line;
      cells.push(some + (open || !rest.endsWith('\r') ? rest : rest.slice(0, -1)));
      at = stop + 1;
    }
    row(cells);
    count += 1;
  }
  return at < end ? at : -1;
}

// 옛 맥에서 만든 파일은 줄을 \r 로만 바꾼다
export const lines = text => text.includes('\n') || !text.includes('\r') ? text : text.replaceAll('\r', '\n');

// 무엇으로 나누었는지. { sign, from: 표가 시작하는 자리 }
export function signOf(text) {
  const told = /^sep=(.)\r?\n/i.exec(text.slice(0, 20)); // 엑셀에게 알려 주려고 첫 줄에 적는다
  if (told) {
    return { sign: told[1], from: told[0].length };
  }
  const some = text.slice(0, 200000);
  const list = SIGNS.map((sign) => {
    const wide = [];
    scan(some, sign, cells => cells.some(Boolean) && wide.push(cells.length), { most: 200 });
    const many = new Map();
    wide.forEach(n => many.set(n, (many.get(n) ?? 0) + 1));
    const [n, rows] = Array.from(many).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0] ?? [1, 0];
    return { sign, score: n < 2 ? 0 : rows / wide.length + Math.min(n, 20) / 100 };
  });
  const best = list.reduce((a, b) => b.score > a.score ? b : a);
  return { sign: best.score ? best.sign : ',', from: 0 };
}
