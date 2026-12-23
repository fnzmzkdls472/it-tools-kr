import { CALCS } from './calcs.mjs';
import { FILES } from './files.mjs';
import { PHONES } from './phones.mjs';
import { esc, shell } from './lib.mjs';

export function notFound() {
  return shell({
    title: '없는 주소입니다 | too-liz',
    desc: '찾으시는 화면이 없습니다.',
    path: '/404',
    noindex: true,
    body: `<div class="wrap"><div class="head" style="padding-top:48px">
<h1>없는 주소입니다</h1>
<p class="lead">주소가 바뀌었거나 잘못 적혔습니다. 아래에서 다시 골라 주세요.</p>
<div class="links" style="max-width:560px">${PHONES.map(f => `<a href="${f.path}">휴대폰으로 쓰는 ${esc(f.name)}</a>`).join('')}${FILES.map(f => `<a href="${f.path}">${esc(f.name)} 엑셀</a>`).join('')}${CALCS.map(f => `<a href="${f.path}">${esc(f.name)}</a>`).join('')}<a href="/forms">인쇄해서 쓰는 빈 양식</a><a href="/tools">계산기와 도구 모두 보기</a><a href="/">첫 화면</a></div>
</div></div>`,
  });
}
