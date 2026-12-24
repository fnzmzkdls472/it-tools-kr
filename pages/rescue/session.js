// 파일 하나를 받아 무엇인지 보고, 살릴 수 있는 것을 살린다. 화면과 떨어진 작업자(worker)에서 돈다
import { Shut, openBook } from '../check/book.js';
import { pack } from '../mask/pack.js';
import { bare, valueOf } from './columns.js';
import { write } from './grid.js';
import { endOf, isHalf, kindOf } from './kind.js';
import { toKorean } from './letters.js';
import { mend } from './mend.js';
import { salvage } from './salvage.js';
import { sheetsOf } from './sheets.js';
import { survey, wide } from './table.js';
import { peek, spoiled } from './view.js';

const SHOWN = 40; // 화면에 보일 줄
const MARK = '\uFEFF'; // 엑셀에게 UTF-8 이라고 알려 주는 표시
const RIGHT = { docx: 'docx', pptx: 'pptx', ods: 'ods', hwpx: 'hwpx', numbers: 'numbers', xlsb: 'xlsb', zip: 'zip', pdf: 'pdf' };

function join(list) {
  const all = new Uint8Array(list.reduce((n, x) => n + x.length, 0));
  list.reduce((at, x) => {
    all.set(x, at);
    return at + x.length;
  }, 0);
  return all;
}
const stem = name => name.replace(/\.[a-z0-9]{1,10}$/i, '') || '파일';

// ---- 엑셀 파일(zip 묶음)
async function book(bytes, name, base, { tell, rest }) {
  const job = await mend(bytes, { rest });
  const { report } = job;
  const made = await job.build();
  const lost = Object.keys(report.lost).length + report.gone.length + made.words + (made.styles ? 1 : 0);
  const fine = report.listed && !report.from && report.lists && report.book && !report.hurt && !report.unsure.length && !lost && !made.touched && made.sheets.every(x => x.same);
  const whole = join(await pack(made.files, made.changed));
  const ext = made.macro ? 'xlsm' : 'xlsx';
  const again = await openBook(whole, { tell, rest });
  const sheets = made.sheets.map((one) => {
    const now = again.sheets.find(x => x.name === one.name);
    const filled = now ? now.value.length : 0;
    return { name: one.name, state: now?.state ?? 'visible', filled, formulas: now ? now.formula.reduce((n, f) => n + (f >= 0 ? 1 : 0), 0) : 0, rows: now?.lastRow ?? 0, frozen: one.frozen ?? 0, raw: one.raw ?? 0, dropped: one.dropped ?? 0, wrong: one.wrong ?? 0, told: one.told ?? {}, hurt: one.hurt || !one.good, ended: one.ended, view: now && peek({ ...now, last: now.lastRow }, again.styles.list) };
  });
  return {
    info: {
      ...base,
      is: 'book',
      right: base.ext && base.ext !== ext && !(base.ext === 'xltx' || base.ext === 'xltm') ? ext : '',
      fine,
      short: !report.listed && !report.from, // 끝이 잘려 차례표가 없는 파일
      sheets,
      report,
      words: made.words,
      word: made.word,
      styles: made.styles,
      long: made.long,
      macro: Boolean(made.macro),
      empty: sheets.every(x => !x.filled),
    },
    async make({ as }) {
      if (as === 'whole') {
        return { name: `${stem(name)} (고침).${ext}`, parts: [whole] };
      }
      const one = await job.build(true);
      return one && { name: `${stem(name)} (값만).xlsx`, parts: await pack(one.files, one.changed), raw: one.sheets.reduce((n, x) => n + x.raw, 0) };
    },
  };
}

// ---- 줄과 칸으로 된 글
function tableInfo(source) {
  const found = survey(source.each, { sign: source.sign });
  const [view, joined, spoilt] = [[], { count: 0, unsure: 0, lines: [] }, new Map()];
  source.each((cells, i) => {
    const fixed = found.fix(cells);
    if (fixed) {
      joined.count += 1;
      joined.unsure += fixed.sure ? 0 : 1;
      joined.lines.length < 5 && joined.lines.push(i + 1);
    }
    const now = fixed?.cells ?? cells;
    if (view.length < SHOWN) {
      view.push(now.slice(0, found.size));
    }
    if (i > found.head && spoilt.size < found.size) { // 엑셀에서 그냥 열면 바뀌는 것을 열마다 하나씩
      found.columns.forEach(({ why }, k) => {
        if (why && !spoilt.has(k) && typeof now[k] === 'string') {
          const bad = spoiled(now[k]);
          bad !== undefined && spoilt.set(k, { name: found.columns[k].name, from: now[k].trim(), to: bad });
        }
      });
    }
  });
  const { count, head, size, columns } = found;
  return { found, told: { name: source.name, count, head, size, columns: columns.map(({ name, type, why, form, forms, filled, wide }) => ({ name, type, why, form, forms, filled, wide })), view, joined, spoilt: Array.from(spoilt.values()), sign: source.sign } };
}

async function table(bytes, name, base, { is, letters }) {
  const open = code => sheetsOf(bytes, is, { name: stem(name), code });
  let { sheets, title = '', words = '', about: told, cut } = open(letters);
  if (!sheets.length || is === 'json') {
    return { info: { ...base, is: 'shut', why: is === 'html' || is === 'mht' ? 'page' : is === 'json' ? 'json' : 'blank', title, words: words.slice(0, 300) } };
  }
  let made = sheets.map(tableInfo);
  const info = () => ({ ...base, is: 'table', from: is, letters: told, cut: cut ?? made.some(x => x.found.cut), tables: made.map(x => x.told) });
  // 고른 열의 종류대로 바꾼다. types: 시트마다 열의 종류
  const setup = types => sheets.map((source, k) => {
    const { found } = made[k];
    const columns = found.columns.map((x, i) => {
      const type = types?.[k]?.[i] ?? x.type;
      return { type, wide: x.wide, form: type === x.type ? x.form : x.forms[type] ?? '' };
    });
    const { head, size } = found;
    let row = -1;
    return {
      source,
      columns,
      head,
      count: found.count,
      turn: (cells) => {
        row += 1;
        const now = found.fix(cells)?.cells ?? cells;
        return now.slice(0, Math.min(wide(now), size)).map((text, i) => typeof text !== 'string' ? text : row <= head ? bare(text) : valueOf(text.trim() || text, columns[i].type));
      },
    };
  });
  return {
    info: info(),
    async make({ as, types, letters: want }, rest) {
      if (as === 'look') { // 한글 저장 방식을 바꾸어 다시 읽는다
        ({ sheets, about: told, cut } = open(want || undefined));
        made = sheets.map(tableInfo);
        return info();
      }
      const list = setup(types);
      if (as === 'xlsx') {
        const parts = await write(list.map(({ source, columns, head, count, turn }, k) => ({ name: source.name, columns, head, count, merges: source.merges, title: head < 0 ? undefined : made[k].told.view[head]?.map(x => String(x ?? '')), batches: source.batches(turn, rest) })));
        return { name: `${stem(name)}.xlsx`, parts };
      }
      // 쉼표로 나눈 글로. 엑셀에서 두 번 눌러 열어도 한글이 깨지지 않는다
      const [one] = list;
      const [parts, coder] = [[], new TextEncoder()];
      let lost = 0;
      as === 'csv' && parts.push(coder.encode(MARK));
      for await (const rows of one.source.batches(cells => (found => found?.cells ?? cells)(made[0].found.fix(cells)), rest)) {
        const text = rows.map(cells => `${cells.map(x => /[",\n\r]/.test(x) ? `"${String(x).replaceAll('"', '""')}"` : x).join(',')}\r\n`).join('');
        const old = as === 'csv' ? { bytes: coder.encode(text), lost: 0 } : toKorean(text);
        parts.push(old.bytes);
        lost += old.lost;
      }
      return { name: `${stem(name)}${as === 'csv' ? ' (한글 고침)' : ' (옛 방식)'}.csv`, parts, lost };
    },
  };
}

const TABLES = ['text', 'html', 'xml', 'mht', 'json'];
export async function session(bytes, { name = '', tell = () => {}, rest = async () => {} } = {}) {
  const kind = kindOf(bytes, name);
  const base = { size: bytes.length, ext: endOf(name), half: isHalf(name) };
  const no = (why, more) => ({ info: { ...base, is: 'shut', why, ...more }, make: async () => undefined });
  if (kind.is === 'zip') {
    try {
      return await book(bytes, name, base, { tell, rest });
    }
    catch (error) {
      if (!(error instanceof Shut)) {
        throw error;
      }
      const why = error.message;
      const right = RIGHT[why] && RIGHT[why] !== base.ext ? RIGHT[why] : '';
      return no(why, { right, names: error.names ?? (why === 'zip' ? Array.from(salvage(bytes).pieces.values(), x => x.name).slice(0, 8) : []) });
    }
  }
  if (TABLES.includes(kind.is)) {
    const one = await table(bytes, name, base, { is: kind.is });
    return { info: one.info, make: plan => one.make ? one.make(plan, rest) : Promise.resolve(undefined) };
  }
  return no(kind.is, { right: kind.ext && kind.ext !== base.ext && !(kind.is === 'password' && /^xls[xmb]?$/.test(base.ext)) ? kind.ext : '' });
}
