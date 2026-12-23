// 일지와 표를 그려서 보여 주고 보낸다
import { korean, moveMonth, parts, today } from '../core/day.js';
import { papers, sending, zoomer } from '../core/out.js';
import { A4 } from '../core/paper.js';
import { fileName, save, send } from '../core/send.js';
import { back, button, choice, go, h, replace } from '../core/ui.js';
import { loadImage } from '../form/photo.js';
import { hoursPaper, meetPaper, monthPaper, riskPaper } from './draw.js';
import { absent, dayText, halfOf, halfText, hoursOf, lacks, meetText, meetsOf, minutes, moveHalf, present, sumOf, tellText, timeText, unsigned } from './model.js';
import { copyButton, gone, link, mine, screen, tell } from './parts.js';
import { srcOf } from './photos.js';
import { dropMeets, meetOf, sheetOf, store } from './state.js';

// ---- 그림. photo(번호): 사진을 여는 약속. 없으면 null
const photo = async id => loadImage(await srcOf(id)).catch(() => null);
const pick = ({ name, foot }) => ({ name, foot }); // 일지에 나오는 것만
export const meetView = (meet, site, open = photo) => papers(JSON.stringify(['meet', meet, pick(site)]), A4.w, p => meetPaper(p, meet, site, open), `${dayText(meet.day)} 작업 전 안전회의 일지`);
export const hoursView = (data, half) => papers(JSON.stringify(['hours', half, hoursOf(data, half), pick(data.site)]), A4.w, p => hoursPaper(p, data, half), `${halfText(half)} 사람마다 모인 시간`);
export const riskView = (sheet, site) => papers(JSON.stringify(['risk', sheet, site]), A4.w, p => riskPaper(p, sheet, site), `${sheet.title} 위험성평가표`);
const FEW = 3; // 여러 쪽이면 앞에서 이만큼만 보인다
// all 이면 한 달 기록 뒤에 날마다 쓴 일지를 붙인다
export function monthView(data, month, all) {
  const meets = meetsOf(data, month);
  return papers(JSON.stringify(['month', month, all, meets, pick(data.site)]), A4.w, (p) => {
    const table = monthPaper(p, data, month);
    return all ? { ...table, pages: [...table.pages, ...meets.flatMap(meet => meetPaper(p, meet, data.site, photo).pages)], few: FEW } : table;
  }, `${month} 작업 전 안전회의 한 달 기록`);
}
export const zoom = zoomer(screen);

const three = [
  ['button.btn', 'PDF로 보내기', send, 'pdf'],
  ['button.btn.line', '그림으로 보내기', send, 'png'],
  ['button.btn.line', '휴대폰에 저장', save, 'pdf'],
];
const named = (...words) => fileName([store.data.site.name, ...words].filter(Boolean).join(' '));
const nameless = () => !store.data.site.name && h('div.notice.tip', h('p', '사업장 이름이 없습니다. ', button('button', '적어 넣기', () => go('site'))));
const zoomed = '그림을 누르면 크게 보입니다.';

// ---- 하루치 일지
const [SHORT, LONG] = [3, 60]; // 회의가 이보다 짧거나 길면(분) 시각을 다시 보게 한다
export function log({ id }) {
  const meet = meetOf(id);
  if (!meet) {
    return gone();
  }
  const { site } = store.data;
  const [here, left, away, took] = [present(meet), unsigned(meet), absent(meet), minutes(meet)];
  const fix = () => go('write', { id });
  const blank = [!meet.place && '장소', !meet.lead && '진행한 사람'].filter(Boolean);
  const picture = meetView(meet, site);
  return screen([dayText(meet.day), h('small', '작업 전 안전회의')], '',
    nameless(),
    (took < SHORT || took > LONG) && h('div.notice.tip', h('p', `회의한 시간이 ${timeText(took)}으로 적혔습니다. 맞나요? `, button('button', '시각 고치기', fix))),
    blank.length > 0 && h('div.notice.tip', h('p', `적지 않은 것이 있습니다: ${blank.join(', ')}. 교육 시간으로 남기려면 적어야 합니다. `, button('button', '적어 넣기', fix))),
    h('p.small', !left.length ? '온 사람이 모두 서명했습니다. ' : left.length < here.length ? `${left.length}명이 아직 서명하지 않았습니다. ` : '', zoomed),
    h('div.acts',
      left.length > 0 && button('button.btn.line', '서명받기', () => go('signs', { id, from: 'log' })),
      button('button.btn.line', '고치기', fix)),
    h('div.gap', picture),
    away.length > 0 && [
      h('h2', '못 온 사람에게 알리기'),
      h('p.small', mine(away.map(({ name }) => name).join(', ')), '에게 보낼 글입니다. 일을 시작하기 전에 알리세요.'),
      copyButton('button.btn.line', '글로 복사하기', () => meetText(meet, site), '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.'),
    ],
    h('div.more', link('사업장 정보', '일지에 나올 이름', () => go('site'))),
    button('button.btn.line.del', '이 회의 지우기', () => {
      const undo = dropMeets([id]);
      back();
      tell(`${korean(meet.day)} 회의를 지웠습니다.`, undo);
    }),
    sending(picture, named('TBM 일지', meet.day), three));
}

// 앞뒤로 옮기는 파란 줄
function mover(word, name, small, move) {
  return h('div.block', h('div.month',
    button('button', '‹', () => move(-1), { 'aria-label': `앞의 ${word}` }),
    h('p', h('b', name), small && h('small', small)),
    button('button', '›', () => move(1), { 'aria-label': `다음 ${word}` })));
}

// ---- 한 달 모으기
export function month({ month: at, all }) {
  const { data } = store;
  const meets = meetsOf(data, at);
  const [y, m] = parts(at);
  const show = values => replace('month', { month: at, all, ...values });
  const head = mover('달', `${y}년 ${m}월`, meets.length ? `${meets.length}번 모여 ${timeText(sumOf(meets))}` : '', n => show({ month: moveMonth(at, n) }));
  if (!meets.length) {
    return screen('한 달 모으기', '', head, h('p.say', '이 달에는 적은 회의가 없습니다.'));
  }
  const picture = monthView(data, at, all);
  return screen('한 달 모으기', '', nameless(), head,
    h('div.block', choice('모을 것', [[false, '한 달 기록', '날마다 모인 것을 한 줄씩 적은 표입니다.'], [true, '일지까지 모두', `서명과 사진이 있는 일지 ${meets.length}개를 뒤에 붙입니다. 조금 걸립니다.`]], Boolean(all), next => show({ all: next }))),
    h('p.small', zoomed),
    picture,
    picture.count,
    at < today().slice(0, 7) && h('details', h('summary', '이 달의 회의 지우기'),
      h('p.small', '적을 자리가 모자랄 때만 지우세요. 먼저 \'일지까지 모두\'를 골라 PDF로 저장하고, 열어서 다 있는지 보세요. 일지는 3년 동안 두는 것이 좋습니다.'),
      button('button.btn.line.del', `${m}월 회의 ${meets.length}번 지우기`, () => {
        const undo = dropMeets(meets.map(({ id }) => id));
        back();
        tell(`${y}년 ${m}월의 회의 ${meets.length}번을 지웠습니다.`, undo);
      })),
    sending(picture, named('TBM', all ? '일지 모음' : '한 달 기록', at), all ? three.filter(([,,, kind]) => kind === 'pdf') : three));
}

// ---- 사람마다 모인 시간
export function hours({ half }) {
  const { data } = store;
  const head = mover('반기', halfText(half), '', n => replace('hours', { half: moveHalf(half, n) }));
  if (!hoursOf(data, half).length) {
    return screen('사람마다 모인 시간', '', head, h('p.say', '이때에는 적은 회의가 없습니다.'));
  }
  const picture = hoursView(data, half);
  return screen('사람마다 모인 시간', '', nameless(), head,
    h('p.small', '안전보건 정기교육은 반년마다 사무와 판매가 6시간, 그 밖의 일이 12시간입니다. 직원이 50명 미만인 음식점과 도매, 숙박은 절반이고, 5명 미만이면 하지 않아도 됩니다. ', h('a', { href: '/guide/tbm-log-for-small-sites' }, 'TBM을 교육 시간으로 남기는 법')),
    picture,
    sending(picture, named('TBM 모인 시간', half), three));
}
export const thisHalf = () => halfOf(today());

// ---- 위험성평가표
export function table({ id }) {
  const sheet = sheetOf(id);
  if (!sheet) {
    return gone();
  }
  const { site } = store.data;
  const missing = lacks(sheet);
  const picture = riskView(sheet, site);
  return screen(['A4로 보기', h('small', mine(sheet.title))], '',
    nameless(),
    missing.length > 0 && h('div.notice.tip', h('p', h('b', '아직 빠진 것이 있습니다. '), missing.map(([, say]) => say).join(' '))),
    h('p.small', `${zoomed} 종이에는 가로로 뽑으세요.`),
    picture,
    h('h2', '직원에게 알리기'),
    h('p.small', '찾은 위험과 줄일 대책, 고친 결과는 직원에게 알려야 합니다. 벽에 붙이거나 글로 보내고, 알린 날을 \'표의 정보\'에 적으세요.'),
    copyButton('button.btn.line', '글로 복사하기', () => tellText(sheet, site), '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.'),
    sending(picture, named('위험성평가표', sheet.title, sheet.day), three));
}
