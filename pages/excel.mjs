import { readFileSync } from 'node:fs';
import { FILES } from './files.mjs';
import { KNOW } from './files-know.mjs';
import { PHONES } from './phones.mjs';
import { GUIDES } from './guides.mjs';
import { PAPERS, putName } from './papers.mjs';
import { BUSINESS } from './config.mjs';
import { fixTools, menuNote, siteNote, soldNote } from './excel-tools.mjs';
import { asset, crumbLd, esc, faq, faqLd, mailto, shell, tables } from './lib.mjs';

const app = readFileSync(new URL('./app.js', import.meta.url), 'utf-8');
const size = file => `${Math.max(1, Math.round(readFileSync(new URL(`./assets/files/${file}`, import.meta.url)).length / 1024)).toLocaleString('ko-KR')}KB`;

// 그림의 너비와 높이는 PNG 파일 머리에서 읽는다. 세로로 긴 그림은 넓은 화면에서 두 줄 높이를, 가로로 아주 긴 그림은 두 칸을 차지한다. slide: 휴대폰에서만 크게 두고 옆으로 민다
function picture(p, i) {
  const b = readFileSync(new URL(`./assets/img/${p.src}`, import.meta.url));
  const [w, h] = [b.readUInt32BE(16), b.readUInt32BE(20)];
  return `<figure${h > w ? ' class="tall"' : w > h * 2.4 ? ' class="long"' : p.slide ? ' class="long slide"' : ''}><a class="shot" href="${asset(`img/${p.src}`)}"><img src="${asset(`img/${p.src}`)}" width="${w}" height="${h}" alt="${esc(p.alt)}"${i ? ' loading="lazy"' : ''}></a><figcaption>${p.cap}</figcaption></figure>`;
}

const COMMON = [
  ['정말 무료인가요?', '네. 가게나 회사에서 쓰는 데 돈을 받지 않습니다. 파일을 그대로 되파는 것만 하지 말아 주세요.'],
  ['어떤 프로그램에서 열리나요?', '컴퓨터의 엑셀 2010 이상에서 쓰도록 만들었습니다. 매크로는 없습니다. 처음 열 때 맨 위에 노란 띠가 나오면 편집 사용을 누르세요. 그래야 적을 수 있습니다. 한셀과 구글 시트에서는 확인해 보지 않았습니다.'],
  ['잠긴 칸은 왜 있나요?', '계산식이 실수로 지워지지 않게 잠가 두었습니다. 비밀번호는 없습니다. 엑셀의 검토 메뉴에서 시트 보호를 풀면 마음대로 고칠 수 있습니다.'],
];

export function excel(f) {
  const blank = `${f.slug}-blank.xlsx`;
  const sample = `${f.slug}-sample.xlsx`;
  const qs = [...f.faq, ...COMMON];
  const others = FILES.filter(x => x !== f);
  const read = GUIDES.filter(g => g.files.includes(f.key));
  const phone = PHONES.find(x => x.excel === f.key); // 같은 일을 하는 휴대폰 서류
  return shell({
    title: f.title,
    desc: f.desc,
    path: f.path,
    og: f.key,
    current: 'files',
    jsonld: [crumbLd(f.name, f.path), faqLd(qs)],
    script: app,
    body: `<div class="wrap">
<p class="crumb"><a href="/#files">‹ 무료 엑셀</a></p>
<div class="head">
<h1>${esc(f.name)} 엑셀</h1>
<p class="lead">${esc(f.lead)}</p>
${phone ? `<p class="tip on-phone">휴대폰만 쓰시면 엑셀 없이 <a href="${phone.path}">휴대폰에서 바로 만들 수 있습니다.</a></p>` : f.handy ? `<p class="tip on-phone">${f.handy}</p>` : ''}
<div class="get" id="get">
<a class="btn" href="${asset(`files/${blank}`)}" download="${esc(f.name)} 빈 파일.xlsx">빈 파일 받기 (${size(blank)})</a>
<a class="btn line" href="${asset(`files/${sample}`)}" download="${esc(f.name)} 예시.xlsx">예시가 든 파일 받기 (${size(sample)})</a>
<p>바로 쓰려면 빈 파일을, 어떻게 나오는지 먼저 보려면 예시가 든 파일을 받으세요. 적고 인쇄하는 일은 컴퓨터의 엑셀에서 합니다. 휴대폰에서는 보기만 편합니다.</p>
<div class="send"><button class="btn line" type="button" data-share>이 화면을 컴퓨터로 보내기</button>
<p style="margin-top:10px">카카오톡에서 나에게 보내면 컴퓨터에서 열어 받을 수 있습니다. 휴대폰에서 파일이 받아지지 않을 때도 이렇게 하세요.</p></div>
</div>
${f.also ? `<p class="tip">${f.also}</p>\n` : ''}${soldNote([f.key])}${['daily', 'stock', 'recipe'].includes(f.key) ? menuNote() : ''}${f.key === 'quote' ? siteNote() : ''}${f.papers ? `<div class="papers"><p>손으로 적어 쓰려면 빈 양식을 인쇄하세요.</p><ul>${f.papers.map(k => `<li><a href="${asset(`files/${PAPERS[k].file}`)}">${esc(PAPERS[k].name)} (PDF)</a>${putName(k) && ` <a href="/forms#${k}">${putName(k)}</a>`}</li>`).join('')}</ul></div>` : ''}
</div>
</div>

<section class="sec desk"><div class="wrap">
<h2>이렇게 나옵니다</h2>
<p>예시가 든 파일의 화면입니다. ${f.made || '이름과 금액은'} 지어낸 것입니다. 그림을 누르면 따로 열립니다. 거기서 확대해서 보세요.</p>
<div class="pics">${f.pics.map(picture).join('')}</div>
</div></section>
${KNOW[f.key] ? `
<section class="sec" id="know"><div class="wrap">
<h2>${esc(KNOW[f.key].h)}</h2>
<div class="text" style="padding-bottom:0;margin-top:22px">${tables(KNOW[f.key].html)}</div>
</div></section>
` : ''}
<section class="sec"><div class="wrap two">
<div><h2>쓰는 순서</h2><p>굵은 글씨는 엑셀 아래쪽에 있는 시트 이름입니다.</p><ol class="steps">${['받은 파일을 컴퓨터에서 엽니다. 맨 위에 노란 띠가 나오면 편집 사용을 누릅니다.', ...f.steps].map(s => `<li><span>${s}</span></li>`).join('')}</ol></div>
<div><h2>되는 일</h2><ul class="ticks">${f.does.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
<h3 style="margin-top:38px">안 되는 일</h3><ul class="ticks no">${f.not.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>
</div></section>

<section class="sec desk"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(qs)}
<div class="go"><a class="btn" href="#get">파일 받는 곳으로 가기</a></div>
</div></section>

<section class="sec"><div class="wrap two">
<div>${BUSINESS
  ? '<h2>쓰던 양식이 따로 있나요?</h2><p>쓰던 종이 양식이나 엑셀을 모양은 되도록 그대로 두고, 휴대폰이나 엑셀로 쓰게 만들어 드립니다.</p><div class="go"><a class="btn" href="/custom/excel">엑셀 예시와 값 보기</a><a class="btn line" href="/custom">휴대폰 서류로 맡기기</a></div>'
  : `<h2>틀린 곳이나 필요한 양식이 있나요?</h2><p>쓰다가 틀린 곳을 찾았거나, 있으면 좋겠다 싶은 양식이 있으면 메일로 알려 주세요. 많이 찾는 것부터 만들어 올리겠습니다.</p><div class="go"><a class="btn line" href="${mailto(`${f.name} 엑셀에 대해`, '필요한 양식이나 틀린 곳을 적어 주세요.\n\n')}">메일 쓰기</a></div>`}</div>
<div><h3>다른 무료 엑셀</h3><div class="links" style="grid-template-columns:1fr">${others.map(o => `<a href="${o.path}">${esc(o.name)}</a>`).join('')}</div><h3 style="margin-top:38px">쓰던 엑셀에 탈이 났을 때</h3>${fixTools()}${read.length ? `<h3 style="margin-top:38px">함께 읽을 글</h3><div class="links" style="grid-template-columns:1fr">${read.map(g => `<a href="/guide/${g.slug}">${esc(g.h1)}</a>`).join('')}</div>` : ''}</div>
</div></section>`,
  });
}
