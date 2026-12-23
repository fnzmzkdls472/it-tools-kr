// 새 신청을 알리는 Worker(pages/ask/bell-worker.js)를 파일 하나로 묶어 내놓는다: node scripts/bell.mjs > bell.js
import { createRequire } from 'node:module';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

// esbuild 는 vite 안에 든 것을 쓴다
const require = createRequire(import.meta.url);
const esbuild = createRequire(require.resolve('vite'))('esbuild');

const { outputFiles } = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../pages/ask/bell-worker.js', import.meta.url))],
  bundle: true,
  write: false,
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  external: ['cloudflare:email'],
});
process.stdout.write(outputFiles[0].text);
