// 명세서를 그림과 PDF 로 만든다. 한 사람 것은 화면에 보이고 바로 보내고, 여러 사람 것은 한꺼번에 받는다
import { A4 } from '../phone/core/paper.js';
import { print } from '../phone/core/pdf.js';
import { fileName } from '../phone/core/send.js';
import { zip } from '../phone/core/xlsx.js';
import { isShort, pagesOf, pairOf } from './draw.js';

const PDF = 'application/pdf';
export const oneOf = slip => print(p => pagesOf(p, slip), undefined, A4, { small: true });

// 한 장에 두 분씩. 한 분 것이 길어서 반 장에 안 들어가면 그분 것은 한 장에 담는다
export function pairs(p, slips) {
  const out = [];
  let half;
  slips.forEach((one) => {
    if (!isShort(p, one)) {
      half && out.push([pairOf(p, [half])]);
      half = undefined;
      out.push(pagesOf(p, one));
    }
    else if (half) {
      out.push([pairOf(p, [half, one])]);
      half = undefined;
    }
    else {
      half = one;
    }
  });
  half && out.push([pairOf(p, [half])]);
  return out;
}

// 이름이 같은 파일이 있으면 번호를 붙인다. 윈도우는 큰 글자와 작은 글자를 같은 이름으로 본다
export function namesOf(names) {
  const taken = new Set();
  return names.map((name) => {
    let one = name;
    for (let nth = 2; taken.has(one.toLowerCase()); nth++) {
      one = `${name} ${nth}`;
    }
    taken.add(one.toLowerCase());
    return `${one}.pdf`;
  });
}

// 여러 사람 것. how: 'each' 한 분에 PDF 하나씩 담은 압축 파일, 'join' 인쇄할 한 파일, 'two' 한 장에 두 분씩 담은 한 파일
// calls: 사람마다 파일 이름에 쓸 말, title: '2026년 12월 임금명세서', tell(몇 쪽째, 모두), isOff() 그만둘지, planned({ sheets 종이 몇 장, alone 두 분씩 담을 때 길어서 한 장을 다 쓰는 분 })
export async function allOf(slips, { how, calls, title, tell, planned, isOff = () => false }) {
  let counts = [];
  const plan = (p) => {
    const sheets = how === 'two' ? pairs(p, slips) : slips.map(one => pagesOf(p, one));
    counts = sheets.map(x => x.length);
    planned?.({ sheets: sheets.flat().length, alone: how === 'two' ? slips.filter(one => !isShort(p, one)).length : 0 });
    return sheets.flat().map(draw => () => {
      if (isOff()) {
        throw new Error('off');
      }
      draw();
    });
  };
  const made = await print(plan, (_, n, all) => tell?.(n, all), A4, { small: true, png: false, single: true });
  if (how !== 'each') {
    return new File([made.pdf], fileName(`${title} ${slips.length}명 인쇄용(직원에게 보내지 마세요).pdf`), { type: PDF });
  }
  let from = 0;
  const pages = counts.map((n) => {
    from += n;
    return Array.from({ length: n }, (_, i) => from - n + i);
  });
  const bytes = await Promise.all(made.each(pages).map(async blob => new Uint8Array(await blob.arrayBuffer())));
  const names = namesOf(calls.map(x => fileName(`${title} ${x}`)));
  return new File(zip(bytes.map((x, i) => [names[i], x]), new Date()), fileName(`${title} ${slips.length}명(직원에게 보내지 마세요).zip`), { type: 'application/zip' });
}
export const fileOf = (pdf, title, call) => new File([pdf], fileName(`${title} ${call}.pdf`), { type: PDF });
export const picturesOf = (pngs, title, call) => pngs.map((png, i) => new File([png], fileName(`${title} ${call}${pngs.length > 1 ? ` ${i + 1}쪽` : ''}.png`), { type: 'image/png' }));
