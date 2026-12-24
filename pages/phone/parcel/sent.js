// 보낸 주문과 찾기. 판 기록은 엑셀로 받아 두고, 손님 정보는 휴대폰에서 지우게 한다
// 통신판매를 하는 사업자는 계약, 대금결제, 공급에 관한 기록을 5년 동안 둔다(전자상거래법 제6조, 시행령 제6조 제1항. 2026년 12월에 읽음)
import { fileOf } from '../../rescue/shown.js';
import { sheetFile } from '../../ship/out.js';
import { full, korean, moveDay, today, weekday } from '../core/day.js';
import { comma } from '../core/money.js';
import { fileName } from '../core/send.js';
import { button, field, go, h, refresh, textInput } from '../core/ui.js';
import { byDay, recordOf, search } from './model.js';
import { handing, head, line, link, screen, tell } from './parts.js';
import { dropOrders, store } from './state.js';

const MOST = 50; // 찾은 것을 몇 건까지 보일지
const LINES = 60; // 보낸 주문은 이만큼이 넘을 때까지 새날부터 보인다
const OLD = 30;
let words = ''; // 찾던 말. 주문을 보고 돌아와도 그대로 둔다
let shown = LINES;

const title = day => `${day.slice(0, 4) === today().slice(0, 4) ? korean(day) : full(day)} (${weekday(day)})`;

export function sent() {
  const { orders } = store.data;
  const days = byDay(orders);
  const before = moveDay(today(), -OLD);
  const old = orders.filter(x => x.sent && x.sent < before);
  const some = [];
  days.every(([day, list]) => {
    some.push([day, list]);
    return some.reduce((n, x) => n + x[1].length, 0) < shown;
  });

  const input = textInput(words, { enterkeyhint: 'search', placeholder: '이름, 전화번호, 상품, 주소' });
  const found = h('div.p-found', { role: 'status' });
  function find() {
    words = input.value;
    const list = search(orders, words);
    found.replaceChildren(...!words.trim()
      ? []
      : list.length
        ? [h('div.block.p-lines', head('찾은 주문', list.length), ...list.slice(0, MOST).map(line)), list.length > MOST ? h('p.small', `새것부터 ${MOST}건만 보입니다.`) : '']
        : [h('p.small', '찾는 주문이 없습니다.')]);
  }
  input.addEventListener('input', find);
  find();

  const place = h('div'); // 만든 엑셀을 받는 단추가 들어갈 자리
  async function record() {
    const rows = recordOf(orders);
    const { parts } = await sheetFile({ sheet: '보낸 주문', rows });
    place.replaceChildren(h('p.say', `보낸 주문 ${comma(rows.length - 1)}건을 엑셀에 적었습니다.`), ...handing(fileOf({ name: fileName(`보낸 주문 ${korean(today())}까지.xlsx`), parts })));
    place.scrollIntoView?.({ block: 'center' });
  }

  return screen('보낸 주문과 찾기', '',
    h('div.block', field('찾기', input)),
    found,
    h('div.more',
      link('송장번호 넣기', '택배사에서 받은 파일이나 글로 넣습니다', () => go('tracks')),
      link('송장번호 알리기', '문자로 보내거나 카톡에 붙여 넣습니다', () => go('tell')),
      days.length > 0 && link('보낸 주문을 엑셀로 받기', '언제 누구에게 무엇을 보냈는지 기록으로 남깁니다', record)),
    place,
    ...days.length
      ? some.map(([day, list]) => h('div.block.p-lines.p-day', head(title(day), list.length), ...list.map(line)))
      : [h('p.small', '아직 보낸 주문이 없습니다. ‘택배로 보내기’에서 보낸 것으로 하면 여기에 모입니다.')],
    some.length < days.length && button('button.btn.line', '더 보기', () => {
      shown += LINES * 2;
      refresh();
    }),
    old.length > 0 && [
      h('p.small', `보낸 지 ${OLD}일이 넘은 주문이 ${comma(old.length)}건 있습니다. 택배로 판 기록은 5년 동안 두어야 하니 먼저 엑셀로 받아 두고, 휴대폰에서는 손님 정보가 남지 않게 지우세요.`),
      button('button.btn.line.del', `${OLD}일 넘은 주문 지우기`, () => {
        const undo = dropOrders(old.map(x => x.id));
        refresh();
        tell(`${comma(old.length)}건을 지웠습니다.`, undo);
      }),
    ]);
}
