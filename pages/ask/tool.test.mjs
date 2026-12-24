// @vitest-environment node
// 넘겨받은 신청을 읽는 연장(scripts/ask.mjs get). 손님 이름이 그대로 든 엑셀은 받아 두지도, 이름을 찍지도 않는지 본다
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { make } from '../check/make.mjs';
import { cover } from '../mask/try.mjs';

const TOOL = fileURLToPath(new URL('../../scripts/ask.mjs', import.meta.url));
const run = promisify(execFile);
const BARE = make({ 명단: { rows: [['이름', '전화번호'], ['홍길동', '010-1234-5678'], ['김예시', '010-2345-6789'], ['이견본', '010-3456-7890']] } });
const FORM = make({ 견적서: { rows: [['상호', '두리상사'], ['품목', '수량'], ['연필', 3]] } });
const tags = ['gaaaaaaaaaaa', 'gbbbbbbbbbbb', 'gcccccccccccc'];
let server, files, dir;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ask-'));
  const masked = (await cover(BARE)).bytes;
  files = [['홍길동 외 명단.xlsx', BARE], ['명단 가림.xlsx', masked], ['견적서.xlsx', FORM]].map(([name, bytes], i) => ({ tag: tags[i], name, bytes }));
  const says = [{ at: '2026-12-24', by: 'guest', say: '봐 주세요', files: files.map(({ tag, name }) => ({ tag, name })) }];
  server = createServer(({ url }, answer) => {
    const file = files.find(({ tag }) => url.endsWith(tag));
    answer.setHeader('content-type', file ? 'application/octet-stream' : 'application/json');
    answer.end(file ? file.bytes : JSON.stringify({ number: '1224-ABCD', want: 'excel', contact: { to: '010-****-0000' }, agreed: { text: '2026-12-23', at: '' }, open: { seen: tags, hidden: [tags[1]] }, says }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
});
afterEach(async () => {
  server.close();
  await rm(dir, { recursive: true });
});
const get = (...more) => run('node', ['--no-warnings', TOOL, 'get', '1224-ABCD', ...more], { env: { PATH: process.env.PATH, ASK_PASS: 'x', ASK_BASE: `http://127.0.0.1:${server.address().port}`, ASK_DIR: dir } });

describe('넘겨받은 신청 읽기', () => {
  it('가리지 않은 명단은 저장하지 않고, 무엇이 있는지만 알린다', async () => {
    const { stdout } = await get();
    expect(stdout).toContain(`${tags[0]}.xlsx: 가리지 않은 것 같아서 저장하지 않았다(이름, 전화번호).`);
    expect(stdout).not.toMatch(/홍길동|김예시|010-[1-9]/);
    expect((await readdir(join(dir, '1224-ABCD'))).sort()).toEqual(['ask.json', `${tags[1]}.xlsx`, `${tags[2]}.xlsx`]);
    expect(stdout).toContain(`명단 가림.xlsx → ${tags[1]}.xlsx`);
    expect(await readFile(join(dir, '1224-ABCD', 'ask.json'), 'utf-8')).not.toContain('홍길동');
  });

  it('손님 것이 아니라고 하시면 그대로 받을 수 있다', async () => {
    await get('--as-is');
    expect(await readFile(join(dir, '1224-ABCD', `${tags[0]}.xlsx`))).toHaveLength(BARE.length);
  });
});
