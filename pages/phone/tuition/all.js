// 여러 아이의 증명서를 한 파일로 만든다. 인쇄해서 도장을 찍거나, 컴퓨터에서 아이마다 파일 하나씩 받을 때 쓴다
import { today } from '../core/day.js';
import { A4 } from '../core/paper.js';
import { print } from '../core/pdf.js';
import { canShare, fileName, inApp, save, send } from '../core/send.js';
import { back, button, choice, go, h, replace } from '../core/ui.js';
import { zip } from '../core/xlsx.js';
import { certificate, oneOf } from './draw.js';
import { hasShop, split, twins, yearOf } from './model.js';
import { called, link, screen, tell } from './parts.js';
import { PAPER, dayOf, stampOf } from './sheet.js';
import { markSent, store, year } from './state.js';

const TOLD = {
  sent: '보낸 곳에 파일이 들어갔는지 확인하세요.',
  kept: '‘파일에 저장’을 고르셨으면 파일 앱에 있습니다.',
  saved: '내려받았습니다. 다운로드 폴더에 있습니다.',
  hold: '이 앱 안에서는 파일을 받을 수 없습니다. 크롬이나 사파리에서 열어 주세요.',
};
let made = {}; // 마지막으로 만든 파일. 다른 화면에 갔다 와도 다시 만들지 않는다. { key, pdf, pages 아이마다 나눈 PDF 의 바이트 }

// 아이마다 하나씩 담을 파일의 이름. 이름이 같은 아이가 있으면 번호를 붙인다
export function namesOf(kids, y, same) {
  const names = kids.map(kid => fileName(`${y}년 ${PAPER} ${called(kid, same)}`));
  return names.map((name, i) => {
    const nth = names.slice(0, i).filter(x => x === name).length;
    return `${name}${nth ? ` ${nth + 1}` : ''}.pdf`;
  });
}

// rest: 아직 보내지 않은 아이만
export function all({ rest = false }) {
  const { data } = store;
  const [y, day] = [year(), dayOf()];
  const [ready] = split(data.kids, y);
  const left = ready.filter(kid => !yearOf(kid, y).sent);
  const mixed = left.length > 0 && left.length < ready.length;
  const kids = rest && mixed ? left : ready;
  if (!kids.length) {
    return screen('모두 한 파일로', '', h('p.say', `${y}년에 낸 돈을 적은 아이가 없습니다. 목록에서 아이와 낸 돈을 먼저 적어 주세요.`));
  }
  const papers = kids.map(kid => oneOf(data, kid, y, day));
  const key = JSON.stringify([papers, data.photo.length]);
  const title = fileName(`${y}년 ${PAPER} ${kids.length}장`);
  const say = h('p.say', { role: 'status' });
  const box = h('div');
  let gone = false; // 화면을 떠났으면 그만 만든다

  function hand({ pdf, pages }) {
    const one = new File([pdf], `${title}.pdf`, { type: 'application/pdf' });
    const share = canShare([one]);
    const wide = matchMedia('(pointer: fine)').matches && !inApp(); // 압축 파일은 컴퓨터에서나 쓸모가 있다
    const act = (look, text, how, file) => button(look, text, async () => {
      say.textContent = TOLD[await how([file()])] ?? say.textContent;
    });
    const packed = () => {
      const names = namesOf(kids, y, twins(data.kids));
      return new File(zip(pages.map((bytes, i) => [names[i], bytes]), new Date()), `${title}.zip`, { type: 'application/zip' });
    };
    say.textContent = `${kids.length}장을 한 파일로 만들었습니다.`;
    box.replaceChildren(...[
      h('div.acts',
        share && act('button.btn', '한 파일로 보내기', send, () => one),
        act(share ? 'button.btn.line' : 'button.btn', '한 파일로 받기', save, () => one),
        wide && act('button.btn.line', '아이마다 하나씩 받기', save, packed)),
      wide && h('p.small', '아이마다 하나씩 받으면 압축 파일(.zip) 안에 PDF가 한 장씩 들어 있습니다.'),
      left.length > 0 && button('button.plain', `${kids.length}명 모두 준 것으로 표시하기`, () => {
        const undo = markSent(kids.map(kid => kid.id), y, { day: today(), saved: false });
        back();
        tell(`${kids.length}명을 준 것으로 표시했습니다.`, undo);
      }),
    ].filter(Boolean));
  }

  async function make() {
    box.replaceChildren();
    say.textContent = `${kids.length}장을 만들고 있습니다.`;
    try {
      const stamp = await stampOf(data);
      const files = await print(brush => papers.map(one => () => {
        if (gone) {
          throw new Error('gone');
        }
        certificate(brush, one, stamp);
      }), (_, n) => (say.textContent = `${kids.length}장 가운데 ${n}장째 만들고 있습니다.`), A4, { small: true, png: false });
      const pages = await Promise.all(files.each().map(async blob => new Uint8Array(await blob.arrayBuffer())));
      made = { key, pdf: files.pdf, pages };
      hand(made);
    }
    catch {
      if (!gone) {
        say.textContent = '파일을 만들지 못했습니다. 다른 창을 닫고 다시 해 보세요.';
        box.replaceChildren(button('button.btn', '다시 만들기', make));
      }
    }
  }

  const view = screen('모두 한 파일로', '',
    !hasShop(data.shop) && h('div.notice', h('p', '증명서 위쪽에 들어갈 상호와 사업자등록번호가 없습니다. ', button('button', '적어 넣기', () => go('shop')))),
    mixed && h('div.block', choice('넣을 아이', [[false, `모두 ${ready.length}명`], [true, `안 보낸 ${left.length}명`]], rest, (next) => {
      gone = true;
      replace('all', { rest: next });
    })),
    say, box,
    h('div.notice', h('p', h('b', '이 파일은 학부모에게 보내지 마세요. '), '여러 아이의 이름과 금액이 함께 들어 있습니다. 인쇄해서 도장을 찍거나 보관할 때 쓰시고, 학부모에게는 목록에서 아이를 눌러 한 장씩 보내세요.')),
    h('div.more', link('우리 학원', '상호, 사업자등록번호, 도장이나 서명', () => go('shop'))));
  view.leave = () => (gone = true);
  made.key === key ? hand(made) : make();
  return view;
}
