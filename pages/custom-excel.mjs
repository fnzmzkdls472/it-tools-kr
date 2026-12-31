// 엑셀 양식을 맡기려는 사람이 읽는 쪽. 실제로 만들어 본 예시 세 가지에 값을 붙여 보인다. 맞춤 제작을 열었을 때만 만들어진다.
// 값은 custom.mjs 의 EXCEL 을 그대로 쓴다. 예시 파일을 만든 코드와 그림의 원본은 저장소 밖에 있다.
import { readFileSync } from 'node:fs';
import { askForm } from './ask/ask.mjs';
import { EXCEL, ask, askSection } from './custom.mjs';
import { FILES } from './files.mjs';
import { asset, crumbLd, esc, faq, faqLd, shell, won } from './lib.mjs';

const PATH = '/custom/excel';
const [ONE, JOINED, MATCHED] = EXCEL.map(([, n]) => `${won(n)}원`);

const EXAMPLES = [
  {
    name: '손으로 더하던 주문서',
    price: ONE,
    text: '손으로 적고 손으로 더하는 떡집 주문서입니다. 모양은 그대로 두고, 노란 칸만 적으면 나머지가 채워지게 했습니다.',
    does: [
      '떡을 고르면 단위와 값이 들어갑니다. 떡 이름과 값은 품목표에서 고칩니다.',
      '금액과 합계, 남은 돈이 저절로 나옵니다.',
      '쓰던 종이와 같은 모양으로 A4 한 장에 뽑습니다.',
    ],
    pics: [
      ['order-before.png', '합계를 손으로 더한 떡집 주문서', '<b>전</b> 손으로 더한 합계가 3,000원 모자랍니다.'],
      ['xl-order.png', '노란 칸만 적는 엑셀 주문서', '<b>후</b> 같은 주문을 엑셀에 적었습니다. 합계가 301,000원으로 맞게 나옵니다.'],
    ],
  },
  {
    name: '한 번 적으면 이어지는 파일',
    price: JOINED,
    text: '같은 떡집의 주문을 한곳에 모았습니다. 날짜만 고르면 그날 만들 떡이 나옵니다.',
    does: [
      '주문서에 적은 줄을 복사해 주문 목록에 붙입니다. 두 번 적지 않습니다.',
      '날짜를 고르면 그날 만들 떡의 양이 떡마다 더해집니다.',
      '찾아가는 시간 순서로 손님과 받을 돈이 나옵니다.',
      '학원이면 수강료 장부에서 아이마다 교육비납입증명서가 나오게 이을 수도 있습니다.',
    ],
    pics: [
      ['xl-list.png', '주문을 한 줄씩 모은 엑셀 주문 목록', '<b>주문 목록</b> 한 줄에 떡 하나씩 쌓입니다.', 'xl-list-small.png'],
      ['xl-day.png', '하루에 만들 떡과 찾는 시간을 모은 엑셀 표', '<b>만들 떡</b> 손님 열두 분의 주문이 한 장에 모였습니다.', 'xl-day-small.png'],
    ],
  },
  {
    name: '두 장부를 맞춰 보는 파일',
    price: MATCHED,
    text: '우리 장부와 거래처가 보낸 표를 붙여 넣으면 다른 줄만 골라 줍니다. 이 예시는 두 표가 똑같이 24줄인데 81,000원이 달랐습니다. 한 번만 견주시면 되면 <a href="/excel/compare">두 엑셀 비교</a>, 통장 입금내역과 회원 명단이면 <a href="/excel/deposits">입금 맞춰 보기</a>를 무료로 써 보세요.',
    does: [
      '전표 번호로 짝을 맞춥니다. 번호가 없으면 날짜와 금액처럼 두 표에 함께 있는 것으로 맞춥니다.',
      '한쪽에만 있는 줄과 금액이 다른 줄을 나눠 보여 줍니다.',
      '찾은 차이를 모두 더해 두 표의 차이와 같은지 확인해 줍니다.',
    ],
    pics: [
      ['xl-ours.png', '줄마다 맞춰 본 결과가 나오는 엑셀 장부', '<b>붙여 넣는 표</b> 줄마다 맞춰 본 결과가 나옵니다.', 'xl-ours-small.png'],
      ['xl-match.png', '두 장부에서 다른 줄 네 개를 골라낸 엑셀 표', '<b>맞춰 본 결과</b> 다른 줄 네 개를 찾았습니다.', 'xl-match-small.png'],
    ],
  },
];

// 틀린 엑셀 고치기. 그림의 장부는 엑셀 파일 검사(/excel/check)의 본보기 파일이고, 후 그림은 거기서 나온 여섯 가지를 모두 고친 것이다
const FIX = {
  pics: [
    ['xl-fix-before.png', '#N/A가 합계까지 번진 엑셀 매출 장부', '<b>전</b> #N/A 하나가 합계까지 번졌고, 새로 적은 네 줄은 합계에서 빠져 있습니다.', 'xl-fix-before-small.png'],
    ['xl-fix-after.png', '합계가 맞게 나오는 엑셀 매출 장부', '<b>후</b> 틀린 곳 여섯 가지를 고쳤습니다. 합계가 2,299,200원으로 맞게 나옵니다.', 'xl-fix-after-small.png'],
  ],
  does: [
    '받은 파일은 그대로 두고 사본을 고칩니다.',
    '어느 칸이 왜 틀렸고 무엇으로 바꿨는지 목록으로 적어 드립니다.',
    '식이 다시 지워지지 않게 잠그고, 적을 칸만 남겨 드립니다.',
  ],
};

// 값을 빨리 알려 드릴 수 있게, 함께 적어 주시면 좋은 것
const TELL = [
  '<b>쓰시던 것</b>을 보내 주세요. 종이를 찍은 사진이나 엑셀 파일이면 됩니다.',
  '<b>손으로 세거나 옮겨 적는 곳</b>을 알려 주세요. 종이에 동그라미를 쳐서 찍으셔도 됩니다.',
  '<b>보고 싶은 것</b>을 한 줄로 적어 주세요. 예: 거래처마다 이번 달에 받을 돈.',
  '<b>한 달에 몇 줄쯤</b> 적으시는지 알려 주세요. 파일의 크기를 거기에 맞춥니다.',
];
const MORE = [
  '종이로 뽑는 장이 더 있을 때',
  '사람마다, 달마다 모아 보는 장이 더 있을 때',
  '거래처나 날짜에 따라 단가가 달라질 때',
  '합칠 파일마다 칸 모양이 다를 때',
];
const IN = [
  '칸 크기와 색, 로고 자리까지 쓰던 모양에 맞추는 일',
  '종이에 깨끗하게 뽑히도록 맞추는 일',
  '쓰는 법을 적은 장 하나',
  '받으신 날부터 3개월 안에, 약속한 대로 되지 않는 곳을 고치는 일',
];
const NOT = [
  '단추 하나로 다른 프로그램까지 움직이는 일(매크로)',
  '홈택스나 은행에 들어가 저절로 가져오는 일',
  '여러 사람이 같은 파일을 한꺼번에 적는 일',
  '세금 신고를 대신하는 일',
];

const FAQ = [
  ['쓰던 엑셀을 고치는 일도 되나요?', '네. 계산이 틀리는 파일, 칸을 더 넣고 싶은 파일도 보내 주세요. 되는지와 값을 답으로 알려 드립니다. 어디가 틀렸는지는 <a href="/excel/check">엑셀 파일 검사</a>에서 먼저 무료로 보실 수 있습니다.'],
  ['안 열리는 엑셀도 봐 주나요?', '안 열리는 파일은 속에 손님 이름이 들었는지도 볼 수 없어서 그대로는 받지 않습니다. <a href="/excel/repair">안 열리는 엑셀 살리기</a>에서 남은 값을 먼저 꺼내세요. 무료입니다. 이름과 번호를 가린 다음 보내 주시면 쓰던 양식을 다시 만들어 드립니다.'],
  ['손님 이름과 전화번호가 든 파일인데 보내도 되나요?', '가린 다음에 보내 주세요. 신청 칸에서 엑셀을 고르고 <b>가리기</b>를 누르면 이름, 전화번호, 주소가 든 칸을 찾아 지어낸 것으로 바꿉니다. 바꾸는 일은 쓰시는 휴대폰이나 컴퓨터 안에서만 하고, 계산은 그대로 맞습니다. <a href="/excel/mask">엑셀 속 이름 가리기</a>에서 미리 해 보실 수 있습니다.'],
  ['매크로를 쓰나요?', '아니요. 계산식만으로 저절로 채워지게 만듭니다. 그래서 파일을 열 때 매크로를 켜라는 말이 나오지 않습니다.'],
  ['한셀이나 구글 시트에서도 되나요?', '컴퓨터의 엑셀 2010 이상에 맞춰 만듭니다. 한셀이나 구글 시트에서 쓰셔야 하면 보내실 때 적어 주세요. 되는지 먼저 알려 드립니다.'],
  ['나중에 제가 고칠 수 있나요?', '네. 계산식이 실수로 지워지지 않게 잠가 두지만 비밀번호는 없습니다. 엑셀의 검토 메뉴에서 시트 보호를 풀면 마음대로 고칠 수 있습니다.'],
  ['인터넷의 무료 엑셀이나 AI로 하면 안 되나요?', '되면 그것이 가장 쌉니다. 곱하고 더하는 정도면 <a href="/guide/paper-form-to-excel">직접 옮겨 보셔도</a> 됩니다. 쓰던 종이 모양에 맞추거나, 여러 장을 잇거나, 두 표를 맞춰 보는 데서 막히면 보내 주세요.'],
  ['외주로 맡긴 파일을 회사에서 마음대로 써도 되나요?', '네. 가게나 회사 안에서는 마음대로 고치고 복사해 쓰셔도 됩니다. 다른 곳에 파는 것은 안 됩니다. 보내 주신 양식의 권리는 맡기신 분에게 있고, 다른 곳에 보여 주거나 견본으로 쓰지 않습니다.'],
  ['얼마나 걸리나요?', '걸리는 날은 양식을 보고 답으로 알려 드립니다. 만든 화면을 먼저 보시고, 돈을 보내신 날부터 3영업일 안에 파일을 보내 드립니다. 영업일은 토요일, 일요일, 공휴일을 뺀 날입니다.'],
  ['마음에 들지 않으면 어떻게 하나요?', '돈을 보내기 전에는 그냥 그만두셔도 됩니다. 받으신 뒤에도 7일 안에는 까닭을 묻지 않고 돈을 돌려 드립니다. 자세한 것은 <a href="/terms">이용약관</a>에 있습니다.'],
];

// 그림의 너비와 높이는 PNG 파일 머리에서 읽는다
function size(name) {
  const b = readFileSync(new URL(`./assets/img/${name}`, import.meta.url));
  return `width="${b.readUInt32BE(16)}" height="${b.readUInt32BE(20)}"`;
}
// small: 휴대폰에서 대신 보일, 몇 칸만 크게 자른 그림. 누르면 어디서나 큰 그림이 열린다
function figure([name, alt, cap, small]) {
  const source = small ? `<source media="(max-width:640px)" srcset="${asset(`img/${small}`)}" ${size(small)}>` : '';
  return `<figure><a class="shot" href="${asset(`img/${name}`)}"><picture>${source}<img src="${asset(`img/${name}`)}" ${size(name)} alt="${esc(alt)}" loading="lazy"></picture></a><figcaption>${cap}</figcaption></figure>`;
}

const ticks = (list, more = '') => `<ul class="ticks${more}">${list.map(s => `<li>${s}</li>`).join('')}</ul>`;

function fix() {
  return `<section class="sec" id="fix"><div class="wrap">
<h2>틀리거나 느려진 엑셀 고치기</h2>
<p>합계가 안 맞거나, #N/A가 뜨거나, 열 때마다 한참 걸리는 파일도 보내 주세요. 아래는 보여 드리려고 만든 장부입니다.</p>
<div class="pics">${FIX.pics.map(figure).join('')}</div>
${ticks(FIX.does)}
<p class="tip" style="margin-top:26px">이만한 일이면 <b class="num">${ONE}</b>입니다. 부가세가 들어 있고 한 번만 내십니다.</p>
<p style="margin-top:22px">어디가 틀렸는지는 먼저 무료로 보실 수 있습니다. 그때는 파일이 보내지지 않습니다.</p>
<div class="go"><a class="btn line" href="/excel/check">엑셀 파일 검사하기</a></div>
</div></section>`;
}

function example(x, i) {
  return `<section class="sec${i % 2 ? '' : ' desk'}" id="ex${i + 1}"><div class="wrap">
<h2>예시 ${i + 1}. ${x.name}</h2>
<p>${x.text}</p>${i
? ''
: `
<p style="margin-top:10px">손님이 맡기신 것이 아니라, 보여 드리려고 만든 예시입니다. 파일은 실제로 만들었고 가게와 이름, 전화, 금액은 지어냈습니다. 그림을 누르면 크게 보입니다.</p>`}
<div class="pics">${x.pics.map(figure).join('')}</div>
${ticks(x.does)}
<p class="tip" style="margin-top:26px">이만한 일이면 <b class="num">${x.price}</b>입니다. 부가세가 들어 있고 한 번만 내십니다.</p>
</div></section>`;
}

export async function customExcel() {
  const form = await askForm({ want: 'excel' });
  return shell({
    title: '엑셀 양식 제작과 수정, 종이나 쓰던 파일을 계산되는 엑셀로 | too-liz',
    desc: `쓰던 종이 양식이나 엑셀을 보내 주시면 모양은 되도록 그대로 두고 계산되는 엑셀로 만들어 드립니다. 틀린 엑셀도 고칩니다. 예시와 값이 있습니다. ${ONE}부터이고, 만든 화면을 먼저 보고 정하시면 됩니다.`,
    path: PATH,
    og: 'custom-excel',
    current: 'custom',
    jsonld: [crumbLd('엑셀 양식 제작', PATH), faqLd(FAQ)],
    script: form.script,
    body: `<section class="hero"><div class="wrap">
<div>
<h1><span class="cell">쓰던 양식을</span> <span class="out">계산되는 엑셀로<br>만들어 드립니다</span></h1>
<p class="lead" style="margin-top:20px">종이를 찍은 사진도, 지금 쓰시는 엑셀도 됩니다. 모양은 되도록 그대로 두고, 노란 칸만 적으면 나머지가 채워지게 만듭니다.</p>
</div>
<div class="get" style="margin-top:0">
<div class="links" style="margin-top:0;grid-template-columns:1fr">
${EXAMPLES.map((x, i) => `<a href="#ex${i + 1}" style="flex-wrap:wrap"><span>${x.name}</span><b class="num" style="margin-left:auto">${x.price}</b></a>`).join('\n')}
<a href="#fix" style="flex-wrap:wrap"><span>틀리거나 느려진 엑셀 고치기</span><b class="num" style="margin-left:auto">${ONE}</b></a>
</div>
${ask('양식 보내고 값 물어보기')}
<p>물어보시는 데는 돈이 들지 않습니다. 만든 화면을 먼저 보시고, 마음에 들 때만 돈을 내시면 됩니다.</p>
</div>
</div></section>

${EXAMPLES.map(example).join('\n\n')}

${fix()}

<section class="sec"><div class="wrap two">
<div><h2>값은 이렇게 정합니다</h2>
<p>양식을 보고, 만들기 전에 정한 값을 답으로 알려 드립니다. 그 밖에 더 내실 돈은 없습니다.</p>
<h3 style="margin-top:30px">값이 올라가는 것</h3>${ticks(MORE)}</div>
<div><h3>값에 들어 있는 것</h3>${ticks(IN)}
<h3 style="margin-top:38px">안 되는 일</h3>${ticks(NOT, ' no')}</div>
</div></section>

${askSection(form, `
<h3 style="margin-top:30px">이렇게 보내시면 답이 빠릅니다</h3>
<ol class="steps">${TELL.map(s => `<li><span>${s}</span></li>`).join('')}</ol>
<p style="margin-top:18px">아는 것만 적으셔도 됩니다. 모자라면 여쭙겠습니다.</p>
<div class="links" style="margin-top:20px;grid-template-columns:1fr"><a href="/custom">맡기는 순서와 약속 보기</a></div>`)}

<section class="sec"><div class="wrap two">
<div><h2>이런 양식을 맡기실 수 있습니다</h2>
<p>견적서, 거래명세서, 발주서, 주문서, 청구서, 지출결의서, 출장비 정산서, 작업 일지, 점검표, 신청서, 근무표, 재고표, 외상 장부처럼 가게나 회사에서 되풀이해 적는 것이면 됩니다. 여기에 없는 것도 보내 주시면 되는지 알려 드립니다.</p></div>
<div><h3>무료로 되는지 먼저 보세요</h3>
<p>쓰던 모양이 아니어도 괜찮으시면 이 파일로 될 수도 있습니다. 저희가 만들었고, 돈을 받지 않습니다.</p>
<div class="links" style="grid-template-columns:1fr">${FILES.map(f => `<a href="${f.path}">${esc(f.name)}</a>`).join('')}</div>
<p style="margin-top:22px">컴퓨터 없이 휴대폰에서 쓰시려면 <a href="/custom/phone">휴대폰 서류 본보기</a>를 보세요.</p></div>
</div></section>

<section class="sec desk"><div class="wrap">
<h2>자주 묻는 것</h2>
${faq(FAQ)}
</div></section>`,
  });
}
