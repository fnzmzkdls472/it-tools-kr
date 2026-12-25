// 엑셀 안내 글들이 함께 쓰는 것: 글 앞의 검사 도구로 가는 자리, 맨 아래의 묻는 말
// 그림은 진짜 도구의 결과 화면이다(지어낸 장부). 안내 글은 lib.mjs 보다 먼저 읽힐 때가 있어서 그림 주소는 guide.mjs 가 붙인다
import { BUSINESS, EXCEL_PRICE } from '../config.mjs';

// cut: 아래쪽이 잘린 그림. 끝을 흐리게 한다. title 부터는 검사 말고 다른 도구(가리기)로 갈 때 적는다
export function probe({ name, height, cut, alt, title = '어느 칸인지 찾아 드립니다', href = '/excel/check', button = '엑셀 파일 검사하기', note = '지어낸 장부를 검사한 화면입니다.' }, text) {
  return `<div class="probe">
<div><p><b>${title}</b></p>
<p>${text}</p>
<p>무료입니다. 파일은 인터넷으로 보내지지 않고, 쓰시는 휴대폰이나 컴퓨터 안에서만 읽습니다.</p>
<p class="go"><a class="btn" href="${href}">${button}</a></p></div>
<figure><img${cut ? ' class="cut"' : ''} src="img/xl-found-${name}.webp" width="380" height="${height}" alt="${alt}"><figcaption>${note}</figcaption></figure>
</div>`;
}

export const next = { href: '/excel/check', text: '엑셀 파일 검사하기 (무료)' };

export const asked = [
  ['파일을 고르면 어디로 보내지나요?', '아무 데도 보내지지 않습니다. 이 화면이 휴대폰이나 컴퓨터 안에서 직접 읽습니다. 쪽을 연 다음에 인터넷을 끊고 하셔도 됩니다.'],
  ...BUSINESS ? [['직접 고치기 어려우면 맡길 수 있나요?', `네. 파일을 보고 값을 먼저 알려 드립니다. ${EXCEL_PRICE.toLocaleString('ko-KR')}원부터이고 부가세가 들어 있습니다. <a href="/custom/excel#fix">어떻게 고쳐 드리는지</a> 먼저 보세요.`]] : [],
];

// 글 속의 식. 긴 식은 쉼표와 닫는 괄호의 셈표 뒤에서 줄이 바뀌고, 뒤에 붙은 '로', '를'은 떨어지지 않는다(2060번: 안 보이는 이음표)
export const f = text => `<code>${text.length > 24 ? text.replace(/,|\)[*+]/g, '$&<wbr>') : text}</code>&#8288;`;

export const help = (path, text) => `<a href="https://support.microsoft.com/ko-kr/excel/${path}">${text}</a>`; // 마이크로소프트 도움말
