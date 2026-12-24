// 표를 엑셀처럼 보이는 것과, 만든 파일을 받는 단추. 여러 도구의 화면이 함께 쓴다(살리기, CSV, 주문 파일)
import { canShare, isIPhone, save, send } from '../phone/core/send.js';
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
  kept: '저장했습니다. 파일 앱에서 볼 수 있습니다.',
  saved: '내려받았습니다. 다운로드 폴더에 있습니다.',
  hold: '앱 안에서 열린 화면이라 파일을 받을 수 없습니다. 오른쪽 위 메뉴에서 다른 브라우저로 열어 주세요.',
};
// 만들어 둔 파일을 누른 자리에서 바로 보내야 공유창이 열린다. now 이면 누르기를 기다리지 않고 바로 내려받는다
export function take(one, now = false) {
  const hint = h('p.v-say', { role: 'status' });
  const told = (answer) => {
    hint.textContent = TOLD[answer] ?? '';
  };
  const share = canShare([one]);
  const kids = [
    h('div.go',
      share && button('button.btn', '보내기', async () => told(await send([one]))),
      button(share ? 'button.btn.line' : 'button.btn', now ? '한 번 더 받기' : isIPhone() ? '파일에 저장' : '내려받기', async () => told(await save([one])))),
    hint,
  ];
  now && save([one]).then(told);
  return kids;
}
