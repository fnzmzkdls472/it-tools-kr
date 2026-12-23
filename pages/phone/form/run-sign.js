// 눌러 보는 본보기(/custom/sign). 직원이 회원권을 고르고 손님에게 건네, 서명한 종이가 나오는 데까지 해 본다. 아무것도 저장하지 않는다
import { fileName, save } from '../core/send.js';
import { back, button, h, start } from '../core/ui.js';
import membership from '../forms/membership.js';
import { build } from './form.js';
import { guarded, guest, hand, read } from './guest.js';
import { openKeep } from './keep.js';
import { fileOn } from './look.js';
import { papers, zoom } from './out.js';
import { screen, whereSaved } from './parts.js';
import { sign, thanks } from './sign.js';
import { allOf, dropSign, isSigned, now, us, whole } from './state.js';
import { fields } from './write.js';

const ID = 'sample';
const signed = () => isSigned(now.keep.docs.get(ID));

function home() {
  const view = fields(ID, { who: 'staff' });
  setTimeout(() => { // 다 해 보고 돌아왔으면 다시 해 볼 수 있게 서명만 지운다. 종이로 가는 길에 잠깐 거친 것이면 그대로 둔다
    if (signed() && view.isConnected) {
      dropSign(ID);
    }
  });
  return h('section.screen',
    h('h2.step', '2. 직원이 회원권을 고릅니다'),
    h('p.say', '노란 칸을 눌러 바꿔 보세요. 금액은 저절로 나옵니다.'),
    view,
    h('h2.step', '3. 손님에게 건넵니다'),
    h('p.say', '손님이 적을 것만 큰 글씨로 나옵니다. 예시 답을 채워 두었으니, 넘겨 보시고 손가락으로 서명해 보세요.'),
    button('button.btn', '손님 화면 열어 보기', () => view.check('staff') && hand(ID)),
    h('p.small', '서명한 다음 직원 단추를 꾹 누르면 종이가 나옵니다. 여기서 적은 것은 어디에도 저장되지 않습니다.'));
}

// PDF 까지 받아 볼 수 있어야 그 태블릿에서 다 되는지 안다. 공유창은 누른 바로 그때만 열려서 파일을 먼저 만들어 둔다
function trying(picture) {
  const say = h('p.small', { role: 'status' });
  let file;
  const press = button('button.btn.line', 'PDF로 저장해 보기', async () => {
    const how = await save([file]);
    say.textContent = { closed: '', hold: '이 앱 안에서는 저장할 수 없습니다. 크롬이나 사파리에서 이 화면을 열어 보세요.' }[how] ?? whereSaved(how);
  }, { disabled: true });
  picture.ready.then(({ pdf }) => {
    file = new File([pdf], `${fileName(fileOn(now.form, allOf(ID)))}.pdf`, { type: 'application/pdf' });
    press.disabled = false;
  }, () => {});
  return [press, say];
}

function sheet() {
  if (!signed()) { // 처음 화면으로 갔다가 앞으로 가기로 다시 왔다
    back();
    return h('div');
  }
  const picture = papers(`${ID} ${now.turn}`, now.form, { ...us(), ...whole(ID) });
  return screen('4. 종이 한 장으로 나옵니다',
    h('p.say', '방금 하신 서명이 들어갔습니다. 빠진 칸이 없고, 못 알아볼 글씨도 없습니다.'),
    picture,
    h('p.small', '그림을 누르면 크게 보입니다. 진짜 서류에서는 손님께도 여기서 바로 보내 드립니다.'),
    trying(picture),
    h('h2', '우리 가게 양식으로 만들려면'),
    h('p.say', '쓰던 종이를 사진으로 보내 주세요. 값과 걸리는 날을 먼저 알려 드립니다. 물어보시는 데는 돈이 들지 않습니다.'),
    h('a.btn', { href: '/custom#ask' }, '양식 보내고 값 물어보기'),
    button('button.btn.line', '처음부터 다시 해 보기', () => back()));
}

openKeep('sample-sign', { hold: true }).then((keep) => {
  const form = build(membership);
  Object.assign(now, { form, def: membership, keep });
  const { '회원 서명': _, ...values } = form.example;
  keep.put({ id: ID, v: form.v, made: 0, at: 0, values });
  start({ root: document.getElementById('app'), first: 'home', screens: guarded({ home, guest, read, sign, thanks, sheet, zoom }) });
});
