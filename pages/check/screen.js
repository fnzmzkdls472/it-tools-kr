// 파일을 고르고 결과를 보는 화면. 파일에서 온 글은 모두 글자로만 넣는다(태그로 읽지 않는다)
import { HANDED } from '../ask/rules.js';
import { copy } from '../phone/core/send.js';
import { button, h } from '../phone/core/ui.js';
import { marks } from './marks.js';
import { run } from './run.js';
import { shut } from './words.js';

const FEW = 5; // 칸 주소는 이만큼만 먼저 편다
const RANKS = [[3, '꼭 보세요'], [2, '확인해 보세요'], [1, '알아 두세요']];

const $ = id => document.getElementById(id);
const count = (cards, rank) => cards.filter(x => x.rank === rank).length;

// 받침이 있는 이름이든 없는 이름이든 되게 쓴다
const short = name => name.length > 34 ? `${name.slice(0, 22)}…${name.slice(-10)}` : name;
// 긴 식은 괄호와 쉼표 뒤에서 줄이 바뀌게 한다
const broken = text => (text.match(/[^(,]*[(,]|[^(,]+$/g) ?? []).flatMap(x => [x, h('wbr')]);

// ---- 결과를 글로. 카카오톡이나 메일로 보내기 좋게
export function letter(name, one) {
  const list = RANKS.flatMap(([rank, title]) => {
    const cards = one.cards.filter(x => x.rank === rank);
    return cards.length
      ? [`■ ${title}`, ...cards.flatMap(card => [
      `- ${card.title}`,
      ...card.lines.map(x => `  ${x}`),
      ...card.places.length ? [`  칸: ${card.places.slice(0, 10).map(x => x.copy).join(', ')}${card.places.length + card.more > 10 ? ` 등 ${card.places.length + card.more}곳` : ''}`] : [],
      ...card.swap ? [`  ${card.swap.at} 칸에 넣을 식: ${card.swap.to}`] : [],
        ]), '']
      : [];
  });
  return [`${name} 엑셀 파일 검사`, one.seen, '', ...list, ...one.errors ? [one.errors, ''] : [], 'too-liz.com/excel/check'].join('\n');
}

// 신청 칸으로 넘길 글. 파일에 적힌 내용은 넣지 않는다
export function request(cards) {
  const list = cards.filter(x => x.rank > 1).map(x => `- ${x.title}`);
  const shown = Array.from(new Set(list)).slice(0, 15);
  return ['엑셀 파일 검사에서 이런 것이 나왔습니다.', ...shown, ...list.length > shown.length ? ['- 그 밖에 더 있음'] : [], '', '이 파일을 고쳐 주세요.', ''].join('\n');
}

export function start(code) {
  const [drop, file, said, result] = ['drop', 'file', 'said', 'result'].map($);
  const flash = h('p.flash', { role: 'status', hidden: true });
  const area = h('textarea.sr', { 'hidden': true, 'tabIndex': -1, 'aria-label': '복사할 글' });
  document.body.append(flash, area);
  let timer, job;

  const tell = (text) => {
    clearTimeout(timer);
    flash.textContent = text;
    flash.hidden = false;
    timer = setTimeout(() => {
      flash.hidden = true;
    }, 4500);
  };
  const put = async (text, done) => {
    tell(await copy(text, area) ? done : '복사하지 못했습니다. 길게 눌러 직접 복사해 주세요.');
  };
  const say = (text, bad = false) => {
    said.replaceChildren(...[text].flat());
    said.classList.toggle('bad', bad);
  };

  // ---- 카드 하나
  const spots = (card) => {
    if (!card.places.length) {
      return null;
    }
    const rows = card.places.map((x, i) => h('li', { hidden: i >= FEW }, button('button', x.copy, () => put(x.copy, `${x.at} 칸의 주소를 복사했습니다. 엑셀 왼쪽 위의 이름 상자에 붙여 넣고 Enter를 누르세요.`), { 'aria-label': `${x.copy} 주소 복사` }), x.text && h(x.text.length > 14 ? 'span.far' : 'span', broken(x.text))));
    const left = rows.length - FEW;
    const more = left > 0 && button('button.rest', `나머지 ${left}곳 보기`, () => {
      rows.forEach(row => row.removeAttribute('hidden'));
      more.replaceWith(card.more ? h('p.rest', `모두 ${(card.places.length + card.more).toLocaleString('ko-KR')}곳 가운데 ${card.places.length}곳을 적었습니다.`) : '');
      rows[FEW].querySelector('button').focus();
    });
    return h('div.spots', h('ul', rows), more);
  };
  const swap = ({ at, from, to, fill }) => h('div.swap',
    h('h5', `${at} 칸에 넣을 식`),
    from && h('p.old', h('span', '지금'), h('code', broken(from))),
    h('p.new', h('span', '바꿀 식'), h('code', marks(from, to).flatMap(([text, changed]) => changed ? [h('mark', broken(text))] : broken(text)))),
    fill && h('p.fill', fill),
    button('button.btn.line', '바꿀 식 복사', () => put(to, `식을 복사했습니다. 엑셀에서 ${at} 칸을 고르고 붙여 넣으세요.`)));
  const show = card => h(`article.hit.r${card.rank}`,
    h('h4', card.title),
    card.lines.map(x => h('p', x)),
    spots(card),
    (card.swap || card.fix.length > 0) && h('div.cures', h('h5', '고치는 법'),
      card.swap && swap(card.swap),
      card.fix.length > 0 && h('ul', card.fix.map(x => h('li', x)))),
    card.link && h('p.read', '자세히: ', h('a', { href: card.link.href, target: '_blank' }, card.link.text))); // 같은 창에서 열면 검사 결과가 사라진다

  // ---- 결과 전체
  const again = () => {
    file.value = '';
    file.click();
  };
  const draw = (name, one) => {
    const found = one.cards.length;
    const must = count(one.cards, 3);
    const title = h('h2', { tabIndex: -1 }, must ? `꼭 볼 곳이 ${must}가지 있습니다` : found ? '크게 틀린 곳은 없습니다' : '틀린 곳을 찾지 못했습니다');
    const groups = RANKS.map(([rank, text]) => {
      const cards = one.cards.filter(x => x.rank === rank);
      return cards.length > 0 && h('div.group', { id: `rank${rank}` },
        h('h3', text, h('small', `${cards.length}가지`)),
        rank === 3 && one.errors && h('p', one.errors),
        cards.map(show));
    });
    const large = one.size >= 1048576 && one.sizes.length > 0 && h('div.group',
      h('h3', `파일이 ${one.bytes}인 까닭`),
      h('ul.parts', one.sizes.map(x => h('li', h('span', x.name), h('b', x.size), h('i', { style: `width:${Math.max(1, Math.round(x.share * 100))}%` })))));
    const before = one.before.length > 0 && h('div.group',
      h('h3', '다른 사람에게 보내기 전에'),
      h('ul.cures', one.before.map(x => h('li', x))),
      h('p', '숨긴 시트와 메모, 이름은 파일 > 정보 > 문제 확인 > 문서 검사에서 한꺼번에 지울 수 있습니다. 되돌릴 수 없으니 사본에서 하세요.'));
    const fix = document.getElementById('fix')?.content.cloneNode(true);
    fix?.querySelector('a').addEventListener('click', () => {
      try {
        sessionStorage.setItem(HANDED, request(one.cards));
      }
      catch {
        // 저장이 막힌 브라우저에서는 신청 칸이 빈 채로 열린다
      }
    });

    result.replaceChildren(h('div.wrap',
      h('p.name', short(name)),
      title,
      h('p.looked', one.seen, !one.formulas && ' 식이 하나도 없는 파일입니다. 값만 붙여 넣은 파일이면 틀린 곳을 찾기 어렵습니다.'),
      one.waiting && h('p.tip', '엑셀이 아직 계산하지 않은 파일이라서 식만 보고 값은 보지 못했습니다. 엑셀에서 열어 저장한 뒤 다시 고르시면 값까지 봅니다.'),
      !found && h('p', '식이 깨진 곳, 합계에서 빠진 줄, 글자로 들어간 숫자는 없습니다. 단가를 잘못 적었거나 처음부터 식을 다르게 짠 것은 여기서 알 수 없습니다.'),
      found > 0 && h('p.how', '파란 주소를 누르면 복사됩니다. 엑셀 왼쪽 위의 이름 상자(칸 주소가 보이는 자리)에 붙여 넣고 Enter를 누르면 그 칸으로 갑니다.'),
      groups, large, before,
      h('div.go', found > 0 && button('button.btn.line', '찾은 것 글로 복사', () => put(letter(name, one), '찾은 것을 모두 복사했습니다. 메일이나 카카오톡에 붙여 넣으세요.')), button('button.btn.line', '다른 파일 보기', again)),
      fix));
    result.hidden = false;
    title.focus({ preventScroll: true });
    result.style.scrollMarginTop = `${Math.max(0, document.querySelector('.top').offsetHeight - 76)}px`; // 좁은 화면에서는 위 띠가 두 줄이다
    result.scrollIntoView?.({ block: 'start' });
  };

  // ---- 파일 하나를 본다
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
      const { done, stop } = run(code, bytes, (i, all, sheet) => {
        job === mine && said.firstChild.replaceWith(`${sheet} 시트를 읽고 있습니다(${i + 1}/${all}). `);
      });
      mine.stop = stop;
      const one = await done;
      if (job !== mine) {
        return;
      }
      say(`${short(name)} 파일을 다 보았습니다. 결과는 아래에 있습니다.`);
      draw(name, one);
    }
    catch (error) {
      if (job !== mine) {
        return;
      }
      result.hidden = true;
      say(error.why === 'net' ? '본보기를 받지 못했습니다. 인터넷이 되는지 보고 다시 눌러 주세요.' : shut(error.why ?? error.message), true);
    }
    drop.classList.remove('busy');
    job = undefined;
  };
  const take = (one) => {
    one && see(one.name, () => new Response(one).arrayBuffer());
  };

  file.addEventListener('change', () => take(file.files[0]));
  $('pick').addEventListener('click', again);
  $('try').addEventListener('click', event => see('본보기 매출 장부.xlsx', async () => {
    const answer = await fetch(event.target.dataset.file).catch(() => undefined);
    if (!answer?.ok) {
      throw Object.assign(new Error('net'), { why: 'net' });
    }
    return answer.arrayBuffer();
  }));

  // 끌어다 놓기. 칸을 조금 벗어나 놓아도 받는다. 받지 않으면 브라우저가 파일을 열어 버린다
  let depth = 0;
  const over = on => drop.classList.toggle('over', on);
  const files = event => Array.from(event.dataTransfer?.types ?? []).includes('Files');
  document.addEventListener('dragenter', (event) => {
    if (files(event)) {
      depth += 1;
      over(true);
    }
  });
  document.addEventListener('dragleave', (event) => {
    if (files(event)) {
      depth -= 1;
      depth > 0 || over(false);
    }
  });
  document.addEventListener('dragover', event => files(event) && event.preventDefault());
  document.addEventListener('drop', (event) => {
    if (files(event)) {
      event.preventDefault();
      depth = 0;
      over(false);
      take(event.dataTransfer.files[0]);
    }
  });
  drop.classList.add('ready');
}
