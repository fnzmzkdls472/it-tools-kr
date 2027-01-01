// 파는 엑셀 소개 쪽의 횟수 세기: 숫자만 더하는지, 시험은 따로 세는지, 멈춰도 화면이 그대로인지
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PHONES } from '../phones.mjs';
import { CAME } from '../lib.mjs';
import { PAPERS, count, today } from './count.js';

const HERE = 'https://too-liz.com';
function ask(body, headers = {}, method = 'POST') {
  return {
    url: `${HERE}/api/count`,
    method,
    headers: new Headers({ 'origin': HERE, 'user-agent': 'Mozilla/5.0', ...headers }),
    text: async () => body,
  };
}
function store() {
  const rows = [];
  return { rows, prepare: sql => ({ bind: (...values) => ({ run: async () => rows.push({ sql, values }) }) }) };
}

describe('받는 쪽', () => {
  it('날짜, 상품, 한 일, 시험인지만 저장한다', async () => {
    const db = store();
    const headers = { 'cf-connecting-ip': '203.0.113.7' };
    expect((await count(ask('staff-pay view', headers), db)).status).toBe(204);
    expect((await count(ask('menu-cost buy test', headers), db)).status).toBe(204);
    expect(db.rows.map(r => r.values)).toEqual([[today(), 'staff-pay', 'view', 0], [today(), 'menu-cost', 'buy', 1]]);
  });

  it('서류 도구는 보낸 것, 받은 것, 들어온 것만 센다', async () => {
    const db = store();
    expect((await count(ask('staff-schedule send'), db)).status).toBe(204);
    expect((await count(ask('payroll save test'), db)).status).toBe(204);
    expect((await count(ask('home came'), db)).status).toBe(204);
    expect((await count(ask('pay came'), db)).status).toBe(204);
    expect((await count(ask('pay send'), db)).status).toBe(400);
    expect((await count(ask('pay calc'), db)).status).toBe(204);
    expect((await count(ask('part-time-pay excel test'), db)).status).toBe(204);
    expect((await count(ask('payroll calc'), db)).status).toBe(400);
    expect((await count(ask('staff-schedule view'), db)).status).toBe(400);
    expect((await count(ask('staff-pay send'), db)).status).toBe(400);
    expect((await count(ask('123 send'), db)).status).toBe(400);
    expect(db.rows.map(r => r.values.slice(1))).toEqual([['staff-schedule', 'send', 0], ['payroll', 'save', 1], ['home', 'came', 0], ['pay', 'came', 0], ['pay', 'calc', 0], ['part-time-pay', 'excel', 1]]);
  });

  it('휴대폰 서류는 모두 셀 수 있고, 가장 긴 말도 길이 제한 안에 든다', () => {
    expect(PHONES.map(x => x.path.split('/').pop()).filter(x => !PAPERS.includes(x))).toEqual([]);
    expect(Math.max(...PAPERS.map(x => `${x} send test`.length))).toBeLessThanOrEqual(40);
  });

  it('날짜는 한국 날짜다', () => {
    expect(today(Date.UTC(2026, 11, 31, 14, 59))).toBe('2026-12-31');
    expect(today(Date.UTC(2026, 11, 31, 15, 0))).toBe('2027-01-01');
  });

  it('모르는 말, 다른 사이트, 로봇이 보낸 것은 세지 않는다', async () => {
    const db = store();
    for (const [request, status] of [
      [ask(''), 400],
      [ask('staff-pay'), 400],
      [ask('other view'), 400],
      [ask('staff-pay view 010-0000-0000'), 400],
      [ask('staff-pay view test more'), 400],
      [ask('staff-pay view', { 'content-length': '5000' }), 400],
      [ask('staff-pay view', { origin: 'https://example.com' }), 403],
      [ask('', {}, 'GET'), 405],
      [ask('staff-pay view', { 'user-agent': 'Googlebot/2.1' }), 204],
    ]) {
      expect((await count(request, db)).status).toBe(status);
    }
    expect(db.rows).toEqual([]);
  });

  it('저장하는 곳이 연결되지 않으면 503', async () => {
    expect((await count(ask('staff-pay view'), undefined)).status).toBe(503);
  });
});

describe('표시가 붙은 주소', () => {
  it('서류에서 온 것은 쪽 이름으로, 짧은 주소 /pay 로 온 것은 pay 로 한 번 알리고 표시를 지운다', () => {
    const open = (path) => {
      const sent = vi.fn();
      const history = { state: null, replaceState: vi.fn() };
      // eslint-disable-next-line no-new-func
      new Function('location', 'navigator', 'history', 'document', CAME)(new URL(path, HERE), { webdriver: false, sendBeacon: sent }, history, { documentElement: { dataset: {} } });
      return [sent.mock.calls.map(call => call[1]), history.replaceState.mock.calls.map(call => call[2])];
    };
    expect(open('/calc/part-time-pay?from=pay')).toEqual([['pay came'], ['/calc/part-time-pay']]);
    expect(open('/calc/part-time-pay?from=doc')).toEqual([['part-time-pay came'], ['/calc/part-time-pay']]);
    expect(open('/?from=doc')).toEqual([['home came'], ['/']]);
    expect(open('/calc/part-time-pay')).toEqual([[], []]);
    expect(readFileSync('pages/lib.mjs', 'utf-8')).toMatch(/const comes = .*'\/calc\/part-time-pay'/); // /pay 로 간 쪽에 세는 코드가 있어야 한다
    expect(open('/calc/part-time-pay?from=payroll')).toEqual([[], []]);
  });
});

describe('화면', () => {
  const script = readFileSync('pages/shelf/tally.js', 'utf-8');
  const sent = vi.fn();
  // 시험마다 새 문서에서 돌려 앞의 시험이 남지 않게 한다
  const open = (path) => {
    const page = document.implementation.createHTMLDocument('');
    page.body.innerHTML = '<a data-buy href="#x"><b>사러 가기</b></a><a href="#buy">위로</a><a download href="#f">맛보기</a>';
    // eslint-disable-next-line no-new-func
    new Function('document', 'location', 'navigator', script)(page, new URL(path, HERE), { webdriver: false, sendBeacon: sent });
    return page;
  };
  const press = (node, type = 'click', button = 0) => node.dispatchEvent(new MouseEvent(type, { bubbles: true, button }));
  beforeEach(() => sent.mockReset());

  it('열면 한 번, 맛보기나 사는 단추를 누르면 한 번 알린다', () => {
    const page = open('/excel/staff-pay');
    press(page.querySelector('b'));
    press(page.querySelector('a[href="#buy"]'));
    press(page.querySelector('b'), 'auxclick', 1);
    press(page.querySelector('b'), 'auxclick', 2);
    press(page.querySelector('a[download]'));
    expect(sent.mock.calls).toEqual([['/api/count', 'staff-pay view'], ['/api/count', 'staff-pay buy'], ['/api/count', 'staff-pay buy'], ['/api/count', 'staff-pay trial']]);
  });

  it('주소 끝에 ?t=1 이 있으면 시험이라고 알린다', () => {
    press(open('/excel/menu-cost?t=1').querySelector('b'));
    expect(sent.mock.calls.map(call => call[1])).toEqual(['menu-cost view test', 'menu-cost buy test']);
  });
});
