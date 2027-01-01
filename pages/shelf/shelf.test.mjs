// @vitest-environment node
// 파는 엑셀: 잠근 파일이 원래대로 열리는지, 팔기 전에는 어디에도 보이지 않는지, 파는 동안에는 알려야 할 것이 모두 있는지
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { YEAR_RATES } from '../../src/tools/korean-salary-calculator/korean-salary-calculator.service';
import { BUSINESS, SHELF } from '../config.mjs';
import { newKey } from '../phone/form/lock.js';
import { idOf, keyIn, linkOf, load, seal, unseal } from './seal.js';

const SELLER = 'https://www.groble.im/products/XXXX';
const TRADER = 'https://www.groble.im/products/ZZZZ'; // 거래처 장부를 파는 곳
const PROFITER = 'https://www.groble.im/products/WWWW'; // 손익 장부를 파는 곳
const ONLINER = 'https://www.groble.im/products/VVVV'; // 온라인 판매 장부를 파는 곳
const RENTER = 'https://www.groble.im/products/RRRR'; // 월세·관리비 장부를 파는 곳
const CARER = 'https://www.groble.im/products/UUUU'; // 고객 장부를 파는 곳
const BUILDER = 'https://www.groble.im/products/SSSS'; // 현장 장부를 파는 곳
const COOK = 'https://www.groble.im/products/YYYY'; // 메뉴 원가 엑셀을 파는 곳
const bytes = length => Uint8Array.from({ length }, (_, i) => (i * 7 + (i >> 5)) % 256);

describe('잠그고 열기', () => {
  it('잠근 것을 열면 원래 파일 그대로다', async () => {
    const key = newKey();
    for (const length of [0, 1, 4096, 300001]) {
      const locked = await seal(bytes(length), key);
      expect(locked.length).toBeGreaterThan(length);
      expect(Buffer.compare(Buffer.from(await unseal(locked, key)), Buffer.from(bytes(length)))).toBe(0);
    }
  });

  it('같은 파일도 잠글 때마다 다르고, 안의 글이 비치지 않는다', async () => {
    const key = newKey();
    const text = new TextEncoder().encode('이하늘 000-81-00009 '.repeat(50));
    const [a, b] = [await seal(text, key), await seal(text, key)];
    expect(Buffer.compare(Buffer.from(a), Buffer.from(b))).not.toBe(0);
    expect(Buffer.from(a).includes(Buffer.from('이하늘'))).toBe(false);
  });

  it('다른 열쇠, 바뀐 글자, 덜 받은 파일은 열리지 않는다', async () => {
    const key = newKey();
    const locked = await seal(bytes(5000), key);
    const touched = locked.slice();
    touched[200] ^= 1;
    await expect(unseal(locked, newKey())).rejects.toThrow();
    await expect(unseal(touched, key)).rejects.toThrow();
    await expect(unseal(locked.slice(0, -1), key)).rejects.toThrow();
    await expect(unseal(new TextEncoder().encode('<!doctype html><title>없는 쪽</title>'), key)).rejects.toThrow();
  });

  it('파일의 이름은 열쇠에서 나오고, 이름만 보고는 서로 이어지는지 알 수 없다', async () => {
    const key = newKey();
    const ids = await Promise.all([0, 1, 2].map(n => idOf(key, n)));
    ids.forEach(id => expect(id).toMatch(/^[0-9a-f]{32}$/));
    expect(new Set(ids).size).toBe(3);
    expect(await idOf(key, 1)).toBe(ids[1]);
    expect(await idOf(newKey(), 1)).not.toBe(ids[1]);
  });

  it('메신저가 주소 뒤에 붙인 글자는 버리고, 잘린 주소는 받지 않는다', () => {
    const key = newKey();
    const path = new URL(linkOf('https://too-liz.com', key)).pathname;
    expect(keyIn(path)).toBe(key);
    [`${path}/`, `${path}%EC%9D%84`, `${path}.`, `${path})`].forEach(p => expect(keyIn(p)).toBe(key));
    [path.slice(0, -1), '/get', '/get/', `/f/${key}`].forEach(p => expect(keyIn(p)).toBe(''));
  });
});

describe('받아서 열기', () => {
  const key = newKey();
  const answer = (body, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status })));
  afterEach(() => vi.unstubAllGlobals());

  it('번호로 받아서 연다', async () => {
    answer(await seal(bytes(900), key));
    expect(await load(key, 2)).toEqual(bytes(900));
    expect(fetch.mock.calls[0][0]).toBe(`/s/f/${await idOf(key, 2)}.bin`);
  });

  it('없는 파일과 끊긴 인터넷을 갈라서 알린다', async () => {
    answer('없음', 404);
    await expect(load(key, 0)).rejects.toMatchObject({ code: 'gone' });
    answer('고장', 503);
    await expect(load(key, 0)).rejects.toMatchObject({ code: 'offline' });
    answer((await seal(bytes(900), key)).slice(0, 500));
    await expect(load(key, 0)).rejects.toMatchObject({ code: 'offline' });
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('끊김');
    }));
    await expect(load(key, 0)).rejects.toMatchObject({ code: 'offline' });
  });
});

describe('받는 화면', () => {
  const key = newKey();
  const item = (...names) => ({ name: '시험 엑셀', steps: ['엽니다'], changes: [['오늘', '처음']], files: names.map(name => ({ name, label: '빈 파일', say: '적는 파일', size: 1000 })) });
  async function shown(info) {
    const { JSDOM } = await import('jsdom');
    const { window } = new JSDOM('<main id="get" data-mail="a@b.c"></main>', { url: `https://too-liz.com/get/${key}` });
    vi.resetModules();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(await seal(new TextEncoder().encode(JSON.stringify(info)), key))));
    ['window', 'document', 'location', 'navigator', 'Node'].forEach(name => vi.stubGlobal(name, window[name]));
    await import('./get.js');
    for (let i = 0; i < 100 && !window.document.querySelector('.steps'); i++) {
      await new Promise(resolve => setTimeout(resolve, 5));
    }
    return window.document;
  }
  afterEach(() => vi.unstubAllGlobals());

  it('급여 엑셀을 사신 분께는 휴대폰 급여대장을 여는 단추도 있다', async () => {
    const page = await shown(item('직원알바급여_2027.xlsx', '직원알바급여_2027_예시.xlsx'));
    expect(page.querySelector('h1').textContent).toBe('시험 엑셀');
    expect([...page.querySelectorAll('.get a')].map(a => [a.textContent, a.getAttribute('href')])).toEqual([['휴대폰 급여대장 열기', `/phone/payroll#${key}`]]);
  });

  it('다른 파일을 사신 분께는 그 단추가 없다', async () => {
    const page = await shown(item('근무표.xlsx'));
    expect(page.querySelector('.steps').textContent).toBe('엽니다');
    expect(page.querySelectorAll('.get a')).toHaveLength(0);
    expect(page.body.textContent).toContain('알리고 싶지 않은 내용은 지우고 보내 주세요.');
    expect(page.body.textContent).not.toContain('직원'); // 메일에서 지우라는 말도 급여 엑셀에만 맞다
  });
});

describe('파일을 잠그는 도구', () => {
  it('안내와 파일을 하나씩 잠그고, 같은 열쇠를 주면 주소가 그대로다', async () => {
    const at = mkdtempSync(join(tmpdir(), 'shelf-'));
    const item = { name: '시험 엑셀', steps: ['엽니다'], changes: [['오늘', '처음']], files: [{ path: 'a.xlsx', name: '가.xlsx', label: '빈 파일', say: '적는 파일' }, { path: 'b.xlsx', name: '나.xlsx', label: '예시', say: '보는 파일' }] };
    writeFileSync(join(at, 'item.json'), JSON.stringify(item));
    writeFileSync(join(at, 'a.xlsx'), bytes(1000));
    writeFileSync(join(at, 'b.xlsx'), bytes(2000));
    const run = (to, ...more) => execFileSync(process.execPath, ['scripts/shelf-pack.mjs', join(at, 'item.json'), join(at, to), ...more], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

    const link = run('one');
    const key = keyIn(new URL(link).pathname);
    expect(link).toBe(`https://too-liz.com/get/${key}`);
    const read = async (to, n) => unseal(new Uint8Array(readFileSync(join(at, to, `${await idOf(key, n)}.bin`))), key);
    expect(readdirSync(join(at, 'one'))).toHaveLength(3);
    expect(JSON.parse(new TextDecoder().decode(await read('one', 0)))).toEqual({ name: '시험 엑셀', steps: ['엽니다'], changes: [['오늘', '처음']], files: [{ name: '가.xlsx', label: '빈 파일', say: '적는 파일', size: 1000 }, { name: '나.xlsx', label: '예시', say: '보는 파일', size: 2000 }] });
    expect(await read('one', 1)).toEqual(bytes(1000));
    expect(await read('one', 2)).toEqual(bytes(2000));

    writeFileSync(join(at, 'a.xlsx'), bytes(1500));
    expect(run('two', key)).toBe(link);
    expect(readdirSync(join(at, 'two')).sort()).toEqual(readdirSync(join(at, 'one')).sort());
    expect(await read('two', 1)).toEqual(bytes(1500));
    expect(() => run('three', key.slice(1))).toThrow();
  });
});

const texts = html => html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ');
async function site(pay, menu, trade = '', shop = '', online = '', rent = '', customer = '', works = '') {
  vi.resetModules();
  vi.stubEnv('SHELF_URL', pay);
  vi.stubEnv('SHELF_MENU_URL', menu);
  vi.stubEnv('SHELF_TRADE_URL', trade);
  vi.stubEnv('SHELF_SHOP_URL', shop);
  vi.stubEnv('SHELF_ONLINE_URL', online);
  vi.stubEnv('SHELF_RENT_URL', rent);
  vi.stubEnv('SHELF_CUSTOMER_URL', customer);
  vi.stubEnv('SHELF_SITE_URL', works);
  const list = Object.fromEntries(await (await import('../../scripts/pages.mjs')).pages());
  vi.unstubAllEnvs();
  return list;
}

describe.runIf(BUSINESS)('파는 쪽', () => {
  let closed;
  let open;
  let payOnly;
  let menuOnly;
  let tradeOnly;
  let shopOnly;
  let onlineOnly;
  let rentOnly;
  let customerOnly;
  let siteOnly;
  const OURS = ['excel/staff-pay.html', 'excel/menu-cost.html', 'excel/trade-book.html', 'excel/shop-profit.html', 'excel/online-shop.html', 'excel/rent-book.html', 'excel/customer-book.html', 'excel/site-book.html'];
  beforeAll(async () => {
    closed = await site('', '');
    open = await site(SELLER, COOK, TRADER, PROFITER, ONLINER, RENTER, CARER, BUILDER);
    payOnly = await site(SELLER, '');
    menuOnly = await site('', COOK);
    tradeOnly = await site('', '', TRADER);
    shopOnly = await site('', '', '', PROFITER);
    onlineOnly = await site('', '', '', '', ONLINER);
    rentOnly = await site('', '', '', '', '', RENTER);
    customerOnly = await site('', '', '', '', '', '', CARER);
    siteOnly = await site('', '', '', '', '', '', '', BUILDER);
  }, 240000);

  it('팔기 전에는 어느 쪽에서도 잇지 않고, 주소를 아는 사람에게도 아직 팔지 않는다고 알린다', () => {
    Object.entries(closed).filter(([name]) => !OURS.includes(name)).forEach(([, html]) => expect(html).not.toMatch(/staff-pay|excel\/menu-cost|trade-book|shop-profit|online-shop|rent-book|customer-book|site-book|그로블|groble/i));
    OURS.forEach((name) => {
      const html = closed[name];
      expect(html).toContain('name="robots" content="noindex');
      expect(html).not.toMatch(/그로블|groble|네이버페이|사러 가기|사는 곳으로|InStock/i);
      expect(texts(html)).toContain('아직 팔지 않습니다');
      expect(html).toMatch(/href="\/s\/files\/(?:staff-pay|menu-cost|trade-book|shop-profit|online-shop|rent-book|customer-book|site-book)-trial\.xlsx\?v=[0-9a-f]{8}" download=/);
      expect(open[name]).not.toContain('noindex');
      expect(texts(open[name])).not.toContain('아직 팔지 않습니다');
    });
  });

  it('한 가지만 팔 때는 그것만 알린다', () => {
    const others = list => Object.entries(list).filter(([name]) => !OURS.includes(name)).map(([, html]) => html).join('\n');
    expect(others(payOnly)).not.toMatch(/excel\/menu-cost|메뉴 원가 엑셀/);
    expect(others(menuOnly)).not.toContain('staff-pay');
    [payOnly, menuOnly].forEach(list => expect(others(list)).not.toMatch(/trade-book|거래처 장부 엑셀/));
    expect(others(tradeOnly)).not.toMatch(/staff-pay|excel\/menu-cost/);
    expect(tradeOnly['excel/trade-book.html']).toBe(open['excel/trade-book.html']);
    [payOnly, menuOnly, tradeOnly].forEach(list => expect(others(list)).not.toMatch(/shop-profit|손익 장부 엑셀/));
    expect(others(shopOnly)).not.toMatch(/staff-pay|excel\/menu-cost|trade-book/);
    const alone = html => html.replace(/<p class="tip">.*?<\/p>\n/g, ''); // 둘 다 팔 때는 서로 잇는다
    expect(shopOnly['excel/shop-profit.html']).toBe(alone(open['excel/shop-profit.html']));
    [payOnly, menuOnly, tradeOnly, shopOnly].forEach(list => expect(others(list)).not.toMatch(/online-shop|온라인 판매 장부/));
    expect(others(onlineOnly)).not.toMatch(/staff-pay|excel\/menu-cost|trade-book|shop-profit/);
    expect(onlineOnly['excel/online-shop.html']).toBe(open['excel/online-shop.html']);
    [payOnly, menuOnly, tradeOnly, shopOnly].forEach(list => expect(others(list)).not.toMatch(/rent-book|관리비 장부/));
    expect(others(rentOnly)).not.toMatch(/staff-pay|excel\/menu-cost|trade-book|shop-profit/);
    expect(rentOnly['excel/rent-book.html']).toBe(open['excel/rent-book.html']);
    [payOnly, menuOnly, tradeOnly, shopOnly, onlineOnly, rentOnly].forEach(list => expect(others(list)).not.toMatch(/customer-book|고객 장부 엑셀/));
    expect(others(customerOnly)).not.toMatch(/staff-pay|excel\/menu-cost|trade-book|shop-profit|online-shop|rent-book/);
    expect(customerOnly['excel/customer-book.html']).toBe(open['excel/customer-book.html']);
    [payOnly, menuOnly, tradeOnly, shopOnly, onlineOnly, rentOnly, customerOnly].forEach(list => expect(others(list)).not.toMatch(/site-book|현장 장부 엑셀/));
    expect(others(siteOnly)).not.toMatch(/staff-pay|excel\/menu-cost|trade-book|shop-profit|online-shop|rent-book|customer-book/);
    expect(siteOnly['excel/site-book.html']).toBe(open['excel/site-book.html']);
    expect(texts(others(menuOnly))).not.toContain('급여 엑셀을'); // 이미 사신 분이 여는 화면의 말은 코드 안에 남는다
    expect(payOnly['excel/staff-pay.html']).toBe(alone(open['excel/staff-pay.html']));
    expect(menuOnly['excel/menu-cost.html']).toBe(alone(open['excel/menu-cost.html']));
    const paid = list => texts(list['index.html']).replace(/\s+/g, ' ').match(/돈을 받는 것은 (.*?)뿐입니다\.(.*?)적은 내용이/).slice(1).map(s => s.trim());
    const custom = '쓰던 양식을 보내 주시면 만들어 드리는 맞춤 제작';
    expect(paid(closed)[0]).toBe(custom);
    expect(paid(payOnly)[0]).toBe(`${custom} 과 직원·알바 급여 엑셀 2027 (25,000원) 파일`);
    expect(paid(menuOnly)[0]).toBe(`${custom} 과 음식점·카페 메뉴 원가 엑셀 (15,000원) 파일`);
    expect(paid(open)[0]).toBe(`${custom} 과 직원·알바 급여 엑셀 2027 (25,000원), 음식점·카페 메뉴 원가 엑셀 (15,000원), 납품·도매 거래처 장부 엑셀 (19,000원), 음식점·카페 손익 장부 엑셀 (19,000원), 온라인 판매 장부 엑셀 (19,000원), 상가 월세·관리비 장부 엑셀 (19,000원), 1인샵 고객 장부 엑셀 (15,000원), 인테리어·시공 현장 장부 엑셀 (19,000원) 파일`);
    expect(paid(tradeOnly)[0]).toBe(`${custom} 과 납품·도매 거래처 장부 엑셀 (19,000원) 파일`);
    [[closed, false], [menuOnly, false], [payOnly, true], [open, true]].forEach(([list, told]) => expect(paid(list)[1].includes('세 명부터는 급여 엑셀을 산 분이 씁니다')).toBe(told));
    const promise = list => texts(list['terms.html']).replace(/\s+/g, ' ');
    expect(promise(menuOnly)).toContain('이 약속은 음식점·카페 메뉴 원가 엑셀 처럼 만들어 둔 파일을 사실 때의 것입니다. 결제는 그로블에서 합니다.');
    expect(promise(menuOnly)).not.toContain('휴대폰 급여대장');
    expect(promise(payOnly)).toContain('이 약속은 직원·알바 급여 엑셀 2027 처럼');
    expect(promise(open)).toContain('이 약속은 직원·알바 급여 엑셀 2027 , 음식점·카페 메뉴 원가 엑셀 , 납품·도매 거래처 장부 엑셀 , 음식점·카페 손익 장부 엑셀 , 온라인 판매 장부 엑셀 , 상가 월세·관리비 장부 엑셀 , 1인샵 고객 장부 엑셀 , 인테리어·시공 현장 장부 엑셀 처럼 만들어 둔 파일을 사실 때의 것입니다. 결제는 그로블에서 합니다.');
    expect(promise(open)).toContain('직원·알바 급여 엑셀 2027을 사신 분은 휴대폰 급여대장 에도');
  });

  it('받는 쪽은 팔지 않을 때도 있고, 검색에 나오지 않는다', () => {
    [closed, open].forEach((list) => {
      expect(list['get.html']).toContain('name="robots" content="noindex');
      expect(list['get.html']).toContain('id="get"');
    });
  });

  it('급여 도구 곁에서만 잇고, 이을 때는 값을 함께 적는다', () => {
    const near = Object.entries(open).filter(([name, html]) => name !== 'excel/staff-pay.html' && html.includes('/excel/staff-pay')).map(([name]) => name).sort();
    expect(near).toEqual([
      'calc/annual-leave.html',
      'calc/daily-wage.html',
      'calc/overtime-pay.html',
      'calc/part-time-pay.html',
      'calc/prorated-pay.html',
      'calc/severance-pay.html',
      'calc/staff-cost.html',
      'calc/withholding.html',
      'calc/year-end-settlement.html',
      'calc/young-worker-tax.html',
      'excel/annual-leave.html',
      'excel/attendance.html',
      'excel/daily-workers.html',
      'excel/freelancer-payslip.html',
      'excel/menu-cost.html',
      'excel/payroll.html',
      'excel/payslip-form.html',
      'excel/payslips.html',
      'excel/schedule.html',
      'excel/shop-profit.html',
      'excel/staff-list.html',
      'excel/work-hours.html',
      'guide/annual-leave-for-small-companies.html',
      'guide/daily-worker-report.html',
      'guide/dismissal-notice-pay.html',
      'guide/family-on-payroll.html',
      'guide/fingerprint-attendance-excel.html',
      'guide/holiday-pay-seollal.html',
      'guide/how-to-make-staff-schedule.html',
      'guide/how-to-write-payslips.html',
      'guide/insurance-for-new-staff.html',
      'guide/insurance-over-60.html',
      'guide/insurance-when-staff-leaves.html',
      'guide/january-2027-changes.html',
      'guide/labor-cost-ratio.html',
      'guide/ledger-or-payslip.html',
      'guide/meal-allowance-tax-free.html',
      'guide/monthly-wage-statement.html',
      'guide/no-contract-fine.html',
      'guide/part-time-contract.html',
      'guide/part-time-freelancer-tax.html',
      'guide/part-time-monthly-pay.html',
      'guide/part-time-no-insurance.html',
      'guide/part-time-severance.html',
      'guide/pay-after-quitting.html',
      'guide/payslips-from-payroll-excel.html',
      'guide/probation-pay.html',
      'guide/seollal-bonus-tax.html',
      'guide/temporary-closing-pay.html',
      'guide/under-five-employees.html',
      'guide/weekly-holiday-pay.html',
      'guide/withholding-tax-return.html',
      'guide/work-hours-in-excel.html',
      'guide/year-end-settlement-for-shops.html',
      'guide/young-worker-tax-cut.html',
      'index.html',
      'phone/payroll.html',
      'phone/staff-schedule.html',
      'terms.html',
    ]);
    near.filter(name => name !== 'terms.html').forEach(name => expect(texts(open[name])).toContain('25,000원'));
  });

  it('메뉴 원가 엑셀은 메뉴 원가 계산기와 음식점이 많이 보는 쪽에서 잇고, 이을 때는 값을 함께 적는다', () => {
    const near = Object.entries(open).filter(([name, html]) => name !== 'excel/menu-cost.html' && html.includes('/excel/menu-cost')).map(([name]) => name).sort();
    expect(near).toEqual([
      'calc/break-even.html',
      'calc/card-fee.html',
      'calc/delivery-app-fee.html',
      'calc/margin.html',
      'calc/menu-cost.html',
      'excel/daily-sales.html',
      'excel/recipe.html',
      'excel/shop-profit.html',
      'excel/stock.html',
      'guide/americano-cost.html',
      'guide/delivery-app-vat.html',
      'guide/food-shop-checklists.html',
      'guide/how-to-balance-the-till.html',
      'guide/monthly-sales-profit.html',
      'guide/popular-menu-cost.html',
      'guide/price-change-notice-for-shops.html',
      'guide/rent-to-sales-ratio.html',
      'guide/restaurant-food-cost.html',
      'guide/shop-opening-closing-checklists.html',
      'guide/shop-support-2027.html',
      'guide/simple-vat-return.html',
      'guide/vat-input-tax.html',
      'index.html',
      'phone/closing-report.html',
      'terms.html',
    ]);
    near.filter(name => name !== 'terms.html').forEach(name => expect(texts(open[name])).toContain('15,000원'));
  });

  it('거래처 장부는 거래처 장부와 재고를 쓰는 분 곁에서만 잇고, 이을 때는 값을 함께 적는다', () => {
    const near = Object.entries(open).filter(([name, html]) => name !== 'excel/trade-book.html' && html.includes('/excel/trade-book')).map(([name]) => name).sort();
    expect(near).toEqual([
      'calc/margin.html',
      'calc/vat.html',
      'excel/monthly-statement.html',
      'excel/purchase-order.html',
      'excel/quote.html',
      'excel/receivables.html',
      'excel/sales-purchase.html',
      'excel/stock.html',
      'guide/carry-over-unpaid-balance.html',
      'guide/collect-unpaid-invoice.html',
      'guide/corrected-tax-invoice.html',
      'guide/how-to-write-delivery-receipt.html',
      'guide/how-to-write-delivery-statement.html',
      'guide/how-to-write-quote.html',
      'guide/minimum-stock-level.html',
      'guide/ncr-forms-or-phone.html',
      'guide/statement-or-tax-invoice.html',
      'guide/tax-invoice-deadline.html',
      'guide/vat-input-tax.html',
      'guide/vat-one-won-difference.html',
      'index.html',
      'phone/delivery-receipt.html',
      'phone/monthly-statement.html',
      'phone/quote.html',
      'terms.html',
    ]);
    near.filter(name => name !== 'terms.html').forEach(name => expect(texts(open[name])).toContain('19,000원'));
  });

  it('손익 장부는 매출을 적는 무료 엑셀을 쓰는 분 곁에서만 잇고, 이을 때는 값을 함께 적는다', () => {
    const near = Object.entries(open).filter(([name, html]) => name !== 'excel/shop-profit.html' && html.includes('/excel/shop-profit')).map(([name]) => name).sort();
    expect(near).toEqual([
      'calc/break-even.html',
      'calc/card-fee.html',
      'calc/delivery-app-fee.html',
      'calc/vat.html',
      'excel/cash-book.html',
      'excel/daily-sales.html',
      'excel/delivery-settlement.html',
      'excel/ledger.html',
      'excel/menu-cost.html',
      'excel/monthly-profit.html',
      'excel/simple-ledger.html',
      'excel/staff-pay.html',
      'excel/stocktake.html',
      'guide/business-status-report.html',
      'guide/delivery-app-vat.html',
      'guide/how-to-balance-the-till.html',
      'guide/how-to-write-expense-report.html',
      'guide/monthly-sales-profit.html',
      'guide/rent-to-sales-ratio.html',
      'guide/simple-ledger-rules.html',
      'guide/simple-vat-return.html',
      'index.html',
      'terms.html',
    ]);
    near.filter(name => name !== 'terms.html').forEach(name => expect(texts(open[name])).toMatch(/손익 장부 엑셀\s*\(19,000원\)/));
  });

  it('온라인 판매 장부는 마진 계산기와 쇼핑몰 주문을 다루는 쪽에서만 잇고, 이을 때는 값을 함께 적는다', () => {
    const near = Object.entries(open).filter(([name, html]) => name !== 'excel/online-shop.html' && html.includes('/excel/online-shop')).map(([name]) => name).sort();
    expect(near).toEqual(['calc/margin.html', 'excel/margin-calculator.html', 'excel/orders.html', 'excel/tracking.html', 'guide/match-tracking-numbers-in-excel.html', 'guide/order-file-to-courier-form.html', 'index.html', 'terms.html']);
    near.filter(name => name !== 'terms.html').forEach(name => expect(texts(open[name])).toMatch(/온라인 판매 장부 엑셀\s*\(19,000원\)/));
  });

  it('월세·관리비 장부는 월세를 받는 분이 보는 쪽에서만 잇고, 이을 때는 값을 함께 적는다', () => {
    const near = Object.entries(open).filter(([name, html]) => name !== 'excel/rent-book.html' && html.includes('/excel/rent-book')).map(([name]) => name).sort();
    expect(near).toEqual(['excel/rent-ledger.html', 'guide/shop-maintenance-fee.html', 'index.html', 'terms.html']);
    near.filter(name => name !== 'terms.html').forEach(name => expect(texts(open[name])).toMatch(/월세·관리비 장부 엑셀\s*\(19,000원\)/));
  });

  it('고객 장부는 회원권과 시술을 파는 가게가 보는 쪽에서만 잇는다', () => {
    const near = Object.entries(open).filter(([name, html]) => name !== 'excel/customer-book.html' && html.includes('/excel/customer-book')).map(([name]) => name).sort();
    expect(near).toEqual(['calc/refund.html', 'excel/customer-list.html', 'excel/member-list.html', 'guide/consent-forms-for-shops.html', 'guide/membership-contract-forms.html', 'guide/price-notice-for-gyms.html', 'index.html', 'terms.html']);
    expect(texts(open['index.html'])).toContain('1인샵 고객 장부 엑셀');
  });

  it('현장 장부는 견적서를 쓰는 분 곁에서만 잇고, 이을 때는 값을 함께 적는다', () => {
    const near = Object.entries(open).filter(([name, html]) => name !== 'excel/site-book.html' && html.includes('/excel/site-book')).map(([name]) => name).sort();
    expect(near).toEqual(['excel/quote.html', 'guide/how-to-write-quote.html', 'guide/work-completion-report.html', 'index.html', 'terms.html']);
    near.filter(name => name !== 'terms.html').forEach(name => expect(texts(open[name])).toMatch(/현장 장부 엑셀\s*\(19,000원\)/));
  });

  it('사기 전에 알려야 할 것이 모두 있다(전자상거래법 제13조, 상품정보제공 고시)', () => {
    const all = [
      ['excel/staff-pay.html', SELLER, '25,000원', 'staff-pay-trial', '직원알바급여_2027_맛보기'],
      ['excel/menu-cost.html', COOK, '15,000원', 'menu-cost-trial', '메뉴원가표_맛보기'],
      ['excel/trade-book.html', TRADER, '19,000원', 'trade-book-trial', '거래처장부_맛보기'],
      ['excel/shop-profit.html', PROFITER, '19,000원', 'shop-profit-trial', '손익장부_맛보기'],
      ['excel/online-shop.html', ONLINER, '19,000원', 'online-shop-trial', '온라인판매장부_맛보기'],
      ['excel/rent-book.html', RENTER, '19,000원', 'rent-book-trial', '월세관리비장부_맛보기'],
      ['excel/customer-book.html', CARER, '15,000원', 'customer-book-trial', '고객장부_맛보기'],
      ['excel/site-book.html', BUILDER, '19,000원', 'site-book-trial', '현장장부_맛보기'],
    ];
    all.forEach(([name, shop, price, trial, save]) => {
      const html = open[name];
      const say = texts(html);
      expect(html).toContain(`href="${shop}"`);
      [price, '부가세가 들어 있고', '파는 곳', '받으시는 것', '받는 방법', '배송비는 없습니다', '필요한 것', '쓰는 기간', '쓰는 곳', '취소와 환불', '제17조 제2항 제5호', '3개월 안', '30일 안', '맛보기 파일', '물어볼 곳'].forEach(word => expect(say).toContain(word));
<<<<<<< HEAD
      expect(html.split(`href="${shop}"`)).toHaveLength(4); // 맨 위, 무료와 견준 표 아래, 맨 아래
      expect(html.split('data-buy href=')).toHaveLength(4); // 셋 다 눌린 횟수를 센다
=======
      expect(html.split(`href="${shop}"`)).toHaveLength(5); // 맨 위, 무료와 견준 표 아래, 맨 아래, 휴대폰에서 아래에 붙는 것
      expect(html.split('data-buy href=')).toHaveLength(5); // 넷 다 눌린 횟수를 센다
>>>>>>> origin/main
      expect(html).toContain('/api/count');
      ['네이버페이', '무엇이 다른가요', '받으신 뒤에도 모두 돌려드립니다'].forEach(word => expect(say).toContain(word));
      expect(html).toContain('href="/custom#seller"');
      expect(html).toContain('href="/terms"');
      expect(html).toMatch(new RegExp(`href="/s/files/${trial}\\.xlsx\\?v=[0-9a-f]{8}" download="${save}\\.xlsx"`));
      [BUSINESS.owner, BUSINESS.phone, 'data-who'].forEach(word => expect(html).not.toContain(word));
      expect(say).not.toMatch(/환불 불가|유일|최저가|할인|법을 다 지/);
      const product = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1])).find(x => x['@type'] === 'Product');
      expect([`${Number(product.offers.price).toLocaleString('ko-KR')}원`, product.offers.priceCurrency, product.offers.url]).toEqual([price, 'KRW', `https://too-liz.com/${name.slice(0, -5)}`]);
    });
  });

  it('메뉴 원가 엑셀은 되는 것과 확인하지 않은 것을 그대로 적는다', () => {
    const html = open['excel/menu-cost.html'];
    const say = texts(html).replace(/\s+/g, ' ');
    ['재료 300개', '40가지', '메뉴 100개', '15줄', '재료 30개, 메뉴 5개까지', '미리 만드는 것 5가지'].forEach(word => expect(say).toContain(word));
    ['남는 돈은 인건비, 월세, 전기·가스 요금을 내기 전의 돈입니다', '맥, 한셀, 구글 시트, 휴대폰의 엑셀에서는 확인하지 않았습니다', '지어낸 것입니다', '의제매입세액공제 같은 세금 공제는 넣지 않았습니다'].forEach(line => expect(say).toContain(line));
    // 파일 받는 주소는 산 분에게만 간다. 남는 돈은 인건비와 월세를 내기 전의 돈이라 순이익이라고 하지 않는다
    [html, open['calc/menu-cost.html'], open['index.html'], open['terms.html']].forEach(page => expect(page).not.toMatch(/순이익|\/get\/|모든 엑셀/));
    expect(say).not.toContain('셈');
    ['/calc/menu-cost', '/excel/stock', '/excel/daily-sales', '/custom/excel'].forEach(path => expect(html).toContain(`href="${path}"`));
  });

  it('거래처 장부는 되는 것과 하지 않는 것을 그대로 적는다', () => {
    const html = open['excel/trade-book.html'];
    const say = texts(html).replace(/\s+/g, ' ');
    ['거래처 6곳, 품목 10개, 거래 60줄까지', '150곳', '200개', '3,000줄', '1,500줄'].forEach(word => expect(say).toContain(word));
    ['세금계산서를 발행하지 않습니다', '월세, 인건비, 기름값은 빼지 않습니다', '맥, 한셀, 구글 시트, 휴대폰의 엑셀에서는 확인하지 않았습니다', '지어낸 것입니다'].forEach(line => expect(say).toContain(line));
    expect(html).not.toMatch(/순이익|\/get\/|모든 엑셀/);
    ['/excel/monthly-statement', '/excel/stock', '/excel/deposits'].forEach(path => expect(html).toContain(`href="${path}"`));
  });

  it('손익 장부는 되는 것과 하지 않는 것을 그대로 적는다', () => {
    const html = open['excel/shop-profit.html'];
    const say = texts(html).replace(/\s+/g, ' ');
    ['1월과 2월, 지출 60줄', '8곳', '2,000줄', '40줄', '24개'].forEach(word => expect(say).toContain(word));
    ['세금 신고서나 신고에 쓰는 장부가 아닙니다', '부가세는 어림입니다', '종합소득세와 사장님 몫의 급여는 빼지 않습니다', '맥, 한셀, 구글 시트, 휴대폰의 엑셀에서는 확인하지 않았습니다', '지어낸 것입니다'].forEach(line => expect(say).toContain(line));
    expect(html).not.toMatch(/순이익|\/get\/|모든 엑셀/);
    ['/excel/ledger', '/excel/daily-sales', '/calc/menu-cost'].forEach(path => expect(html).toContain(`href="${path}"`));
  });

  it('온라인 판매 장부는 되는 것과 하지 않는 것을 그대로 적는다', () => {
    const html = open['excel/online-shop.html'];
    const say = texts(html).replace(/\s+/g, ' ');
    ['상품 10개, 판매 40줄, 입고 20줄, 지출 15줄, 정산 10줄까지', '8곳', '300개', '5,000줄', '1,000줄', '600줄', '400줄'].forEach(word => expect(say).toContain(word));
    ['주문을 자동으로 가져오지 않습니다', '세금 신고서나 신고에 쓰는 장부가 아닙니다', '부가세는 어림입니다', '수수료율은 직접 적습니다', '맥, 한셀, 구글 시트, 휴대폰의 엑셀에서는 확인하지 않았습니다', '지어낸 것입니다'].forEach(line => expect(say).toContain(line));
    expect(html).not.toMatch(/순이익|\/get\/|모든 엑셀|최고|최초/);
    ['/calc/margin', '/excel/stock', '/excel/orders'].forEach(path => expect(html).toContain(`href="${path}"`));
  });

  it('월세·관리비 장부는 되는 것과 하지 않는 것을 그대로 적는다', () => {
    const html = open['excel/rent-book.html'];
    const say = texts(html).replace(/\s+/g, ' ');
    ['호실 4개, 계약 5줄, 입금 30줄까지', '40개', '60줄', '900줄', '200줄', '14개'].forEach(word => expect(say).toContain(word));
    ['세금계산서를 끊거나 세금 신고서를 만들지 않습니다', '연체 이자와 보증금 정산은 셈하지 않습니다', '2026년 5월 12일', '법률 상담이 아닙니다', '맥, 한셀, 구글 시트, 휴대폰의 엑셀에서는 확인하지 않았습니다', '지어낸 것입니다'].forEach(line => expect(say).toContain(line));
    expect(html).not.toMatch(/순이익|\/get\/|모든 엑셀/);
    expect(html).toContain('href="/excel/ledger"');
  });

  it('고객 장부는 되는 것과 하지 않는 것을 그대로 적는다', () => {
    const html = open['excel/customer-book.html'];
    const say = texts(html).replace(/\s+/g, ' ');
    ['손님 20명, 권 판매 20줄, 방문 60줄', '500명', '3,000줄', '600줄'].forEach(word => expect(say).toContain(word));
    ['예약을 받는 달력은 없습니다', '문자나 카카오톡을 대신 보내지 않습니다', '얼마를 돌려줘야 하는지는 셈하지 않습니다', '세금 신고서나 신고에 쓰는 장부가 아닙니다', '맥, 한셀, 구글 시트, 휴대폰의 엑셀에서는 확인하지 않았습니다', '지어낸 것입니다'].forEach(line => expect(say).toContain(line));
    expect(html).not.toMatch(/\/get\/|모든 엑셀/);
    expect(html).toContain('href="/excel/daily-sales"');
  });

  it('현장 장부는 되는 것과 하지 않는 것을 그대로 적는다', () => {
    const html = open['excel/site-book.html'];
    const say = texts(html).replace(/\s+/g, ' ');
    ['현장 3곳, 견적 40줄, 지출 40줄까지', '60곳', '300개', '2,000줄', '3,000줄', '600줄', '200줄'].forEach(word => expect(say).toContain(word));
    ['세금계산서를 발행하지 않습니다', '세금 신고서나 신고에 쓰는 장부가 아닙니다', '사장님 몫의 급여와 소득세는 빼지 않습니다', '맥, 한셀, 구글 시트, 휴대폰의 엑셀에서는 확인하지 않았습니다', '지어낸 것입니다'].forEach(line => expect(say).toContain(line));
    expect(html).not.toMatch(/순이익|\/get\/|모든 엑셀|\{\{/);
    ['/excel/quote', '/excel/receivables', '/excel/ledger'].forEach(path => expect(html).toContain(`href="${path}"`));
  });

  it('이용약관에 파일을 사실 때의 약속이 있고, 취소와 환불은 소개 쪽과 같은 말이다', () => {
    const say = texts(open['terms.html']).replace(/\s+/g, ' ');
    expect(open['terms.html']).toContain('id="file"');
    OURS.forEach((name) => {
      const back = texts(open[name].match(/취소와 환불<\/dt><dd[^>]*>([\s\S]*?)<\/dd>/)[1].replace(/<br>/g, '\n')).split('\n').map(s => s.trim());
      expect(back).toHaveLength(3);
      back.forEach(line => expect(say).toContain(line));
    });
    expect(texts(closed['terms.html'])).not.toContain('만들어 둔 엑셀 파일');
  });

  it('적어 둔 요율이 계산기의 2027년 요율과 같다', () => {
    // 여기서 틀리면 소개 쪽만 고치지 말고 파는 파일의 기본값도 함께 고친다
    const row = name => texts(open['excel/staff-pay.html'].match(new RegExp(`${name}</dt><dd[^>]*>([^<]*)`))[1]);
    const rate = YEAR_RATES[2027];
    const percent = n => `${+(n * 100).toFixed(4)}%`;
    expect(row('국민연금')).toBe(percent(rate.pension));
    expect(row('건강보험')).toBe(percent(rate.health));
    expect(row('고용보험')).toBe(percent(rate.employment));
    expect(row('장기요양보험')).toBe(`건강보험료의 ${(rate.longTermCare * 100).toFixed(2)}%`);
  });
});

describe('월급 계산기', () => {
  it('파는 동안에만 파는 엑셀로 잇고, 값을 함께 적는다', () => {
    const lines = readFileSync(new URL('../../src/layouts/tool.layout.vue', import.meta.url), 'utf8').split('\n').filter(line => line.includes('/excel/staff-pay'));
    expect(lines).toHaveLength(SHELF ? 1 : 0);
    lines.forEach(line => expect(line).toContain(`(${SHELF.price.toLocaleString('ko-KR')}원)`));
  });
});

describe('저장소에 두는 것', () => {
  it('파는 파일은 없고 맛보기만 있다', () => {
    const files = readdirSync(new URL('../assets/files/', import.meta.url)).filter(name => /staff-pay|menu-cost|trade-book|shop-profit|online-shop|rent-book|customer-book|site-book|직원|메뉴|장부/.test(name)).sort();
    expect(files).toEqual(['customer-book-trial.xlsx', 'menu-cost-trial.xlsx', 'online-shop-trial.xlsx', 'rent-book-trial.xlsx', 'shop-profit-trial.xlsx', 'site-book-trial.xlsx', 'staff-pay-trial.xlsx', 'trade-book-trial.xlsx']);
    files.forEach(name => expect(readFileSync(new URL(`../assets/files/${name}`, import.meta.url)).length).toBeLessThan(400000));
  });

  it('메뉴 원가 엑셀의 맛보기에는 소개 쪽에 적은 만큼만 자리가 있고, 받을 파일은 이 사이트에서 산다고 적혀 있다', async () => {
    const { openBook } = await import('../check/book.js');
    const book = await openBook(new Uint8Array(readFileSync(new URL('../assets/files/menu-cost-trial.xlsx', import.meta.url))));
    const said = book.sheets.flatMap(sheet => [...sheet.value].filter(value => typeof value === 'string'));
    expect(said.filter(text => text.includes('too-liz.com')).every(text => text.includes('too-liz.com/excel/menu-cost'))).toBe(true);
    expect(said).toContain('맛보기 파일입니다. 재료 30개, 메뉴 5개까지만 됩니다. 재료 300개, 메뉴 100개까지 되는 파일은 too-liz.com/excel/menu-cost 에 있습니다.');
    expect(said.join(' ')).not.toMatch(/\/get\/|groble|그로블|크몽|@|010-/i);
  });

  it('거래처 장부의 맛보기에는 소개 쪽에 적은 만큼만 자리가 있고, 받을 파일은 이 사이트에서 산다고 적혀 있다', async () => {
    const { openBook } = await import('../check/book.js');
    const book = await openBook(new Uint8Array(readFileSync(new URL('../assets/files/trade-book-trial.xlsx', import.meta.url))));
    const said = book.sheets.flatMap(sheet => [...sheet.value].filter(value => typeof value === 'string'));
    expect(said.filter(text => text.includes('too-liz.com')).every(text => text.includes('too-liz.com/excel/trade-book'))).toBe(true);
    expect(said).toContain('맛보기 파일입니다. 거래처 6곳, 품목 10개, 거래 60줄까지만 됩니다. 거래처 150곳, 품목 200개, 거래 3,000줄까지 되는 파일은 too-liz.com/excel/trade-book 에 있습니다.');
    expect(said.join(' ')).not.toMatch(/\/get\/|groble|그로블|크몽|@|010-/i);
  });

  it('손익 장부의 맛보기에는 소개 쪽에 적은 만큼만 자리가 있고, 받을 파일은 이 사이트에서 산다고 적혀 있다', async () => {
    const { openBook } = await import('../check/book.js');
    const book = await openBook(new Uint8Array(readFileSync(new URL('../assets/files/shop-profit-trial.xlsx', import.meta.url))));
    const said = book.sheets.flatMap(sheet => [...sheet.value].filter(value => typeof value === 'string'));
    expect(said.filter(text => text.includes('too-liz.com')).every(text => text.includes('too-liz.com/excel/shop-profit'))).toBe(true);
    expect(said).toContain('맛보기 파일입니다. 1월과 2월, 지출 60줄까지만 됩니다. 한 해를 모두 적고 지출 2,000줄까지 되는 파일은 too-liz.com/excel/shop-profit 에 있습니다.');
    expect(said.join(' ')).not.toMatch(/\/get\/|groble|그로블|크몽|@|010-/i);
  });

  it('온라인 판매 장부의 맛보기에는 소개 쪽에 적은 만큼만 자리가 있다고 적혀 있고, 소개 쪽의 숫자 자리도 모두 채웠다', async () => {
    const { openBook } = await import('../check/book.js');
    const book = await openBook(new Uint8Array(readFileSync(new URL('../assets/files/online-shop-trial.xlsx', import.meta.url))));
    const said = book.sheets.flatMap(sheet => [...sheet.value].filter(value => typeof value === 'string'));
    expect(said.filter(text => text.includes('too-liz.com')).every(text => text.includes('too-liz.com/excel/online-shop'))).toBe(true);
    expect(said.some(text => ['맛보기 파일입니다', '상품 10개', '판매 40줄', '입고 20줄', '지출 15줄', '정산 10줄', 'too-liz.com/excel/online-shop'].every(word => text.includes(word)))).toBe(true);
    expect(said.join(' ')).not.toMatch(/\/get\/|groble|그로블|크몽|@|010-/i);
    expect(readFileSync(new URL('./online-shop.mjs', import.meta.url), 'utf8')).not.toContain('{{');
  });

  it('월세·관리비 장부의 맛보기에는 소개 쪽에 적은 만큼만 자리가 있고, 받을 파일은 이 사이트에서 산다고 적혀 있다', async () => {
    const { openBook } = await import('../check/book.js');
    const book = await openBook(new Uint8Array(readFileSync(new URL('../assets/files/rent-book-trial.xlsx', import.meta.url))));
    const said = book.sheets.flatMap(sheet => [...sheet.value].filter(value => typeof value === 'string'));
    expect(said.filter(text => text.includes('too-liz.com')).every(text => text.includes('too-liz.com/excel/rent-book'))).toBe(true);
    expect(said).toContain('맛보기 파일입니다. 호실 4개, 계약 5줄, 입금 30줄까지만 됩니다. 호실 40개, 계약 60줄, 입금 900줄까지 되는 파일은 too-liz.com/excel/rent-book 에 있습니다.');
    expect(said.join(' ')).not.toMatch(/\/get\/|groble|그로블|크몽|@|010-/i);
  });

  it('고객 장부의 맛보기에는 소개 쪽에 적은 만큼만 자리가 있고, 받을 파일은 이 사이트에서 산다고 적혀 있다', async () => {
    const { openBook } = await import('../check/book.js');
    const book = await openBook(new Uint8Array(readFileSync(new URL('../assets/files/customer-book-trial.xlsx', import.meta.url))));
    const said = book.sheets.flatMap(sheet => [...sheet.value].filter(value => typeof value === 'string')).join('\n');
    expect(said).toContain('too-liz.com/excel/customer-book');
    expect(said.replaceAll('too-liz.com/excel/customer-book', '')).not.toContain('too-liz.com');
    expect(said).toContain('손님 20명, 권 판매 20줄, 방문 60줄까지');
    expect(said).not.toMatch(/\/get\/|groble|그로블|크몽|@|010-(?!0000)/i);
  });

  it('현장 장부의 맛보기에는 소개 쪽에 적은 만큼만 자리가 있고, 받을 파일은 이 사이트에서 산다고 적혀 있다', async () => {
    const { openBook } = await import('../check/book.js');
    const book = await openBook(new Uint8Array(readFileSync(new URL('../assets/files/site-book-trial.xlsx', import.meta.url))));
    const said = book.sheets.flatMap(sheet => [...sheet.value].filter(value => typeof value === 'string'));
    expect(said.filter(text => text.includes('too-liz.com')).every(text => text.includes('too-liz.com/excel/site-book'))).toBe(true);
    expect(said).toContain('맛보기 파일입니다. 현장 3곳, 견적 40줄, 지출 40줄까지만 됩니다. 현장 60곳, 견적 2,000줄, 지출 3,000줄까지 되는 파일은 too-liz.com/excel/site-book 에 있습니다.');
    expect(said.join(' ')).not.toMatch(/\/get\/|groble|그로블|크몽|@|010-/i);
  });
});
