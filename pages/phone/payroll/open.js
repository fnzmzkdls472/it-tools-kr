// 세 명째를 적으려 할 때 나오는 화면. 급여 엑셀을 산 주소를 붙여 넣으면 열린다
import { back, button, field, finish, h, longInput } from '../core/ui.js';
import { keyIn } from '../../shelf/seal.js';
import { take } from './come.js';
import { DONE, sold, unlock } from './gate.js';
import { screen, tell } from './parts.js';

// hand: 알바 급여 계산기에서 넘어온 분을 옮기다가 왔는지. 열리면 이어서 옮긴다
export function open({ hand }) {
  const link = sold();
  const input = longInput('', { placeholder: 'https://too-liz.com/get/…', autocapitalize: 'off', spellcheck: false });
  const row = field('받은 주소', input, { hint: '결제한 다음에 받은 주소를 붙여 넣으세요. 확인만 하고 남겨 두지 않습니다.' });
  const act = button('button.btn', '확인하기', async () => {
    const key = keyIn(input.value.match(/\/get\/[A-Za-z0-9]{43}/)?.[0] ?? '');
    if (!key) {
      return row.say('too-liz.com/get/ 으로 시작하는 주소를 처음부터 끝까지 붙여 넣으세요.', true);
    }
    act.disabled = true;
    row.say('확인하고 있습니다.');
    const wrong = await unlock(key);
    act.disabled = false;
    if (wrong) {
      return row.say(wrong, true);
    }
    const next = hand && take();
    if (next) {
      return finish(next.screen, next.params, () => tell(`${DONE} ${next.say}`));
    }
    back();
    tell(DONE);
  });
  return screen('세 명부터 쓰려면', '',
    h('p.say', `두 명까지는 무료입니다. 세 명부터는 too-liz의 급여 엑셀${link ? `(${link.dataset.price}, 한 번만 결제)` : ''}을 산 분이 씁니다. 사면 컴퓨터에서 쓰는 엑셀과 이 휴대폰 급여대장을 모두 쓸 수 있습니다.`),
    h('p.small', '지금까지 적은 것은 그대로 있고, 사지 않아도 계속 쓸 수 있습니다.'),
    link && h('a.btn.line', { href: link.getAttribute('href') }, '급여 엑셀 보기'),
    h('h2', '이미 샀으면'),
    h('div.block', row),
    act);
}
