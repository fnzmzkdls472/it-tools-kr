// 이 휴대폰에 저장된 가게 정보. 양식마다 다시 적지 않게 한 벌만 둔다
import { openStore } from '../core/store.js';
import { KEYS, clean, empty, known } from './model.js';

export const store = openStore({
  key: 'too-liz.papers',
  version: 1,
  guide: 'too-liz.com 빈 양식에 찍을 가게 정보를 보관하는 글입니다. 고치지 말고 그대로 두세요.',
  empty,
  clean,
});

// 처음 왔으면 다른 도구에 적어 둔 것을 가져온다. 돌려주는 것은 가져온 것이 있는지
export function borrow() {
  const read = (key) => {
    try {
      return localStorage.getItem(key);
    }
    catch {
      return null; // 저장이 막힌 브라우저다
    }
  };
  const found = read('too-liz.papers') === null && known(read);
  if (!found || KEYS.every(key => !found[key])) {
    return false;
  }
  store.change(data => Object.assign(data, found), 0);
  return true;
}
