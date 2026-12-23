import { Blob, Buffer, File } from 'node:buffer';
import { beforeAll, describe, expect, it } from 'vitest';
import { recordOf } from './record.js';

const ask = {
  number: '1223-ABCD',
  at: '2026-12-23T05:00:00.000Z',
  want: 'phone',
  contact: { by: 'phone', to: '010-1234-5678' },
  agreed: { text: '2026-12-23', at: '2026-12-23T05:00:00.000Z' },
  says: [
    { at: '2026-12-23T05:00:00.000Z', by: 'guest', say: '합계가 <b>저절로</b>\n나오게요', files: [{ tag: 'gaaaaaaaaa', name: '주문서 "앞".jpg', type: 'image/jpeg' }] },
    { at: '2026-12-24T15:30:00.000Z', by: 'us', say: '만들었습니다', files: [{ tag: 'uaaaaaaaaa', name: '화면.png', type: 'image/png' }, { tag: 'ubbbbbbbbb', name: '확인서.pdf', type: 'application/pdf' }], link: { href: '/f/abc#key', label: '서류 열기' } },
  ],
};
const big = new Uint8Array(100_000).map((_, i) => i % 251);

describe('주문 기록', () => {
  const asked = [];
  let file;
  let html;
  beforeAll(async () => {
    globalThis.File = File;
    file = await recordOf(ask, async (tag) => {
      asked.push(tag);
      return new Blob([big]);
    }, new Date('2026-12-25T00:00:00Z'));
    html = await file.text();
  });

  it('한 파일에 답 받을 곳과 오간 글, 때가 모두 들어 있다', () => {
    expect(file.name).toBe('주문 기록 1223-ABCD.html');
    expect(html).toContain('010-1234-5678');
    expect(html).toContain('2026년 12월 23일');
    expect(html).toMatch(/2026년 12월 25일 (0?0|24):30:00/); // 한국 시각으로 적는다
    expect(html).toContain('https://too-liz.com/f/abc#key');
  });

  it('보낸 분의 글은 글로만 들어간다', () => {
    expect(html).toContain('합계가 &#60;b&#62;저절로&#60;/b&#62;\n나오게요');
    expect(html).toContain('주문서 &#34;앞&#34;.jpg');
    expect(html).not.toMatch(/<script/i);
  });

  it('저희가 보낸 파일은 담고, 보내 주신 양식은 이름만 적는다', () => {
    expect(asked).toEqual(['uaaaaaaaaa', 'ubbbbbbbbb']);
    const [, inside] = html.match(/<img src="data:image\/png;base64,([^"]+)"/);
    expect(Buffer.from(inside, 'base64')).toEqual(Buffer.from(big));
    expect(html).toMatch(/<a download="확인서\.pdf" href="data:application\/pdf;base64,/);
  });

  it('파일 하나를 못 읽으면 기록을 만들지 않는다. 빠진 채로 남기지 않는다', async () => {
    await expect(recordOf(ask, () => Promise.reject(new Error('404')))).rejects.toThrow('404');
  });
});
