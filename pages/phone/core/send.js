// 파일을 공유창으로 보내거나 휴대폰에 저장하고, 글을 복사한다. 앱 안에서 열린 브라우저도 알아본다.

import { inApp } from '../../inapp.js';

export { appName, inApp, wayOut } from '../../inapp.js';

export function isIPhone(ua = navigator.userAgent, touch = navigator.maxTouchPoints) {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1); // 아이패드는 맥이라고 말한다
}

// 파일 이름에 못 쓰는 글자를 뺀다
export function fileName(text) {
  return text.normalize('NFC').replace(/[\\/:*?"<>|\p{C}]/gu, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '');
}

export function canShare(files) {
  try {
    return Boolean(navigator.share && navigator.canShare?.({ files }));
  }
  catch {
    return false;
  }
}

// ---- 보내기와 저장. 단추를 누른 그 자리에서 불러야 한다. 기다렸다 부르면 공유창이 열리지 않는다
// 돌려주는 값: 'sent' 공유창에서 보낼 곳을 고름(잘 갔는지는 모른다), 'kept' 공유창에서 저장할 곳을 고름,
// 'saved' 파일로 받음, 'closed' 공유창을 그냥 닫음, 'hold' 둘 다 안 되는 앱 안 브라우저
let opened = 0; // 공유창을 마지막으로 연 때

// 보내거나 받은 다음에 부를 일. 서류 도구만 core/count.js 로 횟수를 센다. 다른 쪽에서는 아무 일도 하지 않는다
let seen = () => {};
export const watch = fn => (seen = fn);
function tell(files, result) {
  try {
    seen(files, result);
  }
  catch {}
  return result;
}

async function share(files, done) {
  const before = opened;
  opened = Date.now();
  try {
    await navigator.share({ files });
    return done;
  }
  catch (error) {
    if (error.name === 'InvalidStateError') { // 앞에 연 공유창이 아직 끝나지 않았다
      const twice = opened - before < 1500;
      opened = before;
      return twice ? 'closed' : download(files); // 방금 두 번 누른 것이 아니면 공유창이 멈춘 것이다
    }
    return error.name === 'AbortError' ? 'closed' : download(files);
  }
}

function download(files) {
  if (inApp()) {
    return 'hold';
  }
  for (const file of files) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000); // 다 받기 전에 지우면 받아지지 않는다
  }
  return 'saved';
}

export async function send(files) {
  return tell(files, await (canShare(files) ? share(files, 'sent') : download(files)));
}

// 아이폰은 공유창에서 '이미지 저장' 이나 '파일에 저장' 을 골라야 사진과 파일 앱에 들어간다
export async function save(files) {
  return tell(files, await (isIPhone() && canShare(files) ? share(files, 'kept') : download(files)));
}

// ---- 글을 복사하고, 되었는지를 돌려준다. 새 방법이 막힌 앱 안 브라우저에서는 옛 방법으로 해 본다
// area 는 옛 방법에 쓸 글 칸이다. 숨겨 두면 되고, 끝내 복사하지 못했을 때만 글을 담은 채로 보인다
export async function copy(text, area) {
  try {
    await navigator.clipboard.writeText(text);
    area.hidden = true;
  }
  catch {
    area.hidden = false;
    area.value = text;
    area.select();
    area.setSelectionRange(0, text.length); // 아이폰은 select 만으로는 다 고르지 않는다
    area.hidden = document.execCommand('copy');
  }
  return area.hidden;
}
