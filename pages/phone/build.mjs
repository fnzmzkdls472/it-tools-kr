// 휴대폰 서류의 자바스크립트를 하나로 묶어 쪽을 만든다.
// 혼자 돌리면(node pages/phone/build.mjs <폴더>) 그 폴더에 시험용 쪽을 만든다.
import { cp, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { statement } from './statement.mjs';

// esbuild 는 vite 안에 든 것을 쓴다
const require = createRequire(import.meta.url);
const esbuild = createRequire(require.resolve('vite'))('esbuild');
const here = name => fileURLToPath(new URL(name, import.meta.url));

// 자바스크립트나 CSS 를 HTML 안에 넣을 수 있게 하나로 묶고 줄인다
export async function bundle(file) {
  const { outputFiles } = await esbuild.build({
    entryPoints: [here(file)],
    bundle: true,
    minify: true,
    write: false,
    format: 'iife',
    target: ['ios15', 'chrome100'],
    charset: 'utf8',
    external: ['/s/*'],
  });
  return outputFiles[0].text.trim().replace(/<\/(script|style)/gi, '<\\/$1');
}

// 쪽 하나씩. pages/phones.mjs 가 부른다
export async function statementPage() {
  return statement({ script: await bundle('statement/app.js'), css: await bundle('phone.css') });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [,, out] = process.argv;
  if (!out) {
    throw new Error('쪽을 만들 폴더를 적으세요: node pages/phone/build.mjs <폴더>');
  }
  const html = await statementPage();
  // 명세서 화면의 주소(/sheet)로 바로 들어와도 같은 쪽이 열린다
  for (const name of ['phone/monthly-statement.html', 'phone/monthly-statement/sheet.html']) {
    await mkdir(dirname(join(out, name)), { recursive: true });
    await writeFile(join(out, name), html);
    process.stdout.write(`${name} ${Math.round(html.length / 1024)}KB\n`);
  }
  await cp(here('../assets'), join(out, 's'), { recursive: true });
  for (const icon of ['favicon.ico', 'apple-touch-icon.png']) {
    await cp(here(`../../public/${icon}`), join(out, icon));
  }
}
