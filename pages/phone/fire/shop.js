// 점검표의 '1. 점검대상'에 나올 가게 정보. 한 번 적으면 다음 분기에도 그대로 나온다
import { isDay } from '../core/day.js';
import { phoneText } from '../core/phone.js';
import { choice, dayField, field, finish, form, h, longInput, textInput } from '../core/ui.js';
import { known } from '../papers/model.js';
import { MAX, hasShop } from './model.js';
import { autoSaved, chips, screen } from './parts.js';
import { setFoot, setShop, setUntil, store } from './state.js';

const USES = ['일반음식점', '휴게음식점', '노래연습장', 'PC방', '학원', '고시원', '스크린골프연습장', '키즈카페', '방탈출카페', '만화카페', '단란주점', '유흥주점'];
const BUILDS = ['철근콘크리트구조', '일반철골구조', '벽돌구조', '경량철골구조']; // 건축물대장의 '주구조'에 적히는 말

// next: 점검을 시작하기 전에 묻는 것이면 다 적고 점검으로 간다
export function shop({ next }) {
  const { data } = store;
  let told = '';
  if (!hasShop(data.shop)) { // 다른 서류에 벌써 적은 것이 있으면 넣어 둔다
    const { name, tel, addr, owner } = known(key => localStorage.getItem(key));
    if (name || tel || addr || owner) {
      setShop({ name, tel, addr, owner });
      told = '다른 서류에 적어 둔 것을 넣었습니다. 맞는지 보세요.';
    }
  }
  const auto = (label, key, make, props, hint) => {
    const row = field(label, make(data.shop[key], { maxLength: MAX[key], ...props }), { hint });
    row.input.addEventListener('input', () => setShop({ [key]: row.input.value.trim() }));
    return row;
  };
  // 비어 있을 때만 흔한 말을 단추로 보인다
  const offer = (row, list) => {
    const box = h('div.known.uses', chips('', list, (text) => {
      row.input.value = text;
      row.input.dispatchEvent(new Event('input', { bubbles: true }));
    }));
    const show = () => (box.hidden = Boolean(row.input.value.trim()));
    row.input.addEventListener('input', show);
    show();
    return [row, box];
  };
  const tel = auto('전화번호', 'tel', textInput, { inputmode: 'tel', autocomplete: 'tel' });
  tel.input.addEventListener('blur', () => {
    tel.input.value = phoneText(tel.input.value);
    setShop({ tel: tel.input.value.trim() });
  });
  const rows = [
    auto('대상명', 'name', textInput, { autocomplete: 'organization', placeholder: '예: 보기식당' }, '가게 이름입니다.'),
    tel,
    auto('소재지', 'addr', longInput, { autocomplete: 'street-address', placeholder: '예: 서울시 보기구 보기로 12, 2층' }),
    ...offer(auto('주용도', 'use', longInput, { placeholder: '예: 일반음식점' }, '하는 영업을 적습니다.'), USES),
    ...offer(auto('건물구조', 'build', longInput, { placeholder: '예: 철근콘크리트구조' }, '건축물대장의 \'주구조\'에 적혀 있습니다.'), BUILDS),
    auto('대표자', 'owner', textInput, { autocomplete: 'name', placeholder: '예: 김보기' }),
    auto('소방안전 관리자', 'guard', textInput, { placeholder: '예: 이하늘' }, '건물에 정해져 있으면 그 이름을 적습니다. 관리하는 곳에 물어보세요. 없으면 비워 둡니다.'),
  ];
  if (next) {
    return screen('가게 정보', '',
      h('p.say', told || '점검표 위쪽에 나올 것입니다. 모르는 칸은 비워 두고 나중에 적어도 됩니다.'),
      form(() => finish('check'), h('div.block', rows), h('div.dock', h('button.btn', { type: 'submit' }, '다음'))));
  }
  const until = dayField('보험 만기일', data.until, { hint: '화재배상책임보험입니다. 끝나기 두 달 전부터 여기서 알려 드립니다.' });
  until.input.addEventListener('input', () => setUntil(isDay(until.input.value) ? until.input.value : ''));
  return screen('가게 정보', '', told ? h('p.say', told) : autoSaved(),
    form(() => {}, h('div.block', rows)),
    h('div.block', until),
    h('div.block', choice('작은 글씨', [[true, '넣기'], [false, '빼기']], data.foot, setFoot)),
    h('p.small', '작은 글씨는 점검표 맨 아래의 \'too-liz.com에서 만든 서류입니다\'라는 줄입니다.'));
}
