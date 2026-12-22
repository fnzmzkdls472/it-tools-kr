// 돈을 받고 맡는 일. config.mjs 의 BUSINESS 가 채워졌을 때만 만들어진다.
import { BUSINESS, MAIL } from './config.mjs';
import { crumbLd, esc, faq, faqLd, mailto, shell, won } from './lib.mjs';

const PRICES = [
  ['양식 하나', 30000, '견적서, 신청서, 작업 일지처럼 종이 한 장으로 뽑는 양식 하나를 계산되는 파일로 만듭니다.'],
  ['서로 이어지는 시트', 55000, '적는 시트, 뽑는 시트, 모아 보는 시트가 이어지는 파일 하나를 만듭니다.'],
  ['파일 합치기, 맞춰 보기', 99000, '여러 파일을 하나로 합치거나, 두 자료를 견주어 다른 곳을 찾아 주는 파일을 만듭니다.'],
];
const TEMPLATE = `쓰던 양식을 사진이나 파일로 붙여 주세요. 손님 이름이나 전화번호는 가리거나 지우고 보내 주세요.

1. 무엇을 적고, 무엇이 나왔으면 좋겠나요?

2. 언제까지 필요한가요?

`;

const FAQ = [
  ['어떤 양식이든 되나요?', '아닙니다. 엑셀로 풀 수 없는 일이면 못 한다고 먼저 말씀드립니다. 홈택스나 은행에 들어가 저절로 가져오는 일은 하지 않습니다.'],
  ['돈이 더 드는 때가 있나요?', '양식을 보고 위에 적은 가격과 달라지면 시작하기 전에 알려 드립니다. 말씀드리지 않은 돈을 나중에 더 받지 않습니다.'],
  ['어떻게 만드나요?', 'AI 도구를 함께 써서 만들고, 같은 자료를 다른 방법으로 한 번 더 계산해 서로 맞는지 확인합니다. 그 결과도 함께 보내 드립니다.'],
  ['보낸 파일은 어떻게 되나요?', '맡기신 일에만 씁니다. 다른 곳에 보여 주거나 견본으로 쓰지 않습니다. 지워 달라고 하시면 지웁니다.'],
  ['환불은 어떻게 되나요?', '만든 화면을 먼저 보시고, 마음에 들지 않으면 돈을 내지 않으셔도 됩니다. 돈을 내신 뒤에 약속한 대로 되지 않는 곳이 있으면 고쳐 드리고, 고칠 수 없으면 돌려 드립니다.'],
];

export function custom() {
  const b = BUSINESS;
  return shell({
    title: '쓰던 양식을 계산되는 엑셀로 바꿔 드립니다 | too-liz',
    desc: '쓰던 종이 양식이나 엑셀을 모양 그대로, 노란 칸만 적으면 나머지가 채워지는 파일로 만들어 드립니다. 양식 하나 30,000원부터, 만든 화면을 먼저 보고 결정하세요.',
    path: '/custom',
    og: 'home',
    current: 'custom',
    jsonld: [crumbLd('맞춤 제작', '/custom'), faqLd(FAQ)],
    body: `<div class="wrap"><div class="head" style="padding-top:34px">
<h1>쓰던 양식을 계산되는 엑셀로 바꿔 드립니다</h1>
<p class="lead">종이 양식을 찍은 사진이나 지금 쓰는 엑셀을 보내 주세요. 모양은 그대로 두고, 노란 칸만 적으면 나머지가 채워지는 파일로 만들어 드립니다.</p>
<div class="go"><a class="btn" href="${mailto('엑셀 맞춤 제작 문의', TEMPLATE)}">메일로 물어보기</a><a class="btn line" href="/#files">무료 엑셀 먼저 보기</a></div>
</div></div>

<section class="sec desk"><div class="wrap">
<h2>가격</h2>
<p>부가세가 들어 있는 가격입니다. 만든 화면을 먼저 보고 결정하시면 됩니다.</p>
<ul class="rows">${PRICES.map(([n, p, d]) => `<li><div class="row"><div><h3>${esc(n)}</h3><p>${esc(d)}</p></div><p class="price num"><b>${won(p)}원</b></p></div></li>`).join('')}</ul>
</div></section>

<section class="sec"><div class="wrap two">
<div><h2>순서</h2><ol class="steps">
<li><span>양식 사진이나 파일을 메일로 보냅니다.</span></li>
<li><span>되는 일, 가격, 걸리는 날을 답장으로 받습니다. 여기까지는 돈이 들지 않습니다.</span></li>
<li><span>만든 파일의 화면을 먼저 봅니다. 고칠 곳이 있으면 말씀해 주세요.</span></li>
<li><span>입금하시면 파일과 확인한 결과를 받습니다.</span></li>
</ol></div>
<div><h2>약속</h2><ul class="ticks">
<li>지금 쓰는 양식의 모양과 순서를 그대로 지킵니다.</li>
<li>같은 자료를 다른 방법으로 한 번 더 계산해, 맞춰 본 결과를 함께 보내 드립니다.</li>
<li>매크로 없이 만듭니다. 그냥 열립니다.</li>
<li>받으신 뒤 14일 안에 약속한 대로 되지 않는 곳을 알려 주시면 돈을 더 받지 않고 고칩니다.</li>
</ul></div>
</div></section>

<section class="sec desk"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(FAQ)}
</div></section>

<section class="sec"><div class="wrap">
<h2>파는 사람</h2>
<dl class="io" style="max-width:640px;margin-top:22px">${[['상호', b.name], ['대표자', b.owner], ['사업자등록번호', b.number], ['주소', b.address], ['전화', b.phone], ['이메일', MAIL], ['통신판매업', b.report]].filter(([, v]) => v).map(([k, v]) => `<dt class="to">${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
</div></section>`,
  });
}
