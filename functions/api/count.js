<<<<<<< HEAD
// 파는 엑셀 소개 쪽을 연 횟수와 사는 단추를 누른 횟수를 세는 주소(/api/count). 하는 일은 pages/shelf/count.js 에 있다.
=======
// 파는 엑셀 소개 쪽을 연 횟수와 맛보기, 사는 단추를 누른 횟수를 세는 주소(/api/count). 하는 일은 pages/shelf/count.js 에 있다.
>>>>>>> origin/main
// 저장하는 곳은 프로젝트 설정의 D1 연결 'COUNT' 이다. 연결이 없거나 멈춰도 화면과 사는 단추는 그대로 된다.
import { count } from '../../pages/shelf/count.js';

export async function onRequest({ request, env }) {
  try {
    return await count(request, env.COUNT);
  }
  catch {
    return new Response(null, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
