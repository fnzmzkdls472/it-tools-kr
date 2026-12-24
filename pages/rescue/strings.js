// 글자 모음(sharedStrings.xml). 칸에는 몇 번째 글자인지만 적혀 있어서, 이것이 사라지면 숫자와 식은 남고 글자는 사라진다
// 사라진 글자의 자리에는 번호를 적어 둔다. 번호가 같으면 같은 글자라서, 엑셀의 '모두 바꾸기'로 한꺼번에 채울 수 있다
import { HEAD, MAIN } from './package.js';
import { each, esc, flaw, inner } from './xml.js';

const LONG = 32767; // 칸 하나에 담을 수 있는 글자
export const slip = n => `〔글자 ${n + 1}〕`;
export const isSlip = text => /^〔글자 \d+〕$/.test(text);
const texts = one => each(one.replace(/<rPh(?=[\s>])[\s\S]*?<\/rPh>/g, ''), 't').map(inner).join('');
const plainly = text => `<si><t xml:space="preserve">${text}</t></si>`;

// need: 칸들이 쓰는 가장 큰 번호, known: 다른 데서 알아낸 글자(번호 → 글자), bare: 글자만 남길지
// { xml, lost: 잃은 글자 수, first: 처음 잃은 번호, long: 너무 길어서 줄인 수 }
export function mendWords(part, need, { known = new Map(), bare = false } = {}) {
  const xml = part?.xml ?? '';
  const starts = Array.from(xml.matchAll(/<si(?=[\s/>])/g), x => x.index);
  const [told, end] = [Number(/<sst[^<>]*\suniqueCount="(\d+)"/.exec(xml.slice(0, 5000))?.[1] ?? 0), xml.includes('</sst>')];
  let long = 0;
  const list = starts.map((at, i) => {
    const some = xml.slice(at, starts[i + 1] ?? xml.length);
    const one = /^<si[^<>]*\/>/.exec(some)?.[0] ?? some.slice(0, some.indexOf('</si>') + 5);
    if (!one || (!part.good && flaw(one, true))) {
      return '';
    }
    if (one.length > LONG && texts(one).length > LONG) {
      long += 1;
      return plainly(texts(one).slice(0, LONG).replace(/&[^;]*$/, ''));
    }
    return bare ? plainly(texts(one)) : one;
  });
  if (part?.good && !bare && !long && list.length > need) {
    return { xml, lost: 0, first: -1, long };
  }
  // 가운데가 깨져서 하나가 통째로 사라졌으면 뒤의 번호가 밀린다. 맨 앞에 적힌 수와 견주어 뒤에서부터 센다
  const bad = list.indexOf('');
  if (!part?.good && end && bad >= 0 && told > list.length && told < 1e7) {
    list.splice(bad, 0, ...Array(told - list.length).fill(''));
  }
  while (list.length <= need) {
    list.push('');
  }
  let [lost, head] = [0, -1];
  const all = list.map((one, i) => {
    if (one) {
      return one;
    }
    if (known.has(i)) {
      return plainly(esc(known.get(i)));
    }
    lost += 1;
    head = head < 0 ? i : head;
    return `<si><t>${slip(i)}</t></si>`;
  });
  return { xml: `${HEAD}<sst xmlns="${MAIN}" uniqueCount="${all.length}">${all.join('')}</sst>`, lost, first: head, long };
}
