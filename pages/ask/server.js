// 맞춤 제작 신청을 받는 곳. functions/api/ask/[[path]].js 가 부르고, Cloudflare 에서 돈다.
//
// 저장하는 곳(KV)에 두는 것. 모두 저장할 때 기한을 함께 적어서, 아무도 손대지 않아도 저절로 지워진다.
//   ask:<번호>            신청 하나(무엇으로, 답 받을 곳, 동의한 글의 날, 열쇠)
//   say:<번호>:<때>-<누구>  주고받은 말 하나. 누구는 guest(보낸 이)나 us(저희)
//   file:<번호>:<이름표>    사진이나 파일. 이름표가 g 로 시작하면 보낸 이의 것, u 로 시작하면 저희 것
//   bell:<번호>:<때>       운영자에게 메일로 알릴 것. bell.js 가 알리고 지운다
//   door:<섞은 열쇠>        신청 하나만 여는 열쇠. 알림 메일에 든 것은 운영자의 것이고, desk 가 붙은 것은 그 일을 맡은 AI 대화의 것이다
//   open:<번호>           운영자가 보고 AI 도구에 넣어도 된다고 한 신청. 본 파일(seen)과 가린 파일(hidden)의 이름표가 있다
//   gone:<번호>           보낸 이가 지운 신청의 번호. 이미 읽어 간 것도 지우라고 알린다
// <번호>는 보낸 이의 열쇠를 섞은 값이다. 번호만 보고는 열쇠를 알 수 없다.
//
// 누가 무엇을 할 수 있나:
//   guest(x-key)   자기 신청을 보내고, 주고받은 말을 보고, 저희가 올린 파일을 받고, 모두 지운다. 보낸 양식은 다시 내려받지 못한다
//   owner(x-door)  운영자. 신청 하나를 다 보고, 사진에 남은 손님 정보를 가리고, AI 도구에 넣어도 되는지 정한다
//   desk(x-desk)   AI 도구. 운영자가 보고 넘긴 것만 읽고 답을 적는다. 답 받을 번호나 메일 주소는 보지 못한다.
//                  한 분의 일을 맡은 대화에는 그 신청 하나만 여는 열쇠(x-door)를 준다. 한 분의 파일에 이상한 것이 있어도 다른 신청에는 닿지 못한다
import { AGREED, DAYS, FILE_DAYS, MAX_FILES, MAX_SAY, MAX_SIZE, WANTS, contactOf, fits, isDoor, isKey, newDoor, numberOf, veil } from './rules.js';

// AI 도구가 쓰는 열쇠를 섞은 값. 열쇠는 저장소에 두지 않는다. 잃어버리면 새로 만들어 이 값만 바꾼다
export const DESK = '33c26e38b38f0ad6c7884b3aba46775bb63e4297e93ec02b37d9d79f46199929';

const DAY = 86400;
const KEEP = { expirationTtl: DAYS * DAY };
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

// 신청 하나를 열 수 있는 열쇠를 만든다. 알림 메일(bell.js)과 desk 가 쓴다
export async function makeDoor(store, id, days) {
  const door = newDoor();
  await store.put(await doorOf(door), JSON.stringify({ id }), { expirationTtl: days * DAY });
  return door;
}

// 신청 하나의 일만 맡는 AI 대화의 열쇠
async function makePass(store, id) {
  const pass = newDoor();
  await store.put(await doorOf(pass), JSON.stringify({ id, desk: true }), KEEP);
  return pass;
}

async function whoIs(request, store, desk) {
  const [key, door, tool] = ['x-key', 'x-door', 'x-desk'].map(name => request.headers.get(name));
  if (tool) {
    if (!isDoor(tool) || await mix(`desk:${tool}`) !== desk) {
      return null;
    }
    const id = request.headers.get('x-ask');
    const open = /^[0-9a-f]{32}$/.test(id ?? '') && await store.get(`open:${id}`, 'json');
    return open ? { side: 'desk', id, open } : { side: 'list' };
  }
  if (door) {
    const one = isDoor(door) && await store.get(await doorOf(door), 'json');
    if (!one?.desk) {
      return one ? { side: 'owner', id: one.id } : null;
    }
    const open = await store.get(`open:${one.id}`, 'json');
    return open ? { side: 'desk', id: one.id, open, pass: true } : { side: 'list', pass: true };
  }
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
  const tag = side === 'guest' ? /^g[a-z2-7]{9}$/ : /^u[a-z2-7]{9}$/;
  if (!Array.isArray(list ?? []) || (list?.length ?? 0) > MAX_FILES) {
    return null;
  }
  const files = (list ?? []).map(f => ({ tag: String(f?.tag), name: String(f?.name ?? '').slice(0, 100), type: String(f?.type ?? '').slice(0, 100), size: Number(f?.size) }));
  return files.every(f => tag.test(f.tag) && fits(f)) ? files : null;
}

async function putFile(request, store, { side, id }, tag) {
  if (!new RegExp(`^${side === 'desk' ? 'u' : 'g'}[a-z2-7]{9}$`).test(tag)) {
    return no(400, 'tag');
  }
  const place = `file:${id}:${tag}`;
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
  const now = Math.floor(Date.now() / 1000);
  let until = now + (side === 'guest' ? FILE_DAYS : DAYS) * DAY;
  if (side === 'owner') { // 가린 사진이 먼저 것을 대신한다. 지워지는 날은 그대로다
    const { value, metadata } = await store.getWithMetadata(place, 'stream');
    await value?.cancel?.();
    if (!metadata) {
      return no(404, 'none');
    }
    until = Math.max(metadata.until, now + 3600);
  }
  else if (side === 'guest' && (await store.get(`open:${id}`, 'json'))?.seen.includes(tag)) {
    return no(409, 'seen'); // 운영자가 이미 보고 넘긴 파일은 바꾸지 못한다. 새로 보낸 것은 새로 본다
  }
  await store.put(place, request.body, { expiration: until, metadata: { type, name, size, until, ...(side === 'owner' ? { hidden: true } : {}) } });
  return json(200, { ok: true });
}

async function getFile(store, { side, id, open }, tag) {
  if (side === 'guest' ? !tag.startsWith('u') : side === 'desk' && !open.seen.includes(tag)) {
    return no(404, 'none');
  }
  const { value, metadata } = await store.getWithMetadata(`file:${id}:${tag}`, 'stream');
  if (!value) {
    return no(404, 'none');
  }
  if (side === 'desk' && open.hidden.includes(tag) && !metadata.hidden) {
    return no(425, 'later'); // 가린 사진이 아직 이곳까지 퍼지지 않았다. 가리기 전의 것은 주지 않는다
  }
  return new Response(value, { headers: { ...HEAD, 'Content-Type': metadata.type, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(metadata.name)}`, 'Content-Security-Policy': 'sandbox; default-src \'none\'' } });
}

// 가지고 있으면 안 되는 것(주민등록번호 등)이 든 파일은 운영자가 바로 지운다
async function dropFile(store, { id }, tag) {
  await store.delete(`file:${id}:${tag}`);
  return json(200, { ok: true });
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
  if (!files || (!files.length && !say) || say.length > MAX_SAY * (side === 'guest' ? 1 : 2)) {
    return no(400, 'body');
  }
  const { keys } = await store.list({ prefix: `say:${id}:`, limit: MAX_SAYS });
  if (keys.length >= MAX_SAYS) {
    return no(429, 'many');
  }
  // 저희 글에는 누를 곳을 하나 붙일 수 있다. 이 사이트 안의 주소만 된다
  const link = side !== 'guest' && /^\/(?!\/)[\w#./-]*$/.test(body.link?.href ?? '') ? { link: { href: body.link.href, label: String(body.link.label ?? '').slice(0, 40) } } : {};
  const at = new Date().toISOString();
  await store.put(`say:${id}:${at}-${side === 'guest' ? 'guest' : 'us'}`, JSON.stringify({ say, files, ...link }), KEEP);
  if (side === 'guest') {
    // 보낸 이가 이어서 말하면 신청의 기한을 그날부터 다시 센다. 저희가 말할 때는 하지 않는다. 막 지운 신청이 되살아날 수 있다
    await store.put(`ask:${id}`, JSON.stringify(ask), { ...KEEP, metadata: { number: ask.number, at: ask.at } });
    await ring(store, id, at, { what: 'say', number: ask.number, files: files.length });
  }
  return json(200, { at });
}

async function read(store, { side, id, open }) {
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
  const more = { contact: { by: contact.by, to: veil(contact) } };
  const { keys: files } = side === 'guest' ? { keys: [] } : await store.list({ prefix: `file:${id}:g` });
  const tags = list => list.map(f => f.name.split(':').at(-1));
  // 엑셀을 가리면 파일 이름에 든 이름도 바뀐다. 가린 것은 바뀐 이름으로 준다
  const renamed = new Map(files.filter(f => f.metadata?.hidden).map(f => [tags([f])[0], f.metadata.name]));
  says.forEach(s => s.files?.forEach(f => Object.assign(f, { name: renamed.get(f.tag) ?? f.name })));
  if (side === 'owner') { // 답을 알리는 문자에 신청 확인 화면의 주소를 적어야 해서 열쇠도 본다
    Object.assign(more, { contact, agreed, key, left: tags(files), hidden: tags(files.filter(f => f.metadata?.hidden)), open: await store.get(`open:${id}`, 'json') });
  }
  if (side === 'desk') {
    Object.assign(more, { agreed, open });
  }
  return json(200, { number, at, want, ...more, says: says.filter(s => s.files) });
}

// 운영자가 다 보았다. 본 파일과 가린 파일의 이름표를 적어 두면, desk 는 그것만 읽을 수 있다
async function release(request, store, { id }) {
  const ask = await store.get(`ask:${id}`, 'json');
  const body = await bodyOf(request);
  const tags = ['seen', 'hidden'].map(k => Array.isArray(body?.[k]) && body[k].every(t => /^g[a-z2-7]{9}$/.test(t)) ? body[k].slice(0, 300) : null);
  if (!ask || tags.includes(null)) {
    return no(ask ? 400 : 404, ask ? 'body' : 'none');
  }
  const at = new Date().toISOString();
  await store.put(`open:${id}`, JSON.stringify({ number: ask.number, at, seen: tags[0], hidden: tags[1] }), { ...KEEP, metadata: { number: ask.number, at } });
  return json(200, { at });
}

// 넘겨받은 신청과, 보낸 이가 지운 신청의 목록
async function listAll(store) {
  const [open, gone] = await Promise.all(['open:', 'gone:'].map(prefix => store.list({ prefix })));
  return json(200, { open: open.keys.map(({ name, metadata }) => ({ id: name.slice(5), ...metadata })), gone: gone.keys.map(({ name, metadata }) => ({ id: name.slice(5), ...metadata })) });
}

// 보낸 이가 지우거나, 일이 끝나고 기한이 되어 desk 가 지운다
async function erase(store, { side, id }) {
  const ask = await store.get(`ask:${id}`, 'json');
  const names = [`ask:${id}`, `open:${id}`];
  for (const prefix of [`file:${id}:`, `say:${id}:`, ...(ask ? [`bell:${id}:`] : [])]) { // 두 번 지워도, 지웠다고 알리는 것은 남는다
    const { keys } = await store.list({ prefix });
    names.push(...keys.map(k => k.name));
  }
  await Promise.all(names.map(name => store.delete(name)));
  if (ask && side === 'guest') { // 이미 읽어 간 것이 있으면 그것도 지워야 한다. 번호만 남겨 알린다
    const at = new Date().toISOString();
    await store.put(`gone:${id}`, '1', { ...KEEP, metadata: { number: ask.number, at } });
    await ring(store, id, at, { what: 'gone', number: ask.number });
  }
  return json(200, { ok: true });
}

export async function serve(request, store, path = [], desk = DESK) {
  if (!store) {
    return no(503, 'closed');
  }
  // 다른 사이트의 화면에서 보낸 것은 받지 않는다. 'null' 은 주소를 알리지 않게 한 우리 화면(/ask)에서 올 수 있다.
  // 다른 사이트에서는 x-key 를 붙일 수 없어서(브라우저가 먼저 물어보는데 여기서는 답하지 않는다) 받아도 괜찮다
  const origin = request.headers.get('origin');
  if (origin && origin !== 'null' && origin !== new URL(request.url).origin) {
    return no(403, 'origin');
  }
  const who = await whoIs(request, store, desk);
  if (!who) {
    return no(401, 'key');
  }
  const [what, tag, ...rest] = path;
  const at = `${request.method} ${what ?? ''}`;
  const { side } = who;
  if (rest.length) {
    return no(404, 'path');
  }
  if (side === 'list') { // 신청을 고르지 않았거나, 고른 것이 아직 넘어오지 않았다
    return at === 'GET list' && !who.pass ? listAll(store) : no(403, 'later');
  }
  if (what === 'f' && tag) {
    switch (at) {
      case 'PUT f': return putFile(request, store, who, tag);
      case 'GET f': return getFile(store, who, tag);
      case 'DELETE f': return side === 'owner' ? dropFile(store, who, tag) : no(405, 'method');
      default: return no(405, 'method');
    }
  }
  if (tag) {
    return no(404, 'path');
  }
  switch (at) {
    case 'GET ': return read(store, who);
    case 'POST ': return newAsk(request, store, who);
    case 'POST say': return newSay(request, store, who);
    case 'POST open': return side === 'owner' ? release(request, store, who) : no(405, 'method');
    case 'POST pass': return side === 'desk' && !who.pass ? json(200, { pass: await makePass(store, who.id) }) : no(405, 'method');
    case 'POST door': return side === 'desk' ? json(200, { door: await makeDoor(store, who.id, 3) }) : no(405, 'method');
    case 'DELETE ': return side === 'owner' ? no(405, 'method') : erase(store, who);
    default: return no(404, 'path');
  }
}
