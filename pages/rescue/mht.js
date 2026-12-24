// 웹 화면을 한 파일로 저장한 것(MHTML). 엑셀의 "단일 파일 웹 페이지"도 이것이고, 이름은 흔히 .xls 다
import { read } from './letters.js';

const latin = bytes => Array.from({ length: Math.ceil(bytes.length / 8192) }, (_, i) => String.fromCharCode(...bytes.subarray(i * 8192, (i + 1) * 8192))).join('');
const back = text => Uint8Array.from(text, x => x.charCodeAt(0));

function open(body, how) {
  if (/base64/i.test(how)) {
    return back(globalThis.atob(body.replace(/[^\w+/=]/g, '')));
  }
  return back(/quoted-printable/i.test(how) ? body.replace(/=[\t ]*\r*\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16))) : body);
}

// 그 안의 웹 화면들을 차례로 준다: [글, …]
export function pagesOf(bytes) {
  const text = latin(bytes);
  const mark = /boundary\s*=\s*"?([^"\r\n;]+)"?/i.exec(text.slice(0, 20000))?.[1];
  const list = mark ? text.split(`--${mark}`) : [text];
  return list.flatMap((part) => {
    const gap = /\r?\n\r?\n/.exec(part);
    const head = gap ? part.slice(0, gap.index) : '';
    if (!gap || !/content-type:\s*text\/html/i.test(head)) {
      return [];
    }
    try {
      return [read(open(part.slice(gap.index + gap[0].length), /content-transfer-encoding:\s*(\S+)/i.exec(head)?.[1] ?? '')).text];
    }
    catch {
      return [];
    }
  });
}
