// 맞춤 제작 신청을 받는 주소(/api/ask). Cloudflare Pages 가 이 폴더를 보고 저절로 붙인다. 하는 일은 pages/ask/server.js 에 있다.
// 저장하는 곳은 프로젝트 설정의 KV 연결 'ASK' 이다. 연결이 없으면 503 을 돌려주고, 화면은 메일로 보내는 길을 보여 준다.
import { serve } from '../../../pages/ask/server.js';

export async function onRequest({ request, env, params }) {
  try {
    return await serve(request, env.ASK, params.path);
  }
  catch {
    // 까닭에 보내신 글이 섞일 수 있어 남기지 않는다
    return new Response('{"why":"broken"}', { status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
}
