// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addressOf, load, lock, newId, newKey, readAddress, shut, unlock } from './lock.js';

const def = { name: '떡집 주문서', v: 1, pages: [{ draw: [{ text: '합계 {합계:#원}', at: [0, 0, 10, 10] }] }] };

describe('잠그기와 열기', () => {
  it('잠근 것을 같은 열쇠로 열면 그대로 나온다', async () => {
    const key = newKey();
    const bytes = await lock(def, key);
    expect(await unlock(bytes, key)).toEqual(def);
    expect(new TextDecoder().decode(bytes)).not.toContain('떡집');
    expect(await lock(def, key)).not.toEqual(bytes); // 같은 것을 두 번 잠가도 다른 파일이 된다
  });

  it('틀린 열쇠와 망가진 파일을 가려서 알린다', async () => {
    const key = newKey();
    const bytes = await lock(def, key);
    const code = (file, k) => unlock(file, k).then(() => '열림', error => error.code);
    for (const wrong of [newKey(), '', key.slice(0, 20), '열쇠가 아닌 글']) {
      expect(await code(bytes, wrong), wrong).toBe('key');
    }
    const flipped = bytes.slice();
    flipped[40] ^= 1;
    for (const file of [flipped, bytes.slice(0, -5), bytes.slice(0, 3), new Uint8Array(0), new TextEncoder().encode('<!doctype html><title>없는 쪽</title>')]) {
      expect(await code(file, key)).toBe('broken');
    }
  });

  it('번호와 열쇠는 길고, 주소에서 그대로 꺼낼 수 있다', () => {
    const [id, key] = [newId(), newKey()];
    expect(id).toMatch(/^[0-9a-f]{24}$/);
    expect(key).toMatch(/^[A-Za-z0-9]{43}$/);
    const address = addressOf('https://too-liz.com', id, key);
    expect(address).toBe(`https://too-liz.com/f/${id}#${key}`);
    expect(readAddress(address)).toEqual({ id, key });
    expect(readAddress(`https://too-liz.com/f/${id}/?from=talk#${key}.`)).toEqual({ id, key });
    expect(readAddress(`https://too-liz.com/f/${id}`)).toEqual({ id, key: '' });
    expect(readAddress('https://too-liz.com/')).toEqual({ id: '', key: '' });
  });
});

describe('받아서 열기', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('열쇠는 요청에 넣지 않는다. 없는 양식과 끊긴 인터넷을 가려서 알린다', async () => {
    const [id, key] = [newId(), newKey()];
    const bytes = await lock(def, key);
    const answer = (status, body) => vi.fn(async () => new Response(body, { status }));
    const ask = async (fetch) => {
      vi.stubGlobal('fetch', fetch);
      return load(id, key).catch(error => error.code);
    };
    const ok = answer(200, bytes);
    expect(await ask(ok)).toEqual(def);
    expect(ok.mock.calls[0][0]).toBe(`/s/f/${id}.bin`);
    expect(JSON.stringify(ok.mock.calls)).not.toContain(key);
    expect(await ask(answer(404, '없음'))).toBe('gone');
    expect(await ask(answer(200, shut(bytes)))).toBe('gone');
    expect(await unlock(shut(bytes), key)).toEqual(def); // 우리는 닫은 것도 열어 볼 수 있다
    expect(await ask(answer(503, ''))).toBe('offline');
    expect(await ask(vi.fn(() => Promise.reject(new TypeError('끊김'))))).toBe('offline');
    const cutOff = new ReadableStream({ start: body => body.enqueue(bytes.slice(0, 20)), pull: body => body.error(new TypeError('도중에 끊김')) });
    expect(await ask(answer(200, cutOff))).toBe('broken');
  });
});
