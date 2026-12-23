// 손으로 적는 동의서 한 장. 묻는 말과 알려 드릴 말은 휴대폰 도구(pages/phone/consent/kinds.js)와 같은 것을 쓴다
// 글자와 줄의 크기는 모두 --k 에 곱한다. blank-forms.mjs 가 한 쪽에 가득 차게 --k 를 고른다(fitConsent)
import { KINDS } from '../pages/phone/consent/kinds.js';
import { PARTS, keepOf } from '../pages/phone/consent/model.js';
import { own } from './blank-own.mjs';

export const CONSENT_CSS = `
.agree{--k:1;padding:12mm 13mm 0;word-break:keep-all;color:#15233c}
.agree .all{font-size:calc(var(--k)*10pt);line-height:1.35}
.agree h1{font-size:calc(var(--k)*21pt);letter-spacing:.02em;text-indent:0;color:#15233c;margin-bottom:calc(var(--k)*4mm)}
.agree h2{font-size:calc(var(--k)*11pt);color:var(--c);margin:calc(var(--k)*3.4mm) 0 calc(var(--k)*1mm);line-height:1.2}
.agree h2 small{font-weight:400;font-size:.8em;color:#55627a;margin-left:1.6mm}
.agree table{border:0;border-top:.45mm solid var(--c)}
.agree td,.agree th{border:0;border-bottom:.2mm solid #9db3d8;font-size:1em;line-height:1.3;overflow:visible}
.agree th{text-align:left;padding:0 2mm;font-size:.92em}
.agree .grid td,.agree .grid th{height:calc(var(--k)*8.4mm);border-right:.2mm solid #9db3d8}
.agree .grid tr>:first-child{border-left:.2mm solid #9db3d8}
.agree .grid .tall td,.agree .grid .tall th{height:calc(var(--k)*12.5mm)}
.agree .rows td{padding:calc(var(--k)*1.3mm) 1mm;vertical-align:top}
.agree .rows td+td{text-align:right;white-space:nowrap}
.agree .more{display:flex;align-items:flex-end;height:calc(var(--k)*6.6mm);color:#55627a;padding-left:3mm;gap:2mm}.agree .more i{flex:1;border-bottom:.2mm solid #9db3d8}
.agree .box{width:.92em;height:.92em;margin:0 .35em 0 0;vertical-align:-.1em}
.agree .mark{margin-left:4mm;white-space:nowrap}.agree td>.mark:first-child{margin-left:0}
.agree ul{list-style:none;border-top:.45mm solid var(--c);padding-top:calc(var(--k)*1.2mm)}
.agree li{padding-left:3.4mm;position:relative;margin-bottom:calc(var(--k)*.9mm)}.agree li::before{content:'';position:absolute;left:.6mm;top:.52em;width:1.2mm;height:1.2mm;background:var(--c)}
.agree .info{border:.2mm solid #9db3d8;border-top:.45mm solid var(--c);margin-bottom:calc(var(--k)*1.6mm)}
.agree .info .name{display:flex;justify-content:space-between;background:var(--w);padding:calc(var(--k)*1.1mm) 2mm;font-weight:700;color:var(--c)}.agree .info .name span{font-weight:400;color:#15233c}
.agree .info dl{display:grid;grid-template-columns:18mm 1fr;padding:calc(var(--k)*1mm) 2mm 0}.agree .info dt{color:#55627a}.agree .info dd b{font-size:1.06em;text-decoration:underline;text-underline-offset:.16em}
.agree .info p{padding:calc(var(--k)*.4mm) 2mm calc(var(--k)*1.1mm);color:#55627a;font-size:.94em}
.agree .end{font-weight:700;font-size:1.06em;margin:calc(var(--k)*4mm) 0 calc(var(--k)*3mm)}
.agree .put{display:flex;align-items:flex-end;gap:2mm;height:calc(var(--k)*9mm);white-space:nowrap}.agree .put i{border-bottom:.25mm solid #444;height:0}.agree .put .w{flex:1}
.agree .foot{bottom:5mm}
`;

const box = (...words) => words.map(word => `<span class="mark"><i class="box"></i>${word}</span>`).join('');
const WHEN = '<span class="hint" style="display:block;text-align:right">&emsp;년&emsp;&emsp;&ensp;월&emsp;&emsp;&ensp;일</span>';

// 적는 칸을 두 칸씩 놓는다. 길게 적는 것(row 에 적은 이름도)과 여럿 가운데 고르는 것은 한 줄을 다 쓴다. 짝이 없는 칸도 한 줄을 다 쓴다
function grid(list, row) {
  const lines = [];
  list.forEach((one) => {
    const whole = Boolean(one.options) || one.how === 'long' || row.includes(one.name);
    const last = lines[lines.length - 1];
    if (!whole && last?.length === 1 && !last.whole) {
      last.push(one);
    }
    else {
      lines.push(Object.assign([one], { whole }));
    }
  });
  const cell = ({ name, how, options }) => `<th>${name}</th><td${how === 'day' || !options ? '' : ' class="opts"'}>${options ? box(...options) : how === 'day' ? WHEN : ''}</td>`;
  return `<table class="grid"><colgroup><col style="width:30mm"><col style="width:62mm"><col style="width:30mm"><col style="width:62mm"></colgroup>
${lines.map(line => `<tr${line[0].how === 'long' && !row.includes(line[0].name) ? ' class="tall"' : ''}>${line.length === 2 ? line.map(cell).join('') : cell(line[0]).replace('<td', '<td colspan="3"')}</tr>`).join('\n')}</table>`;
}

const part = (key, body, small = '') => `<h2>${PARTS[key][1]}${small ? `<small>${small}</small>` : ''}</h2>${body}`;
const rows = list => `<table class="rows"><colgroup><col><col style="width:46mm"></colgroup>${list.map(([text, marks]) => `<tr><td>${text}</td><td>${marks}</td></tr>`).join('\n')}</table>`;

// kind: KINDS 의 이름, shop: 가게에 관해 적을 칸(표), row: 한 줄을 다 쓰되 높이는 그대로 둘 칸의 이름
export function consentPaper(kind, { shop = '', row = [] } = {}) {
  const { title, fill, ask, note, agree, info, guard, keep = 12 } = KINDS[kind];
  const until = keepOf({ keep, fill });
  const who = shop || `<p class="put" style="justify-content:center;margin:-2mm 0 3mm"><span>가게</span><i${own('name')} style="width:52mm"></i><span>&ensp;전화</span><i${own('tel')} style="width:40mm"></i></p>`;
  const sign = (word, extra = '') => `<p class="put"><span>${word}</span><i class="w"></i>${extra}<i class="w"></i><span>(서명)</span></p>`;
  return `<div class="page agree"><div class="all"><h1>${title}</h1>
${who}
${grid(fill, row)}
${ask.length ? part('ask', rows(ask.map(({ text, more }) => [`${text}${more ? `<div class="more">${more.replace(' 적어 주세요', '')}<i></i></div>` : ''}`, box('예', '아니요')])), '해당하는 쪽에 표시해 주세요') : ''}
${note.length ? part('note', `<ul>${note.map(text => `<li>${text}</li>`).join('')}</ul>`) : ''}
${agree.length ? part('agree', rows(agree.map(({ text, must }) => [text, must ? box('확인했음') : box('동의함', '동의하지 않음')]))) : ''}
${part('info', info.map(one => `<div class="info"><div class="name">${one.name}<span>${box('동의함', '동의하지 않음')}</span></div><dl><dt>쓰는 까닭</dt><dd>${one.why}</dd><dt>받는 것</dt><dd>${one.what}</dd><dt>기간</dt><dd><b>${one.until || until}</b></dd></dl><p>${one.no}</p></div>`).join(''))}
<p class="end">위의 내용을 모두 읽었고, 적은 대로 동의합니다.</p>
${sign('이름').replace('<p class="put">', '<p class="put"><span>20</span><i style="width:9mm"></i><span>년</span><i style="width:9mm"></i><span>월</span><i style="width:9mm"></i><span style="margin-right:7mm">일</span>')}
${guard ? `<p class="hint" style="margin-top:calc(var(--k)*2.4mm)">만 19세가 되지 않았으면 보호자가 적고 서명합니다.</p>${sign('보호자 이름', '<span>사이</span><i style="width:20mm"></i><span>전화</span><i style="width:38mm"></i>').replace('<i class="w"></i><span>(서명)', '<i style="width:34mm"></i><span>(서명)')}` : ''}
</div><p class="foot">too-liz.com</p></div>`;
}

// 애견 호텔 계약서에는 가게의 상호와 주소, 전화번호, 영업 등록번호가 있어야 한다(동물보호법 시행규칙 별표 12)
const HOTEL_SHOP = `<table class="grid" style="margin-bottom:2.4mm"><colgroup><col style="width:30mm"><col style="width:62mm"><col style="width:30mm"><col style="width:62mm"></colgroup><tr><th>상호</th><td${own('name')}></td><th>영업 등록번호</th><td${own('permit')}></td></tr><tr><th>주소</th><td${own('addr')}></td><th>전화번호</th><td${own('tel')}></td></tr></table>`;

export const HOTEL = { shop: HOTEL_SHOP, row: ['맡기는 일과 요금', '먹이와 간식', '먹이는 약'] };

// 브라우저 안에서 돈다. 한 쪽에 가득 차는 가장 큰 --k 를 고른다. 담기지 않으면 0
export function fitConsent() {
  const page = document.querySelector('.agree');
  const all = page.querySelector('.all');
  const room = page.getBoundingClientRect().height - (12 + 12) * 96 / 25.4; // 위 12mm, 아래 주소 자리까지 12mm
  for (let k = 1.24; k >= 0.8; k -= 0.01) {
    page.style.setProperty('--k', k.toFixed(2));
    if (all.getBoundingClientRect().height <= room) {
      return Number(k.toFixed(2));
    }
  }
  return 0;
}
