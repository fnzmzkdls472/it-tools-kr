// 맞춤 양식을 넣거나 뺀다. 가지를 커밋 하나로 새로 만들어 올린다.
//   node scripts/forms-set.mjs add <번호.bin …> <언제까지, 예: 2028-01-31>   (여러 개를 한 번에 넣어도 된다)
//   node scripts/forms-set.mjs remove <번호>
//   node scripts/forms-set.mjs shop <파는 사람 정보.json>   (적을 것은 pages/config.mjs 의 BUSINESS 위에 있다)
//   node scripts/forms-set.mjs list
// 넣거나 뺀 뒤에는 main 에 빈 커밋을 하나 올려 사이트를 다시 만들어야 바뀐다.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import process from 'node:process';
import { REPO, getForms, pack } from './forms.mjs';

const BRANCH = 'forms';
const NOTE = process.env.FORMS_NOTE ?? ''; // 커밋 글 끝에 붙일 말
const [, , what, target, ...rest] = process.argv;
const until = rest.at(-1);
const files = [target, ...rest.slice(0, -1)];
const git = (folder, ...words) => execFileSync('git', ['-C', folder, ...words], { encoding: 'utf8' }).trim();
const say = text => process.stdout.write(`${text}\n`);

const old = execFileSync('git', ['ls-remote', REPO, `refs/heads/${BRANCH}`], { encoding: 'utf8' }).split('\t')[0];
const { folder, list } = old ? getForms(BRANCH) : { folder: mkdtempSync(join(tmpdir(), 'forms-')), list: {} };

if (what === 'add' && files.every(file => existsSync(file ?? '')) && /^\d{4}-\d\d-\d\d$/.test(until ?? '')) {
  for (const file of files) {
    const id = basename(file, '.bin');
    copyFileSync(file, join(folder, `${id}.bin`));
    list[id] = { until };
  }
}
else if (what === 'remove' && list[target]) {
  rmSync(join(folder, `${target}.bin`));
  delete list[target];
}
else if (what === 'shop' && existsSync(target ?? '')) {
  rmSync(join(folder, 'shop.json'), { force: true }); // 예전에는 그대로 읽히는 파일로 두었다
  writeFileSync(join(folder, 'shop.txt'), pack(JSON.parse(readFileSync(target, 'utf8'))));
}
else {
  Object.entries(list).forEach(([id, { until }]) => say(`${id} ${until}까지`));
  say(`모두 ${Object.keys(list).length}개`);
  process.exit(what === 'list' ? 0 : 1);
}

writeFileSync(join(folder, 'list.json'), `${JSON.stringify(list, null, 2)}\n`);
rmSync(join(folder, '.git'), { recursive: true, force: true });
git(folder, 'init', '--quiet', '--initial-branch', BRANCH);
git(folder, 'add', '--all');
git(folder, 'commit', '--quiet', '--message', `[CF-Pages-Skip] 맞춤 양식 ${Object.keys(list).length}개`, ...(NOTE ? ['--message', NOTE] : []));
// 그사이 다른 곳에서 바뀌었으면 덮어쓰지 않는다
git(folder, 'push', '--quiet', `--force-with-lease=refs/heads/${BRANCH}:${old}`, REPO, `${BRANCH}:refs/heads/${BRANCH}`);
rmSync(folder, { recursive: true });
say(`올렸습니다. 모두 ${Object.keys(list).length}개`);
