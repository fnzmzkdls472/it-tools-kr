// 우리 정보: 한 번 적으면 모든 서류에 들어가는 것
import { chain } from '../core/chain.js';
import { h, form as sheet } from '../core/ui.js';
import { filled } from './calc.js';
import { askFor, screen } from './parts.js';
import { place, update } from './place.js';
import { lacks, now, setUs, us } from './state.js';

// 칸들을 놓는다. 적는 대로 저장되고, 그때마다 changed 를 부른다
function put(fields, changed) {
  const rows = new Map();
  const draw = () => update(fields, rows, us());
  fields.forEach((field) => {
    const { name } = field;
    const hint = now.form.rules.includes(field) && now.keep.docs.size ? [field.hint, '새로 쓰는 서류부터 바뀝니다.'].filter(Boolean).join('. ') : field.hint;
    rows.set(name, place({ ...field, hint }, () => us()[name], (value) => {
      setUs(name, value);
      changed?.();
      draw();
    }));
  });
  draw();
  return rows;
}

export function company() {
  return chain(screen('우리 정보',
    h('p.say', '적는 대로 저장됩니다. 비워 두면 서류에 빈칸으로 나옵니다.'),
    h('div.block', [...put(now.form.me).values()])));
}

// 서류를 보이기 전에 우리 정보를 묻는다(state.js 의 asks). 꼭 있어야 하는 칸만 펴 두고, 전화나 계좌는 접어 둔다. done 은 '다음' 을 눌러 다 되었을 때 부른다
// 적는 대로 저장하지만 '다음' 을 누르기 전에는 다 적은 것으로 보지 않는다. 적다가 창이 닫혀도 다시 묻는다
export function ask(id, done) {
  const { form, keep } = now;
  const lack = lacks(id, true).map(({ name }) => name);
  const fresh = form.me.filter(field => field.start === undefined || lack.includes(field.name));
  const must = fresh.filter(field => field.must);
  const more = fresh.filter(field => !field.must && ['text', 'phone', 'bizno'].includes(field.type));
  const rows = put([...must, ...more], () => keep.rest.asking || keep.set('asking', true));
  const block = fields => h('div.block', fields.map(({ name }) => rows.get(name)));
  const names = fields => fields.map(({ label }) => label).join(', ');
  const view = screen('우리 정보', sheet(() => {
    const [one] = lacks(id, true);
    if (one) {
      rows.get(one.name).say(askFor(one), true);
      return;
    }
    keep.set('asking', undefined);
    done();
  },
  h('p.say', `서류에 넣을 우리 정보입니다. 한 번만 적으면 됩니다.${more.length ? ` ${names(must)}만 적고 넘어가도 됩니다.` : ''}`),
  block(must),
  more.length > 0 && h('details', { open: more.some(({ name }) => filled(us()[name])) }, h('summary', `더 적기: ${names(more)}`), block(more)),
  h('button.btn', { type: 'submit' }, '다음')));
  view.querySelector('.in input, .in textarea')?.setAttribute('data-focus', '');
  return view;
}
