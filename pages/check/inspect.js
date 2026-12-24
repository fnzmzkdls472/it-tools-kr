// 파일을 읽고 모든 검사를 차례로 돌린다. 결과는 찾은 것들의 목록이고, 말은 words.js 가 붙인다
import { openBook } from './book.js';
import { join } from './join.js';
import { errors } from './look/errors.js';
import { heavy } from './look/heavy.js';
import { links } from './look/links.js';
import { lookup } from './look/lookup.js';
import { loops } from './look/loops.js';
import { odd } from './look/odd.js';
import { send } from './look/send.js';
import { sums } from './look/sums.js';
import { texts } from './look/texts.js';
import { toolbox } from './look/tools.js';

const LOOKS = [loops, errors, sums, odd, lookup, texts, links, heavy, send]; // texts 는 sums 뒤에, errors 는 loops 뒤에 와야 한다

// 같은 무게면 숫자가 크게 달라지는 것부터 보인다. 여기에 없는 것은 검사한 차례대로 뒤에 온다
const FIRST = ['loop', 'error', 'short', 'twice', 'text', 'astext', 'typed', 'missing', 'slides', 'near', 'askew', 'spelling', 'manual'];
const place = ({ id }) => FIRST.includes(id) ? FIRST.indexOf(id) : FIRST.length;

// tell(몇 번째, 모두 몇, 시트 이름). rest() 는 화면에 쉴 틈을 준다
export async function inspect(bytes, { tell = () => {}, rest = async () => {} } = {}) {
  const book = await openBook(bytes, { tell, rest });
  const tools = toolbox(book);
  const found = [];
  for (const look of LOOKS) {
    await rest();
    found.push(...await look(tools, rest));
  }
  const cells = book.sheets.reduce((n, s) => n + s.row.length, 0);
  const formulas = book.sheets.reduce((n, s) => n + s.formula.filter(x => x >= 0).length, 0);
  return {
    found: join(found).sort((a, b) => b.rank - a.rank || place(a) - place(b)),
    sheets: book.sheets.map(s => s.name),
    cells,
    formulas,
    size: book.size,
    waiting: book.stale || book.sheets.some(s => s.waiting > 0), // 엑셀이 아직 셈하지 않은 파일
  };
}
