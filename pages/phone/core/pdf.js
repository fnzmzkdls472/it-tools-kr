// 그린 쪽들을 그림 파일과 PDF 하나로 만든다. PDF 는 쪽마다 그림 한 장을 종이에 꽉 채운 것이다.
import { flat, isFlat, palette } from './flat.js';
import { A4, paper } from './paper.js';

const WIDTH = 1654; // A4 를 200dpi 로 그린 너비

// jpgs: 쪽마다 JPEG 파일의 바이트. 사진이 없는 쪽은 { flat: 압축한 점들 }(flat.js)일 수도 있다. size: 그림의 너비와 높이. sheet: 종이의 크기(mm)
// links: 쪽마다 누르면 열리는 자리의 목록 [[왼쪽, 위, 너비, 높이, 주소], …]. 자리는 mm 로 적고, PDF 는 아래에서부터 잰다
// single: 양면으로 뽑지 말라고 적어 둘지. 따르지 않는 프로그램도 있으니 화면에도 적는다
export function pdf(jpgs, [width, height], sheet = A4, links = [], single = false) {
  const pt = mm => (mm * 72 / 25.4).toFixed(2);
  const [W, H] = [sheet.w, sheet.h].map(pt);
  const open = ([x, y, w, h, url]) => `<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect[${[x, sheet.h - y - h, x + w, sheet.h - y].map(pt).join(' ')}]/A<</S/URI/URI(${url})>>>>`;
  const parts = [];
  const starts = [];
  let length = 0;
  const put = (part) => {
    const bytes = typeof part === 'string' ? new TextEncoder().encode(part) : part;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (head, stream) => {
    starts.push(length);
    put(`${starts.length} 0 obj\n${head}\n`);
    if (stream) {
      put('stream\n');
      put(stream);
      put('\nendstream\n');
    }
    put('endobj\n');
  };

  put('%PDF-1.4\n%');
  put(new Uint8Array([0xE2, 0xE3, 0xCF, 0xD3, 10])); // 글자만 든 파일이 아니라는 표시
  const page = i => 3 + i * 3; // 쪽마다 쪽, 그리는 법, 그림 셋씩 쓴다
  const draw = `q ${W} 0 0 ${H} 0 0 cm /I Do Q`;
  object(`<</Type/Catalog/Pages 2 0 R${single ? '/ViewerPreferences<</Duplex/Simplex>>' : ''}>>`);
  object(`<</Type/Pages/Count ${jpgs.length}/Kids[${jpgs.map((_, i) => `${page(i)} 0 R`).join(' ')}]>>`);
  jpgs.forEach((jpg, i) => {
    const notes = links[i]?.length ? `/Annots[${links[i].map(open).join('')}]` : '';
    object(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I ${page(i) + 2} 0 R>>>>/Contents ${page(i) + 1} 0 R${notes}>>`);
    object(`<</Length ${draw.length}>>`, draw);
    const [space, filter, bytes] = isFlat(jpg) ? [palette, 'FlateDecode', jpg.flat] : ['/DeviceRGB', 'DCTDecode', jpg];
    object(`<</Type/XObject/Subtype/Image/Width ${width}/Height ${height}/ColorSpace${space}/BitsPerComponent 8/Filter/${filter}/Length ${bytes.length}>>`, bytes);
  });
  const table = length;
  put(`xref\n0 ${starts.length + 1}\n0000000000 65535 f \n${starts.map(at => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}`);
  put(`trailer\n<</Size ${starts.length + 1}/Root 1 0 R>>\nstartxref\n${table}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

// 캔버스를 그림 파일의 바이트로 바꾼다. toBlob 은 크롬이 한가할 때까지 그림마다 1초씩 미뤄서 쓰지 않는다
function encode(canvas, type, quality) {
  const url = canvas.toDataURL(type, quality);
  if (!url.startsWith(`data:${type}`)) { // 메모리가 모자라면 빈 것이 나온다
    throw new Error('그림을 만들지 못했습니다');
  }
  return Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), c => c.charCodeAt(0));
}

// 화면이 한 번 그려질 때까지 기다린다. 그림을 만드는 동안 화면이 멈춘 듯 보이지 않게, 쪽마다 쉰다
const painted = () => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve)));

// plan(붓) 은 쪽마다 그리는 함수의 목록을 돌려준다. 사진이 든 쪽은 그릴 때 사진을 열고, 다 그렸다는 약속을 준다. onPage(그림, 쪽, 모두 몇 쪽) 은 한 쪽을 그릴 때마다 부른다
// 아이폰은 캔버스 메모리가 작아서, 캔버스 하나로 한 쪽씩 그리고 파일로 바꾼다
// small: 사진이 없는 서류라서 PDF 를 작게 담을지, png: 그림 파일도 만들지, single: 쪽마다 다른 사람 것이라서 양면으로 뽑으면 안 되는지
// each() 는 쪽마다 PDF 하나씩으로 나눈 것. each([[0, 1], [2]]) 처럼 어느 쪽들을 한 파일에 담을지 적을 수도 있다
export async function print(plan, onPage, sheet = A4, { small = false, png: pictures = true, single = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(WIDTH * sheet.w / A4.w);
  canvas.height = Math.round(canvas.width * sheet.h / sheet.w);
  const size = [canvas.width, canvas.height];
  const ctx = canvas.getContext('2d', { alpha: false, ...(small ? { willReadFrequently: true } : {}) });
  await painted();
  const brush = paper(ctx, canvas.width, sheet);
  const pages = plan(brush);
  const pngs = [];
  const jpgs = [];
  const links = [];
  for (const draw of pages) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, ...size);
    await draw(); // 사진을 여는 쪽도 있다
    links.push(brush.links.splice(0));
    const png = pictures ? new Blob([encode(canvas, 'image/png')], { type: 'image/png' }) : null;
    png && pngs.push(png);
    onPage?.(png, jpgs.length + 1, pages.length);
    await painted();
    jpgs.push((small && await flat(ctx.getImageData(0, 0, ...size).data)) || encode(canvas, 'image/jpeg', 0.92));
    await painted();
  }
  canvas.width = canvas.height = 0;
  return { pngs, pdf: pdf(jpgs, size, sheet, links, single), each: (some = jpgs.map((_, i) => [i])) => some.map(list => pdf(list.map(i => jpgs[i]), size, sheet, list.map(i => links[i]))) };
}
