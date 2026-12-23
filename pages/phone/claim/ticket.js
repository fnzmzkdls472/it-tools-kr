// 접수증 하나: 적은 것을 보고, 손님에게 보내고, 다 되면 알리고, 찾아간 것을 표시한다
import { korean, today } from '../core/day.js';
import { comma } from '../core/money.js';
import { back, button, field, go, h, refresh, textInput } from '../core/ui.js';
import { forgetWords } from './board.js';
import { MAX, RESPITE, amount, bill, canWarn, dayText, dayWord, daysFrom, flawText, graceEnd, isLong, lastText, nameOf, readyText, receiptText, slipName, stateOf } from './model.js';
import { byText, copyButton, gone, link, mine, screen, tell, won } from './parts.js';
import { srcOf } from './photos.js';
import { dropTicket, edit, store, ticketOf } from './state.js';

const later = () => setTimeout(refresh, 800); // 문자 앱으로 넘어간 다음에 다시 그린다

// 사진들. 이 휴대폰에 없는 것은 몇 장인지만 알린다(자료 파일로 옮겨 온 휴대폰)
function photosOf({ photos }) {
  const [shots, missing] = [h('div.shots'), h('p.small')];
  Promise.all(photos.map(srcOf)).then((list) => {
    const found = list.filter(Boolean);
    shots.append(...found.map((src, i) => button('button', h('img', { src, alt: `사진 ${i + 1}` }), () => go('photo', { ids: photos }))));
    missing.textContent = found.length < photos.length ? `사진 ${photos.length - found.length}장은 이 휴대폰에 없습니다. 찍은 휴대폰에만 있습니다.` : '';
  });
  return photos.length > 0 && [shots, missing];
}
export function photo({ ids }) {
  const album = h('div.album');
  Promise.all(ids.map(srcOf)).then(list => album.append(...list.filter(Boolean).map((src, i) => h('img', { src, alt: `사진 ${i + 1}` }))));
  return screen('사진', '', h('p.small', '두 손가락으로 벌리면 더 크게 보입니다.'), album);
}

export function ticket({ id }) {
  const one = ticketOf(id);
  if (!one) {
    return gone();
  }
  const { shop } = store.data;
  const now = today();
  const state = stateOf(one);
  const { total, left, priced, missing } = bill(one);
  const paper = slipName(shop);
  // 한 가지를 표시하고 다시 그린다. 되돌릴 수 있다
  const mark = (values, said) => () => {
    document.activeElement.blur();
    const undo = edit(id, values);
    refresh();
    tell(said, undo);
  };
  const undoLine = (text, label, values, said) => h('p.small', text, ' ', button('button', label, mark(values, said)));

  // ---- 접수증 보내기
  const first = !one.sent && state === 'doing';
  const give = [
    h('h2', `${paper} 드리기`),
    one.sent && undoLine(`${korean(one.sent)}에 보냈습니다.`, '안 보낸 것으로 하기', { sent: '' }, '안 보낸 것으로 했습니다.'),
    h('div.acts',
      button(first ? 'button.btn' : 'button.btn.line', `${paper} 그림 보내기`, () => go('sheet', { id })),
      byText(one, 'a.btn.line', '문자로 보내기', receiptText(one, shop), { sent: now }, later)),
  ];

  // ---- 다 됐다고 알리기
  const words = readyText(one, shop);
  const callLine = phone => h('a.btn.line', { href: `tel:${phone.replace(/[^\d+]/g, '')}` }, '전화하기');
  const notify = {
    doing: [
      h('h2', '일이 끝나면'),
      button(first ? 'button.btn.line' : 'button.btn', '다 됐습니다', mark({ ready: now }, '다 된 것으로 했습니다. 손님에게 알려 주세요.')),
    ],
    ready: [
      h('h2', '손님에게 알리기'),
      undoLine(`${korean(one.ready || now)}에 다 됐습니다.`, '아직 하는 중으로 하기', { ready: '' }, '하는 중으로 했습니다.'),
      h('div.acts', byText(one, 'a.btn', '문자로 알리기', words, { told: now }, later), one.phone && callLine(one.phone), button('button.btn.line', '알렸습니다', mark({ told: now }, '알린 것으로 했습니다.'))),
      copyButton('button.plain', '알리는 글 복사하기', () => words, '복사했습니다. 카카오톡이나 문자에 붙여 넣은 다음 \'알렸습니다\'를 누르세요.'),
    ],
    told: [
      h('h2', '알린 것'),
      undoLine(`${korean(one.told || now)}에 알렸습니다${daysFrom(one.told || now, now) > 0 ? ` (${daysFrom(one.told, now)}일 지남)` : ''}.`, '안 알린 것으로 하기', { told: '', warned: '' }, '안 알린 것으로 했습니다.'),
      ...tooLong(one, shop, now),
      h('div.acts', byText(one, 'a.btn.line', '문자로 다시 알리기', words, {}), one.phone && callLine(one.phone)),
      copyButton('button.plain', '알리는 글 복사하기', () => words, '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.'),
    ],
    out: [],
  }[state];

  // ---- 찾아갈 때. 표시하면 목록으로 돌아가서 다음 손님을 찾는다
  const leave = (values, said) => () => {
    const undo = edit(id, { out: now, ...values });
    forgetWords();
    back();
    tell(said, undo);
  };
  const main = state === 'told' || state === 'ready' ? 'button.btn' : 'button.btn.line';
  const paid = { got: total };
  const handOver = one.out
    ? [
        h('h2', '찾아간 것'),
        undoLine(`${korean(one.out)}에 찾아갔습니다.`, '아직 안 찾아간 것으로 하기', { out: '' }, '아직 안 찾아간 것으로 했습니다.'),
        left > 0 && button('button.btn.line', `남은 돈 ${won(left)} 받음`, mark(paid, '돈을 다 받은 것으로 적었습니다.')),
      ]
    : [
        h('h2', '찾으러 오셨을 때'),
        missing && h('p.small', '값을 적지 않은 것이 있습니다. 받은 돈은 \'고치기\'에서 적으세요.'),
        left > 0 && !missing
          ? h('div.acts',
            button(main, `${won(left)} 받고 드렸습니다`, leave(paid, `${one.no}번, 돈을 받고 드렸습니다.`)),
            button('button.btn.line', '드리기만 함', leave({}, `${one.no}번을 드렸습니다. 남은 돈은 ${won(left)}입니다.`)),
            button('button.btn.line', '돈만 받음', mark(paid, '돈을 다 받은 것으로 적었습니다.')))
          : button(main, '드렸습니다', leave({}, `${one.no}번을 드렸습니다.`)),
      ];

  const spot = field('둔 자리', textInput(one.spot, { maxLength: MAX.spot, enterkeyhint: 'done', placeholder: '예: 옷걸이 23번' }));
  spot.input.addEventListener('input', () => edit(id, { spot: spot.input.value.trim() }, 0));

  const flaw = flawText(one);
  return screen([mine(nameOf(one)), h('small', `접수 번호 ${one.no}`)], '',
    h('div.block.one',
      h('p.big', h('b', one.due ? dayText(one.due) : '찾는 날 없음'), one.due && !one.out && h('small', dayWord(one.due, now))),
      h('dl.facts', [
        ['맡은 날', dayText(one.day)],
        one.phone && ['전화', h('a', { href: `tel:${one.phone.replace(/[^\d+]/g, '')}` }, one.phone)],
        ['살펴본 것', flaw ? mine(flaw) : h('b.unseen', '아직 살펴보지 않았습니다')],
        one.worth && ['산 값', mine(one.worth)],
        one.memo && ['부탁한 말', mine(one.memo)],
      ].filter(Boolean).flatMap(([label, value]) => [h('dt', label), h('dd', value)])),
      !one.out && spot,
      h('dl.four',
        one.items.flatMap(item => [h('dt', mine(item.name), ' ', h('small', mine([item.work, item.qty !== 1 && `${comma(item.qty)}개`].filter(Boolean).join(', ')))), h('dd', item.price === null ? '' : comma(amount(item)))]),
        priced && [h('dt', '합계'), h('dd', comma(total))],
        one.got > 0 && [h('dt', '받은 돈'), h('dd', comma(one.got))],
        priced && [h('dt.due', left < 0 ? '더 받은 돈' : '남은 돈'), h('dd.due', left ? comma(Math.abs(left)) : '없음')])),
    photosOf(one),
    ...first ? [give, notify, handOver] : state === 'doing' ? [notify, handOver, give] : state === 'ready' ? [notify, handOver, give] : [handOver, notify, give],
    h('div.more',
      link('고치기', flaw ? '' : '흠을 살펴보고 적을 수 있습니다', () => go('write', { id })),
      link('같은 손님 것 또 맡기', '이름과 번호를 채워 새로 적습니다', () => go('write', { like: id }))),
    button('button.btn.line.del', `이 ${paper} 지우기`, () => {
      const undo = dropTicket(id);
      back();
      tell(`${one.no}번 ${paper}을 지웠습니다.`, undo);
    }));
}

// 알린 지 한 달이 넘도록 찾아가지 않는 것. 세탁소는 표준약관의 2주 안내를 할 수 있다
function tooLong(one, shop, now) {
  if (!isLong(one, now)) {
    return [];
  }
  if (one.warned && canWarn(one, shop)) {
    const end = graceEnd(one);
    return [h('div.notice.tip',
      h('p', h('b', `${korean(one.warned)}에 마지막으로 알렸습니다. `), now <= end
        ? `${dayText(end)}까지 기다리세요.`
        : `기다리기로 한 ${korean(end)}이 지났습니다. 표준약관에 따르면 이제 처분할 수 있습니다.`),
      h('p.small', '알렸다는 것과 그 날은 가게가 밝혀야 합니다. 보낸 문자를 지우지 마세요. 걱정되는 물건이면 1372 소비자상담센터에 먼저 물어보세요.'))];
  }
  if (canWarn(one, shop)) {
    const words = lastText(one, shop, now);
    return [h('div.notice.tip',
      h('p', h('b', `알린 지 ${RESPITE}일이 넘었습니다. `), '세탁업 표준약관에서는 2주일 이상 날을 정해 \'찾아가지 않으면 돌려 드릴 책임을 지지 않는다\'고 다시 알린 다음에야 처분할 수 있습니다. 산 값이 20만 원보다 적은 것만 그렇습니다.'),
      byText(one, 'a.btn.line', '2주 안내 문자 보내기', words, { warned: now }, later),
      copyButton('button.plain', '2주 안내 글 복사하기', () => words, '복사했습니다. 보낸 다음 \'2주 안내를 보냈습니다\'를 누르세요.'),
      button('button.plain', '2주 안내를 보냈습니다', () => {
        const undo = edit(one.id, { warned: now });
        refresh();
        tell('마지막으로 알린 날을 적었습니다.', undo);
      }))];
  }
  return [h('div.notice.tip', h('p', h('b', `알린 지 ${RESPITE}일이 넘었습니다. `), shop.trade === 'wash' && one.worth
    ? '비싸게 산 옷은 2주 안내만으로 처분할 수 없습니다. 어떻게 할지는 1372 소비자상담센터에 먼저 물어보세요.'
    : '다시 알려 보세요. 버리거나 팔기 전에는 1372 소비자상담센터에 먼저 물어보세요.'))];
}
