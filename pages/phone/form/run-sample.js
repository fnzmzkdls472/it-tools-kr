// 눌러 보는 본보기(/custom/phone). 떡집 주문서를 채워 둔 채로 시작하고, 아무것도 저장하지 않는다
import { button, h, jump, start } from '../core/ui.js';
import cake from '../forms/rice-cake.js';
import { build } from './form.js';
import { openKeep } from './keep.js';
import { line } from './line.js';
import { papers, zoom } from './out.js';
import { allOf, now, rowOf } from './state.js';
import { fields } from './write.js';

const ID = 'sample';
const REST = 400; // 적다가 이만큼 쉬면 서류를 다시 그린다
let first; // 아무것도 고치지 않았을 때의 합계

function home() {
  const sum = h('b');
  const found = h('p.small', '손으로 더해 적은 298,000원에는 3,000원이 빠져 있었습니다.');
  const paper = h('div');
  const result = h('h2.step', '3. 쓰던 모양 그대로 나옵니다');
  const see = button('button.btn', '', () => jump(result));
  let timer;
  const draw = () => {
    const next = papers(`${now.turn}`, now.form, allOf(ID));
    const put = () => paper.replaceChildren(next);
    paper.firstChild ? next.ready.then(put, put) : put(); // 새로 그리는 동안에는 앞의 것을 그대로 둔다
  };
  const count = () => {
    const total = rowOf(ID)[2];
    first ??= total;
    sum.textContent = total;
    found.hidden = total !== first;
    see.textContent = `${total && `합계 ${total}, `}${now.turn ? '바뀐 ' : ''}서류 보기`;
  };
  count();
  draw();
  return h('section.screen',
    h('h2.step', '2. 휴대폰에서 칸만 채웁니다'),
    h('p.say', '노란 칸을 눌러 고쳐 보세요. 금액과 합계는 저절로 나옵니다.'),
    fields(ID, {
      changed() {
        count();
        clearTimeout(timer);
        timer = setTimeout(draw, REST);
      },
    }),
    h('div.dock.see', see),
    result,
    h('p.owed', '저절로 더한 합계 ', sum),
    found,
    paper,
    h('p.small', '그림을 누르면 크게 보입니다. 진짜 서류에서는 여기서 그림이나 PDF로 바로 보냅니다.'));
}

openKeep('sample', { hold: true }).then((keep) => {
  const form = build(cake);
  Object.assign(now, { form, keep });
  keep.put({ id: ID, v: form.v, made: 0, at: 0, values: form.example });
  start({ root: document.getElementById('app'), first: 'home', screens: { home, line, zoom } });
});
