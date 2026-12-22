// 적은 서류 보관하기: 모두 파일 하나로 저장해 두고, 다른 휴대폰에서 불러온다
import { clock, date, korean, today } from '../core/day.js';
import { canShare, fileName, save, send } from '../core/send.js';
import { button, h, refresh, toast } from '../core/ui.js';
import { home, screen, whereSaved } from './parts.js';
import { now } from './state.js';

function dayOf(ms) {
  const x = new Date(ms);
  return korean(date(x.getFullYear(), x.getMonth() + 1, x.getDate()));
}

export function backup() {
  const { form, keep } = now;
  const { us, forms, filed, loaded } = keep.rest;
  const some = keep.docs.size > 0 || Object.values(us ?? {}).some(Boolean); // 새 휴대폰에서 불러오러 온 사람에게는 저장할 것이 없다
  const saved = h('p.say', { role: 'status' }, filed ? `마지막으로 보관한 날은 ${dayOf(filed)}입니다.` : '아직 보관한 적이 없습니다.');
  const buttons = h('div');

  // 공유창은 누른 바로 그때만 열려서, 파일을 미리 만들어 둔다
  async function prepare() {
    const parts = await keep.pack({
      guide: `too-liz.com 휴대폰 서류 '${form.name}'의 자료 파일입니다. 고치지 말고 그대로 두세요. 휴대폰을 바꾸거나 적은 서류가 사라졌을 때, 같은 양식을 열고 '전에 쓰던 자료 불러오기'에서 이 파일을 고르면 됩니다.`,
      title: form.name,
      us,
      forms,
    });
    const file = new File(parts, `${fileName(`${form.name} 자료 ${today()} ${clock()}`)}.txt`, { type: 'text/plain' });
    const act = how => () => how([file]).then((result) => {
      if (result === 'hold') {
        saved.textContent = '이 앱 안에서는 파일로 저장할 수 없습니다. 필요한 서류를 하나씩 열어 그림으로 저장하세요.';
      }
      else if (result !== 'closed') {
        keep.set('filed', Date.now());
        saved.textContent = result === 'sent'
          ? '보낸 곳에 파일이 왔는지 확인하세요. 카카오톡 파일은 시간이 지나면 받을 수 없습니다. 메일로도 보내거나 휴대폰에 저장해 두세요.'
          : whereSaved(result);
      }
    });
    const share = canShare([file]);
    const size = file.size > 1e6 ? `, ${Math.round(file.size / 1e6)}MB` : ''; // 사진이 많으면 메일로 보내지 못할 만큼 커진다
    buttons.replaceChildren(
      h('p.small', `서류 ${keep.docs.size}장${size}입니다.`),
      ...(share ? [button('button.btn', '메일이나 카카오톡으로 나에게 보내기', act(send))] : []),
      button(share ? 'button.btn.line' : 'button.btn', '이 휴대폰에 파일로 저장', act(save)));
  }
  if (some) {
    buttons.append(h('p.small', '파일을 만들고 있습니다.'));
    prepare().catch(() => buttons.replaceChildren(h('p.say.minus', '파일을 만들지 못했습니다. 다른 창을 닫고 이 화면을 다시 열어 주세요.')));
  }

  const undo = async () => {
    await keep.restore();
    now.turn++;
    refresh();
  };
  const wrong = h('p.say.minus', { role: 'status' });
  const input = h('input', { type: 'file', accept: '.txt,text/plain' });
  input.addEventListener('change', async () => {
    const [file] = input.files;
    input.value = '';
    wrong.textContent = '';
    try {
      const added = await keep.load(file);
      now.turn++;
      added ? toast(`서류 ${added}장을 불러왔습니다.`, undo) : toast('새로 불러올 서류가 없습니다. 모두 이미 있는 것입니다.');
      home();
    }
    catch ({ message }) {
      wrong.textContent = message;
    }
  });

  return screen(some ? '적은 서류 보관하기' : '전에 쓰던 자료 불러오기',
    some && [
      h('p.say', '적은 서류는 이 휴대폰에만 있습니다. 휴대폰을 잃어버리거나 바꾸면 사라지니 가끔 보관해 두세요.'),
      buttons,
      saved,
      h('p.small', '적은 서류가 모두 들어 있습니다. 다른 사람에게 보내지 마세요.'),
      h('h2', '전에 쓰던 자료 불러오기'),
    ],
    h('p.say', some
      ? '파일에 든 서류가 지금 서류에 더해집니다. 같은 서류가 있으면 나중에 고친 것을 남깁니다.'
      : `전에 쓰던 휴대폰이나 브라우저에서 보관한 파일을 고르세요. 파일 이름은 '${form.name} 자료'로 시작합니다.`),
    h('p.small', '카카오톡이나 메일로 받은 파일은 먼저 휴대폰에 저장한 다음 고르세요.'),
    h(some ? 'label.btn.line' : 'label.btn', input, '파일 고르기'),
    wrong,
    loaded && [
      button('button.btn.line', `${dayOf(loaded)}에 불러온 서류 빼기`, () => undo().then(() => toast('불러온 서류를 뺐습니다.'))),
      h('p.small', '불러온 뒤에 고친 서류와 새로 쓴 서류는 그대로 둡니다.'),
    ]);
}
