// 옛 도구 쪽(src/)의 맨 아래에 나오는, 가게에서 쓰는 새 쪽들의 이름과 주소를 src/shop-links.json 에 적는다.
// 검색 로봇은 쪽에 있는 링크를 따라 넓혀 간다. 로봇이 자주 들르는 옛 도구에서 새 쪽을 만날 수 있어야 한다.
// 새 쪽을 만들면 다시 돌린다: node scripts/shop-links.mjs (빠뜨리면 pages/shop-links.test.mjs 가 알려 준다)
import { writeFile } from 'node:fs/promises';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CALCS } from '../pages/calcs.mjs';
import { FIX_LINKS, SELL_LINKS } from '../pages/excel-tools.mjs';
import { FILES } from '../pages/files.mjs';
import { guidePath } from '../pages/guide.mjs';
import { GUIDES } from '../pages/guides.mjs';
import { PHONES } from '../pages/phones.mjs';

export const place = fileURLToPath(new URL('../src/shop-links.json', import.meta.url));

export function shopLinks() {
  const named = list => list.map(({ path, name }) => [path, name]);
  return {
    groups: [
      { title: '휴대폰에서 만드는 서류', links: named(PHONES) },
      { title: '무료 엑셀', links: named(FILES) },
      { title: '쓰던 엑셀 파일 고치고 맞추기', links: [...FIX_LINKS, ['/excel/deposits', '통장 입금내역과 명단 맞춰 보기'], ...SELL_LINKS.filter(([path]) => path.startsWith('/excel/'))] },
      { title: '계산기와 빈 양식', links: [...named(CALCS), ['/forms', '인쇄할 빈 양식 모음']] },
    ],
    guides: GUIDES.map(g => [guidePath(g), g.title]),
  };
}

export const written = () => `${JSON.stringify(shopLinks(), null, 2)}\n`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await writeFile(place, written());
}
