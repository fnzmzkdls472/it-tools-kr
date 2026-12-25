// 학부모에게 보낼 글 세 가지. 학원 이름과 해를 넣어 두었고, 누르면 복사된다
import { h } from '../core/ui.js';
import { declining, handingOver, inviting } from './letters.js';
import { copyButton, mine, screen } from './parts.js';
import { store, year } from './state.js';

export function letters() {
  const y = year();
  const { data } = store;
  const one = (title, text) => [h('h2', title), h('p.t-raw', mine(text)), copyButton('button.btn.line', '글 복사하기', () => text, '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.')];
  return screen('학부모에게 보낼 말', '',
    one('신청을 받는다고 알릴 때', inviting(data, y)),
    one('증명서를 보낼 때', handingOver(data, y)),
    h('p.small', '○○○ 자리에 아이 이름을 적으세요. 증명서 화면의 \'함께 보낼 말 복사하기\'를 누르면 이름이 들어간 글이 복사됩니다.'),
    one('공제되지 않는 아이의 학부모가 물을 때', declining(data, y)));
}
