// 신청 칸, 신청 확인 화면, 운영자 화면이 함께 쓰는 보내기. 받는 곳은 server.js 이다.
// key 는 보낸 이의 열쇠이다. 운영자 화면은 열쇠 대신 머리글 { 'x-door': … } 을 준다
const HOME = '/api/ask';
const WAIT = 90_000; // 큰 파일을 느린 인터넷으로 보낼 때까지 기다리는 시간
const TRIES = [0, 1200, 4000]; // 끊기면 잠깐 쉬었다가 다시 보낸다

export class Refused extends Error {
  constructor(status, why) {
    super(why);
    Object.assign(this, { status, why });
  }
}

const rest = ms => new Promise(resolve => setTimeout(resolve, ms));

// 받는 곳에서 안 된다고 하면(4xx) 다시 보내도 같으므로 바로 알린다. 끊기거나 고장이면 세 번까지 해 본다
async function ask(method, path, key, { body, headers = {}, tries = TRIES } = {}) {
  let last;
  for (const ms of tries) {
    await rest(ms);
    const stop = new AbortController();
    const clock = setTimeout(() => stop.abort(), WAIT);
    try {
      const answer = await fetch(`${HOME}${path}`, { method, body, headers: { ...(typeof key === 'string' ? { 'x-key': key } : key), ...headers }, signal: stop.signal, cache: 'no-store', credentials: 'omit' });
      if (answer.ok) {
        return answer;
      }
      const { why } = await answer.json().catch(() => ({}));
      last = new Refused(answer.status, why);
      if (answer.status < 500) {
        throw last;
      }
    }
    catch (error) {
      if (error === last) {
        throw error;
      }
      last = error;
    }
    finally {
      clearTimeout(clock);
    }
  }
  throw last;
}

// 파일 하나. 보낸 것은 sent 로 적어 두어서, 다시 누를 때 또 보내지 않는다
export async function sendFile(key, item) {
  if (item.sent !== key) {
    await ask('PUT', `/f/${item.tag}`, key, { body: item.blob, headers: { 'content-type': item.type || 'application/octet-stream', 'x-name': encodeURIComponent(item.name) } });
    item.sent = key;
  }
}

const card = ({ tag, name, type, blob }) => ({ tag, name, type, size: blob.size });
const post = (path, key, body, tries) => ask('POST', path, key, { body: JSON.stringify(body), headers: { 'content-type': 'application/json' }, tries }).then(a => a.json());

export const sendAsk = (key, { files, ...body }) => post('', key, { ...body, files: files.map(card) });
// 이어서 하는 말은 끊겼을 때 다시 보내지 않는다. 두 번 적힐 수 있어서, 화면이 다시 읽어 보고 정한다
export const sendSay = (key, { files, say }) => post('/say', key, { say, files: files.map(card) }, [0]);
export const readAsk = key => ask('GET', '', key).then(a => a.json());
export const readFile = (key, tag) => ask('GET', `/f/${tag}`, key).then(a => a.blob());
export const eraseAsk = key => ask('DELETE', '', key);
// 운영자 화면에서만 쓴다
export const dropFile = (key, tag) => ask('DELETE', `/f/${tag}`, key);
export const release = (key, body) => post('/open', key, body);

// ---- 이 휴대폰에서 보낸 신청. 신청 확인 화면으로 다시 갈 수 있게 열쇠와 번호만 적어 둔다
const BOOK = 'too-liz.ask';

export function sentBefore() {
  try {
    const list = JSON.parse(localStorage.getItem(BOOK));
    return Array.isArray(list) ? list.filter(a => a?.key && a?.number) : [];
  }
  catch {
    return [];
  }
}
function write(list) {
  try {
    localStorage.setItem(BOOK, JSON.stringify(list.slice(0, 10)));
  }
  catch {} // 적어 두지 못해도 보낸 것은 그대로다. 주소는 화면에 보인다
}
export const remember = one => write([one, ...sentBefore().filter(a => a.key !== one.key)]);
export const forget = key => write(sentBefore().filter(a => a.key !== key));
