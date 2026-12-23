// 이 휴대폰에 저장된 마감과 가게 이름
import { openStore } from '../core/store.js';
import { clean, empty } from './model.js';

export const store = openStore({
  key: 'too-liz.closing',
  version: 1,
  guide: 'too-liz.com 휴대폰 마감 정산표에 적은 것을 보관하는 글입니다. 고치지 말고 그대로 두세요. 휴대폰을 바꾸거나 적은 것이 사라졌을 때, too-liz.com/phone/closing-report 에서 \'전에 쓰던 자료 불러오기\'로 다시 넣습니다.',
  empty,
  clean,
});

export const dayOf = id => store.data.days.find(one => one.id === id);

// 마감 하나를 넣거나 고친다. 돌려주는 것은 되돌리는 함수
export function putDay(one) {
  const old = dayOf(one.id);
  store.change(({ days }) => {
    const at = days.findIndex(({ id }) => id === one.id);
    days.splice(at < 0 ? days.length : at, 1, one);
  });
  return () => (old ? putDay(old) : dropDay(one.id));
}

export function dropDay(id) {
  const at = store.data.days.findIndex(one => one.id === id);
  const old = store.data.days[at];
  store.change(data => (data.days = data.days.filter(one => one.id !== id)));
  return () => old && store.change(({ days }) => days.splice(at, 0, old));
}
