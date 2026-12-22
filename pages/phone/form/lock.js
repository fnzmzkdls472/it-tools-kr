// 손님의 양식을 잠그고 연다(AES-256-GCM). 여는 열쇠는 손님에게 보내는 주소의 # 뒤에만 있어서 서버로 가지 않는다.
// 잠근 파일: 'TLF1' 네 글자(닫은 양식은 'TLF0'), 뒤가 온전한지 보는 값 8바이트, 한 번만 쓰는 값(iv) 12바이트, 잠근 정의
const [MARK, SHUT] = ['TLF1', 'TLF0'];

const latin = bytes => Array.from(bytes, b => String.fromCharCode(b)).join('');
const toBytes = text => Uint8Array.from(text, char => char.charCodeAt(0));
const random = size => crypto.getRandomValues(new Uint8Array(size));
const check = async bytes => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)).slice(0, 8);
const open = (key, use) => crypto.subtle.importKey('raw', toBytes(atob(key)), 'AES-GCM', false, [use]);

// 짐작할 수 없는 번호. 파일 이름이 되므로 소문자와 숫자만 쓴다
export const newId = () => Array.from(random(12), b => b.toString(16).padStart(2, '0')).join('');

// 새 열쇠 43글자. 주소에 기호가 있으면 메신저가 거기서 주소를 끊기도 해서, 글자와 숫자만 있는 것이 나올 때까지 뽑는다
export function newKey() {
  for (;;) {
    const key = btoa(latin(random(32))).replace('=', '');
    if (/^[A-Za-z0-9]+$/.test(key)) {
      return key;
    }
  }
}

// 손님에게 보내는 주소와, 그 주소에서 번호와 열쇠를 꺼내는 법. 없으면 ''. 메신저가 주소 뒤에 붙인 글자는 버린다
export const addressOf = (site, id, key) => `${site}/f/${id}#${key}`;
export function readAddress(url) {
  const { pathname, hash } = new URL(url);
  return { id: pathname.match(/^\/f\/([0-9a-z]+)/)?.[1] ?? '', key: hash.match(/^#([A-Za-z0-9]{43})/)?.[1] ?? '' };
}

// code 로 까닭을 가른다. message 는 그대로 보여 줘도 되는 말이다
const trouble = (code, message) => Object.assign(new Error(message), { code });

export async function lock(def, key) {
  const iv = random(12);
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await open(key, 'encrypt'), new TextEncoder().encode(JSON.stringify(def)));
  const rest = Uint8Array.from([...iv, ...new Uint8Array(body)]);
  return Uint8Array.from([...toBytes(MARK), ...await check(rest), ...rest]);
}

// 닫은 파일로 바꾼다. 지운 파일은 서버가 들고 있다가 길면 일주일 더 내줄 수 있어서, 지우지 않고 이것으로 덮어쓴다. 표시만 다르고 속은 그대로다
export const shut = bytes => Uint8Array.from([...toBytes(SHUT), ...bytes.slice(4)]);

// 닫은 파일도 연다. 손님에게 닫혔다고 알리는 것은 load 다. code: 'broken' 망가진 파일, 'key' 틀린 열쇠
export async function unlock(bytes, key) {
  const [mark, sum, rest] = [bytes.slice(0, 4), bytes.slice(4, 12), bytes.slice(12)];
  if (![MARK, SHUT].includes(latin(mark)) || latin(sum) !== latin(await check(rest))) {
    throw trouble('broken', '양식을 받다가 끊겼습니다. 인터넷이 잘 되는 곳에서 다시 열어 주세요.');
  }
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: rest.slice(0, 12) }, await open(key, 'decrypt'), rest.slice(12));
    return JSON.parse(new TextDecoder().decode(plain));
  }
  catch {
    throw trouble('key', '주소의 뒷부분이 빠졌거나 다릅니다. 보내 드린 주소를 처음부터 끝까지 그대로 눌러 주세요.');
  }
}

// 번호와 열쇠로 양식을 받아서 연다. code 는 위의 둘에 더해 'offline' 받지 못함, 'gone' 닫았거나 없는 양식
export async function load(id, key) {
  const answer = await fetch(`/s/f/${id}.bin`, { cache: 'no-cache' }).catch(() => null);
  if (!answer?.ok && answer?.status !== 404) {
    throw trouble('offline', '양식을 받지 못했습니다. 인터넷이 되는지 보시고 다시 열어 주세요.');
  }
  const bytes = new Uint8Array(await answer.arrayBuffer().catch(() => new ArrayBuffer(0))); // 받는 도중에 끊기면 망가진 파일로 알린다
  if (!answer.ok || latin(bytes.slice(0, 4)) === SHUT) {
    throw trouble('gone', '이 주소의 양식이 없습니다. 주소가 맞는지 보시고, 맞으면 양식을 만들어 드린 곳에 물어봐 주세요.');
  }
  return unlock(bytes, key);
}
