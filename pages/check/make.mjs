// 시험에 쓸 작은 엑셀 파일을 만든다. 시험에서만 부른다
import { readFileSync, readdirSync } from 'node:fs';
import { zip } from '../phone/core/xlsx.js';
import { inspect } from './inspect.js';
import { words } from './words.js';

const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006/relationships';
const MARKS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = text => String(text).replace(/[&<>"]/g, x => MARKS[x]);
const letter = n => (n < 26 ? '' : letter(Math.floor(n / 26) - 1)) + String.fromCharCode(65 + n % 26);

// 칸 하나: 숫자, 글, 참거짓, 또는 { f: 식, v: 값, e: 오류, s: 모양 번호, vm }. null 은 비운 칸이다
function cell(at, one) {
  const { f, v, e, s, vm } = typeof one === 'object' ? one : { v: one };
  const kind = e ? 'e' : typeof v === 'string' ? (f ? 'str' : 'inlineStr') : typeof v === 'boolean' ? 'b' : '';
  const value = kind === 'inlineStr' ? `<is><t xml:space="preserve">${esc(v)}</t></is>` : e || v !== undefined ? `<v>${esc(e ?? (kind === 'b' ? Number(v) : v))}</v>` : '';
  return `<c r="${at}"${s ? ` s="${s}"` : ''}${kind ? ` t="${kind}"` : ''}${vm ? ` vm="${vm}"` : ''}>${f ? `<f>${esc(f)}</f>` : ''}${value}</c>`;
}

// 시트 하나: { rows: [[…], …], cells: { C5: … }, hidden: [숨긴 줄], head: 앞에 넣을 XML, foot: 뒤에 넣을 XML, state }
function sheet({ rows = [], cells = {}, hidden = [], head = '', foot = '' }) {
  const all = new Map();
  rows.forEach((row, r) => row.forEach((one, c) => one === null || one === undefined || all.set(`${letter(c)}${r + 1}`, one)));
  Object.entries(cells).forEach(([at, one]) => one === null ? all.delete(at) : all.set(at, one));
  const lines = new Map();
  all.forEach((one, at) => {
    const [, col, row] = /^([A-Z]+)(\d+)$/.exec(at);
    lines.set(Number(row), [...lines.get(Number(row)) ?? [], [col.length, col, cell(at, one)]]);
  });
  const body = Array.from(lines).sort(([a], [b]) => a - b).map(([row, list]) => `<row r="${row}"${hidden.includes(row) ? ' hidden="1"' : ''}>${list.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)).map(x => x[2]).join('')}</row>`).join('');
  return `<worksheet xmlns="${MAIN}" xmlns:r="${OFFICE}">${head}<sheetData>${body}</sheetData>${foot}</worksheet>`;
}

// 파일 하나. sheets: { 이름: 시트 }, styles: 숫자 모양들(1번부터), names: { 이름: 식 }, links: [다른 파일 이름], calc: calcPr 의 속성, more: [[이름, 글], …], near: [[종류, 주소], …], late: 날짜를 1904년부터 세는지
export function make(sheets, { styles = [], names = {}, links = [], calc = '', more = [], near = [], late = false } = {}) {
  const list = Object.entries(sheets);
  const relation = (id, type, target, outside) => `<Relationship Id="${id}" Type="${OFFICE}/${type}" Target="${esc(target)}"${outside ? ' TargetMode="External"' : ''}/>`;
  const relations = inside => `<Relationships xmlns="${PACKAGE}">${inside}</Relationships>`;
  const parts = zip([
    ['_rels/.rels', relations(relation('rId1', 'officeDocument', 'xl/workbook.xml'))],
    ['xl/workbook.xml', `<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}">${late ? '<workbookPr date1904="1"/>' : ''}<sheets>${list.map(([name, { state }], i) => `<sheet name="${esc(name)}" sheetId="${i + 1}"${state ? ` state="${state}"` : ''} r:id="s${i + 1}"/>`).join('')}</sheets>${links.length ? `<externalReferences>${links.map((_, i) => `<externalReference r:id="x${i + 1}"/>`).join('')}</externalReferences>` : ''}<definedNames>${Object.entries(names).map(([name, f]) => `<definedName name="${esc(name)}">${esc(f)}</definedName>`).join('')}</definedNames><calcPr ${calc}/></workbook>`],
    ['xl/_rels/workbook.xml.rels', relations([...list.map((_, i) => relation(`s${i + 1}`, 'worksheet', `worksheets/sheet${i + 1}.xml`)), relation('st', 'styles', 'styles.xml'), ...links.map((_, i) => relation(`x${i + 1}`, 'externalLink', `externalLinks/externalLink${i + 1}.xml`)), ...near.map(([type, target], i) => relation(`n${i}`, type, target))].join(''))],
    ['xl/styles.xml', `<styleSheet xmlns="${MAIN}"><numFmts>${styles.map((x, i) => `<numFmt numFmtId="${200 + i}" formatCode="${esc(x)}"/>`).join('')}</numFmts><cellXfs><xf numFmtId="0"/>${styles.map((_, i) => `<xf numFmtId="${200 + i}"/>`).join('')}</cellXfs></styleSheet>`],
    ...list.map(([, one], i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(one)]),
    ...links.flatMap((file, i) => [[`xl/externalLinks/externalLink${i + 1}.xml`, '<externalLink/>'], [`xl/externalLinks/_rels/externalLink${i + 1}.xml.rels`, relations(relation('rId1', 'externalLinkPath', encodeURIComponent(file), true))]]),
    ...more,
  ], new Date(2026, 11, 24));
  const bytes = new Uint8Array(parts.reduce((n, x) => n + x.length, 0));
  let at = 0;
  parts.forEach((x) => {
    bytes.set(x, at);
    at += x.length;
  });
  return bytes;
}

export const found = async (sheets, more) => (await inspect(make(sheets, more))).found;
// 화면에 보일 카드들. 볼 것(1 이상)만
export const cards = async (sheets, more) => words(await inspect(make(sheets, more)));

// 줄마다 같은 식을 넣은 표를 짧게 적는다: times(5, r => […]) 는 r 이 1부터 5까지
export const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i + 1));

// 우리가 나눠 주는 엑셀들: [이름, 여는 함수]. kind 는 sample(본보기가 든 것)이나 blank(빈 것)
const FILES = new URL('../assets/files/', import.meta.url);
export const open = name => new Uint8Array(readFileSync(new URL(name, FILES)));
export const own = kind => readdirSync(FILES).filter(name => name.endsWith(`-${kind}.xlsx`) && !name.startsWith('check')).map(name => [name, () => open(name)]);
