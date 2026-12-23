// 차 하나 적기와 고치기
import { drafter } from '../core/draft.js';
import { beforeWriting } from '../core/local.js';
import { comma } from '../core/money.js';
import { back, button, field, form, h, numberInput, replace, textInput } from '../core/ui.js';
import { MAX, carText, kmOf, newCar } from './model.js';
import { gone, moveOut, screen, tell, unit } from './parts.js';
import { carOf, dropCar, putCar, store } from './state.js';

const draftOf = drafter({ store, tell });

// id: 고칠 차. 없으면 새로 적는다
export function car({ id }) {
  const old = id && carOf(id);
  if (id && !old) {
    return gone();
  }
  const first = !store.data.cars.length;
  const count = store.data.trips.filter(one => one.car === id).length;
  const { plate, kind, start } = old || newCar();
  const draft = draftOf(`car.${id ?? 'new'}`, { plate, kind, start: start === null ? '' : comma(start) });
  const { f } = draft;

  const plateRow = field('자동차 번호', textInput(f.plate, { 'maxLength': MAX.plate, 'placeholder': '예: 12가 3456', 'data-focus': first ? undefined : '' }));
  const kindRow = field('차종', textInput(f.kind, { maxLength: MAX.kind, placeholder: '예: 쏘나타' }));
  const startRow = field('지금 계기판', numberInput(f.start, { placeholder: '예: 45,120' }), { side: unit(), hint: '차가 지금까지 달린 거리입니다. 적어 두면 다음부터는 도착해서 계기판만 적으면 됩니다.' });

  const update = () => {
    [f.plate, f.kind, f.start] = [plateRow, kindRow, startRow].map(({ input }) => input.value);
    draft.keep();
  };
  function save() {
    update();
    const plate = f.plate.trim().replace(/\s+/g, ' ');
    const start = kmOf(f.start.replace(/,/g, ''));
    if (!plate) {
      return plateRow.say('자동차 번호를 적으세요.', true);
    }
    if (Number.isNaN(start)) {
      return startRow.say('계기판의 숫자를 적으세요. 모르면 비워 두세요.', true);
    }
    draft.clear();
    const next = { ...old || newCar(), plate, kind: f.kind.trim(), start };
    putCar(next);
    if (first) {
      return replace('write', { car: next.id });
    }
    back();
    tell(old ? '고쳤습니다.' : `${carText(next)}, 차를 더했습니다.`);
  }

  const view = screen(old ? '차 고치기' : first ? '먼저 차를 적어 주세요' : '차 더하기', '', first && [moveOut(), beforeWriting()],
    form(save,
      h('div.block', plateRow, kindRow, !count && startRow),
      old && button('button.btn.line.del', '이 차 지우기', () => {
        const undo = dropCar(id);
        draft.clear();
        back();
        tell(count ? `${carText(old)}, 운행 ${count}개와 함께 지웠습니다.` : `${carText(old)}, 지웠습니다.`, undo, count > 0);
      }),
      h('div.dock', h('button.btn', { type: 'submit' }, first ? '다음: 운행 적기' : '저장'))));
  view.addEventListener('input', update);
  view.leave = draft.leave;
  return view;
}
