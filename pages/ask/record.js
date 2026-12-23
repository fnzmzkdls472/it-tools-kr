// 주문이 된 일은 5년 동안 남겨야 한다(전자상거래 등에서의 소비자보호에 관한 법률 시행령 제6조). 신청은 마지막 글에서 60일 뒤에 저절로 지워진다.
// 그래서 오간 글과 저희가 보낸 파일, 답 받을 곳을 파일 하나에 담는다. 운영자의 휴대폰에서 만들고, 어디에도 저절로 보내지 않는다.
// 보내 주신 양식은 이름만 적는다. 일이 끝나고 30일 뒤에 지우기로 했다
import { WANTS, isPhoto } from './rules.js';

const esc = text => String(text ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const timeOf = at => new Date(at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'long', timeStyle: 'medium', hour12: false });

async function dataOf(blob, type) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) { // 한 번에 다 펼치면 큰 파일에서 멈춘다
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return `data:${esc(type)};base64,${btoa(text)}`;
}

async function fileOf({ tag, name, type }, read) {
  const data = await dataOf(await read(tag), type);
  return isPhoto(type) ? `<p>${esc(name)}</p><img src="${data}" alt="">` : `<p><a download="${esc(name)}" href="${data}">${esc(name)}</a></p>`;
}

async function sayOf({ at, by, say, files, link }, read) {
  const us = by === 'us';
  const shown = us ? await Promise.all(files.map(f => fileOf(f, read))) : files.map(f => `<p>보낸 파일: ${esc(f.name)}</p>`);
  // 휴대폰 서류를 고치거나 닫을 때는 여는 주소가 있어야 한다. 이 기록에만 남는다
  const opens = link ? `<p>${esc(link.label)}: ${esc(new URL(link.href, 'https://too-liz.com'))}</p>` : '';
  return `<section><h2>${us ? 'too-liz' : '보낸 분'} <small>${esc(timeOf(at))}</small></h2><p class="say">${esc(say)}</p>${opens}${shown.join('')}</section>`;
}

// ask 는 운영자가 불러온 신청, read 는 이름표를 주면 저희가 올린 파일을 주는 것
export async function recordOf({ number, at, want, contact, agreed, says }, read, now = new Date()) {
  const rows = [
    ['신청 번호', number],
    ['신청한 때', timeOf(at)],
    ['답 받을 곳', contact.to],
    ['받고 싶은 것', WANTS[want]],
    ['AI 도구 동의', agreed ? `${timeOf(agreed.at)} (글을 고친 날: ${agreed.text})` : '없음'],
    ['저장한 때', timeOf(now)],
  ];
  const talk = await Promise.all(says.map(s => sayOf(s, read)));
  const html = `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>주문 기록 ${esc(number)}</title>
<style>body{max-width:720px;margin:24px auto;padding:0 16px;font:16px/1.7 sans-serif;overflow-wrap:anywhere}th{text-align:left;padding-right:16px;white-space:nowrap}th,td{vertical-align:top}section{border-top:1px solid #999;margin-top:24px}h2{font-size:18px}small{font-weight:400;color:#555}.say{white-space:pre-wrap}img{max-width:100%;border:1px solid #ccc}</style></head>
<body><h1>주문 기록 ${esc(number)}</h1>
<p>파는 사람의 기록입니다. 받는 분의 번호나 메일 주소, 서류를 여는 주소가 들어 있습니다. 다른 분께 보내지 마세요. 5년이 지나면 지웁니다.</p>
<table>${rows.map(([name, value]) => `<tr><th>${name}</th><td>${esc(value)}</td></tr>`).join('')}</table>
${talk.join('\n')}
</body></html>
`;
  return new File([html], `주문 기록 ${number}.html`, { type: 'text/html' });
}
