// 신고할 때 적을 것: 내는 날이 빠른 것부터 보여 주고, 하나를 누르면 신고서에 적을 차례대로 숫자가 나온다. 여기서 신고가 되지는 않는다
import { dayWord, full, korean, moveDay, today } from '../core/day.js';
import { eul } from '../core/josa.js';
import { copy } from '../core/send.js';
import { back, button, go, h, refresh, toast } from '../core/ui.js';
import { short } from '../../wage/month.js';
import { filings, opened, sorted } from './filing.js';
import { unsettled } from './leaving.js';
import { FEB, unyeared, yearWord } from './yearly.js';
import { bigWon, called, copyButton, gone, link, mine, monthText, nameOf, screen, tel, tell, tick, until, won } from './parts.js';
import { edit, store } from './state.js';

const HOME = ['홈택스', 'https://hometax.go.kr'];
const FOUR = ['4대사회보험 정보연계센터', 'https://www.4insure.or.kr'];
const KINDS = {
  tax: { name: '원천세 신고', brief: '원천세', site: HOME, sums: ['총지급액', '소득세'] },
  local: { name: '지방소득세 신고', brief: '지방소득세', site: ['위택스', 'https://www.wetax.go.kr'], sums: ['소득세', '지방소득세'] },
  slip: { name: '간이지급명세서 (근로소득)', brief: '간이지급명세서', site: HOME, sums: ['급여 합계'] },
  free: { name: '간이지급명세서 (사업소득)', brief: '간이지급명세서', site: HOME, sums: ['지급액 합계', '소득세'] },
  came: { name: '4대보험 취득 신고', brief: '4대보험', site: FOUR, sums: ['월 소득액'] },
  gone: { name: '4대보험 상실 신고', brief: '4대보험', site: FOUR, sums: ['보수총액'] },
};
const COVER = { pension: '국민연금', health: '건강보험', job: '고용보험' };

const digits = day => day.replace(/-/g, '');
const monthsText = list => (list.length > 2 ? `${nameOf(list[0])}부터 ${nameOf(list[list.length - 1])}까지` : list.map(nameOf).join('과 '));
const names = list => [...new Set(list.map(x => called(x.person)))].join(', ');
const people = rows => new Set(rows.map(x => x.person)).size;

// 무엇에 대한 신고인지: '12월 급여 3명'
function about({ kind, half, old, from, to, months, rows, lines, leavers = [], stayers = [], quits = [], person, lost }) {
  if (person) {
    return `${called(person)}, ${kind === 'came' ? `${korean(person.first)}에 처음 나옴` : `${korean(moveDay(lost, -1))}까지 나옴`}`;
  }
  const many = people(rows ?? lines);
  const pay = many > 0 && (half ? `${monthText(from)}부터 ${nameOf(to)}까지 준 급여 ${many}명` : old ? `2026년 하반기에 준 급여 ${many}명` : `${monthsText(months)} 급여 ${many}명`);
  return [pay, leavers.length > 0 && `${names(leavers)} 연말정산`, stayers.length > 0 && `지난해 연말정산 ${stayers.length}명`, quits.length > 0 && `${names(quits)} 퇴직금`].filter(Boolean).join(', ');
}

// ---- 신고서에 적을 차례대로 [{ title, name 사장님이 적은 이름인지, rows: [[칸 이름, 보일 글, 복사할 글]] }]. 돌려준 세금은 0보다 작은 숫자로 적는다
const money = (name, n) => [name, won(n), String(n)];
const count = n => ['인원', `${n}명`, String(n)];

function periodOf({ half, months, year, from, to }) {
  return [
    ['귀속연월', `${monthText(from)} (${half ? '반년의 첫 달' : months.length ? '일한 달' : year ? '연말정산을 한 달' : '그만둔 달'})`],
    ['지급연월', `${monthText(to)} (${half ? '반년의 마지막 달' : months.length || !year ? '준 달' : '연말정산을 한 달'})`],
  ];
}

// 돌려준 세금을 낼 세금에서 빼는 칸들. 원천징수이행상황신고서의 아래쪽에 있다
function flowOf({ before, again, back, used, over, asked }) {
  return (before || back) && {
    title: '환급세액 조정',
    rows: [
      before > 0 && money('전월 미환급세액 (12)', before),
      again && money('기환급 신청세액 (13)', before),
      back > 0 && money('일반환급 (15)', back),
      money('당월 조정환급세액계 (19)', used),
      money('차월이월 환급세액 (20)', over),
      asked && money('환급신청액 (21)', over),
    ].filter(Boolean),
  };
}
// 지방소득세에서 빼는 칸
function lessOf({ before, again, back, used, over, asked }) {
  return (before || back) && {
    title: '돌려준 지방소득세',
    rows: [
      before > 0 && !again && money('지난번에 남은 금액', before),
      back > 0 && money('이번에 돌려준 금액', back),
      money('이번에 빼는 금액 (가감세액)', used),
      over > 0 && money(asked ? '환급을 청구하는 금액' : '다음으로 넘어가는 금액', over),
    ].filter(Boolean),
  };
}

const PARTS = {
  tax: ({ half, months, from, to, work, leave, year, quit, free, flow }) => [
    { rows: periodOf({ half, months, year, from, to }) },
    work && { title: '근로소득, 간이세액 (A01)', rows: [count(work.many), money('총지급액', work.gross), money('소득세', work.tax)] },
    leave && { title: '근로소득, 중도퇴사 (A02)', rows: [count(leave.many), money('총지급액', leave.gross), money('소득세', leave.tax)] },
    year && { title: '근로소득, 연말정산 (A04)', rows: [count(year.many), money('총지급액', year.gross), money('소득세', year.tax)] },
    quit && { title: '퇴직소득, 그 외 (A22)', rows: [count(quit.many), money('총지급액', quit.gross), money('소득세', quit.tax)] },
    free && { title: '사업소득, 매월징수 (A25)', rows: [count(free.many), money('총지급액', free.gross), money('소득세', free.tax)] },
    flowOf(flow),
  ],
  local: ({ half, months, from, to, work, leave, year, quit, free, flow }) => [
    { rows: periodOf({ half, months, year, from, to }) },
    ...[['근로소득', work], ['퇴직소득', quit], ['사업소득', free]].map(([title, sums]) => sums && sums.tax > 0 && { title, rows: [count(sums.many), money('과세표준 (소득세)', sums.tax), money('지방소득세', sums.local)] }),
    (leave.local || 0) + (year.local || 0) > 0 && { title: '연말정산으로 더 뗀 지방소득세', rows: [money('지방소득세', (leave.local || 0) + (year.local || 0))] },
    lessOf(flow),
  ],
  slip: ({ old, to, many, won: all, lines }) => [
    { rows: [old ? ['지급 기간', '2026년 하반기'] : ['지급연월', monthText(to)], ['사람 수', `${many}명`], ['급여 합계', won(all)]] },
    ...lines.map(({ person, from, to: end, won: n }) => ({ title: called(person), name: true, rows: [['근무기간', `${korean(from)} ~ ${korean(end)}`], money('급여 등', n)] })),
  ],
  free: ({ to, lines }) => [
    { rows: [['지급연월', monthText(to)]] },
    ...lines.map(({ person, month, won: n, rate, tax, local }) => ({ title: called(person), name: true, rows: [['귀속연월', `${monthText(month)} (일한 달)`], money('지급액', n), ['세율', `${rate}%`], money('소득세', tax), money('지방소득세', local)] })),
  ],
  came: ({ person, into, hours, won: n }) => [
    {
      title: called(person),
      name: true,
      rows: [
        ['자격취득일', full(person.first), digits(person.first)],
        n > 0 ? money('월 소득액', n) : ['월 소득액', '급여를 적으면 나옵니다'],
        ...hours > 0 ? [['1주 소정근로시간', `${short(hours)}시간`, short(hours)]] : [],
        ['드는 보험', [...into.map(key => COVER[key]), '산재보험'].join(', ')],
      ],
    },
  ],
  gone: ({ person, into, lost, months, won: n }) => [
    {
      title: called(person),
      name: true,
      rows: [
        ['자격상실일', full(lost), digits(lost)],
        money(`${person.last.slice(0, 4)}년 보수총액`, n),
        ['근무개월수', `${months.length}개월`, String(months.length)],
        ['들었던 보험', [...into.map(key => COVER[key]), '산재보험'].join(', ')],
      ],
    },
  ],
};
const partsOf = job => PARTS[job.kind](job).filter(Boolean);
// 신고하고 낼 돈
const payOf = ({ kind, tax }) => ({ tax: ['낼 소득세', Math.max(0, tax)], local: ['낼 지방소득세', Math.max(0, tax)] }[kind]);

function textOf(job) {
  const { name, site } = KINDS[job.kind];
  const pay = payOf(job);
  return [
    `${name} (${site[0]}, ${korean(job.due)}까지)`,
    ...partsOf(job).flatMap(({ title, rows }) => [title && `[${title}]`, ...rows.map(([label, text]) => `${label}: ${text}`)]),
    pay && `${pay[0]}: ${won(pay[1])}`,
  ].filter(Boolean).join('\n');
}

// ---- 숫자 아래에 적을 말
const PATH = {
  tax: '홈택스에서 신고/납부, 세금신고, 원천세, 정기신고를 차례로 누릅니다. 손택스 앱에서도 됩니다. 신고한 다음 세금을 내는 것까지 해야 끝납니다.',
  local: '위택스에서 신고, 지방소득세, 특별징수를 차례로 누릅니다. 서울에 있는 가게는 이택스에서 합니다. 홈택스에서 원천세를 신고한 다음 바로 이어서 할 수도 있습니다. 이것도 내는 것까지 해야 끝납니다.',
  slip: '홈택스에서 지급명세·자료·공익법인, 직접작성 제출, 간이지급명세서(근로소득)를 차례로 누릅니다. 한 분씩 등록한 다음 제출하기까지 눌러야 끝납니다. 주민등록번호는 여기에 없으니 미리 준비하세요.',
  free: '홈택스에서 지급명세·자료·공익법인, 직접작성 제출, 간이지급명세서(거주자의 사업소득)를 차례로 누릅니다. 한 분씩 등록한 다음 제출하기까지 눌러야 끝납니다. 주민등록번호를 미리 준비하고, 업종코드는 하는 일에 맞게 고르세요.',
  came: '정보연계센터에서 네 가지 보험을 한 번에 신고할 수 있습니다. 직원을 처음 두었으면 사업장 신고를 먼저 합니다.',
  gone: '정보연계센터에서 네 가지 보험을 한 번에 신고할 수 있습니다. 그만둔 까닭은 사실대로 고르세요.',
};

// 칸마다 무엇을 적고 어디를 누르는지 적은 안내 글
const GUIDE = { tax: 'withholding-tax-return', local: 'withholding-tax-return#local', slip: 'monthly-wage-statement', free: 'monthly-wage-statement#what' };

const plainText = many => `아무것도 떼지 않는 것으로 고른 ${many}명도 들어 있습니다. 일용직으로 따로 신고하는 분이면 빼고 적으세요.`;

const NOTES = {
  tax: ({ half, months, payday, rows, quits, work, leave, leavers, year, flow }) => {
    const left = rows.filter(({ person, now }) => person.last.startsWith(now.month) && unsettled(store.data, person));
    const missed = rows.filter(({ person, now }) => now.gross > 0 && unyeared(store.data, person, now.month));
    const other = rows.filter(({ entry }) => !half && entry.paid && entry.paid.at.slice(0, 7) !== payday.slice(0, 7));
    return [
      flow.used === flow.due && `낼 세금이 0원이어도 신고는 합니다.${flow.used ? '' : ' 지방소득세는 낼 돈이 없습니다.'}`,
      left.length > 0 && ['그만둔 분은 마지막 급여를 줄 때 연말정산도 합니다. 아직 넣지 않았습니다: ', ...left.flatMap(({ person }, i) => [i > 0 && ', ', button('button', called(person), () => go('settle', { id: person.id }))]), '. 넣으면 중도퇴사 (A02)에 적을 숫자가 나옵니다.'],
      leave && `중도퇴사는 그만둔 분(${names(leavers)})의 연말정산입니다. 총지급액은 그해 1월분부터 준 급여를 식대까지 모두 더한 것입니다.${leave.tax < 0 ? ' 소득세는 돌려준 세금이라 앞에 빼기 표시를 붙입니다.' : ''}`,
      leavers.some(({ now }) => now.settle.lack) && '급여대장에 없는 달에도 식대를 주었으면 중도퇴사 총지급액에 더하세요.',
      half && leave && '반년마다 내는 가게가 중도퇴사 총지급액을 어느 달부터 더하는지는 126에 확인하세요.',
      half && months.length > 0 && `${monthsText(months)}의 급여를 더했습니다. 급여대장에 적지 않은 달이 있으면 더해서 적으세요.`,
      !half && !months.length && !year && '퇴직금은 그만둔 달과 보낸 달이 급여와 다르면 신고서를 따로 냅니다.',
      quits.some(x => x.irp) && 'IRP 계좌로 보낸 퇴직금은 소득세를 0원으로 적습니다. 사람 수와 금액은 적습니다.',
      work && work.meal > 0 && `총지급액에는 세금을 떼지 않는 식대 ${won(work.meal)}도 들어 있습니다.`,
      work && work.plain > 0 && plainText(work.plain),
      missed.length > 0 && ['지난해에도 다닌 분은 2월분 급여를 줄 때 연말정산을 합니다. 아직 넣지 않았습니다: ', ...missed.flatMap(({ person }, i) => [i > 0 && ', ', button('button', called(person), () => go('yearend', { id: person.id }))]), '. 넣으면 연말정산 (A04)에 적을 숫자가 나옵니다.'],
      year && `연말정산 (A04)의 총지급액은 지난해에 준 급여를 식대까지 모두 더한 것입니다.${year.tax < 0 ? ' 소득세는 돌려준 세금이라 앞에 빼기 표시를 붙입니다.' : ''} 신고 구분에서 '연말'도 고르세요.`,
      year && !half && !months.length && '2월분 급여를 3월에 주어도 연말정산은 2월 말일에 한 것으로 봅니다(소득세법 제134조). 그래서 급여와 따로 신고합니다. 1월분 급여의 원천세도 같은 날까지입니다.',
      year && half && '돌려준 세금을 7월까지 기다리지 않고 받고 싶으면 126에 물어보세요.',
      other.length > 0 && `${names(other)} 님에게는 ${nameOf(payday.slice(0, 7))}이 아닌 달에 보낸 것으로 적혀 있습니다. 준 달이 다르면 신고하는 달도 다릅니다.`,
    ];
  },
  local: ({ flow }) => [
    '위택스가 소득세의 10%로 다시 계산하면 몇십 원 다를 수 있습니다. 그때는 위택스에 나온 금액대로 내세요.',
    flow.used > 0 && '돌려준 세금은 신고서의 가감세액(조정액) 칸에 적어서 뺍니다. 적지 않고 덜 내면 안 낸 것이 됩니다. 이택스에서는 가감조정내역의 중도퇴사자환급에 적습니다. 칸의 이름은 조금 다를 수 있습니다.',
  ],
  slip: ({ old, to, lines, payday }) => [
    old && '2026년 7월부터 12월까지 준 급여를 한 번에 내는 것입니다. 여기에는 12월 급여만 있으니, 그 앞에 준 급여는 따로 더하세요.',
    '급여 등은 식대처럼 세금이 안 붙는 돈을 뺀 금액입니다.',
    lines.some(({ now }) => now.kind === 'none') && plainText(people(lines.filter(({ now }) => now.kind === 'none'))),
    payday.slice(0, 7) > to && lines.some(({ month }) => month.endsWith('-12')) && '12월에 일한 몫은 1월에 주었어도 12월에 준 것으로 적습니다.',
    !old && '이것을 내면 고용보험과 산재보험의 월 보수 신고는 따로 하지 않아도 됩니다.',
  ],
  free: () => ['프리랜서에게 준 돈은 언제 일했든 실제로 준 달로 적습니다.'],
  came: ({ into, age, rest, hours }) => [
    into.includes('health') && `건강보험은 14일 안에, 나머지는 ${korean(rest)}까지 신고합니다. 한 번에 하면 편합니다.`,
    '월 소득액은 식대처럼 세금이 안 붙는 돈을 뺀 한 달 급여입니다. 국민연금은 소득월액, 건강보험은 보수월액, 고용보험과 산재보험은 월 보수(2026년까지는 월평균보수)라고 부릅니다.',
    !hours && '급여를 금액으로 직접 적는 분이라 1주 소정근로시간은 여기에 없습니다.',
    age >= 60 && ['만 60세가 넘은 분이라 국민연금은 뺐습니다. ', age >= 65 && '65세가 넘어서 새로 온 분도 고용보험 신고는 합니다. 실업급여만 빠집니다. ', h('a', { href: '/guide/insurance-over-60' }, '나이마다 드는 보험')],
  ],
  gone: ({ person, into, rest, months, whole }) => [
    into.includes('health') && `건강보험은 14일 안에, 나머지는 ${korean(rest)}까지 신고합니다. 한 번에 하면 편합니다.`,
    months.length > 0 && `보수총액은 급여대장에 적은 ${monthsText(months)} 급여를 더한 것입니다. 식대는 뺐습니다.${whole ? '' : ' 그 앞에 준 급여가 있으면 더해서 적으세요.'}`,
    person.last >= '2027' && '2027년부터 고용보험과 산재보험에는 보수총액이 아니라 월 보수를 적도록 법이 바뀌었습니다. 신고서가 묻는 달의 급여에서 식대를 빼고 적으세요.',
  ],
};
const askTax = () => ['세금은 국번 없이 ', tel('126'), '에 물어보세요.'];
const askFour = () => ['국민연금 ', tel('1355'), ', 건강보험 ', tel('1577-1000'), ', 고용보험과 산재보험 ', tel('1588-0075'), '에 물어보세요.'];
const ASK = { local: () => ['지방소득세는 가게가 있는 시·군·구청에 물어보세요.'], came: askFour, gone: askFour };

// 날짜가 지난 것. 2027년에 준 직원 급여는 반년이 끝난 다음 달 말일까지 내면 가산세가 없다(소득세법 제81조의11 제3항)
function lateText({ kind, due, to }, now) {
  if (due >= now) {
    return '';
  }
  const limit = kind === 'slip' && to.startsWith('2027') && opened(to < '2027-07' ? '2027-07-31' : '2028-01-31');
  return `내는 날이 지났습니다. 아직 내지 않았으면 지금 내세요.${limit && now <= limit ? ` ${full(limit)}까지 내면 가산세가 붙지 않습니다(소득세법 제81조의11).` : ''}`;
}

// ---- 신고한 것으로 적기. 되돌리는 함수를 준다
function mark(jobs) {
  return edit(['reported'], (data) => {
    data.reported = { ...data.reported, ...Object.fromEntries(jobs.map(({ key, won: sum, tax }) => [key, { at: today(), won: sum, tax }])) };
  });
}
function unmark(key) {
  return edit(['reported'], (data) => {
    const { [key]: _, ...rest } = data.reported;
    data.reported = rest;
  });
}

// ---- 돌려준 세금이 낼 세금보다 많아서 남은 돈. 다음에 낼 세금에서 빼거나, 돌려받겠다고 신청한다
function over({ key, kind, half, flow }) {
  if (!flow?.over) {
    return '';
  }
  const [left, tax] = [won(flow.over), kind === 'tax'];
  const next = half ? '다음 반년치를 신고할 때' : '다음 달에 신고할 때';
  return [
    h('p.small', `돌려준 세금이 낼 세금보다 많아서 ${left}이 남았습니다. `, flow.asked
      ? tax ? '신고를 시작할 때 신고 구분에서 \'환급신청\'도 고르고, 환급신청액을 적은 다음 부표를 채웁니다.' : '가게가 있는 시·군·구청에 환급청구서를 냅니다.'
      : `${next} ${tax ? '전월 미환급세액 칸에 적고 ' : ''}그때 낼 세금에서 뺍니다. 이 급여대장이 그대로 넘깁니다. 다음에 낼 세금이 없을 것 같으면 돌려받겠다고 신청하세요.`),
    h('div.block', h('div.p-ticks', tick(tax ? '남은 돈을 돌려받겠다고 신청합니다' : '남은 돈을 돌려받겠다고 청구합니다', flow.asked, (on) => {
      const undo = edit(['asked'], (data) => {
        const { [key]: _, ...rest } = data.asked;
        data.asked = on ? { ...rest, [key]: true } : rest;
      });
      refresh();
      tell(on ? '남은 돈을 신청하는 것으로 바꿨습니다. 다음 신고로 넘기지 않습니다.' : '남은 돈을 다음 신고로 넘깁니다.', undo);
    }))),
  ];
}

// ---- 한 가지 신고
export function report({ key }) {
  const now = today();
  const job = filings(store.data, now).find(x => x.key === key);
  if (!job) {
    return gone();
  }
  const { kind, due, ready, done, moved } = job;
  const { name, site: [site, url], sums } = KINDS[kind];
  const area = h('textarea.copy', { 'readOnly': true, 'hidden': true, 'rows': 2, 'aria-label': '복사할 글' });
  const row = ([label, text, plain]) => (plain === undefined
    ? h('div.p-num', h('span', label), h('b', text))
    : button('button.p-num', [h('span', label), h('b', text), h('i', '복사')], async () => toast(await copy(plain, area) ? `${eul(text)} 복사했습니다.` : '여기서는 저절로 복사되지 않습니다. 맨 아래의 글을 길게 눌러 복사하세요.'), { 'aria-label': `${label} ${text} 복사` }));
  const pay = payOf(job);
  const late = !done && lateText(job, now);
  const notes = NOTES[kind](job).filter(Boolean);

  return screen(name, '',
    h('p.say', h('b', until(due)), `, ${site}`),
    late && h('p.notice', late),
    !ready && h('p.notice.tip', kind === 'gone' ? '아직 마지막 날이 지나지 않았습니다. 금액이 더 바뀔 수 있습니다.' : kind === 'came' ? '아직 처음 나온 날이 되지 않았습니다.' : `아직 ${job.half ? '반년' : nameOf(job.months[job.months.length - 1])}이 끝나지 않았습니다. 금액이 더 바뀔 수 있습니다.`),
    moved && h('div.notice',
      h('p', h('b', `${korean(done.at)}에 신고한 것으로 적은 뒤에 금액이 바뀌었습니다. `), `그때는 ${sums.map((x, i) => (i && done.tax < 0 ? `남은 환급세액 ${won(-done.tax)}` : `${x} ${won([done.won, done.tax][i])}`)).join(', ')}이었습니다. 이미 신고했으면 고쳐서 다시 내야 할 수 있습니다.`)),
    h('div.block',
      partsOf(job).map(({ title, name: own, rows }) => [title && h('h2.p-part', own ? mine(title) : title), rows.map(row)]).flat(2),
      pay && h('dl.total', h('dt', pay[0]), h('dd', bigWon(pay[1])))),
    area,
    notes.map(text => h('p.small', text)),
    over(job),
    h('p.small', PATH[kind], GUIDE[kind] && [' ', h('a', { href: `/guide/${GUIDE[kind]}${kind === 'tax' && job.leave ? '#leaver' : ''}` }, '적는 법 자세히 보기')]),
    h('a.btn.line', { href: url, target: '_blank', rel: 'noopener' }, `${site} 열기`),
    copyButton('button.btn.line', '모두 글로 복사하기', () => textOf(job), '복사했습니다.'),
    done && !moved
      ? h('p.say', `${korean(done.at)}에 신고한 것으로 적었습니다. `, button('button.plain', '안 한 것으로', () => {
        const undo = unmark(key);
        refresh();
        tell('아직 신고하지 않은 것으로 바꿨습니다.', undo);
      }))
      : ready && button('button.btn', moved ? '바뀐 금액으로 신고했음' : '신고했음', () => {
        const undo = mark([job]);
        back(); // 다음에 할 것이 있는 목록으로
        tell(`${name}, 오늘 한 것으로 적었습니다.`, undo);
      }),
    h('p.small', '급여대장에 적은 대로 더한 숫자입니다. 신고하기 전에 한 번 더 보세요. ', (ASK[kind] ?? askTax)()));
}

// ---- 목록
function line(job) {
  const { name, site } = KINDS[job.kind];
  const pay = payOf(job);
  return button('button.line', [
    h('span.buyer', h('b', name), h('small', site[0]), h('small.mine', about(job))),
    pay && h('span.sums', h('b', won(pay[1]))),
  ], () => go('report', { key: job.key }));
}
// 내는 날이 같은 것끼리 묶는다
function dated(list, now) {
  const days = [...new Set(list.map(x => x.due))];
  return h('div.block.list', days.map(due => [
    h(due < now ? 'h2.p-when.p-late' : 'h2.p-when', h('span', until(due)), h('small', due < now ? '날짜가 지남' : dayWord(due, now))),
    list.filter(x => x.due === due).map(line),
  ]).flat(2));
}

export function reports() {
  const { data } = store;
  const now = today();
  const { moved, todo, late, soon, done } = sorted(filings(data, now), now);
  const { next, day } = data.payday;
  const fold = (title, list, open, more) => list.length > 0 && h('details.p-fold', { open }, h('summary', `${title} ${list.length}`), dated(list, now), more);
  return screen('신고할 때 적을 것', '',
    h('p.say', '하나를 누르면 신고서에 적을 숫자가 나옵니다. 이 화면에서 신고가 되지는 않습니다.'),
    moved.length > 0 && [h('p.notice', '신고한 뒤에 급여를 고쳐서 금액이 달라졌습니다.'), dated(moved, now)],
    todo.length > 0 ? dated(todo, now) : h('div.block', h('p.p-none', '지금 신고할 것이 없습니다.')),
    fold('날짜가 오래 지난 것', late, false, button('button.plain', '모두 신고한 것으로 적기', () => {
      const undo = mark(late);
      refresh();
      tell(`${late.length}가지를 신고한 것으로 적었습니다.`, undo);
    })),
    fold('아직 금액이 바뀔 수 있는 것', soon, !todo.length),
    fold('신고한 것', [...done].reverse(), false),
    h('h2', '우리 가게에 맞추기'),
    h('div.block', h('div.p-ticks', tick('원천세를 반년마다 냅니다', data.half, (on) => {
      const undo = edit(['half'], all => (all.half = on));
      refresh();
      tell(on ? '반년치를 묶어 1월 10일과 7월 10일에 내는 것으로 바꿨습니다.' : '달마다 내는 것으로 바꿨습니다.', undo);
    }))),
    h('p.small', '직원이 20명을 넘지 않는 가게가 세무서에 신청해 승인받았을 때만 고르세요.'),
    h('div.more',
      now < `${FEB().slice(0, 4)}-07` && data.people.length > 0 && link('지난해 연말정산', yearWord(data), () => go('yearend', {})),
      link('가게와 급여 주는 날', `지금은 ${next ? '다음 달' : '같은 달'} ${day === 31 ? '마지막 날' : `${day}일`}입니다. 준 달에 따라 신고하는 달이 달라집니다`, () => go('shop'))),
    h('p.small', '새로 온 분은 처음 나온 날을, 그만둔 분은 마지막 날을 적으면 4대보험 신고도 나옵니다. 직원의 \'약속 고치기\'에서 적습니다. 퇴직금은 보낸 날을 적으면, 연말정산은 마지막 급여에 넣으면 원천세에 들어갑니다.'),
    h('details.p-fold', h('summary', '여기에 없는 신고'), h('ul.p-list',
      h('li', '근로소득과 퇴직소득 지급명세서: 해마다 3월 10일까지'),
      h('li', '일용직: 일용근로소득 지급명세서와 근로내용 확인신고'),
      h('li', '사업장 신고: 직원을 처음 두었을 때'))),
    h('p.small', '내는 날이 토요일, 일요일, 공휴일이면 다음 날로 적었습니다. 세무 상담이 아닙니다. ', askTax()));
}

// 급여 목록에 적을 말: '2월 10일까지 원천세, 지방소득세'
export function reportWord(now = today()) {
  const { moved, todo } = sorted(filings(store.data, now), now);
  if (moved.length) {
    return '신고한 뒤에 금액이 바뀐 것이 있습니다';
  }
  const next = todo.find(x => x.due >= now);
  return next
    ? `${korean(next.due)}까지 ${[...new Set(todo.filter(x => x.due === next.due).map(x => KINDS[x.kind].brief))].join(', ')}`
    : '원천세, 간이지급명세서, 4대보험에 적을 숫자';
}
