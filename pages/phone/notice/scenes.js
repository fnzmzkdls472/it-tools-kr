// 인사 그림의 바탕 다섯 가지. 그림마다 제 색이 있어서 색은 따로 고르지 않는다
// bg 바탕, ink 글, accent 돋보이는 것, foot 맨 아래의 작은 글씨(plate 가 있으면 그 색을 깐다), dark 종이로 뽑으면 잉크가 많이 드는지. paint(b, top, high) 는 top 언저리에서 맨 아래(high)까지 그린다. 너비는 늘 1080 이다
import { WIDE } from './brush.js';

const MID = WIDE / 2;

// 물결무늬 한 판. 뒷줄부터 겹쳐 그려서 비늘처럼 보인다
function waves(b, from, high, [deep, light]) {
  const R = 90;
  for (let y = from + R, row = 0; y < high + R; y += R * 0.5, row++) {
    for (let x = row % 2 ? 0 : R; x <= WIDE + R; x += R * 2) {
      b.disc(x, y, R, { fill: light });
      [[0.94, deep], [0.74, light], [0.66, deep], [0.46, light], [0.38, deep], [0.18, light]].forEach(([part, fill]) => b.disc(x, y, R * part, { fill }));
    }
  }
}

// 옆으로 긴 구름
function cloud(b, x, y, s, fill) {
  return b.group(x, y, s, s, () => {
    b.box(0, 0, 250, 34, { fill, round: 17 });
    b.box(52, -30, 130, 36, { fill, round: 18 });
    b.box(-54, 30, 170, 30, { fill, round: 15 });
  });
}

// 꽃 한 송이: 꽃잎 다섯과 꽃술
function blossom(b, x, y, r, { petal, heart, turn = 0 }) {
  for (let i = 0; i < 5; i++) {
    const at = (i / 5 * 2 - 0.5) * Math.PI + turn;
    b.disc(x + Math.cos(at) * r * 0.56, y + Math.sin(at) * r * 0.56, r * 0.5, { fill: petal });
  }
  for (let i = 0; i < 5; i++) {
    const at = (i / 5 * 2 - 0.3) * Math.PI + turn;
    b.line(x, y, x + Math.cos(at) * r * 0.46, y + Math.sin(at) * r * 0.46, heart, r * 0.05);
    b.disc(x + Math.cos(at) * r * 0.48, y + Math.sin(at) * r * 0.48, r * 0.06, { fill: heart });
  }
  b.disc(x, y, r * 0.17, { fill: heart });
}

// 양 한 마리. 왼쪽을 본다. 폭이 260쯤이다
function sheep(b, x, y, s, flip = 1) {
  const [line, wool, face] = ['#4A342C', '#FFFDF6', '#5B443A'];
  const body = [[-70, -4, 46], [-40, -46, 48], [14, -58, 52], [62, -34, 47], [76, 12, 44], [34, 38, 48], [-28, 38, 48], [0, -6, 66]];
  b.group(x, y, s * flip, s, () => {
    [-50, -20, 26, 56].forEach(left => b.box(left, 50, 19, 72, { fill: line, round: 8 }));
    body.forEach(([dx, dy, r]) => b.disc(dx, dy, r + 6, { fill: line }));
    body.forEach(([dx, dy, r]) => b.disc(dx, dy, r, { fill: wool }));
    [[24, -30, 20], [48, 14, 18], [-4, 22, 19]].forEach(([dx, dy, r]) => b.shape(`M${dx - r} ${dy}a${r} ${r} 0 0 0 ${r * 2} 0`, { line: '#E3D8C8', thick: 6 }));
    // 목도리
    b.shape('M-128 6C-116 34 -72 40 -46 18L-54 -8C-78 8 -106 6 -122 -12Z', { fill: '#D4412F' });
    b.shape('M-66 24L-58 74L-30 66L-42 16Z', { fill: '#B93325' });
    // 귀와 얼굴
    b.shape('M-136 -52C-166 -60 -178 -42 -166 -28C-154 -20 -138 -28 -130 -38Z M-62 -52C-32 -62 -20 -44 -32 -30C-44 -22 -60 -30 -68 -38Z', { fill: face });
    b.shape('M-99 -84C-70 -84 -60 -60 -64 -30C-67 -2 -82 14 -99 14C-116 14 -131 -2 -134 -30C-138 -60 -128 -84 -99 -84Z', { fill: face });
    [[-124, -80, 21], [-99, -92, 25], [-73, -80, 21]].forEach(([dx, dy, r]) => b.disc(dx, dy, r, { fill: wool }));
    [-114, -84].forEach(dx => b.disc(dx, -40, 6.5, { fill: '#FFFFFF' }));
    [-122, -76].forEach(dx => b.disc(dx, -22, 8, { fill: '#D98A7A' }));
    b.shape('M-108 -14C-104 -6 -94 -6 -90 -14', { line: '#FFFFFF', thick: 4 });
  });
}

// 복주머니. 폭이 250쯤이다
function pouch(b, x, y, s, { cloth, dark, cord, badge, word }) {
  b.group(x, y, s, s, () => {
    b.shape('M-44 -56C-60 -84 -88 -98 -96 -122C-70 -114 -62 -130 -42 -136C-26 -120 -14 -124 0 -140C14 -124 26 -120 42 -136C62 -130 70 -114 96 -122C88 -98 60 -84 44 -56Z', { fill: cloth });
    b.shape('M-24 -62C-28 -84 -36 -98 -42 -110M0 -62V-116M24 -62C28 -84 36 -98 42 -110', { line: dark, thick: 5 });
    b.shape('M-48 -56C-76 -30 -126 12 -126 70C-126 128 -72 146 0 146C72 146 126 128 126 70C126 12 76 -30 48 -56Z', { fill: cloth });
    b.shape('M-121 98C-108 134 -62 146 0 146C62 146 108 134 121 98C84 118 44 122 0 122C-44 122 -84 118 -121 98Z', { fill: dark });
    b.box(-56, -68, 112, 22, { fill: cord, round: 11 });
    b.shape('M8 -56C40 -40 62 -16 62 18M-8 -56C-40 -40 -62 -16 -62 18', { line: cord, thick: 8 });
    [-62, 62].forEach((dx) => {
      b.disc(dx, 20, 11, { fill: cord });
      b.box(dx - 9, 26, 18, 44, { fill: cord, round: 4 });
    });
    b.disc(0, -56, 17, { fill: cord });
    b.disc(0, 48, 46, { fill: badge });
    b.text('복', 0, 48, { size: 62, face: 'head', color: word });
  });
}

// 불 켜진 집 한 채. 폭 w, 벽 높이 h, 바닥이 y
function house(b, x, y, w, h, { wall, roof, snow, lamp }) {
  const up = w * 0.52;
  b.box(x + w * 0.68, y - h - up * 0.92, w * 0.13, up * 0.7, { fill: wall });
  b.box(x + w * 0.655, y - h - up * 0.98, w * 0.18, 12, { fill: snow, round: 6 });
  b.box(x, y - h, w, h, { fill: wall });
  b.shape(`M${x - w * 0.12} ${y - h + 6}L${x + w / 2} ${y - h - up}L${x + w * 1.12} ${y - h + 6}Z`, { fill: roof });
  b.shape(`M${x - w * 0.15} ${y - h + 4}L${x + w / 2} ${y - h - up - 6}L${x + w * 1.15} ${y - h + 4}`, { line: snow, thick: 20 });
  const pane = w * 0.2;
  [0.18, 0.62].forEach((part) => {
    b.box(x + w * part, y - h * 0.72, pane, pane * 1.15, { fill: lamp, round: 5 });
    b.line(x + w * part + pane / 2, y - h * 0.72, x + w * part + pane / 2, y - h * 0.72 + pane * 1.15, wall, 5);
    b.line(x + w * part, y - h * 0.72 + pane * 0.57, x + w * part + pane, y - h * 0.72 + pane * 0.57, wall, 5);
  });
}
function pine(b, x, y, s, fill, snow) {
  return b.group(x, y, s, s, () => {
    b.box(-8, -30, 16, 34, { fill: '#3B2A2A' });
    [[0, 78], [-46, 64], [-88, 48]].forEach(([dy, half]) => {
      b.shape(`M${-half} ${dy - 24}L0 ${dy - 112}L${half} ${dy - 24}Z`, { fill });
      b.shape(`M${-half * 0.34} ${dy - 82}L0 ${dy - 114}L${half * 0.34} ${dy - 82}C${half * 0.2} ${dy - 74} ${half * 0.1} ${dy - 88} 0 ${dy - 78}C${-half * 0.1} ${dy - 88} ${-half * 0.2} ${dy - 74} ${-half * 0.34} ${dy - 82}Z`, { fill: snow });
    });
  });
}
// 눈송이가 놓이는 자리. 늘 같은 자리에 온다
const flakes = Array.from({ length: 90 }, (_, i) => [(i * 397 + 131) % WIDE, (i * 211 + i * i * 7) % 1000 / 1000, 3 + (i * 5) % 6]);

export const SCENES = {
  sunrise: {
    name: '해돋이',
    bg: '#FFF1DC',
    ink: '#47210F',
    accent: '#C2381D',
    foot: '#FFFFFF',
    plate: '#1D4E80',
    paint(b, top, high) {
      const sea = high - Math.max(210, (high - top) * 0.42);
      const r = Math.min(205, (sea - top) * 0.66);
      const y = sea - r * 0.32;
      [[2.5, '#FFE7C6'], [1.95, '#FFDAAE'], [1.45, '#FFC891']].forEach(([part, fill]) => b.disc(MID, y, r * part, { fill }));
      b.disc(MID, y, r, { fill: '#E5502A' });
      cloud(b, 100, sea - 62, 0.9, '#FFFFFF');
      cloud(b, 800, sea - 84, 0.86, '#FFFFFF');
      [[250, -r * 0.62, 1], [318, -r * 0.92, 0.7], [842, -r * 0.98, 0.8]].forEach(([x, dy, s]) => b.group(x, y + dy, s, s, () => b.shape('M-30 -8C-20 -22 -8 -18 0 0C8 -18 20 -22 30 -8', { line: '#47210F', thick: 6 })));
      waves(b, sea, high, ['#1D4E80', '#F7EBD6']);
    },
  },
  sheep: {
    name: '양 가족',
    only: 7, // 양의 해에만 고를 수 있다(model.js 의 turn)
    bg: '#D6EDF8',
    ink: '#17395A',
    accent: '#C9402B',
    foot: '#FFFFFF',
    paint(b, top, high) {
      const land = high - Math.max(200, (high - top) * 0.44);
      b.disc(900, land - 130, 74, { fill: '#FFD45C' });
      cloud(b, 90, land - 190, 0.8, '#FFFFFF');
      b.disc(170, land + 900, 900, { fill: '#8CC284' });
      b.disc(930, land + 1010, 960, { fill: '#6FAE6C' });
      const s = Math.min(1.35, (high - land) / 230);
      sheep(b, 410, land + 18 * s, s);
      sheep(b, 745, land + 70 * s, s * 0.62, -1);
      [[90, 150], [212, 194], [560, 190], [905, 176], [1010, 236], [640, 262], [330, 290]].forEach(([x, dy], i) => land + dy < high - 20 && blossom(b, x, land + dy, 19, { petal: i % 2 ? '#FFFFFF' : '#FFE9A8', heart: '#E0982A' }));
    },
  },
  pouch: {
    name: '복주머니',
    dark: true,
    bg: '#A9241D',
    ink: '#FFF3DC',
    accent: '#F8CF6C',
    foot: '#F6D2BF',
    paint(b, top, high) {
      const room = high - top;
      const s = Math.min(1.5, room / 400);
      const y = high - 90 - 150 * s;
      b.disc(MID, high + 980, 1080, { fill: '#8F1A15' });
      pouch(b, 300, y + 36 * s, s * 0.8, { cloth: '#2F7A6B', dark: '#235E52', cord: '#F8CF6C', badge: '#FFF3DC', word: '#2F7A6B' });
      pouch(b, 780, y + 36 * s, s * 0.8, { cloth: '#2E4F8F', dark: '#223C6E', cord: '#F8CF6C', badge: '#FFF3DC', word: '#2E4F8F' });
      pouch(b, MID, y, s, { cloth: '#F3BE4B', dark: '#D79A28', cord: '#C2301F', badge: '#FFF7E6', word: '#B3261E' });
      [[104, -96, 40, 0.2], [962, -110, 46, 0.5], [70, 128, 34, 0.8], [1016, 104, 32, 0], [214, -150, 26, 0.4], [846, -164, 24, 0.1]].forEach(([x, dy, r, turn]) => blossom(b, x, y + dy * s, r, { petal: '#FBE3DC', heart: '#E3A21F', turn }));
    },
  },
  plum: {
    name: '매화',
    bg: '#FFFFFF',
    ink: '#2B2A2E',
    accent: '#C22F4A',
    foot: '#6B6470',
    paint(b, top, high) {
      const room = high - top;
      const s = Math.min(1.5, room / 430);
      b.group(WIDE, high - 40, s, s, () => {
        const bark = '#5A3A33';
        b.shape('M40 -30C-120 -60 -210 -130 -330 -150C-470 -174 -560 -120 -720 -150', { line: bark, thick: 26 });
        b.shape('M-220 -122C-280 -210 -330 -250 -420 -290M-420 -160C-470 -90 -540 -70 -620 -66M-560 -138C-610 -200 -660 -220 -730 -232', { line: bark, thick: 13 });
        b.shape('M-330 -238C-330 -280 -318 -310 -296 -336M-690 -150C-730 -120 -770 -112 -810 -112', { line: bark, thick: 8 });
        const [pink, pale] = [{ petal: '#F28BA0', heart: '#A8233F' }, { petal: '#F9C3CD', heart: '#C22F4A' }];
        [[-96, -84, 50, pink], [-232, -140, 58, pale], [-420, -292, 52, pink], [-350, -168, 44, pink], [-500, -152, 56, pale], [-628, -66, 44, pink], [-728, -236, 46, pale], [-664, -148, 40, pink], [-300, -330, 34, pale]]
          .forEach(([x, y, r, look], i) => blossom(b, x, y, r, { ...look, turn: i * 0.4 }));
        [[-380, -260, 14], [-560, -84, 13], [-806, -112, 15], [-770, -128, 10], [-640, -214, 13], [-150, -128, 13], [-316, -296, 11]].forEach(([x, y, r]) => b.disc(x, y, r, { fill: '#E2657F' }));
      });
    },
  },
  snow: {
    name: '눈 오는 밤',
    dark: true,
    bg: '#1F3157',
    ink: '#FFFFFF',
    accent: '#FFD873',
    foot: '#4B5B7E',
    paint(b, top, high) {
      const room = high - top;
      const s = Math.min(1.2, room / 420);
      const y = high - 120 * s;
      flakes.forEach(([x, part, r]) => b.disc(x, part * high, r, { fill: part * high < top ? '#FFFFFF38' : '#FFFFFFCC' }));
      b.disc(260, y + 560 * s, 640 * s, { fill: '#3A5080' });
      b.disc(860, y + 600 * s, 660 * s, { fill: '#3A5080' });
      const look = { wall: '#6B3A3A', roof: '#4B2B33', snow: '#FFFFFF', lamp: '#FFD873' };
      pine(b, 96, y + 26, 1.25 * s, '#2C6B57', '#FFFFFF');
      pine(b, 196, y + 40, 0.9 * s, '#357A64', '#FFFFFF');
      house(b, MID - 270 * s, y + 24, 200 * s, 120 * s, look);
      house(b, MID - 10 * s, y + 34, 250 * s, 150 * s, { ...look, wall: '#8A4B3C', roof: '#5B3238' });
      pine(b, 912, y + 34, 1.05 * s, '#2C6B57', '#FFFFFF');
      pine(b, 1010, y + 26, 1.4 * s, '#357A64', '#FFFFFF');
      b.disc(200, y + 1240, 1230, { fill: '#F4F8FF' });
      b.disc(900, y + 1160, 1140, { fill: '#FFFFFF' });
    },
  },
};
