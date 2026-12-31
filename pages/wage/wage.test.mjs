// @vitest-environment node
// 급여 안내 글 넷(주휴수당, 알바 월급, 5명 미만, 설날): 적은 금액이 다른 길로 다시 셈한 것과 같은지, 식이 옛 엑셀에서도 식으로 읽히는지, 길이 모두 닿는지, 하지 않을 말을 적지 않았는지
// 식을 정말로 셈해 보는 일은 여기서 하지 않는다. LibreOffice 로 따로 셈해 표의 답과 견주었다
import { existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { pages } from '../../scripts/pages.mjs';
import { YEAR_RATES } from '../../src/tools/korean-salary-calculator/korean-salary-calculator.service';
import { parse, show } from '../check/formula.js';
import { since } from '../check/names.js';
import { BUSINESS, SHELF } from '../config.mjs';
import { guidePath, story } from '../guide.mjs';
import { GUIDES } from '../guides.mjs';
import * as seollal from '../guide/holiday-pay-seollal.mjs';
import * as over from '../guide/insurance-over-60.mjs';
import * as monthly from '../guide/part-time-monthly-pay.mjs';
import * as under from '../guide/under-five-employees.mjs';
import * as weekly from '../guide/weekly-holiday-pay.mjs';
import { HOLIDAYS } from '../phone/core/holidays.js';
import { DRAWN, LAST, RATES, WAGE, YEAR, cuts, monthPay, restPay } from './pay.mjs';

const FOUR = [['주휴수당', weekly], ['알바 월급', monthly], ['5명 미만', under], ['설날', seollal]].map(([name, m]) => [name, guidePath(m.default), m]);
const [WEEKLY, MONTHLY, UNDER, SEOLLAL] = FOUR.map(x => x[1]);
const OVER = guidePath(over.default); // 나중에 더한 글: 60세, 65세가 넘은 직원
const ALL = [...FOUR, ['60세가 넘은 직원', OVER, over]];
const written = text => text.replaceAll('\u00A0', ' ').replaceAll('\u2060', '').trim();
const formulas = m => Object.entries(m).filter(([, x]) => typeof x === 'string' && x.startsWith('='));
const count = (all, bit) => all.split(bit).length - 1;
const krw = n => `${String(n).replace(/\B(?=(\d{3})+$)/g, ',')}원`;

const docs = new Map(); // 주소 → 쪽
beforeAll(async () => {
  (await pages()).forEach(([name, html]) => docs.set(`/${name.replace(/\.html$/, '').replace(/^index$/, '')}`, html));
});
function open(path) { // 다른 쪽은 볼 때에만 읽는다
  const page = docs.get(path);
  typeof page === 'string' && docs.set(path, new JSDOM(page).window.document);
  return docs.get(path);
}
const read = path => written(open(path).querySelector('main article').textContent);
function tables(path, id) { // id 인 소제목 아래의 표들. 제목 줄은 뺀 칸의 글
  const found = [];
  for (let x = open(path).getElementById(id).nextElementSibling; x && x.tagName !== 'H2'; x = x.nextElementSibling) {
    found.push(...x.querySelectorAll('table'));
  }
  return found.map(t => [...t.tBodies[0].rows].map(row => [...row.cells].map(cell => written(cell.textContent))));
}

// ---- 글과 다른 길로 다시 센다. 돈은 모두 정수로 센다
const won = n => (Number.isInteger(n) ? n : Number.NaN);
const rest = hours => (hours < 15 ? 0 : won(8 * WAGE * Math.min(hours, 40) / 40)); // 하루 8시간씩 닷새(40시간)인 사람의 하루치에서 비례로
const down = (n, part) => Number((BigInt(n) * BigInt(part) / 100000n / 10n) * 10n); // part 는 10만분의 몇. 10원 아래는 버린다
function kept(told, paid, tax) { // 직원에게서 떼는 것과 사장님 몫
  const [pension, health] = [down(told - told % 1000, 5000), down(told, 3595)];
  const care = down(health, 13900);
  const same = pension + health + care;
  return { sum: same + down(paid, 1000) + tax + down(tax, 10000), boss: same + down(paid, 1250) };
}
const stamp = date => Date.parse(`${date}T00:00Z`) / 86400000;
const dow = n => (n + 3) % 7; // 0 은 월요일
const between = (a, b) => Array.from({ length: stamp(b) - stamp(a) + 1 }, (_, i) => stamp(a) + i);

describe('주휴수당 글의 금액', () => {
  it('시간별 표가 하루치에서 비례로 다시 셈한 것과 같다', () => {
    expect(tables(WEEKLY, 'table')).toEqual([weekly.HOURS.map(h => [`${h}시간`, `${rest(h) / WAGE}시간`, krw(rest(h)), krw(won(h * WAGE + rest(h)))])]);
    expect([14, 14.9, 15, 40, 52].map(h => restPay(h))).toEqual([0, 0, 32100, 85600, 85600]);
    expect(read(WEEKLY)).toContain('주 15시간은 32,100원, 주 20시간은 42,800원, 주 40시간은 85,600원입니다');
  });

  it('두 사람의 1월을 날마다 걸으며 다시 센 것과 같다', () => {
    const turns = { 이하늘: [1, 3, 5], 박구름: [5, 6] }; // 화 목 토, 토 일
    const missed = ['이하늘 2027-01-12'].map(x => x.split(' ')).map(([who, date]) => `${who} ${stamp(date)}`);
    const mine = weekly.WEEKS.map(([who, monday, hours, due]) => {
      expect(dow(stamp(monday)), monday).toBe(0);
      expect(turns[who]).toHaveLength(due);
      const came = turns[who].filter(d => !missed.includes(`${who} ${stamp(monday) + d}`)).length;
      return [who, monday, hours, due, came, came === due ? rest(hours) : 0];
    });
    expect(weekly.WEEKS).toEqual(mine);
    const january = between('2027-01-01', '2027-01-31').filter(n => dow(n) === 6);
    expect(mine.filter(([who, monday]) => who === '이하늘' && january.includes(stamp(monday) + 6)).reduce((n, x) => n + x[5], 0)).toBe(weekly.TOTAL);
    expect(read(WEEKLY)).toContain(`위의 이하늘 님은 1월에 ${krw(weekly.TOTAL)}입니다`);
    expect(read(WEEKLY)).toContain('1월 12일 화요일에 결근했습니다');
  });

  it('주마다 시간이 다른 넉 주', () => {
    const sum = weekly.SHIFTS.reduce((a, b) => a + b);
    expect([sum, sum / 4 >= 15, sum * WAGE / 4 / 5]).toEqual([66, true, 35310]); // 한 주 평균의 5분의 1
    expect(count(read(WEEKLY), '35,310원')).toBe(2);
    expect(read(WEEKLY)).toContain('66 ÷ 20 = 3.3시간');
  });

  it('엿새, 시급에 넣은 주휴수당, 첫 주', () => {
    const text = read(WEEKLY);
    expect([36 / 6, 36 / 5, WAGE * 12 / 10, WAGE * 2 / 10, 209 * WAGE]).toEqual([6, 7.2, 12840, 2140, 2236300]);
    ['엿새에 36시간은 6시간', '7.2시간이라', '한 시간에 12,840원 이상', '5분의 1인 2,140원', '2,236,300원', `12월 31일까지는 ${krw(LAST)}`].forEach(x => expect(text).toContain(x));
    expect([dow(stamp('2026-12-28')), dow(stamp('2027-01-03'))]).toEqual([0, 6]);
  });
});

describe('알바 월급 글의 금액', () => {
  it('요율이 월급 계산기와 같다', () => {
    const now = YEAR_RATES[YEAR];
    expect([RATES.pension, RATES.health, RATES.care, RATES.job].map(x => Math.round(x * 1000))).toEqual([now.pension, now.health, now.longTermCare, now.employment].map(x => Math.round(x * 100000)));
  });

  it('한 달 평균과 떼는 돈, 사장님 몫이 정수로 다시 셈한 것과 같다', () => {
    const rows = Object.entries(monthly.TAX).map(([h, tax]) => {
      const week = Number(h) * WAGE + rest(Number(h));
      const pay = h === '40' ? 209 * WAGE : Math.floor((week * 365 + 83) / 84);
      const { sum, boss } = kept(pay, pay, tax);
      return { h, pay, sum, boss };
    });
    expect(tables(MONTHLY, 'table')).toEqual([rows.map(x => [`${x.h}시간`, krw(x.pay), krw(x.sum), krw(x.pay - x.sum)])]);
    expect(tables(MONTHLY, 'boss')).toEqual([rows.map(x => [`${x.h}시간`, krw(x.pay), krw(x.boss), krw(x.pay + x.boss)])]);
    rows.forEach(x => expect(Math.round(x.sum / x.pay * 100), x.h).toBeGreaterThanOrEqual(10));
    rows.forEach(x => expect(Math.round(x.sum / x.pay * 100), x.h).toBeLessThanOrEqual(11));
    expect((365 / 84).toFixed(3)).toBe('4.345');
  });

  it('소득세는 근로소득 간이세액표에 적힌 값이다', () => { // 월급 천 원 단위의 줄에서 가족 1명 칸을 손으로 옮긴 것. 새 표가 나오면 함께 고친다
    expect(monthly.TAX).toEqual({ 15: 0, 20: 1810, 25: 6600, 30: 12430, 35: 18210, 40: 26910 });
  });

  it('1월의 보기를 달력에서 다시 센 것과 같다', () => {
    const days = between('2027-01-01', '2027-01-31');
    const [came, sundays] = [days.filter(n => [1, 3, 5].includes(dow(n))).length, days.filter(n => dow(n) === 6).length];
    const pay = came * 5 * WAGE + sundays * rest(15);
    const { sum } = kept(monthPay(15), pay, 0);
    expect([came, sundays, pay, pay - sum]).toEqual([13, 5, 856000, 771380]);
    const rows = Object.fromEntries(tables(MONTHLY, 'month')[0].map(([what, how, money]) => [what, [how, money]]));
    expect(rows['일한 몫']).toEqual(['13일 × 5시간 × 10,700원', '695,500원']);
    expect(rows.주휴수당).toEqual(['일요일 5번 × 3시간 × 10,700원', '160,500원']);
    expect([rows['1월 급여'][1], rows['보내는 돈'][1]]).toEqual([krw(pay), krw(pay - sum)]);
    const minus = Object.values(rows).map(x => x[1]).filter(x => x.startsWith('-')).reduce((n, x) => n + Number(x.replace(/\D/g, '')), 0);
    expect(minus).toBe(sum);
  });

  it('하루 쓰는 사람, 수습, 하루 빠진 달', () => {
    const text = read(MONTHLY);
    expect([8 * WAGE, down(8 * WAGE, 1000), 8 * WAGE - down(8 * WAGE, 1000), WAGE * 9 / 10]).toEqual([85600, 850, 84750, 9630]);
    ['85,600원에서 850원을 떼고 84,750원', '한 시간에 9,630원', '모두 8시간, 85,600원이 줄어듭니다'].forEach(x => expect(text).toContain(x));
  });

  it('10원 아래를 버릴 때 소수의 끝수에 속지 않는다', () => {
    for (let told = 800000; told < 2400000; told += 997) {
      const [a, b] = [cuts(told, told + 12345), kept(told, told + 12345, 0)];
      expect([a.sum, a.boss], String(told)).toEqual([b.sum, b.boss]);
    }
  });
});

describe('5명이 안 되는 가게 글', () => {
  it('사람 수를 날마다 세어 본 것과 같다', () => {
    const month = between('2027-06-01', '2027-06-30'); // 평일 22일, 주말 8일인 달
    const end = n => dow(n) > 4;
    expect([month.filter(n => !end(n)).length, month.filter(end).length]).toEqual(under.DAYS);
    const rows = under.SHOPS.map(([a, b]) => {
      const seen = month.map(n => (end(n) ? b : a));
      const few = seen.filter(n => n < 5).length;
      return [`${a}명`, `${b}명`, `${(seen.reduce((x, y) => x + y) / seen.length).toFixed(1)}명`, `${few}일`, few >= seen.length / 2 ? '4명 이하' : '5명 이상'];
    });
    expect(tables(UNDER, 'count')).toEqual([rows]);
    const mean = rows.map(x => Number.parseFloat(x[2]));
    expect([mean[1] > 5, rows[1][4], mean[2] < 5, rows[2][4]]).toEqual([true, '4명 이하', true, '5명 이상']); // 표 아래의 말
  });

  it('달라지는 금액', () => {
    const [two, eight] = [2 * WAGE, 8 * WAGE];
    expect(tables(UNDER, 'pay')[0].map(x => x.slice(1))).toEqual([[two, two * 3 / 2], [two, two * 3 / 2], [eight, eight * 3 / 2], [rest(20), rest(20)]].map(x => x.map(krw)));
  });

  it('통과되지 않은 법을 바뀐 것처럼 적지 않는다', () => {
    const text = read(UNDER);
    expect(text).toContain('아직 바뀌지 않았습니다');
    expect(text).toContain('국회를 통과한 것은 찾지 못했습니다');
    expect(text).not.toMatch(/2027년부터 (?:모두 )?적용됩니다|곧 적용|근로기준법이 적용되지 않는 가게/);
  });
});

describe('60세, 65세가 넘은 직원 글', () => {
  it('금액이 정수로 다시 셈한 것과 같다', () => {
    const [pay, tax] = [over.PAY, 29160]; // 간이세액표에서 2,300천 원의 가족 1명 칸을 손으로 옮긴 것
    const all = kept(pay, pay, tax);
    const pension = down(pay, 5000);
    const rows = [all, { sum: all.sum - pension, boss: all.boss - pension }, { sum: all.sum - pension - down(pay, 1000), boss: all.boss - pension - down(pay, 1000) }];
    expect(rows.map(x => x.sum)).toEqual([264240, 149240, 126240]);
    expect(tables(OVER, 'money')).toEqual([rows.map((x, i) => [['60세가 되는 달까지', '60세가 넘은 분', '65세가 넘어서 새로 온 분'][i], krw(x.sum), krw(pay - x.sum), krw(x.boss)])]);
    [`국민연금 ${krw(pension)}을 떼지 않으니`, `보험료도 ${krw(pension)}이 줄어듭니다`, `월급이 230만 원이면 ${krw(down(pay, 250))}입니다`].forEach(x => expect(read(OVER)).toContain(x));
  });

  it('60세가 되는 달의 보기: 다음 날 빠지고, 그 달까지 떼고, 다음 달 15일까지 신고한다', () => {
    const born = '1967-03-15';
    const birthday = `${Number(born.slice(0, 4)) + 60}${born.slice(4)}`;
    const say = day => `${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일`;
    const out = new Date((stamp(birthday) + 1) * 86400000).toISOString().slice(0, 10);
    const due = `${birthday.slice(0, 5)}${String(Number(birthday.slice(5, 7)) + 1).padStart(2, '0')}-15`;
    expect(written(open(OVER).querySelector('#sixty ~ figure th').textContent)).toBe('1967년 3월 15일에 태어난 분');
    expect(tables(OVER, 'sixty')).toEqual([[['만 60세가 되는 날', `2027년 ${say(birthday)}`], ['국민연금에서 빠지는 날', say(out)], ['마지막으로 떼는 급여', '3월에 일한 급여'], ['사장님이 상실 신고를 하는 날', `${say(due)}까지`]]]);
    expect(over.BORN).toEqual({ sixty: 1967, late: 1962 });
    expect(read(OVER)).toContain('2027년에 만 60세가 되는 분은 1967년에, 만 65세가 되는 분은 1962년에 태어난 분입니다');
  });

  it('요율 표가 다른 글과 같고, 확인하지 못한 것은 물어볼 곳을 적는다', () => {
    const [rows] = tables(OVER, 'table');
    expect(rows.map(x => x[0])).toEqual([`국민연금 ${RATES.pension}%`, `건강보험 ${RATES.health}%`, `장기요양보험(건강보험료의 ${RATES.care}%)`, `고용보험 ${RATES.job}%`]);
    expect(rows.map(x => x.slice(1))).toEqual([['떼지 않음', '떼지 않음'], ['그대로', '그대로'], ['그대로', '그대로'], ['그대로', '떼지 않음']]);
    expect(read(OVER)).toContain('어떻게 하는지는 국민연금공단(국번 없이 1355)에 물어보세요');
    expect(read(OVER)).not.toMatch(/저절로 (?:처리|신고|상실)|신고하지 않아도|신고 안 해도/);
  });

  it('계산기, 급여대장, 다른 글에서 이리로 온다', () => {
    ['/calc/part-time-pay', '/phone/payroll', MONTHLY, '/excel/staff-pay'].forEach(x => expect(open(x).querySelector(`main a[href="${OVER}"]`), x).toBeTruthy());
  });
});

describe('설날 글', () => {
  it('날짜와 요일이 달력과 같다', () => {
    const names = Object.keys(HOLIDAYS).filter(x => x.startsWith(`${YEAR}-02`));
    expect(tables(SEOLLAL, 'days')[0].map(x => x[0])).toEqual(names.map(x => `${Number(x.slice(5, 7))}월 ${Number(x.slice(8))}일 ${'월화수목금토일'[dow(stamp(x))]}요일`));
    expect(names).toHaveLength(4);
  });

  it('한 시간씩 더한 것과 같다', () => {
    const pay = (off, worked, five) => { // off: 쉬어도 받는 시간. 반값(5,350원)을 몇 번 더하는지로 센다
      let halves = five ? off * 2 : 0;
      for (let i = 0; i < worked; i++) {
        halves += five ? i < 8 ? 3 : 4 : 2;
      }
      return krw(halves * WAGE / 2);
    };
    expect(tables(SEOLLAL, 'table')[0].map(x => x.slice(1))).toEqual([[8, 0], [8, 8], [8, 10], [0, 8]].map(([off, worked]) => [pay(off, worked, false), pay(off, worked, true)]));
    expect(tables(SEOLLAL, 'short')[0].map(x => x[1])).toEqual([`3시간, ${pay(3, 0, true)}`, pay(3, 5, true), pay(3, 5, true)]);
    const text = read(SEOLLAL);
    expect([2508000 / 209, 12000 * 12, 2 * WAGE / 2, 8 * 3 / 2]).toEqual([12000, 144000, 10700, 12]);
    ['평소의 2.5배입니다', '12,000원이고', '144,000원을 더 줍니다', '밤 2시간의 10,700원', '12시간을 유급으로'].forEach(x => expect(text).toContain(x));
  });
});

describe.each(ALL)('%s 글', (_, path, m) => {
  it('식은 엑셀이 식으로 읽고, 2007에도 있는 함수만 쓴다', () => {
    const codes = [...open(path).querySelectorAll('main code')].map(x => written(x.textContent));
    expect(codes.sort()).toEqual(formulas(m).map(([, text]) => text).sort()); // 글에 있는 식과 내보낸 식이 같다
    formulas(m).forEach(([name, text]) => {
      const bare = text.replace(/"[^"]*"/g, '""');
      expect(show(parse(text.slice(1), 2, 6), 2, 6), name).toBe(text);
      expect(count(bare, '('), `${name} 괄호의 짝`).toBe(count(bare, ')'));
      (bare.match(/[A-Z]+(?=\()/g) ?? []).forEach(one => expect(since(one), one).toBe(0));
    });
  });

  it('깨진 글자가 없고, 표의 줄마다 칸 수가 같다', () => {
    [...open(path).querySelectorAll('main article table')].forEach((table) => {
      expect(new Set([...table.rows].map(row => row.cells.length)).size, table.textContent.slice(0, 40)).toBe(1);
    });
    expect(read(path)).not.toMatch(/undefined|NaN|\[object|&\w+;|\d\.\d{4,}/);
  });

  it('길이 모두 닿고, 근거는 정해 둔 곳에서만 가져온다', () => {
    const links = [...open(path).querySelectorAll('main a[href^="#"], main a[href^="/"]')];
    expect(links.length).toBeGreaterThan(20);
    links.forEach((a) => {
      const [to, id] = a.getAttribute('href').split('#');
      if (to.startsWith('/s/')) {
        expect(existsSync(new URL(`../assets${to.slice(2).split('?')[0]}`, import.meta.url)), a.outerHTML).toBe(true);
        return;
      }
      const there = to ? open(to) : open(path);
      expect(there, a.outerHTML).toBeTruthy();
      id && expect(there.getElementById(id), a.outerHTML).toBeTruthy();
    });
    [...open(path).querySelectorAll('main a[href^="http"]')].forEach(a => expect(a.href).toMatch(/^https:\/\/(?:www\.law\.go\.kr\/|www\.moel\.go\.kr\/|www\.sidae\.com\/|www\.hankyung\.com\/)/));
  });

  it('급여 글끼리 서로 이어진다', () => {
    const others = FOUR.map(x => x[1]).filter(x => x !== path);
    const text = [...open(path).querySelectorAll('main .text a')].map(a => a.getAttribute('href').split('#')[0]);
    expect(others.filter(x => text.includes(x)).length).toBeGreaterThanOrEqual(1);
  });

  it('파는 엑셀은 한 번만 알리고, 값과 저희 것임을 함께 적는다', () => {
    const buys = [...open(path).querySelectorAll('main article a[href="/excel/staff-pay"]')];
    expect(buys).toHaveLength(SHELF ? 1 : 0);
    SHELF && expect(written(buys[0].closest('.probe').textContent)).toContain('저희가 파는 파일이고 25,000원입니다');
  });

  it('법에 맞는지 말하지 않고, 겁주지 않고, 끝에 물어볼 곳을 적는다', () => {
    const text = read(path);
    expect(text).not.toMatch(/유일|하나뿐|완벽|100%|과태료|벌금|징역|불법|틀림없|틀림 없|노무사|세무사|작성 대행|법에 맞(?:게|춰)|법을 지키|걱정 없/);
    expect(text).not.toMatch(/공포되|환불|최저가|할인/);
    expect(text).toContain('이 글은 노무 상담이 아닙니다. 우리 가게에 어떻게 맞는지는 고용노동부(국번 없이 1350)에 물어보세요.');
  });
});

describe('갈리는 것과 찾지 못한 것', () => {
  it('저희가 세는 법이라고 적는다', () => {
    ['이 주를 딱 집어 말한 고용노동부의 글은 찾지 못했습니다', '저희는 10,700원으로 셈하고'].forEach(x => expect(read(WEEKLY)).toContain(x));
    expect(read(MONTHLY)).toContain('고용보험의 80만 원과 1%는 2027년 1월 1일부터입니다');
  });
});

describe('표 그림', () => {
  it.each([...ALL.map(x => x[1]), '/guide/january-2027-changes'])('%s 에 한 장 있고, 그림 설명의 수가 모두 글에 있다', (path) => {
    const drawn = [...open(path).querySelectorAll('main article figure.seen img')];
    expect(drawn).toHaveLength(1);
    const [file] = drawn[0].getAttribute('src').slice(2).split('?');
    expect(existsSync(new URL(`../assets${file}`, import.meta.url)), file).toBe(true);
    const text = read(path);
    const told = drawn[0].alt.match(/[\d,.]*\d(?:원|%|시간|명)/g);
    expect(told.length).toBeGreaterThan(1);
    told.forEach(x => expect(text, x).toContain(x));
    expect(story(GUIDES.find(g => guidePath(g) === path))).toContain(`src="https://too-liz.com/s${file}?v=`); // 글 목록(rss.xml)에도 그림이 간다
  });

  it('해가 바뀌면 그림도 새로 만든다', () => expect(DRAWN).toBe(YEAR));

  it('글마다 대표 그림이 있다', () => {
    GUIDES.forEach((g) => {
      const facts = [...open(guidePath(g)).querySelectorAll('script[type="application/ld+json"]')].map(x => JSON.parse(x.textContent));
      const { image } = facts.find(x => x['@type'] === 'Article');
      expect(image).toMatch(/^https:\/\/too-liz\.com\/s\/img\/og-[\w-]+\.png\?v=/);
      expect(existsSync(new URL(`../assets${new URL(image).pathname.slice(2)}`, import.meta.url)), image).toBe(true);
    });
  });
});

describe('팔지 않을 때', () => {
  it('파는 엑셀의 자리가 글에서 사라진다', async () => {
    vi.resetModules();
    vi.doMock('../config.mjs', async () => ({ ...(await vi.importActual('../config.mjs')), BUSINESS, SHELF: null }));
    const { box } = await import('./pay.mjs');
    expect(box({ title: '제목', text: '글', img: 'paid-week.png', size: [895, 420], alt: '그림', note: '' })).toBe('');
    vi.doUnmock('../config.mjs');
  });
});
