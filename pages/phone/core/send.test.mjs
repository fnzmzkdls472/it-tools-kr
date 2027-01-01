import { afterEach, describe, expect, it, vi } from 'vitest';
import './count.js';
import { copy, fileName, isIPhone, save, send } from './send.js';

const ANDROID = 'Mozilla/5.0 (Linux; Android 13; SM-S901N) AppleWebKit/537.36 (KHTML, like Gecko)';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';

it('아이패드도 아이폰처럼 다룬다', () => {
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
  expect([isIPhone(mac, 5), isIPhone(mac, 0), isIPhone(IPHONE, 5), isIPhone(ANDROID, 5)]).toEqual([true, false, true, false]);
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

describe('보낸 횟수 세기', () => {
  const ANDROID_CHROME = `${ANDROID} Chrome/120.0.0.0 Mobile Safari/537.36`;
  const at = (path, more = {}) => {
    const beacon = vi.fn();
    vi.stubGlobal('navigator', { userAgent: ANDROID_CHROME, maxTouchPoints: 5, sendBeacon: beacon, share: () => Promise.resolve(), canShare: () => true, ...more });
    history.replaceState(null, '', path);
    return beacon;
  };
  afterEach(() => {
    vi.unstubAllGlobals();
    history.replaceState(null, '', '/');
  });

  it('어느 도구에서 보냈는지 받았는지만 알린다', async () => {
    let beacon = at('/phone/staff-schedule');
    await send([{ name: '김하나 1월 근무표.png' }]);
    expect(beacon.mock.calls).toEqual([['/api/count', 'staff-schedule send']]);
    beacon = at('/calc/part-time-pay', { canShare: () => false });
    await save([{ name: '1월 임금명세서 김하나.pdf' }]);
    expect(beacon.mock.calls).toEqual([['/api/count', 'part-time-pay save']]);
    beacon = at('/phone/closing-report/day');
    await save([{ name: '마감 1월 1일.png' }]);
    expect(beacon.mock.calls).toEqual([['/api/count', 'closing-report save']]);
    beacon = at('/phone/payroll?t=1');
    await send([{ name: '가.pdf' }]);
    expect(beacon.mock.calls).toEqual([['/api/count', 'payroll send test']]);
  });

  it('닫은 것, 보관 파일, 맞춤 양식, 다른 쪽에서는 알리지 않는다', async () => {
    const closed = Object.assign(new Error('닫음'), { name: 'AbortError' });
    let beacon = at('/phone/payroll', { share: () => Promise.reject(closed) });
    await send([{ name: '가.pdf' }]);
    expect(beacon).not.toHaveBeenCalled();
    beacon = at('/phone/payroll');
    await send([{ name: '급여대장 자료.txt' }]);
    expect(beacon).not.toHaveBeenCalled();
    for (const path of ['/f/123', '/get/abc', '/']) {
      beacon = at(path);
      await send([{ name: '가.pdf' }]);
      expect(beacon).not.toHaveBeenCalled();
    }
  });

  it('알리지 못해도 보내는 일은 그대로 된다', async () => {
    at('/phone/payroll', { sendBeacon: () => {
      throw new Error('막힘');
    } });
    expect(await send([{ name: '가.pdf' }])).toBe('sent');
  });
});
