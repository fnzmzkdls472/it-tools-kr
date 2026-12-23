// 새 신청을 알리는 작은 Worker. too-liz 사이트와는 따로 돌고, 5분마다 한 번 깬다.
// 올리는 법: node scripts/bell.mjs 가 묶은 파일 하나를 Cloudflare 에 'too-liz-bell' 로 올린다.
//   붙이는 것: ASK(신청을 두는 KV), MAIL(send_email, 확인된 문의 메일로만 보낸다). 깨는 때: */5 * * * *
// 여기서는 default 만 내보낸다. 다른 값이 함께 나가면 Cloudflare 가 받지 않는다
import { EmailMessage } from 'cloudflare:email';
import { FROM, MAIL, ringAll } from './bell.js';

export default {
  async scheduled(event, env) {
    await ringAll({ ASK: env.ASK, send: raw => env.MAIL.send(new EmailMessage(FROM, MAIL, raw)) });
  },
  // 주소로 들어오는 것은 받지 않는다
  fetch: () => new Response(null, { status: 404 }),
};
