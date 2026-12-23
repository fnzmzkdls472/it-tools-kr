// 대표자 이름과 전화번호는 첫 화면 맨 아래와 맞춤 제작 안내, 두 곳에만 보인다. 쪽에는 적지 않고 화면에서 채운다
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { pages } from '../scripts/pages.mjs';
import { pack, unpack } from '../scripts/forms.mjs';
import { BUSINESS } from './config.mjs';
import { whoScript } from './lib.mjs';

describe.runIf(BUSINESS)('파는 사람 정보', () => {
  let list;
  beforeAll(async () => {
    list = Object.fromEntries(await pages());
  }, 60000);

  // 쪽을 열고 /s/who.js 까지 돌린 모양
  function open(name) {
    document.documentElement.innerHTML = list[name].replace(/<script>[\s\S]*?<\/script>/g, '');
    const before = document.body.textContent;
    // eslint-disable-next-line no-new-func -- 사이트에 나가는 코드를 그대로 돌려 본다
    new Function(whoScript())();
    return before;
  }

  it('어느 쪽의 글에도 이름과 전화번호가 들어 있지 않다', () => {
    const inside = Object.entries(list).filter(([, html]) => [BUSINESS.owner, BUSINESS.phone, BUSINESS.phone.replace(/\D/g, '')].some(word => html.includes(word)));
    expect(inside.map(([name]) => name)).toEqual([]);
  });

  it('두 곳에서만 채운다', () => {
    const filled = Object.entries(list).filter(([, html]) => html.includes('data-who'));
    expect(filled.map(([name]) => name).sort()).toEqual(['custom.html', 'index.html']);
    filled.forEach(([, html]) => expect(html).toMatch(/<script src="\/s\/who\.js\?v=[0-9a-f]{8}"><\/script>\n<\/body>/));
    Object.entries(list).filter(([, html]) => !html.includes('data-who')).forEach(([, html]) => expect(html).not.toContain('who.js'));
  });

  it('첫 화면 아래에 법이 정한 것이 모두 나온다', () => {
    expect(open('index.html')).not.toContain(BUSINESS.owner);
    const foot = document.querySelector('footer');
    ['name', 'owner', 'number', 'address', 'phone', 'report'].forEach(key => expect(foot.textContent).toContain(BUSINESS[key]));
    expect(foot.textContent).toContain('호스팅 Cloudflare, Inc.');
    expect(foot.querySelector('a[href^="tel:"]').getAttribute('href')).toBe(`tel:${BUSINESS.phone}`);
    expect(foot.querySelector('a[href="/terms"]')).toBeTruthy();
    expect(foot.querySelector('a[href^="https://www.ftc.go.kr/"]').getAttribute('href')).toContain(BUSINESS.number.replace(/\D/g, ''));
  });

  it('휴대폰에서는 이름과 등록번호를 눌러서 본다', () => {
    open('index.html');
    const fold = document.querySelector('footer details');
    expect(fold.open).toBe(false);
    expect(fold.querySelector('summary').textContent).toBe('사업자 정보 보기');
    ['owner', 'number'].forEach(key => expect(fold.textContent).toContain(BUSINESS[key]));
    // 접은 것과 넓은 화면에서 바로 보이는 것 말고는 이름이 없다
    document.querySelectorAll('footer details, footer .flat').forEach(e => e.remove());
    expect(document.body.textContent).not.toContain(BUSINESS.owner);
    expect(document.body.textContent).toContain(BUSINESS.phone);
  });

  it('맞춤 제작 안내의 파는 사람에도 모두 나온다', () => {
    open('custom.html');
    const seller = document.querySelector('#seller');
    ['name', 'owner', 'number', 'address', 'phone', 'report'].forEach(key => expect(seller.textContent).toContain(BUSINESS[key]));
    expect(document.querySelector('footer').textContent).not.toContain(BUSINESS.owner);
  });

  it('다른 쪽은 맞춤 제작 안내의 파는 사람으로 이어 준다', () => {
    const others = Object.entries(list).filter(([name, html]) => name !== 'index.html' && html.includes('<footer'));
    expect(others.length).toBeGreaterThan(20);
    others.forEach(([, html]) => expect(html).toContain('<a href="/custom#seller">사업자 정보</a>'));
    expect(readFileSync(new URL('../src/components/SiteFooter.vue', import.meta.url), 'utf8')).toContain('<a href="/custom#seller">사업자 정보</a>');
  });

  it('검색 로봇은 이름이 든 파일을 읽지 않는다', () => {
    expect(readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8')).toMatch(/^Disallow: \/s\/who\.js$/m);
    expect(whoScript()).not.toContain(BUSINESS.owner);
    expect(whoScript()).not.toContain(BUSINESS.phone);
  });

  it('따로 둔 가지에는 바로 읽히지 않게 줄여서 둔다', () => {
    const text = pack(BUSINESS);
    ['name', 'owner', 'number', 'address', 'phone'].forEach(key => expect(text).not.toContain(BUSINESS[key]));
    expect(unpack(text)).toEqual(BUSINESS);
  });
});
