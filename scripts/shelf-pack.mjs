// 파는 파일을 잠근다. 잠근 파일(번호.bin)만 따로 둔 가지에 올린다. 원래 파일과 열쇠는 저장소에 넣지 않는다.
//   node scripts/shelf-pack.mjs <상품.json> <담을 폴더> [열쇠]
//   node scripts/forms-set.mjs add <담을 폴더>/*.bin 2099-12-31   (사신 분이 언제든 다시 받게 기한을 멀리 둔다)
// 상품.json: { name, files: [{ path, name, label, say }], steps: ['…'], changes: [['날', '고친 것']] }. path 는 상품.json 이 있는 곳에서 본 자리다.
// 고친 파일을 낼 때는 전에 쓴 열쇠를 함께 준다. 그러면 사신 분이 받으신 주소가 그대로 새 파일을 준다.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { newKey } from '../pages/phone/form/lock.js';
import { idOf, keyIn, linkOf, seal } from '../pages/shelf/seal.js';

const [, , from, to, given] = process.argv;
const key = given ?? newKey();
if (!from || !to || keyIn(`/get/${key}`) !== key) {
  throw new Error('node scripts/shelf-pack.mjs <상품.json> <담을 폴더> [열쇠 43글자]');
}
const { files, ...info } = JSON.parse(readFileSync(from, 'utf8'));
const loaded = files.map(({ path, ...file }) => ({ file, bytes: readFileSync(resolve(dirname(from), path)) }));
const first = { ...info, files: loaded.map(({ file, bytes }) => ({ ...file, size: bytes.length })) };

mkdirSync(to, { recursive: true });
for (const [n, bytes] of [new TextEncoder().encode(JSON.stringify(first)), ...loaded.map(x => x.bytes)].entries()) {
  writeFileSync(join(to, `${await idOf(key, n)}.bin`), await seal(bytes, key));
}
process.stdout.write(`${linkOf('https://too-liz.com', key)}\n`);
