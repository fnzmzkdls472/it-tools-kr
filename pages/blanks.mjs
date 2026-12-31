// 빈 양식을 모두 모은 쪽(/forms). 양식을 누르면 가게 이름을 적어 PDF 에 찍는 화면(phone/papers)이 열린다.
// 자바스크립트가 없으면 카드는 그냥 빈 양식 PDF 로 가는 링크다.
// 새 양식을 만들면 papers.mjs 에 적고 아래 묶음 하나에 넣는다. 그림은 scripts/blank-forms.mjs --own 으로 만든다
import { BUSINESS } from './config.mjs';
import { GUIDES } from './guides.mjs';
import { PAPERS } from './papers.mjs';
import { PHONES } from './phones.mjs';
import { asset, crumbLd, esc, faq, faqLd, shell } from './lib.mjs';
import { own } from './phone/page.mjs';

// [주소의 # 뒤, 이름, 양식들]. # 뒤는 양식의 이름(papers.mjs 의 key)과 겹치면 안 된다
export const GROUPS = [
  ['trade', '거래처에 주는 서류', ['delivery', 'quote', 'receipt', 'work']],
  ['signed', '손님이 적고 서명하는 것', ['join', 'pt', 'refund', 'dojang', 'academy', 'proof', 'pet', 'hotel', 'beauty', 'gym', 'class', 'photo', 'info']],
  ['claims', '물건을 맡을 때', ['laundry', 'mending', 'repair']],
  ['orders', '주문과 예약', ['rice', 'cake', 'flower', 'day']],
  ['notices', '붙이거나 나눠 주는 안내문', ['seol', 'closed', 'hours', 'away', 'rise', 'prices', 'tuition', 'rates', 'kids', 'unclaimed']],
  ['money', '마감과 지출', ['shift', 'till', 'month', 'expense']],
  ['staff', '직원 근무, 휴가, 급여', ['hire', 'schedule', 'clock', 'dayoff', 'leave', 'leaves', 'push', 'payslip', 'payroll']],
  ['checks', '점검표', ['toilet', 'opening', 'unmanned', 'fridge', 'kitchen', 'vending', 'fire', 'facility', 'forklift', 'machines', 'empty']],
  ['safety', '현장 안전', ['tbm', 'risk', 'rule', 'lesson']],
  ['records', 'CCTV와 차량', ['sign', 'policy', 'log', 'car', 'diary']],
];
export const COUNT = Object.keys(PAPERS).length;
const nameOf = p => p.name.replace(/ 빈 양식(?:[과,] .*)?$/, ''); // '지출결의서 빈 양식과 영수증 붙이는 종이' 는 '지출결의서' 로 부른다
const picture = (p, tag) => asset(`img/blank/${p.file.replace('-blank.pdf', tag)}.webp`);

// 카드 하나. 첫 화면에서도 쓴다
export function card(key, href, more = '') {
  const p = PAPERS[key];
  return `<li><a href="${href}"${more}><img src="${picture(p, '-s')}" width="400" height="283" alt="" loading="lazy"><b>${esc(nameOf(p))}</b></a></li>`;
}

// 모음 쪽의 카드. data- 에 적은 것은 phone/papers/app.js 가 읽는다
function pick(key) {
  const p = PAPERS[key];
  const g = GUIDES.find(one => [one.paper].flat().includes(key));
  const tool = PHONES.find(one => one.path === g.phone);
  const data = {
    paper: key,
    file: p.file,
    big: picture(p, ''),
    note: p.note,
    how: `/guide/${g.slug}`,
    title: g.h1,
    ...(tool && { tool: tool.path + (g.make ? `#${g.make}` : ''), toolname: tool.line }),
    ...(BUSINESS && { custom: g.sign ? '/custom/sign' : '/custom' }),
  };
  return card(key, asset(`files/${p.file}`), Object.entries(data).map(([name, value]) => ` data-${name}="${esc(value)}"`).join(''));
}

const FAQ = [
  ['정말 무료인가요?', '네. 가게에서 쓰는 데 돈을 받지 않습니다. 양식 맨 아래에 too-liz.com이라고 작게 적혀 있습니다. 파일을 그대로 되파는 것만 하지 말아 주세요.'],
  ['적은 가게 이름과 전화번호는 어디로 가나요?', '어디로도 보내지 않습니다. 지금 쓰는 휴대폰이나 컴퓨터 안에서 PDF에 찍고, 다음에 또 쓰시도록 그 브라우저에만 남깁니다. 칸을 비우면 지워집니다.'],
  ['칸이나 글을 바꿀 수 있나요?', `아니요. PDF라서 가게 이름과 전화번호처럼 정해진 자리에만 찍힙니다.${BUSINESS ? ' 칸이 다른 양식이 있으면 사진으로 보내 주세요. 휴대폰에서 칸만 적어 쓰는 서류로 만들어 드립니다. 이것은 돈을 받고 하는 일입니다. <a href="/custom">맞춤 제작</a>에서 값을 보세요.' : ''}`],
  ['로고나 도장도 찍을 수 있나요?', '여기서는 글자만 찍습니다. 도장은 인쇄한 다음 찍으세요. 도장 찍을 자리는 비워 두었습니다.'],
  ['한글이나 워드 파일도 있나요?', '없습니다. PDF로만 드립니다. 거래명세서, 견적서, 근무표, 연차 관리대장, 마감 장부, 차량 운행기록부는 <a href="/#files">엑셀</a>로도 있습니다.'],
  ['적으면 아래 장에도 찍히는 양식지로 쓸 수 있나요?', '네. 가게에서 쓰실 것이면 PDF를 인쇄소에 맡기셔도 됩니다. 크기와 장수를 정하는 법, 인쇄 값은 <a href="/guide/ncr-forms-or-phone">양식지 맞추기 전에 정할 것</a>에 있습니다.'],
  ['프린터가 없으면 어떻게 하나요?', 'PDF를 카카오톡으로 나에게 보내 두었다가 인쇄할 수 있는 곳에서 뽑으세요. 인쇄하지 않고 <a href="/#phone">휴대폰에서 바로 적어 보내는 서류</a>도 있습니다.'],
];

export function blanks({ script, css }) {
  const path = '/forms';
  // 양식의 주소(/forms#laundry)로 바로 오거나 그 화면에서 새로 고친 사람에게 목록이 잠깐 비치지 않게, 그리기 전에 가린다
  const early = `try{var s=history.state||{};(s.screen?s.screen!="list":/^#(${Object.keys(PAPERS).join('|')})$/.test(location.hash))&&document.documentElement.classList.add("inner")}catch(e){}`;
  const titles = GROUPS.map(([id, title]) => `<a href="#${id}">${title}</a>`).join('');
  return shell({
    title: `빈 양식 ${COUNT}가지, 가게 이름 넣어서 PDF로 받기 (무료) | too-liz`,
    desc: '거래명세서, 견적서, 인수증, 회원가입서, 동의서, 주문서, 접수증, 휴무 안내문, 가격표, 근무표, 출퇴근 기록부, 휴가 신청서, 임금명세서, 급여대장, 점검표, 위험성평가표, TBM 일지 빈 양식입니다. 가게 이름과 전화번호를 적으면 양식에 찍혀 PDF로 나옵니다. 가입 없이 무료입니다.',
    path,
    og: 'forms',
    jsonld: [
      crumbLd('빈 양식 모음', path),
      faqLd(FAQ),
    ],
    script,
    body: `<section class="hero first"><div class="wrap">
<h1>가게 이름을 넣어 받는 <span class="cell">빈 양식 ${COUNT}가지</span></h1>
<p class="lead">양식을 고르고 가게 이름과 전화번호를 적으세요. 양식에 찍혀서 PDF로 나옵니다. A4에 그대로 인쇄하면 됩니다.</p>
<p class="small">무료입니다. 가입도 앱 설치도 없습니다.</p>
<figure class="named"><img src="${asset('img/forms-named.webp')}" width="1200" height="504" alt="거래명세서의 보내는 곳 칸에 가게 이름과 주소, 전화번호가 찍혀 있는 모습"><figcaption>거래명세서에 찍은 예시입니다. 이름과 번호는 지어낸 것입니다.</figcaption></figure>
</div></section>
<div id="app"><noscript><p class="wrap">자바스크립트를 켜야 가게 이름을 찍을 수 있습니다. 지금은 빈 양식만 받을 수 있습니다.</p></noscript></div>
<div class="about">
<section class="sec desk"><div class="wrap">
<h2>양식 고르기</h2>
<div class="jumps">${titles}</div>
${GROUPS.map(([id, title, keys]) => `<h3 id="${id}">${title}</h3>\n<ul class="shelf">${keys.map(pick).join('')}</ul>`).join('\n')}
</div></section>
<section class="sec"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(FAQ)}
</div></section>
${BUSINESS ? `<section class="sec desk"><div class="wrap">\n${own()}\n</div></section>\n` : ''}</div>`,
  })
    .replace('</head>', () => `<style>${css}</style>\n<script>${early}</script>\n</head>`);
}
