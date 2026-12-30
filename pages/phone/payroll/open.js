// 셋째 분부터는 급여 엑셀을 사신 분이 쓴다. 결제하고 받은 주소로 확인하고, 확인한 날만 적어 둔다. 주소에 든 열쇠는 남기지 않는다
import { today } from '../core/day.js';
import { back, button, field, h, longInput } from '../core/ui.js';
import { keyIn, load } from '../../shelf/seal.js';
import { MANY } from './model.js';
import { screen, tell } from './parts.js';
import { set } from './state.js';

export const sold = () => document.querySelector('.about a[data-price]'); // 급여 엑셀로 가는 줄. 파는 동안에만 쪽에 있다

const DONE = `급여 엑셀을 사신 것을 확인했습니다. 이제 한 달에 ${MANY.people}명까지 적을 수 있습니다.`;

// 열쇠가 맞으면 연 날을 적고 '' 을, 아니면 할 말을 준다
async function unlock(key) {
  try {
    await load(key, 0);
    set('open', today());
    return '';
  }
  catch ({ code }) {
    return code === 'gone' ? '이 주소로 산 것을 찾지 못했습니다. 받은 주소를 처음부터 끝까지 붙여 넣으세요.' : '확인하지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요.';
  }
}

// 받은 주소의 화면에서 '휴대폰 급여대장'을 눌러 왔으면 붙여 넣지 않아도 된다
export async function unlockFrom(key) {
  const wrong = await unlock(key);
  tell(wrong || DONE, null, Boolean(wrong));
}

export function open() {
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
