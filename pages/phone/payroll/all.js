// 여러 분의 명세서를 한 파일로 만든다. 인쇄해서 나눠 주거나, 컴퓨터에서 한 분에 파일 하나씩 받을 때 쓴다
import { today } from '../core/day.js';
import { canShare, inApp, save, send } from '../core/send.js';
import { back, button, choice, go, h, replace } from '../core/ui.js';
import { allOf } from '../../payslip/make.js';
import { setEntry, working } from './model.js';
import { called, monthText, nameOf, screen, tell } from './parts.js';
import { paperOf } from './slip.js';
import { edit, month, store } from './state.js';

const TOLD = {
  sent: '보낸 곳에 파일이 들어갔는지 확인하세요.',
  kept: '\'파일에 저장\'을 골랐으면 파일 앱에 있습니다.',
  saved: '저장했습니다. 다운로드 폴더에 있습니다.',
  hold: '이 앱 안에서는 파일을 받을 수 없습니다. 크롬이나 사파리에서 여세요.',
};
let made = {}; // 마지막으로 만든 파일 { key, file, words 만든 다음에 할 말 }. 다른 화면에 갔다 와도 다시 만들지 않는다

export function all({ how = 'join' }) {
  const { data } = store;
  const when = month();
  const rows = working(data, when).map(person => ({ person, paper: paperOf(data, person, when) })).filter(({ person, paper }) => person.name && paper.gross > 0);
  if (!rows.length) {
    return screen('명세서 모두 한 파일로', '', h('p.say', `${nameOf(when)}에 급여를 적은 분이 없습니다. 목록에서 먼저 적으세요.`));
  }
  const slips = rows.map(({ paper }) => paper);
  const key = JSON.stringify([how, slips]);
  const wide = matchMedia('(pointer: fine)').matches && !inApp(); // 압축 파일은 컴퓨터에서나 쓸모가 있다
  const say = h('p.say', { role: 'status' });
  const box = h('div');
  let off = false; // 화면을 떠났으면 그만 만든다

  function hand({ file, words }) {
    const act = (look, text, way) => button(look, text, async () => {
      say.textContent = TOLD[await way([file])] ?? say.textContent;
    });
    const share = how !== 'each' && canShare([file]);
    say.textContent = words;
    box.replaceChildren(...[
      h('div.acts', share && act('button.btn', '한 파일로 보내기', send), act(share ? 'button.btn.line' : 'button.btn', how === 'each' ? '압축 파일로 받기' : '한 파일로 받기', save)),
      button('button.plain', `${rows.length}명 모두 준 것으로 표시하기`, () => {
        const undo = edit(['months'], data => rows.forEach(({ person, paper }) => setEntry(data, person.id, when, { sent: { at: today(), won: paper.net } })));
        back();
        tell(`${rows.length}명에게 명세서를 준 것으로 표시했습니다.`, undo);
      }),
    ]);
  }

  async function make() {
    box.replaceChildren();
    say.textContent = `${rows.length}명의 명세서를 만들고 있습니다.`;
    let words = '';
    try {
      const file = await allOf(slips, {
        how,
        calls: rows.map(({ person }) => called(person)),
        title: `${monthText(when)} 임금명세서`,
        planned: ({ sheets, alone }) => (words = how === 'each' ? `${rows.length}명의 PDF를 압축 파일(.zip) 하나에 담았습니다.` : `${rows.length}명의 명세서를 ${sheets}쪽에 담았습니다.${alone && alone < rows.length ? ` ${alone}명은 내용이 길어서 한 쪽을 다 씁니다.` : ''}`),
        tell: (n, many) => (say.textContent = `${many}쪽 가운데 ${n}쪽째 만들고 있습니다.`),
        isOff: () => off,
      });
      made = { key, file, words };
      hand(made);
    }
    catch {
      if (!off) {
        say.textContent = '파일을 만들지 못했습니다. 다른 창을 닫고 다시 해 보세요.';
        box.replaceChildren(button('button.btn', '다시 만들기', make));
      }
    }
  }

  const view = screen('명세서 모두 한 파일로', '',
    !data.shop && h('div.notice', h('p', '맨 위에 들어갈 가게 이름이 없습니다. ', button('button', '적어 넣기', () => go('shop')))),
    h('div.block', choice('나누기', [['join', '한 장에 한 분'], ['two', '한 장에 두 분', '뽑아서 가운데를 자르면 됩니다.'], wide && ['each', '한 분에 파일 하나']].filter(Boolean), how, (next) => {
      off = true;
      replace('all', { how: next });
    })),
    say, box,
    h('div.notice', h('p', h('b', '이 파일은 직원에게 보내지 마세요. '), '여러 분의 이름과 급여가 함께 들어 있습니다. 뽑아서 한 분씩 나눠 주거나 보관할 때 쓰세요. 카카오톡으로 보낼 때는 목록에서 한 분씩 눌러 보내세요.')));
  view.leave = () => (off = true);
  made.key === key ? hand(made) : make();
  return view;
}
