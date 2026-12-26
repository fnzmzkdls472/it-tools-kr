// 화면에 보일 말. 급여가 맞는지, 법에 맞는지는 말하지 않는다. 대장에 적힌 숫자끼리 맞는지만 말한다
import { josa } from '../phone/core/josa.js';
import { comma, short, closed as shut } from '../ship/words.js';

export { comma, short };
export const won = n => `${n < 0 ? '-' : ''}${comma(Math.abs(n))}원`;
export const monthText = month => (month ? `${Number(month.slice(0, 4))}년 ${Number(month.slice(5))}월` : '');
const cut = (text, n = 24) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);
const quote = text => `‘${cut(text)}’`;
export const listing = (list, rest, most = 5) => `${list.slice(0, most).join(', ')}${list.length > most ? `, 그 밖에 ${rest(comma(list.length - most))}` : ''}`;

export function closed(why) {
  return {
    password: '비밀번호가 걸린 파일입니다.',
    pdf: 'PDF 파일은 읽지 못합니다. 급여를 맡기신 곳에 ‘급여대장을 엑셀로도 보내 주세요’라고 말씀해 보세요.',
    picture: '사진은 읽지 못합니다. 급여대장을 엑셀 파일로 넣어 주세요.',
    blank: '적힌 것이 없는 파일입니다. 다른 파일인지 보아 주세요.',
    long: '글이 든 줄이 6만 줄을 넘는 파일입니다. 급여대장만 따로 저장해서 넣어 주세요.',
  }[why] ?? shut(why);
}

export const SUMS = { gross: '지급액 계', cuts: '공제액 계', net: '실지급액' };
export function title({ month, bonus }, count) {
  return `${month ? `${Number(month.slice(5))}월 ` : ''}${bonus ? '상여' : '급여대장'}에서 ${comma(count)}명을 읽었습니다`;
}

// 대장의 합계 줄과 견준 것
export function totalText({ ok, what, won: there, made, text, count }) {
  const name = /이름 없는|^$/.test(text) ? '합계 줄' : quote(text);
  if (ok && count > 1) {
    return `대장에 적힌 합계 ${comma(count)}곳의 ${josa(SUMS[what], '과', '와')} 모두 같습니다.`;
  }
  return ok
    ? `대장의 ${name}에 적힌 ${SUMS[what]} ${won(there)}과 같습니다.`
    : `대장의 ${name}에는 ${josa(SUMS[what], '이', '가')} ${won(there)}인데, 읽은 분들을 더하면 ${won(made)}입니다. 빠지거나 두 번 들어간 분이 없는지 보아 주세요.`;
}

// 대장의 합계에 들어 있지 않아서 따로 더하거나 뺀 돈. list: [{ text, side: 'earn' | 'cut', won }]
export function addedText(list, total) {
  const of = side => list.filter(x => x.side === side).map(x => `${quote(x.text)} ${won(x.won)}`).join(', ');
  const [earn, minus] = [of('earn'), of('cut')];
  const done = [earn && `${earn}을 ${minus ? '더하고' : '더했습니다.'}`, minus && `${minus}을 뺐습니다.`].filter(Boolean).join(' ');
  return total?.ok && (total.what === 'net' || (total.what === 'gross' && !minus))
    ? `대장의 합계에 적힌 ${SUMS[total.what]} ${won(total.won)}${earn ? '에' : '에서'} ${done}`
    : `대장의 합계에 들어 있지 않은 ${done}`;
}

// 한 사람의 숫자가 서로 맞지 않는 까닭
export function offText({ off }) {
  const say = {
    split: ({ label, text, there, here }) => `한 분이 여러 줄로 적혀 있는데, ${quote(label)} 줄의 ${josa(quote(text), '은', '는')} ${won(there)}이고 나머지 줄을 더하면 ${won(here)}입니다.`,
    gross: ({ there, here }) => `지급 항목을 더하면 ${won(here)}인데 대장의 지급액 계는 ${won(there)}입니다.`,
    cuts: ({ there, here }) => `공제 항목을 더하면 ${won(here)}인데 대장의 공제액 계는 ${won(there)}입니다.`,
    net: ({ there, here }) => `지급에서 공제를 빼면 ${won(here)}인데 대장의 실지급액은 ${won(there)}입니다.`,
    minus: ({ here }) => `지급보다 공제가 많아 실지급액이 ${won(here)}이 됩니다.`,
    lost: ({ label, text }) => `${quote(label)} 칸에 적힌 ${josa(quote(text), '을', '를')} 금액으로 읽지 못했습니다.`,
  };
  return off.map(x => say[x.what](x)).join(' ');
}

// 이름만으로 몰라서 합계와 맞춰 보고 정한 칸
export function movedText(list) {
  const side = role => list.filter(x => x.role === role).map(x => quote(x.text));
  const [earn, minus] = [side('earn'), side('cut')];
  return `이름만으로 알 수 없는 칸은 합계와 맞춰 보고 정했습니다. ${[earn.length && `${josa(listing(earn, n => `${n}칸`), '을', '를')} 지급으로`, minus.length && `${josa(listing(minus, n => `${n}칸`), '을', '를')} 공제로`].filter(Boolean).join(', ')} 보았습니다. `;
}
// 여러 가지를 한 칸에 뭉쳐 적은 공제
export function lumpText(list) {
  const names = list.map(quote).join(', ');
  return `${josa(names, '은', '는')} 여러 가지를 한 칸에 적은 것입니다. 명세서에는 뺀 것을 하나씩 적게 되어 있으니, 대장에서 국민연금, 건강보험, 고용보험, 소득세처럼 나누어 적은 다음 다시 넣어 주세요.`;
}

// 명세서의 파일 이름. 달을 모르면 뺀다
export const titleOf = ({ month, kind }) => [monthText(month), kind, '임금명세서'].filter(Boolean).join(' ');

// 유료 쪽으로 넘길 글. 이름과 금액은 넣지 않고 개수만 적는다
export function monthly({ people, items, cuts }) {
  return [
    '다달이 이런 일을 합니다.',
    `- 급여대장 한 달에 직원 ${comma(people)}명, 지급 항목 ${comma(items)}가지, 공제 항목 ${comma(cuts)}가지`,
    '',
    '급여대장을 적으면 이렇게 나오는 엑셀을 만들고 싶습니다. (예: 직원마다 명세서, 출퇴근 기록에서 연장·야간 시간, 은행에 올릴 이체 목록)',
    '',
  ].join('\n');
}
