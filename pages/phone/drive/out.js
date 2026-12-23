// 고른 기간의 운행기록부를 보여 주고, PDF 와 그림과 엑셀로 보낸다
import { full, isDay, moveMonth, parts, today } from '../core/day.js';
import { whereSaved } from '../core/local.js';
import { papers, sending, zoomer } from '../core/out.js';
import { A4 } from '../core/paper.js';
import { fileName, save, send } from '../core/send.js';
import { back, button, choice, dayField, go, h, replace } from '../core/ui.js';
import { TYPE } from '../core/xlsx.js';
import { look } from './board.js';
import { log } from './draw.js';
import { TITLES, carText, holes, message, rowsOf, spanOf, spanText, sumOf, tripsOf } from './model.js';
import { copyButton, gone, screen, totals } from './parts.js';
import { carOf, store } from './state.js';
import { workbook } from './table.js';

export function logPaper(data, car, range, when) {
  const { name, no, title, sign, foot } = data;
  const key = JSON.stringify([car, range, when, name, no, title, sign, foot, rowsOf(data, car.id, range)]);
  return papers(key, A4.w, p => log(p, data, car, range, when), `${carText(car)} ${TITLES[title]}`);
}

export const zoom = zoomer(screen);

const kindOf = range => (range.includes('~') ? 'days' : range.length > 4 ? 'month' : 'year');

// 무엇을 볼지 고르는 칸. show(기간) 은 그 기간으로 다시 보인다
function chooser(range, show) {
  const kind = kindOf(range);
  const { from, to, name } = spanOf(range);
  const [y] = parts(from);
  const now = today();
  const turn = next => show({
    month: from.slice(0, 7) <= now.slice(0, 7) && now.slice(0, 7) <= to.slice(0, 7) ? now.slice(0, 7) : from.slice(0, 7),
    year: `${y}`,
    days: `${from}~${to}`,
  }[next]);
  const move = n => () => show(kind === 'year' ? `${y + n}` : moveMonth(range, n));
  const word = kind === 'year' ? '해' : '달';
  const ends = kind === 'days' && [dayField('처음 날', from), dayField('마지막 날', to)];
  return h('div.block',
    choice('기간', [['month', '한 달'], ['year', '한 해'], ['days', '날짜 고르기']], kind, turn),
    kind === 'days'
      ? [...ends, button('button.add', '이 기간으로 보기', () => {
          const [a, b] = ends.map(({ input }) => input.value);
          const wrong = ends.find(({ input }) => !isDay(input.value));
          return wrong ? wrong.say('날짜를 고르세요.', true) : show(`${a}~${b}`);
        })]
      : h('div.month',
        button('button', '‹', move(-1), { 'aria-label': `앞의 ${word}` }),
        h('p', h('b', name)),
        button('button', '›', move(1), { 'aria-label': `다음 ${word}` })));
}

// 엑셀 파일로 보내는 단추. 공유창에 엑셀을 넣지 못하는 휴대폰에서는 파일로 받는다
function excel(name, make) {
  const say = h('p.small', { role: 'status' });
  return h('div', button('button.btn.line', '엑셀 파일로 보내기', async () => {
    const result = await send([new File([make()], `${name}.xlsx`, { type: TYPE })]); // 누른 그 자리에서 만들어야 공유창이 열린다
    say.textContent = {
      closed: '',
      hold: '이 앱 안에서는 파일을 만들 수 없습니다. 크롬이나 사파리 같은 보통 브라우저에서 여세요.',
      sent: '보낸 곳에 파일이 들어갔는지 확인하세요.',
    }[result] ?? whereSaved(result);
  }), say);
}

export function sheet({ car: id, range }) {
  const car = carOf(id);
  if (!car) {
    return gone();
  }
  const { data } = store;
  const rows = rowsOf(data, id, range);
  const span = spanOf(range);
  const title = TITLES[data.title];
  const name = fileName(`${carText({ plate: car.plate })} ${title} ${span.name}`);
  const picture = rows.length > 0 && logPaper(data, car, range, full(today()));
  const breaks = holes(tripsOf(data.trips, id)).filter(({ next: { day } }) => day >= span.from && day <= span.to);
  return screen([carText(car), h('small', title)], '',
    chooser(range, next => replace('sheet', { car: id, range: next })),
    !data.name && h('div.notice.tip', h('p', '회사 이름이 없습니다. ', button('button', '적어 넣기', () => go('shop')))),
    breaks.length > 0 && h('div.notice.tip', h('p', `계기판이 이어지지 않는 곳이 ${breaks.length}군데 있습니다. `, button('button', '목록에서 보기', () => {
      look(breaks[breaks.length - 1].next);
      back();
    }))),
    rows.length
      ? [
          h('div.block', totals(sumOf(rows))),
          h('p.small', '그림을 누르면 크게 보입니다. 보내기 전에 확인하세요.'),
          picture,
          h('h2', '세무사나 회사에 낼 때'),
          excel(name, () => workbook(data, car, range)),
          copyButton('button.plain', '합계만 글로 복사하기', () => message(data, car, range), '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.'),
          sending(picture, name, [
            ['button.btn', 'A4 PDF로 보내기', send, 'pdf'],
            ['button.btn.line', '그림으로 보내기', send, 'png'],
            ['button.btn.line', '휴대폰에 저장', save, 'pdf'],
          ]),
        ]
      : h('p.none', `${span.name.includes('~') ? spanText(span) : span.name}에 적은 운행이 없습니다.`));
}
