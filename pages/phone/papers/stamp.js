// 빈 양식 PDF 위에 그림을 얹는다. 원래 파일은 한 글자도 바꾸지 않고 뒤에 덧붙인다. PDF 는 뒤에 적은 것이 이긴다
// 우리가 만든 파일(scripts/blank-forms.mjs 가 크로미움으로 뽑은 것)만 다룬다. 다른 PDF 는 생김새가 달라서 다루지 못한다
const PT = 72 / 25.4; // 1mm 는 몇 pt 인지
const DARK = 15; // 글자의 가장자리를 열여섯 단계로 부드럽게 한다. 0 은 종이, 15 는 잉크

const bytesOf = text => Uint8Array.from(text, char => char.charCodeAt(0));
const hex = (n, length) => n.toString(16).padStart(length, '0').toUpperCase();
function join(parts) {
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

// 같은 바이트가 이어지면 '몇 번'으로 줄여 적는다(PDF 의 RunLength). 글자 그림은 거의 흰 바탕이라 많이 줄어든다
export function squeeze(bytes) {
  const out = [];
  let at = 0;
  while (at < bytes.length) {
    const from = at;
    while (at - from < 127 && bytes[at + 1] === bytes[from]) {
      at++;
    }
    at++;
    if (at - from > 1) {
      out.push(257 - (at - from), bytes[from]);
      continue;
    }
    while (at < bytes.length && at - from < 128 && bytes[at] !== bytes[at + 1]) {
      at++;
    }
    out.push(at - from - 1, ...bytes.subarray(from, at));
  }
  return Uint8Array.from([...out, 128]);
}

// 흰 종이에 검은 글자를 그린 캔버스의 점들(RGBA)을 PDF 에 넣을 그림으로 바꾼다. 두 점을 한 바이트에 담는다. color 는 잉크의 색 [r, g, b]
export function picture({ data, width, height }, color) {
  const row = Math.ceil(width / 2);
  const bytes = new Uint8Array(row * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dark = Math.round((255 - data[(y * width + x) * 4]) * DARK / 255);
      bytes[y * row + (x >> 1)] |= x % 2 ? dark : dark << 4;
    }
  }
  const shades = Array.from({ length: DARK + 1 }, (_, dark) => color.map(ink => hex(Math.round(255 + (ink - 255) * dark / DARK), 2)).join(''));
  return { width, height, shades: shades.join(''), body: squeeze(bytes) };
}

// bytes: 양식 PDF
// marks: [{ page, x, y, w, h, picture, words }]. 자리는 쪽의 왼쪽 위에서 잰 mm, words 는 그림에 적힌 글(찾거나 복사할 때 쓴다)
// 같은 picture 를 여러 자리에 넣으면 파일에는 한 번만 담는다
export function stamp(bytes, marks) {
  const text = new TextDecoder('latin1').decode(bytes); // 한 바이트가 한 글자라서 자리가 어긋나지 않는다
  const tail = text.slice(text.lastIndexOf('trailer'));
  const [, size] = tail.match(/\/Size (\d+)/);
  const [root] = tail.match(/\/Root \d+ \d+ R/);
  const [info] = tail.match(/\/Info \d+ \d+ R/) ?? [''];
  const [, before] = tail.match(/startxref\s+(\d+)/);
  const pages = [...text.matchAll(/\n(\d+) 0 obj\s*(<<\s*\/Type \/Page\b(?!s)[\s\S]*?>>)\s*endobj/g)];

  const parts = [bytes, bytesOf('\n')];
  const spots = new Map(); // 새로 적은 것의 번호 → 파일에서의 자리
  let at = bytes.length + 1;
  let next = Number(size);
  const put = (...pieces) => pieces.map(piece => (typeof piece === 'string' ? bytesOf(piece) : piece)).forEach((piece) => {
    parts.push(piece);
    at += piece.length;
  });
  const write = (id, ...pieces) => {
    spots.set(id, at);
    put(`${id} 0 obj\n`, ...pieces, '\nendobj\n');
    return id;
  };
  const stream = (dict, body) => write(next++, `<<${dict}/Length ${body.length}>>\nstream\n`, body, '\nendstream');

  const pictures = new Map([...new Set(marks.map(mark => mark.picture))].map(one => [one, stream(`/Type /XObject /Subtype /Image /Width ${one.width} /Height ${one.height}\n/ColorSpace [/Indexed /DeviceRGB ${DARK} <${one.shades}>] /BitsPerComponent 4 /Filter /RunLengthDecode `, one.body)]));
  const open = stream('', 'q'); // 원래 그림이 바꾼 좌표를 끝난 뒤에 되돌리려고 앞뒤를 q 와 Q 로 감싼다
  for (const page of new Set(marks.map(mark => mark.page))) {
    const [, id, dict] = pages[page];
    const tall = Number(dict.match(/\/MediaBox \[0 0 [\d.]+ ([\d.]+)\]/)[1]);
    const here = marks.filter(mark => mark.page === page);
    const draw = stream('', `Q\n${here.map(({ x, y, w, h, picture: one, words }) => {
      const said = Array.from({ length: words.length }, (_, i) => hex(words.charCodeAt(i), 4)).join('');
      const place = [w * PT, 0, 0, h * PT, x * PT, tall - (y + h) * PT].map(n => n.toFixed(2)).join(' ');
      return `/Span <</ActualText <FEFF${said}>>> BDC q ${place} cm /Own${pictures.get(one)} Do Q EMC`;
    }).join('\n')}`);
    const used = [...new Set(here.map(mark => pictures.get(mark.picture)))].map(n => `/Own${n} ${n} 0 R`).join(' ');
    write(Number(id), dict
      .replace('/Resources <<', `/Resources <</XObject <<${used}>>\n`)
      .replace(/\/Contents (\d+ 0 R)/, `/Contents [${open} 0 R $1 ${draw} 0 R]`));
  }

  const start = at;
  const ids = [...spots.keys()].sort((a, b) => a - b);
  put('xref\n0 1\n0000000000 65535 f \n');
  ids.forEach((id, i) => {
    if (ids[i - 1] !== id - 1) { // 번호가 이어지는 것끼리 묶는다
      let many = 1;
      while (ids[i + many] === id + many) {
        many++;
      }
      put(`${id} ${many}\n`);
    }
    put(`${String(spots.get(id)).padStart(10, '0')} 00000 n \n`); // 한 줄이 꼭 스무 글자여야 한다
  });
  put(`trailer\n<</Size ${next}\n${root}\n${info}\n/Prev ${before}>>\nstartxref\n${start}\n%%EOF\n`);
  return join(parts);
}
