// A4 종이에 그린다. 자리와 크기는 mm, 글자 크기는 pt 로 적는다. 무슨 서류인지는 모른다.
export const A4 = { w: 210, h: 297 };
const PT = 25.4 / 72; // 1pt 는 몇 mm 인지
const FONT = '"Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR","Malgun Gothic",sans-serif';

// 글을 너비 w 에 맞춰 줄로 나눈다. 띄어쓴 곳에서 먼저 나누고, 한 낱말이 한 줄보다 길면 글자에서 나눈다.
// 떨어지면 안 되는 말은 사이를 \u00A0 로 띄우면 된다
export function wrap(str, w, width) {
  const lines = [];
  let line = '';
  for (const word of str.split(/[ \t\n]+/)) {
    const joined = line ? `${line} ${word}` : word;
    if (width(joined) <= w) {
      line = joined;
      continue;
    }
    if (line) {
      lines.push(line);
    }
    line = '';
    for (const char of word) {
      if (line && width(line + char) > w) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
  }
  return [...lines, line];
}

// 줄들을 쪽에 나눈다. 돌려주는 값은 쪽마다 [첫 줄, 끝 줄 다음]
// room(쪽, 마지막인지): 그 쪽에서 줄이 쓸 수 있는 높이. 마지막 쪽에는 합계가 들어가서 더 좁다
// keep: 합계만 혼자 넘어가지 않게, 다음 쪽에 적어도 이만큼은 줄을 남긴다
// 서류의 작은 글씨를 눌러 들어온 것을 셀 수 있게 우리 주소에 표시를 붙인다(lib.mjs 의 CAME). 누구의 서류인지는 담기지 않는다
export const marked = url => (/^https:\/\/too-liz\.com(?:\/[^?#]*)?$/.test(url) ? `${url}?from=doc` : url);

export function paginate(heights, room, keep = 2) {
  const pages = [];
  let from = 0;
  for (;;) {
    const page = pages.length;
    const rest = heights.slice(from).reduce((a, b) => a + b, 0);
    if (rest <= room(page, true) || from >= heights.length - 1) {
      return [...pages, [from, heights.length]];
    }
    let to = from + 1;
    let used = heights[from];
    while (to < heights.length - keep && used + heights[to] <= room(page, false)) {
      used += heights[to++];
    }
    pages.push([from, to]);
    from = to;
  }
}

// 캔버스에 그리는 붓. width 는 종이 너비를 몇 점으로 그릴지, sheet 는 종이의 크기(mm)
export function paper(ctx, width, sheet = A4) {
  const k = width / sheet.w;
  const px = mm => Math.round(mm * k);
  const links = []; // PDF 에서 누르면 열리는 자리. [왼쪽, 위, 너비, 높이, 주소]

  function measure(str, size, bold) {
    ctx.font = `${bold ? 700 : 400} ${size * PT * k}px ${FONT}`;
    return ctx.measureText(str).width / k;
  }

  // 칸에 넣을 글자 크기와 줄을 정한다. 먼저 lines 줄까지 나누고, 그래도 넘치면 글자를 min 까지 줄인다
  function fit(str, w, { size = 9.5, bold = false, lines: most = 1, min = 6.5 } = {}) {
    for (let now = size; ; now = Math.max(min, now - 0.25)) {
      const lines = wrap(String(str), w, part => measure(part, now, bold));
      if (lines.length <= most) {
        return { size: now, lines };
      }
      if (now === min) {
        // 한 줄짜리는 그릴 때 옆으로 눌러 담는다. 여러 줄짜리는 끝을 줄인다
        return { size: now, lines: most === 1 ? [String(str)] : [...lines.slice(0, most - 1), `${lines[most - 1].slice(0, -1)}…`] };
      }
    }
  }

  // 가로줄이나 세로줄
  function line(x1, y1, x2, y2, color, thick = 0.2) {
    const t = Math.max(1, px(thick));
    const half = Math.floor(t / 2);
    ctx.fillStyle = color;
    ctx.fillRect(px(x1) - half, px(y1) - half, px(x2) - px(x1) + t, px(y2) - px(y1) + t);
  }

  function box(x, y, w, h, { fill, line: color, thick }) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(px(x), px(y), px(x + w) - px(x), px(y + h) - px(y));
    }
    if (color) {
      line(x, y, x + w, y, color, thick);
      line(x, y + h, x + w, y + h, color, thick);
      line(x, y, x, y + h, color, thick);
      line(x + w, y, x + w, y + h, color, thick);
    }
  }

  // 칸 안에 글을 쓴다. 위아래는 늘 가운데다
  // style: size, bold, color, align('left' | 'center' | 'right'), lines(몇 줄까지), min(가장 작은 글자), pad(양옆 빈틈), lead(줄 사이), link(PDF 에서 누르면 열리는 주소)
  function text(str, x, y, w, h, style = {}) {
    const { bold = false, color = '#1F2933', align = 'left', pad = 2, lead = 1.3 } = style;
    const { size, lines } = fit(str, w - pad * 2, style);
    const step = size * PT * lead;
    const at = { left: x + pad, center: x + w / 2, right: x + w - pad }[align];
    let base = y + (h - step * (lines.length - 1)) / 2 + size * PT * 0.36;
    ctx.font = `${bold ? 700 : 400} ${size * PT * k}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    for (const part of lines) {
      ctx.fillText(part, at * k, base * k, (w - pad * 2) * k);
      base += step;
    }
    if (style.link) { // 작은 글도 손가락으로 누를 수 있게 넉넉히 잡는다
      const wide = Math.max(...lines.map(part => measure(part, size, bold))) + 8;
      const high = Math.max(h, 10);
      links.push([{ left: at - 4, center: at - wide / 2, right: at + 4 - wide }[align], y + (h - high) / 2, wide, high, marked(style.link)]);
    }
  }

  // 그림을 비율대로 줄여 칸 가운데에 넣는다
  function image(img, x, y, w, h) {
    const scale = Math.min(w / img.width, h / img.height);
    const [iw, ih] = [img.width * scale, img.height * scale];
    ctx.drawImage(img, (x + (w - iw) / 2) * k, (y + (h - ih) / 2) * k, iw * k, ih * k);
  }

  // 표의 한 줄. cells 는 [너비, 글, 모양] 들이고, 모양에 fill 과 line 을 주면 칸도 그린다
  function row(x, y, h, cells) {
    let left = x;
    for (const [w, str, style] of cells) {
      box(left, y, w, h, style);
      text(str, left, y, w, h, style);
      left += w;
    }
  }

  return { ctx, k, links, measure, fit, line, box, text, image, row };
}
