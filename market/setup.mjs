// 판매 글을 올릴 컴퓨터에서 한 번 돌린다. 이 파일이 있는 폴더에 kmong.mjs 를, 그 아래 files 에 판매 글과 그림과 파는 파일을 받아 둔다.
//   node setup.mjs <커밋> <파일을 푸는 열쇠>
// 저장소는 누구나 볼 수 있어서 파는 파일은 잠가 두었다(pages/shelf/seal.js 와 같은 방법).
// 2026-12-30 크몽에 낸 뒤 잠근 파일은 지웠다. 다시 쓰려면 <커밋>에 e2e9353f6971cd15bfeb08590b2093a28b4fd2c1 을 적는다.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const [, , commit, key] = process.argv;
const here = dirname(fileURLToPath(import.meta.url));
const base = `https://raw.githubusercontent.com/fnzmzkdls472/it-tools-kr/${commit}/market`;
const names = ['listing.md', '1-main.png', '2-attendance.png', '3-weekly.png', '4-ledger.png', '5-slip.png', '6-transfer.png', '7-sheets.png', '8-does.png', '9-not.png'];
const get = async path => {
  const answer = await fetch(`${base}/${path}`);
  if (!answer.ok) {
    throw new Error(`${path} ${answer.status}`);
  }
  return Buffer.from(await answer.arrayBuffer());
};

mkdirSync(join(here, 'files'), { recursive: true });
writeFileSync(join(here, 'kmong.mjs'), await get('kmong.mjs'));
for (const name of names) {
  writeFileSync(join(here, 'files', name), await get(`kmong-staff-pay/${name}`));
}
const locked = await get('kmong-staff-pay/file.bin');
const use = await crypto.subtle.importKey('raw', Buffer.from(key, 'base64'), 'AES-GCM', false, ['decrypt']);
const zip = Buffer.from(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: locked.subarray(4, 16) }, use, locked.subarray(16)));
writeFileSync(join(here, 'files', '직원알바급여_2027.zip'), zip);
process.stdout.write(`받음: ${names.length}개와 파는 파일 ${zip.length}바이트, sha256 ${createHash('sha256').update(zip).digest('hex').slice(0, 16)}\n`);
