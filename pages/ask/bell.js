// 새 신청이 왔다고 운영자에게 알리는 메일. bell-worker.js 가 5분마다 부른다.
// 메일에는 신청 번호와 여는 주소만 적는다. 보낸 분의 번호나 글은 적지 않는다.
import { FILE_DAYS } from './rules.js';
import { makeDoor } from './server.js';

// pages/config.mjs 와 같은 값. 그 파일은 만들 때 git 을 읽어서 여기서 부를 수 없다(bell.test.mjs 가 같은지 본다)
export const SITE = 'https://too-liz.com';
export const MAIL = 'fnzmzkdls472@gmail.com';
export const FROM = 'notice@too-liz.com';
const TEXTS = {
  ask: ({ number }, link) => [`새 신청이 왔습니다. ${number}`, `새 신청이 왔습니다. 신청 번호는 ${number}입니다.\n\n아래를 눌러 열어 보세요. 손님 정보가 있으면 가리고, "다 봤습니다"를 눌러 주세요.\n${link}\n\n이 주소를 다른 사람에게 보내지 마세요. ${FILE_DAYS}일 동안 열립니다.`],
  say: ({ number }, link) => [`이어서 말씀하셨습니다. ${number}`, `신청 ${number}을 보낸 분이 이어서 말씀하셨습니다.\n\n아래를 눌러 열어 보세요. 새 파일이 있으면 보시고 "다 봤습니다"를 눌러 주세요.\n${link}\n\n이 주소를 다른 사람에게 보내지 마세요. ${FILE_DAYS}일 동안 열립니다.`],
  gone: ({ number }) => [`신청을 지우셨습니다. ${number}`, `신청 ${number}을 보낸 분이 모두 지우셨습니다. 이미 AI 도구에 넣었으면 그 대화도 지워야 합니다. Claude와의 대화에 "${number} 지워 줘"라고 적어 주세요.`],
};

const base64 = text => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

// 메일 하나의 글. 한글 제목은 나눠 적어야 해서(한 줄에 75자까지) 글자를 열 개씩 끊는다
export function letter({ subject, text, id, date = new Date() }) {
  const title = subject.match(/.{1,10}/gsu).map(part => `=?UTF-8?B?${base64(part)}?=`).join('\r\n ');
  return [
    `From: too-liz <${FROM}>`,
    `To: <${MAIL}>`,
    `Subject: ${title}`,
    `Date: ${date.toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${id}@too-liz.com>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    base64(text).replace(/.{76}/g, '$&\r\n'),
  ].join('\r\n');
}

// 알릴 것을 하나씩 보내고 지운다. 보내지 못한 것은 남아서 다음에 다시 해 본다
export async function ringAll({ ASK, send }) {
  const { keys } = await ASK.list({ prefix: 'bell:', limit: 20 });
  const failed = [];
  for (const { name } of keys) {
    try {
      const bell = await ASK.get(name, 'json');
      if (bell) {
        const id = name.split(':')[1];
        const link = bell.what === 'gone' ? '' : `${SITE}/desk#${await makeDoor(ASK, id, FILE_DAYS)}`;
        const [subject, text] = TEXTS[bell.what](bell, link);
        await send(letter({ subject, text, id: crypto.randomUUID() }));
      }
      await ASK.delete(name);
    }
    catch (error) {
      failed.push(`${name.split(':')[2]}: ${error.message}`);
    }
  }
  if (failed.length) {
    throw new Error(`알리지 못한 것 ${failed.length}개. ${failed.join(' / ')}`);
  }
  return keys.length;
}
