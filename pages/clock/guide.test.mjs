// @vitest-environment node
// 출퇴근을 다루는 안내 글 둘: 식이 식으로 읽히고 옛 엑셀에도 있는 함수만 쓰는지, 표에 적은 답이 1분씩 다시 센 것과 같은지, 길이 모두 닿는지, 하지 않을 말을 적지 않았는지
// 식을 정말로 셈해 보는 일은 여기서 하지 않는다. LibreOffice 로 따로 셈해 표의 답과 견주었다
import { existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import { pages } from '../../scripts/pages.mjs';
import { parse, show } from '../check/formula.js';
import { since } from '../check/names.js';
import { BUSINESS, EXCEL_PRICE, LINKED_PRICE } from '../config.mjs';
import { guidePath } from '../guide.mjs';
import * as punches from '../guide/fingerprint-attendance-excel.mjs';
import * as hours from '../guide/work-hours-in-excel.mjs';
import { PAPERS } from '../papers.mjs';
import { ADVICE, TOOL as BOX, day } from './probe.mjs';

const TOOL = '/excel/work-hours';
const [HOURS, PUNCHES] = [hours, punches].map(m => guidePath(m.default));
const BOTH = [['근무시간', HOURS, hours], ['지문', PUNCHES, punches]];
const written = text => text.replaceAll('\u00A0', ' ').replaceAll('\u2060', '').trim();
const formulas = m => Object.entries(m).filter(([, x]) => typeof x === 'string' && x.startsWith('='));
const count = (all, bit) => all.split(bit).length - 1;

const docs = new Map(); // 주소 → 쪽
beforeAll(async () => {
  (await pages()).forEach(([name, html]) => docs.set(`/${name.replace(/\.html$/, '').replace(/^index$/, '')}`, html));
  [HOURS, PUNCHES].forEach(path => docs.set(path, new JSDOM(docs.get(path)).window.document));
});
function open(path) { // 다른 쪽은 볼 때에만 읽는다
  const page = docs.get(path);
  typeof page === 'string' && docs.set(path, new JSDOM(page).window.document);
  return docs.get(path);
}
function read(path) { // 아래의 다른 글 목록과, 파는 급여 엑셀을 알리는 줄(pages/shelf 에서 따로 본다)은 뺀다
  const box = open(path).querySelector('main article').cloneNode(true);
  box.querySelectorAll('a[href="/excel/staff-pay"]').forEach(a => a.closest('p').remove());
  return written(box.textContent);
}
function tables(path, id) { // id 인 소제목 아래의 표들. 제목 줄은 뺀 칸의 글
  const found = [];
  for (let x = open(path).getElementById(id).nextElementSibling; x && x.tagName !== 'H2'; x = x.nextElementSibling) {
    found.push(...x.querySelectorAll('table'));
  }
  return found.map(t => [...t.tBodies[0].rows].map(row => [...row.cells].map(cell => written(cell.textContent))));
}
const shown = rows => rows.map(row => row.map(x => (x === '' ? '(빈칸)' : x.toLocaleString('ko-KR')))); // 표에 적히는 꼴

// ---- 답을 식과 다른 길로 다시 센다
const mins = t => t.split(':').slice(0, 2).reduce((n, x) => n * 60 + Number(x), 0);
const secs = t => `${t}:0`.split(':').slice(0, 3).reduce((n, x) => n * 60 + Number(x), 0);
const serial = date => Date.parse(`${date}T00:00Z`) / 86400000;
const monday = date => serial(date) - (new Date(serial(date) * 86400000).getUTCDay() + 6) % 7;
const clock = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const said = m => (m % 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m / 60}시간`);

// 1분씩 걸으며 센다. rows: [[날짜, 이름, 출근, 퇴근, 쉰 분]]. 휴일에 일한 것도 한 주 40시간에는 넣는다
function walk(rows, offs = []) {
  const [days, weeks] = [{}, {}];
  return rows.map(([date, name, start, end, rest]) => {
    if (!start || !end) {
      return { work: '', over8: '', night: '', over40: '' };
    }
    const [from, until] = [mins(start), mins(end) + (mins(end) < mins(start) ? 1440 : 0)];
    const sum = { work: until - from - rest, over8: 0, night: 0, over40: 0 };
    for (let m = from; m < until; m++) {
      sum.night += m % 1440 >= 22 * 60 || m % 1440 < 6 * 60;
    }
    const [today, week] = [`${name} ${date}`, `${name} ${monday(date)}`];
    for (let i = 0; i < sum.work; i++) {
      days[today] = (days[today] ?? 0) + 1;
      if (days[today] > 480) {
        sum.over8++;
        continue;
      }
      weeks[week] = (weeks[week] ?? 0) + 1;
      sum.over40 += weeks[week] > 2400;
    }
    return offs.includes(date) ? { ...sum, over40: '' } : sum;
  });
}

// 찍힌 것을 근무일마다 모은다. rows: [[날짜, 시각, 이름]], turn 은 하루가 바뀌는 시각
function gather(rows, turn) {
  const at = ([date, time]) => serial(date) * 86400 + secs(time);
  const shift = row => Math.floor((at(row) - secs(turn)) / 86400);
  return rows.map((row, i) => {
    const same = rows.filter(x => x[2] === row[2] && shift(x) === shift(row)).map(at).sort((a, b) => a - b);
    const first = rows.findIndex(x => x[2] === row[2] && shift(x) === shift(row)) === i;
    const tell = s => `${new Date(s * 1000).toISOString().slice(5, 10)} ${clock(Math.floor(s % 86400 / 60))}`;
    return [tell(shift(row) * 86400).slice(0, 5), first ? tell(same[0]) : '', first && same.at(-1) - same[0] >= 600 ? tell(same.at(-1)) : ''];
  });
}

describe.each(BOTH)('%s 글의 식', (_, path, m) => {
  it.each(formulas(m))('%s: 엑셀이 식으로 읽고, 2010에도 있는 함수만 쓴다', (_, text) => {
    const [row, col] = [2, 3];
    const bare = text.replace(/"[^"]*"/g, '""'); // 따옴표 속의 글은 뺀 것
    expect(show(parse(text.slice(1), row, col), row, col)).toBe(text);
    expect(count(bare, '('), '괄호의 짝').toBe(count(bare, ')')); // parse 는 닫는 괄호가 모자라도 읽어 준다
    (bare.match(/[A-Z]+(?=\()/g) ?? []).forEach(name => expect(since(name) ?? 0, name).toBeLessThanOrEqual(2010));
  });

  it('글에 빠짐없이 있고, 내보내지 않은 식은 글에 없다', () => {
    const codes = [...open(path).querySelectorAll('main code')].map(x => written(x.textContent));
    const all = [...formulas(hours), ...formulas(punches)].map(([, x]) => x);
    expect(codes.length).toBeGreaterThan(15);
    formulas(m).filter(([name]) => name !== 'WORK' || m === hours).forEach(([name, text]) => expect(codes, name).toContain(text));
    codes.forEach(text => expect(all, text).toContain(text));
  });

  it('깨진 글자가 없고, 표의 줄마다 칸 수가 같다', () => {
    [...open(path).querySelectorAll('main article table')].forEach((table) => {
      const widths = [...table.rows].map(row => row.cells.length);
      expect(new Set(widths).size, table.textContent.slice(0, 40)).toBe(1);
    });
    expect(read(path)).not.toMatch(/undefined|NaN|\[object|&\w+;/);
  });
});

describe('근무시간 글의 답', () => {
  const { CROSS, HOURS: SUM, NIGHT, NIGHTS, OFFS, OFF_WEEK, RECORDS, RESTED, RESTS, SHAPES, SUMS, TWICE, TYPED, napped, other } = hours;

  it('하루와 한 주를 1분씩 다시 센 것과 같다', () => {
    const got = walk(RECORDS);
    RECORDS.forEach(([date, name, , , , ...answers], i) => expect([got[i].work, got[i].over8, got[i].night, got[i].over40], `${date} ${name}`).toEqual(answers));
    SUMS.forEach(([name, ...answers]) => {
      const mine = got.filter((x, i) => RECORDS[i][1] === name && x.work !== '');
      const add = key => mine.reduce((n, x) => n + x[key], 0) / 60;
      expect([mine.length, add('work'), add('over8'), add('over40'), add('night')], name).toEqual(answers);
    });
    NIGHTS.forEach(([start, end, night]) => expect(walk([['2026-12-07', '이하늘', start, end, 0]])[0].night, start).toBe(night));
    expect(walk(TWICE.map(([start, end, rest]) => ['2026-12-07', '최나무', start, end, rest])).map(x => [x.work, x.over8])).toEqual(TWICE.map(x => x.slice(3)));
  });

  it('맞는 답이 표에 그대로 적혀 있다', () => {
    const mine = RECORDS.filter(x => x[1] === '김보기');
    expect(tables(HOURS, 'midnight')[0]).toEqual(shown([2, 6, 7, 8].map(i => RECORDS[i].slice(2, 6))));
    expect(tables(HOURS, 'break')).toEqual([shown(RESTS.map((x, i) => [`${i + 2}줄`, ...x])), shown(RESTED)]);
    expect(tables(HOURS, 'night')[0]).toEqual(shown(NIGHTS));
    expect(tables(HOURS, 'over')[0]).toEqual(shown(mine.map(x => [day(x[0]), `${x[2]}~${x[3]}`, x[5], x[6], x[8]])));
    expect(tables(HOURS, 'month')[0]).toEqual([['11-30(월)', '480', '0', '없음'], ['12-01~12-04', '날마다 480', '0', '0'], ['12-05(토)', '480', '480', '0']]);
    expect(tables(HOURS, 'holiday')[0]).toEqual(shown(OFF_WEEK.slice(3).map(([date, , ...rest]) => [day(date), ...rest])));
    expect(tables(HOURS, 'people')[1]).toEqual(shown(SUMS));
    expect(tables(HOURS, 'text')[0]).toEqual(TYPED);
    expect(tables(HOURS, 'ledger')[0]).toEqual([...shown([SUMS[1], SUMS[0]].map(x => x.slice(0, 3))), ['신단비', '직접 보기', '직접 보기']]);
    [HOURS, PUNCHES].forEach(path => expect(tables(path, 'tool')).toEqual([])); // 도구 자리에는 진짜 화면 그림이 있다
  });

  it('쉬는 시간은 머문 시간에 맞는 규칙으로 뺀다', () => {
    RESTED.forEach(([start, end, rest, work]) => {
      const stay = mins(end) - mins(start);
      expect(RESTS.filter(([from]) => stay >= from * 60).at(-1)[1], end).toBe(rest);
      expect(stay - rest, end).toBe(work);
    });
  });

  it('두 달에 걸친 주와 휴일이 든 주', () => {
    const nine = rows => rows.map(([date]) => [date, '김보기', '9:00', '18:00', 60]);
    expect(walk(nine(CROSS)).map(x => [x.work, x.over40])).toEqual(CROSS.map(x => x.slice(1)));
    expect(walk(nine(CROSS.slice(1))).every(x => x.over40 === 0)).toBe(true); // 11월 30일을 빼면 넘은 것이 사라진다
    expect(new Set(CROSS.map(([date]) => monday(date)))).toEqual(new Set([serial('2026-11-30')]));
    const got = walk(OFF_WEEK.map(([date, end]) => [date, '장겨울', '9:00', end, 60]), OFFS);
    OFF_WEEK.forEach(([date, , work, over8, off, over40], i) => expect([got[i].work, got[i].over8, OFFS.includes(date) ? '휴일' : '', got[i].over40], date).toEqual([work, over8, off, over40]));
  });

  it('시간의 꼴을 바꾼 것과 글자에서 읽은 시각', () => {
    SHAPES.forEach(([m, short, words, decimal]) => expect([clock(m), said(m), Math.round(m / 60 * 100) / 100]).toEqual([short, words, decimal]));
    expect([tables(HOURS, 'total')[0], tables(HOURS, 'decimal')[0]]).toEqual([shown(SHAPES.slice(2).map(x => x.slice(0, 3))), shown(SHAPES.slice(0, 3).map(([a, b, , c]) => [a, b, c]))]);
    TYPED.forEach(([typed, answer]) => {
      const [, h, m] = typed.match(/(\d{1,2}):?(\d\d)(?::\d\d)?(?: PM)?$/) ?? [];
      expect(h ? clock((Number(h) + (/오후|PM/.test(typed) && Number(h) < 12 ? 12 : 0)) * 60 + Number(m)) : typed, typed).toBe(answer);
    });
  });

  it('바꾸라고 한 글자가 정말 그 식에 있다', () => {
    expect(SUM).toMatch(/^=SUMIFS\(기록!\$F\$2:\$F\$2000,/);
    expect(count(SUM, '$F')).toBe(2);
    ['G', 'J', 'H'].forEach(col => expect(other(col)).toBe(SUM.replace('$F$2:$F$2000', `$${col}$2:$${col}$2000`)));
    expect(NIGHT.endsWith('*60,0))')).toBe(true);
    expect(napped(NIGHT)).toBe(`${NIGHT.slice(0, -1)}-M2)`);
    expect(show(parse(napped(NIGHT).slice(1), 2, 8), 2, 8)).toBe(napped(NIGHT));
    ['*60,0))', '*60,0)-M2)', '$F$2:$F$2000'].forEach(x => expect(read(HOURS)).toContain(x));
    expect([count(hours.OVER8, '480'), count(hours.OVER40, '2400'), count(hours.DAYS, '2000')]).toEqual([1, 1, 4]);
  });

  it('글 속의 셈이 맞다', () => {
    const text = read(HOURS);
    const cut = (Math.round(500 / 60 * 100) / 100 * 20); // 8시간 20분을 8.33으로 적어 스무 날
    expect([Math.round(cut * 10) / 10, Math.round(500 * 20 - cut * 60)]).toEqual([166.6, 4]);
    expect([24 * 60 - mins('9:00'), 7.5 / 24, Math.round(8.3 * 60)]).toEqual([15 * 60, 0.3125, 480 + 18]);
    expect([['18:00', '24:30'], ['18:00', '0:30']].map(([a, b]) => (mins(b) - mins(a) + 1440) % 1440)).toEqual([390, 390]);
    expect([12 * 4 - 40, (12 - 8) * 4]).toEqual([8, 16]);
    expect([day('2026-12-12'), day('2026-12-01'), day('2027-01-01'), day('2026-12-28')]).toEqual(['12-12(토)', '12-01(화)', '01-01(금)', '12-28(월)']);
    expect(serial('2026-12-07') + 25569).toBe(46363);
    const off = walk(OFF_WEEK.map(([date, end]) => [date, '장겨울', '9:00', end, 60])).map((x, i) => ({ ...x, off: OFF_WEEK[i][4] }));
    const add = (list, key) => list.reduce((n, x) => n + x[key], 0) / 60;
    const [work, over] = [off.filter(x => x.off), off.filter(x => !x.off)];
    expect(text).toContain(`D3은 ${add(over, 'over8')}, G3은 ${add(work, 'work') - add(work, 'over8')}, H3은 ${add(work, 'over8')}입니다`);
    expect(text).toContain(`위의 두 분이면 ${SUMS.reduce((n, x) => n + x[2], 0)}시간입니다`);
    ['166.6시간', '4분이 모자랍니다', '15시간으로', '0.3125', '8시간 18분', '16시간이지만', '46363', '390분입니다', '47시간에서 7시간을 뺀 40시간'].forEach(x => expect(text).toContain(x));
  });
});

describe('지문 글의 답', () => {
  const { DATETIMES, DOUBLES, EDGES, FOUR, LOOKS, OVERNIGHT, PAIRS, PUNCHES: ROWS, STUCK } = punches;

  it('찍힌 것을 근무일마다 다시 모은 것과 같다', () => {
    expect(gather(ROWS, '5:00')).toEqual(ROWS.map(x => x.slice(3)));
    expect(tables(PUNCHES, 'day')[0]).toEqual(shown(ROWS.map(([date, time, ...rest]) => [`${date.slice(5)} ${time}`, ...rest])));
    expect(tables(PUNCHES, 'turn')[0]).toEqual(shown(OVERNIGHT.map(([date, time, ...rest]) => [`${date.slice(5)} ${time}`, ...rest])));
    const night = turn => gather(OVERNIGHT.map(([date, time]) => [date, time, '이하늘']), turn);
    expect(night('5:00').map(x => x[0])).toEqual(OVERNIGHT.map(x => x[2]));
    expect(night('12:00').map(x => x[0])).toEqual(OVERNIGHT.map(x => x[3]));
    expect([night('5:00').map(x => x[2]), night('12:00')[0][2]]).toEqual([['', ''], '12-04 7:00']);
  });

  it('1일부터 말일까지만 받으면 첫 새벽과 마지막 밤이 어긋나고, 앞뒤로 하루씩 더 받으면 맞는다', () => {
    expect(gather(EDGES.slice(1, 3), '5:00')).toEqual([['11-30', '12-01 2:10', ''], ['12-31', '12-31 17:02', '']]);
    expect(gather(EDGES, '5:00').filter(x => x[1])).toEqual([['11-30', '11-30 17:02', '12-01 2:10'], ['12-31', '12-31 17:02', '01-01 1:34']]);
    expect(read(PUNCHES)).toContain('1일 새벽 2시 10분에 찍힌 것은 11월 30일의 퇴근');
  });

  it('볼 것과 두 번 찍힌 줄', () => {
    const real = t => /^\d+:\d\d$/.test(t);
    LOOKS.forEach(([start, end, answer]) => {
      const stay = real(start) && real(end) ? (mins(end) - mins(start) + 1440) % 1440 : 0;
      expect(!start ? '출근 없음' : !end ? '퇴근 없음' : !stay ? '시각이 글자' : stay > 960 ? '16시간 넘음' : '').toBe(answer);
      answer && expect(punches.LOOK).toContain(`"${answer}"`);
    });
    DOUBLES.forEach(([, time, , answer], i) => expect(i > 0 && secs(time) - secs(DOUBLES[i - 1][1]) < 180 ? '두 번' : '', time).toBe(answer));
    expect([tables(PUNCHES, 'missing')[0], tables(PUNCHES, 'twice')[0]]).toEqual([shown(LOOKS), shown(DOUBLES.map(([date, ...rest]) => [date.slice(5), ...rest]))]);
  });

  it('고치라고 한 수와 글자가 정말 그 식에 있다', () => {
    expect([[punches.TWICE, '<180'], [punches.OUT, '<10,'], [punches.LOOK, '>960'], [punches.MOVED, '"05:00"'], [punches.FIRST, '$3000'], [punches.LAST, '$3000']].filter(([text, bit]) => !text.includes(bit))).toEqual([]);
    ['식 속의 180은 초', '식 속의 960분', '식 속의 3000', '10분도 떨어져 있지 않으면', '새벽 5시 전의 퇴근', '3분이 안 되어'].forEach(x => expect(read(PUNCHES)).toContain(x));
  });

  it('네 번 찍힌 날은 둘씩 짝지으면 9시간 14분이고 처음과 끝만 보면 11시간 12분이다', () => {
    const at = FOUR.map(([time]) => mins(time));
    FOUR.forEach(([time, kind, mate], i) => expect([time, i % 2 ? '퇴근' : '출근', i % 2 ? '' : FOUR[i + 1][0]]).toEqual([time, kind, mate]));
    const [ends, twos] = [at.at(-1) - at[0], at[1] - at[0] + at[3] - at[2]];
    expect([said(ends), said(twos), said(ends - twos)]).toEqual(['11시간 12분', '9시간 14분', '1시간 58분']);
    expect(tables(PUNCHES, 'middle')).toEqual([[['처음과 마지막만', '10:58~22:10', said(ends)], ['둘씩 짝지어', '10:58~15:0217:00~22:10', said(twos)]], shown(FOUR)]);
    expect(read(PUNCHES)).toContain(`문을 닫은 ${said(ends - twos)}만큼 다릅니다`);
  });

  it('출근과 퇴근이 적힌 줄의 짝', () => {
    const at = ([date, time]) => serial(date) * 1440 + mins(time);
    const mate = i => PAIRS[i]?.[2] === '출근' && PAIRS[i + 1]?.[2] === '퇴근' && at(PAIRS[i + 1]) - at(PAIRS[i]) < 1440 ? `${PAIRS[i + 1][0].slice(5)} ${PAIRS[i + 1][1]}` : '';
    PAIRS.forEach(([date, time, kind, ...answers], i) => {
      const look = kind === '출근' ? mate(i) ? '' : '퇴근 없음' : mate(i - 1) ? '' : '출근 없음';
      expect([mate(i), look], `${date} ${time}`).toEqual(answers);
    });
    expect(tables(PUNCHES, 'pair')[0]).toEqual(shown(PAIRS.map(([date, ...rest]) => [date.slice(5), ...rest])));
  });

  it('붙은 시각에서 새벽 것을 앞날로 옮기고 둘씩 더한다', () => {
    const split = STUCK.map(([, raw]) => raw.match(/\d\d:\d\d/g));
    STUCK.forEach(([date, raw, moved, answer], i) => {
      expect(split[i].join(''), date).toBe(raw);
      const early = (split[i + 1] ?? []).filter(t => mins(t) < 300);
      const mine = [...split[i].filter(t => mins(t) >= 300), ...early];
      expect(mine.join(''), date).toBe(moved);
      const pairs = mine.map((t, k) => mins(t) + (k && mins(t) < mins(mine[k - 1]) ? 1440 : 0));
      expect(pairs.length % 2 ? '직접 보기' : pairs.reduce((n, x, k) => n + (k % 2 ? x : -x), 0), date).toBe(answer);
    });
    expect([said(554), said(445)]).toEqual(['9시간 14분', '7시간 25분']);
    expect(tables(PUNCHES, 'stuck')[0]).toEqual(shown(STUCK.map(([date, ...rest]) => [day(date), ...rest])));
    ['554분은 9시간 14분', '445분은 7시간 25분'].forEach(x => expect(read(PUNCHES)).toContain(x));
  });

  it('날짜와 시각이 한 칸에 든 글자', () => {
    DATETIMES.forEach(([typed, date, time]) => {
      const [, , m, d, half, h, min] = typed.match(/^(\d{4})\D(\d\d)\D(\d\d) (?:(오전|오후) )?(\d+):(\d\d)/);
      expect([`${m}-${d}`, clock((Number(h) % 12 + (half === '오후' || (!half && h >= 12) ? 12 : 0)) * 60 + Number(min))], typed).toEqual([date, time]);
    });
    expect(tables(PUNCHES, 'datetime')[0]).toEqual(DATETIMES);
    expect((serial('2026-12-03') + 25569 + secs('8:57:14') / 86400).toFixed(2)).toBe('46359.37');
    expect(read(PUNCHES)).toContain('46359.37');
  });
});

describe('가는 길', () => {
  it.each(BOTH)('%s 글 안의 길이 모두 닿는다', (_, path) => {
    const links = [...open(path).querySelectorAll('main a[href^="#"], main a[href^="/"]')];
    expect(links.length).toBeGreaterThan(20);
    links.forEach((a) => {
      const [to, id] = a.getAttribute('href').split('#');
      if (to.startsWith('/s/')) {
        expect(existsSync(new URL(`../assets${to.slice(2).split('?')[0]}`, import.meta.url)), a.outerHTML).toBe(true);
        return;
      }
      if (to === '/forms') {
        expect(id in PAPERS, a.outerHTML).toBe(true);
        return;
      }
      const there = to ? open(to) : open(path);
      expect(there, a.outerHTML).toBeTruthy();
      id && expect(there.getElementById(id), a.outerHTML).toBeTruthy();
    });
    [...open(path).querySelectorAll('main a[href^="http"]')].forEach(a => expect(a.href).toMatch(/^https:\/\/www\.law\.go\.kr\//));
  });

  it('두 글이 서로 이어지고, 끝에서 도구와 급여 쪽으로 간다', () => {
    const goes = (path, to) => open(path).querySelectorAll(`main .text a[href^="${to}"]`).length > 0;
    expect([goes(HOURS, PUNCHES), goes(PUNCHES, HOURS)]).toEqual([true, true]);
    [HOURS, PUNCHES].forEach(path => [TOOL, '/excel/payslips', '/excel/payroll'].forEach(to => expect(goes(path, to), `${path} ${to}`).toBe(true)));
    BOTH.forEach(([, , m]) => {
      expect(m.default.next.href).toBe(TOOL);
      expect(m.default.blocks.at(-1)).toMatchObject({ id: 'tool', h2: '파일째로 한꺼번에 세려면' });
      expect(m.default.blocks.at(-1).html).toContain(BOX);
      expect(m.default.blocks.at(-1).html.endsWith(ADVICE)).toBe(true);
    });
  });
});

describe('하지 않을 말', () => {
  it.each(BOTH)('%s 글: 법에 맞는지 말하지 않고, 겁주지 않고, 규칙을 못 박지 않는다', (_, path) => {
    const text = read(path);
    expect(text).not.toMatch(/유일|하나뿐|완벽|100%|과태료|벌금|위반|불법|결근|지각|주휴수당|연장수당|야간수당|휴일수당|대상입니다|의무입니다|무조건/);
    expect(text).not.toMatch(/52시간을 넘었습니다|52시간 안이라|토요일은 휴일|법에서 한 주는|법에 따라 30분|알바는 하루 8시간을 넘어야/);
    expect(text).not.toMatch(/법에 맞(?:게|춰)|급여를 계산해|노무 걱정|작성 대행/);
    expect(text).toContain('이 글은 노무 상담이 아닙니다. 우리 가게에 어떻게 맞는지는 고용노동부 고객상담센터 1350에 물어보세요. 국번 없이 누르면 됩니다.');
  });

  it('갈리는 것과 확인하지 못한 것을 그대로 적는다', () => {
    ['딱 집어 말한 글은 찾지 못했으니', '자정부터 휴일로 보는지는 답이 갈리니', '한 주는 월요일부터 일요일까지로 셉니다. 가게에서 정한 요일이 있으면 바꾸세요.', '기록에 찍힌 대로 1분씩 셉니다. 자르거나 올리지 않습니다.', '알 수 없어 세지 않습니다'].forEach(x => expect(read(HOURS)).toContain(x));
    ['실제 기기의 파일로는 시험하지 못했으니', '정해진 퇴근 시각으로 채우지 마세요'].forEach(x => expect(read(PUNCHES)).toContain(x));
  });

  it('값은 맞춤 제작을 열었을 때만 나온다', () => {
    const prices = [HOURS, PUNCHES].map(path => (read(path).match(/[\d,]+원/g) ?? []));
    const won = n => `${n.toLocaleString('ko-KR')}원`;
    expect(prices).toEqual(BUSINESS ? [[won(EXCEL_PRICE), won(LINKED_PRICE)], [won(LINKED_PRICE)]] : [[], []]);
    BUSINESS && [HOURS, PUNCHES].forEach(path => expect(read(path)).toContain('급여를 계산하거나 법에 맞는지 보아 드리는 일은 하지 않습니다.'));
  });
});
