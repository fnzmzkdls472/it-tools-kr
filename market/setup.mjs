// 판매 글을 올릴 컴퓨터에서 한 번 돌린다. 이 파일이 있는 폴더에 kmong.mjs 를, 그 아래 files 에 판매 글과 그림과 파는 파일을 받아 둔다.
//   node setup.mjs <커밋> <폴더> <파일을 푸는 열쇠>
// 그림과 파는 파일의 이름은 그 폴더의 listing.md 에서 읽는다.
// 저장소는 누구나 볼 수 있어서 파는 파일은 잠가서 file.bin 으로 올리고(pages/shelf/seal.js 와 같은 방법), 크몽에 낸 뒤 지운다.
// 지운 것을 다시 쓰려면 <커밋>에 그것이 있던 때를 적는다. kmong-staff-pay 는 e2e9353f6971cd15bfeb08590b2093a28b4fd2c1
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const [, , commit, folder, key] = process.argv;
const here = dirname(fileURLToPath(import.meta.url));
const base = `https://raw.githubusercontent.com/fnzmzkdls472/it-tools-kr/${commit}/market`;
const get = async path => {
  const answer = await fetch(`${base}/${path}`);
  if (!answer.ok) {
    throw new Error(`${path} ${answer.status}`);
  }
  return Buffer.from(await answer.arrayBuffer());
};

const listing = await get(`${folder}/listing.md`);
const part = name => listing.toString('utf8').split(/^## /m).find(p => p.startsWith(name)) ?? '';
const pictures = [...part('그림').matchAll(/^\d+\. (\S+\.png)/gm)].map(m => m[1]);
const file = part('보내는 파일').match(/^(\S+\.zip)/m)[1];

mkdirSync(join(here, 'files'), { recursive: true });
writeFileSync(join(here, 'files', 'listing.md'), listing);
writeFileSync(join(here, 'kmong.mjs'), await get('kmong.mjs'));
for (const name of pictures) {
  writeFileSync(join(here, 'files', name), await get(`${folder}/${name}`));
}
const locked = await get(`${folder}/file.bin`);
const use = await crypto.subtle.importKey('raw', Buffer.from(key, 'base64url'), 'AES-GCM', false, ['decrypt']);
const zip = Buffer.from(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: locked.subarray(4, 16) }, use, locked.subarray(16)));
writeFileSync(join(here, 'files', file), zip);
process.stdout.write(`받음: 글, 그림 ${pictures.length}장, ${file} ${zip.length}바이트, sha256 ${createHash('sha256').update(zip).digest('hex').slice(0, 16)}\n`);
