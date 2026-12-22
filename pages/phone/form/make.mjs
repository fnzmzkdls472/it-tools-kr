// 정의 하나로 종이를 그림으로 뽑고, 잠가서 손님에게 줄 주소를 만든다. 쓰는 법은 definition.md 의 '뽑아 보기' 와 '잠가서 보내기'.
//   NODE_PATH=$(npm root -g) node pages/phone/form/make.mjs <정의.js> <그림을 둘 폴더> [--over 쓰던종이.png] [--lock <잠근 파일을 둘 폴더>] [--address <전에 준 주소>]
//   node pages/phone/form/make.mjs --lock <잠근 파일이 있는 폴더> --close <전에 준 주소>
/* global tool */
import { Buffer } from 'node:buffer';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { SITE } from '../../config.mjs';
import { unprinted } from './check-paper.js';
import { read } from './check.js';
import { clean } from './doc.js';
import { addressOf, lock, newId, newKey, readAddress, shut, unlock } from './lock.js';

const say = text => process.stdout.write(`${text}\n`);
function stop(text) {
  say(text);
  process.exit(1);
}
const { positionals: [file, out], values: options } = parseArgs({
  allowPositionals: true,
  options: { over: { type: 'string' }, lock: { type: 'string' }, address: { type: 'string' }, close: { type: 'string' } },
});

// 전에 준 주소로 번호와 열쇠를 알아내고, 그때 잠근 파일을 연다
async function given(address) {
  const { id, key } = URL.canParse(address) ? readAddress(address) : {};
  if (!id || !key) {
    stop('전에 손님에게 준 주소를 # 뒤까지 모두 적고 따옴표로 묶으세요.');
  }
  const path = join(options.lock ?? '', `${id}.bin`);
  try {
    const bytes = new Uint8Array(await readFile(path));
    return { id, key, path, bytes, def: await unlock(bytes, key) };
  }
  catch {
    return stop(`${path} 이 없거나 이 주소의 열쇠로 열리지 않습니다. 전에 잠근 파일이 있는 폴더를 --lock 에 적으세요. 없으면 ${SITE}/s/f/${id}.bin 을 받아 그 폴더에 넣습니다.`);
  }
}

if (options.close) {
  const { path, bytes } = await given(options.close);
  await writeFile(path, shut(bytes));
  say(`닫은 파일: ${path}\n사이트에서 지우지 말고, 이 파일로 덮어쓰세요. 다시 열려면 같은 정의를 --address 와 함께 다시 잠급니다.`);
  process.exit();
}
if (!out) {
  stop('정의 파일과 그림을 둘 폴더를 적으세요: node pages/phone/form/make.mjs <정의.js> <폴더>');
}

const def = (await import(pathToFileURL(resolve(file)))).default;
let form;
try {
  form = read(def);
}
catch ({ message }) {
  stop(message);
}
const before = options.address && await given(options.address);
if (before && def.v <= before.def.v && JSON.stringify(def) !== JSON.stringify(before.def)) {
  stop(`전에 준 양식과 다른데 v 가 ${def.v} 입니다. ${before.def.v + 1} 로 올리세요. 그대로 두면 이미 서명받은 서류의 글과 모양까지 바뀝니다.`);
}
const idle = unprinted(form);
idle.length && say(`종이에 나오지 않는 칸: ${idle.join(', ')}`);

// ---- 빈 종이, 예시로 채운 종이, 가장 길게 적은 종이
const example = clean(form, form.example);
const GREY = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAADAQMAAACOOjyFAAAAA1BMVEXJ0dleKA47AAAADklEQVR42mNgYGBgYAAAAAYAAW/q15wAAAAASUVORK5CYII='; // 사진 자리에 넣는 회색 그림
const LONG = {
  text: ({ max }) => '긴 글을 끝까지 적어 봅니다 '.repeat(max).slice(0, max).trim(),
  phone: () => '0505-0000-0000',
  bizno: () => '000-00-00000',
  serial: () => '2026-000123',
  number: () => 99.5,
  money: () => 9900000,
  date: () => '2026-12-31',
  time: () => '22:50',
  pick: ({ name, options: words }) => example[name] || words.reduce((a, b) => (b.length > a.length ? b : a)), // 고르는 말에 따라 종이가 달라져서 예시를 따른다
  many: ({ options: words }) => words,
  photo: ({ max }) => Array.from({ length: max }, () => GREY),
  sign: () => ({ w: 300, strokes: [[20, 60, 90, 20, 60, 110, 140, 60, 220, 90, 280, 30]], at: '2026-12-31T22:50' }),
  image: () => GREY,
  seal: () => '김예시',
};
function longest(fields) {
  return Object.fromEntries(fields.filter(field => !field.op).map((field) => {
    if (field.type === 'rows') {
      return [field.name, field.fixed?.map(line => ({ ...longest(field.cols), ...line })) ?? Array.from({ length: Math.min(field.max, 45) }, () => longest(field.cols))];
    }
    return [field.name, (LONG[field.type] ?? LONG.text)(field)];
  }));
}
// 다른 말을 골라야 보이는 칸까지 모두 보이게 한 정의. 꽉 찬 종이는 이것으로 그려야 그 칸에 긴 글이 들어가는지 알 수 있다
const open = fields => fields.map(field => ({ ...field, when: undefined, ...(field.cols && { cols: open(field.cols) }) }));
const whole = { ...def, me: open(def.me ?? []), ask: def.ask.map(group => ({ ...group, fields: open(group.fields) })) };
const ours = Object.fromEntries(form.me.map(({ name }) => [name, example[name]]));
const papers = { '빈 종이': clean(form, ours), '채운 종이': example, '꽉 찬 종이': longest(form.fields) };

// ---- 크로미움에서 화면과 똑같은 코드로 그린다. esbuild 는 vite 안에 든 것을 쓴다
const require = createRequire(import.meta.url);
const esbuild = createRequire(require.resolve('vite'))('esbuild');
const { outputFiles: [script] } = await esbuild.build({
  stdin: { contents: 'export { paint } from "./paint.js"; export { build } from "./form.js"; export { loadImage } from "./photo.js";', resolveDir: fileURLToPath(new URL('.', import.meta.url)) },
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'tool',
});
const { chromium } = require('playwright');

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: script.text });
  await mkdir(out, { recursive: true });
  const save = (name, uri) => writeFile(join(out, name), Buffer.from(uri.split(',')[1], 'base64'));

  let filled;
  for (const [name, values] of Object.entries(papers)) {
    const { pngs, pdf, tight } = await page.evaluate(async ([def, values]) => {
      const text = blob => new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(blob);
      });
      const tight = new Set();
      const { pngs, pdf } = await tool.paint(tool.build(def), values, { onTight: text => tight.add(text) });
      return { pngs: await Promise.all(pngs.map(text)), pdf: await text(pdf), tight: [...tight] };
    }, [name === '꽉 찬 종이' ? whole : def, values]);
    for (const [i, png] of pngs.entries()) {
      await save(`${name} ${i + 1}.png`, png);
    }
    await save(`${name}.pdf`, pdf);
    say(`${name}: ${pngs.length}장`);
    tight.length && say(`  칸에 다 들어가지 않는 글 ${tight.length}가지. 칸을 키우거나 max 를 줄이세요: ${tight.join(' / ')}`);
    filled = name === '채운 종이' ? pngs[0] : filled;
  }

  if (options.over) { // 쓰던 종이는 빨강, 새로 그린 종이는 파랑. 꼭 맞으면 검게 보인다
    const theirs = `data:image/png;base64,${await readFile(options.over, 'base64')}`;
    await save('겹친 그림.png', await page.evaluate(async (sources) => {
      const [under, over] = await Promise.all(sources.map(async ([src, color], i, all) => {
        const [img, { width, height }] = await Promise.all([tool.loadImage(src), tool.loadImage(all[1][0])]);
        const canvas = Object.assign(document.createElement('canvas'), { width, height });
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, width, height);
        return ctx;
      }));
      under.globalCompositeOperation = 'multiply';
      under.drawImage(over.canvas, 0, 0);
      return under.canvas.toDataURL();
    }, [[theirs, '#f00'], [filled, '#00f']]));
    say('겹친 그림: 빨강은 쓰던 종이, 파랑은 새로 그린 종이입니다. 꼭 맞은 곳은 검게 보입니다.');
  }
}
finally {
  await browser.close();
}

// ---- 잠그기. 양식을 고쳐 다시 줄 때는 전에 준 주소를 적어 같은 주소로 열리게 한다
if (options.lock) {
  const { id, key } = before || { id: newId(), key: newKey() };
  await mkdir(options.lock, { recursive: true });
  await writeFile(join(options.lock, `${id}.bin`), await lock(def, key));
  say(`잠근 파일: ${join(options.lock, `${id}.bin`)}\n손님에게 줄 주소(손님에게만 보내고 저장소에는 적지 않습니다):\n${addressOf(SITE, id, key)}`);
}
