// MAC 주소 조회(src/tools/mac-address-lookup)가 읽는 제조사 목록을 작게 만든다.
// 쓰는 법: npm pack oui-data 로 받아 푼 폴더를 준다. node scripts/vendors.mjs <폴더>
// 주소와 우편번호는 빼고 회사 이름과 나라만 남긴다. 원본보다 훨씬 작아서 휴대폰에서도 금방 받는다
import { readFile, writeFile } from 'node:fs/promises';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const place = fileURLToPath(new URL('../src/tools/mac-address-lookup/vendors.txt', import.meta.url));

// 영어 나라 이름을 한국어로. 목록은 CLDR 의 이름을 쓴다
function countries() {
  const [english, korean] = ['en', 'ko'].map(language => new Intl.DisplayNames([language], { type: 'region', fallback: 'none' }));
  const names = new Map([['Hong Kong SAR China', '홍콩'], ['Macao SAR China', '마카오'], ['Myanmar (Burma)', '미얀마']]);
  for (const a of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    for (const b of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      const name = english.of(a + b);
      if (name && !names.has(name)) {
        names.set(name, korean.of(a + b));
      }
    }
  }
  return names;
}

export function compact(list, { version, day }) {
  const known = countries();
  const used = [];
  const firms = new Map();
  for (const code of Object.keys(list).sort()) {
    const lines = list[code].split('\n');
    const country = known.get(lines.at(-1)) ?? '';
    if (country && !used.includes(country)) {
      used.push(country);
    }
    const key = `${lines[0].replace(/\s+/g, ' ').trim()}\t${country ? used.indexOf(country) : ''}`;
    firms.set(key, [...firms.get(key) ?? [], code]);
  }
  return [
    `${day}\toui-data ${version}`,
    used.join('\t'),
    ...[...firms].map(([key, codes]) => `${key}\t${codes.join(' ')}`),
    '',
  ].join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const folder = process.argv[2];
  const read = async name => JSON.parse(await readFile(`${folder}/${name}`, 'utf-8'));
  const { version } = await read('package.json');
  const text = compact(await read('index.json'), { version, day: new Date().toISOString().slice(0, 10) });
  await writeFile(place, text);
  process.stdout.write(`회사 ${text.split('\n').length - 3}곳, ${Math.round(text.length / 1024)}KB\n`);
}
