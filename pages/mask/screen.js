// 파일을 고르고, 무엇을 가릴지 정하고, 가린 파일을 받는 화면
import { dropping } from '../check/drop.js';
import { onward, shut } from '../check/words.js';
import { josa } from '../phone/core/josa.js';
import { canShare, isIPhone, save, send } from '../phone/core/send.js';
import { button, h } from '../phone/core/ui.js';
import { fileOf } from './file.js';
import { panel, remains } from './panel.js';
import { hire } from './run.js';

const CSV = '글자만 든 파일(CSV)입니다. 엑셀 파일로 바꾼 다음 다시 골라 주세요.';
const $ = id => document.getElementById(id);
const comma = n => n.toLocaleString('ko-KR');
const short = name => name.length > 34 ? `${name.slice(0, 22)}…${name.slice(-10)}` : name;

export function start(code) {
  const [drop, file, said, result] = ['drop', 'file', 'said', 'result'].map($);
  let job; // 지금 보고 있는 파일

  const say = (text, bad = false) => {
    said.replaceChildren(...[text].flat());
    said.classList.toggle('bad', bad);
  };
  const again = () => {
    file.value = '';
    file.click();
  };
  const show = (title, ...kids) => {
    result.replaceChildren(h('div.wrap', title, ...kids));
    result.hidden = false;
    title.focus({ preventScroll: true });
    result.style.scrollMarginTop = `${Math.max(0, document.querySelector('.top').offsetHeight - 76)}px`; // 좁은 화면에서는 위 띠가 두 줄이다
    result.scrollIntoView?.({ block: 'start' });
  };
  const head = text => h('h2', { tabIndex: -1 }, text);

  // ---- 다 만들었다
  function done(name, made, info, back) {
    const one = fileOf(made);
    const hint = h('p.x-say', { role: 'status' });
    const told = (answer) => {
      hint.textContent = {
        sent: '보낼 곳을 고르셨으면 다 된 것입니다.',
        kept: '‘파일에 저장’을 고르셨으면 파일 앱에 있습니다.',
        saved: '내려받았습니다. 다운로드 폴더에 있습니다.',
        hold: '앱 안에서 열린 화면이라 파일을 받을 수 없습니다. 오른쪽 위 메뉴에서 다른 브라우저로 열어 주세요.',
      }[answer] ?? '';
    };
    const share = canShare([one]);
    show(head('가린 파일을 만들었습니다'),
      h('p.name', one.name),
      h('p.x-count', made.cells ? `칸 ${comma(made.cells)}곳을 바꿨습니다. 고르신 파일은 그대로 있습니다.` : '칸은 바뀐 것이 없고, 만든 사람 이름처럼 파일에 딸린 것만 지웠습니다.'),
      made.left.length > 0 && h('p.x-warn', `아직 남은 것이 있습니다: ${made.left.slice(0, 5).map(x => short(x)).join(', ')}. 엑셀에서 열어 직접 지워 주세요.`),
      remains(made.still) && h('p.x-warn', `${remains(made.still)} 번호가 맞으면 ‘다시 고르기’에서 그 열을 켜거나, 엑셀에서 열어 직접 지워 주세요.`),
      h('div.go',
        share && button('button.btn', '보내기', async () => told(await send([one]))),
        button(share ? 'button.btn.line' : 'button.btn', isIPhone() ? '파일에 저장' : '내려받기', async () => told(await save([one])))),
      hint,
      h('ul.x-last',
        h('li', '보내기 전에 한 번 열어 보세요. 별명이나 사연처럼 사람만 알아보는 것은 찾지 못합니다.'),
        info.others.some(x => x.note) && h('li', '비고나 메모에 적힌 말은 이름과 번호만 바뀝니다. 나머지 말은 켜신 것만 바뀝니다.'),
        made.tabs.length > 0 && h('li', `시트 이름 ${made.tabs.length}개도 바뀌었습니다.`),
        info.macros && h('li', '매크로는 그대로 들어 있습니다.')),
      h('div.go', button('button.btn.line', '다시 고르기', back), button('button.btn.line', '다른 파일 가리기', again)),
      $('fix')?.content.cloneNode(true));
  }

  // ---- 무엇을 가릴지 고른다
  function choose(name, info, worker) {
    const error = h('p.x-say', { role: 'status' });
    let busy = false;
    const make = button('button.btn', '가린 파일 만들기', () => go());
    const board = panel(info, {
      change: () => {
        make.setAttribute('aria-disabled', String(board.empty()));
        error.textContent = '';
      },
    });
    const kinds = info.groups.length || info.mixed.count || info.said.length;
    function open() {
      show(head(kinds ? '이것을 바꿉니다' : '가릴 것을 골라 주세요'),
        h('p.name', short(name)),
        board.view,
        h('div.x-end', make, error),
        h('p.fine', button('button', '다른 파일 고르기', again)));
    }
    async function go() {
      if (busy) {
        return;
      }
      if (board.empty()) {
        error.textContent = '바꿀 것을 하나 넘게 켜거나, 가릴 말을 적어 주세요.';
        return;
      }
      busy = true;
      make.textContent = '만들고 있습니다';
      try {
        const made = await worker.make(board.plan(name));
        done(name, made, info, open);
      }
      catch (failed) {
        error.textContent = failed.message === 'big' ? '파일이 너무 커서 만들지 못했습니다. 컴퓨터에서 해 보시거나, 시트를 나누어 저장한 뒤 하나씩 해 주세요.' : '만들지 못했습니다. 다른 브라우저에서 다시 해 보세요.';
      }
      busy = false;
      make.textContent = '가린 파일 만들기';
    }
    open();
  }

  // ---- 파일 하나를 연다
  const see = async (name, load) => {
    job?.stop();
    const mine = { stop: () => {} };
    job = mine;
    drop.classList.add('busy');
    say(['읽고 있습니다. ', button('button', '그만두기', () => {
      mine.stop();
      if (job === mine) {
        job = undefined;
        drop.classList.remove('busy');
        say('');
      }
    })]);
    try {
      if (/\.csv$/i.test(name)) {
        throw Object.assign(new Error('csv'), { why: 'csv' });
      }
      const bytes = new Uint8Array(await load());
      file.value = ''; // 같은 파일을 고쳐서 다시 골라도 되게
      const worker = hire(code, bytes, (i, all, sheet) => {
        job === mine && said.firstChild.replaceWith(`${sheet} 시트를 읽고 있습니다(${i + 1}/${all}). `);
      });
      mine.stop = worker.stop;
      const info = await worker.info;
      if (job !== mine) {
        return;
      }
      say(`${josa(short(name), '을', '를')} 다 읽었습니다. 무엇을 가릴지는 아래에서 고르세요.`);
      choose(name, info, worker);
    }
    catch (error) {
      if (job !== mine) {
        return;
      }
      job = undefined;
      result.hidden = true;
      const why = error.why ?? error.message;
      const [href, text] = onward(why) ?? [];
      say(why === 'net' ? '본보기를 받지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요.' : [`${why === 'csv' ? CSV : shut(why)} `, ...href ? [h('a', { href }, text)] : []], true);
    }
    drop.classList.remove('busy');
  };
  const take = (one) => {
    one && see(one.name, () => new Response(one).arrayBuffer());
  };

  file.addEventListener('change', () => take(file.files[0]));
  $('pick').addEventListener('click', again);
  $('try').addEventListener('click', event => see('본보기 고객 명단.xlsx', async () => {
    const answer = await fetch(event.target.dataset.file).catch(() => undefined);
    if (!answer?.ok) {
      throw Object.assign(new Error('net'), { why: 'net' });
    }
    return answer.arrayBuffer();
  }));
  dropping(drop, take);
  drop.classList.add('ready');
}
