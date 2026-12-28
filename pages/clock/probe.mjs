// 출퇴근 안내 글 둘(guide/work-hours-in-excel, guide/fingerprint-attendance-excel)이 함께 쓰는 것: 식과 표를 적는 법, 도구로 가는 자리, 맨 끝의 말
import { f, probe } from '../check/probe.mjs';

// 겹친 SUBSTITUTE 사이에서도 줄이 나뉘게 한다. 그러지 않으면 휴대폰에서 '=' 만 첫 줄에 남거나 함수 이름의 가운데가 잘린다
export function h(text) {
  return f(text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'))
    .replaceAll('SUBSTITUTE(SUBSTITUTE(', 'SUBSTITUTE(<wbr>SUBSTITUTE(').replace('<code>=(MOD(', '<code><span class="keep">=(MOD(</span>');
}
export const law = (path, text) => `<a href="https://www.law.go.kr/법령/${path}">${text}</a>`;
export const day = date => `${date.slice(5)}(${'일월화수목금토'[new Date(`${date}T00:00Z`).getUTCDay()]})`; // '2026-12-07' 은 '12-07(월)'

// from 번째 칸부터가 식이 낸 답이다. 비어 있는 칸은 빠뜨린 것이 아니라 정말 빈칸이라고 적는다. 띄어쓰기가 없는 짧은 것(12-03)은 두 줄로 나뉘지 않게 한다
export function table(head, rows, from, note = '') {
  const kind = (x, i) => [i >= from && 'to', /^[^\s<]*$/.test(x) && 'keep'].filter(Boolean).join(' ');
  const cell = (x, i) => `<td class="${kind(x, i)}">${x === '' ? '(빈칸)' : x.toLocaleString('ko-KR')}</td>`;
  return `<figure><table><thead><tr>${head.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>
${rows.map(row => `<tr>${row.map(cell).join('')}</tr>`).join('\n')}
</tbody></table>${note && `<figcaption>${note}</figcaption>`}</figure>`;
}

export const TOOL = probe({
  name: 'hours',
  height: 541,
  alt: '세 사람의 나온 날과 일한 시간, 연장, 밤 시간이 한 묶음씩 적힌 화면. 퇴근이 없는 날이 있는 사람에게는 아직 세지 않은 날이 며칠인지 빨간 글씨로 적혀 있다',
  title: '기록을 넣으면 사람마다 모아 드립니다',
  href: '/excel/work-hours',
  button: '출퇴근 기록 세기',
  note: '지어낸 기록을 넣어 본 화면입니다.',
}, '기기나 앱에서 받은 엑셀을 고르거나 표를 복사해 붙여 넣으세요. 나온 날과 일한 시간, 연장, 밤, 휴일 시간을 사람마다 세고, 퇴근이 없는 날은 따로 모아 보여 드립니다.');

export const WAGES = '<p>센 시간을 급여대장에 옮긴 다음에는 <a href="/excel/payslips">급여대장으로 임금명세서 만들기</a>에 그 파일을 넣으세요. 직원마다 한 장씩 나옵니다. 급여대장이 아직 없으면 <a href="/excel/payroll">무료 급여대장 엑셀</a>을 받아 쓰시면 됩니다.</p>';

export const ADVICE = `<p>탄력적·선택적 근로시간제를 쓰는 곳, 농사나 고기잡이, 승인을 받은 경비 일처럼 세는 법이 다른 곳도 있습니다.</p>
<p>이 글은 노무 상담이 아닙니다. 우리 가게에 어떻게 맞는지는 고용노동부 고객상담센터 1350에 물어보세요. 국번 없이 누르면 됩니다.</p>`;

export const KEEP = ['출퇴근 기록은 얼마 동안 두나요?', '월급을 셈하는 데 쓴 출퇴근 기록은 3년 동안 두세요. 임금을 셈하는 바탕이 된 서류는 3년 동안 보관하게 되어 있습니다(<a href="https://www.law.go.kr/법령/근로기준법/제42조">근로기준법 제42조</a>, <a href="https://www.law.go.kr/법령/근로기준법시행령/제22조">시행령 제22조</a>). 기기에서 받은 원래 파일도 함께 두면 나중에 견주기 쉽습니다.'];

export const next = { href: '/excel/work-hours', text: '출퇴근 기록 한꺼번에 세기 (무료)' };
