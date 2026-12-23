// 거래명세서 한 벌을 그린다. 모양과 칸 이름은 엑셀판의 '거래명세서' 와 같다. 거래처가 받아 보는 종이라서 받는 사람 말로 적는다.
import { full } from '../core/day.js';
import { comma } from '../core/money.js';
import { paginate } from '../core/paper.js';
import { drawNameSeal } from './seal.js';

const INK = '#1F2933';
const SUB = '#6B7785';
const PALE = '#9AA5B1';
const LINE = '#D5DBE1';
const HEAD = '#EEF1F4';
const SOFT = '#F6F8FA';
const DARK = '#1F3F66';
const RED = '#C8102E';

const [LEFT, WIDTH, TOP, END] = [14, 182, 13, 283]; // 종이 안쪽(mm)
const SIZES = [{ h: 7, size: 10 }, { h: 6.3, size: 9.5 }, { h: 5.6, size: 9 }]; // 줄이 적으면 크게, 많으면 촘촘하게
const LABEL = 17; // '등록번호' 같은 이름표 칸의 너비

const label = { size: 8.5, color: SUB, align: 'center', fill: HEAD, line: LINE, pad: 1 };
const band = { size: 9.5, bold: true, color: '#fff', align: 'center', fill: DARK, pad: 1 };
const red = n => (n < 0 ? RED : INK);

// s: sums() 가 준 거래처 한 곳, me: 내 정보, stamp: 도장 그림, today: 만든 날, example: 예시인지
export function sheet(p, s, me, { stamp = null, today = '', example = false } = {}) {
  const taxed = me.vat !== 'none';

  // ---- 받는 곳과 보내는 곳. 둘 다 비어 있는 줄은 뺀다
  const both = (a, b) => [a, b].filter(Boolean).join(' / ');
  const parties = [
    ['상호', s.customer.name, me.name, { bold: true, size: 10.5 }],
    ['대표자', s.customer.owner, me.owner],
    ['등록번호', s.customer.number, me.number],
    ['주소', s.customer.address, me.address],
    ['업태/종목', both(s.customer.trade, s.customer.goods), both(me.trade, me.goods)],
    ['전화', s.customer.phone, me.phone],
  ].filter(([, theirs, ours]) => theirs || ours);
  const alone = parties.length > 1 && parties.every(([name, theirs]) => name === '상호' || !theirs); // 받는 곳은 상호만 적었다
  const seal = 20; // 도장 칸은 주소 위의 줄들 옆에 둔다
  const beside = parties.filter(([name]) => ['상호', '대표자', '등록번호'].includes(name)).length;
  const least = me.seal ? Math.max(6.4, 17 / beside) : 6.4;
  const half = WIDTH / 2;
  const partyRows = parties.map(([name, theirs, ours, look], i) => {
    const style = { size: 9.5, line: LINE, lines: 2, ...look };
    const width = half - LABEL - (i < beside ? seal : 0);
    const two = p.fit(theirs, half - LABEL - 4, style).lines.length > 1 || p.fit(ours, width - 4, style).lines.length > 1;
    return { name, theirs, ours, style, width, h: Math.max(i < beside ? least : 6.4, two ? 10 : 0) };
  });

  function drawParties(y) {
    p.row(LEFT, y, 6.6, [[half - 0.3, '받는 곳', band], [0.6, '', {}], [half - 0.3, '보내는 곳', band]]);
    let top = y + 6.6;
    for (const { name, theirs, ours, style, width, h } of partyRows) {
      if (!alone) {
        p.row(LEFT, top, h, [[LABEL, name, label], [half - LABEL, theirs, style]]);
      }
      p.row(LEFT + half, top, h, [[LABEL, name, label], [width, ours, style]]);
      top += h;
    }
    if (alone) { // 빈 줄을 늘어놓지 않고 상호를 크게 적는다
      p.row(LEFT, y + 6.6, top - y - 6.6, [[half, `${s.customer.name}\u00A0귀하`, { size: 14, bold: true, align: 'center', line: LINE, lines: 2, pad: 4 }]]);
    }
    const h = partyRows.slice(0, beside).reduce((sum, row) => sum + row.h, 0);
    const x = LEFT + WIDTH - seal;
    p.box(x, y + 6.6, seal, h, { line: LINE });
    const size = Math.min(16, h - 0.6);
    if (stamp) {
      p.image(stamp, x + (seal - size) / 2, y + 6.6 + (h - size) / 2, size, size);
    }
    else if (me.seal === 'name') {
      drawNameSeal(p, me.owner || me.name, x + (seal - size) / 2, y + 6.6 + (h - size) / 2, size);
    }
    else {
      p.text('(인)', x, y + 6.6, seal, h, { size: 9.5, color: '#B4BDC7', align: 'center' });
    }
    return top;
  }

  // ---- 네 칸: 이전 잔액 + 이번 기간 합계 - 이번 기간 입금 = 내실 금액. 기간이 끝난 뒤에 받은 돈이 있으면 다섯 칸이다
  function drawSums(y) {
    const boxes = [
      ['이전 잔액', s.before],
      ['＋ 이번 기간 합계', s.total],
      ['－ 이번 기간 입금', s.paid],
      s.late && ['－ 그 뒤 입금', s.late],
      s.due < 0 ? ['＝ 더 내신 금액', -s.due] : ['＝ 내실 금액', s.due],
    ].filter(Boolean);
    const w = WIDTH / boxes.length;
    boxes.forEach(([name, won], i) => {
      const x = LEFT + i * w;
      const last = i === boxes.length - 1;
      p.box(x, y, w, 15.5, last ? { fill: DARK, line: DARK } : { fill: SOFT, line: LINE });
      p.text(name, x, y + 0.6, w, 6, { size: 9, color: last ? '#fff' : SUB, align: 'center' });
      p.text(comma(won), x, y + 5.6, w, 9, { size: last ? 17 : 14, bold: true, color: last ? '#fff' : red(won), align: 'center' });
    });
  }

  // 입금 계좌. 낼 돈이 있으면 금액도 나란히 적어, 이 줄만 보고도 보낼 수 있게 한다
  const payCells = [
    ...s.due > 0 ? [[LABEL, '내실 금액', label], [38, `${comma(s.due)}원`, { size: 10.5, bold: true, line: LINE }]] : [],
    [LABEL, '입금 계좌', label],
  ];
  const payWidth = WIDTH - payCells.reduce((sum, [w]) => sum + w, 0);
  const payStyle = { size: 10.5, bold: true, line: LINE, lines: 2 };
  const payHeight = !me.account ? 0 : p.fit(me.account, payWidth - 4, payStyle).lines.length > 1 ? 11 : 7.5;
  const drawPay = y => p.row(LEFT, y, payHeight, [...payCells, [payWidth, me.account, payStyle]]);

  // ---- 납품 줄. 규격을 적은 줄이 없으면 규격 칸을, 세액을 적지 않으면 세액 칸을 뺀다
  const wide = { day: 14, spec: s.sales.some(row => row.spec) ? 22 : 0, qty: 15, price: 20, won: taxed ? 24 : 28, tax: taxed ? 22 : 0 };
  wide.item = WIDTH - Object.values(wide).reduce((a, b) => a + b);

  const unit = { out: '단가는 부가세를 뺀 값입니다. ', in: '과세 품목의 단가에는 부가세가 들어 있습니다. ', none: '' }[me.vat];
  function drawHead(y) {
    p.row(LEFT, y, 6.8, [
      [wide.day, '날짜', band], [wide.item, '품목', band], [wide.spec, wide.spec && '규격', band], [wide.qty, '수량', band],
      [wide.price, me.vat === 'in' ? '단가(포함)' : '단가', band], [wide.won, taxed ? '공급가액' : '금액', band], [wide.tax, taxed && '세액', band],
    ].filter(([w]) => w));
    return y + 6.8;
  }

  function line(row, { h, size }) {
    const base = { size, line: LINE };
    const memo = { size: size - 1.5, color: SUB, lines: 2 };
    const room = wide.item - 4;
    const item = p.fit(row.item, room, { size, lines: 2 });
    const inline = item.lines.length === 1 && p.measure(row.item, item.size) + 2 + p.measure(row.memo, memo.size) <= room;
    const step = size * 0.46;
    const under = row.memo && !inline ? p.fit(row.memo, room, memo).lines.length : 0; // 품목 옆에 자리가 없어 아래로 내린 비고
    const texts = Math.max(
      item.lines.length + under,
      wide.spec ? p.fit(row.spec, wide.spec - 2, { size: size - 0.5, lines: 3 }).lines.length : 1,
    );
    const height = h + (texts - 1) * step;
    const number = { ...base, align: 'right' };
    return {
      h: height,
      draw(y) {
        p.row(LEFT, y, height, [
          [wide.day, row.day.slice(5), { ...base, align: 'center' }],
          [wide.item, '', base],
          [wide.spec, row.spec, { ...base, size: size - 0.5, align: 'center', lines: 3, pad: 1 }],
          [wide.qty, comma(row.qty), { ...number, color: red(row.qty), pad: 1.5 }],
          [wide.price, comma(row.price), number],
          [wide.won, comma(row.supply), { ...number, color: red(row.supply) }],
          [wide.tax, comma(row.tax), { ...number, color: red(row.tax) }],
        ].filter(([w]) => w));
        const x = LEFT + wide.day;
        if (under) {
          p.text(row.item, x, y, wide.item, height - under * step, { size, lines: 2 });
          p.text(row.memo, x, y + height - under * step - 1.2, wide.item, under * step, memo);
          return;
        }
        p.text(row.item, x, y, wide.item, height, { size, lines: 2 });
        if (row.memo) {
          p.text(row.memo, x + p.measure(row.item, item.size) + 2, y, room, height, memo);
        }
      },
    };
  }

  function drawBlank(y, h, size, note) {
    const cell = { size, color: PALE, line: LINE };
    p.row(LEFT, y, h, [wide.day, wide.item, wide.spec, wide.qty, wide.price, wide.won, wide.tax].map((w, i) => [w, i === 1 ? note : '', cell]).filter(([w]) => w));
  }

  // ---- 표 아래: 합계, 입금한 날과 금액, 입금 계좌
  // used 는 기간 뒤에 받은 돈 가운데 이 명세서에서 뺀 만큼이다
  const entry = ({ day, got, used = got, memo }) => `${day.slice(5)} ${comma(got)}원${used === got ? '' : ` 가운데 ${comma(used)}원`}${memo ? `(${memo})` : ''}`;
  const got = [...s.got, ...s.after].map(row => entry(row).replace(/ /g, '\u00A0')).join(', ');
  const value = { size: 9.5, line: LINE };
  const gotLines = got ? p.fit(got, WIDTH - LABEL - 4, { ...value, lines: 99 }).lines.length : 0;
  const gotHeight = gotLines ? Math.max(7, gotLines * 4.5 + 2) : 0;
  const tail = 7.5 + 2.5 + gotHeight + payHeight + 6;

  function drawTail(y) {
    const cell = { bold: true, fill: HEAD, line: LINE, align: 'right', size: 10 };
    const note = taxed && s.free ? `공급가액 가운데 과세 ${comma(s.supply - s.free)}, 면세 ${comma(s.free)}` : '';
    p.row(LEFT, y, 7.5, [
      [wide.day + wide.item + wide.spec, note, { size: 8.5, color: SUB, fill: HEAD, line: LINE }],
      [wide.qty + wide.price, s.sales.length ? `합계 ${s.sales.length}줄` : '합계', cell],
      [wide.won, comma(s.supply), { ...cell, color: red(s.supply) }],
      [wide.tax, comma(s.tax), { ...cell, color: red(s.tax) }],
    ].filter(([w]) => w));
    let top = y + 10;
    if (gotLines) {
      p.row(LEFT, top, gotHeight, [[LABEL, '입금 내역', label], [WIDTH - LABEL, got, { ...value, lines: 99 }]]);
      top += gotHeight;
    }
    if (me.account) {
      drawPay(top);
      top += payHeight;
    }
    const close = [s.sales.length && '위와 같이 납품했습니다.', '이 명세서는 세금계산서를 대신하지 않습니다.', example && '이름과 번호, 금액은 모두 예시입니다.'];
    p.text(close.filter(Boolean).join(' '), LEFT, top + 0.5, WIDTH, 5.5, { size: 8.5, color: SUB, align: 'center' });
  }

  // ---- 쪽 나누기
  const range = `${full(s.from)}부터 ${full(s.to)}까지`;
  const partiesAt = TOP + 19;
  const sumsAt = partiesAt + 6.6 + partyRows.reduce((sum, row) => sum + row.h, 0) + 4;
  const payAt = sumsAt + 15.5 + 2;
  const firstTable = many => (many && me.account ? payAt + payHeight : sumsAt + 15.5) + 5.5; // 여러 쪽이면 첫 쪽에도 입금 계좌를 둔다
  const nextTable = TOP + 8;
  const room = (page, last) => END - (page ? nextTable : firstTable(!last)) - 6.8 - (last ? tail : 5);
  const one = lines => lines.reduce((sum, row) => sum + row.h, 0) <= room(0, true);
  const sizes = SIZES.map(look => ({ look, lines: s.sales.map(row => line(row, look)) }));
  const { look, lines } = sizes.find(x => one(x.lines)) ?? sizes[sizes.length - 1];
  const pages = paginate(lines.map(row => row.h), room);
  const many = pages.length > 1;

  return pages.map(([from, to], page) => () => {
    const number = many ? `${page + 1} / ${pages.length}쪽` : '';
    if (page) {
      p.text('거래명세서', LEFT, TOP, 26, 6.5, { size: 12, bold: true, color: DARK, pad: 0.5 });
      p.text(`${s.customer.name}, ${range}`, LEFT + 26, TOP, WIDTH - 26 - 18, 6.5, { size: 9 });
    }
    else {
      p.text('거 래 명 세 서', LEFT, TOP, WIDTH, 11, { size: 22, bold: true, color: DARK, align: 'center' });
      p.text(range, LEFT, TOP + 11, WIDTH, 6, { size: 10.5, align: 'center' });
      p.text(today && `만든 날 ${full(today)}`, LEFT + WIDTH - 45, TOP + 11, 45, 6, { size: 8.5, color: SUB, align: 'right', pad: 0.5 });
      drawParties(partiesAt);
      drawSums(sumsAt);
      if (many && me.account) {
        drawPay(payAt);
      }
      p.text(`${unit}금액 단위는 원입니다.`, LEFT, firstTable(many) - 5.5, WIDTH, 5.5, { size: 8.5, color: SUB, align: 'right', pad: 0.5 });
    }
    p.text(number, LEFT + WIDTH - 20, TOP, 20, 6.5, { size: 9, color: SUB, align: 'right', pad: 0.5 });

    let y = drawHead(page ? nextTable : firstTable(many));
    for (const row of lines.slice(from, to)) {
      row.draw(y);
      y += row.h;
    }
    if (to < lines.length) {
      p.text('다음 쪽에 이어집니다', LEFT, y, WIDTH, 5, { size: 8.5, color: SUB, align: 'right', pad: 0.5 });
    }
    else {
      const space = END - tail - y;
      const blanks = Math.floor(space / look.h + 0.01);
      for (let i = 0; i < blanks; i++) {
        drawBlank(y, space / blanks, look.size, i ? '' : lines.length ? '이하 여백' : '이 기간에는 납품이 없습니다');
        y += space / blanks;
      }
      drawTail(y);
    }
    if (me.foot) {
      p.text('too-liz.com에서 만든 명세서입니다', LEFT, 286, WIDTH, 4, { size: 7, color: PALE, align: 'center', link: 'https://too-liz.com/phone/monthly-statement' });
    }
  });
}
