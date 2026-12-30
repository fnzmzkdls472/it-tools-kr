// 파는 파일을 잠그고 연다(AES-256-GCM). 저장소는 누구나 볼 수 있어서 파일을 그대로 둘 수 없다.
// 사신 분께 드리는 주소는 하나다: /get/<열쇠 43글자>. 잠근 파일의 이름(번호)은 그 열쇠에서 만든다. 번호만 보고는 열쇠를 알 수 없다.
// 손님의 양식(/f/번호#열쇠)과 달리 열쇠를 # 뒤에 두지 않는다. 우리가 만든 파일이라 우리 서버가 열쇠를 알아도 되고, 주소가 덜 잘린다.
const MARK = 'TLG1'; // 잠근 파일: 이 네 글자, 한 번만 쓰는 값(iv) 12바이트, 잠근 것
const HEAD = MARK.length;

const sha = async text => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
const open = (key, use) => crypto.subtle.importKey('raw', Uint8Array.from(atob(key), char => char.charCodeAt(0)), 'AES-GCM', false, [use]);

export const linkOf = (site, key) => `${site}/get/${key}`;
export const keyIn = path => path.match(/^\/get\/([A-Za-z0-9]{43})/)?.[1] ?? ''; // 메신저가 뒤에 붙인 글자는 버린다

// n 이 0 이면 안내(이름, 파일 목록, 고친 것), 1부터는 파일
export async function idOf(key, n) {
  return Array.from((await sha(`${key}/${n}`)).slice(0, 16), b => b.toString(16).padStart(2, '0')).join('');
}

export async function seal(bytes, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await open(key, 'encrypt'), bytes);
  return Uint8Array.from([...Array.from(MARK, char => char.charCodeAt(0)), ...iv, ...new Uint8Array(body)]);
}

// 받다가 끊긴 파일이나 다른 열쇠로 잠근 파일이면 던진다
export async function unseal(bytes, key) {
  if (String.fromCharCode(...bytes.slice(0, HEAD)) !== MARK) {
    throw new Error('잠근 파일이 아님');
  }
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(HEAD, HEAD + 12) }, await open(key, 'decrypt'), bytes.slice(HEAD + 12)));
}

export const hasPay = ({ files }) => files.some(({ name }) => name.includes('알바급여')); // 급여 엑셀을 산 주소인지. 휴대폰 급여대장도 함께 쓴다

// 번호로 받아서 연다. code: 'offline' 받지 못했거나 받다가 끊김, 'gone' 그런 파일이 없음
export async function load(key, n) {
  const trouble = code => Object.assign(new Error(code), { code });
  const answer = await fetch(`/s/f/${await idOf(key, n)}.bin`, { cache: 'no-cache' }).catch(() => null);
  if (answer?.status === 404) {
    throw trouble('gone');
  }
  if (!answer?.ok) {
    throw trouble('offline');
  }
  try {
    return await unseal(new Uint8Array(await answer.arrayBuffer()), key);
  }
  catch {
    throw trouble('offline');
  }
}

export const infoOf = async key => JSON.parse(new TextDecoder().decode(await load(key, 0))); // 안내
