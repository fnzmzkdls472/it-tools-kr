// 안내문 그림. 무엇을 얼마나 길게 적어도 잘리거나 겹치거나 빠지는 글이 없는지
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fakeCanvas } from '../core/fake-canvas.mjs';
import { A4, paper } from '../core/paper.js';
import { WIDE, brush } from './brush.js';
import { greeting, poster } from './draw.js';
import { ICONS } from './icons.js';
import { COLORS, FONTS, SIZES } from './looks.js';
import { CARE, MANY, MAX, MONDAY, WHATS, WHY, clean, empty, fresh, lookOf, posterOf, scenesOf } from './model.js';
import { policyPage } from './policy.js';
import { qr } from './qr.js';
import { SCENES } from './scenes.js';

beforeAll(() => vi.stubGlobal('Path2D', class {
  constructor(d) {
    this.d = d;
  }
}));

// 글만 모으는 가짜 캔버스. 그림을 그리는 일은 모두 받아 주되 하지 않는다
function look(note, { shop = '보기카페', foot = true, size = 'square', color = 'cream', font = 'jua' } = {}) {
  const fake = fakeCanvas();
  const icons = [];
  const ctx = new Proxy(fake, { get: (it, key) => (key === 'stroke' ? path => path && icons.push(path) : key in it ? it[key] : () => {}) });
  const it = posterOf(note, { shop, foot });
  const b = brush(ctx, 1, FONTS[font].faces);
  it.scene ? greeting(b, SIZES[size], it) : poster(b, COLORS[color], SIZES[size], it);
  const texts = fake.drawn.filter(({ str }) => str !== '복').map(({ str, x, y, max, width, size, align }) => { // '복' 은 복주머니에 적힌 글자다
    const wide = Math.min(width, max ?? width);
    const left = { left: x, center: x - wide / 2, right: x - wide }[align];
    return { str, left, right: left + wide, top: y - size * 0.8, bottom: y + size * 0.1, size, pressed: width > (max ?? width) + 0.5 };
  });
  return { texts, icons, all: texts.map(({ str }) => str).join(' ').replaceAll('\u00A0', ' '), solid: texts.map(({ str }) => str).join('').replace(/\s/g, '') };
}
const make = (what, more = {}) => ({ id: 'a', what, wrote: 1, look: lookOf(what, empty()), ...fresh(what, '2026-12-23', empty()), ...more });
const outside = ({ texts }, size) => texts.filter(({ left, right, top, bottom }) => left < 20 || right > WIDE - 20 || top < 20 || bottom > SIZES[size].high - 20).map(({ str }) => str);
const crossed = ({ texts }) => texts.flatMap((a, i) => texts.slice(i + 1).filter(b => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).map(b => `${a.str} × ${b.str}`));

const word = (n, base = '가나다라마바사 아자차카 타파하') => base.repeat(20).slice(0, n).trim();
const long = {
  month: { month: '2027-05', weekly: [1], flips: ['2027-05-04', '2027-05-11'], says: Array.from({ length: MANY.says }, (_, i) => ({ day: `2027-05-${20 + i}`, say: '오전11시30분까지'.slice(0, MAX.say) })) },
  off: { from: '2027-12-29', to: '2028-01-02', at: '10:30' },
  open: { lines: MONDAY.slice(0, 4).map(day => ({ days: [day], from: '11:30', to: '22:30' })), rest: ['15:30', '16:30'], last: '21:30', way: 'ko' },
  price: { from: '2027-12-29', items: Array.from({ length: MANY.items }, (_, i) => ({ name: `${word(MAX.item - 2)}${i}`, was: MAX.won - i, will: MAX.won - i })) },
  cctv: { why: WHY, where: word(MAX.where), range: word(MAX.where), hours: word(MAX.where), tel: '02-123-4567, 02-7654-32', firm: word(MAX.where) },
  wifi: { ssid: 'W'.repeat(MAX.ssid), pass: 'M'.repeat(MAX.pass) },
  greet: { to: word(MAX.name), by: word(MAX.name, '하파타카차 자아사바마') },
  etc: {},
};
const full = what => make(what, { ...long[WHATS[what].kind], title: word(MAX.title), text: word(MAX.text) });
const kinds = Object.keys(WHATS).filter(what => what !== 'policy'); // 방침은 그림이 아니라 서류라서 따로 본다
const each = ['month', 'stop', 'hello', 'hours', 'price', 'cctv', 'wifi', 'free']; // 꼴마다 하나씩
const sizes = Object.keys(SIZES);

describe('안내문 그림', () => {
  it('채워 둔 그대로 만들면 어느 크기에서나 글이 모두 들어가고 겹치지 않는다', () => {
    for (const what of kinds) {
      for (const size of sizes) {
        const it = look(make(what), { size });
        expect([what, size, outside(it, size), crossed(it)]).toEqual([what, size, [], []]);
        expect(Math.min(...it.texts.map(({ size }) => size))).toBeGreaterThanOrEqual(20);
      }
    }
  });

  it('값 표: 가격표는 열 줄이 넘으면 두 칸이 되고, 작은 제목만 왼쪽 아래에 남지 않는다', () => {
    const items = names => names.map(name => ({ name, was: '', will: name.startsWith('[') ? '' : 5000 }));
    const cols = (names, size = 'square') => {
      const it = look(make('menu', { items: items(names) }), { size });
      expect([outside(it, size), crossed(it)]).toEqual([[], []]);
      const found = names.map(name => it.texts.find(({ str }) => str === name));
      return [found.filter(({ left }) => left < WIDE / 2), found.filter(({ left }) => left >= WIDE / 2)].map(col => col.map(({ str }) => str));
    };
    const menu = (...ns) => ns.flatMap((n, i) => [`[제목${i}`, ...Array.from({ length: n }, (_, k) => `메뉴${i}-${k}`)]);
    expect(cols(menu(9))[1]).toEqual([]);
    for (const size of sizes) {
      for (const names of [menu(5, 6), menu(3, 3, 3, 3), menu(5, 5, 11), menu(7, 1, 6), menu(MANY.menu - 1)]) {
        const [left, right] = cols(names, size);
        expect([...left, ...right]).toEqual(names);
        expect([right.length > 0, left[left.length - 1].startsWith('['), Math.abs(left.length - right.length) <= 5]).toEqual([true, false, true]);
      }
    }
    expect(cols(menu(5, 6))[1][0]).toBe('[제목1');
  });

  it('값 표: 낱말 가운데가 끊기지 않고, 지금 값이 없으면 화살표도 없다', () => {
    const rows = [['디카페인으로 바꾸기', 3000, 3500], ['새로 나온 쑥 라떼', '', 6000], ['아이스 바닐라라떼', 4500, 5000]];
    for (const size of sizes) {
      const it = look(make('price', { items: rows.map(([name, was, will]) => ({ name, was, will })) }), { size });
      expect([size, outside(it, size), crossed(it)]).toEqual([size, [], []]);
      for (const word of rows.flatMap(([name]) => name.split(' '))) {
        expect(it.texts.some(({ str }) => str.replaceAll('\u00A0', ' ').split(' ').includes(word))).toBe(true);
      }
      expect(it.icons.filter(({ d }) => d === ICONS.arrow).length).toBe(2);
    }
  });

  it('칸마다 끝까지 적어도 잘리거나 겹치지 않는다', () => {
    expect(each.map(what => WHATS[what].kind)).toEqual([...new Set(kinds.map(what => WHATS[what].kind))]);
    for (const what of each) {
      for (const size of sizes) {
        const it = look(full(what), { size, shop: word(MAX.shop) });
        expect([what, size, outside(it, size), crossed(it)]).toEqual([what, size, [], []]);
      }
    }
  });

  it('적은 말이 하나도 빠지지 않는다', () => {
    for (const what of each) {
      const { solid } = look(full(what), { shop: word(MAX.shop) });
      const names = what === 'hello' ? Object.values(long.greet) : [word(MAX.shop)]; // 인사는 보내는 사람을 적으면 가게 이름이 따로 나오지 않는다
      for (const str of [...names, word(MAX.title), word(MAX.text)]) {
        expect([what, solid.includes(str.replace(/\s/g, ''))]).toEqual([what, true]);
      }
    }
  });

  it('색과 글씨마다 그려진다', () => {
    Object.keys(COLORS).forEach(color => expect(look(make('seol'), { color }).all).toContain('설날 휴무 안내'));
    Object.keys(FONTS).forEach(font => expect(look(make('hours'), { font }).all).toContain('영업시간 안내'));
  });
});

describe('인사 그림', () => {
  // 그림이 시작하는 높이를 함께 본다
  function drawn(more, { size = 'square', font = 'batang' } = {}) {
    let top;
    const spy = vi.spyOn(SCENES[more.scene ?? 'sunrise'], 'paint').mockImplementation((b, at) => (top = at));
    const it = look(make('hello', more), { size, font });
    spy.mockRestore();
    return { ...it, top };
  }
  const writing = ({ texts }) => texts.filter(({ str }) => str !== 'too-liz.com');

  it('어느 그림, 어느 크기, 어느 글씨에서나 글이 그림보다 위에 있다', () => {
    for (const scene of scenesOf({ year: 2027 })) {
      for (const size of sizes) {
        for (const font of Object.keys(FONTS)) {
          const { top, ...it } = drawn({ scene, to: '보기상사 사장님께' }, { size, font });
          expect([scene, size, font, outside(it, size), crossed(it), Math.max(...writing(it).map(({ bottom }) => bottom)) < top]).toEqual([scene, size, font, [], [], true]);
          expect(top / SIZES[size].high).toBeLessThan(0.66); // 그림이 셋 가운데 하나는 넘게 보인다
        }
      }
    }
  });

  it('모든 칸을 끝까지 적어도 그림이 남는다', () => {
    for (const size of sizes) {
      const { top } = drawn({ ...long.greet, title: word(MAX.title), text: word(MAX.text) }, { size });
      expect(top / SIZES[size].high).toBeLessThan(0.7);
    }
  });

  it('적은 줄은 그 줄대로 나오고, 너무 길 때만 나뉜다', () => {
    const rows = ['지난 한 해 믿고 일을 맡겨 주셔서 고맙습니다.', '새해에도 약속한 날짜를 꼭 지키겠습니다.'];
    for (const size of sizes) {
      const strs = drawn({ text: rows.join('\n') }, { size }).texts.map(({ str }) => str.replaceAll('\u00A0', ' '));
      expect(rows.every(row => strs.includes(row))).toBe(true);
    }
  });

  it('그림은 바탕을 끝까지 칠하고, 다섯 가지가 모두 오류 없이 그려진다', () => {
    for (const scene of Object.keys(SCENES)) {
      const { bg, ink, accent, foot } = SCENES[scene];
      expect([bg, ink, accent, foot].every(color => /^#[0-9a-f]{6}$/i.test(color))).toBe(true);
      expect(() => look(make('hello', { scene }), { size: 'tall' })).not.toThrow();
    }
  });
});

describe('안내문마다 다른 것', () => {
  it('달력에는 그 달의 날이 모두 있고, 쉬는 날에는 휴무라고 적힌다', () => {
    const { texts } = look(make('month', { month: '2027-01', weekly: [1], flips: ['2027-01-14'], says: [{ day: '2027-01-24', say: '18시까지' }] }));
    const words = texts.map(({ str }) => str);
    expect(Array.from({ length: 31 }, (_, i) => String(i + 1)).filter(n => !words.includes(n))).toEqual([]);
    expect([words.filter(str => str === '휴무').length, words.filter(str => str === '18시까지').length]).toEqual([5, 1]);
  });

  it('며칠 쉬는지와 언제 여는지가 나란히 있다', () => {
    const { all } = look(make('seol', { at: '10:00' }));
    expect(all).toContain('2월 6일(토) ~ 2월 9일(화) 토 6 휴무 일 7 휴무 월 8 휴무 화 9 휴무 수 10 영업 2월 10일(수) 오전 10시부터 문을 엽니다');
    expect(look(make('summer', { from: '2027-11-27', to: '2027-12-12' })).all).toContain('토 27 휴무 16일 동안 일 12/12 휴무 월 13 영업');
  });

  it('\'3월 28일까지\'가 줄 끝에서 갈라지지 않는다', () => {
    for (const text of ['맡기신 옷을 3월 28일까지 찾아가 주세요.', '저희 가게는 12월 30일(수)부터 1월 3일(일)까지 쉽니다. 1월 4일 월요일에 뵙겠습니다.']) {
      for (const size of sizes) {
        const { texts, all } = look(make('pickup', { text }), { size });
        expect(texts.map(({ str }) => str).filter(str => /\d월$|^\d+일/.test(str))).toEqual([]);
        expect(all).toContain(text.match(/\d+월 \d+일\S*/)[0]);
      }
    }
  });

  it('와이파이 비밀번호는 63자여도 한 글자도 빠지지 않고 옆으로 눌리지도 않는다', () => {
    const pass = 'aB3$'.repeat(16).slice(0, MAX.pass);
    const { texts, solid } = look(make('wifi', { ssid: 'bogi_cafe_5G', pass }));
    expect(solid).toContain(pass);
    expect(texts.filter(({ str, pressed }) => pressed && pass.includes(str))).toEqual([]);
  });

  it('자리가 모자라면 그림을 빼고 글을 크게 둔다', () => {
    expect([look(make('hours')).icons.length, look(make('stop')).icons.length, look(full('hours')).icons.length]).toEqual([1, 1, 0]);
    expect(look(make('mourn')).icons.length).toBe(0); // 가족상에는 넣지 않는다
  });

  it('작은 글씨를 빼면 어디에도 없다', () => {
    expect([look(make('stop')).all.includes('too-liz.com'), look(make('stop'), { foot: false }).all.includes('too-liz.com')]).toEqual([true, false]);
  });

  it('파일로 읽은 이상한 것도 그린다', () => {
    const { notes } = clean({ notes: kinds.map(what => ({ what })) });
    notes.forEach(note => sizes.forEach(size => expect(() => look(note, { size, shop: '' })).not.toThrow()));
  });
});

describe('CCTV 운영·관리 방침', () => {
  function page(more = {}, { shop = '보기카페', foot = true } = {}) {
    const fake = fakeCanvas();
    const boxes = [];
    policyPage(paper(Object.assign(fake, { fillRect: (...box) => boxes.push(box.map(n => n / 10)) }), 2100, A4), make('policy', { cams: '매장 안 2대, 출입문 1대', boss: '홍길동', tel: '02-123-4567', care: Object.keys(CARE), ...more }), { shop, foot });
    const texts = fake.drawn.map(({ str, x, y, width, size, align }) => {
      const left = (align === 'center' ? x - width / 2 : align === 'right' ? x - width : x) / 10;
      return { str, left, right: left + width / 10, top: (y - size * 0.8) / 10, bottom: (y + size * 0.1) / 10, size: size / 10 / 25.4 * 72 };
    });
    return { texts, solid: texts.map(({ str }) => str).join('').replace(/\s/g, ''), low: Math.max(...boxes.map(([, y, , h]) => y + h)) };
  }
  const longest = { ...Object.fromEntries(['range', 'hours', 'firm', 'boss', 'team', 'eyes', 'place'].map(key => [key, word(MAX.where)])), cams: word(MAX.cams), why: WHY, tel: '02-123-4567, 02-7654-32', title: word(MAX.title), text: word(MAX.text) };

  it('가장 길게 적어도 A4 한 장 안에 있고 겹치지 않는다', () => {
    for (const [more, shop] of [[{}, '보기카페'], [longest, word(MAX.shop)], [{ ...longest, text: Array(6).fill('줄').join('\n') }, '']]) {
      const { texts, low } = page(more, { shop });
      expect(texts.filter(({ left, right, top, bottom }) => left < 16 || right > 194 || top < 10 || bottom > 293).map(({ str }) => str)).toEqual([]);
      expect(crossed({ texts })).toEqual([]);
      expect([low < 264, Math.min(...texts.map(({ size }) => size)) > 7]).toEqual([true, true]);
    }
  });

  it('적은 말이 하나도 빠지지 않고, 작은 글씨는 뺄 수 있다', () => {
    const { solid } = page(longest, { shop: word(MAX.shop) });
    for (const str of [word(MAX.shop), word(MAX.title), word(MAX.text), word(MAX.where), word(MAX.cams), '02-123-4567,02-7654-32']) {
      expect(solid).toContain(str.replace(/\s/g, ''));
    }
    expect([page().solid.includes('too-liz.com'), page({}, { foot: false }).solid.includes('too-liz.com')]).toEqual([true, false]);
  });
});

describe('QR 그림', () => {
  it('네모 셋이 제자리에 있고, 길어도 만들어진다', () => {
    const { size, dark } = qr('WIFI:T:WPA;S:bogi_cafe_5G;P:coffee1234;;');
    const corner = (row, col) => Array.from({ length: 7 }, (_, i) => dark(row, col + i)).every(Boolean);
    expect([corner(0, 0), corner(0, size - 7), corner(size - 7, 0), corner(size - 7, size - 7)]).toEqual([true, true, true, false]);
    expect(qr(`WIFI:T:WPA;S:${'가'.repeat(MAX.ssid)};P:${'\\"'.repeat(MAX.pass)};;`).size).toBeLessThan(80);
  });
});
