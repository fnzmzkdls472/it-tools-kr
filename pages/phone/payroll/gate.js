// 셋째 분부터는 급여 엑셀을 산 분이 쓴다. 결제하고 받은 주소로 확인하고, 확인한 날만 적어 둔다. 주소에 든 열쇠는 남기지 않는다
import { today } from '../core/day.js';
import { go } from '../core/ui.js';
import { hasPay, infoOf } from '../../shelf/seal.js';
import { MANY, crowd } from './model.js';
import { tell } from './parts.js';
import { set, store } from './state.js';

export const sold = () => document.querySelector('.about a[data-price]'); // 급여 엑셀로 가는 줄. 파는 동안에만 쪽에 있다
export const DONE = `급여 엑셀을 산 것을 확인했습니다. 이제 한 달에 ${MANY.people}명까지 적을 수 있습니다.`;

// 몇 분까지 적을 수 있는지
export const limit = () => (!store.data.open && sold() ? MANY.free : MANY.people);

// 이분(들)을 더 적을 수 있는지. 안 되면 까닭을 보여 준다
export function hasRoom(some, params = {}) {
  const many = crowd(store.data, ...[some].flat());
  if (many > limit() && limit() === MANY.free) {
    go('open', params);
    return false;
  }
  if (many > MANY.people) {
    tell(`한 달에 ${MANY.people}명까지 적을 수 있습니다.`);
    return false;
  }
  return true;
}

// 열쇠가 맞으면 연 날을 적고 '' 을, 아니면 할 말을 준다
export async function unlock(key) {
  try {
    if (!hasPay(await infoOf(key))) {
      return '급여 엑셀을 산 주소가 아닙니다. 급여 엑셀을 결제하고 받은 주소를 붙여 넣으세요.';
    }
    set('open', today());
    return '';
  }
  catch ({ code }) {
    return code === 'gone' ? '이 주소로 산 것을 찾지 못했습니다. 받은 주소를 처음부터 끝까지 붙여 넣으세요.' : '확인하지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요.';
  }
}

// 받은 주소의 화면에서 '휴대폰 급여대장 열기'를 눌러 왔으면 붙여 넣지 않아도 된다
export async function unlockFrom(key) {
  const wrong = await unlock(key);
  tell(wrong || DONE, null, Boolean(wrong));
}
