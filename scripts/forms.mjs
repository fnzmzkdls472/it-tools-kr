// 이력에 남으면 안 되는 것을 따로 둔 가지에서 가져온다.
// 파는 사람 정보(shop.txt)는 pages/config.mjs 가 읽는다. 맞춤 제작한 양식의 잠긴 파일(번호.bin)은 scripts/pages.mjs 가 마지막에 dist/s/f/ 에 놓는다.
// main 에 넣으면 기한이 끝나 지워도 이력에 남는다. 그래서 커밋이 언제나 하나뿐인 가지에 두고, 넣고 뺄 때마다 새로 만든다(scripts/forms-set.mjs).
// 가져오지 못하면 멈춘다. 빠진 채로 올리면 손님 화면에서 양식이 닫힌다.
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { deflateRawSync, inflateRawSync } from 'node:zlib';

export const REPO = process.env.FORMS_REPO ?? 'https://github.com/fnzmzkdls472/it-tools-kr.git';

export function getForms(branch) {
  const folder = mkdtempSync(join(tmpdir(), 'forms-'));
  execFileSync('git', ['clone', '--quiet', '--depth', '1', '--single-branch', '--branch', branch, REPO, folder], { stdio: ['ignore', 'ignore', 'inherit'] });
  return { folder, list: JSON.parse(readFileSync(join(folder, 'list.json'), 'utf8')) };
}

// 가지에는 이름과 번호가 바로 읽히지 않게 줄여서 둔다(shop.txt). 잠근 것은 아니다. 누구나 보는 저장소에서 이름으로 찾아지지 않게만 한다.
export const pack = shop => `${deflateRawSync(JSON.stringify(shop)).toString('base64')}\n`;
export const unpack = text => JSON.parse(inflateRawSync(Buffer.from(text, 'base64')).toString('utf8'));

// 파는 사람 정보. 한 번 가져온 것은 pages/shop.json 에 두고 다시 쓴다. 그 파일은 .gitignore 에 있어 올라가지 않는다.
// 가지의 것을 고쳤으면 pages/shop.json 을 지우고 다시 만든다. Cloudflare 는 만들 때마다 새로 가져온다.
const SHOP = new URL('../pages/shop.json', import.meta.url);

export function readShop(branch) {
  if (!existsSync(SHOP)) {
    const { folder } = getForms(branch);
    writeFileSync(SHOP, `${JSON.stringify(unpack(readFileSync(join(folder, 'shop.txt'), 'utf8')), null, 2)}\n`);
    rmSync(folder, { recursive: true });
  }
  return JSON.parse(readFileSync(SHOP, 'utf8'));
}

export function placeForms(branch, dist) {
  const { folder, list } = getForms(branch);
  const to = join(dist, 's/f');
  mkdirSync(to, { recursive: true });
  for (const id of Object.keys(list)) {
    const file = join(folder, `${id}.bin`);
    if (!/^[\w-]{16,}$/.test(id) || !statSync(file).size) {
      throw new Error(`맞춤 양식 파일이 잘못되었습니다: ${id}`);
    }
    copyFileSync(file, join(to, `${id}.bin`));
  }
  rmSync(folder, { recursive: true });
  const today = new Date().toISOString().slice(0, 10);
  const over = Object.entries(list).filter(([, { until }]) => until < today).map(([id]) => id);
  return { count: Object.keys(list).length, over };
}
