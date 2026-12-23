// 맞춤 제작 신청을 받는 곳. functions/api/ask/[[path]].js 가 부르고, Cloudflare 에서 돈다.
//
// 저장하는 곳(KV)에 두는 것. 모두 저장할 때 기한(DAYS)을 함께 적어서, 아무도 손대지 않아도 저절로 지워진다.
//   ask:<번호>            신청 하나(무엇으로, 답 받을 곳, 동의한 글의 날, 열쇠. 열쇠는 답을 알릴 때 신청 확인 화면의 주소를 적는 데 쓴다)
//   say:<번호>:<때>-<누구>  주고받은 말 하나. 누구는 guest(보낸 이)나 us(저희)
//   file:<번호>:<이름표>    사진이나 파일. 이름표가 g 로 시작하면 보낸 이의 것, u 로 시작하면 저희 것
//   bell:<번호>:<때>       운영자에게 알릴 것. 알리고 나면 지운다
//   gone:<번호>           보낸 이가 지운 신청의 번호. 이미 읽어 간 것도 지우라고 운영자에게 알린다
//   door:<섞은 열쇠>        운영자가 잠깐 쓰는 열쇠. Cloudflare 계정에 들어갈 수 있는 사람만 만들 수 있고 몇 분 뒤 없어진다
// <번호>는 보낸 이가 가진 열쇠를 섞은 값이다. 번호만 보고는 열쇠를 알 수 없다.
//
// 보낸 이(x-key)가 할 수 있는 것: 자기 신청을 보내고, 주고받은 말을 보고, 저희가 올린 파일을 받고, 모두 지우는 것.
// 보낸 양식을 다시 내려받는 것은 운영자(x-door)만 한다.
import { AGREED, DAYS, MAX_FILES, MAX_SAY, MAX_SIZE, WANTS, contactOf, fits, isKey, numberOf, veil } from './rules.js';

const KEEP = { expirationTtl: DAYS * 86400 };
const MAX_SAYS = 60; // 한 신청에서 주고받는 말의 수

const HEAD = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...HEAD, 'Content-Type': 'application/json; charset=utf-8' } });
const no = (status, why) => json(status, { why });

async function mix(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}
export const idOf = async key => (await mix(`ask:${key}`)).slice(0, 32);
export const doorOf = async key => `door:${await mix(`door:${key}`)}`;

// 누가 왔는지. 보낸 이는 열쇠에서 번호가 나오고, 운영자는 문에 적힌 번호 하나에만 들어간다
async function whoIs(request, store) {
  const door = request.headers.get('x-door');
  if (door) {
    const open = /^[\w-]{43}$/.test(door) && await store.get(await doorOf(door), 'json');
    return open ? { side: 'us', id: open.id } : null;
  }
  const key = request.headers.get('x-key');
  return isKey(key) ? { side: 'guest', id: await idOf(key), key } : null;
}

async function bodyOf(request) {
  const text = await request.text();
  if (text.length > 20000) {
    return null;
  }
  try {
    const body = JSON.parse(text);
    return body && typeof body === 'object' ? body : null;
  }
  catch {
    return null;
  }
}

// 함께 보낸 파일의 목록. 맞지 않는 것이 하나라도 있으면 null
function filesOf(list, side) {
  const tag = side === 'us' ? /^u[a-z2-7]{9}$/ : /^g[a-z2-7]{9}$/;
  if (!Array.isArray(list ?? []) || (list?.length ?? 0) > MAX_FILES) {
    return null;
  }
  const files = (list ?? []).map(f => ({ tag: String(f?.tag), name: String(f?.name ?? '').slice(0, 100), type: String(f?.type ?? '').slice(0, 100), size: Number(f?.size) }));
  return files.every(f => tag.test(f.tag) && fits(f)) ? files : null;
}

async function putFile(request, store, { side, id }, tag) {
  if (!new RegExp(`^${side === 'us' ? 'u' : 'g'}[a-z2-7]{9}$`).test(tag)) {
    return no(400, 'tag');
  }
  const size = Number(request.headers.get('content-length'));
  let name = '';
  try {
    name = decodeURIComponent(request.headers.get('x-name') ?? '').slice(0, 100);
  }
  catch {
    return no(400, 'name');
  }
  const type = (request.headers.get('content-type') ?? '').slice(0, 100);
  if (!request.body || !size) {
    return no(411, 'size');
  }
  if (!fits({ name, type, size })) {
    return no(size > MAX_SIZE ? 413 : 415, 'file');
  }
  await store.put(`file:${id}:${tag}`, request.body, { ...KEEP, metadata: { type, name, size } });
  return json(200, { ok: true });
}

async function getFile(store, { side, id }, tag) {
  if (side !== 'us' && !tag.startsWith('u')) {
    return no(404, 'none');
  }
  const { value, metadata } = await store.getWithMetadata(`file:${id}:${tag}`, 'stream');
  if (!value) {
    return no(404, 'none');
  }
  return new Response(value, { headers: { ...HEAD, 'Content-Type': metadata.type, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(metadata.name)}`, 'Content-Security-Policy': 'sandbox; default-src \'none\'' } });
}

const ring = (store, id, at, data) => store.put(`bell:${id}:${at}`, JSON.stringify(data), KEEP);

async function newAsk(request, store, { side, id, key }) {
  const body = side === 'guest' && await bodyOf(request);
  if (!body) {
    return no(400, 'body');
  }
  const contact = contactOf(body.to);
  const files = filesOf(body.files, 'guest');
  const say = String(body.say ?? '').trim();
  if (!contact) {
    return no(400, 'to');
  }
  if (!files || (!files.length && !say)) {
    return no(400, 'files');
  }
  if (say.length > MAX_SAY) {
    return no(400, 'say');
  }
  if (body.agreed !== AGREED) {
    return no(400, 'agreed');
  }
  // 답이 오다가 끊겨서 다시 보낸 것이면 두 번 적지 않는다
  const sent = await store.get(`ask:${id}`, 'json');
  if (sent) {
    return json(200, { number: sent.number, at: sent.at });
  }
  const at = new Date().toISOString();
  const number = numberOf(id, at);
  const want = Object.hasOwn(WANTS, body.want) ? body.want : 'any';
  await store.put(`say:${id}:${at}-guest`, JSON.stringify({ say, files }), KEEP);
  await store.put(`ask:${id}`, JSON.stringify({ number, at, want, contact, agreed: { text: AGREED, at }, key }), { ...KEEP, metadata: { number, at } });
  await ring(store, id, at, { what: 'ask', number, want, files: files.length });
  return json(200, { number, at });
}

async function newSay(request, store, { side, id }) {
  const ask = await store.get(`ask:${id}`, 'json');
  if (!ask) {
    return no(404, 'none');
  }
  const body = await bodyOf(request);
  const files = body && filesOf(body.files, side);
  const say = String(body?.say ?? '').trim();
  if (!files || (!files.length && !say) || say.length > MAX_SAY * (side === 'us' ? 2 : 1)) {
    return no(400, 'body');
  }
  const { keys } = await store.list({ prefix: `say:${id}:`, limit: MAX_SAYS });
  if (keys.length >= MAX_SAYS) {
    return no(429, 'many');
  }
  // 저희 글에는 누를 곳을 하나 붙일 수 있다. 이 사이트 안의 주소만 된다
  const link = side === 'us' && /^\/(?!\/)[\w#./-]*$/.test(body.link?.href ?? '') ? { link: { href: body.link.href, label: String(body.link.label ?? '').slice(0, 40) } } : {};
  const at = new Date().toISOString();
  await store.put(`say:${id}:${at}-${side}`, JSON.stringify({ say, files, ...link }), KEEP);
  if (side === 'guest') {
    await ring(store, id, at, { what: 'say', number: ask.number, files: files.length });
  }
  return json(200, { at });
}

async function read(store, { side, id }) {
  const ask = await store.get(`ask:${id}`, 'json');
  if (!ask) {
    return no(404, 'none');
  }
  const { keys } = await store.list({ prefix: `say:${id}:`, limit: MAX_SAYS });
  const says = await Promise.all(keys.map(async ({ name }) => {
    const [, at, by] = name.slice(`say:${id}:`.length).match(/^(.+)-(guest|us)$/);
    return { at, by, ...await store.get(name, 'json') };
  }));
  const { number, at, want, contact, agreed, key } = ask;
  const more = side === 'us' ? { contact, agreed, key } : { contact: { by: contact.by, to: veil(contact) } };
  return json(200, { number, at, want, ...more, says: says.filter(s => s.files) });
}

async function erase(store, { id }) {
  const ask = await store.get(`ask:${id}`, 'json');
  const names = [];
  for (const prefix of [`file:${id}:`, `say:${id}:`, `bell:${id}:`]) {
    const { keys } = await store.list({ prefix });
    names.push(...keys.map(k => k.name));
  }
  await Promise.all(names.map(name => store.delete(name)));
  await store.delete(`ask:${id}`);
  if (ask) { // 이미 읽어 간 것이 있으면 그것도 지워야 한다. 번호만 남겨 알린다
    await store.put(`gone:${id}`, JSON.stringify({ what: 'gone', number: ask.number }), KEEP);
  }
  return json(200, { ok: true });
}

export async function serve(request, store, path = []) {
  if (!store) {
    return no(503, 'closed');
  }
  // 다른 사이트의 화면에서 보낸 것은 받지 않는다. 'null' 은 주소를 알리지 않게 한 우리 화면(/ask)에서 올 수 있다.
  // 다른 사이트에서는 x-key 를 붙일 수 없어서(브라우저가 먼저 물어보는데 여기서는 답하지 않는다) 받아도 괜찮다
  const origin = request.headers.get('origin');
  if (origin && origin !== 'null' && origin !== new URL(request.url).origin) {
    return no(403, 'origin');
  }
  const who = await whoIs(request, store);
  if (!who) {
    return no(401, 'key');
  }
  const [what, tag, ...rest] = path;
  const at = `${request.method} ${what ?? ''}`;
  if (rest.length) {
    return no(404, 'path');
  }
  if (what === 'f' && tag) {
    return at === 'PUT f' ? putFile(request, store, who, tag) : at === 'GET f' ? getFile(store, who, tag) : no(405, 'method');
  }
  if (tag) {
    return no(404, 'path');
  }
  switch (at) {
    case 'GET ': return read(store, who);
    case 'POST ': return newAsk(request, store, who);
    case 'POST say': return newSay(request, store, who);
    case 'DELETE ': return who.side === 'guest' ? erase(store, who) : no(405, 'method');
    default: return no(404, 'path');
  }
}
