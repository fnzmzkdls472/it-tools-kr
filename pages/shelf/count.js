// 파는 엑셀 소개 쪽을 연 횟수와 맛보기, 사는 단추를 누른 횟수, 서류 도구에서 서류를 보내고 받은 횟수만 센다. functions/api/count.js 가 부르고, Cloudflare 에서 돈다.
// 하루마다 숫자 하나씩만 둔다. 주소(IP), 기기, 시각, 누구인지 알 수 있는 것은 저장하지 않는다. 쿠키도 쓰지 않는다.
// 저희가 시험 삼아 연 것(주소 끝에 ?t=1, 자동으로 움직이는 브라우저)은 test 가 1 인 줄에 따로 센다.
// 보는 법은 pages/README.md 에 있다.
// 서류 도구에서는 서류를 공유창으로 보낸 횟수(send), 파일로 받은 횟수(save), 서류의 작은 글씨를 눌러 들어온 횟수(came)만 센다.
// 무슨 도구인지만 받고, 서류에 적은 것과 파일은 받지 않는다. 도구가 늘면 PAPERS 에도 적는다(count.test.mjs 가 phones.mjs 와 견준다)
const ITEMS = ['staff-pay', 'menu-cost', 'trade-book', 'shop-profit', 'online-shop', 'rent-book', 'customer-book', 'site-book'];
const WHATS = ['view', 'trial', 'buy'];
export const PAPERS = ['monthly-statement', 'quote', 'work-report', 'delivery-receipt', 'order-form', 'parcel-orders', 'claim-ticket', 'closing-report', 'checklist', 'staff-schedule', 'payroll', 'shop-notice', 'consent-form', 'tuition-certificate', 'tbm-log', 'risk-assessment', 'fire-check', 'expense-report', 'vehicle-log', 'part-time-pay', 'payslips', 'home'];
const DONE = ['send', 'save', 'came'];
// 영상에 적은 짧은 주소(scripts/pages.mjs 의 short)로 들어온 횟수(came)만 센다
const SHORTS = ['pay'];
// 알바 급여 계산기에서 계산을 해 본 것(calc)과 급여 엑셀 소개로 넘어간 것(excel). 짧은 주소로 온 사람은 pay 로 따로 센다(calc/wage.js)
const CALC = ['part-time-pay', 'pay'];
const known = (item, what) => (ITEMS.includes(item) && WHATS.includes(what)) || (PAPERS.includes(item) && DONE.includes(what)) || (SHORTS.includes(item) && what === 'came') || (CALC.includes(item) && ['calc', 'excel'].includes(what));
const ADD = 'INSERT INTO daily (day, item, what, test, n) VALUES (?1, ?2, ?3, ?4, 1) ON CONFLICT DO UPDATE SET n = n + 1';

const reply = status => new Response(null, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });

// 한국 날짜
export const today = (now = Date.now()) => new Date(now + 9 * 3600 * 1000).toISOString().slice(0, 10);

// 몸통은 '<상품> <한 일>' 이고, 시험이면 뒤에 ' test' 가 붙는다
export async function count(request, db) {
  if (request.method !== 'POST') {
    return reply(405);
  }
  // 다른 사이트나 프로그램이 보낸 것은 세지 않는다
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return reply(403);
  }
  const text = Number(request.headers.get('content-length')) > 40 ? '' : await request.text();
  const [item, what, test, more] = text.split(' ');
  if (!known(item, what) || more !== undefined || ![undefined, 'test'].includes(test)) {
    return reply(400);
  }
  if (/bot|crawl|spider|headless/i.test(request.headers.get('user-agent') ?? 'bot')) {
    return reply(204);
  }
  if (!db) {
    return reply(503);
  }
  await db.prepare(ADD).bind(today(), item, what, test ? 1 : 0).run();
  return reply(204);
}
