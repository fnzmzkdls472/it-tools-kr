import { Buffer } from 'node:buffer';
import { webcrypto } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { AGREED, DAYS, MAX_FILES, MAX_SIZE, contactOf, fits, newKey, newTag, numberOf, veil } from './rules.js';
import { doorOf, idOf, serve } from './server.js';

globalThis.crypto ??= webcrypto;

// Cloudflare KV 를 흉내 낸 것. 기한이 적히지 않은 것은 저절로 지워지지 않으므로 바로 알 수 있게 한다
function fakeStore() {
  const data = new Map();
  return {
    data,
    async put(name, value, { expirationTtl, metadata } = {}) {
      expect(expirationTtl).toBe(DAYS * 86400);
      data.set(name, { value: typeof value === 'string' ? value : Buffer.from(await new Response(value).arrayBuffer()), metadata: metadata ?? null });
    },
    async get(name, how) {
      const one = data.get(name);
      return one ? (how === 'json' ? JSON.parse(one.value) : one.value) : null;
    },
    async getWithMetadata(name) {
      return data.get(name) ?? { value: null, metadata: null };
    },
    async list({ prefix, limit = 1000 }) {
      return { keys: [...data.keys()].filter(n => n.startsWith(prefix)).sort().slice(0, limit).map(name => ({ name, metadata: data.get(name).metadata })) };
    },
    async delete(name) {
      data.delete(name);
    },
  };
}

const SITE = 'https://too-liz.com';
let store;
let key;

// 주소 뒤쪽, 방법, 열쇠, 몸
async function call(method, path, { body, head = {}, as = { 'x-key': key }, to = store } = {}) {
  const raw = body instanceof Uint8Array;
  const request = new Request(`${SITE}/api/ask${path ? `/${path}` : ''}`, {
    method,
    headers: { ...as, ...(raw ? { 'content-length': String(body.length) } : {}), ...head },
    body: raw || body === undefined ? body : JSON.stringify(body),
  });
  const answer = await serve(request, to, path ? path.split('/') : undefined);
  return { status: answer.status, head: answer.headers, body: /json/.test(answer.headers.get('content-type')) ? await answer.json() : Buffer.from(await answer.arrayBuffer()) };
}

const photo = new Uint8Array([255, 216, 255, 1, 2, 3]);
const GOOD = { want: 'phone', say: '날짜와 이름만 바뀝니다', to: '010 1234 5678', agreed: AGREED };

async function send(more = {}) {
  const tag = newTag();
  const put = await call('PUT', `f/${tag}`, { body: photo, head: { 'content-type': 'image/jpeg', 'x-name': encodeURIComponent('주문서.jpg') } });
  expect(put).toMatchObject({ status: 200, body: { ok: true } });
  return { tag, ...await call('POST', '', { body: { ...GOOD, files: [{ tag, name: '주문서.jpg', type: 'image/jpeg', size: photo.length }], ...more } }) };
}

// 운영자의 문을 하나 연다. 진짜로는 Cloudflare 계정에 들어가 넣는다
async function door() {
  const open = 'd'.repeat(43);
  store.data.set(await doorOf(open), { value: JSON.stringify({ id: await idOf(key) }) });
  return { 'x-door': open };
}

beforeEach(() => {
  store = fakeStore();
  key = newKey();
});

describe('규칙', () => {
  it.each([
    ['010-1234-5678', 'phone', '010-1234-5678'],
    ['01012345678', 'phone', '010-1234-5678'],
    ['010 1234 5678', 'phone', '010-1234-5678'],
    ['010.1234.5678', 'phone', '010-1234-5678'],
    ['+82 10-1234-5678', 'phone', '010-1234-5678'],
    ['+82 010 1234 5678', 'phone', '010-1234-5678'],
    ['０１０１２３４５６７８', 'phone', '010-1234-5678'],
    ['011-234-5678', 'phone', '011-234-5678'],
    [' shop@example.com ', 'mail', 'shop@example.com'],
  ])('답 받을 곳 %s', (text, by, to) => expect(contactOf(text)).toEqual({ by, to }));

  it.each(['', '02-123-4567', '010-1234-567', '1234', 'shop@', '@a.com', 'a b@c.com', '<x@y.kr>', undefined])('답 받을 곳이 아닌 것 %s', text => expect(contactOf(text)).toBeNull());

  it('가려서 보인다', () => {
    expect(veil({ by: 'phone', to: '010-1234-5678' })).toBe('010-****-5678');
    expect(veil({ by: 'mail', to: 'shopping@example.com' })).toBe('sh***@example.com');
    expect(veil({ by: 'mail', to: 'a@b.kr' })).toBe('a***@b.kr');
  });

  it('받는 파일과 받지 않는 파일', () => {
    expect(fits({ name: 'a.jpg', type: 'image/jpeg', size: 10 })).toBe(true);
    expect(fits({ name: '양식.hwp', type: 'application/octet-stream', size: 10 })).toBe(true);
    expect(fits({ name: 'IMG_1.HEIC', type: '', size: 10 })).toBe(true);
    expect(fits({ name: '장부.xlsx', type: '', size: MAX_SIZE })).toBe(true);
    expect(fits({ name: '장부.xlsx', type: '', size: MAX_SIZE + 1 })).toBe(false);
    expect(fits({ name: 'a.exe', type: 'application/x-msdownload', size: 10 })).toBe(false);
    expect(fits({ name: 'a.html', type: 'text/html', size: 10 })).toBe(false);
    expect(fits({ name: 'a.svg', type: 'image/svg+xml', size: 10 })).toBe(false);
    expect(fits({ name: 'a.jpg', type: 'image/jpeg', size: 0 })).toBe(false);
  });

  it('신청 번호는 한국 날짜로 시작한다', () => {
    expect(numberOf('00ff10203040', '2026-12-31T15:30:00.000Z')).toMatch(/^0101-[A-HJ-NP-Z2-9]{4}$/);
  });
});

describe('신청 받기', () => {
  it('사진과 글을 받아 두고 번호를 돌려준다', async () => {
    const { status, body, tag } = await send();
    expect(status).toBe(200);
    expect(body.number).toMatch(/^\d{4}-[A-HJ-NP-Z2-9]{4}$/);
    const id = await idOf(key);
    expect([...store.data.keys()].map(n => n.replace(/:\d{4}-.*?(?=-|$)/, '').split(':')[0]).sort()).toEqual(['ask', 'bell', 'file', 'say']);
    expect(store.data.get(`file:${id}:${tag}`)).toEqual({ value: Buffer.from(photo), metadata: { type: 'image/jpeg', name: '주문서.jpg', size: 6 } });
    expect(await store.get(`ask:${id}`, 'json')).toMatchObject({ want: 'phone', contact: { by: 'phone', to: '010-1234-5678' }, agreed: { text: AGREED } });
  });

  it('열쇠는 신청 한 곳에만 적는다. 이름이나 알림에는 들어가지 않는다', async () => {
    await send();
    const inside = [...store.data].filter(([name, { value, metadata }]) => `${name} ${value} ${JSON.stringify(metadata)}`.includes(key)).map(([name]) => name);
    expect(inside).toEqual([`ask:${await idOf(key)}`]);
  });

  it('이름표와 알림에는 글이나 연락처가 들어가지 않는다', async () => {
    await send();
    const open = [...store.data].filter(([k]) => k.startsWith('bell:')).map(([, v]) => v.value).concat([...store.data].map(([k, v]) => k + JSON.stringify(k.startsWith('file:') ? null : v.metadata)));
    expect(open.join('')).not.toMatch(/1234|날짜와/);
  });

  it('답이 끊겨 다시 보내도 하나만 남는다', async () => {
    const first = await send();
    const again = await call('POST', '', { body: { ...GOOD, files: [{ tag: first.tag, name: '주문서.jpg', type: 'image/jpeg', size: 6 }] } });
    expect(again.body).toEqual(first.body);
    expect([...store.data.keys()].filter(n => /^(?:say|bell):/.test(n))).toHaveLength(2);
  });

  it('사진 없이 글만 보내도 된다', async () => {
    expect((await call('POST', '', { body: { ...GOOD, files: [] } })).status).toBe(200);
  });

  it.each([
    ['답 받을 곳이 없다', { to: '전화 주세요' }, 'to'],
    ['동의하지 않았다', { agreed: undefined }, 'agreed'],
    ['예전 글에 동의했다', { agreed: '2026-01-01' }, 'agreed'],
    ['아무것도 없다', { say: ' ', files: [] }, 'files'],
    ['글이 너무 길다', { say: '가'.repeat(2001), files: [] }, 'say'],
    ['이름표가 이상하다', { files: [{ tag: '../x', name: 'a.jpg', type: 'image/jpeg', size: 3 }] }, 'files'],
    ['저희 이름표를 썼다', { files: [{ tag: newTag('u'), name: 'a.jpg', type: 'image/jpeg', size: 3 }] }, 'files'],
    ['너무 많다', { files: Array.from({ length: MAX_FILES + 1 }, () => ({ tag: newTag(), name: 'a.jpg', type: 'image/jpeg', size: 3 })) }, 'files'],
  ])('받지 않는다: %s', async (_, more, why) => {
    expect(await call('POST', '', { body: { ...GOOD, files: [], ...more } })).toMatchObject({ status: 400, body: { why } });
    expect(store.data.size).toBe(0);
  });

  it('무엇으로 받을지 이상한 말이 오면 보고 정하는 것으로 둔다', async () => {
    await send({ want: 'toString' });
    expect((await call('GET', '')).body.want).toBe('any');
  });

  it.each([
    ['종류가 아니다', { 'content-type': 'text/html', 'x-name': 'a.html' }, 415],
    ['너무 크다', { 'content-type': 'image/jpeg', 'x-name': 'a.jpg', 'content-length': String(MAX_SIZE + 1) }, 413],
    ['크기를 말하지 않는다', { 'content-type': 'image/jpeg', 'x-name': 'a.jpg', 'content-length': '' }, 411],
    ['이름이 깨졌다', { 'content-type': 'image/jpeg', 'x-name': '%E0%A4%A' }, 400],
  ])('파일을 받지 않는다: %s', async (_, head, status) => {
    expect((await call('PUT', `f/${newTag()}`, { body: photo, head })).status).toBe(status);
    expect(store.data.size).toBe(0);
  });

  it('저장하는 곳이 없으면 닫혔다고 한다', async () => {
    expect(await call('POST', '', { body: GOOD, to: null })).toMatchObject({ status: 503, body: { why: 'closed' } });
  });

  it('다른 사이트에서 보낸 것은 받지 않는다', async () => {
    expect((await call('POST', '', { body: GOOD, head: { origin: 'https://example.com' } })).status).toBe(403);
    expect((await call('POST', '', { body: { ...GOOD, files: [] }, head: { origin: SITE } })).status).toBe(200);
    expect((await call('POST', '', { body: { ...GOOD, files: [] }, head: { origin: 'null' } })).status).toBe(200); // 주소를 알리지 않게 한 우리 화면
  });

  it('열쇠가 없거나 이상하면 들어오지 못한다', async () => {
    for (const as of [{}, { 'x-key': 'short' }, { 'x-key': `${key}x` }, { 'x-door': 'x'.repeat(43) }, { 'x-door': 'short', 'x-key': key }]) {
      expect((await call('GET', '', { as })).status).toBe(401);
    }
  });

  it('모르는 주소와 방법', async () => {
    expect((await call('GET', 'x')).status).toBe(404);
    expect((await call('GET', 'f/a/b')).status).toBe(404);
    expect((await call('PATCH', '', { body: {} })).status).toBe(404);
    expect((await call('DELETE', `f/${newTag()}`)).status).toBe(405);
  });

  it('깨지거나 너무 긴 글은 받지 않는다', async () => {
    const raw = async body => (await serve(new Request(`${SITE}/api/ask`, { method: 'POST', headers: { 'x-key': key }, body }), store)).status;
    expect(await raw('{')).toBe(400);
    expect(await raw('null')).toBe(400);
    expect(await raw(JSON.stringify({ ...GOOD, more: 'x'.repeat(20000) }))).toBe(400);
  });
});

describe('답과 이어지는 말', () => {
  it('보낸 이는 연락처가 가려진 자기 신청만 본다', async () => {
    const { tag } = await send();
    const { body, head } = await call('GET', '');
    expect(body).toMatchObject({ want: 'phone', contact: { by: 'phone', to: '010-****-5678' }, says: [{ by: 'guest', say: GOOD.say, files: [{ tag, name: '주문서.jpg' }] }] });
    expect(body.agreed).toBeUndefined();
    expect(body.key).toBeUndefined();
    expect(head.get('cache-control')).toBe('no-store');
    expect((await call('GET', '', { as: { 'x-key': newKey() } })).status).toBe(404);
  });

  it('보낸 양식은 보낸 이의 주소로도 다시 받을 수 없고, 운영자만 받는다', async () => {
    const { tag } = await send();
    expect((await call('GET', `f/${tag}`)).status).toBe(404);
    const got = await call('GET', `f/${tag}`, { as: await door() });
    expect(got.body).toEqual(Buffer.from(photo));
    expect(got.head.get('content-disposition')).toBe('attachment; filename*=UTF-8\'\'%EC%A3%BC%EB%AC%B8%EC%84%9C.jpg');
    expect(got.head.get('content-security-policy')).toContain('sandbox');
  });

  it('운영자가 답과 그림을 올리면 보낸 이가 본다', async () => {
    await send();
    const as = await door();
    const tag = newTag('u');
    expect((await call('PUT', `f/${tag}`, { as, body: photo, head: { 'content-type': 'image/png', 'x-name': 'see.png' } })).status).toBe(200);
    expect((await call('POST', 'say', { as, body: { say: '됩니다. 55,000원입니다.', files: [{ tag, name: 'see.png', type: 'image/png', size: 6 }], link: { href: '/f/ab12#k', label: '눌러 보기' } } })).status).toBe(200);
    const { body } = await call('GET', '');
    expect(body.says.map(s => s.by)).toEqual(['guest', 'us']);
    expect(body.says[1]).toMatchObject({ say: '됩니다. 55,000원입니다.', link: { href: '/f/ab12#k', label: '눌러 보기' } });
    expect((await call('GET', `f/${tag}`)).body).toEqual(Buffer.from(photo));
    // 답을 알리는 문자에 신청 확인 화면의 주소를 적어야 해서, 운영자는 열쇠도 본다
    expect((await call('GET', '', { as })).body).toMatchObject({ contact: { to: '010-1234-5678' }, agreed: { text: AGREED }, key });
  });

  it('바깥으로 나가는 주소는 붙지 않는다', async () => {
    await send();
    const as = await door();
    for (const href of ['https://example.com', '//example.com', 'javascript:alert(1)', '/x"onclick']) {
      expect((await call('POST', 'say', { as, body: { say: href, link: { href, label: '눌러 보기' } } })).status).toBe(200);
      await new Promise(resolve => setTimeout(resolve, 3)); // 같은 때에 적으면 앞의 것을 덮는다
    }
    const { says } = (await call('GET', '')).body;
    expect(says).toHaveLength(5);
    expect(says.filter(s => s.link)).toEqual([]);
  });

  it('보낸 이가 이어서 말하면 운영자에게 알린다', async () => {
    await send();
    const bells = () => [...store.data.keys()].filter(n => n.startsWith('bell:')).length;
    expect(bells()).toBe(1);
    await new Promise(resolve => setTimeout(resolve, 3));
    expect((await call('POST', 'say', { body: { say: '만들어 주세요' } })).status).toBe(200);
    expect(bells()).toBe(2);
    expect((await call('GET', '')).body.says.at(-1)).toMatchObject({ by: 'guest', say: '만들어 주세요', files: [] });
    expect((await call('POST', 'say', { body: { say: '' } })).status).toBe(400);
    expect((await call('POST', 'say', { body: { say: '가', files: [{ tag: newTag('u'), name: 'a.jpg', type: 'image/jpeg', size: 1 }] } })).status).toBe(400);
  });

  it('없는 신청에는 말을 붙일 수 없다', async () => {
    expect((await call('POST', 'say', { body: { say: '저기요' } })).status).toBe(404);
  });

  it('보낸 이가 지우면 번호 하나만 남는다', async () => {
    const { body: { number } } = await send();
    await call('POST', 'say', { body: { say: '하나 더' } });
    expect((await call('DELETE', '', { as: await door() })).status).toBe(405);
    store.data.delete(await doorOf('d'.repeat(43)));
    expect((await call('DELETE', '')).status).toBe(200);
    expect([...store.data.values()].map(v => JSON.parse(v.value))).toEqual([{ what: 'gone', number }]);
    expect((await call('GET', '')).status).toBe(404);
    expect((await call('DELETE', '')).status).toBe(200);
    expect(store.data.size).toBe(1);
  });

  it('말이 너무 많으면 멈춘다', async () => {
    await send();
    const id = await idOf(key);
    for (let i = 0; i < 60; i++) {
      store.data.set(`say:${id}:2020-01-01T00:00:${i}-guest`, { value: '{"say":"가","files":[]}' });
    }
    expect((await call('POST', 'say', { body: { say: '하나 더' } })).status).toBe(429);
  });
});
