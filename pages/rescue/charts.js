// 차트가 사라진 시트를 가리키면, 차트에 함께 담겨 있던 숫자와 글자를 그 자리에 바로 적는다. 그림은 그대로 남고, 더는 따라 바뀌지 않는다
import { plain } from '../check/book.js';
import { esc } from './xml.js';

const MOST = 250; // 바로 적어 둘 점의 수. 더 많으면 가리키던 곳만 지운다
const P = '((?:\\w+:)?)'; // 앞에 붙는 이름. 붙이지 않는 프로그램도 있다
const REF = new RegExp(`<${P}(num|str)Ref>([\\s\\S]*?)</\\1\\2Ref>`, 'g');
const SAID = new RegExp(`<${P}tx>\\s*<\\1strRef>([\\s\\S]*?)</\\1strRef>\\s*</\\1tx>`, 'g');
const AIM = /<((?:\w+:)?(?:f|sqref))(\s[^<>]*)?>([^<]*)<\/\1>/g;
const aimOf = body => plain(/<(?:\w+:)?f(?:\s[^<>]*)?>([^<]*)</.exec(body)?.[1] ?? '');
const cache = body => /<((?:\w+:)?)(?:num|str)Cache>([\s\S]*?)<\/\1(?:num|str)Cache>/.exec(body)?.[2];

// frozen(식): 사라진 것을 가리키는지. 고친 것이 없으면 받은 글 그대로다
export function settleChart(xml, frozen) {
  if (!Array.from(xml.matchAll(AIM), x => plain(x[3])).some(frozen)) {
    return xml;
  }
  const rich = /\sxmlns:a\s*=/.test(xml);
  const named = xml.replace(SAID, (all, p, body, at) => {
    const kept = cache(body);
    const text = kept && Array.from(kept.matchAll(/<(?:\w+:)?v>([^<]*)</g), x => x[1]).join(' ');
    if (!text || !frozen(aimOf(body))) {
      return all;
    }
    if (/<(?:\w+:)?(?:title|dLbl)>(?:(?!<\/(?:\w+:)?(?:title|dLbl)>)[\s\S])*$/.test(xml.slice(Math.max(0, at - 400), at))) { // 제목은 글자로만 적을 수 있다
      return rich ? `<${p}tx><${p}rich><a:bodyPr/><a:p><a:r><a:rPr lang="ko-KR"/><a:t>${text}</a:t></a:r></a:p></${p}rich></${p}tx>` : all;
    }
    return `<${p}tx><${p}v>${text}</${p}v></${p}tx>`;
  });
  const still = named.replace(REF, (all, p, kind, body, at) => {
    const kept = cache(body);
    const many = Number(/<(?:\w+:)?ptCount\s+val="(\d+)"/.exec(kept ?? '')?.[1] ?? 0);
    const alone = new RegExp(`<${p}tx>\\s*$`).test(named.slice(Math.max(0, at - 40), at));
    return kept && many && many <= MOST && !alone && frozen(aimOf(body)) ? `<${p}${kind}Lit>${kept}</${p}${kind}Lit>` : all;
  });
  return still.replace(AIM, (all, name, marks = '', text) => frozen(plain(text)) ? `<${name}${marks}>${esc('#REF!')}</${name}>` : all);
}

// 도형의 글자나 단추가 사라진 시트의 칸을 보고 있으면 그 이음만 지운다
export const settleLinks = (xml, frozen) => xml.replace(/\s(?:textlink|fmla(?:Link|Range|Txbx|Group))\s*=\s*(?:"([^"]*)"|'([^']*)')/g, (all, a, b) => frozen(plain(a ?? b)) ? '' : all);
// 슬라이서와 시간 표시 막대를 그림판에서 뺀다
export const unslice = xml => xml.replace(/<((?:\w+:)?(?:twoCell|oneCell|absolute)Anchor)(?=[\s>])[\s\S]*?<\/\1>/g, one => /<\w+:(?:slicer|timeslicer)[\s>]/.test(one) ? '' : one);
