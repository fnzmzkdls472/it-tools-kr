// 그달에 다닌 분들과 실수령액. 한 분을 누르면 그분의 달력이 나온다
import { korean, moveDay, today } from '../core/day.js';
import { comma } from '../core/money.js';
import { button, go, h, jump, refresh } from '../core/ui.js';
import { timeText } from '../../wage/month.js';
import { clock } from './clock.js';
import { hasRoom } from './gate.js';
import { dueOf, lastPays, leaving, unsettled } from './leaving.js';
import { isIn, monthOf, newPerson, newTerms, raise, since } from './model.js';
import { plan } from './plan.js';
import { reportWord } from './report.js';
import { alarm, bigWon, called, comeBack, doneText, link, mine, monthNav, moveOut, nameOf, tell, won } from './parts.js';
import { FEB, staying, yearWord } from './yearly.js';
import { dropBlank, edit, month, setMonth, store } from './state.js';

const yearText = (data, when) => when === FEB() && staying(data, when).length > 0 && link('지난해 연말정산', yearWord(data), () => go('yearend', {}));

export function add() {
  dropBlank();
  const fresh = newPerson({ terms: [newTerms(month())] });
  if (hasRoom(fresh)) {
    store.change(data => (data.people = [...data.people, fresh]));
    go('person', { id: fresh.id, fresh: true });
  }
}

const isLow = now => now.wage > 0 && raise(now) > 0; // 아직 적지 않은 급여는 적다고 하지 않는다

// 이름 아래의 작은 글
function notes({ now, entry, rest }) {
  const { days, work } = now.sums;
  const what = {
    hour: work ? `${days}일, ${timeText(work)}` : '일한 날을 아직 적지 않았습니다',
    month: now.wage ? `월급${now.pay > now.items[0].won ? `, 더한 수당 ${won(now.pay - now.items[0].won)}` : ''}` : '월급을 아직 적지 않았습니다',
    sum: now.pay ? '금액을 직접 적음' : `${nameOf(now.month)} 급여를 아직 적지 않았습니다`,
  }[now.way];
  const { sent, paid } = entry;
  return [
    ['small', what],
    sent && ['small', doneText('명세서', sent)],
    paid && ['small', `${korean(paid.at)}에 이체함`],
    isLow(now) && ['small.minus', '최저임금보다 적습니다'],
    sent && sent.won !== now.net && ['small.minus', `명세서에는 ${won(sent.won)}이었습니다`],
    paid && rest !== 0 && ['small.minus', rest > 0 ? `더 보낼 돈 ${won(rest)}` : `${won(-rest)}을 더 보냈습니다`],
  ].filter(Boolean);
}

function line(row) {
  const { person, now } = row;
  return button('button.line', [
    h('span.buyer', mine(called(person)), notes(row).map(([look, text]) => h(look, text))),
    h('span.sums', h('b', comma(now.net))),
  ], () => go(person.name ? 'who' : 'person', { id: person.id }));
}

// 해가 바뀌어 최저임금보다 적어진 분들을 한꺼번에 올린다
function lower(rows, when) {
  const low = rows.filter(({ now }) => isLow(now));
  if (!low.length) {
    return '';
  }
  const names = low.map(({ person }) => called(person));
  return h('div.notice.tip',
    h('p', h('b', `${names.slice(0, 3).join(', ')}${names.length > 3 ? ` 외 ${names.length - 3}명` : ''}`), '의 급여가 최저임금보다 적습니다.'),
    button('button.btn.line', `${nameOf(when)}부터 최저임금으로 올리기`, () => {
      const undo = edit(['people'], (data) => {
        const need = new Map(low.map(({ person, now }) => [person.id, raise(now)]));
        data.people = data.people.map(one => (need.has(one.id) ? { ...one, terms: since(one.terms, when, { pay: need.get(one.id) }) } : one));
      });
      refresh();
      tell(`${low.length}명의 급여를 ${nameOf(when)}부터 올렸습니다. 지난달까지는 그대로입니다.`, undo);
    }));
}

// 그만두는 분에게 아직 안 보낸 것. 마지막 날의 한 달 앞부터 보이고, 다 보냈거나 두 달이 지나면 빠진다
function leavers(data) {
  const now = today();
  return data.people.filter(({ last }) => last && last <= moveDay(now, 31) && moveDay(last, 60) >= now).map((one) => {
    const { why, pay, saved: { sent } } = leaving(data, one);
    const left = [
      !sent?.won && (why ? !['early', 'short', 'free'].includes(why) && '퇴직금' : `퇴직금 ${won(pay)}`),
      lastPays(data, one).some(x => x.rest > 0) && '마지막 급여',
    ].filter(Boolean);
    const due = dueOf(one);
    const text = [
      left.length > 0 && `${left.join(', ')}. ${korean(due)}${due < now ? '이 지났습니다' : '까지 보냅니다'}`,
      unsettled(data, one) && '연말정산을 아직 넣지 않았습니다',
    ].filter(Boolean).join('. ');
    return text && link([mine(called(one)), ' 그만둘 때 할 일'], text, () => go('quit', { id: one.id }));
  });
}

export function board() {
  const { data, changes, filed } = store;
  const when = month();
  const all = monthOf(data, when);
  const { rows, payday, gross, net, boss, left } = all;
  const rest = data.people.filter(one => !isIn(one, when));
  const offer = document.querySelector('.about a[href="/custom"]'); // 맞춤 제작을 받을 때만 쪽에 있다
  const move = (next) => {
    setMonth(next);
    refresh();
  };
  return h('section.screen', h('h1.sr', { tabIndex: -1 }, '급여 목록'), moveOut(), alarm(),
    rows.length > 0 && !data.shop && h('div.notice.tip', h('p', h('b', '직원이 5명 이상이면 수당이 달라집니다. '), '가게 이름과 함께 한 번만 골라 두세요. ', button('button', '골라 두기', () => go('shop')))),
    lower(rows, when),
    h('div.block.list',
      monthNav(when, move, `급여 주는 날 ${korean(payday)}`),
      rows.length > 0 && h('dl.total', h('dt', '실수령액 합계'), h('dd', bigWon(net))),
      rows.length > 0 && h('p.p-sofar', h('span', `떼기 전 ${won(gross)}`), boss > 0 && h('span', `사장님이 낼 보험료 ${won(boss)}`)),
      rows.length ? rows.map(line) : h('p.none', `${nameOf(when)}에 다닌 분이 없습니다. 아래의 단추를 눌러 적으세요.`),
      button('button.add', '＋ 직원 적기', add)),
    rest.length > 0 && h('details.block.p-rest', h('summary', `${nameOf(when)}에 없는 분 ${rest.length}명`), h('div.list', rest.map(one => button('button.line', h('span.buyer', mine(called(one))), () => go('who', { id: one.id }))))),
    changes >= 30 && h('div.notice.tip.p-gap', h('p', filed
      ? `${korean(filed)}에 보관한 뒤 ${comma(changes)}번 더 적었습니다. 새로 보관해 두세요.`
      : '적은 것은 이 휴대폰에만 있습니다. 잃어버리지 않게 보관해 두세요.'), button('button.btn.line', '적은 것 보관하기', () => go('keep'))),
    h('div.more',
      leavers(data),
      yearText(data, when),
      link('출퇴근 기록에서 시간 가져오기', clock.word(when), () => clock.open()),
      link('근무표에서 시간 가져오기', plan.word(when), () => plan.open()),
      rows.length > 0 && link('명세서 모두 한 파일로', '인쇄해서 나눠 드릴 때', () => go('all', {})),
      data.people.length > 0 && link('신고할 때 적을 것', reportWord(), () => go('reports')),
      link('가게와 급여 주는 날', data.shop ? '' : '가게 이름, 직원이 5명 이상인지', () => go('shop')),
      link('적은 것 보관하기', '파일로 저장하기, 다시 불러오기, 되돌리기', () => go('keep')),
      link('쓰는 순서와 자주 묻는 것', '', () => jump(document.querySelector('.about'))),
      offer && link('쓰던 양식 그대로 만들기', '맞춤 제작입니다. 값은 무료로 알려 드립니다', () => offer.click()),
      comeBack()),
    h('div.dock', rows.length
      ? h('div.acts', button('button.btn', left.many ? `이체할 돈 ${left.many}명` : '이체한 목록', () => go('pay')), button('button.btn.line', '급여대장', () => go('book')))
      : button('button.btn', '＋ 직원 적기', add)));
}
