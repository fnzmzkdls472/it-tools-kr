// 이 휴대폰에 저장된 자료와, 지금 보고 있는 주
import { moveDay, today } from '../core/day.js';
import { openStore } from '../core/store.js';
import { setShared, shared } from '../core/ui.js';
import { clean, empty, weekOf } from './model.js';

export const store = openStore({
  key: 'too-liz.schedule',
  version: 1,
  guide: 'too-liz.com 휴대폰 근무표에 적은 것을 보관하는 글입니다. 고치지 말고 그대로 두세요. 휴대폰을 바꾸거나 적은 것이 사라졌을 때, too-liz.com/phone/staff-schedule 에서 \'전에 쓰던 자료 불러오기\'로 다시 넣습니다.',
  empty,
  clean,
});

// 보고 있는 주의 첫날. 고른 주는 그날 하루만 기억한다. 날이 바뀌면 이번 주로 돌아온다
export const thisWeek = () => weekOf(today(), store.data.first);
export const now = () => (shared.on === today() && shared.week ? weekOf(shared.week, store.data.first) : thisWeek());
export const setWeek = week => setShared({ week, on: today() });

// '이번 주', '다음 주', '3주 뒤'
export function weekWord(from) {
  const n = Math.round((Date.parse(from) - Date.parse(thisWeek())) / 6048e5);
  return { '-1': '지난주', '0': '이번 주', '1': '다음 주' }[n] ?? (n > 0 ? `${n}주 뒤` : `${-n}주 전`);
}

// 처음 만들 때 고를 두 주. 목요일부터는 다음 주를 만들 때가 많다
export const twoWeeks = () => [thisWeek(), moveDay(thisWeek(), 7)];

// 고치고 되돌리는 함수를 준다. 그 사이에 다른 것을 고쳤어도 keys 에 적은 것만 앞의 값으로 돌아간다
export function edit(keys, change) {
  const before = JSON.stringify(keys.map(key => store.data[key]));
  store.change(change);
  return () => store.change((data) => {
    JSON.parse(before).forEach((value, i) => (data[keys[i]] = value));
  });
}
