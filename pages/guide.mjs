import { readFileSync } from 'node:fs';
import { GUIDES } from './guides.mjs';
import { PHONES } from './phones.mjs';
import { PAPERS, putName } from './papers.mjs';
import { BUSINESS, SHELF, SITE } from './config.mjs';
import { customerNote, menuNote, onlineNote, siteNote, soldNote } from './excel-tools.mjs';
import { OWN, OWN_SIGN, asset, crumbLd, esc, faq, faqLd, guideLinks, shell, tables } from './lib.mjs';

const app = readFileSync(new URL('./app.js', import.meta.url), 'utf-8');
const day = d => `${+d.slice(0, 4)}년 ${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
// 글 안의 그림과 받을 파일. 안내 글은 lib.mjs 보다 먼저 읽힐 때가 있어서 주소를 여기서 붙인다
const pictures = html => html.replace(/ (src|href)="((?:img|files)\/[^"]+)"/g, (all, key, file) => ` ${key}="${asset(file)}"`);
// 식 뒤의 안 보이는 이음표(probe.mjs 의 f)는 조사가 붙을 때만 쓸모가 있다. 식만 있는 줄에 두면 줄째 골라 복사할 때 따라가서 엑셀이 식으로 읽지 못한다
const clean = html => html.replace(/&#8288;(?=\s*<)/g, '');
// '3월'과 '2일까지', '100만'과 '원', '10℃'와 '를' 사이에서 줄이 갈라지지 않게 한다
function keep(html) {
  return html.replace(/(\d월) (\d+일)/g, '$1&nbsp;$2').replace(/(\d[만억]) (원)/g, '$1&nbsp;$2')
    .replace(/(<[^>]*>)|운영·관리|-?\d[\d,.]*(?:~-?\d+)?[℃㎡][가-힣]*/g, (all, tag) => tag ?? `<span class="keep">${all}</span>`);
}

export const guidePath = g => `/guide/${g.slug}`;
// 도구로 가는 단추. 글에 say 를 적으면 그 말로, 컴퓨터에서도 보인다
const where = phone => (phone.say ? '' : ' on-phone');
const toTool = (phone, look = '') => `<a class="btn${look}" href="${phone.path}">${phone.say ?? '휴대폰에서 바로 만들기'}</a>`;

// 손으로 적는 빈 양식. 양식을 찾아온 사람이 바로 보게 글 앞에 둔다
function paper(key, phone, excel) {
  const p = PAPERS[key];
  const file = asset(`files/${p.file}`);
  const put = putName(key, '넣어서 받기');
  const [width, height] = p.wide ? [1123, 794] : [794, 1123];
  return `<div class="paper${p.wide ? ' wide' : ''}"><a href="${file}" tabindex="-1" aria-hidden="true"><img src="${asset(`img/${p.img}`)}" width="${width}" height="${height}" alt="${esc(p.alt)}"></a><div><b>${esc(p.name)}</b><p>${esc(p.note)}</p><div class="acts"><a class="btn line" href="${file}">PDF로 받기</a>${put && `<a class="btn line" href="/forms#${key}">${put}</a>`}${phone ? toTool(phone, where(phone)) : ''}${excel ? `<a class="btn on-pc" href="${excel}">엑셀로 받기</a>` : ''}</div></div></div>`;
}

// 빈 양식이 여럿일 때는 작은 그림을 나란히 놓는다. 그림을 누르면 PDF 가 열리고, 그 아래 줄을 누르면 가게 이름을 찍는 화면(/forms)이 열린다
function slip(key) {
  const p = PAPERS[key];
  const put = putName(key);
  return `<div><a href="${asset(`files/${p.file}`)}"><img src="${asset(`img/${p.img}`)}" width="794" height="555" alt="${esc(p.alt)}"><b>${esc(p.name)}</b><span>PDF로 받기</span></a>${put && `<a href="/forms#${key}">${put}</a>`}</div>`;
}
function papers(list, note, phone, excel) {
  return `<div class="slips${{ 2: ' twin', 3: ' three' }[list.length] ?? ''}">${list.map(slip).join('')}</div>
<p class="slip-note">${esc(note)}</p>${phone ? `\n<div class="next${where(phone)}" style="margin-top:18px">${toTool(phone)}</div>` : ''}${excel ? `\n<div class="next on-pc" style="margin-top:18px"><a class="btn" href="${excel}">엑셀로 받기</a></div>` : ''}`;
}

// 긴 글의 차례. 휴대폰에서 찾는 대목으로 바로 가게 하고, 글을 밀어내지 않게 접어 둔다
const LONG = 6;
const partId = (b, i) => b.id ?? `part-${i + 1}`;
const parts = g => [...g.blocks.map((b, i) => [partId(b, i), b.h2]), ...(g.faq?.length ? [['faq', '자주 묻는 것']] : [])];
const index = g => (g.blocks.length < LONG ? '' : `<details class="fold parts"><summary>이 글의 차례</summary><ol>${parts(g).map(([id, h2]) => `<li><a href="#${id}">${keep(esc(h2))}</a></li>`).join('')}</ol></details>`);
// early: 글을 다 읽기 전에 쓰려는 사람이 많은 도구. [주소, 단추의 말]
const early = g => (g.early ? `<div class="next early"><a class="btn line" href="${g.early[0]}">${esc(g.early[1])}</a></div>` : '');

export function guide(g) {
  const path = guidePath(g);
  const tool = PHONES.find(p => p.path === g.phone);
  const phone = tool && { path: tool.path + (g.make ? `#${g.make}` : ''), say: g.say }; // make: 도구 안에서 바로 열 것
  const sheet = g.sheet ?? (g.next.href.startsWith('/excel/') && g.next.href); // 같은 일을 하는 엑셀. next 가 엑셀 파일이 아니면 sheet 에 따로 적는다
  const sold = SHELF && g.blocks.some(({ html }) => html.includes(`href="${SHELF.path}"`)); // 글 안에서 파는 급여 엑셀을 이미 알렸으면 끝에 또 적지 않는다
  const at = GUIDES.indexOf(g);
  const others = [...GUIDES.slice(at + 1), ...GUIDES.slice(0, at)]; // 다음 글부터 차례로
  const og = g.og ?? g.files[0] ?? 'home';
  return shell({
    title: g.title,
    desc: g.desc,
    path,
    og,
    script: g.blocks.some(({ html }) => html.includes('data-copy')) ? app : '', // 글 복사 단추는 문구를 모은 글에 있다
    jsonld: [
      crumbLd(g.h1, path),
      { '@context': 'https://schema.org', '@type': 'Article', 'headline': g.h1, 'description': g.desc, 'image': SITE + asset(`img/og-${og}.png`), 'inLanguage': 'ko', 'datePublished': g.date, 'dateModified': g.changed ?? g.date, 'mainEntityOfPage': SITE + path, 'author': { '@type': 'Organization', 'name': '오토플로우', 'url': `${SITE}/about` }, 'publisher': { '@type': 'Organization', 'name': 'too-liz', 'url': `${SITE}/` } },
      ...(g.faq?.length ? [faqLd(g.faq)] : []),
    ],
    body: `<article class="wrap">
<p class="crumb"><a href="/guide">‹ 안내 글</a></p>
<div class="head">
<h1>${keep(esc(g.h1))}</h1>
<p class="lead">${keep(esc(g.lead))}</p>
${Array.isArray(g.paper) ? papers(g.paper, g.paperNote, phone, sheet) : g.paper ? paper(g.paper, phone, sheet) : g.top ? pictures(g.top) : ''}
${early(g)}${index(g)}
</div>
<div class="text">
${g.blocks.map((b, i) => `<h2 id="${partId(b, i)}">${keep(esc(b.h2))}</h2>\n${keep(tables(pictures(clean(b.html))))}`).join('\n')}
${g.faq?.length ? `<h2 id="faq">자주 묻는 것</h2>\n${faq(g.faq.map(([q, a]) => [q, keep(clean(a))]))}` : ''}
${phone ? `<div class="next${where(phone)}">${toTool(phone)}</div>\n` : ''}<div class="next${phone && !phone.say ? ' on-pc' : ''}"><a class="btn${phone?.say ? ' line' : ''}" href="${g.next.href}">${esc(g.next.text)}</a></div>
${sold ? '' : soldNote([...g.files, ...(g.near ?? [])])}${g.cook ? menuNote() : ''}${g.online ? onlineNote() : ''}${g.site ? siteNote() : ''}${g.regulars ? customerNote() : ''}${BUSINESS && g.paper && !g.book ? `<h2>쓰던 양식이 따로 있나요?</h2>\n<p>${g.sign ? OWN_SIGN : OWN}</p>\n<div class="next" style="margin-top:18px"><a class="btn line" href="${g.sign ? '/custom/sign' : '/custom'}">${g.sign ? '회원가입서 본보기 눌러 보기' : '값과 순서 보기'}</a></div>\n` : ''}${BUSINESS && g.book ? `<h2>${esc(g.book.h2)}</h2>\n<p>${g.book.html}</p>\n<div class="next" style="margin-top:18px"><a class="btn line" href="/custom/excel">엑셀 예시와 값 보기</a></div>\n` : ''}<p class="when">${day(g.changed ?? g.date)}에 ${g.changed ? '고쳤' : '적었'}습니다.</p>
</div>
</article>
${others.length ? `<section class="sec desk"><div class="wrap"><h2>다른 안내 글</h2>${guideLinks(others)}</div></section>` : ''}`,
  });
}

// 글 목록(rss.xml)에 담을 글. 글과 표와 링크만 남기고, 꾸밈과 단추는 뺀다
export function story(g) {
  const here = SITE + guidePath(g);
  const html = [
    `<p>${esc(g.lead)}</p>`,
    ...g.blocks.map(b => `<h2>${esc(b.h2)}</h2>\n${pictures(clean(b.html))}`),
    ...(g.faq?.length ? ['<h2>자주 묻는 것</h2>', ...g.faq.map(([q, a]) => `<h3>${esc(q)}</h3>\n<p>${clean(a)}</p>`)] : []),
    `<p><a href="${g.next.href}">${esc(g.next.text)}</a></p>`,
  ].join('\n');
  return html
    .replace(/<(button|svg)\b[^>]*>[\s\S]*?<\/\1>|<\/?(?:div|span|section|details|mark|wbr)\b[^>]*>/g, '')
    .replace(/(<\/?)summary\b[^>]*>/g, '$1h3>')
    .replace(/ (?:class|id|style|tabindex|loading|hidden|aria-[a-z]+|data-[a-z-]+)(?:="[^"]*")?(?=[ >])/g, '')
    .replace(/ (href|src)="#/g, ` $1="${here}#`)
    .replace(/ (href|src)="\//g, ` $1="${SITE}/`);
}

export function guideList() {
  return shell({
    title: '거래명세서, 견적서, 동의서, 근무표와 엑셀 오류 안내 글 | too-liz',
    desc: '거래명세서, 견적서, 동의서, 회원가입서, 입관원서, 수강신청서, 교육비납입증명서, 주문서, 택배 주문 문구, 근무표, 휴가 신청서, 임금명세서, 납품확인서, 작업확인서, 지출결의서, 휴무 안내문, 새해 인사말, CCTV 안내판, 차량 운행일지, 위험성평가표, TBM 일지, 점검표 쓰는 법과 부가세 1원 차이, 엑셀 합계와 VLOOKUP 오류, 안 열리는 엑셀 고치는 법을 채운 예시로 보여 줍니다.',
    path: '/guide',
    jsonld: [crumbLd('안내 글', '/guide')],
    body: `<div class="wrap">
<p class="crumb"><a href="/">‹ 첫 화면</a></p>
<div class="head">
<h1>안내 글</h1>
<p class="lead">작은 가게에서 자주 막히는 것을 채운 예시로 보여 줍니다.</p>
<ul class="rows">${GUIDES.map(g => `<li><a class="row one" href="${guidePath(g)}"><div><h3>${keep(esc(g.h1))}</h3><p>${keep(esc(g.desc))}</p></div></a></li>`).join('')}</ul>
</div></div>`,
  });
}
