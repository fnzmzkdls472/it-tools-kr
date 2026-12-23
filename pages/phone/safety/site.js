// 사업장 정보와, 상·중·하의 뜻
import { button, choice, field, h, longInput, textInput } from '../core/ui.js';
import { GRADES, MAX, gradeText, meanings } from './model.js';
import { autoSaved, screen } from './parts.js';
import { store } from './state.js';

export function site() {
  const { data } = store;
  const put = (key, value) => store.change(({ site }) => (site[key] = value), 0);
  const auto = (label, key, props, hint) => {
    const row = field(label, textInput(data.site[key], { maxLength: MAX[key === 'name' ? 'site' : key], ...props }), { hint });
    row.input.addEventListener('input', () => put(key, row.input.value.trim()));
    return row;
  };
  // 고친 뜻만 적어 두고, 고치지 않은 것은 처음 뜻을 보인다
  const means = h('div.block');
  const reset = button('button.plain', '처음 뜻으로', () => {
    put('grades', null);
    paint();
  });
  const show = () => (reset.hidden = !store.data.site.grades);
  function paint() {
    const mean = meanings(store.data.site);
    means.replaceChildren(...Object.keys(GRADES).map((key) => {
      const row = field(gradeText(key), longInput(mean[key], { maxLength: MAX.mean }));
      row.input.addEventListener('input', () => {
        const text = row.input.value.trim();
        const next = { high: '', mid: '', low: '', ...store.data.site.grades, [key]: text === GRADES[key][1] ? '' : text };
        put('grades', Object.values(next).some(Boolean) ? next : null);
        show();
      });
      return row;
    }));
    show();
  }
  paint();
  return screen('사업장 정보', '', autoSaved(),
    h('div.block',
      auto('사업장', 'name', { autocomplete: 'organization', placeholder: '예: 보기인테리어' }, '일지와 표에 나옵니다.'),
      auto('맡은 사람', 'lead', { placeholder: '예: 김보기 대표' }, '새 회의와 새 표에 진행한 사람과 담당자로 들어갑니다.'),
      choice('작은 글씨', [[true, '넣기'], [false, '빼기']], data.site.foot, foot => put('foot', foot))),
    h('p.small', '작은 글씨는 서류 맨 아래의 \'too-liz.com에서 만든 서류입니다\'라는 줄입니다.'),
    h('h2', '상, 중, 하의 뜻'),
    h('p.small', '법에 정해진 눈금은 없습니다. 우리 일터에 맞게 고치고, 모든 위험을 같은 눈금으로 재세요.'),
    means, reset);
}
