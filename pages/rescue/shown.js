// 표를 엑셀처럼 보이는 것과, 만든 파일을 받는 단추. 여러 도구의 화면이 함께 쓴다(살리기, CSV, 주문 파일)
import { appName, canShare, copy, inApp, isIPhone, outside, save, send } from '../phone/core/send.js';
import { button, h } from '../phone/core/ui.js';
import { TYPE } from '../phone/core/xlsx.js';

const MIME = { xlsm: 'application/vnd.ms-excel.sheet.macroEnabled.12', csv: 'text/csv', xlsx: TYPE, xls: 'application/vnd.ms-excel' };
export const endOf = name => /\.([a-z0-9]{1,10})$/i.exec(name)?.[1].toLowerCase() ?? '';
export const fileOf = ({ name, parts }) => new File(parts, name, { type: MIME[endOf(name)] ?? 'application/octet-stream' });

const looksNumber = x => /^-?[\d,]+(?:\.\d+)?%?$/.test(x) && !/^0\d/.test(x);
// heads: 제목 칸(th)들, lines: [[줄 번호, 칸의 글들, 줄의 모양], …], isNumber: 오른쪽에 붙일 칸
export const grid = (heads, lines, isNumber = looksNumber) => h('div.v-scroll', { 'tabIndex': 0, 'role': 'region', 'aria-label': '파일 앞부분' }, h('table.v-grid', h('thead', h('tr', h('th'), ...heads)), h('tbody', ...lines.map(([n, cells, look]) => h(`tr${look ?? ''}`, h('th', { scope: 'row' }, String(n)), ...cells.map(x => h(isNumber(x) ? 'td.v-n' : 'td', String(x))))))));

const TOLD = {
  sent: '보낼 곳을 고르셨으면 다 된 것입니다.',
  kept: '‘파일에 저장’을 고르셨으면 파일 앱에 있습니다.',
  saved: '내려받았습니다. 다운로드 폴더에 있습니다.',
  hold: '앱 안에서 열린 화면이라 파일을 받을 수 없습니다. 오른쪽 위 메뉴에서 다른 브라우저로 열어 주세요.',
};
// 만들어 둔 파일을 누른 자리에서 바로 보내야 공유창이 열린다. now 이면 누르기를 기다리지 않고 바로 내려받는다
// word: 보내기 단추에 적을 말, done(답): 보내거나 받은 다음에 할 일
export function take(one, now = false, { word = '보내기', done } = {}) {
  const hint = h('p.v-say', { role: 'status' });
  const told = (answer) => {
    hint.textContent = TOLD[answer] ?? '';
    ['sent', 'kept', 'saved'].includes(answer) && done?.(answer);
  };
  const share = canShare([one]);
  const kids = [
    h('div.go',
      share && button('button.btn', word, async () => told(await send([one]))),
      button(share ? 'button.btn.line' : 'button.btn', now ? '한 번 더 받기' : isIPhone() ? '파일에 저장' : '내려받기', async () => told(await save([one])))),
    hint,
  ];
  now && save([one]).then(told);
  return kids;
}

// 다른 앱 안에서 연 창에서 파일을 보내거나 받을 수 없으면, 넣기 전에 보통 브라우저로 옮기게 한다. 괜찮으면 '' 이다
export function moveOut() {
  const app = inApp();
  if (!app || canShare([new File(['.'], 'a.pdf', { type: 'application/pdf' })])) {
    return '';
  }
  const [place, open] = { kakao: ['카카오톡 밖', '카카오톡 밖에서 열기'], android: ['크롬', '크롬으로 열기'], iphone: ['사파리'] }[app]; // 아이폰의 다른 앱에는 바로 여는 주소가 없다
  const area = h('textarea.copy', { 'readOnly': true, 'hidden': true, 'rows': 3, 'aria-label': '복사할 주소' });
  const said = h('p.v-say', { role: 'status' });
  const url = location.origin + location.pathname;
  const byHand = button(open ? 'button.s-link' : 'button.btn.line', open ? '열리지 않으면 주소 복사하기' : '주소 복사하기', async () => {
    said.textContent = await copy(url, area)
      ? `주소를 복사했습니다. ${isIPhone() ? '사파리를' : '크롬이나 삼성 인터넷을'} 열고 주소 칸에 붙여 넣으세요.`
      : '여기서는 저절로 복사되지 않습니다. 아래 주소를 길게 눌러 모두 고른 다음 복사하세요.';
  });
  return h('div.v-out', h('p', h('b', `${appName()} 안에서 보고 계십니다. `), `여기서는 만든 파일을 보내거나 받을 수 없습니다. 먼저 ${place}에서 여세요.`), open && h('a.btn.line', { href: outside(app, url) }, open), byHand, said, area);
}
