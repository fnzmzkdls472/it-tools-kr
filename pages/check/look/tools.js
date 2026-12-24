// 틀린 곳을 찾는 것들이 함께 쓰는 연장
import { ERROR, NUMBER, TEXT, from } from '../book.js';
import { cell, letters, show } from '../formula.js';
import { onlyPlace, tracer } from '../trace.js';
import { evaluator } from '../value.js';

const DAY = 864e5;
export const comma = n => Number(n.toPrecision(12)).toLocaleString('en-US', { maximumFractionDigits: 6 });
export const dateOf = n => new Date(Math.round((n - 25569) * DAY)).toISOString().slice(0, 10);

const TOTAL = /^(?:.{0,10}(?:합\s*계|소\s*계|총\s*계|누\s*계|총\s*액|평\s*균)|총?\s*계|.{0,10}\b(?:sub)?total|sum|average)\s*(?:금액)?\s*[:：]?$/i;

export function toolbox(book) {
  const trace = tracer(book);
  const evaluate = evaluator(book, trace);

  const isDate = (s, i) => Boolean(book.styles.list[s.style[i]]?.date);
  const typed = (s, i) => s.kind[i] === NUMBER && s.formula[i] < 0; // 사람이 적은 숫자
  // 다른 파일은 저장된 번호([1]단가!B2) 대신 엑셀 화면처럼 파일 이름으로 보인다('[단가표.xlsx]단가'!B2). 따옴표 안의 글은 그대로 둔다
  const files = text => !book.links.length
    ? text
    : text.replace(/"(?:[^"]|"")*"|'\[(\d+)\]((?:[^']|'')*)'!|\[(\d+)\]([^\s!'"(),]*)!/g, (all, a, quoted, b, plain) => {
      const file = book.links[(a ?? b) - 1]?.file.split(/[/\\]/).pop().replace(/'/g, '\'\'');
      const sheet = quoted ?? plain;
      return file ? sheet ? `'[${file}]${sheet}'!` : `'${file}'!` : all;
    });
  const formulaOf = (s, i) => s.formula[i] < 0 ? '' : files(show(book.formulas[s.formula[i]], s.row[i], s.col[i]));

  // 화면에 보일 값. 길면 줄인다
  const shown = (s, i) => {
    const v = s.value[i];
    if (s.kind[i] === NUMBER) {
      return isDate(s, i) && v > 0 && v < 2958466 ? dateOf(v) : comma(v);
    }
    const text = String(v);
    return text.length > 40 ? `${text.slice(0, 39)}…` : text;
  };
  // 결과에 담을 칸 하나
  const spot = (sheet, i, more = {}) => {
    const s = book.sheets[sheet];
    return { sheet, row: s.row[i], col: s.col[i], at: cell(s.row[i], s.col[i]), shown: shown(s, i), formula: formulaOf(s, i), ...more };
  };

  // 줄 하나의 모양: 어느 열에 무엇(숫자, 글자, 식)이 있는지
  const rows = book.sheets.map(() => undefined);
  const rowOf = (sheet, row) => {
    const s = book.sheets[sheet];
    if (!rows[sheet]) {
      rows[sheet] = new Map();
      s.row.forEach((r, i) => rows[sheet].has(r) ? undefined : rows[sheet].set(r, i));
    }
    const list = [];
    for (let i = rows[sheet].get(row) ?? s.row.length; i < s.row.length && s.row[i] === row; i++) {
      list.push(i);
    }
    return list;
  };
  const shapeOf = (sheet, row) => {
    const s = book.sheets[sheet];
    return new Map(rowOf(sheet, row).slice(0, 60).filter(i => s.value[i] !== '' || s.formula[i] >= 0).map(i => [s.col[i], s.formula[i] >= 0 ? 'f' : isDate(s, i) ? 'd' : s.kind[i]]));
  };
  // 두 줄이 얼마나 닮았는지(0~1). 표의 줄은 서로 닮고, 머리글이나 합계 줄은 닮지 않는다. but 열은 빼고 본다
  const alike = (sheet, a, b, but = 0) => {
    const [x, y] = [shapeOf(sheet, a), shapeOf(sheet, b)];
    const all = new Set([...x.keys(), ...y.keys()].filter(c => c !== but));
    return all.size ? Array.from(all).filter(c => x.get(c) === y.get(c)).length / all.size : 0;
  };
  const isTotal = (sheet, row) => {
    const s = book.sheets[sheet];
    return rowOf(sheet, row).some(i => s.kind[i] === TEXT && TOTAL.test(s.value[i].trim()));
  };
  // 머리글 줄인지: 거의 글자이고, 바로 아랫줄과 모양이 다르다
  const isHead = (sheet, row) => {
    const s = book.sheets[sheet];
    const list = rowOf(sheet, row);
    const texts = list.filter(i => s.kind[i] === TEXT && s.formula[i] < 0).length;
    return list.length > 0 && texts >= list.length * 0.7 && alike(sheet, row, row + 1) < 0.7;
  };

  // 식을 하나씩 부른다: fn(시트 번호, 칸, 식)
  const formulas = async (rest, fn) => {
    let n = 0;
    for (const [sheet, s] of book.sheets.entries()) {
      for (let i = 0; i < s.row.length; i++) {
        if (s.formula[i] >= 0) {
          n += 1;
          if (n % 3000 === 0) {
            await rest();
          }
          fn(sheet, i, book.formulas[s.formula[i]], s);
        }
      }
    }
  };
  const only = (sheet, i, parts) => onlyPlace(trace, sheet, book.sheets[sheet].row[i], book.sheets[sheet].col[i], parts);
  const uses = (sheet, i, parts) => trace.uses(sheet, book.sheets[sheet].row[i], book.sheets[sheet].col[i], parts);
  const value = (sheet, i, parts) => evaluate(sheet, book.sheets[sheet].row[i], book.sheets[sheet].col[i], { parts });

  // 그 열에서 row 바로 아래(또는 위) 칸. 비었으면 -1
  const at = (sheet, row, col) => {
    const s = book.sheets[sheet];
    const list = s.cols.get(col) ?? [];
    const i = list[from(s, list, row)];
    return i !== undefined && s.row[i] === row ? i : -1;
  };
  const isError = (s, i) => s.kind[i] === ERROR;

  // 고친 식을 적는다. swaps 는 조각 → 대신 넣을 조각(들), 글자로 주면 그대로 적는다. 배열 수식은 손대지 않는다
  const rewrite = (sheet, i, swaps = [], before = '', after = '') => {
    const s = book.sheets[sheet];
    const { parts, was } = book.formulas[s.formula[i]];
    const map = new Map(swaps);
    const some = parts.flatMap(x => map.has(x) ? map.get(x) : x).map(x => typeof x === 'string' ? { kind: 'sign', text: x } : x);
    return was ? undefined : files(`=${before}${show({ parts: some }, s.row[i], s.col[i]).slice(1)}${after}`);
  };
  // 그 칸에서 조각이 보이는 대로의 글자. 'A7', '단가표!$A$2:$B$11'
  const words = (sheet, i, parts) => files(show({ parts }, book.sheets[sheet].row[i], book.sheets[sheet].col[i]).slice(1).trim());

  return { book, trace, evaluate, value, isDate, isError, typed, formulaOf, shown, spot, rowOf, alike, isTotal, isHead, formulas, only, uses, at, rewrite, words };
}

// 시트 이름을 붙인 주소. 엑셀의 이름 상자에 붙여 넣으면 그 칸으로 간다. 칸 주소처럼 생긴 이름(A1, R1C1)은 따옴표로 감싼다
export const address = (name, row, col) => `${/^[A-Za-z_가-힣][\w가-힣]*$/.test(name) && !/^(?:[A-Z]{1,3}\d+|R\d*(?:C\d*)?|C\d*)$/i.test(name) ? name : `'${name.replace(/'/g, '\'\'')}'`}!${letters(col)}${row}`;
