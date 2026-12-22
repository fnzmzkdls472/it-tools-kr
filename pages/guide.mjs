import { GUIDES } from './guides.mjs';
import { PHONES } from './phones.mjs';
import { SITE } from './config.mjs';
import { crumbLd, esc, faq, faqLd, shell } from './lib.mjs';

const day = d => `${+d.slice(0, 4)}년 ${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
// 좁은 화면에서 표만 옆으로 밀리게 한다
const tables = html => html.replace(/<table/g, '<div class="table"><table').replace(/<\/table>/g, '</table></div>');

export const guidePath = g => `/guide/${g.slug}`;

export function guide(g) {
  const path = guidePath(g);
  const phone = PHONES.find(p => p.path === g.phone);
  const others = GUIDES.filter(x => x !== g).slice(0, 4);
  const seen = g.sources.filter(s => s.seen === '직접 봄');
  return shell({
    title: g.title,
    desc: g.desc,
    path,
    jsonld: [
      crumbLd(g.h1, path),
      { '@context': 'https://schema.org', '@type': 'Article', 'headline': g.h1, 'description': g.desc, 'inLanguage': 'ko', 'datePublished': g.date, 'dateModified': g.changed ?? g.date, 'mainEntityOfPage': SITE + path, 'author': { '@type': 'Organization', 'name': '오토플로우', 'url': `${SITE}/about` }, 'publisher': { '@type': 'Organization', 'name': 'too-liz', 'url': `${SITE}/` } },
      ...(g.faq?.length ? [faqLd(g.faq)] : []),
    ],
    body: `<article class="wrap">
<p class="crumb"><a href="/guide">‹ 안내 글</a></p>
<div class="head">
<h1>${esc(g.h1)}</h1>
<p class="lead">${esc(g.lead)}</p>
</div>
<div class="text">
${g.blocks.map(b => `<h2>${esc(b.h2)}</h2>\n${tables(b.html)}`).join('\n')}
${g.faq?.length ? `<h2>자주 묻는 것</h2>\n${faq(g.faq)}` : ''}
<div class="next"><a class="btn" href="${g.next.href}">${esc(g.next.text)}</a>${phone ? `<a class="btn line" href="${phone.path}">휴대폰에서 바로 만들기</a>` : ''}</div>
<p class="when">${seen.length ? `참고한 곳: ${seen.map(s => `<a href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a>`).join(', ')}<br>` : ''}${day(g.changed ?? g.date)}에 확인했습니다.</p>
</div>
</article>
${others.length ? `<section class="sec desk"><div class="wrap"><h2>다른 안내 글</h2><div class="links">${others.map(o => `<a href="${guidePath(o)}">${esc(o.h1)}</a>`).join('')}</div></div></section>` : ''}`,
  });
}

export function guideList() {
  return shell({
    title: '거래명세서, 견적서, 부가세 안내 글 | too-liz',
    desc: '거래명세서와 견적서 쓰는 법, 부가세 셈하는 법처럼 작은 가게에서 자주 막히는 것을 짧게 적었습니다.',
    path: '/guide',
    jsonld: [crumbLd('안내 글', '/guide')],
    body: `<div class="wrap">
<p class="crumb"><a href="/">‹ 첫 화면</a></p>
<div class="head">
<h1>안내 글</h1>
<p class="lead">작은 가게에서 자주 막히는 것을 짧게 적었습니다.</p>
<ul class="rows">${GUIDES.map(g => `<li><a class="row one" href="${guidePath(g)}"><div><h3>${esc(g.h1)}</h3><p>${esc(g.desc)}</p></div></a></li>`).join('')}</ul>
</div></div>`,
  });
}
