// 맞춤 제작 신청 칸의 규칙. 화면(form.js, thread.js)과 받는 곳(server.js)이 같은 것을 본다.
// 두는 날 수. 저장할 때 기한을 함께 적어 두어서 저절로 지워진다. 처리방침 5번, 6번과 같아야 한다
export const DAYS = 60; // 주고받은 글과 답
export const FILE_DAYS = 30; // 보내신 사진과 파일
export const AGREED = '2026-12-23'; // 동의를 받는 글(ask.mjs 의 ABROAD)을 바꾼 날. 글을 바꾸면 이 날도 바꾼다
export const MAX_FILES = 5; // 한 번에 보내는 수
export const MAX_SIZE = 8 * 1024 * 1024; // 하나의 크기
export const MAX_SAY = 2000; // 글자 수
export const HANDED = 'too-liz.say'; // 다른 쪽에서 넘겨준, 하고 싶은 말에 미리 적어 둘 글(sessionStorage)
export const ACCEPT = 'image/*,.pdf,.xlsx,.xls,.xlsm,.csv,.hwp,.hwpx,.doc,.docx';

export const WANTS = { phone: '휴대폰 서류', excel: '엑셀', both: '둘 다', any: '보고 정해 주세요' };

const NAMES = /\.(?:pdf|xlsx|xls|xlsm|csv|hwp|hwpx|docx?|jpe?g|png|webp|heic|heif)$/i;
const PHOTO = /^image\/(?:jpeg|png|webp|heic|heif|gif|bmp)$/;

// 받는 파일인가. 휴대폰마다 한글 파일의 종류를 다르게 말하거나 비워 두어서 이름 끝으로도 본다
export function fits({ name = '', type = '', size = 0 }) {
  return size > 0 && size <= MAX_SIZE && (PHOTO.test(type) || NAMES.test(name));
}

export const isPhoto = type => PHOTO.test(type);

// 답 받을 곳. 휴대폰 번호면 문자로, 메일 주소면 메일로 알려 드린다. 둘 다 아니면 null
export function contactOf(text) {
  const flat = String(text ?? '').normalize('NFKC').trim();
  const digits = flat.replace(/^\+82[\s.-]*0?/, '0').replace(/[\s().-]/g, '');
  const m = digits.match(/^(010)(\d{4})(\d{4})$/) ?? digits.match(/^(01[16-9])(\d{3,4})(\d{4})$/); // 010 은 언제나 열한 자리다. 한 자리를 빠뜨리면 답을 드릴 수 없다
  if (m) {
    return { by: 'phone', to: m.slice(1).join('-') };
  }
  return /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i.test(flat) && flat.length <= 100 ? { by: 'mail', to: flat } : null;
}

// 신청 확인 화면에 보이는 모양. 주소를 다른 사람이 보아도 번호가 다 드러나지 않게 가린다
export function veil({ by, to }) {
  return by === 'phone' ? to.replace(/-\d+-/, '-****-') : to.replace(/^([^@]{1,2})[^@]*/, '$1***');
}

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 헷갈리는 I, O, 0, 1 은 뺀다

// 불러 드리기 쉬운 신청 번호: 한국 날짜 네 자리와 글자 넷. 비밀이 아니다
export function numberOf(id, at) {
  const day = new Date(new Date(at).getTime() + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '');
  return `${day}-${[0, 2, 4, 6].map(i => LETTERS[Number.parseInt(id.slice(i, i + 2), 16) % 32]).join('')}`;
}

// 보낸 이가 가지는 열쇠(128비트). 신청 확인 화면 주소의 # 뒤에 붙는다
export function newKey() {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}
export const isKey = key => /^[\w-]{22}$/.test(key ?? '');

// 운영자가 신청 하나를 열어 보는 열쇠(256비트). 알림 메일에 든 주소(/desk)의 # 뒤에 붙는다
export function newDoor() {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}
export const isDoor = key => /^[\w-]{43}$/.test(key ?? '');

// 파일 이름표. 보낸 이의 것은 g, 저희 것은 u 로 시작한다
export function newTag(side = 'g') {
  return side + Array.from(crypto.getRandomValues(new Uint8Array(9)), n => 'abcdefghijklmnopqrstuvwxyz234567'[n % 32]).join('');
}
