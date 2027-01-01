// 서류를 보냈는지 받았는지만 센다(shelf/count.js). 어느 도구에서 몇 번인지만 알리고, 파일과 적은 것은 보내지 않는다
// 보관하려고 만든 글 파일과 맞춤 양식(/f/번호)은 세지 않는다. 알리지 못해도 하던 일은 그대로 된다
// 서류 도구의 app.js 가 import './count.js' 로 켠다. 파일이 어디로도 가지 않는다고 적은 쪽(가리기 도구 같은 곳)에는 넣지 않는다
import { watch } from './send.js';

const PAPER = /\.(?:png|jpe?g|pdf|xlsx|zip)$/i;
const PLACE = /^\/(?:phone\/([a-z-]+)|calc\/(part-time-pay)|excel\/(payslips))(?:\/|$)/; // 도구 안의 화면은 주소가 /phone/이름/화면 이다

export function tell(files, result) {
  const item = PLACE.exec(location.pathname)?.slice(1).find(Boolean);
  const what = { sent: 'send', kept: 'save', saved: 'save' }[result];
  if (item && what && navigator.sendBeacon && files.some(file => PAPER.test(file.name))) {
    navigator.sendBeacon('/api/count', `${item} ${what}${navigator.webdriver || /[?&]t=/.test(location.search) ? ' test' : ''}`);
  }
}
watch(tell);
