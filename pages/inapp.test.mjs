// @vitest-environment node
// 앱 안에서 연 창을 알아보는지, 거기서 파일 단추가 밖으로 이어지는지 본다
import { JSDOM, ResourceLoader, VirtualConsole } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { appName, inApp, wayOut } from './inapp.js';
import { OUT, shell } from './lib.mjs';

const ANDROID = 'Mozilla/5.0 (Linux; Android 13; SM-S901N) AppleWebKit/537.36 (KHTML, like Gecko)';
const VIEW = `${ANDROID.replace('SM-S901N', 'SM-S901N; wv')} Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36`;
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const CHROME = `${ANDROID} Chrome/120.0.0.0 Mobile Safari/537.36`;
const SAFARI = `${IPHONE} Version/17.0 Mobile/15E148 Safari/604.1`;

describe('앱 안 브라우저 알아보기', () => {
  it.each([
    ['', CHROME],
    ['', `${ANDROID} SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36`],
    ['', SAFARI],
    ['', `${IPHONE} CriOS/120.0 Mobile/15E148 Safari/604.1`],
    ['', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'],
    ['', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:120.0) Gecko/20100101 Firefox/120.0'],
    ['kakao', `${VIEW};KAKAOTALK 2410520`],
    ['kakao', `${IPHONE} Mobile/15E148 KAKAOTALK 10.5.0`],
    ['android', `${ANDROID} Chrome/113.0.0.0 Whale/1.0.0.0 Crosswalk/28.113.0.17 Mobile Safari/537.36 NAVER(inapp; search; 1100; 12.2.2)`],
    ['android', `${VIEW} Instagram 312.0.0`],
    ['android', `${VIEW} Barcelona 390.0.0.30.110 Android (33/13; 480dpi)`],
    ['android', VIEW],
    ['iphone', `${IPHONE} Version/17.0 Mobile/15E148 Safari/605.1 NAVER(inapp; search; 2000; 12.1.3; 14PRO)`],
    ['iphone', `${IPHONE} Mobile/15E148 Instagram 312.0.0`],
    ['iphone', `${IPHONE} Mobile/15E148 Barcelona 390.0.0.30.110 (iPhone15,2; iOS 17_0; ko_KR; ko; scale=3.00; 1179x2556; 0; IABMV/1)`],
    ['iphone', `${IPHONE} Mobile/15E148`],
  ])('%s: %s', (app, ua) => expect(inApp(ua, false)).toBe(app));

  it('앱 이름을 댄다', () => {
    const names = ['KAKAOTALK 2410520', 'NAVER(inapp; search; 1100; 12.2.2)', 'Instagram 312.0.0', 'Barcelona 390.0.0', '[FBAN/FBIOS;FBAV/440.0]', '[FBAN/MessengerForiOS;FBAV/440.0]', '[FB_IAB/Orca-Android;FBAV/440.0]', 'Line/13.20.1', 'DaumApps/7.1', 'BAND/12.0', '; wv)'];
    expect(names.map(name => appName(`${ANDROID} ${name}`))).toEqual(['카카오톡', '네이버 앱', '인스타그램', '스레드', '페이스북', '페이스북 메신저', '페이스북 메신저', '라인', '다음 앱', '밴드', '다른 앱']);
  });

  it('홈 화면에 추가해서 연 것은 앱 안 브라우저가 아니다', () => {
    expect([inApp(`${IPHONE} Mobile/15E148`, true), wayOut(`${IPHONE} Mobile/15E148`, true)]).toEqual(['', null]);
  });
});

describe('앱 밖으로 나가는 길', () => {
  const url = 'https://too-liz.com/phone/a?b=1#new';
  const packed = 'https%3A%2F%2Ftoo-liz.com%2Fphone%2Fa%3Fb%3D1%23new';
  const intent = more => `intent://too-liz.com/phone/a?b=1#new#Intent;scheme=https;${more}end`;

  it.each([
    [`${VIEW};KAKAOTALK 2410520`, '카카오톡 밖', '카카오톡 밖에서 열기', `kakaotalk://web/openExternal?url=${packed}`, true],
    [`${IPHONE} KAKAOTALK 10.5.0`, '카카오톡 밖', '카카오톡 밖에서 열기', `kakaotalk://web/openExternal?url=${packed}`, true],
    [`${VIEW} Barcelona 390.0`, '스레드 밖', '스레드 밖에서 열기', intent(''), true],
    [`${IPHONE} Barcelona 390.0`, '스레드 밖', '스레드 밖에서 열기', `barcelona://extbrowser/?url=${packed}`, true],
    [`${VIEW} Instagram 312.0`, '인스타그램 밖', '인스타그램 밖에서 열기', intent(''), true],
    [`${IPHONE} Instagram 312.0`, '인스타그램 밖', '인스타그램 밖에서 열기', `instagram://extbrowser/?url=${packed}`, true],
    [`${IPHONE} [FBAN/MessengerForiOS;FBAV/440.0]`, '페이스북 메신저 밖', '페이스북 메신저 밖에서 열기', `fb-messenger://extbrowser/?url=${packed}`, true],
    [`${IPHONE} [FBAN/FBIOS;FBAV/440.0]`, '페이스북 밖', '페이스북 밖에서 열기', 'x-safari-https://too-liz.com/phone/a?b=1#new', true],
    [`${IPHONE} Line/13.20.1`, '라인 밖', '라인 밖에서 열기', 'x-safari-https://too-liz.com/phone/a?b=1#new', true],
    [`${ANDROID} NAVER(inapp; search; 1100; 12.2.2)`, '크롬', '크롬으로 열기', intent('package=com.android.chrome;'), false],
    [VIEW, '크롬', '크롬으로 열기', intent('package=com.android.chrome;'), false],
    [`${IPHONE} NAVER(inapp; search; 2000; 12.1.3; 14PRO)`, '사파리', '', undefined, false],
    [`${IPHONE} Mobile/15E148`, '사파리', '', undefined, false],
  ])('%s', (ua, place, open, to, sure) => {
    const way = wayOut(ua, false);
    expect([way.place, way.open, way.to?.(url), way.sure]).toEqual([place, open, to, sure]);
  });

  it('보통 브라우저에는 없고, 모르는 앱은 이 앱이라고 부른다', () => {
    expect([wayOut(CHROME), wayOut(SAFARI), wayOut(VIEW).here, wayOut(`${VIEW} Barcelona 390.0`).here]).toEqual([null, null, '이 앱', '스레드']);
  });
});

// 파일이 있는 쪽에 저절로 들어가는 글을 실제 문서에서 돌려 본다
describe('파일 단추', () => {
  const EXCEL = '<div class="get"><a class="btn" href="/s/files/a.xlsx?v=1" download="근무표.xlsx">빈 파일 받기</a><a class="btn line" href="/s/files/b.xlsx?v=1" download="예시.xlsx">예시</a><p>설명</p></div><p class="papers"><a href="/s/files/c.pdf?v=1">PDF</a></p>';
  function page(ua, { html = EXCEL, search = '' } = {}) {
    const dom = new JSDOM(`<!DOCTYPE html><html lang="ko"><body><a href="/#files">엑셀</a>${html}</body></html>`, { url: `https://too-liz.com/excel/schedule${search}`, runScripts: 'outside-only', resources: new ResourceLoader({ userAgent: ua }), virtualConsole: new VirtualConsole() });
    const { window } = dom;
    const { document } = window;
    const pressed = [];
    window.HTMLElement.prototype.scrollIntoView = () => pressed.push('데려감');
    document.addEventListener('click', (event) => {
      event.preventDefault();
      pressed.push(event.target.getAttribute('download') ?? event.target.textContent);
    });
    window.eval(OUT);
    window.dispatchEvent(new window.Event('load'));
    return {
      window,
      pressed,
      links: [...document.querySelectorAll('a[href]:not(.outway a)')].slice(1).map(a => [a.getAttribute('href'), a.getAttribute('download')]),
      note: document.querySelector('.outway'),
    };
  }
  const THREADS = `${VIEW} Barcelona 390.0`;

  it('보통 브라우저에서는 아무것도 바꾸지 않는다', () => {
    for (const ua of [CHROME, SAFARI]) {
      const { links, note, pressed } = page(ua);
      expect([links, note, pressed]).toEqual([[['/s/files/a.xlsx?v=1', '근무표.xlsx'], ['/s/files/b.xlsx?v=1', '예시.xlsx'], ['/s/files/c.pdf?v=1', null]], null, []]);
    }
  });

  it('스레드 안에서는 엑셀은 이 쪽을, PDF 는 그 파일을 밖에서 연다', () => {
    const { links, note } = page(THREADS, { search: '?fbclid=abc' });
    expect(links).toEqual([
      ['intent://too-liz.com/excel/schedule?get=1#Intent;scheme=https;end', null],
      ['intent://too-liz.com/excel/schedule?get=2#Intent;scheme=https;end', null],
      ['intent://too-liz.com/s/files/c.pdf?v=1#Intent;scheme=https;end', null],
    ]);
    expect(note.textContent).toContain('스레드 안에서는 파일이 받아지지 않을 수 있습니다. 그래서 누르면 크롬이나 삼성 인터넷 같은 브라우저가 열리고');
    expect(note.previousElementSibling.textContent).toBe('예시'); // 단추 둘의 바로 아래
    expect(note.querySelectorAll('a').length).toBe(0);
  });

  it('네이버 앱에서는 단추를 그대로 두고 크롬으로 여는 길을 준다', () => {
    const { links, note } = page(`${ANDROID} NAVER(inapp; search; 1100; 12.2.2)`);
    expect(links[0]).toEqual(['/s/files/a.xlsx?v=1', '근무표.xlsx']);
    expect(note.querySelector('a').getAttribute('href')).toBe('intent://too-liz.com/excel/schedule#Intent;scheme=https;package=com.android.chrome;end');
  });

  it('밖으로 나오면 누른 파일을 한 번만 받고 주소의 표시를 지운다', () => {
    const { window, pressed, note } = page(CHROME, { search: '?get=2&fbclid=abc' });
    expect([pressed, window.location.href, note.previousElementSibling.textContent]).toEqual([['데려감', '예시.xlsx'], 'https://too-liz.com/excel/schedule', '예시']);
    for (const search of ['?get=0', '?get=4', '?get=', '?forget=1', '?get=-1']) {
      expect([page(CHROME, { search }).pressed, search]).toEqual([[], search]);
    }
  });

  it('주소를 복사하고, 막혀 있으면 주소를 보여 준다', async () => {
    const press = async (ready) => {
      const { window, note } = page(THREADS);
      ready(window);
      const button = note.querySelector('button');
      button.click();
      await new Promise(resolve => setTimeout(resolve));
      return [button.textContent, note.querySelector('textarea')?.value];
    };
    const written = [];
    const clip = writeText => window => Object.defineProperty(window.navigator, 'clipboard', { value: { writeText } });
    const old = works => window => window.document.execCommand = () => works;
    const said = '주소를 복사했습니다. 크롬이나 삼성 인터넷을 열고 주소 칸에 붙여 넣으세요.';
    const held = ['아래 주소를 길게 눌러 복사하세요.', 'https://too-liz.com/excel/schedule'];
    expect(await press(clip(async text => written.push(text)))).toEqual([said, undefined]);
    expect(written).toEqual(['https://too-liz.com/excel/schedule']);
    expect([await press(old(true)), await press(old(false))]).toEqual([[said, undefined], held]);
    expect(await press((window) => {
      clip(() => Promise.reject(new Error('막힘')))(window);
      old(false)(window);
    })).toEqual(held);
  });

  it('옛 브라우저가 못 읽는 말이 없고, 파일이 있는 쪽에만 들어간다', () => {
    expect(OUT).not.toMatch(/\?\.|\?\?|^\s*(?:import|export) /m);
    const has = body => shell({ title: '가', desc: '나', path: '/a', body }).includes(OUT);
    expect([has(EXCEL), has('<a href="/forms">양식</a>'), has('<a class="card" data-paper="a" href="/s/files/a.pdf">가</a>')]).toEqual([true, false, false]);
  });
});
