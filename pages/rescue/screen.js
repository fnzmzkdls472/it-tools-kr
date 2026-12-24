// 파일을 고르고, 무엇이었는지와 무엇을 살렸는지를 보고, 고친 파일을 받는 화면
import { HANDED } from '../ask/rules.js';
import { dropping } from '../check/drop.js';
import { josa } from '../phone/core/josa.js';
import { canShare, isIPhone, save, send } from '../phone/core/send.js';
import { button, h } from '../phone/core/ui.js';
import { TYPE, letter } from '../phone/core/xlsx.js';
import { hire } from './run.js';
import { shownAs } from './view.js';
import { LETTERS, RAW, TORN, TYPES, comma, daily, letterNote, losses, reasons, rebuild, refusal, sheetNote, short, tableNotes } from './words.js';

const MIME = { xlsm: 'application/vnd.ms-excel.sheet.macroEnabled.12', csv: 'text/csv', xlsx: TYPE, xls: 'application/vnd.ms-excel' };
const $ = id => document.getElementById(id);
const endOf = name => /\.([a-z0-9]{1,10})$/i.exec(name)?.[1].toLowerCase() ?? '';
const fileOf = ({ name, parts }) => new File(parts, name, { type: MIME[endOf(name)] ?? 'application/octet-stream' });
const list = (kind, items) => items.length > 0 && h(`ul.${kind}`, ...items.map(x => h('li', x)));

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
  const goTo = (place) => {
    place.style.scrollMarginTop = `${Math.max(0, document.querySelector('.top').offsetHeight - 76)}px`; // 좁은 화면에서는 위 띠가 두 줄이다
    place.scrollIntoView?.({ block: 'start' });
  };
  const show = (title, ...kids) => {
    result.replaceChildren(h('div.wrap', title, ...kids));
    result.hidden = false;
    title.focus({ preventScroll: true });
    goTo(result);
  };
  const head = text => h('h2', { tabIndex: -1 }, text);
  const other = () => h('p.v-other', button('button', '다른 파일 고르기', again));
  const part = (id, asked) => { // asked: 신청 칸에 미리 적어 둘 글
    const one = $(id)?.content.cloneNode(true) ?? false;
    one && asked && one.querySelector('a').addEventListener('click', () => {
      try {
        sessionStorage.setItem(HANDED, asked);
      }
      catch {
        // 저장이 막힌 브라우저에서는 신청 칸이 빈 채로 열린다
      }
    });
    return one;
  };

  // ---- 파일을 받는 단추들. 만들어 둔 파일을 누른 자리에서 바로 보내야 공유창이 열린다
  function take(one) {
    const hint = h('p.v-say', { role: 'status' });
    const told = (answer) => {
      hint.textContent = {
        sent: '보낼 곳을 고르셨으면 다 된 것입니다.',
        kept: '저장했습니다. 파일 앱에서 볼 수 있습니다.',
        saved: '내려받았습니다. 다운로드 폴더에 있습니다.',
        hold: '앱 안에서 열린 화면이라 파일을 받을 수 없습니다. 오른쪽 위 메뉴에서 다른 브라우저로 열어 주세요.',
      }[answer] ?? '';
    };
    const share = canShare([one]);
    return [
      h('div.go',
        share && button('button.btn', '보내기', async () => told(await send([one]))),
        button(share ? 'button.btn.line' : 'button.btn', isIPhone() ? '파일에 저장' : '내려받기', async () => told(await save([one])))),
      hint,
    ];
  }
  function done(title, made, lines, back, more) {
    const one = fileOf(made);
    show(head(title), h('p.v-name', one.name), ...take(one), list('v-last', lines.filter(Boolean)),
      h('div.go.v-back', button('button.btn.line', '앞 화면으로', () => back()), button('button.btn.line', '다른 파일 고르기', again)), more);
  }
  // 누르면 만들고, 다 되면 다음 화면으로 간다
  function maker(look, words, worker, plan, next) {
    const error = h('p.v-say.v-bad', { role: 'status' });
    let busy = false;
    const one = button(look, words, async () => {
      if (busy) {
        return;
      }
      busy = true;
      one.textContent = '만들고 있습니다';
      try {
        const made = await worker.make(typeof plan === 'function' ? plan() : plan);
        made ? next(made) : error.textContent = '이 파일에는 담을 값이 없습니다.';
      }
      catch (failed) {
        error.textContent = failed.message === 'big' ? '파일이 너무 커서 만들지 못했습니다. 컴퓨터에서 해 보세요.' : '만들지 못했습니다. 다른 브라우저에서 다시 해 보세요.';
      }
      busy = false;
      one.textContent = words;
    });
    return [one, error];
  }
  const renamed = (source, name, ext) => {
    const now = `${name.replace(/\.[a-z0-9]{1,10}$/i, '')}.${ext}`;
    return () => done('이름을 고쳤습니다', { name: now, parts: [source] }, ['속은 한 글자도 바꾸지 않았습니다. 이름 끝만 고친 파일입니다.'], () => see(name, () => source.arrayBuffer(), source));
  };

  // ---- 못 여는 파일
  function closed(name, info, source) {
    const { title, text, more } = refusal(info);
    show(head(title), h('p.v-name', short(name)), ...text.map(x => h('p.v-text', x)), more && h('p.v-quote', more),
      info.right && h('div.go', button('button.btn', '이름 고쳐서 받기', renamed(source, name, info.right))),
      other(), ['empty', 'zeros', 'gone', 'scrambled', 'other'].includes(info.why) && part('elsewhere'));
  }

  // ---- 시트를 눌러 보는 표
  function sheets(names, draw) {
    const place = h('div.v-view');
    const tabs = names.map((name, i) => button('button', name, () => pick(i), { 'aria-pressed': 'false' }));
    function pick(at) {
      tabs.forEach((x, i) => x.setAttribute('aria-pressed', String(i === at)));
      place.replaceChildren(...[draw(at)].flat().filter(Boolean));
    }
    pick(0);
    return [h('div.v-book', place, names.length > 1 && h('div.v-tabs', { 'role': 'group', 'aria-label': '시트 고르기' }, ...tabs)), place];
  }
  const grid = (heads, lines) => h('div.v-scroll', { 'tabIndex': 0, 'role': 'region', 'aria-label': '파일 앞부분' }, h('table.v-grid', h('thead', h('tr', h('th'), ...heads)), h('tbody', ...lines.map(([n, cells, look]) => h(`tr${look ?? ''}`, h('th', { scope: 'row' }, String(n)), ...cells.map(x => h(/^-?[\d,]+(?:\.\d+)?%?$/.test(x) && !/^0\d/.test(x) ? 'td.v-n' : 'td', x)))))));

  // ---- 엑셀 파일
  function book(name, info, worker, source) {
    const { sheets: all, fine, right, macro } = info;
    const cells = all.reduce((n, x) => n + x.filled, 0);
    const title = fine ? right ? '이름만 고치면 됩니다' : '깨진 곳을 찾지 못했습니다' : cells ? `시트\u00A0${comma(all.length)}장, 칸\u00A0${comma(cells)}개를 살렸습니다` : '시트는 있는데 칸이 모두 비어 있습니다';
    const [why, lost] = fine ? [[], []] : [reasons(info), losses(info)];
    const open = () => {
      const last = [
        '원래 파일은 그대로 두었습니다. 지우지 마세요.',
        lost.length > 0 && '받은 파일을 열어 합계 몇 개를 예전 자료와 견주어 보세요.',
      ];
      const whole = maker('button.btn', fine ? '다시 묶은 파일 받기' : '고친 파일 받기', worker, { as: 'whole' }, made => done('고친 파일을 만들었습니다', made, [...last, macro && '매크로도 들어 있습니다. 이름 끝은 .xlsm 입니다.', '엑셀에서 이 파일도 안 열리면 앞 화면에서 ‘값만 담은 파일’을 받아 보세요.'], open, part('fix')));
      const bare = maker('button.btn.line', '값만 담은 파일 받기', worker, { as: 'bare' }, made => done('값만 담은 파일을 만들었습니다', made, [...last, '계산식 자리에는 마지막에 계산된 값이 들어 있습니다. 색, 테두리, 그림, 차트, 매크로는 빠져 있습니다.', made.raw > 0 && RAW(made.raw)], open, part('fix')));
      show(head(title), h('p.v-name', short(name)),
        ...fine
          ? [
              h('p.v-text', `시트 ${comma(all.length)}장, 칸 ${comma(cells)}개를 끝까지 읽었습니다.${right ? ' 깨진 곳은 없습니다.' : ' 그런데도 엑셀에서 안 열린다면 파일이 아닌 다른 까닭입니다.'}`),
              right && h('p.v-text', `속은 .${right} 인데 이름이 .${info.ext} 로 되어 있습니다. 엑셀은 이름과 속이 다르면 경고를 띄우거나 열지 않습니다.`),
              right && h('div.go', button('button.btn', '이름 고쳐서 받기', renamed(source, name, right))),
              !right && part('others'),
            ]
          : [
              why.length > 0 && h('h3', '왜 안 열렸나'), list('v-list', why),
              info.short && h('p.v-text', '처음 받은 곳에서 다시 받을 수 있으면 그것이 먼저입니다. 그럴 수 없을 때 여기서 살린 것을 쓰세요.'),
              h('h3', '살린 것'),
              h('ul.v-sheets', ...all.map(x => h('li', h('b', x.name), h('span', sheetNote(x))))),
              lost.length > 0 && h('h3', '되살리지 못한 것'), list('v-list.v-lost', lost),
            ],
        cells > 0 && h('h3', '파일 앞부분'),
        cells > 0 && sheets(all.map(x => x.name), at => all[at].view?.lines.length ? [grid(Array.from({ length: all[at].view.wide }, (_, i) => h('th', { scope: 'col' }, letter(i))), all[at].view.lines), all[at].view.more && h('p.v-small', '앞부분만 보입니다. 받은 파일에는 다 들어 있습니다.')] : h('p.v-small', '이 시트에는 적힌 값이 없습니다.'))[0],
        fine
          ? h('details.v-more', h('summary', '그래도 안 열리면'), h('p.v-text', '파일을 다시 묶거나 값만 옮겨 담아 드립니다. 엑셀이 까닭을 말하지 않고 거절할 때 해 보세요.'), h('div.go', whole[0], bare[0]), whole[1], bare[1])
          : cells > 0 && [h('div.go.v-main', whole[0], bare[0])],
        !fine && whole[1], !fine && bare[1],
        !fine && cells > 0 && h('p.v-small', '값만 담은 파일에는 계산식 대신 마지막에 계산된 값이 들어 있고 색과 그림은 없습니다. 고친 파일이 안 열릴 때 쓰세요.'),
        other(), !fine && lost.length > 0 && part('fix', rebuild(info)));
    };
    open();
  }

  // ---- 줄과 칸으로 읽은 파일
  function table(name, info, worker) {
    let [now, types, at, raw] = [info, undefined, 0, false];
    const start = () => now.tables.map(x => x.columns.map(y => y.type));
    types = start();
    const chosen = () => raw ? now.tables.map(x => x.columns.map(() => 'text')) : types;
    const open = (again = false) => {
      const { tables, letters, from, cut } = now;
      const rows = tables.reduce((n, x) => n + Math.max(0, x.count - Math.max(0, x.head + 1)), 0);
      const lines = tables.flatMap(x => tableNotes(x, tables.length > 1));
      const spoilt = from === 'text' ? tables[0].spoilt : [];
      const draw = (i) => {
        at = i;
        const { columns, view, head: top, count } = tables[i];
        const picks = chosen()[i];
        const body = h('div');
        function kind(c) {
          return h('select', {
            'aria-label': `${columns[c].name || letter(c)} 칸을 무엇으로 넣을지`,
            'disabled': raw,
            'onchange': (event) => {
              types[i][c] = event.target.value;
              picks[c] = event.target.value;
              fill();
              body.querySelectorAll('thead select')[c]?.focus();
            },
          }, ...Object.entries(TYPES).map(([key, words]) => h('option', { value: key, selected: picks[c] === key }, words)));
        }
        function fill() {
          const shown = view.map((cells, k) => [k + 1, columns.map((x, c) => {
            const type = picks[c];
            return k <= top || cells[c] === undefined ? String(cells[c] ?? '') : String(shownAs(cells[c], { type, form: type === x.type ? x.form : x.forms[type] ?? '' }));
          }), k === top ? '.v-top' : '']);
          const heads = columns.map((x, c) => h('th', { scope: 'col' }, h('span', letter(c)), kind(c)));
          const old = body.firstChild?.scrollLeft ?? 0;
          body.replaceChildren(grid(heads, shown));
          body.firstChild.scrollLeft = old;
        }
        fill();
        return [body, count > view.length && h('p.v-small', `앞의 ${view.length}줄만 보입니다. 받은 파일에는 ${comma(count)}줄이 다 들어 있습니다.`)];
      };
      const [frame, place] = sheets(tables.map(x => x.name), draw);
      const all = h('label.v-all', h('input', {
        type: 'checkbox',
        checked: raw,
        onchange: (event) => {
          raw = event.target.checked;
          place.replaceChildren(...draw(at).filter(Boolean));
        },
      }), h('span', '모든 칸을 글자 그대로 넣기'));
      const plan = as => () => ({ as, types: chosen() });
      const last = ['원래 파일은 그대로 있습니다.', '더하거나 평균을 낼 칸이 글자로 들어갔으면 앞 화면에서 그 칸을 숫자로 바꿔 다시 받으세요.'];
      const excel = maker('button.btn', '엑셀 파일로 만들기', worker, plan('xlsx'), made => done('엑셀 파일을 만들었습니다', made, last, open, part('sheet', daily(now))));
      const csv = maker('button.btn.line', 'CSV로 만들기', worker, plan('csv'), made => done('CSV 파일을 만들었습니다', made, ['엑셀에서 바로 열어도 한글이 깨지지 않습니다. 다만 CSV를 엑셀에서 바로 열면 맨 앞의 0은 여전히 지워질 수 있습니다.'], open, part('sheet', daily(now))));
      const old = maker('button', '옛 방식(CP949) CSV로 만들기', worker, plan('old'), made => done('옛 방식 CSV 파일을 만들었습니다', made, ['오래된 프로그램이나 사이트에 올릴 때 쓰는 파일입니다.', made.lost > 0 && `옛 방식에 없는 글자 ${comma(made.lost)}자는 ? 로 적었습니다.`], open, part('sheet', daily(now))));
      const below = h('h3', '이렇게 들어갑니다');
      const choose = letters && h('details.v-more', { open: letters.lost > 0 || now.want !== undefined },
        h('summary', '한글이 아직 이상하게 보이면'),
        h('p.v-text', '다른 방식으로 다시 읽어 볼 수 있습니다.'),
        h('select.v-letters', {
          'aria-label': '한글을 적은 방식',
          'onchange': async (event) => {
            const want = event.target.value;
            now = { ...await worker.make({ as: 'look', letters: want }), want };
            types = start();
            open(true);
          },
        }, ...LETTERS.map(([key, words]) => h('option', { value: key, selected: (now.want ?? '') === key }, words))));
      show(head(`${comma(rows)}줄, ${comma(Math.max(...tables.map(x => x.size)))}칸짜리 표로 읽었습니다`), h('p.v-name', short(name)),
        letterNote(letters) && h('p.v-text', letterNote(letters)),
        cut && h('p.v-text', TORN),
        list('v-list', lines),
        spoilt.length > 0 && [h('h3', '엑셀에서 바로 열면 이렇게 바뀝니다')],
        spoilt.length > 0 && h('div.table', h('table.v-swap', h('thead', h('tr', h('th', { scope: 'col' }, '칸'), h('th', { scope: 'col' }, '파일에 적힌 것'), h('th', { scope: 'col' }, '엑셀에서 바로 열면'))), h('tbody', ...spoilt.slice(0, 6).map(x => h('tr', h('th', { scope: 'row' }, x.name || '이름 없는 칸'), h('td', x.from), h('td', x.to)))))),
        spoilt.length > 0 && h('p.v-small', '여기서 만든 엑셀 파일에는 적힌 그대로 들어갑니다.'),
        below, frame, all,
        h('div.go.v-main', excel[0], tables.length === 1 && csv[0]), excel[1], csv[1],
        tables.length === 1 && h('p.v-other', old[0]), old[1],
        choose, other());
      if (again) { // 글자 방식을 바꾼 뒤에는 바뀐 표부터 보인다
        goTo(below);
        result.querySelector('.v-letters')?.focus({ preventScroll: true });
      }
    };
    open();
  }

  // ---- 파일 하나를 연다. source: 이름만 고쳐 줄 때 쓸 원래 파일
  async function see(name, load, source) {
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
      const bytes = new Uint8Array(await load());
      const kept = source ?? new Blob([bytes]);
      file.value = ''; // 같은 파일을 다시 골라도 되게
      const worker = hire(code, bytes, () => {}, { name });
      mine.stop = worker.stop;
      const info = await worker.info;
      if (job !== mine) {
        return;
      }
      say(`${josa(short(name), '을', '를')} 다 보았습니다. 아래에 적었습니다.`);
      ({ shut: closed, book, table })[info.is](name, info, info.is === 'shut' ? kept : worker, kept);
    }
    catch (error) {
      if (job !== mine) {
        return;
      }
      job = undefined;
      result.hidden = true;
      if (error.why === 'net') {
        say('본보기를 받지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요.', true);
      }
      else {
        const { title, text } = refusal({ why: error.message === 'big' ? 'big' : 'stuck' });
        say(`${title}. ${text[0]}`, true);
      }
    }
    drop.classList.remove('busy');
  }
  const choose = one => one && see(one.name, () => new Response(one).arrayBuffer(), one);

  file.addEventListener('change', () => choose(file.files[0]));
  $('pick').addEventListener('click', again);
  $('try').addEventListener('click', ({ target: { dataset } }) => see(dataset.name, async () => {
    const answer = await fetch(dataset.file).catch(() => undefined);
    if (!answer?.ok) {
      throw Object.assign(new Error('net'), { why: 'net' });
    }
    return answer.arrayBuffer();
  }));
  dropping(drop, choose);
  drop.classList.add('ready');
}
