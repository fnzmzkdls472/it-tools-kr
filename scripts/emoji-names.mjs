// 이모지 도구(src/tools/emoji-picker)가 보여 줄 한국어 이름과 찾을 낱말을 만든다.
// 유니코드 협회의 CLDR 한국어 자료를 쓴다. 두 꾸러미를 npm pack 으로 받아 푼 폴더를 준다.
// node scripts/emoji-names.mjs <cldr-annotations-modern> <cldr-annotations-derived-modern>
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const [plain, derived] = process.argv.slice(2);
const list = createRequire(import.meta.url)('unicode-emoji-json');
const read = async (file, key) => JSON.parse(await readFile(file, 'utf-8'))[key].annotations;
const names = {
  ...await read(`${derived}/annotationsDerived/ko/annotations.json`, 'annotationsDerived'),
  ...await read(`${plain}/annotations/ko/annotations.json`, 'annotations'),
};

const lines = [];
const missing = [];
for (const emoji of Object.keys(list)) {
  const found = names[emoji] ?? names[emoji.replace(/\uFE0F/g, '')];
  const name = found?.tts?.[0];
  if (name) {
    const words = (found.default ?? []).filter(word => word !== name);
    lines.push([emoji, name, words.join(' ')].join('\t'));
  }
  else {
    missing.push(emoji);
  }
}
await writeFile(fileURLToPath(new URL('../src/tools/emoji-picker/names.txt', import.meta.url)), `${lines.join('\n')}\n`);
process.stdout.write(`이름을 찾은 것 ${lines.length}, 못 찾은 것 ${missing.length} ${missing.join(' ')}\n`);
