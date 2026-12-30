// 적은 것 보관하기: 꺼내 두기, 다시 불러오기, 바꾸거나 지우기 전으로 되돌리기. localStorage(store.js)에 적는 도구들이 함께 쓴다
import { clock, full, isDay, korean, today } from './day.js';
import { eul } from './josa.js';
import { copyButton, link, whereSaved } from './local.js';
import { canShare, fileName, inApp, isIPhone, save, send } from './send.js';
import { back, button, field, forget, h, refresh, toast } from './ui.js';

const dayWord = day => (day.slice(0, 4) === today().slice(0, 4) ? korean : full)(day);
const textFile = (name, text) => new File(['\uFEFF', text], `${fileName(name)}.txt`, { type: 'text/plain' }); // 첫 글자는 한글이 깨지지 않게 하는 표시다

// 보관한 글을 받는 자리: 파일을 고르거나 복사한 글을 붙여 넣는다. read(글, 파일인지) 를 부른다
export function textIn(look, read) {
  const input = h('input', { type: 'file', accept: '.txt,text/plain' });
  input.addEventListener('change', async () => {
    const text = await input.files[0].text().catch(() => '');
    input.value = '';
    read(text, true);
  });
  const paste = h('textarea', { rows: 2, autocomplete: 'off', placeholder: '여기를 길게 눌러 붙여 넣으세요' });
  paste.addEventListener('input', () => {
    if (paste.value.length > 40) { // 손으로 친 것이 아니라 붙여 넣은 것이다
      const text = paste.value;
      paste.value = '';
      read(text, false);
    }
  });
  return [h(look, input, '파일 고르기'), h('div.block.paste', field('복사한 글', paste))];
}

// store: 자료, screen 과 tell: frame() 이 준 것
// name: 자료 파일의 이름 앞에 붙는 말('거래명세서'), some(자료): 꺼내 둘 것이 있는지, size(자료): 얼마나 들었는지
// newest(자료): 마지막으로 적은 날, secret: 남에게 보내지 말라는 말
// revive: 도구가 지우면서 맡긴 것을 되살리는 줄. (맡긴 것, 언제, at) => [글, 작은 글, 누르면 할 일]
export function keeper({ store, screen, tell, name, some: has, size, newest, secret, revive }) {
  // 치워 둔 자료로 바꾼다. 지금 것이 대신 치워지므로 또 되돌릴 수 있다
  function restore(at) {
    try {
      const old = store.restore(at);
      tell(`되돌렸습니다. ${size(store.data)}입니다.`, old && (() => restore(old)));
    }
    catch (error) {
      toast(error.message);
    }
  }

  // ---- 꺼내 두기
  function takeOut() {
    const file = () => textFile(`${name} 자료 ${today()} ${clock()}`, store.text());
    const share = canShare([file()]);
    const download = !inApp() || (share && isIPhone()); // 다른 앱 안에서는 파일을 받을 수 없다. 아이폰은 공유창에서 저장할 수 있다
    const say = h('p.say', { role: 'status' }, store.filed ? `마지막으로 보관한 날은 ${dayWord(store.filed)}입니다.` : '아직 보관한 적이 없습니다.');
    const act = how => () => how([file()]).then((result) => {
      if (result === 'closed') {
        return;
      }
      if (result !== 'hold') {
        store.setFiled(today());
      }
      say.textContent = {
        hold: '이 앱 안에서는 파일로 저장할 수 없습니다. 위의 \'적은 것 복사하기\'를 쓰세요.',
        sent: '보낸 곳에 파일이 왔는지 확인하세요. 카카오톡 파일은 시간이 지나면 받을 수 없습니다. 메일로도 보내거나 휴대폰에 저장해 두세요.',
      }[result] ?? whereSaved(result);
    });
    const look = first => (first ? 'button.btn' : 'button.btn.line');
    return [
      h('p.say', '적은 것은 이 휴대폰에만 있습니다. 휴대폰을 잃어버리거나 바꾸면 사라지니 가끔 보관해 두세요.'),
      share && button(look(true), '메일이나 카카오톡으로 나에게 보내기', act(send)),
      download && button(look(!share), '이 휴대폰에 파일로 저장', act(save)),
      (!share || inApp()) && copyButton(look(!share && !download), '적은 것 복사하기', store.text, '복사했습니다. 다른 브라우저에서 연 다음 \'전에 쓰던 자료 불러오기\'에 붙여 넣으세요. 보관만 하려면 메일로 나에게 보내세요.'),
      say,
      h('p.small', secret),
    ];
  }

  // ---- 다시 불러오기: 파일을 고르거나 복사한 글을 붙여 넣는다
  function bringIn(some) {
    const wrong = h('p.say.minus', { role: 'status' });
    const read = (text, isFile) => {
      try {
        const { saved, old } = store.load(text);
        const day = saved.slice(0, 10);
        if (isFile && isDay(day)) { // 그 파일이 있으니 그날 보관한 것으로 친다
          store.setFiled(day);
        }
        const last = newest(store.data);
        if (some && !old) {
          tell('지금 적혀 있는 것과 같은 자료입니다.');
        }
        else {
          tell([
            `${eul(size(store.data))} 불러왔습니다.`,
            isDay(day) && `${dayWord(day)}${saved.slice(10)}에 보관한 것입니다.`,
            last && `마지막으로 적은 날은 ${dayWord(last)}입니다.`,
          ].filter(Boolean).join(' '), old && (() => restore(old)), true);
        }
        forget();
        back(Number.POSITIVE_INFINITY);
      }
      catch (error) {
        wrong.textContent = error.message;
      }
    };
    return [
      some && h('h2', '전에 쓰던 자료 불러오기'),
      h('p.say', some
        ? '지금 적혀 있는 것이 불러온 것으로 바뀝니다. 지금 것은 따로 남겨 두어서 되돌릴 수 있습니다.'
        : `전에 쓰던 휴대폰이나 브라우저에서 보관한 파일을 고르세요. 파일 이름은 '${name} 자료'로 시작합니다.`),
      h('p.small', '카카오톡이나 메일로 받은 파일은 먼저 휴대폰에 저장한 다음 고르세요.'),
      ...textIn(some ? 'label.btn.line' : 'label.btn', read),
      wrong,
    ];
  }

  // ---- 되돌리기: 통째로 바꾸기 전의 자료와 지운 것
  function putBack() {
    const { olds, broken } = store;
    const when = at => dayWord(today(new Date(at)));
    const rows = olds.map(({ at, box, value }) => (box
      ? link(`${when(at)}에 바꾸기 전 자료로 되돌리기`, `${size(box.data)}. 지금 적혀 있는 것은 따로 남겨 둡니다`, () => {
        restore(at);
        refresh();
      })
      : link(...revive(value, when(at), at))));
    if (broken) {
      rows.push(link('읽지 못한 글을 파일로 저장하기', `${when(broken.at)}에 보니 망가져 있던 글입니다`, async () => {
        const result = await save([textFile(`읽지 못한 ${name} 자료 ${today(new Date(broken.at))}`, broken.text)]);
        if (result !== 'closed') {
          toast(result === 'hold' ? '이 앱 안에서는 파일로 저장할 수 없습니다.' : whereSaved(result));
        }
      }));
    }
    return rows.length > 0 && [h('h2', '바꾸거나 지우기 전으로 되돌리기'), h('div.more', rows)];
  }

  return () => {
    const some = has(store.data); // 새 휴대폰에서 불러오러 온 사람에게는 꺼내 둘 것이 없다
    return screen(some ? '적은 것 보관하기' : '전에 쓰던 자료 불러오기', '', some && takeOut(), bringIn(some), putBack());
  };
}
