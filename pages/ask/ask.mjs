// 맞춤 제작 신청 칸(/custom 과 /custom/excel 의 #ask)과 신청 확인 화면(/ask).
// 칸의 움직임은 form.js, thread.js 에, 보낸 것을 받는 곳은 server.js 에 있다.
import { MAIL } from '../config.mjs';
import { esc, mailto, shell } from '../lib.mjs';
import { bundle } from '../phone/build.mjs';
import { DAYS, FILE_DAYS, MAX_SAY, WANTS } from './rules.js';

// 나라 밖으로 보내는 데 동의를 받을 때 알릴 것(개인정보 보호법 제28조의8 제2항). 처리방침 6번의 Anthropic 자리와 같아야 한다.
// 글을 바꾸면 rules.js 의 AGREED 를 바꾼 날로 고친다. 누가 어느 글에 동의했는지 남겨야 한다
export const ABROAD = [
  ['받는 곳', 'Anthropic PBC, privacy@anthropic.com'],
  ['나가는 것', '보내신 글과 양식입니다. 양식에 찍힌 상호, 대표자 이름, 주소, 전화번호, 계좌번호도 함께 갑니다. 답 받으실 번호나 메일 주소는 넣지 않습니다. 손님 이름, 전화번호, 주소, 주민등록번호는 지우고 넣습니다.'],
  ['나라와 때', '미국입니다. 양식을 살펴볼 때와 만들 때 인터넷으로 보냅니다.'],
  ['쓰는 일', '양식을 읽고, 답장과 서류, 파일을 만드는 일입니다.'],
  ['기간', '일이 끝나고 30일 뒤에 저희가 지웁니다. 그 회사 서버에서 없어지는 데 30일까지 더 걸릴 수 있습니다. 그 회사의 안전 규칙에 걸린 내용은 더 오래 남거나, 그 회사가 AI를 고치는 데 쓸 수 있습니다.'],
];

// 메일로 보내시는 분을 위한 틀. 신청 칸과 같은 것을 묻는다
const TEMPLATE = `양식 사진이나 파일을 붙이고, 아는 것만 적어 주세요.

1. 무엇으로 받고 싶으세요? (휴대폰 서류 / 엑셀 / 둘 다)

2. 하고 싶은 말 (예: 날짜, 품목, 수량만 바뀝니다. 다음 주까지 필요합니다)

3. 양식을 AI 도구(미국 회사 Anthropic)에 넣는 데 동의하시나요? (예: 동의합니다)

손님 이름, 전화번호, 주소, 주민등록번호는 가려 주세요. 엑셀 파일은 too-liz.com/excel/mask 에서 지어낸 것으로 바꿀 수 있습니다. 3번 설명: too-liz.com/custom#ai
`;
export const byMail = label => `<a href="${mailto('쓰던 양식을 보냅니다', TEMPLATE)}">${label}</a>`;

// want: 처음에 골라져 있을 것(rules.js 의 WANTS)
export async function askForm({ want = 'any' } = {}) {
  const [script, css] = await Promise.all([bundle('../ask/form.js'), bundle('../ask/ask.css')]);
  const html = `<div id="ask-before" class="tip" hidden></div>
<form class="askform" id="ask-form" novalidate hidden>
<div class="q" data-box="files"><h3>1. 양식 사진이나 파일</h3>
<p>적지 않은 빈 양식이 가장 좋습니다. 적힌 종이면 사진을 고른 뒤 <b>가리기</b>를 눌러 손님 이름, 전화번호, 주소, 주민등록번호를 문질러 가려 주세요. 엑셀(.xlsx)은 이름과 번호가 든 칸을 찾아 지어낸 것으로 바꿔 드립니다.</p>
<div id="ask-files"></div><p class="why" role="alert"></p></div>
<div class="q"><fieldset class="pick"><legend>2. 무엇으로 받고 싶으세요?</legend><div>${Object.entries(WANTS).map(([key, name]) => `<label><input type="radio" name="want" value="${key}"${key === want ? ' checked' : ''}><span>${name}</span></label>`).join('')}</div></fieldset></div>
<div class="q"><label class="h" for="ask-say">3. 하고 싶은 말 <small>안 적으셔도 됩니다</small></label>
<textarea id="ask-say" name="say" rows="4" maxlength="${MAX_SAY}" placeholder="예: 날짜, 품목, 수량만 바뀝니다. 저 혼자 갤럭시로 씁니다. 다음 주까지 필요합니다."></textarea></div>
<div class="q" data-box="to"><fieldset class="pick"><legend>4. 답을 어디로 받으시겠어요?</legend><div><label><input type="radio" name="way" value="phone" checked><span>문자</span></label><label><input type="radio" name="way" value="mail"><span>메일</span></label></div></fieldset>
<input data-way="phone" type="tel" inputmode="tel" autocomplete="tel-national" maxlength="20" placeholder="010-0000-0000" aria-label="답 받을 휴대폰 번호">
<input data-way="mail" type="email" inputmode="email" autocomplete="email" maxlength="100" placeholder="shop@example.com" aria-label="답 받을 메일 주소" hidden disabled>
<p class="why" role="alert"></p></div>
<div class="q" data-box="agree" id="ai"><h3>5. AI 도구에 넣는 데 동의</h3>
<p>양식은 AI 도구에 넣어 만듭니다. 미국 회사의 도구라서 보내신 것이 나라 밖으로 나갑니다.</p>
<dl class="io">${ABROAD.map(([k, v]) => `<dt class="to">${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
<label class="agree"><input type="checkbox" name="agree"><span>읽었고, 동의합니다</span></label>
<p>동의하지 않으셔도 됩니다. 그때는 만들어 드릴 수 없어서 보내실 수 없습니다.</p><p class="why" role="alert"></p></div>
<div class="q"><button class="btn" type="submit">보내기</button><p class="said" id="ask-said" role="status"></p>
<p>보내신 것은 답을 드리고 만드는 데만 씁니다. 사진과 파일은 ${FILE_DAYS}일 뒤에, 글은 ${DAYS}일 뒤에 저절로 지워집니다. 그 전에 직접 지우실 수도 있습니다. 자세한 것은 <a href="/privacy">개인정보처리방침</a>에 있습니다.</p></div>
</form>
<div id="ask-off" class="tip">이 화면에서는 보내는 칸이 열리지 않습니다. 아래의 메일로 보내 주세요.</div>
<p class="by-mail">메일이 편하시면 ${byMail('메일로 보내셔도 됩니다')}. 메일 주소는 <b>${esc(MAIL)}</b>입니다.</p>`;
  return { html: `<style>${css}</style>${html}`, script };
}

// 주소에 열쇠가 든 화면. 바깥으로는 아무것도 보내지 못하게 막는다(shell 의 quiet)
async function keyed({ id, js, title, desc, path }) {
  const [script, css] = await Promise.all([bundle(`../ask/${js}`), bundle('../ask/ask.css')]);
  return shell({
    title: `${title} | too-liz`,
    desc,
    path,
    current: 'custom',
    noindex: true,
    quiet: true,
    script,
    body: `<style>${css}</style><div class="wrap thread" id="${id}"><h1>${title}</h1><p>불러오고 있습니다.</p><noscript><p>이 화면은 자바스크립트를 켜야 볼 수 있습니다.</p></noscript></div>`,
  });
}
// 신청하신 분이 보내신 것과 답을 보는 화면
export const askPage = () => keyed({ id: 'thread', js: 'thread.js', title: '신청 확인', desc: '맞춤 제작을 신청하신 분이 보내신 것과 답을 보는 화면입니다.', path: '/ask' });
// 운영자가 신청 하나를 열어 보는 화면
export const deskPage = () => keyed({ id: 'desk', js: 'desk.js', title: '신청 열기', desc: '운영자가 신청을 열어 보는 화면입니다.', path: '/desk' });
