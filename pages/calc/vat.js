// 부가세 어림 쪽의 움직임. 적은 것은 이 창에만 남겨 둔다(새로 고쳐도 남고, 창을 닫으면 사라진다). 어디에도 보내지 않는다
import { full, weekday } from '../phone/core/day.js';
import { comma } from '../phone/core/money.js';
import { copy } from '../phone/core/send.js';
import { $, keepChoices, keepWords, letterButtons, moneyField, openFilled, today, won } from './shared.js';
import { CARD_MOST, JOBS, LIMIT, TERM, about, cut, filed, gather, general, said, simple } from './vat-calc.js';
import { APPS, boxLines, boxes, papers, soldLines } from './vat-form.js';

const KEY = 'too-liz.vat';
const FILE = 'https://too-liz.com/calc/vat';
const until = `${full(TERM.due)} (${weekday(TERM.due)})`;
let ready = false; // 칸이 다 만들어지고, 남겨 둔 것을 되살린 뒤
let touched = false; // 손님이 하나라도 적거나 골랐는지

// ---- 적는 칸
const kinds = [$('general'), $('simple')];
const choices = [...kinds, ...['way-whole', 'way-parts', 's-job', 's-opened', 'no-credit'].map($)];
const keep = keepChoices(choices);
const texts = [];
function money(id, tell = n => (n >= 1e4 ? said(n) : '')) {
  texts.push($(id));
  return moneyField($(id), $(`${id}-say`), LIMIT, run, tell);
}
const fields = {
  general: { sales: money('g-sales'), card: money('g-card'), cost: money('g-cost'), notice: money('g-notice'), food: money('g-food') },
  simple: { sales: money('s-sales'), card: money('s-card'), cost: money('s-cost'), paid: money('s-paid') },
};
// 매출을 받은 곳마다 나누어 적는 칸. 고르면 위의 sales 와 card 대신 쓴다
const places = { till: money('p-till'), slip: money('p-slip'), invoice: money('p-bill'), left: money('p-left') };
const beside = word => n => (n >= 1e4 ? `${word} ${said(n)}` : ''); // 두 칸이 나란해서 어느 칸의 금액인지도 적는다
const apps = APPS.map(([id]) => ({ card: money(`p-${id}-card`, beside('카드')), etc: money(`p-${id}-etc`, beside('기타')) }));
// 신고서의 칸을 나눌 때만 쓴다. 낼 돈은 바뀌지 않는다
const split = { invoice: money('g-invoice'), paper: money('g-paper'), asset: money('g-asset'), assetPaper: money('g-asset-paper') };
const clear = letterButtons({ sendButton: $('send'), copyButton: $('copy'), said: $('said'), area: $('by-hand') }, () => $('letter').textContent);

const readAll = list => Object.fromEntries(Object.entries(list).map(([name, read]) => [name, read()]));
const amounts = list => Object.fromEntries(Object.entries(list).map(([name, { amount }]) => [name, amount]));

function readPlaces() {
  const [one, many] = [readAll(places), apps.map(readAll)];
  const all = [one, ...many].flatMap(x => Object.values(x));
  const lines = { ...amounts(one), apps: many.map(amounts) };
  return { own: all.some(x => x.own), bad: all.some(x => x.bad), lines, ...gather(lines) };
}

// ---- 큰 글씨와 그 아래의 말. [이름, 금액, 말들]. 빈 말은 뺀다
function answer(sum, n, isSimple) {
  const due = cut(sum.due);
  const file = '그래도 신고는 하셔야 합니다.';
  if (sum.tax < 0) {
    return ['돌려받을 수 있는 돈', about(-due), [
      '산 것에 든 부가세가 더 많습니다. 금액은 신고한 뒤에 정해집니다.',
      n.cost > n.sales && '산 것이 매출보다 많습니다. 0을 빠뜨리지 않았는지 한 번 더 보세요.',
      '7월 뒤에 부가세를 이미 돌려받으셨으면 이 금액은 맞지 않습니다.',
    ]];
  }
  if (sum.free) {
    return ['이번에 낼 부가세', '0원', [
      `<b>낼 돈이 없습니다.</b> ${n.opened ? `1년 치로 늘린 매출 ${won(sum.year)}이` : '1년 매출이'} 4,800만 원보다 적기 때문입니다. ${file}`,
      !n.opened && `${TERM.year}년에 문을 여셨거나 7월에 간이과세자로 바뀌셨으면 바로 위에서 그 달을 골라 주세요. 낼 돈이 나올 수 있습니다.`,
      n.paid > 0 && '7월에 내신 돈은 어떻게 되는지 신고할 때 확인하세요.',
    ]];
  }
  if (due < 0) {
    return ['이번에 낼 부가세', '0원', [
      `<b>더 낼 돈이 없습니다.</b> ${isSimple ? '7월에 나온 부가세가' : '예정고지서 금액이'} 이번 세금보다 ${about(-due)} 많습니다. 돌려받을 돈이 있는지는 신고할 때 나옵니다. ${file}`,
    ]];
  }
  if (!due) {
    return ['이번에 낼 부가세', '0원', [`<b>낼 돈이 없습니다.</b> ${file}`]];
  }
  const each = Math.round((sum.due + sum.notice) / n.sales * 1e6);
  return ['이번에 낼 부가세', about(due), [each >= 1000 && `매출 100만 원마다 ${about(each)}꼴입니다.`]];
}

// ---- 신고서에 적을 칸. 나누어 적은 금액이 맞지 않으면 칸 대신 까닭을 보여 준다
const button = (word, amount) => (amount === null ? '' : `<button type="button" data-n="${amount}"><i>${word}</i><b>${won(amount)}</b></button>`);
const line = ({ no, name, inner, amount, tax }) => `<div class="box${inner ? ' in' : ''}"><dt>${no ? `<b>(${no})</b> ` : ''}${name}</dt><dd>${button('금액', amount)}${button('세액', tax)}</dd></div>`;
let shown = ''; // 지금 보이는 칸들. 그대로면 다시 그리지 않는다. 복사한 자리의 표시가 남아 있어야 어디까지 옮겨 적었는지 안다
const hand = $('hand'); // 저절로 복사되지 않는 앱에서 손으로 복사할 숫자. 누른 칸 아래로 옮겨 온다
const closeHand = () => ($('hand-say').hidden = $('hand-text').hidden = true);

function form(n, sum, late) {
  const isSimple = Boolean(n.rate);
  const whole = n.credit === undefined; // 매출을 한 금액으로 적었다
  $('ask-invoice').hidden = !whole;
  $('ask-paper').hidden = isSimple;
  $('split').hidden = isSimple && !whole;
  const got = readAll(Object.fromEntries(Object.entries(split).filter(([name]) => (name === 'invoice' ? whole : !isSimple))));
  const all = { ...n, ...amounts(got), late };
  const { sales, card, cost, invoice, paper = 0, asset = 0, assetPaper = 0 } = all;
  const wrong = Object.values(got).some(x => x.bad)
    ? '금액을 다시 적어 주세요.'
    : invoice + card > sales
      ? '세금계산서를 끊은 것과 카드로 받은 것을 더하면 매출보다 많습니다. 세금계산서를 끊고 카드로 받은 것은 세금계산서 쪽에만 넣어 보세요.'
      : paper > cost
        ? '카드로 산 것이 산 것 모두보다 많습니다. 두 칸을 다시 보세요.'
        : assetPaper > paper
          ? '카드로 산 오래 쓰는 것이 카드로 산 것 모두보다 많습니다. 카드로 산 것에도 넣어 주세요.'
          : asset > cost - paper ? '세금계산서를 받고 산 오래 쓰는 것이 산 것보다 많습니다. 위의 부가세를 내고 산 것에도 넣어 주세요.' : '';
  $('boxes-wrong').textContent = wrong;
  $('boxes-wrong').hidden = !wrong;
  $('boxes').hidden = $('boxes-help').hidden = $('papers-box').hidden = Boolean(wrong);
  if (wrong) {
    return [];
  }

  const own = filed(all, sum);
  const found = boxes(all, sum, own);
  const html = found.map(({ title, rows }) => `${title && `<h3>${title}</h3>`}<dl>${rows.map(line).join('')}</dl>`).join('');
  if (html !== shown) {
    shown = html;
    closeHand();
    $('boxes').after(hand); // 칸을 다시 그리면 그 안의 것은 사라진다
    $('boxes').innerHTML = html;
    $('copied').textContent = '';
  }
  $('boxes-help').innerHTML = [
    own.off > 0 && `(19)는 사장님이 직접 전자신고할 때 빼는 ${won(own.off)}입니다. 세무사에게 맡기면 없어서 위의 어림에는 넣지 않았습니다.`,
    sum.free && '낼 돈이 없는 가게도 매출은 적어서 신고합니다.',
    !isSimple && whole && !card && '카드나 현금영수증으로 받은 것이 있으면 그만큼은 (4)가 아니라 (3)에 적습니다.',
    !isSimple && cost > paper && '세금계산서를 받았지만 뺄 수 없는 것(거래처 접대, 보통 승용차)은 여기에 없습니다. 신고서에는 (10)에 함께 적고 (17)에서 뺍니다.',
    !isSimple && '과세표준 명세의 합계는 (9)의 금액과 같습니다.',
    late && `기한이 지나서 더 붙는 돈은 (${isSimple ? 28 : 29})에 적습니다. 여기에는 넣지 않았습니다.`,
    '끝수 때문에 몇 원은 다를 수 있습니다.',
  ].filter(Boolean).map(text => `<p>${keepWords(text)}</p>`).join('');
  const list = papers(all);
  $('papers').innerHTML = list.map(([name, text]) => `<li><b>${name}</b><br>${keepWords(text)}</li>`).join('');
  $('papers-box').hidden = !list.length;
  return ['신고서에 적을 칸 (직접 신고할 때)', ...boxLines(found), ''];
}

// 금액을 누르면 그 숫자만 복사한다. 쉼표가 있으면 붙지 않는 칸이 있어 숫자만 담는다
$('boxes').addEventListener('click', async ({ target }) => {
  const pressed = target.closest('button');
  if (!pressed) {
    return;
  }
  const amount = pressed.dataset.n;
  closeHand();
  pressed.closest('.box').append(hand);
  const done = await copy(amount, $('hand-text'));
  $('hand-say').hidden = done;
  $('copied').textContent = done ? `복사했습니다. ${comma(Number(amount))}` : '';
  pressed.classList.toggle('done', done);
});

// ---- 적을 때마다
function run() {
  if (!ready) {
    return;
  }
  const kind = kinds.find(x => x.checked)?.id;
  const isSimple = kind === 'simple';
  const byPlace = Boolean(kind) && $('way-parts').checked;
  const job = JOBS.find(({ rate }) => rate === Number($('s-job').value));
  $('kind-help').hidden = Boolean(kind);
  $('job-ask').hidden = $('simple-ask').hidden = !isSimple;
  $('way-ask').hidden = !kind;
  $('general-ask').hidden = kind !== 'general';
  $('parts').hidden = !byPlace;
  $('g-sold').hidden = $('s-sold').hidden = byPlace;
  $('parts-when').textContent = isSimple ? TERM.whole : TERM.half;
  const late = today() > TERM.due;
  $('late').hidden = !late;
  $('when').hidden = $('file').hidden = late;
  $('s-job-say').innerHTML = job ? keepWords(`${job.all}. 비율은 ${job.rate}%입니다.`) : '';

  const { sales, card, ...others } = fields[kind] ?? {};
  const typed = kind ? readAll(byPlace ? others : { sales, card, ...others }) : {};
  const sold = byPlace ? readPlaces() : null;
  const n = { ...amounts(typed), opened: Number($('s-opened').value), rate: isSimple ? job?.rate : undefined };
  if (sold) {
    Object.assign(n, { sales: sold.sales, card: sold.card, credit: sold.credit, slip: sold.slip, invoice: sold.invoice, noCredit: $('no-credit').checked });
  }
  const bad = Object.values(typed).some(x => x.bad) || sold?.bad;
  const wait = !kind
    ? '위에서 어느 쪽인지 고르면 적을 칸이 나옵니다.'
    : bad
      ? '금액을 다시 적어 주세요.'
      : isSimple && !job
        ? '하시는 일을 골라 주세요.'
        : !(sold ?? typed.sales).own
            ? '매출을 적으면 낼 돈이 여기에 나옵니다.'
            : n.card > n.sales
              ? '카드와 현금영수증이 매출보다 많습니다. 두 칸을 다시 보세요.'
              : n.sales < LIMIT ? '' : '더한 매출이 100억 원을 넘습니다. 금액을 다시 보세요.';
  $('parts-sum').hidden = !sold?.own || sold.bad;
  $('parts-sum').innerHTML = sold ? `더한 매출 <b>${won(sold.sales)}</b>, 그중 카드와 현금영수증 <b>${won(sold.card)}</b>` : '';
  $('wait').textContent = wait;
  $('wait').hidden = !wait;
  $('out').hidden = $('mine').hidden = Boolean(wait);
  $('example').hidden = !wait;
  keep();
  remember();
  if (wait) {
    return;
  }

  const credited = n.noCredit ? 0 : n.card; // 카드 몫 1.3%를 셈할 금액
  const sum = (isSimple ? simple : general)({ ...n, card: credited });
  const [name, big, words] = answer(sum, n, isSimple);
  $('l-top').textContent = name;
  $('o-top').textContent = big;
  $('why').innerHTML = [
    ...words,
    sum.foodCut && '식재료가 매출에 견주어 많아 한도까지만 넣었습니다.',
    sum.cardCut && sum.tax >= 0 && (sum.card < CARD_MOST ? '카드 몫은 이번 세금까지만 뺍니다.' : '카드 몫은 한 해 1,000만 원까지만 뺍니다.'),
    !isSimple && credited > 3e8 && '상반기까지 더한 카드 매출이 약 7억 6,900만 원을 넘으면 낼 돈이 이보다 많습니다.',
    isSimple && n.opened === 7 && '7월에 일반과세자에서 바뀌셨으면 그때 가지고 있던 물건 때문에 낼 돈이 더 있을 수 있습니다.',
    isSimple && job.rate === 40 && '보증금을 받고 부동산을 빌려주시면 낼 돈이 이보다 많습니다.',
  ].filter(Boolean).map(text => `<p>${keepWords(text)}</p>`).join('');
  $('why').hidden = !$('why').innerHTML;

  // 0원인 줄은 보이지 않는다. 답이 돌려받을 돈이면 맨 아래 줄은 0보다 작다
  const lines = sum.free
    ? []
    : [
        [isSimple ? `매출의 ${job.rate / 10}%` : '매출에 든 부가세', sum.out],
        [isSimple ? '산 것의 0.5%' : '산 것에 든 부가세', -sum.paid],
        ['식재료 몫', -(sum.meal ?? 0)],
        ['카드와 현금영수증 몫', -sum.card],
        [isSimple ? '7월에 나온 부가세' : `${TERM.notice}에 온 예정고지서`, -sum.notice],
      ].filter(([, amount], i) => !i || amount);
  $('lines').innerHTML = lines.map(([label, amount]) => `<dt>${label}</dt><dd>${won(amount)}</dd>`).join('')
    + (lines.length > 1 ? `<dt><b>${cut(sum.due) < 0 ? '남는 돈' : '어림한 금액'}</b></dt><dd>${won(Math.abs(cut(sum.due)))}</dd>` : '');
  $('lines').hidden = !lines.length;

  const filing = form(n, sum, late);
  const letter = [
    `${name} (어림): ${big}`,
    sum.tax >= 0 && !late && `${until}까지 신고하고 냅니다.`,
    '',
    isSimple ? `간이과세자, ${job.name}` : `일반과세자, ${TERM.half}`,
    `매출: ${won(n.sales)}`,
    ...(sold ? soldLines(sold.lines) : []).map(([label, amount]) => `- ${label}: ${won(amount)}`),
    ...[['카드와 현금영수증', n.card], ['부가세를 내고 산 것', n.cost], ['부가세 없이 산 식재료', n.food], [`${TERM.notice}에 온 예정고지서`, n.notice], ['7월에 나온 부가세', n.paid]]
      .filter(([, amount]) => amount).map(([label, amount]) => `${label}: ${won(amount)}`),
    '',
    ...filing,
    '실제 신고 금액과 다를 수 있습니다.',
    FILE,
  ].filter(text => text !== false).join('\n');
  if (letter !== $('letter').textContent) {
    $('letter').textContent = letter;
    clear();
  }
}

// ---- 누르고 고를 때
for (const type of ['input', 'change']) { // 칸마다의 할 일보다 먼저 적어 둔다
  document.querySelector('.tool').addEventListener(type, () => (touched = true), true);
}
for (const input of choices) {
  input.addEventListener('change', run);
}
// 4,800만 원이 안 되는 간이과세자는 문을 연 달에 따라 답이 달라진다. 매출을 다 적었을 때 그 칸을 펼쳐 둔다
for (const input of texts) {
  if (/^[ps]-/.test(input.id) && input.id !== 's-paid') {
    input.addEventListener('blur', () => {
      $('s-more').open ||= $('simple').checked && $('out').hidden === false && $('o-top').textContent === '0원' && !$('s-opened').value;
    });
  }
}
['s-more', 'long'].forEach(id => openFilled($(id)));
document.addEventListener('visibilitychange', () => !document.hidden && run());

// ---- 이 창에 남겨 두기. 홈택스나 배달앱을 보고 돌아왔더니 적은 것이 사라지는 일이 없게 한다
// 여러 칸을 한꺼번에 고친다. 칸마다 다시 계산하지 않고 마지막에 한 번만 한다
function quietly(work) {
  ready = false;
  work();
  ready = true;
  run();
}
function fill(input, value) {
  if (input.value !== value) {
    input.value = value;
    input.dispatchEvent(new Event('input')); // 손님이 적은 것으로 알게 한다
  }
}
const isTick = input => ['radio', 'checkbox'].includes(input.type);
const pack = () => ({ due: TERM.due, texts: texts.map(x => x.value), choices: choices.map(x => (isTick(x) ? x.checked : x.value)) });
function put(kept) {
  choices.forEach((x, i) => (x[isTick(x) ? 'checked' : 'value'] = kept.choices[i]));
  texts.forEach((x, i) => fill(x, kept.texts[i]));
}
function remember() {
  try {
    touched ? sessionStorage.setItem(KEY, JSON.stringify(pack())) : sessionStorage.removeItem(KEY);
  }
  catch {} // 저장을 막아 둔 브라우저에서도 계산은 된다
}

const blank = JSON.stringify(pack()); // 아무것도 적지 않은 처음
let before = '';
$('wipe').addEventListener('click', () => {
  before = JSON.stringify(pack());
  quietly(() => {
    put(JSON.parse(blank));
    touched = false;
  });
  $('emptied').hidden = before === blank;
  document.querySelector('.tool').scrollIntoView?.();
});
$('undo').addEventListener('click', () => {
  $('emptied').hidden = true;
  quietly(() => {
    put(JSON.parse(before));
    touched = true;
  });
});

quietly(() => {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY));
    if (kept?.due === TERM.due && kept.texts.length === texts.length && kept.choices.length === choices.length) {
      put(kept);
      touched = true;
    }
  }
  catch {}
});
