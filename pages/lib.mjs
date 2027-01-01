import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { BUSINESS, MAIL, PRICE, SITE } from './config.mjs';
import { PHONES } from './phones.mjs';
import { GUIDES } from './guides.mjs';

// 글꼴은 1년, 그림은 하루, 엑셀은 네 시간까지 손님 브라우저에 남는다. 내용이 바뀌면 주소도 바뀌게 해서, 전에 온 손님도 새 것을 받게 한다.
export const asset = name => `/s/${name}?v=${createHash('md5').update(readFileSync(new URL(`./assets/${name}`, import.meta.url))).digest('hex').slice(0, 8)}`;

const css = readFileSync(new URL('./style.css', import.meta.url), 'utf-8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s*\n\s*/g, '')
  .replace(/\s*([{}:;,>])\s*/g, '$1')
  .replace(/\/s\/(font\/\w+\.woff2)/g, (_, name) => asset(name));

// 휴대폰 서류와 맞춤 제작에만 나오는 글자의 글꼴은 그 글자가 있는 쪽에만 적는다. 다른 쪽은 그만큼 가볍다
const more = new Set(readFileSync(new URL('./font-chars-more.txt', import.meta.url), 'utf-8'));
const light = css.replace(/@font-face\{[^}]*\/more\.woff2[^}]*\}/, '');
const styleFor = text => ([...text].some(c => more.has(c)) ? css : light);

export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const won = n => Math.round(n).toLocaleString('ko-KR');
// 글 속의 표를 감싸서, 좁은 화면에서는 표만 옆으로 밀리게 한다
export const tables = html => html.replace(/<table/g, '<div class="table"><table').replace(/<\/table>/g, '</table></div>');

// 맞춤 제작을 알리는 글. 첫 화면, 안내 글, 휴대폰 서류에서 함께 쓴다. 열리지 않았으면 비어 있다
const deal = `모양은 되도록 그대로 둡니다. 하나에 <b>${won(PRICE)}원</b>이고 한 번만 내십니다.`;
export const OWN = BUSINESS ? `쓰던 종이 양식을 사진으로 보내 주시면, 칸만 적어 쓰는 휴대폰 서류로 만들어 드립니다. ${deal}` : '';
// 서명을 받는 가게에 알리는 글. 동의서 도구와 동의서 안내 글에서 쓴다
export const OWN_SIGN = BUSINESS ? `쓰던 동의서나 회원가입서를 사진으로 보내 주시면, 휴대폰이나 태블릿에서 적고 서명받게 만들어 드립니다. ${deal}` : '';

// 글자를 크게 키워 메뉴가 세 줄이 되면 화면을 많이 가리므로, 그때는 따라다니지 않게 한다(머리 바로 뒤의 짧은 코드).
// 좁은 화면에서도 한 줄에 들어가야 한다. 넷이 되면 마지막 것(맞춤 제작)은 넓은 화면에만 둔다. 좁은 화면에서도 아래 메뉴와 첫 화면에서 이어진다
const NAV = [
  ...(PHONES.length ? [['/#phone', '휴대폰 서류', 'phone']] : []),
  ['/#files', PHONES.length ? '엑셀' : '무료 엑셀', 'files'],
  ['/#calc', '계산기', 'calc'],
  ...(BUSINESS ? [['/custom', '맞춤 제작', 'custom']] : []),
];

// 스레드나 카카오톡 같은 앱 안에서는 파일 단추가 듣지 않는다. 파일을 받는 쪽마다 저절로 들어가, 휴대폰의 브라우저로 내보낸다
const read = name => readFileSync(new URL(name, import.meta.url), 'utf-8');
export const OUT = `(function () {\n${`${read('./inapp.js')}${read('./out.js')}`.replace(/^export |^\s*(?:\/\/.*|\/\*.*\*\/)?\n/gm, '')}})();`;
const gives = html => /<a\b(?![^>]*data-paper)[^>]*href="\/s\/files\//.test(html);

export function mailto(subject, body = '') {
  return `mailto:${MAIL}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
}

// 대표자 이름과 전화번호는 첫 화면 맨 아래와 맞춤 제작 안내의 '파는 사람', 두 곳에만 보인다.
// 이름으로 검색했을 때 걸리지 않도록 쪽에는 적지 않는다. 검색 로봇이 읽지 않게 막아 둔 파일(/s/who.js, public/robots.txt)이 화면에서 채운다.
export const who = key => `<span data-who="${key}">화면이 다 열리면 보입니다</span>`;

export function whoScript() {
  const data = Buffer.from(JSON.stringify({ owner: BUSINESS.owner, phone: BUSINESS.phone })).toString('base64');
  return `{const d=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob('${data}'),c=>c.charCodeAt(0))));
for(const e of document.querySelectorAll('[data-who]')){const v=d[e.dataset.who];e.textContent=v;if(e.dataset.who==='phone'){const a=document.createElement('a');a.href='tel:'+v;a.textContent=v;e.textContent='';e.append(a)}}}
`;
}

// 공정거래위원회 사업자정보 공개페이지. 여기 적은 사업자 정보가 맞는지 손님이 확인하는 곳이라, 첫 화면에서 이어 주어야 한다.
const ftc = number => `https://www.ftc.go.kr/bizCommPop.do?wrkr_no=${String(number).replace(/\D/g, '')}`;

// 첫 화면에는 파는 사람 정보가 모두 있어야 한다(전자상거래법 제10조). 휴대폰에서는 대표자와 등록번호를 눌러서 보게 할 수 있다(시행규칙 제7조 제3항).
// 다른 쪽에서는 맞춤 제작 안내의 '파는 사람'으로 이어 준다.
function footer(path) {
  const b = BUSINESS;
  const first = b && path === '/';
  const both = first ? `대표 ${who('owner')}<br>사업자등록번호 ${esc(b.number)}` : '';
  const info = first
    ? `<p>상호 ${esc(b.name)}<span class="flat"><br>${both}</span><br>통신판매업 ${esc(b.report)}<br>주소 ${esc(b.address)}<br>전화 ${who('phone')}<br>메일 <a href="${mailto('too-liz 문의')}">${esc(MAIL)}</a><br>호스팅 Cloudflare, Inc.</p>
<details><summary>사업자 정보 보기</summary><p>${both}</p></details>`
    : `<p>too-liz는 오토플로우가 운영합니다.<br>문의 <a href="${mailto('too-liz 문의')}">${esc(MAIL)}</a></p>`;
  return `<footer class="foot"><div class="wrap">
<nav aria-label="아래 메뉴">${PHONES.length ? '<a href="/#phone">휴대폰 서류</a>' : ''}<a href="/#files">무료 엑셀</a><a href="/forms">빈 양식</a>${b ? '<a href="/custom">맞춤 제작</a>' : ''}<a href="/tools">도구 모두 보기</a>${GUIDES.length ? '<a href="/guide">안내 글</a>' : ''}<a href="/about">소개</a>${b ? `<a href="/terms">이용약관</a>${first ? `<a href="${ftc(b.number)}">사업자정보 확인</a>` : '<a href="/custom#seller">사업자 정보</a>'}` : ''}<a href="/privacy">개인정보처리방침</a></nav>
${info}
<p>계산기와 개발자용 도구는 오픈소스 <span class="keep"><a href="https://github.com/CorentinTh/it-tools">it-tools</a>(GPL-3.0)를</span> 바탕으로 만들었습니다. <a class="keep" href="https://github.com/fnzmzkdls472/it-tools-kr">소스 보기</a></p>
</div></footer>`;
}

// 서류(PDF)의 작은 글씨를 눌러 들어온 횟수(from=doc)와 영상에 적은 짧은 주소 /pay 로 들어온 횟수(from=pay)만 센다(shelf/count.js). 주소의 표시는 세고 나서 지운다
export const CAME = '{const from=/[?&]from=(doc|pay)(?:&|$)/.exec(location.search);if(from){document.documentElement.dataset.came=from[1];navigator.sendBeacon&&navigator.sendBeacon(\'/api/count\',(from[1]===\'pay\'?\'pay\':location.pathname.replace(/\\/$/,\'\').split(\'/\').pop()||\'home\')+\' came\'+(navigator.webdriver?\' test\':\'\'));history.replaceState(history.state,\'\',location.pathname+location.hash)}}';
const comes = path => path === '/' || path === '/excel/payslips' || path === '/calc/part-time-pay' || path.startsWith('/phone/');

const TOP = '{const t=document.querySelector(\'.top\');if(t.offsetHeight>130)t.style.position=\'static\'}';

// 주소에 열쇠가 든 쪽(quiet)에서 돌 수 있는 것을 정한다. 우리 스크립트만 돌고, 바깥으로는 아무것도 보내지 못한다.
// 방문자를 세는 코드처럼 중간에 끼워 넣은 것은 돌지 않는다. 만든 뒤에 HTML 을 고치면 우리 것도 돌지 않는다
const quietRule = scripts => `default-src 'none'; script-src ${scripts.map(s => `'sha256-${createHash('sha256').update(s).digest('base64')}'`).join(' ')}; style-src 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'`;

export function shell({ title, desc, path, og = 'home', current = '', jsonld = [], body, script = '', noindex = false, quiet = false }) {
  const url = SITE + (path === '/' ? '/' : path);
  const foot = footer(path);
  const seller = `${body}${foot}`.includes('data-who') ? `<script src="/s/who.js?v=${createHash('md5').update(whoScript()).digest('hex').slice(0, 8)}"></script>\n` : '';
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
${quiet ? `<meta http-equiv="Content-Security-Policy" content="${quietRule([TOP, script])}">\n<meta name="referrer" content="no-referrer">\n` : ''}<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : `<meta name="robots" content="max-image-preview:large">\n<link rel="canonical" href="${url}">`}
<meta name="naver-site-verification" content="b8c72d5e07072998e5fa4d88cef5d7d3313ea924">
<meta property="og:type" content="website">
<meta property="og:site_name" content="too-liz">
<meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}${asset(`img/og-${og}.png`)}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff">
<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
${GUIDES.length ? '<link rel="alternate" type="application/rss+xml" title="too-liz 안내 글" href="/rss.xml">\n' : ''}<link rel="preload" href="${asset('font/sans.woff2')}" as="font" type="font/woff2" crossorigin>
<style>${styleFor(title + body + script)}</style>
${jsonld.map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body>
<a class="skip" href="#main">본문으로 가기</a>
<header class="top"><div class="wrap"><a class="brand" href="/" aria-label="too-liz 첫 화면"><i></i>too-liz</a>
<nav aria-label="주 메뉴"${NAV.length > 3 ? ' class="four"' : ''}>${NAV.map(([h, t, k]) => `<a href="${h}"${k === current ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav></div></header>
<script>${TOP}</script>
<main id="main">
${body}
</main>
${foot}
${!quiet && comes(path) ? `<script>${CAME}</script>\n` : ''}${script ? `<script>${script}</script>` : ''}${gives(body) ? `\n<script>${OUT}</script>` : ''}
${seller}</body>
</html>
`;
}

// 안내 글의 목록. 앞의 여덟 개만 펴 두고 나머지는 접는다
const OPEN = 8;
const rowsOf = list => `<div class="links">${list.map(g => `<a href="/guide/${g.slug}">${esc(g.h1)}</a>`).join('')}</div>`;
export const guideLinks = list => rowsOf(list.slice(0, OPEN)) + (list.length > OPEN ? `<details class="fold"><summary>나머지 ${list.length - OPEN}개 보기</summary>${rowsOf(list.slice(OPEN))}</details>` : '');

export function faq(items) {
  return `<div class="faq">${items.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${a}</p></details>`).join('')}</div>`;
}

export function faqLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    'mainEntity': items.map(([q, a]) => ({ '@type': 'Question', 'name': q, 'acceptedAnswer': { '@type': 'Answer', 'text': a.replace(/<[^>]+>/g, '') } })),
  };
}

export function crumbLd(name, path) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    'itemListElement': [
      { '@type': 'ListItem', 'position': 1, 'name': 'too-liz', 'item': `${SITE}/` },
      { '@type': 'ListItem', 'position': 2, 'name': name, 'item': SITE + path },
    ],
  };
}
