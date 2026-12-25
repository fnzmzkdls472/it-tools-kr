// 교육비납입증명서를 법에 나온 서식(별지 제44호서식) 그대로 A4 한 장에 그린다
import { full } from '../core/day.js';
import { drawSign, unpack } from '../core/ink.js';
import { comma } from '../core/money.js';
import { A4 } from '../core/paper.js';
import { KINDS, linesOf } from './model.js';

export const LAW = '■ 소득세법 시행규칙 [별지 제44호서식] <개정 2026. 3. 20.>';
export const ASK = '「소득세법 시행령」 제113조제1항에 따라 위와 같이 교육비를 지출하였음을 증명해 주시기 바랍니다.';
export const SAY = '위와 같이 교육비를 지출하였음을 증명합니다.';
export const PAPER = '210mm×297mm[백상지 80g/㎡(재활용품)]';
const [INK, GREY, PALE] = ['#1a1a1a', '#5b5b5b', '#8a8a8a'];
const [LEFT, WIDE] = [14, 182];
const RIGHT = LEFT + WIDE;
const [LEAST, MOST] = [4, 7.4]; // 서식에는 네 줄이 있다. 한 줄의 가장 큰 높이
const SPENT = [26, 24, 24, 27, 23, 23, 35]; // Ⅰ의 칸: 납부연월, 종류, 구분, 총교육비, 학비감면 등, 직접지급액, 공제대상
const WORN = [26, 56, 22, 34, 44]; // Ⅱ의 칸: 구입연월, 품목, 수량, 단가, 금액
const wide = text => text.replace(/ /g, '\u00A0'); // 서식에서 글자 사이를 띄운 것을 그대로 둔다
const spot = widths => widths.reduce((all, w) => [...all, all[all.length - 1] + w], [LEFT]);

// p: 그릴 종이(core/paper.js 의 붓), one: { shop, kind, seal, ink, foot, kid: { name, parent, relation }, lines: [{ when, what, won }], day 적은 날(비우면 빈칸) }, stamp: 도장 사진을 연 그림
// kid 와 shop 이 비면 빈 양식이 된다
export function certificate(p, one, stamp) {
  const { shop, kind, kid, lines, day } = one;
  const rows = Math.max(LEAST, lines.length);
  const rest = 283 - 30 - 51 - (6.6 + 11 + 7) - (6.6 + 30.6 + 6.8) - 23 - 34; // Ⅰ의 줄에 쓸 수 있는 높이
  const loose = Math.max(0, Math.min(1, (rest - rows * MOST) / 47)); // 적은 줄이 적어서 종이가 남으면, 남는 만큼 줄마다 조금씩 넓힌다
  const flat = (y, thick = 0.2) => p.line(LEFT, y, RIGHT, y, INK, thick);
  const bar = (x, y, h) => p.line(x, y, x, y + h, INK);
  const say = (text, x, y, w, h, look) => text && p.text(text, x, y, w, h, { size: 9.5, color: INK, pad: 1.4, ...look });
  const middle = { align: 'center', pad: 0.8 };

  // 굵게 적는 이름과 주소. 길면 min 까지 줄이고, 그래도 길면 작은 글씨 두 줄로 적는다
  function name(value, x, y, w, h, { min, ...look }) {
    const one = p.measure(value, min, true) <= w - 2;
    say(value, x, y, w, h, { bold: true, pad: 1, ...look, ...(one ? { min } : { size: min, lines: 2, min: 6, lead: 1.12 }) });
  }
  // 이름표와 적은 글이 한 칸에 있다
  function cell(label, value, x, y, w, h, room) {
    say(wide(label), x, y, room, h, { size: 9 });
    name(value, x + room, y, w - room, h, { size: 10.5, min: 8.5 });
  }

  // ---- 위쪽: 증명하는 곳, 신청인, 대상자
  function people(top) {
    const h = 8.5 + 2 * loose;
    const [half, left, tag] = [LEFT + 108, LEFT + 17, 17];
    const facts = [
      [['① 상  호', shop.name, LEFT, 108, 23], ['② 사업자등록번호', shop.number, half, 74, 32]],
      [['③ 대표자', shop.owner, LEFT, 108, 23], ['④ 전 화 번 호', shop.phone, half, 74, 32]],
      [['⑤ 주  소', shop.address, LEFT, WIDE, 23]],
      [['⑥ 성명', kid.parent, left, 91, 23], ['⑦ 주민등록번호', '', half, 74, 32]],
      [['⑧ 주소', '', left, WIDE - tag, 23]],
      [['⑨ 성명', kid.name, left, 91, 23], ['⑩ 신청인과의 관계', kid.parent && kid.relation, half, 74, 32]],
    ];
    facts.forEach((cells, i) => {
      const y = top + h * i;
      p.line(i === 4 ? left : LEFT, y, RIGHT, y, INK); // 신청인 두 줄은 이름표를 함께 쓴다
      cells.forEach(([label, value, x, w, room]) => cell(label, value, x, y, w, h, room));
      cells.length > 1 && bar(half, y, h);
    });
    say('신청인', LEFT, top + h * 3, tag, h * 2, { size: 9, ...middle });
    say('대상자', LEFT, top + h * 5, tag, h, { size: 9, ...middle });
    bar(left, top + h * 3, h * 3);
    flat(top + h * facts.length);
    return top + h * facts.length;
  }

  // ---- Ⅰ. 교육비 부담 명세
  function spent(top) {
    const h = Math.min(MOST, rest / rows) + 1.2 * loose;
    const x = spot(SPENT);
    const at = (i, text, y, height, look) => say(wide(text), x[i], y, SPENT[i], height, { size: 9, ...middle, ...look });
    say('Ⅰ. 교육비 부담 명세', LEFT, top, WIDE, 6.6, { size: 10, bold: true });
    const head = top + 6.6;
    flat(head);
    [['⑪ 납부연월'], ['⑫ 종 류'], ['⑬ 구 분']].forEach(([text], i) => at(i, text, head, 11));
    at(3, '⑭ 총교육비(A)', head, 11);
    say('장학금 등(B)', x[4], head, SPENT[4] + SPENT[5], 5.5, { size: 9, ...middle });
    p.line(x[4], head + 5.5, x[6], head + 5.5, INK);
    at(4, '학비감면 등', head + 5.5, 5.5);
    at(5, '직접지급액', head + 5.5, 5.5);
    say('공제대상', x[6], head + 0.8, SPENT[6], 5, { size: 9, ...middle });
    say('교육비부담액(C=A-B)', x[6], head + 5.2, SPENT[6], 5, { size: 8.5, ...middle });
    let y = head + 11;
    const number = { size: 10, bold: true, align: 'right', pad: 1.8, min: 7 };
    Array.from({ length: rows }, (_, i) => lines[i]).forEach((line, i) => {
      flat(y);
      if (line) {
        at(0, line.when, y, h, { size: 9.5 });
        at(1, KINDS[kind]?.says ?? '', y, h, { size: 9.5 });
        at(2, line.what, y, h, { size: 9.5 });
        at(3, comma(line.won), y, h, number);
        at(6, comma(line.won), y, h, number);
      }
      else if (lines.length && i === lines.length) {
        at(0, '이하 여백', y, h, { size: 8.5, color: GREY });
      }
      else {
        lines.length || at(0, '.', y, h);
      }
      y += h;
    });
    flat(y);
    const total = lines.reduce((sum, x) => sum + x.won, 0);
    at(0, '계', y, 7);
    total && [3, 6].forEach(i => at(i, comma(total), y, 7, { ...number, size: 11 }));
    flat(y + 7);
    x.slice(1, -1).forEach((left, i) => (i === 4 ? bar(left, head + 5.5, y + 1.5 - head) : bar(left, head, y + 7 - head)));
    return y + 7;
  }

  // ---- Ⅱ. 교복 구입 명세. 학원과 체육시설은 적을 것이 없어서 비워 둔다
  function worn(top) {
    const x = spot(WORN);
    const h = 5 + 1.4 * loose;
    say('Ⅱ. 교복 구입 명세', LEFT, top, WIDE, 6.6, { size: 10, bold: true });
    const head = top + 6.6;
    ['구입연월', '품 목', '수  량', '단 가', '금 액'].forEach((text, i) => say(wide(text), x[i], head, WORN[i], 5.6, { size: 9, ...middle }));
    const at = Array.from({ length: 6 }, (_, i) => head + 5.6 + h * i);
    at.slice(0, 5).forEach((y, i) => say(i === 4 ? '계' : '.', x[0], y, WORN[0], h, { size: 9, ...middle }));
    [head, ...at].forEach(y => flat(y));
    const y = at[5];
    x.slice(1, -1).forEach(left => bar(left, head, y - head));
    say('사용목적', LEFT, y, 30, 6.8, { size: 9, ...middle });
    say('교육비공제 신청용', LEFT + 30, y, WIDE - 30, 6.8, { size: 9.5, pad: 3 });
    bar(LEFT + 30, y, 6.8);
    flat(y + 6.8);
    return y + 6.8;
  }

  // ---- 아래쪽: 신청인의 말과 증명하는 곳의 말
  const date = day ? full(day) : wide('년     월     일');
  function asked(top) {
    const gap = 2.6 * loose;
    const y = top + 15 + gap * 2;
    say(ASK, LEFT, top + 2 + gap / 2, WIDE, 5.5, { size: 9.5, ...middle, min: 8 });
    say(date, LEFT, top + 8.5 + gap, WIDE, 5.5, { size: 9.5, align: 'right', pad: 6 });
    say('신청인', LEFT + 92, y, 18, 6, { size: 9.5 });
    name(kid.parent, LEFT + 110, y, 38, 6, { size: 10.5, min: 7.5, align: 'center' });
    say('(서명 또는 인)', LEFT + 148, y, 34, 6, { size: 9, color: GREY, ...middle });
    const end = y + 8 + gap;
    p.line(LEFT, end, RIGHT, end, INK, 0.7);
    return end;
  }
  function proven(top) {
    const gap = 3.2 * loose;
    say(SAY, LEFT, top + 2.4 + gap / 2, WIDE, 7, { size: 12, bold: true, ...middle });
    say(date, LEFT, top + 10 + gap, WIDE, 6, { size: 10.5, align: 'right', pad: 6 });
    const y = top + 20.4 + gap * 2;
    const who = [shop.name, shop.owner].filter(Boolean).join('\u2003'); // 상호와 대표자 사이를 넓게 띄운다
    say('확인자', LEFT + 14, y, 18, 8, { size: 10.5 });
    name(who, LEFT + 32, y, 116, 8, { size: 13, min: 9, align: 'center' });
    say('(서명 또는 인)', LEFT + 148, y, 34, 8, { size: 9, color: GREY, ...middle });
    if (one.seal === 'photo' && stamp) {
      p.image(stamp, LEFT + 156.5, y - 4.4, 17, 17);
    }
    if (one.seal === 'ink' && one.ink) {
      drawSign(p, unpack(one.ink), [LEFT + 142, y - 4, 38, 15]);
    }
    const end = y + 13.6 + gap;
    p.line(LEFT, end, RIGHT, end, INK, 0.7);
    return end;
  }

  say(LAW, LEFT, 9.5, 120, 5, { size: 8, pad: 0 });
  say('(앞쪽)', RIGHT - 30, 9.5, 30, 5, { size: 8, align: 'right', pad: 0 });
  say(wide('교 육 비 납 입 증 명 서'), LEFT, 15, WIDE, 13, { size: 20, bold: true, ...middle });
  const end = proven(asked(worn(spent(people(30)))));
  say(PAPER, LEFT, end + 0.6, WIDE, 4.5, { size: 7, align: 'right', pad: 0, color: GREY });
  one.foot && say('too-liz.com에서 만든 서류입니다', LEFT, end + 0.6, 80, 4.5, { size: 7, pad: 0, color: PALE, link: 'https://too-liz.com/phone/tuition-certificate' });
  one.example && say('이름과 번호, 금액은 모두 예시입니다.', LEFT + 50, end + 0.6, 82, 4.5, { size: 7.5, bold: true, color: GREY, ...middle });
}
// core/out.js 의 papers 에 줄 것. 사진 같은 그림이 없어서 PDF 를 작게 담는다
export const pageOf = (one, stamp) => ({ height: Number.POSITIVE_INFINITY, sheet: A4, pages: [p => certificate(p, one, stamp)], small: true });

// 저장된 것에서 증명서 한 장에 적을 것만 추린다
export function oneOf({ shop, kind, seal, ink, foot }, kid, year, day) {
  return { shop, kind, seal, ink: seal === 'ink' ? ink : null, foot, kid: { name: kid.name, parent: kid.parent, relation: kid.relation }, lines: linesOf(kid, year), day };
}
