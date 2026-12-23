// 안내문 한 장을 그린다. 무엇을 적을지는 model.js 가 정하고, 여기서는 자리와 모양만 정한다
import { WIDE } from './brush.js';
import { qr } from './qr.js';
import { SCENES } from './scenes.js';

const MID = WIDE / 2;
const LEAD = 1.34; // 줄 사이

// ---- 바탕의 꾸밈. 돌려주는 값은 꾸밈이 위에서 차지한 높이
const DRESS = {
  // 가게 앞의 차양
  awning(b, c, high) {
    const drop = high > 1300 ? 128 : 84;
    const wide = WIDE / 12;
    for (let i = 0; i < 12; i++) {
      const fill = i % 2 ? '#FFFFFF' : c.accent;
      b.box(i * wide, -20, wide + 0.5, drop + 20, { fill });
      b.disc((i + 0.5) * wide, drop, wide / 2, { fill });
    }
    b.box(0, 0, WIDE, 14, { fill: c.ink });
    return drop + wide / 2;
  },
  // 굵은 테두리
  frame(b, c, high) {
    b.box(30, 30, WIDE - 60, high - 60, { line: c.ink, thick: 10 });
    return 30;
  },
  // 가는 테두리 한 줄
  thin(b, c, high) {
    b.box(34, 34, WIDE - 68, high - 68, { line: c.ink, thick: 3 });
    return 34;
  },
  // 가는 테두리 두 줄
  inner(b, c, high) {
    b.box(28, 28, WIDE - 56, high - 56, { line: c.accent, thick: 5, round: 26 });
    b.box(42, 42, WIDE - 84, high - 84, { line: c.accent, thick: 2, round: 16 });
    return 42;
  },
  // 구름
  clouds(b, c, high) {
    const cloud = (x, y, s) => [[0, 0, 60], [62, -26, 74], [138, 0, 58], [70, 18, 60]].forEach(([dx, dy, r]) => b.disc(x + dx * s, y + dy * s, r * s, { fill: '#FFFFFF' }));
    cloud(-60, 100, 1.1);
    cloud(950, 170, 1.2);
    cloud(860, high - 30, 1.5);
    cloud(-90, high - 20, 1.7);
    return 0;
  },
  // 물방울무늬
  dots(b, c, high) {
    for (let y = 45, row = 0; y < high + 45; y += 90, row++) {
      for (let x = row % 2 ? 90 : 45; x < WIDE + 45; x += 90) {
        b.disc(x, y, 11, { fill: '#F7CCD3' });
      }
    }
    return 0;
  },
  // 위아래 굵은 줄
  rule(b, c, high) {
    b.box(0, 0, WIDE, 22, { fill: c.accent });
    b.box(0, high - 22, WIDE, 22, { fill: c.accent });
    return 22;
  },
  // 보름달
  moon(b, c, high) {
    b.disc(MID, high > 1300 ? 420 : 250, high > 1300 ? 470 : 380, { fill: '#B8322A' });
    b.box(28, 28, WIDE - 56, high - 56, { line: c.accent, thick: 4 });
    return 28;
  },
};

// ---- 위에서 아래로 쌓는 덩어리. { h 높이, draw(y) }
const space = h => ({ h, draw() {} });
const tall = list => list.reduce((sum, { h }) => sum + h, 0);

// most 는 많아야 몇 줄인지. 넘치면 글자를 줄인다
function words(b, str, { size: want, face, color, w = WIDE - 170, lead = LEAD, most = 99 }) {
  let size = want;
  let rows = b.lines(str, w, size, face);
  while (rows.length > most && size > 26) {
    size *= 0.96;
    rows = b.lines(str, w, size, face);
  }
  const step = size * lead;
  return { h: rows.length * step, draw: y => rows.forEach((row, i) => b.text(row, MID, y + (i + 0.5) * step, { size, face, color, w })) };
}

// 표를 올리는 종이
const [LEFT, INNER] = [54, WIDE - 108];
const card = (b, c, y, h) => b.box(LEFT, y, INNER, h, { fill: c.card, round: 28, line: c.card === c.bg ? c.line : undefined, thick: 3 });

// 두 칸으로 나눌 자리: 왼쪽에 몇 줄을 둘지. titles 는 줄마다 작은 제목인지
// 가운데에서 두 줄 안에 작은 제목이 있으면 거기서 나누고, 없으면 반으로 나누되 제목만 왼쪽 끝에 남기지 않는다
function halfOf(titles) {
  const mid = Math.ceil(titles.length / 2);
  const near = [0, -1, 1, -2, 2].map(d => mid + d).find(n => titles[n]);
  return near ?? (titles[mid - 1] ? mid - 1 : mid);
}

// ---- 가운데에 놓는 것. 저마다 가장 낮을 때와 높을 때의 높이(min, max)와, 정해진 높이로 그리는 법(draw)이 있다. min 이 함수면 글자를 얼마나 키웠는지(s)에 따라 다르다
const MAIN = {
  // 달력. rows: 줄마다 일곱 칸 [{ n 날, tone 'sun' | 'sat' | '', off 쉬는지, say 다른 시간 } | null]
  calendar(b, c, { rows }) {
    const [padX, padY] = [22, 16];
    const wide = (INNER - padX * 2) / 7;
    return {
      min: 72 + rows.length * 84,
      max: 96 + rows.length * 158,
      draw(y, h) {
        const head = Math.min(70, h * 0.1);
        const high = (h - padY * 2 - head) / rows.length;
        const size = Math.min(62, high * 0.5);
        card(b, c, y, h);
        [...'일월화수목금토'].forEach((day, i) => b.text(day, LEFT + padX + (i + 0.5) * wide, y + padY + head / 2, { size: Math.min(38, head * 0.6), face: 'bold', color: i === 0 ? c.sun : i === 6 ? c.sat : c.cardSub }));
        b.line(LEFT + padX, y + padY + head, LEFT + INNER - padX, y + padY + head, c.line, 3);
        rows.forEach((row, r) => row.forEach((one, i) => {
          if (!one) {
            return;
          }
          const [left, top] = [LEFT + padX + i * wide, y + padY + head + r * high];
          const mid = left + wide / 2;
          const gap = Math.min(5, high * 0.04);
          if (one.off) {
            b.box(left + gap, top + gap, wide - gap * 2, high - gap * 2, { fill: c.mark, round: 18 });
          }
          else if (one.say) {
            b.box(left + gap + 2, top + gap + 2, wide - gap * 2 - 4, high - gap * 2 - 4, { line: c.mark, thick: 4, round: 16 });
          }
          b.text(String(one.n), mid, top + high * 0.35, { size, face: 'bold', color: one.off ? c.markInk : one.tone ? c[one.tone] : c.cardInk });
          const say = one.off ? '휴무' : one.say;
          if (say) {
            const small = size * 0.58;
            b.text(say, mid, top + high * 0.77, { size: Math.min(small, small * (wide - 24) / b.measure(say, small, 'bold')), face: 'bold', color: one.off ? c.markInk : c.cardInk });
          }
        }));
      },
    };
  },

  // 며칠을 나란히. days: [{ n, week, tone, off, say }]
  strip(b, c, { days }) {
    const gap = days.length > 5 ? 12 : 18;
    const wide = Math.min(190, (INNER - gap * (days.length - 1)) / days.length);
    const left = MID - (wide * days.length + gap * (days.length - 1)) / 2;
    return {
      min: wide * 1.2,
      max: Math.max(wide * 1.35, 210),
      draw: (y, h) => days.forEach(({ n, week, tone, off, say, gap: skipped }, i) => {
        const x = left + i * (wide + gap);
        const mid = x + wide / 2;
        if (skipped) { // 가운데를 줄인 자리
          [-1, 0, 1].forEach(side => b.disc(mid + side * wide * 0.2, y + h * 0.42, wide * 0.05, { fill: c.ink }));
          b.text(skipped, mid, y + h * 0.68, { size: wide * 0.19, face: 'bold', color: c.ink });
          return;
        }
        const ink = off ? c.markInk : tone ? c[tone] : c.cardInk;
        b.box(x, y, wide, h, off ? { fill: c.mark, round: 24, line: c.dress === 'inner' || c.dress === 'moon' ? c.accent : undefined, thick: 4 } : { fill: c.card, round: 24, line: c.line, thick: 3 });
        b.text(week, mid, y + h * 0.2, { size: wide * 0.2, face: 'bold', color: ink });
        b.text(n, mid, y + h * 0.5, { size: Math.min(wide * 0.5, (wide - 24) / b.measure(n, 1, 'head')), face: 'head', color: ink });
        b.text(say, mid, y + h * 0.81, { size: wide * 0.2, face: 'bold', color: ink });
      }),
    };
  },

  // 이름과 값이 있는 표. rows: [[이름, 값, 'off'면 쉬는 날]], big 이면 값을 크게
  table(b, c, { rows, big }) {
    const [padX, padY] = [48, 20];
    const inner = INNER - padX * 2;
    const label = Math.min(inner * 0.42, Math.max(...rows.map(([name]) => b.measure(name, 38, 'bold'))) + 36);
    const lay = size => rows.map(([name, value, tone]) => {
      const names = b.lines(name, label - 20, size * (big ? 0.72 : 0.84), 'bold');
      const values = b.lines(value, inner - label, size, 'bold');
      return { names, values, tone, h: Math.max(names.length * 0.8, values.length) * size * 1.3 + size * 0.75 };
    });
    const [least, most] = big ? [40, 72] : [32, 50];
    const high = size => tall(lay(size)) + padY * 2;
    return {
      min: high(least),
      max: high(most),
      draw(y, h) {
        let size = most;
        while (size > least && high(size) > h) {
          size -= 1;
        }
        const list = lay(size);
        const extra = (h - high(size)) / list.length;
        card(b, c, y, h);
        let top = y + padY;
        list.forEach(({ names, values, tone, h: own }, i) => {
          const all = own + extra;
          const put = (lines, x, step, style) => lines.forEach((str, n) => b.text(str, x, top + all / 2 + (n - (lines.length - 1) / 2) * step, { face: 'bold', align: 'left', ...style }));
          put(names, LEFT + padX, size * 1.05, { size: size * (big ? 0.72 : 0.84), color: c.cardSub, w: label - 10 });
          put(values, LEFT + padX + label, size * 1.3, { size, color: tone === 'off' ? c.mark : c.cardInk, w: inner - label });
          if (i) {
            b.line(LEFT + padX, top, LEFT + INNER - padX, top, c.line, 3);
          }
          top += all;
        });
      },
    };
  },

  // 품목마다 값. rows: [[이름, 지금 값, 바뀌는 값]]. 지금 값이 있으면 '지금 → 바뀌는 값', 하나도 없으면 가격표다
  // 가격표에서 값이 없는 줄은 작은 제목이다. 열 줄이 넘으면 두 칸으로 나눈다
  prices(b, c, { rows }) {
    const [padX, padY, apart] = [44, 18, 60];
    const HEAD = ['지금', '바뀌는 값'];
    const both = rows.some(([, was]) => was);
    const half = both || rows.length < 11 ? rows.length : halfOf(rows.map(([, , will]) => !will));
    const cols = [rows.slice(0, half), rows.slice(half)].filter(col => col.length);
    const wide = (INNER - padX * 2 - apart * (cols.length - 1)) / cols.length;
    const lay = size => cols.map((col) => {
      const [was, will] = [1, 2].map(at => Math.max(...col.map(row => b.measure(row[at], size, 'bold')), both ? b.measure(HEAD[at - 1], size * 0.62, 'bold') : 0));
      const arrow = both ? size * 1.9 : 0;
      const name = wide - will - (both ? was + arrow : 0) - size * 0.5;
      return {
        was,
        will,
        arrow,
        name,
        // 열 글자가 안 되는 낱말은 가운데를 끊지 않는다. 끊기면 글자를 더 줄인다
        cuts: col.some(([str, , after]) => str.split(' ').some(word => word.length < 11 && b.measure(word, size, 'bold') > (after ? name : wide))),
        list: col.map(([str, before, after]) => {
          const lines = b.lines(str, after ? name : wide, size, 'bold');
          return { lines, before, after, h: lines.length * size * 1.22 + size * 0.7 };
        }),
      };
    });
    const [least, most] = [20, 74];
    const top = size => (both ? size * 1.15 : 0);
    const high = (size) => {
      const made = lay(size);
      return size > least && made.some(({ cuts }) => cuts) ? Number.POSITIVE_INFINITY : Math.max(...made.map(({ list }) => tall(list))) + top(size) + padY * 2;
    };
    let max = most;
    while (high(max) === Number.POSITIVE_INFINITY) {
      max -= 1;
    }
    return {
      min: s => high(Math.max(least, Math.min(max, 50 * s))), // 값이 주인공이라 제목이 커지면 함께 커진다
      max: high(max),
      draw(y, h) {
        let size = max;
        while (size > least && high(size) > h) {
          size -= 0.5;
        }
        card(b, c, y, h);
        const made = lay(size);
        const extra = (h - high(size)) / Math.max(...cols.map(col => col.length)); // 두 칸의 줄이 나란하게 같은 만큼 띄운다
        made.forEach(({ was, will, arrow, name, list }, i) => {
          const left = LEFT + padX + i * (wide + apart);
          const right = left + wide;
          let at = y + padY + top(size);
          both && HEAD.forEach((str, n) => b.text(str, n ? right : right - will - arrow, at - size * 0.53, { size: size * 0.62, face: 'bold', color: c.cardSub, align: 'right', w: n ? will : was }));
          list.forEach(({ lines, before, after, h: own }, n) => {
            const all = own + extra;
            const mid = at + all / 2;
            const titled = n > 0 && !list[n - 1].after; // 작은 제목의 바로 아래 줄
            if (n || both) {
              b.line(left, at, right, at, titled ? c.mark : c.line, titled ? 4 : 3);
            }
            lines.forEach((str, r) => b.text(str, left, mid + (r - (lines.length - 1) / 2) * size * 1.22, { size, face: 'bold', color: after ? c.cardInk : c.mark, align: 'left', w: after ? name : wide }));
            if (before) {
              b.text(before, right - will - arrow, mid, { size, face: 'bold', color: c.cardSub, align: 'right', w: was });
              b.icon('arrow', right - will - arrow / 2, mid, size * 0.95, c.cardSub, 2.4);
            }
            if (after) {
              b.text(after, right, mid, { size, face: 'bold', color: both ? c.mark : c.cardInk, align: 'right', w: will });
            }
            at += all;
          });
        });
      },
    };
  },

  // 카메라로 찍는 그림과, 그 곁에 이름과 값
  qr(b, c, { text, rows }) {
    const { size, dark } = qr(text);
    return {
      min: 330,
      max: 500,
      draw(y, h) {
        const pad = 40;
        const side = h - pad * 2;
        const dot = side / (size + 4); // 둘레에 두 칸씩 비운다. 흰 종이 위라서 모자라지 않는다
        const [x, w] = [LEFT + pad + side + pad, INNER - side - pad * 3];
        card(b, c, y, h);
        b.box(LEFT + pad, y + pad, side, side, { fill: '#FFFFFF', round: 16 });
        for (let row = 0; row < size; row++) {
          for (let col = 0; col < size; col++) {
            if (dark(row, col)) { // 점 사이에 흰 줄이 생기지 않게 조금 크게 찍는다
              b.box(LEFT + pad + (col + 2) * dot, y + pad + (row + 2) * dot, dot + 0.6, dot + 0.6, { fill: '#111111' });
            }
          }
        }
        // 비밀번호는 길어도 한 글자도 빠지면 안 된다. 들어갈 때까지 글자를 줄이고 줄을 나눈다
        const lay = now => rows.map(([name, value]) => ({ name, lines: b.lines(value, w, now, 'bold') }));
        const high = (list, now) => list.reduce((sum, { lines }) => sum + 44 + lines.length * now * 1.2 + 26, -26);
        let now = 58;
        while (now > 24 && (high(lay(now), now) > h - pad * 1.6 || lay(now).some(({ lines }) => lines.length > 2))) {
          now -= 2;
        }
        let top = y + (h - high(lay(now), now)) / 2;
        lay(now).forEach(({ name, lines }) => {
          b.text(name, x, top + 17, { size: 32, face: 'bold', color: c.cardSub, align: 'left' });
          top += 44;
          lines.forEach((str) => {
            b.text(str, x, top + now * 0.6, { size: now, face: 'bold', color: c.cardInk, align: 'left', w });
            top += now * 1.2;
          });
          top += 26;
        });
      },
    };
  },
};

// 한 장. page: { high, top, bottom }(looks.js 의 SIZES), it: { icon, shop, title, lead, main, text, foot }
// 글자는 다 들어가는 가장 큰 크기로 고르고, 남는 자리는 가운데 것이 쓴다
export function poster(b, c, page, it) {
  const { high } = page;
  b.box(0, 0, WIDE, high, { fill: c.bg });
  const from = Math.max(page.top, DRESS[c.dress](b, c, high) + 34);
  const room = high - from - page.bottom - (it.foot ? 34 : 0);
  const main = it.main && MAIN[it.main.type](b, c, it.main);

  const least = s => (typeof main?.min === 'function' ? main.min(s) : main?.min ?? 0);
  const build = (s, icon) => {
    const round = 74 * s;
    const above = [
      icon && {
        h: round * 2 + 26 * s,
        draw: (y) => {
          b.disc(MID, y + round, round, { fill: c.accent });
          b.icon(icon, MID, y + round, round * 1.25, c.accentInk ?? c.bg, 1.9);
        },
      },
      it.shop && words(b, it.shop, { size: 42 * s, face: 'bold', color: c.accent, most: 1 }),
      words(b, it.title, { size: 108 * s, face: 'head', color: c.ink, lead: 1.22, most: main ? 1 : 2 }),
      it.lead && space(10 * s),
      it.lead && words(b, it.lead, { size: (main ? 40 : 46) * s, face: 'bold', color: c.ink, most: 2 }),
    ].filter(Boolean);
    const below = [
      it.more && words(b, it.more, { size: 42 * s, face: 'bold', color: c.ink, most: 2 }),
      it.more && it.text && space(10 * s),
      it.text && words(b, it.text, { size: (main ? 36 : 58) * s, color: c.ink, lead: 1.5 }),
    ].filter(Boolean);
    const gap = 32 * s;
    return { above, below, gap, fixed: tall(above) + tall(below) + gap * (Boolean(main) + Boolean(below.length)) };
  };
  // 다 들어가는 가장 큰 글자를 찾는다. 아이콘 때문에 글이 작아지면 아이콘을 뺀다
  const fit = (icon) => {
    let s = 1.55;
    let made = build(s, icon);
    while (s > 0.35 && made.fixed + least(s) > room) {
      s -= 0.02;
      made = build(s, icon);
    }
    return { s, made };
  };
  const first = fit(it.icon);
  const { made } = first.s < 0.8 && it.icon ? fit('') : first;
  const h = main ? Math.min(main.max, room - made.fixed) : 0;
  let y = from + (room - made.fixed - h) / 2;
  const put = list => list.forEach((one) => {
    one.draw(y);
    y += one.h;
  });
  put(made.above);
  y += made.gap;
  if (main) {
    main.draw(y, h);
    y += h + made.gap;
  }
  put(made.below);
  if (it.foot) {
    b.text(it.foot, MID, high - page.bottom, { size: 24, color: c.sub });
  }
}

// 인사 그림 한 장. 글은 위에 모으고, 그 아래를 맨 밑까지 그림으로 채운다. it: { scene, lead, title, to, text, from, foot }
export function greeting(b, page, it) {
  const { high } = page;
  const c = SCENES[it.scene];
  const kept = size => Math.max(36, Math.min(size, size * (WIDE - 170) / Math.max(...it.text.split('\n').map(row => b.measure(row, size))))); // 적은 줄이 한 줄에 들어가게 줄인다
  const build = s => [
    it.lead && words(b, it.lead, { size: 44 * s, face: 'bold', color: c.accent, most: 1 }),
    it.lead && space(8 * s),
    words(b, it.title, { size: 122 * s, face: 'head', color: c.ink, lead: 1.2, most: 2 }),
    it.to && space(20 * s),
    it.to && words(b, it.to, { size: 46 * s, face: 'bold', color: c.ink, most: 2 }),
    it.text && space((it.to ? 6 : 20) * s),
    it.text && words(b, it.text, { size: kept(42 * s), color: c.ink, lead: 1.5 }),
    it.from && space(16 * s),
    it.from && words(b, it.from, { size: 48 * s, face: 'bold', color: c.accent, most: 2 }),
  ].filter(Boolean);
  // 그림이 적어도 이만큼은 보이게 두고, 글은 남은 곳에 들어가는 가장 큰 크기로 쓴다
  const [least, most] = [high * 0.36, high * 0.56];
  const room = high - page.top - least;
  let s = 1.5;
  let made = build(s);
  while (s > 0.4 && tall(made) + 34 > room) {
    s -= 0.02;
    made = build(s);
  }
  const over = Math.max(0, high - most - page.top - tall(made)); // 글이 짧으면 글을 가운데로 내린다
  let y = page.top + over / 2;
  b.box(0, 0, WIDE, high, { fill: c.bg });
  c.paint(b, Math.max(high - most, page.top + tall(made) + 34), high);
  made.forEach((one) => {
    one.draw(y);
    y += one.h;
  });
  if (it.foot) {
    const at = high - Math.min(44, page.bottom);
    if (c.plate) { // 무늬 위에서도 읽히게 깔아 준다
      const wide = b.measure(it.foot, 24) + 44;
      b.box(MID - wide / 2, at - 22, wide, 44, { fill: c.plate, round: 22 });
    }
    b.text(it.foot, MID, at, { size: 24, color: c.foot });
  }
}
