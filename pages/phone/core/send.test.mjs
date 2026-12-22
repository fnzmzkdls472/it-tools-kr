import { afterEach, describe, expect, it, vi } from 'vitest';
import { appName, copy, fileName, inApp, isIPhone, outside, save, send } from './send.js';

const ANDROID = 'Mozilla/5.0 (Linux; Android 13; SM-S901N) AppleWebKit/537.36 (KHTML, like Gecko)';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';

describe('앱 안 브라우저 알아보기', () => {
  it.each([
    ['', `${ANDROID} Chrome/120.0.0.0 Mobile Safari/537.36`],
    ['', `${ANDROID} SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36`],
    ['', `${IPHONE} Version/17.0 Mobile/15E148 Safari/604.1`],
    ['', `${IPHONE} CriOS/120.0 Mobile/15E148 Safari/604.1`],
    ['', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'],
    ['', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:120.0) Gecko/20100101 Firefox/120.0'],
    ['kakao', `${ANDROID.replace('SM-S901N', 'SM-S901N; wv')} Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36;KAKAOTALK 2410520`],
    ['kakao', `${IPHONE} Mobile/15E148 KAKAOTALK 10.5.0`],
    ['android', `${ANDROID} Chrome/113.0.0.0 Whale/1.0.0.0 Crosswalk/28.113.0.17 Mobile Safari/537.36 NAVER(inapp; search; 1100; 12.2.2)`],
    ['android', `${ANDROID.replace('SM-S901N', 'SM-S901N; wv')} Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 Instagram 312.0.0`],
    ['iphone', `${IPHONE} Version/17.0 Mobile/15E148 Safari/605.1 NAVER(inapp; search; 2000; 12.1.3; 14PRO)`],
    ['iphone', `${IPHONE} Mobile/15E148 Instagram 312.0.0`],
    ['iphone', `${IPHONE} Mobile/15E148`],
  ])('%s: %s', (app, ua) => expect(inApp(ua, false)).toBe(app));

  it('앱 이름을 댄다', () => {
    const names = ['KAKAOTALK 2410520', 'NAVER(inapp; search; 1100; 12.2.2)', 'Instagram 312.0.0', '[FBAN/FBIOS;FBAV/440.0]', 'Line/13.20.1', 'DaumApps/7.1', 'BAND/12.0', '; wv)'];
    expect(names.map(name => appName(`${ANDROID} ${name}`))).toEqual(['카카오톡', '네이버 앱', '인스타그램', '페이스북', '라인', '다음 앱', '밴드', '다른 앱']);
  });

  it('홈 화면에 추가해서 연 것은 앱 안 브라우저가 아니다', () => {
    expect(inApp(`${IPHONE} Mobile/15E148`, true)).toBe('');
  });

  it('아이패드도 아이폰처럼 다룬다', () => {
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
    expect([isIPhone(mac, 5), isIPhone(mac, 0), isIPhone(IPHONE, 5), isIPhone(ANDROID, 5)]).toEqual([true, false, true, false]);
  });

  it('다른 브라우저로 여는 주소', () => {
    const url = 'https://too-liz.com/phone/a';
    expect(outside('kakao', url)).toBe('kakaotalk://web/openExternal?url=https%3A%2F%2Ftoo-liz.com%2Fphone%2Fa');
    expect(outside('android', url)).toBe('intent://too-liz.com/phone/a#Intent;scheme=https;package=com.android.chrome;end');
    expect(outside('iphone', url)).toBe('');
  });
});

describe('파일 이름', () => {
  it('못 쓰는 글자를 뺀다', () => {
    expect(fileName('2026년 12월 거래명세서 가나카페')).toBe('2026년 12월 거래명세서 가나카페');
    expect(fileName(' 가/나: "다"?\n<라>|*\\ ')).toBe('가 나 다 라');
    expect(fileName('..숨은 이름\u202E..')).toBe('숨은 이름');
    expect(fileName('카페'.normalize('NFD'))).toBe('카페');
  });
});

describe('보내기', () => {
  const files = [{ name: '가.png' }];
  const stub = (more, ua = `${ANDROID} Chrome/120.0.0.0 Mobile Safari/537.36`) => vi.stubGlobal('navigator', { userAgent: ua, maxTouchPoints: 5, ...more });
  const fail = name => () => Promise.reject(Object.assign(new Error('실패'), { name }));
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  URL.createObjectURL = () => 'blob:1';
  URL.revokeObjectURL = () => {};
  afterEach(() => {
    vi.unstubAllGlobals();
    click.mockClear();
  });

  it('공유창이 있으면 파일만 넘긴다', async () => {
    const share = vi.fn(() => Promise.resolve());
    stub({ share, canShare: () => true });
    expect(await send(files)).toBe('sent');
    expect(share).toHaveBeenCalledWith({ files });
  });

  it('공유창을 닫으면 아무 일도 하지 않고, 공유가 안 되면 받는다', async () => {
    stub({ share: fail('AbortError'), canShare: () => true });
    expect([await send(files), click.mock.calls.length]).toEqual(['closed', 0]);
    stub({ share: fail('NotAllowedError'), canShare: () => true });
    expect([await send(files), click.mock.calls.length]).toEqual(['saved', 1]);
    stub({ share: () => Promise.resolve(), canShare: () => false });
    expect([await send(files), click.mock.calls.length]).toEqual(['saved', 2]);
    stub({});
    expect([await send(files), click.mock.calls.length]).toEqual(['saved', 3]);
  });

  it('공유창이 멈추면 두 번 누른 것과 나누어 파일로 받는다', async () => {
    const now = vi.spyOn(Date, 'now');
    const share = vi.fn(() => new Promise(() => {})); // 닫아도 답이 오지 않는 공유창
    stub({ share, canShare: () => true });
    now.mockReturnValue(1e12);
    send(files);
    share.mockImplementation(fail('InvalidStateError'));
    const press = async (ms) => {
      now.mockReturnValue(1e12 + ms);
      return [await send(files), click.mock.calls.length];
    };
    expect([await press(300), await press(1400), await press(2600), await press(3000)]).toEqual([['closed', 0], ['closed', 0], ['saved', 1], ['saved', 2]]);
    now.mockRestore();
  });

  it('공유도 받기도 안 되는 앱 안에서는 길게 누르게 한다', async () => {
    stub({}, `${ANDROID} KAKAOTALK 10`);
    expect([await send(files), await save(files), click.mock.calls.length]).toEqual(['hold', 'hold', 0]);
  });

  it('저장은 받기로 하고, 아이폰만 공유창에서 고르게 한다', async () => {
    const share = vi.fn(() => Promise.resolve());
    stub({ share, canShare: () => true });
    expect([await save(files), share.mock.calls.length, click.mock.calls.length]).toEqual(['saved', 0, 1]);
    stub({ share, canShare: () => true }, `${IPHONE} Version/17.0 Mobile/15E148 Safari/604.1`);
    expect([await save(files), share.mock.calls.length, click.mock.calls.length]).toEqual(['kept', 1, 1]);
    stub({ share: fail('NotAllowedError'), canShare: () => true }, `${IPHONE} Version/17.0 Mobile/15E148 Safari/604.1`);
    expect([await save(files), click.mock.calls.length]).toEqual(['saved', 2]);
  });
});

describe('글 복사', () => {
  const area = document.createElement('textarea');
  afterEach(() => vi.unstubAllGlobals());

  it('안 되면 옛 방법으로 복사하고, 그것도 안 되면 글 칸을 보여 준다', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    area.hidden = true;
    expect([await copy('가', area), writeText.mock.calls, area.hidden]).toEqual([true, [['가']], true]);
    vi.stubGlobal('navigator', {});
    for (const works of [true, false]) {
      document.execCommand = vi.fn(() => works && !area.hidden); // 숨긴 칸의 글은 복사되지 않는다
      expect([await copy('나다', area), area.hidden, area.value, area.selectionEnd]).toEqual([works, works, '나다', 2]);
    }
    delete document.execCommand;
  });
});
