// 다른 사람에게 보내기 전에 볼 것: 숨은 시트와 줄, 메모, 적힌 이름, 주민등록번호처럼 생긴 것
import { TEXT } from '../book.js';

// 월과 일이 맞는 것만 센다. 번호는 결과에 담지 않는다
const RESIDENT = /(?:^|\D)\d{2}(\d{2})(\d{2})\s*-\s*[1-8]\d{6}(?!\d)/;
const isResident = (text) => {
  const found = RESIDENT.exec(text);
  return Boolean(found) && Number(found[1]) > 0 && Number(found[1]) < 13 && Number(found[2]) > 0 && Number(found[2]) < 32;
};

export async function send({ book }, rest) {
  const residents = [];
  for (const [sheet, s] of book.sheets.entries()) {
    await rest();
    const cells = s.kind.reduce((n, kind, i) => n + (kind === TEXT && isResident(s.value[i]) ? 1 : 0), 0);
    cells && residents.push({ sheet, cells });
  }
  const more = {
    sheets: book.sheets.filter(s => s.state !== 'visible').map(s => ({ sheet: s.index, deep: s.state === 'veryHidden' })),
    rows: book.sheets.filter(s => s.hiddenRows.size || s.hiddenCols.length).map(s => ({ sheet: s.index, rows: s.hiddenRows.size, cols: s.hiddenCols.reduce((n, [a, b]) => n + Math.min(b, s.lastCol) - a + 1, 0) })).filter(x => x.rows || x.cols > 0),
    notes: book.sheets.filter(s => s.notes).map(s => ({ sheet: s.index, many: s.notes })),
    people: book.people,
    macros: book.macros,
    residents,
  };
  const count = more.sheets.length + more.rows.length + more.notes.length + more.people.length + residents.length + (more.macros ? 1 : 0);
  return count ? [{ id: 'send', rank: 0, count, places: [], ...more }] : [];
}
