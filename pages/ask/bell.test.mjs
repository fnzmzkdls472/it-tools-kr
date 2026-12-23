import { Buffer } from 'node:buffer';
import { webcrypto } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import * as config from '../config.mjs';
import { doorOf } from './server.js';
import { MAIL, SITE, letter, ringAll } from './bell.js';

globalThis.crypto ??= webcrypto;

const ID = '0'.repeat(32);
const words = raw => Buffer.from(raw.split('\r\n\r\n')[1], 'base64').toString('utf-8');
const title = raw => [...raw.matchAll(/=\?UTF-8\?B\?([^?]+)\?=/g)].map(m => Buffer.from(m[1], 'base64').toString('utf-8')).join('');

function store(list) {
  const data = new Map(list);
  return {
    data,
    list: async ({ prefix }) => ({ keys: [...data.keys()].filter(name => name.startsWith(prefix)).map(name => ({ name })) }),
    get: async name => JSON.parse(data.get(name) ?? 'null'),
    put: async (name, value, { expirationTtl }) => {
      expect(expirationTtl).toBe(30 * 86400);
      data.set(name, value);
    },
    delete: async name => data.delete(name),
  };
}
const bell = (at, what) => [`bell:${ID}:${at}`, JSON.stringify({ what, number: '1223-ABCD', want: 'phone', files: 1 })];

describe('새 신청 알림 메일', () => {
  it('사이트와 같은 주소를 쓴다', () => {
    expect([MAIL, SITE]).toEqual([config.MAIL, config.SITE]);
  });

  it('신청 번호와 여는 주소를 보내고, 알린 것은 지운다', async () => {
    const ASK = store([bell('2026-12-23T01:00:00.000Z', 'ask')]);
    const send = vi.fn();
    expect(await ringAll({ ASK, send })).toBe(1);
    const [[raw]] = send.mock.calls;
    expect(title(raw)).toBe('새 신청이 왔습니다. 1223-ABCD');
    const door = words(raw).match(/https:\/\/too-liz\.com\/desk#([\w-]{43})\n/)[1];
    expect([...ASK.data]).toEqual([[await doorOf(door), JSON.stringify({ id: ID })]]);
  });

  it('지운 신청은 주소 없이 알린다', async () => {
    const ASK = store([bell('2026-12-23T01:00:00.000Z', 'gone')]);
    const send = vi.fn();
    await ringAll({ ASK, send });
    expect(words(send.mock.calls[0][0])).toContain('1223-ABCD을 보낸 분이 모두 지우셨습니다');
    expect(words(send.mock.calls[0][0])).not.toContain('desk#');
    expect(ASK.data.size).toBe(0);
  });

  it('하나를 보내지 못해도 나머지는 보내고, 못 보낸 것은 남긴다', async () => {
    const first = bell('2026-12-23T01:00:00.000Z', 'ask');
    const ASK = store([first, bell('2026-12-23T02:00:00.000Z', 'say')]);
    const send = vi.fn().mockRejectedValueOnce(new Error('막힘')).mockResolvedValue();
    await expect(ringAll({ ASK, send })).rejects.toThrow('알리지 못한 것 1개');
    expect(send).toHaveBeenCalledTimes(2);
    expect([...ASK.data.keys()].filter(name => name.startsWith('bell:'))).toEqual([first[0]]);
  });

  it('메일의 줄이 규칙에 맞는다', () => {
    const raw = letter({ subject: '이어서 말씀하셨습니다. 1223-ABCD 그리고 아주 긴 제목을 하나 더 붙여 봅니다', text: '가나다라마바사 '.repeat(40), id: 'x' });
    expect(raw).toMatch(/^[\x20-\x7E\r\n]+$/);
    expect(raw.split('\r\n').every(line => line.length <= 76)).toBe(true);
    expect(words(raw)).toBe('가나다라마바사 '.repeat(40));
    expect(raw).toContain('To: <fnzmzkdls472@gmail.com>\r\n');
    expect(raw).toMatch(/Date: \w{3}, \d\d \w{3} \d{4} [\d:]{8} \+0000/);
  });
});
