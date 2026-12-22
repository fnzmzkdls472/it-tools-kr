import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { BUSINESS, MAIL, SITE } from './config.mjs';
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

// 좁은 화면에서도 한 줄에 들어가야 한다. 넷이 되면 계산기는 넓은 화면에만 둔다
const NAV = [
  ...(PHONES.length ? [['/#phone', '휴대폰 서류', 'phone']] : []),
  ['/#files', PHONES.length ? '엑셀' : '무료 엑셀', 'files'],
  ...(BUSINESS ? [['/custom', '맞춤 제작', 'custom']] : []),
  ['/#calc', '계산기', 'calc'],
];

export function mailto(subject, body = '') {
  return `mailto:${MAIL}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
}

function footer() {
  const b = BUSINESS;
  const info = b
    ? `<p>상호 ${esc(b.name)}, 대표 ${esc(b.owner)}, 사업자등록번호 ${esc(b.number)}<br>주소 ${esc(b.address)}<br>전화 ${esc(b.phone)}, 메일 <a href="${mailto('too-liz 문의')}">${esc(MAIL)}</a>${b.report ? `<br>통신판매업 ${esc(b.report)}` : ''}</p>`
    : `<p>too-liz는 오토플로우가 운영합니다.<br>문의 <a href="${mailto('too-liz 문의')}">${esc(MAIL)}</a></p>`;
  return `<footer class="foot"><div class="wrap">
<nav aria-label="아래 메뉴">${PHONES.length ? '<a href="/#phone">휴대폰 서류</a>' : ''}<a href="/#files">무료 엑셀</a>${b ? '<a href="/custom">맞춤 제작</a>' : ''}<a href="/tools">도구 모두 보기</a>${GUIDES.length ? '<a href="/guide">안내 글</a>' : ''}<a href="/about">소개</a><a href="/privacy">개인정보처리방침</a></nav>
${info}
<p>계산기와 개발자용 도구는 오픈소스 <span class="keep"><a href="https://github.com/CorentinTh/it-tools">it-tools</a>(GPL-3.0)를</span> 바탕으로 만들었습니다. <a class="keep" href="https://github.com/fnzmzkdls472/it-tools-kr">소스 보기</a></p>
</div></footer>`;
}

export function shell({ title, desc, path, og = 'home', current = '', jsonld = [], body, script = '', noindex = false }) {
  const url = SITE + (path === '/' ? '/' : path);
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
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
<main id="main">
${body}
</main>
${footer()}
${script ? `<script>${script}</script>` : ''}
</body>
</html>
`;
}

// 카카오톡 안에서는 파일이 받아지지 않는 일이 있다. 평소에는 숨겨 두고 app.js 가 카카오톡에서만 보인다
export const kakao = path => `<div class="kakao"><b>카카오톡 안에서 보고 계십니다.</b> 여기서는 파일이 받아지지 않을 수 있습니다.<br><a class="btn" href="${path}">다른 브라우저로 열기</a></div>`;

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
