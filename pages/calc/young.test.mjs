// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { openPage } from './open.js';
import { lastMonth, period, saving } from './young-calc.js';
import { page } from './young.mjs';
import { ZONES, townsOf, zoneOf } from './zones.js';

const at = name => ZONES.findIndex(([x]) => x === name);

describe('권역', () => {
  it('고시의 별표와 곳의 수가 같다: 58, 55, 55, 61', () => {
    const count = { 1: 25, 2: 5 + 5 + 1, 3: 1, 4: 0 }; // 서울 25, 광주 5, 대전 5, 세종 1, 제주 1은 시·군·구를 적지 않았다
    ZONES.forEach((_, i) => townsOf(i).forEach(([, zone]) => count[zone]++));
    expect(count).toEqual({ 1: 58, 2: 55, 3: 55, 4: 61 });
  });
  it('시·군·구로 권역을 찾는다', () => {
    expect([zoneOf(at('서울'), ''), zoneOf(at('경남'), '통영시'), zoneOf(at('강원'), '춘천시'), zoneOf(at('강원'), '고성군'), zoneOf(at('인천'), '강화군'), zoneOf(at('제주'), '')]).toEqual([1, 4, 2, 4, 3, 3]);
  });
});

describe('감면 기간', () => {
  it('취업한 날부터 몇 해가 되는 날이 든 달까지다. 1일에 취업했으면 그 앞 달까지로 본다', () => {
    expect([lastMonth('2027-01-04', 5), lastMonth('2025-01-01', 5), lastMonth('2024-12-20', 3)]).toEqual(['2032-01', '2029-12', '2027-12']);
  });
  it('2025년 말에 남아 있던 분만 새 기간을 쓴다', () => {
    // 통영에서 2025년 1월 1일에 취업한 청년: 2029년 12월에서 2034년 12월로(2027년부터 이렇게 달라집니다 17쪽의 예)
    expect(period({ kind: 'young', start: '2025-01-01', zone: 4 })).toMatchObject({ before: '2029-12', end: '2034-12', over: false });
    expect(period({ kind: 'young', start: '2021-06-10', zone: 2 })).toMatchObject({ before: '2026-06', end: '2027-06', revived: true, over: false });
    expect(period({ kind: 'young', start: '2020-11-10', zone: 4 })).toMatchObject({ end: '2025-11', over: true, revived: false }); // 이미 끝나서 10년으로 늘지 않는다
    expect(period({ kind: 'other', start: '2023-05-02', zone: 4 })).toMatchObject({ end: '2026-05', over: true });
    expect(period({ kind: 'other', start: '2027-03-02', zone: 2 })).toMatchObject({ before: '', end: '2030-03', rate: 75 });
  });
});

describe('덜 내는 세금', () => {
  it('손으로 센 것과 같다', () => {
    // 월급 300만, 3,600만 원. 근로소득공제 1,065만, 본인 150만, 국민연금 180만, 나머지 보험료 189만 남짓
    const health = Math.floor(3e6 * 0.03595 / 10) * 10;
    const dues = 12 * (health + Math.floor(health * 0.139 / 10) * 10 + 30000);
    const base = 36e6 - 10650000 - 1500000 - 1800000;
    const tax = x => x <= 14e6 ? x * 0.06 : 840000 + (x - 14e6) * 0.15;
    const most = 740000 - 3e6 * 0.008;
    const due = (whole, off, flat) => {
      const credit = Math.min(most, 715000 + (whole - 1300000) * 0.3);
      return Math.max(0, whole - off - credit * (1 - off / whole) - flat);
    };
    const [plain, listed] = [tax(base), tax(base - dues)];
    const full = Math.min(due(plain, 0, 130000), due(listed, 0, 0));
    const less = Math.min(due(plain, Math.min(2e6, plain * 0.9), 130000), due(listed, Math.min(2e6, listed * 0.9), 0));
    const got = saving(3e6, 90);
    expect(Math.abs(got.full - full * 1.1)).toBeLessThan(5);
    expect(Math.abs(got.less - less * 1.1)).toBeLessThan(5);
    expect([got.month, got.lighter]).toEqual([74350, 7430]);
  });
  it('한 해에 200만 원에서 멈춘다', () => {
    expect([saving(3e6, 90).capped, saving(5e6, 90).capped]).toEqual([false, true]);
    expect(saving(5e6, 90).saved).toBe(saving(5e6, 70).saved);
  });
});

describe('감면 계산 쪽', () => {
  let html;
  beforeAll(async () => {
    html = await page();
  });
  it('시·도를 고르면 시·군·구를 묻고, 고르면 답이 나온다', () => {
    const p = openPage(html, '/calc/young-worker-tax', '2027-01-04');
    expect([p.seen('town-field'), p.say('o-end'), p.say('o-zone'), p.seen('example')]).toEqual([false, '2032년 1월까지', '서울, 1권역', true]);
    p.choose('area', String(at('경남')));
    expect([p.seen('town-field'), p.seen('out'), p.say('wait')]).toEqual([true, false, '일하는 곳의 시·군·구를 골라 주세요.']);
    p.choose('town', '통영시');
    p.$('start').value = '2025-01-15';
    p.fire(p.$('start'), 'input');
    p.write('pay', '300만');
    expect([p.say('o-end'), p.say('o-zone'), p.say('o-rate'), p.seen('example')]).toEqual(['2035년 1월까지', '경남 통영시, 4권역', '90%', false]);
    expect(p.say('why')).toBe('전의 법으로는 2030년 1월까지였는데, 2027년부터 2035년 1월까지로 늘었습니다.');
    expect(p.say('o-year')).toBe(`${saving(3e6, 90).saved.toLocaleString('ko-KR')}원`);
    p.choose('area', '');
    expect([p.seen('town-field'), p.say('o-zone')]).toEqual([false, '서울, 1권역']);
    expect(p.noise).toEqual([]);
  });
  it('이미 끝난 분에게는 끝났다고 하고 0원을 적는다', () => {
    const p = openPage(html, '/calc/young-worker-tax', '2027-01-04');
    p.$('start').value = '2020-03-02';
    p.fire(p.$('start'), 'input');
    expect([p.say('o-end'), p.say('o-year'), p.say('o-all')]).toEqual(['끝남', '0원', '0원']);
    expect(p.say('why')).toContain('2025년 3월에 끝났습니다');
  });
});
