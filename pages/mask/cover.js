// 신청 칸(ask/pick.js)과 신청 열기(ask/desk.js)에서 엑셀 하나를 살피고 가린다.
// 신청 열기에서는 작업자(worker)를 띄울 수 없게 막아 두어서, 여기서는 늘 쪽 안에서 바로 한다
import { full } from '../ask/full.js';
import { shut } from '../check/words.js';
import { josa } from '../phone/core/josa.js';
import { button, h } from '../phone/core/ui.js';
import { fileOf } from './file.js';
import { panel, remains } from './panel.js';
import { hire } from './run.js';
import { who } from './who.js';

export const isExcel = name => /\.xls[xm]$/i.test(name);

// 파일 하나를 읽어 둔다. told: 한 줄로 알릴 글('' 이면 알릴 것이 없다), sure: 여러 사람을 모아 적은 파일이다
export function look(blob) {
  const job = blob.arrayBuffer().then(bytes => hire('', new Uint8Array(bytes)));
  const info = job.then(x => x.info);
  const told = info.then((found) => {
    const { names, sure, done } = who(found);
    const list = names.length && josa(names.join(', '), '이', '가');
    return { sure, text: !names.length ? done ? '이미 가린 파일입니다.' : '' : sure ? `${list} 든 파일입니다. 가리기를 눌러 주세요.` : `${list} 적힌 칸이 있습니다. 손님 것이면 가리기를 눌러 주세요.` };
  }).catch(error => ({ sure: false, text: shut(error.message) }));
  return { info, told, make: plan => job.then(x => x.make(plan)) };
}

// 화면을 가득 열고, 바꾸면 새 파일을, 그만두면 null 을 돌려준다
export function cover(name, job) {
  return full((close) => {
    const said = h('p.x-say', { role: 'status' });
    const see = h('div.mask-see.x-see', h('p', '파일을 읽고 있습니다.'));
    let board;
    let asked = false; // 번호가 남았다고 한 번 알렸다
    const make = button('button.btn', '이대로 바꾸기', async () => {
      if (board.empty()) {
        said.textContent = '바꿀 것을 하나 넘게 켜거나, 가릴 말을 적어 주세요.';
        return;
      }
      make.disabled = true;
      said.textContent = '바꾸고 있습니다.';
      try {
        const made = await job.make(board.plan(name));
        if (remains(made.still) && !asked) {
          asked = true;
          said.textContent = `${remains(made.still)} 번호가 맞으면 위에서 그 열을 켜 주세요. 번호가 아니면 한 번 더 누르세요.`;
          make.disabled = false;
          return;
        }
        close(fileOf(made));
      }
      catch {
        said.textContent = '바꾸지 못했습니다. 파일이 너무 크면 시트를 나누어 저장한 뒤 하나씩 골라 주세요.';
        make.disabled = false;
      }
    });
    make.disabled = true;
    job.info.then((info) => {
      board = panel(info, {
        ways: false,
        own: true,
        change: () => {
          said.textContent = '';
          asked = false;
        },
      });
      see.replaceChildren(h('p', '켜진 것이 지어낸 것으로 바뀝니다. 칸의 자리와 식은 그대로입니다.'), board.view);
      make.disabled = false;
    }).catch(error => see.replaceChildren(h('p', shut(error.message))));
    return { title: '가릴 것을 봐 주세요', label: '엑셀에서 가릴 것 고르기', see, acts: h('div.x-acts', said, make) };
  });
}
