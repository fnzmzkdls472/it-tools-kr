// 파는 엑셀마다 하나씩 있는 소개 쪽(pages/shelf.mjs, menu-cost.mjs)이 함께 쓰는 조각
import { readFileSync } from 'node:fs';
import { MAIL, SITE } from '../config.mjs';
import { asset, crumbLd, esc, faqLd, mailto, won } from '../lib.mjs';

// 이용약관에도 같은 글이 들어간다
export const BACK = [
  '파일을 받으시기 전에는 까닭을 묻지 않고 돌려드립니다.',
  '파일을 받기 시작하시면 마음이 바뀐 것만으로는 돌려받으실 수 없습니다. 내려받는 파일이라 그렇습니다(전자상거래법 제17조 제2항 제5호). 그래서 맛보기 파일을 따로 드립니다. 먼저 열어 보고 정하세요.',
  '파일이 여기 적은 것과 다르거나 컴퓨터의 엑셀 2010 이상에서 열리지 않으면, 받으신 뒤에도 모두 돌려드립니다. 받으신 날부터 3개월 안, 그 사실을 아신 날부터 30일 안에 알려 주세요.',
];

// 그림의 너비와 높이는 PNG 파일 머리에서 읽는다
export function size(name) {
  const b = readFileSync(new URL(`../assets/img/${name}`, import.meta.url));
  return `width="${b.readUInt32BE(16)}" height="${b.readUInt32BE(20)}"`;
}
// small: 휴대폰에서 대신 보일, 몇 칸만 크게 자른 그림. 누르면 어디서나 큰 그림이 열린다
export function figure([name, alt, cap, small], cls = '') {
  const source = small ? `<source media="(max-width:640px)" srcset="${asset(`img/${small}`)}" ${size(small)}>` : '';
  return `<figure${cls}><a class="shot" href="${asset(`img/${name}`)}"><picture>${source}<img src="${asset(`img/${name}`)}" ${size(name)} alt="${esc(alt)}" loading="lazy"></picture></a><figcaption>${cap}</figcaption></figure>`;
}
// 결제하고 받는 일. 파는 쪽마다 함께 쓴다
export const GETS = ['결제하면 파일을 언제 받나요?', '바로 받으십니다. 결제하시면 파일 받는 주소를 드립니다. 주소를 적어 두시면 나중에 같은 곳에서 다시 받으실 수 있습니다.'];
// 맛보기와 파는 파일은 시트 이름과 노란 칸의 자리가 같다(2027-01-01 네 가지를 칸마다 맞춰 봄. 급여만 바뀐 시간표의 자리가 다르다). 파일을 고치면 다시 본다
export const moving = (more = '') => ['맛보기에 적은 것을 산 파일로 옮길 수 있나요?', `네. 노란 칸의 자리가 같습니다. 맛보기에서 노란 칸을 복사해, 산 파일의 같은 시트 같은 자리에 '값만 붙여넣기'로 붙이시면 됩니다.${more}`];
// 계산을 어떻게 확인했는지. 실제로 한 것만 적는다
export const CHECKED = ['계산 확인', '날짜와 금액을 여러 가지로 바꿔 가며, 이 파일과 따로 만든 계산의 답이 같은지 견주어 보았습니다. 그래도 틀린 곳을 찾으시면 알려 주세요. 고친 파일을 같은 주소에서 다시 받으실 수 있습니다.'];
export const ticks = (list, more = '') => `<ul class="ticks${more}">${list.map(s => `<li>${s}</li>`).join('')}</ul>`;
export const table = rows => `<dl class="io" style="max-width:760px;margin-top:22px;background:#fff">${rows.map(([k, v]) => `<dt class="to">${k}</dt><dd style="font-weight:500">${v}</dd>`).join('')}</dl>`;

<<<<<<< HEAD
// 값과 사는 단추, 맛보기 단추가 든 상자. 아직 팔지 않으면 맛보기만 받는다. trial: 저장소에 둔 맛보기 파일, save: 받을 때의 이름
// 사는 단추와 맛보기로 가는 단추. 아직 팔지 않으면 맛보기만
export const toBuy = ({ price, url }) => `<div class="go">${url ? `<a class="btn" data-buy href="${esc(url)}">${won(price)}원에 사러 가기</a><a class="btn line" href="#buy">맛보기 먼저 받기</a>` : '<a class="btn" href="#buy">맛보기 받는 곳으로 가기</a>'}</div>`;
=======
// 맛보기를 받는 단추. trial: 저장소에 둔 맛보기 파일, save: 받을 때의 이름
const taste = ({ trial, save }, text, cls = 'btn line') => `<a class="${cls}" href="${asset(trial)}" download="${save}">${text}</a>`;
// 사는 단추와 맛보기 단추. 누르면 위로 돌아가지 않고 바로 받는다. 아직 팔지 않으면 맛보기만
export const toBuy = ({ price, url }, file) => `<div class="go">${url ? `<a class="btn" data-buy href="${esc(url)}">${won(price)}원에 사러 가기</a>` : ''}${taste(file, '무료 맛보기 받기', url ? 'btn line' : 'btn')}</div>`;

// 손님이 같은 다른 파는 엑셀. 그것을 팔지 않으면 나오지 않는다
export const also = (other, what) => other ? `<p class="tip">${what} <a href="${other.path}">${esc(other.name)}</a>(${won(other.price)}원)로 봅니다.</p>\n` : '';

// 좁은 화면 아래에 붙어 있는 값과 단추. 다른 사는 단추가 보이는 동안에는 숨는다(bar.js)
export function bar({ price, url }, file) {
  return url
    ? `<div class="buybar" hidden><b class="num">${won(price)}원</b>${taste(file, '맛보기')}<a class="btn" data-buy href="${esc(url)}">사러 가기</a></div>`
    : '';
}
>>>>>>> origin/main

// 무료로 되는 것과 나란히 적은 표. head: 두 칸의 이름, rows: [무엇, 무료, 파는 파일]
export const versus = (head, rows) => `<div class="table"><table><thead><tr><th></th>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(([k, a, b]) => `<tr><td><b>${k}</b></td><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table></div>`;

// 값과 사는 단추, 맛보기 단추가 든 상자. 아직 팔지 않으면 맛보기만 받는다. about: 무엇을 얼마나 적는지 한 줄씩, limit: 맛보기에 적을 수 있는 만큼
export function buying({ name, price, where, pay, url }, { about, limit, file }) {
  const kb = Math.round(readFileSync(new URL(`../assets/${file.trial}`, import.meta.url)).length / 1024);
  const buy = url
<<<<<<< HEAD
    ? `<a class="btn" data-buy href="${esc(url)}">${won(price)}원에 사러 가기</a>
<p>결제는 ${esc(where)}에서 합니다. ${pay}. 결제하시면 파일 받는 주소를 바로 드립니다. 휴대폰에서 사셔도 되고, 파일은 컴퓨터의 엑셀에서 여시면 됩니다.</p>
<p>파일이 여기 적은 것과 다르거나 엑셀 2010 이상에서 열리지 않으면 <a href="#before">받으신 뒤에도 모두 돌려드립니다</a>.</p>`
=======
    ? `<a class="btn" data-buy href="${esc(url)}">${won(price)}원에 사러 가기</a>`
>>>>>>> origin/main
    : '<p><b>아직 팔지 않습니다.</b> 맛보기 파일은 지금 받아 보실 수 있습니다.</p>';
  const after = url
    ? `<dl class="sure">
<dt>결제</dt><dd>${esc(where)}에서 합니다. ${pay}.</dd>
<dt>받기</dt><dd>결제하시면 파일 받는 주소를 바로 드립니다. 휴대폰에서 사고 컴퓨터에서 여셔도 됩니다.</dd>
<dt>환불</dt><dd>파일이 여기 적은 것과 다르거나 엑셀 2010 이상에서 열리지 않으면 <a href="#before">받으신 뒤에도 모두 돌려드립니다</a>.</dd>
</dl>`
    : '';
  return `<div class="get" style="margin-top:0" id="buy">
<div><b style="font-size:18px">${esc(name)}</b><br><b class="num" style="font-size:36px;line-height:1.3;letter-spacing:-.02em">${won(price)}<wbr>원</b></div>
${ticks(['부가세가 들어 있고 한 번만 내십니다', ...about])}
${buy}
${taste(file, `무료 맛보기 먼저 받기 (${kb}KB)`, url ? 'btn line' : 'btn')}
<p>가입 없이 바로 받습니다. ${limit} 계산하는 방법은 파는 파일과 같으니 쓰시는 엑셀에서 먼저 열어 보세요.</p>
<div class="send"><button class="btn line" type="button" data-share>이 화면을 컴퓨터로 보내기</button><p>엑셀 파일이라 컴퓨터에서 여셔야 합니다.</p></div>
${after}
</div>`;
}

// 사기 전에 알려야 할 것(전자상거래법 제13조, 상품정보제공 고시). rows: 파일마다 다른 줄. '받는 방법' 은 '받으시는 것' 다음에 들어간다
export function before(item, { gets, rows, subject, file }) {
  return `<section class="sec" id="before"><div class="wrap">
<h2>사시기 전에 보실 것</h2>
${table([
  ['파는 곳', '오토플로우(too-liz). <a href="/custom#seller">대표자, 주소, 전화번호 보기</a>'],
  ['받으시는 것', gets],
  ['받는 방법', '결제하시면 파일 받는 주소를 바로 드립니다. 그 주소를 컴퓨터에서 여세요. 배송비는 없습니다.'],
  ...rows,
  CHECKED,
  ['취소와 환불', BACK.join('<br>')],
  ['물어볼 곳', `<a href="${mailto(subject)}">${esc(MAIL)}</a>`],
])}
<p style="margin-top:16px">돈을 돌려드리는 날과 다툼이 생겼을 때 물어볼 곳은 <a href="/terms">이용약관</a>에 있습니다.</p>
${toBuy(item, file)}
</div></section>${bar(item, file)}`;
}

// 검색에 값까지 나오게 하는 자료. 아직 팔지 않으면 넣지 않는다
export function selling({ path, name, price, url }, { about, pictures, faq }) {
  return url
    ? [
        crumbLd(name, path),
        { '@context': 'https://schema.org', '@type': 'Product', name, 'description': about, 'image': pictures.map(file => SITE + asset(`img/${file}`)), 'offers': { '@type': 'Offer', 'price': String(price), 'priceCurrency': 'KRW', 'availability': 'https://schema.org/InStock', 'url': SITE + path } },
        faqLd(faq),
      ]
    : [];
}
