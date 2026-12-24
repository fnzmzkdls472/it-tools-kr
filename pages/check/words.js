// 찾은 것을 쉬운 말로 푼다. 결과는 모두 그냥 글이고, 화면(app.js)이 태그를 붙인다.
// 카드 하나: { id, rank, title, lines, swap: { at, from, to, fill }, places: [{ name, at, copy, text }], more, fix, link }
// 엑셀 메뉴 이름은 마이크로소프트 도움말(support.microsoft.com/ko-kr)에서 본 대로 적었다
import { josa } from '../phone/core/josa.js';
import { address, comma } from './look/tools.js';

const MOST = 200; // 칸 주소를 화면에 이만큼까지만 준다
const GROUPS = 10; // 오류가 시작된 까닭은 이만큼까지만 편다. 앞의 것을 고치고 다시 보면 된다
const q = text => `‘${text}’`;
const space = text => String(text).replace(/^[\s\u00A0]+|[\s\u00A0]+$|[\u00A0\u3000]| {2,}/g, s => '␣'.repeat(s.length));
const cut = (text, n = 24) => text.length > n ? `${text.slice(0, n - 1)}…` : text;
const WEB = '웹에서 따라온 띄어쓰기라서 Ctrl+H에 띄어쓰기를 쳐도 찾아지지 않습니다. 칸 안에서 그 띄어쓰기만 골라 복사해 ‘찾을 내용’에 붙여 넣으세요.';
const TO_NUMBER = [
  '칸을 고르고 데이터 > 텍스트 나누기를 누른 뒤 바로 마침을 누르세요. 한 번에 한 열씩 됩니다.',
  '칸 옆에 느낌표가 보이면 눌러서 ‘숫자로 변환’을 골라도 됩니다.',
];

// 오류가 시작된 까닭마다: [제목, 줄들, 고치는 법]
export const WHY = {
  typed: () => ['오류가 값으로 붙어 있습니다', ['식은 없고 오류 글자만 들어 있습니다. 오류가 난 칸을 값으로 붙여 넣으면 이렇게 됩니다.'], ['그 칸을 지우고 맞는 값을 적으세요.']],
  gone: () => ['식이 보던 칸이 지워졌습니다', ['식 안에 #REF! 라고 적힌 자리가 있습니다. 그 자리에 있던 줄이나 열, 시트를 지운 것입니다.'], ['방금 지웠다면 Ctrl+Z로 되돌리는 것이 가장 쉽습니다.', '아니면 #REF! 자리에 보아야 할 칸을 다시 넣으세요. 예전에 저장해 둔 파일이 있으면 그 칸의 식을 보고 맞추면 됩니다.']],
  blank: () => ['찾을 말이 비어 있습니다', ['아직 적지 않은 줄이라서 나온 오류입니다. 적으면 사라지지만, 합계가 이 칸을 보면 합계까지 오류가 됩니다.'], ['아래 식으로 바꾸면 빈 줄에서는 아무것도 보이지 않습니다.']],
  type: (p, t) => ['하나는 숫자, 하나는 글자라서 못 찾습니다', [`${p.text === 'table' ? `찾는 값은 숫자 ${p.want}인데, 표의 ${t(p.other)} 칸에는 글자로 적혀 있습니다` : `찾는 값은 글자로 적힌 ${p.want}인데, 표의 ${t(p.other)} 칸에는 숫자로 적혀 있습니다`}. 눈에는 같아도 엑셀은 다른 것으로 봅니다.`], ['한쪽에 맞춰 고치는 것이 가장 좋습니다. 글자로 적힌 쪽을 고르고 데이터 > 텍스트 나누기 > 마침을 누르면 숫자가 됩니다.', '고치기 어려우면 아래 식으로 바꾸세요.']],
  space: (p, t) => ['띄어쓰기가 달라서 못 찾습니다', [`여기에는 ${q(space(p.want))}, 표의 ${t(p.other)} 칸에는 ${josa(q(space(p.other.shown)), '이라고', '라고')} 적혀 있습니다. ␣ 는 눈에 안 보이는 띄어쓰기입니다.`], ['Ctrl+H(바꾸기)로 필요 없는 띄어쓰기를 지우세요.', ...p.web ? [WEB] : []]],
  alike: (p, t) => ['조금 다르게 적혀 있어서 못 찾습니다', [`여기에는 ${q(space(p.want))}, 표의 ${t(p.other)} 칸에는 ${josa(q(space(p.other.shown)), '이라고', '라고')} 적혀 있습니다.`], ['둘 가운데 하나로 똑같이 맞춰 적으세요.']],
  outside: (p, t, group) => {
    const wants = Array.from(new Set(group.places.map(x => q(cut(space(x.want))))));
    return ['찾는 말이 표 범위 밖에 있습니다', [
      `${wants.slice(0, 5).join(', ')}${wants.length > 5 ? ` 등 ${wants.length}가지` : ''} 항목이 표에 있기는 합니다(${t(p.other)}). 그런데 식은 ${p.part} 안에서만 찾습니다.`,
      group.wide?.users > 1 ? `같은 범위를 보는 칸이 모두 ${comma(group.wide.users)}곳입니다.` : '',
    ], [group.wide ? '첫 칸의 식을 고치고 끝까지 다시 채우면 모두 고쳐집니다.' : '식의 범위를 표 끝까지 늘리세요.']];
  },
  none: (p, t, group) => {
    const wants = Array.from(new Set(group.places.map(x => q(cut(space(x.want))))));
    return ['표에 없는 말입니다', [`표에서 ${wants.slice(0, 5).join(', ')}${wants.length > 5 ? ` 등 ${wants.length}가지` : ''} 항목을 찾지 못했습니다.`], ['표에 그 항목을 넣거나, 적은 말을 표와 똑같이 고치세요.', '표에 없을 수도 있는 말이면 아래 식으로 바꾸세요. 그때는 빈칸으로 보입니다.']];
  },
  words: (p, t) => ['계산하는 칸에 글자가 들어 있습니다', [p.text.trim() ? `${t(p.other)} 칸에 ${josa(q(cut(space(p.text))), '이라고', '라고')} 적혀 있습니다. 엑셀은 글자를 더하거나 곱하지 못합니다.` : `${t(p.other)} 칸은 비어 보이지만 띄어쓰기가 들어 있습니다. 엑셀은 글자로 봅니다.`], [p.text.trim() ? `그 칸에 숫자만 남기세요. 단위를 보이고 싶으면 셀 서식 > 표시 형식 > 사용자 지정에 #,##0"${/^[\d,.\s-]+([가-힣a-z㎏㎡]{1,4})\s*$/i.exec(p.text)?.[1] ?? '개'}" 처럼 적으면 됩니다.` : '그 칸을 고르고 Delete를 누르세요.']],
  zero: (p, t) => ['0이나 빈칸으로 나누고 있습니다', [p.other ? `나누는 ${t(p.other)} 칸이 ${p.empty ? '비어 있습니다' : '0입니다'}.` : '나누는 값이 0입니다.'], ['아직 적지 않은 줄이면 아래 식으로 바꾸세요. 숫자를 적을 때까지 빈칸으로 보입니다.']],
  average: () => ['평균을 낼 숫자가 없습니다', ['숫자가 하나도 없는 범위의 평균입니다. 아직 적지 않은 달이나 줄에서 자주 나옵니다.'], ['아래 식으로 바꾸면 숫자를 적을 때까지 빈칸으로 보입니다.']],
  indirect: () => ['글자로 만든 주소가 맞지 않습니다', ['INDIRECT가 가리키는 시트나 칸이 없습니다. 시트 이름을 바꾸거나 지우면 이렇게 됩니다.'], ['식이 만드는 이름과 시트 이름이 똑같은지 보세요. 시트 이름에 띄어쓰기가 있으면 작은따옴표로 감싸야 합니다.']],
  offset: () => ['시트 밖을 가리킵니다', ['OFFSET으로 옮겨 간 자리가 시트의 맨 위나 맨 왼쪽을 넘었습니다.'], ['몇 칸 옮길지 적은 숫자를 다시 보세요.']],
  narrow: p => ['표에 없는 열을 가져오려고 합니다', [`${p.name}의 표는 ${p.wide}칸짜리인데 ${p.n}번째 것을 가져오라고 적혀 있습니다.`], ['표의 범위를 넓히거나 번호를 고치세요.']],
  function: p => ['엑셀에 없는 함수입니다', [`${p.name}( ) 함수는 엑셀에 없습니다.${p.near ? ` ${p.near}( ) 함수를 잘못 적은 것 같습니다.` : ' 다른 프로그램이나 추가 기능에서 쓰던 함수일 수 있습니다.'}`], p.near ? [] : ['그 추가 기능을 다시 켜거나, 엑셀에 있는 함수로 바꿔야 합니다.']],
  name: p => ['없는 이름을 쓰고 있습니다', [`식에 ${josa(p.name, '이라고', '라고')} 적혀 있는데, 이 파일에는 그런 이름이 없습니다.`], ['글자를 적으려던 것이면 "큰따옴표"로 감싸세요.', '자리에 붙인 이름이었다면 수식 > 이름 관리자에서 다시 만드세요.']],
  late: p => ['지금 엑셀에 없는 함수일 수 있습니다', [`${p.name}( ) 함수는 ${p.year === 365 ? '마이크로소프트 365에서만 됩니다' : `엑셀 ${p.year}부터 있습니다`}. 그보다 전 엑셀에서 열면 이 오류가 납니다.`], [{ XLOOKUP: 'VLOOKUP이나 INDEX와 MATCH로 바꾸면 옛 엑셀에서도 됩니다.', IFS: 'IF 안에 IF를 넣어 바꾸면 옛 엑셀에서도 됩니다.', TEXTJOIN: '& 로 이어 붙이면 옛 엑셀에서도 됩니다.', CONCAT: 'CONCATENATE나 & 로 바꾸면 옛 엑셀에서도 됩니다.' }[p.name] ?? '새 엑셀에서 열거나, 옛 엑셀에도 있는 함수로 바꿔야 합니다.']],
  spill: () => ['결과를 펼칠 자리가 막혀 있습니다', ['이 식은 여러 칸에 걸쳐 결과를 냅니다. 그 자리에 다른 글자가 있거나 셀이 합쳐져 있습니다.'], ['식의 아래와 오른쪽 칸을 비우고, 합친 셀이 있으면 푸세요.']],
  num: () => ['계산할 수 없는 수가 들어갔습니다', ['너무 큰 수가 나왔거나, 음수의 제곱근처럼 계산할 수 없는 때입니다. DATEDIF는 앞 날짜가 뒤 날짜보다 늦어도 이 오류가 납니다.'], ['식이 보는 칸의 숫자와 날짜를 다시 보세요.']],
  null: () => ['범위 사이에 쉼표가 없습니다', ['두 범위 사이에 쉼표 대신 띄어쓰기가 들어 있습니다. 엑셀은 두 범위가 겹치는 칸을 찾다가 이 오류를 냅니다.'], ['띄어쓰기를 쉼표(,)로 바꾸세요.']],
  calc: () => ['계산할 것이 하나도 없습니다', ['FILTER처럼 골라내는 식에서 맞는 줄이 하나도 없을 때 자주 나옵니다.'], ['FILTER의 셋째 자리에 "없음"처럼 대신 보일 말을 적으세요.']],
  na: () => ['찾는 말이 표에 없습니다', ['식이 찾는 말과 똑같은 것이 표에 없습니다.'], ['표와 찾는 말을 똑같이 적으세요.']],
  book: () => ['다른 파일에서 온 오류입니다', ['이 식은 다른 엑셀 파일의 칸을 봅니다. 그 파일의 그 칸이 오류입니다.'], ['이어진 파일을 열어서 고친 뒤, 이 파일을 다시 여세요.']],
  other: () => ['여기에서 오류가 시작되었습니다', ['이 칸이 보는 칸들에는 같은 오류가 없습니다. 이 식 자체를 다시 보아야 합니다.'], ['수식 > 수식 계산을 누르면 식이 어디에서 틀리는지 한 단계씩 볼 수 있습니다.']],
};

// 줄을 바꿔 적은 식을 그대로 붙여 넣으면 여러 칸으로 갈라진다. 따옴표 안은 그대로 둔다
const flat = formula => formula.replace(/"(?:[^"]|"")*"|\s*\n\s*/g, x => x[0] === '"' ? x : ' ');

// 여러 칸에서 같은 식이면 첫 칸의 식만 보이고 나머지는 채우게 한다
const swapOf = (p, to = p.better, more = {}) => to && to !== p.formula ? { at: p.at, from: flat(p.formula), to: flat(to), ...more } : undefined;

// 더 읽을 글. 오류는 까닭마다 다르다. 여기의 주소가 정말 있는지는 pages/check/guides.test.mjs 가 본다
const TOTAL = '/guide/excel-total-is-wrong';
const ERRORS = '/guide/excel-error-meanings';
const LOOKUP = '/guide/vlookup-na-error';
const LOOPS = '/guide/excel-circular-reference';
const SLOW = '/guide/excel-file-slow-or-large';
const LINKS = '/guide/excel-break-links';
const to = (href, text) => ({ href, text });
export const READ = {
  loop: to(LOOPS, '순환 참조 찾는 법과 없애는 법'),
  calm: to(LOOPS, '순환 참조 찾는 법과 없애는 법'),
  short: to(`${TOTAL}#range`, '합계가 안 맞을 때 찾아볼 곳'),
  twice: to(`${TOTAL}#twice`, '소계까지 더해서 두 번 들어갔을 때'),
  text: to(`${TOTAL}#text`, '숫자가 글자로 들어 있을 때'),
  hidden: to(`${TOTAL}#hidden`, '보이는 줄만 더하는 식'),
  typed: to(`${TOTAL}#typed`, '식이 있던 칸에 숫자가 적혔을 때'),
  manual: to(`${TOTAL}#manual`, '숫자를 고쳐도 합계가 그대로일 때'),
  slides: to(`${LOOKUP}#slide`, '아래로 채우면서 범위가 밀릴 때'),
  near: to(`${LOOKUP}#wrong`, '#N/A는 없는데 값이 틀릴 때'),
  doubles: to(`${LOOKUP}#wrong`, '#N/A는 없는데 값이 틀릴 때'),
  astext: to(`${LOOKUP}#number`, '하나는 숫자, 하나는 글자일 때'),
  links: to(LINKS, '엑셀 연결 끊기가 안 될 때'),
  blanks: to(`${SLOW}#blank`, '쓰지 않는 빈 줄 지우기'),
  objects: to(`${SLOW}#shape`, '안 보이는 도형 지우기'),
  rules: to(`${SLOW}#rule`, '조건부 서식 합치기'),
  pivots: to(`${SLOW}#pivot`, '피벗 테이블의 원본 빼기'),
  slow: to(`${SLOW}#formula`, '무거운 식 바꾸기'),
  always: to(`${SLOW}#formula`, '무거운 식 바꾸기'),
};
export const READ_WHY = {
  gone: to(`${ERRORS}#ref`, '#REF!: 식이 보던 칸을 지웠을 때'),
  narrow: to(`${ERRORS}#ref`, '#REF!가 나오는 까닭'),
  blank: to(`${LOOKUP}#blank`, '아직 적지 않은 줄에서 #N/A가 나올 때'),
  type: to(`${LOOKUP}#number`, '하나는 숫자, 하나는 글자일 때'),
  space: to(`${LOOKUP}#space`, '띄어쓰기가 달라서 #N/A가 나올 때'),
  alike: to(`${LOOKUP}#none`, '표에 없어서 #N/A가 나올 때'),
  none: to(`${LOOKUP}#none`, '표에 없어서 #N/A가 나올 때'),
  na: to(LOOKUP, 'VLOOKUP이 #N/A로 나올 때'),
  outside: to(`${LOOKUP}#slide`, '찾는 범위가 표를 다 덮지 않을 때'),
  words: to(`${ERRORS}#value`, '#VALUE!: 숫자 자리에 글자가 있을 때'),
  zero: to(`${ERRORS}#zero`, '#DIV/0!: 0이나 빈칸으로 나눌 때'),
  average: to(`${ERRORS}#zero`, '#DIV/0!: 0이나 빈칸으로 나눌 때'),
  function: to(`${ERRORS}#name`, '#NAME?: 엑셀이 모르는 이름일 때'),
  name: to(`${ERRORS}#name`, '#NAME?: 엑셀이 모르는 이름일 때'),
  late: to(`${ERRORS}#name`, '#NAME?: 엑셀이 모르는 이름일 때'),
  book: to(LINKS, '다른 파일과의 연결 찾기'),
};

export function words(report) {
  const names = report.sheets;
  const one = names.length === 1;
  const t = p => one || p.sheet === undefined ? p.at : `${names[p.sheet]} 시트 ${p.at}`; // 글 속에 적을 칸
  const spot = (p, text = '') => ({ name: names[p.sheet], at: p.at, copy: address(names[p.sheet], p.row, p.col), text });
  const spots = (list, text = () => '') => ({ places: list.slice(0, MOST).map(p => spot(p, text(p))), more: Math.max(0, list.length - MOST) });
  const whose = list => list.map(x => names[x.sheet]).join(', ');

  const SAY = {
    loop: f => f.places.slice(0, 10).map((p) => {
      const itself = p.many === 1;
      const near = p.way.every(x => x.sheet === p.way[0].sheet); // 한 시트 안에서 돌면 시트 이름은 한 번만 적는다
      return {
        title: itself ? '식이 자기 자신을 보고 있습니다(순환 참조)' : '식들이 서로를 보며 돌고 있습니다(순환 참조)',
        lines: [
          itself ? `${t(p)} 칸의 식이 보는 범위에 그 칸이 들어 있습니다. 엑셀은 이런 식을 계산하지 못하고 0이나 예전 값을 보입니다.` : `${p.way.map((x, i) => near && i ? x.at : t(x)).join(' → ')} → 다시 ${near ? p.way[0].at : t(p.way[0])} 차례로 서로를 봅니다. 엑셀은 이런 식을 계산하지 못하고 0이나 예전 값을 보입니다.`,
          f.on ? '이 파일은 ‘반복 계산’이 켜져 있어서 경고가 나오지 않습니다. 일부러 켠 것이 아니면 값이 틀릴 수 있습니다.' : '',
        ],
        swap: swapOf(p),
        ...spots(p.way, x => x.formula),
        fix: [
          itself ? '범위에서 그 칸을 빼세요. 합계 칸이 합계 범위에 들어간 때가 많습니다.' : '이 가운데 한 칸의 식을 바꿔서 고리를 끊으세요.',
          '엑셀에서는 수식 > 오류 검사 > 순환 참조에서 이 칸을 찾아갈 수 있습니다.',
          ...f.on ? ['반복 계산은 파일 > 옵션 > 수식에서 끕니다.'] : [],
        ],
      };
    }),
    calm: f => ({
      title: '서로를 보는 식이 있습니다',
      lines: ['지금은 계산이 되어 있습니다. 하지만 조건이 바뀌면 순환 참조 경고가 나오거나 값이 틀릴 수 있습니다.', f.on ? '‘반복 계산’이 켜져 있습니다. 일부러 그렇게 만든 파일이면 그대로 두세요.' : ''],
      ...spots(f.places, x => x.formula),
      fix: ['일부러 만든 것이 아니면 한 칸의 식을 바꿔서 서로를 보지 않게 하세요.'],
    }),
    error: f => f.groups.slice(0, GROUPS).map((group) => {
      const [p] = group.places;
      const [title, lines, fix] = WHY[group.why](p, t, group);
      const same = group.places.every(x => x.why === p.why);
      return {
        title: `${group.code} ${title}`,
        link: READ_WHY[group.why] ?? to(ERRORS, '엑셀 오류 표시의 뜻과 고치는 법'),
        lines: [...lines, group.follow ? `이 오류 때문에 다른 칸 ${comma(group.follow)}곳도 오류가 되었습니다. 여기를 고치면 함께 사라집니다.` : ''],
        swap: group.wide ? swapOf(group.wide, group.wide.better, { fill: '넣은 뒤 아래 칸들도 다시 채우세요.' }) : same ? swapOf(p, p.better, group.places.length > 1 ? { fill: '같은 오류가 난 다른 칸도 이 모양으로 바꾸세요.' } : {}) : undefined,
        ...spots(group.places, x => x.want === undefined ? x.formula : q(cut(space(x.want)))),
        fix,
      };
    }),
    text: (f) => {
      const [most] = f.totals;
      const units = f.places.some(x => x.unit || x.sign);
      return {
        title: `숫자처럼 보이지만 글자인 칸이 ${comma(f.count)}곳 있습니다`,
        lines: [
          '엑셀은 글자로 적힌 숫자를 더하지 않고 건너뜁니다.',
          most ? `그래서 ${t(most)} 합계에서 ${comma(most.less)}만큼 빠져 있습니다.${most.right === undefined ? '' : ` 넣어서 더하면 ${comma(most.right)}입니다.`}` : `그래서 ${t(f.places[0].by)} 칸의 계산에서 빠져 있습니다.`,
        ],
        ...spots(f.places, x => q(space(x.shown))),
        fix: [
          ...units ? ['‘원’이나 ‘개’ 같은 단위는 Ctrl+H(바꾸기)로 먼저 지우세요. 단위를 보이고 싶으면 셀 서식 > 표시 형식 > 사용자 지정에 #,##0"원" 처럼 적으면 됩니다.'] : [],
          ...f.places.some(x => x.space) ? ['␣ 로 보이는 띄어쓰기도 Ctrl+H로 지우세요.'] : [],
          ...f.places.some(x => x.web) ? [WEB] : [],
          ...TO_NUMBER,
        ],
      };
    },
    mixed: f => ({
      title: `숫자 사이에 글자로 적힌 숫자가 ${comma(f.count)}곳 있습니다`,
      lines: ['지금은 이 칸을 더하는 식이 없습니다. 나중에 합계를 내거나 차례로 놓으면 이 칸들이 빠집니다.'],
      ...spots(f.places, x => q(space(x.shown))),
      fix: TO_NUMBER,
    }),
    short: f => f.places.slice(0, 12).map(p => ({
      title: p.adds ? '합계 범위에 들지 않은 줄이 있습니다' : '찾는 범위에 들지 않은 줄이 있습니다',
      lines: [
        `${t(p)} 칸의 식은 ${p.there === p.sheet ? '' : `${names[p.there]} 시트의 `}${p.area}만 봅니다. 그런데 바로 ${p.up ? '위' : '아래'} ${p.from === p.to ? `${p.from} 칸에` : `${p.from}부터 ${p.to}까지`} 같은 모양의 줄이 ${comma(p.more)}줄 더 있습니다.`,
        p.sum ? `그 줄의 숫자를 더하면 ${comma(p.sum)}입니다.` : '',
        p.users > 1 ? `같은 줄들을 보는 칸이 모두 ${comma(p.users)}곳입니다.` : '',
      ],
      swap: swapOf(p, p.better, p.users > 1 ? { fill: '같은 줄들을 보는 다른 칸도 이만큼 늘리세요.' } : {}),
      ...spots(p.cells, x => x.formula),
      fix: ['줄을 늘릴 때 맨 아래에 이어 적지 말고 표 가운데에 줄을 끼워 넣으면 범위가 저절로 늘어납니다.', '표를 고르고 Ctrl+T로 ‘표’를 만들어 두면 아래에 이어 적어도 범위가 따라옵니다.'],
    })),
    twice: f => ({
      title: '소계까지 더해서 두 번 들어갔습니다',
      lines: [`${t(f.places[0])} 칸은 낱낱의 줄과 소계 ${f.places[0].many}곳을 함께 더합니다. 그래서 ${comma(f.places[0].again)}만큼 더 많습니다.${f.places[0].right === undefined ? '' : ` 소계를 빼면 ${comma(f.places[0].right)}입니다.`}`],
      swap: swapOf(f.places[0]),
      ...spots(f.places, x => x.formula),
      fix: ['소계와 총계를 모두 SUM 대신 SUBTOTAL(9,범위)로 적으면, 총계가 소계를 건너뛰고 더합니다.'],
    }),
    decimals: (f) => {
      const [p] = f.places;
      return {
        title: '보이는 숫자를 더한 것과 합계가 다릅니다',
        lines: [`${t(p)} 칸은 ${comma(p.total)}인데, 화면에 보이는 숫자를 직접 더하면 ${comma(p.seen)}입니다. 표시 형식 때문에 안 보이는 소수점이 들어 있습니다.`],
        swap: p.from ? swapOf(p.from, p.from.better, { fill: '같은 열의 다른 칸도 이 모양으로 바꾸세요.' }) : undefined,
        ...spots(f.places, x => `보이는 합 ${comma(x.seen)}, 적힌 합 ${comma(x.total)}`),
        fix: ['곱하거나 나누는 식을 ROUND로 감싸면 안 보이는 소수점이 없어집니다. 버림은 ROUNDDOWN입니다.', '거래처와 금액을 맞추는 서류면 어느 쪽으로 계산하는지 먼저 물어보세요.'],
        link: { href: '/guide/vat-one-won-difference', text: '부가세가 1원씩 안 맞을 때' },
      };
    },
    hidden: (f) => {
      const [p] = f.places;
      return {
        title: '숨긴 줄까지 더하고 있습니다',
        lines: [`${t(p)} 합계에는 숨긴 ${comma(p.many)}줄의 ${comma(p.behind)}도 들어 있습니다. 보이는 줄만 더하면 ${comma(p.left)}입니다.`],
        swap: swapOf(p),
        ...spots(f.places, x => `숨긴 줄 ${x.rows.join(', ')}${x.many > x.rows.length ? ' …' : ''}`),
        fix: ['일부러 숨긴 것이면 그대로 두세요. 보이는 줄만 더하고 싶으면 아래 식을 쓰면 됩니다.'],
      };
    },
    typed: (f) => {
      const [p] = f.places;
      return {
        title: `식이 있어야 할 칸에 숫자가 적혀 있습니다${f.count > 1 ? ` (${comma(f.count)}곳)` : ''}`,
        lines: [
          `앞뒤 칸은 모두 식인데 ${t(p)} 칸에는 ${josa(p.shown, '이', '가')} 그냥 적혀 있습니다.${p.should === undefined ? '' : ` 식대로면 ${comma(p.should)}입니다.`}`,
          p.same ? '지금은 식의 값과 같지만, 다른 칸을 고쳐도 이 칸은 바뀌지 않습니다.' : '',
        ],
        swap: { at: p.at, from: p.shown, to: p.rule },
        ...spots(f.places, x => `${x.shown}${x.should === undefined ? x.same ? ' (식의 값과 같음)' : '' : ` (식대로면 ${comma(x.should)})`}`),
        fix: ['바로 앞 칸을 고르고 오른쪽 아래의 작은 네모를 끌어서 다시 채우세요.', '일부러 적은 값이면 칸에 색을 칠하거나 메모를 달아 두세요.'],
      };
    },
    missing: (f) => {
      const [p] = f.places;
      return {
        title: `식이 빠진 줄이 있습니다${f.count > 1 ? ` (${comma(f.count)}줄)` : ''}`,
        lines: [`${t(p)}${p.rows > 1 ? `부터 ${p.to}까지 ${comma(p.rows)}칸이` : ' 칸이'} 비어 있습니다. 같은 줄의 다른 칸은 적혀 있고, 바로 위 칸까지는 식이 이어집니다.`],
        swap: { at: p.at, from: '', to: p.rule, fill: p.rows > 1 ? `넣은 뒤 ${p.to}까지 아래로 채우세요.` : '' },
        ...spots(f.places, x => x.rows > 1 ? `${x.to}까지` : ''),
        fix: ['바로 위 칸을 고르고 오른쪽 아래의 작은 네모를 끝까지 끌어내려도 됩니다.'],
      };
    },
    differs: (f) => {
      const [p] = f.places;
      return {
        title: `혼자 다른 식이 들어 있습니다${f.count > 1 ? ` (${comma(f.count)}곳)` : ''}`,
        lines: [`${t(p)} 칸만 앞뒤 칸과 식이 다릅니다.${p.should === undefined ? '' : ` 지금은 ${p.shown}, 앞뒤와 같은 식이면 ${comma(p.should)}입니다.`}`],
        swap: swapOf(p, p.rule),
        ...spots(f.places, x => x.formula),
        fix: ['일부러 다르게 한 것이면 그대로 두세요. 아니면 바로 앞 칸을 끌어서 다시 채우세요.'],
      };
    },
    slides: f => f.places.slice(0, 6).map(p => ({
      title: '아래로 채울수록 찾는 범위가 밀립니다',
      lines: [
        `범위에 $ 가 없어서 한 줄 내려갈 때마다 범위도 한 줄씩 내려갑니다. ${t(p.last)} 칸까지 내려오면 표의 위쪽 줄을 못 봅니다.`,
        p.lost?.length ? `그래서 ${p.lost.slice(0, 5).map(x => x.at).join(', ')}${p.lost.length > 5 ? ` 등 ${comma(p.lost.length)}곳` : ''}에서 #N/A가 났습니다.` : '',
      ],
      swap: swapOf(p, p.better, { fill: `넣은 뒤 ${p.last.at}까지 아래로 채우세요.` }),
      places: [spot(p, p.formula), spot(p.last, p.last.formula)],
      fix: ['식에서 범위를 고르고 F4를 누르면 $ 가 붙습니다. $ 가 붙은 자리는 끌어 채워도 움직이지 않습니다.'],
    })),
    near: (f) => {
      const [p] = f.places;
      const nth = p.name === 'MATCH' ? '셋째' : '넷째';
      return {
        title: `${p.name}${p.name === 'MATCH' ? '가' : '이'} 똑같은 것이 아니라 비슷한 것을 찾습니다${f.count > 1 ? ` (${comma(f.count)}곳)` : ''}`,
        lines: [p.missing ? `${nth} 자리를 비워 두면 비슷한 것을 찾습니다. 표가 작은 것부터 차례로 놓여 있을 때만 맞는 방법입니다.` : `${nth} 자리가 비슷한 것을 찾으라는 뜻입니다. 표가 작은 것부터 차례로 놓여 있을 때만 맞는 방법입니다.`, p.order === '' ? '이 표는 차례대로 놓여 있지 않아서 엉뚱한 값이 나올 수 있습니다.' : '지금은 차례대로 놓여 있지만, 줄을 더 적으면 엉뚱한 값이 나올 수 있습니다.', f.lost?.length ? `그래서 ${f.lost.slice(0, 5).map(x => x.at).join(', ')}${f.lost.length > 5 ? ` 등 ${comma(f.lost.length)}곳` : ''}에서 #N/A가 났습니다.` : ''],
        swap: swapOf(p, p.better, f.count > 1 ? { fill: '아래 칸들도 이 식으로 다시 채우세요.' } : {}),
        ...spots(f.places, x => x.shown),
        fix: [`${nth} 자리에 0을 적으면 똑같은 것만 찾습니다. 없으면 #N/A가 나와서 틀린 줄을 바로 알 수 있습니다.`],
      };
    },
    askew: (f) => {
      const [p] = f.places;
      return {
        title: `조건을 보는 줄과 계산하는 줄이 어긋났습니다${f.count > 1 ? ` (${comma(f.count)}곳)` : ''}`,
        lines: [`${p.name}의 두 범위가 ${p.one}, ${p.two}입니다. 시작하는 줄이 달라서 다른 줄의 숫자를 더합니다.`],
        swap: swapOf(p, p.better, f.count > 1 ? { fill: '아래 칸들도 이 식으로 다시 채우세요.' } : {}),
        ...spots(f.places, x => x.formula),
        fix: ['두 범위는 같은 줄에서 시작해 같은 줄에서 끝나야 합니다.'],
      };
    },
    doubles: (f) => {
      const [p] = f.places;
      return {
        title: '표에 같은 이름이 두 번 있습니다',
        lines: [`${q(cut(String(p.want)))} 항목이 ${one ? '' : `${names[p.table]} 시트의 `}${p.rows.join('번째, ')}번째 줄에 있고 값이 서로 다릅니다(${p.values.map(v => v || '빈칸').join(', ')}). VLOOKUP은 맨 위의 것만 가져옵니다.`],
        ...spots(f.places, x => q(cut(String(x.want)))),
        fix: ['필요 없는 줄을 지우거나 이름을 서로 다르게 적으세요.', '두 줄을 더해야 하면 VLOOKUP 대신 SUMIF를 쓰세요.'],
      };
    },
    astext: f => ({
      title: `식이 계산되지 않고 글자로 들어 있습니다${f.count > 1 ? ` (${comma(f.count)}곳)` : ''}`,
      lines: ['칸의 표시 형식이 ‘텍스트’일 때 식을 적으면 이렇게 됩니다. 값 대신 식이 그대로 보입니다.'],
      ...spots(f.places, x => x.shown),
      fix: ['칸을 고르고 홈 탭의 표시 형식을 ‘일반’으로 바꾸세요.', '그 칸에서 F2를 누르고 Enter를 누르면 계산이 됩니다.'],
    }),
    spelling: f => ({
      title: '같은 이름이 조금씩 다르게 적혀 있습니다',
      lines: [`${f.places[0].kinds.map(x => `${q(x.text)} ${x.many}곳`).join(', ')}으로 나뉘어 있습니다.`, f.places.some(x => x.used) ? '합계나 찾는 식이 보는 열입니다. 엑셀은 띄어쓰기 하나만 달라도 다른 이름으로 봅니다. 그래서 이름마다 모은 합계에서 빠집니다.' : '엑셀은 띄어쓰기 하나만 달라도 다른 이름으로 봅니다. 이름마다 모으면 따로 나뉩니다.'],
      places: f.places.slice(0, MOST).map(p => spot(p, p.kinds.map(x => `${x.text} ${x.many}곳`).join(' / '))),
      more: Math.max(0, f.places.length - MOST),
      fix: ['Ctrl+H(바꾸기)로 한 가지로 맞추세요. ␣ 는 눈에 안 보이는 띄어쓰기입니다.', ...f.places.some(x => x.web) ? [WEB] : []],
    }),
    dates: f => ({
      title: `날짜가 날짜로 들어 있지 않습니다 (${comma(f.count)}곳)`,
      lines: [f.places[0].number ? `${f.places[0].shown.replace(/,/g, '')}처럼 붙여 적은 숫자입니다. 며칠 사이인지 세거나 달마다 모을 수 없습니다.` : `${josa(q(f.places[0].shown), '이라고', '라고')} 글자로 적혀 있습니다. 차례로 놓거나 달마다 모을 때 이 칸들이 빠집니다.`],
      ...spots(f.places, x => x.number ? x.shown.replace(/,/g, '') : q(space(x.shown))),
      fix: ['칸을 고르고 데이터 > 텍스트 나누기를 누른 뒤, 마지막 단계에서 ‘날짜’와 ‘년월일’을 고르고 마침을 누르세요.', '앞으로는 2026-12-24처럼 - 를 넣어 적으세요.'],
    }),
    long: f => ({
      title: `긴 번호의 끝이 0으로 바뀌었습니다${f.count > 1 ? ` (${comma(f.count)}곳)` : ''}`,
      lines: ['엑셀은 숫자를 15자리까지만 담습니다. 카드 번호처럼 그보다 긴 번호를 적으면 뒤쪽이 0이 됩니다. 없어진 숫자는 이 파일에 남아 있지 않습니다.'],
      ...spots(f.places),
      fix: ['칸의 표시 형식을 ‘텍스트’로 바꾼 뒤에 번호를 다시 적으세요.'],
    }),
    links: (f) => {
      const others = f.places.flatMap(x => x.others);
      const label = { name: x => `이름 ${q(x.name)}${x.hidden ? '(숨은 이름)' : ''}`, check: x => `${names[x.sheet]} 시트의 데이터 유효성 검사(${x.at})`, rule: x => `${names[x.sheet]} 시트의 조건부 서식(${x.at})`, chart: () => '차트' };
      return {
        title: `다른 파일 ${comma(f.count)}개와 이어져 있습니다`,
        lines: ['파일을 열 때 ‘업데이트할까요’라고 묻는 창이 나오는 까닭입니다. 그 파일이 없어지거나 이름이 바뀌면 값이 더는 바뀌지 않습니다.', ...f.places.slice(0, 20).map((x) => {
          const where = [x.count ? `${x.cells.slice(0, 3).map(t).join(', ')}${x.count > 3 ? ` 등 ${comma(x.count)}칸` : ''}` : '', ...Array.from(new Set(x.others.map(y => label[y.kind](y)))).slice(0, 4)].filter(Boolean);
          return `${q(x.name || '이름을 알 수 없는 파일')}: ${where.length ? where.join(', ') : '지금은 아무 데서도 쓰지 않는 연결입니다'}`;
        })],
        ...spots(f.places.flatMap(x => x.cells), x => x.formula),
        fix: [
          '더는 필요 없으면 데이터 > 통합 문서 링크(예전 엑셀은 데이터 > 연결 편집)에서 연결을 끊으세요. 식이 지금 값으로 바뀌고 되돌릴 수 없으니 사본에서 하세요.',
          ...others.length ? ['연결을 끊어도 계속 묻는 것은 위에 적은 이름이나 조건부 서식, 유효성 검사 안에 남아 있어서입니다. 이름은 수식 > 이름 관리자에서 지우세요.'] : [],
          ...others.some(x => x.hidden) ? ['숨은 이름은 이름 관리자에 보이지 않습니다. 매크로로 보이게 한 뒤에 지워야 합니다.'] : [],
        ],
      };
    },
    pivots: f => ({ title: `피벗 테이블 ${comma(f.count)}개의 원본이 다른 곳에 있습니다`, lines: ['원본 파일이 없으면 ‘새로 고침’을 해도 값이 바뀌지 않습니다.'], fix: ['피벗 테이블을 고르고 피벗 테이블 분석 > 데이터 원본 변경에서 원본을 다시 정하세요.'] }),
    manual: () => ({ title: '계산이 ‘수동’으로 되어 있습니다', lines: ['숫자를 고쳐도 합계가 바뀌지 않습니다. F9를 눌러야 계산합니다.', '엑셀은 처음 연 파일의 설정을 따라갑니다. 이 파일을 먼저 열면 뒤에 여는 파일도 수동이 됩니다.'], fix: ['수식 > 계산 옵션 > 자동을 고르고 저장하세요.'] }),
    asshown: () => ({ title: '‘표시된 정밀도 설정’이 켜져 있습니다', lines: ['화면에 보이는 자리까지만 남기고 뒤의 숫자를 버리는 설정입니다. 표시 형식을 바꾸는 것만으로 값이 잘립니다.'], fix: ['일부러 켠 것이 아니면 파일 > 옵션 > 고급에서 끄세요. 이미 잘린 숫자는 돌아오지 않습니다.'] }),
    showing: f => ({ title: '값 대신 식이 보이게 되어 있습니다', lines: [`${whose(f.places)} 시트에 ‘수식 표시’가 켜져 있습니다.`], fix: ['수식 > 수식 표시를 한 번 더 누르면 값이 보입니다. Ctrl+` 를 눌러도 됩니다.'] }),
    blanks: (f) => {
      const [p] = f.places;
      return {
        title: '쓰지 않는 빈 줄에 모양이 남아 있습니다',
        lines: f.places.slice(0, 10).map(x => x.last ? `${names[x.sheet]} 시트는 ${comma(x.last)}줄에서 끝나는데, ${comma(x.far)}줄까지 색이나 테두리가 들어 있습니다(빈칸 ${comma(x.cells)}개).` : `${names[x.sheet]} 시트는 내용이 없는데 빈칸 ${comma(x.cells)}개에 색이나 테두리가 들어 있습니다.`).concat('파일이 커지고, 인쇄할 때 빈 종이가 나오기도 합니다.'),
        fix: [`${names[p.sheet]} 시트의 ${comma(p.last + 1)}번째 줄 번호를 누르고 Ctrl+Shift+↓ 로 맨 아래까지 고르세요.`, '마우스 오른쪽 단추 > 삭제를 누르고 저장하세요. Delete만 누르면 모양은 그대로 남습니다.', ...f.places.some(x => !x.last) ? ['내용이 없는 시트는 쓰지 않으면 시트째 지우세요.'] : []],
      };
    },
    objects: f => ({
      title: '눈에 안 보이는 그림이나 도형이 쌓여 있습니다',
      lines: f.places.slice(0, 10).map(x => `${names[x.sheet]} 시트에 그림과 도형이 ${comma(x.all)}개 있습니다.${x.unseen ? ` 그 가운데 ${comma(x.unseen)}개는 너무 작거나 숨어 있어서 보이지 않습니다.` : ''}`).concat('웹 화면이나 다른 파일에서 복사해 붙일 때 딸려 옵니다. 스크롤이 느려집니다.'),
      fix: ['홈 > 찾기 및 선택 > 이동 옵션 > 개체를 고르면 그림과 도형이 모두 골라집니다. 남길 것이 없으면 Delete를 누르세요.', '남길 것이 있으면 홈 > 찾기 및 선택 > 선택 창에서 하나씩 보고 지우세요.'],
    }),
    rules: f => ({
      title: '조건부 서식이 잘게 쪼개져 있습니다',
      lines: f.places.slice(0, 10).map(x => `${names[x.sheet]} 시트에 조건부 서식이 ${comma(x.many)}개 있습니다.`).concat('줄을 복사해 붙이거나 끼워 넣을 때마다 규칙이 갈라져서 늘어납니다. 파일이 느려집니다.'),
      fix: ['홈 > 조건부 서식 > 규칙 관리에서 ‘현재 워크시트’를 고르고, 같은 규칙은 하나만 남긴 뒤 적용 대상을 전체로 넓히세요.'],
    }),
    slow: f => ({
      title: '계산이 오래 걸리는 식이 있습니다',
      lines: [`한 번 다시 계산할 때마다 칸을 ${f.total >= 1e8 ? `${comma(Math.round(f.total / 1e8))}억` : `${comma(Math.round(f.total / 1e4))}만`} 번쯤 읽습니다.`],
      ...spots(f.places, x => `${x.formula} (${comma(x.many)}칸)`),
      fix: ['A:A처럼 열 전체를 적은 SUMPRODUCT는 A2:A3000처럼 쓰는 줄까지만 적으세요.', '한 줄에서 VLOOKUP을 여러 번 쓰면, 몇 번째 줄인지 MATCH로 한 번만 찾고 INDEX로 가져오세요.'],
    }),
    always: f => ({
      title: `아무 칸이나 고쳐도 다시 계산하는 식이 ${comma(f.total)}칸 있습니다`,
      lines: ['OFFSET, INDIRECT, TODAY, NOW, RAND 같은 함수는 상관없는 칸을 고쳐도 다시 계산합니다. 많으면 적을 때마다 멈칫거립니다.'],
      ...spots(f.places, x => `${x.formula}${x.many > 1 ? ` (${comma(x.many)}칸)` : ''}`),
      fix: ['TODAY()는 한 칸에만 적고, 다른 칸은 그 칸을 보게 하세요.', 'OFFSET과 INDIRECT는 INDEX로 바꿀 수 있는 때가 많습니다.'],
    }),
    styles: f => ({ title: `셀 스타일이 ${comma(f.count)}개 쌓여 있습니다`, lines: ['다른 파일에서 시트를 복사해 올 때마다 딸려 옵니다. 파일이 느려지고, 시트를 복사할 때 이름이 겹친다고 자꾸 묻기도 합니다.'], fix: ['홈 > 셀 스타일에서 하나씩 지울 수 있지만, 이만큼이면 새 파일에 필요한 시트의 값과 식만 옮기는 것이 빠릅니다.'] }),
    lost: f => ({
      title: `지워진 칸을 가리키는 이름이 ${comma(f.count)}개 있습니다`,
      lines: [`${f.list.slice(0, 8).map(x => q(x.name)).join(', ')}${f.count > 8 ? ' …' : ''}`, '쓰는 식이 없으면 값이 틀리지는 않습니다. 시트를 복사할 때 이름이 겹친다고 묻는 까닭이 됩니다.'],
      fix: ['수식 > 이름 관리자에서 필터 > ‘오류가 있는 이름’을 고르고 지우세요.', ...f.list.some(x => x.hidden) ? ['숨은 이름은 이름 관리자에 보이지 않습니다.'] : []],
    }),
  };

  const cards = report.found.filter(f => SAY[f.id]).flatMap((f) => {
    const all = SAY[f.id](f);
    return (Array.isArray(all) ? all : [all]).map(card => ({ id: f.id, rank: f.rank, places: [], more: 0, fix: [], link: READ[f.id], ...card, lines: card.lines.filter(Boolean) }));
  });
  return cards;
}

// 맨 위에 보일 것: 얼마나 보았는지, 오류가 어디서 시작되었는지
export function summary(report) {
  const error = report.found.find(x => x.id === 'error');
  const more = error ? Math.max(0, error.groups.length - GROUPS) : 0;
  return {
    seen: `시트 ${comma(report.sheets.length)}장, 칸 ${comma(report.cells)}개, 식 ${comma(report.formulas)}개를 보았습니다.`,
    formulas: report.formulas,
    waiting: report.waiting,
    errors: error && error.count > error.starts
      ? `오류가 난 칸은 ${comma(error.count)}곳인데, 시작한 곳은 ${comma(error.starts)}곳입니다. 시작한 곳만 고치면 나머지는 함께 사라집니다.${more ? ` 까닭이 많아서 큰 것 ${GROUPS}가지만 적었습니다.` : ''}`
      : '',
  };
}

const PARTS = { pictures: '그림', pivots: '피벗 테이블이 담아 둔 자료', links: '다른 파일에서 가져온 값', objects: '도형과 차트', sheets: '시트의 칸과 식', words: '글자', styles: '모양과 색', model: '데이터 모델', macros: '매크로', rest: '그 밖' };
export const bytes = n => n >= 1048576 ? `${(n / 1048576).toFixed(1)}MB` : `${comma(Math.max(1, Math.round(n / 1024)))}KB`;

// 파일이 큰 까닭: [{ name, size, share }]
export function sizes(report) {
  const f = report.found.find(x => x.id === 'size');
  const total = f.parts.reduce((n, x) => n + x.size, 0) || 1;
  return f.parts.filter(x => x.size / total >= 0.02).map(x => ({ name: x.kind === 'sheets' && f.sheets.length > 1 && f.sheets[0].size > x.size / 2 ? `${PARTS.sheets} (가장 큰 것은 ${report.sheets[f.sheets[0].sheet]})` : PARTS[x.kind], size: bytes(x.size), share: x.size / total }));
}

// 다른 사람에게 보내기 전에 볼 것들
export function before(report) {
  const f = report.found.find(x => x.id === 'send');
  if (!f) {
    return [];
  }
  const at = x => report.sheets[x.sheet];
  const list = (all, say) => all.slice(0, 6).map(say).join(', ') + (all.length > 6 ? ` 등 ${all.length}곳` : '');
  return [
    f.sheets.length ? `숨긴 시트: ${list(f.sheets, x => `${at(x)}${x.deep ? '(숨기기 취소에도 안 나오는 시트)' : ''}`)}` : '',
    f.rows.length ? `숨긴 줄이나 열이 있는 시트: ${list(f.rows, x => `${at(x)}(${[x.rows ? `${comma(x.rows)}줄` : '', x.cols > 0 ? `${comma(x.cols)}열` : ''].filter(Boolean).join(', ')})`)}` : '',
    f.notes.length ? `메모: ${list(f.notes, x => `${at(x)} ${x.many}개`)}` : '',
    f.people.length ? `만든 이와 마지막으로 저장한 이의 이름: ${f.people.slice(0, 3).join(', ')}` : '',
    f.residents.length ? `주민등록번호처럼 생긴 칸: ${list(f.residents, x => `${at(x)} ${comma(x.cells)}칸`)}` : '',
    f.macros ? '매크로가 들어 있습니다. 받는 쪽의 회사 메일에서 막힐 수 있습니다.' : '',
  ].filter(Boolean);
}

// 열지 못한 까닭(book.js 의 Shut)
export const NOT = {
  empty: '비어 있는 파일입니다. 다른 파일을 골라 주세요.',
  password: '비밀번호가 걸린 파일이라 읽을 수 없습니다. 엑셀에서 파일 > 정보 > 통합 문서 보호로 들어가 암호를 지우고 저장한 뒤 다시 골라 주세요.',
  drm: '회사의 문서 보안이 걸린 파일이라 읽을 수 없습니다. 보안을 푼 파일로 다시 해 주세요.',
  xls: '옛 엑셀 형식(.xls)입니다. 엑셀에서 연 뒤 다른 이름으로 저장 > Excel 통합 문서(*.xlsx)로 저장하고 다시 골라 주세요.',
  xml: '옛 엑셀 형식(XML)입니다. 엑셀에서 연 뒤 다른 이름으로 저장 > Excel 통합 문서(*.xlsx)로 저장하고 다시 골라 주세요.',
  html: '이름은 엑셀이지만 속은 웹 화면인 파일입니다. 은행이나 쇼핑몰에서 받은 파일이 이런 때가 많습니다. 엑셀에서 연 뒤 다른 이름으로 저장 > Excel 통합 문서(*.xlsx)로 저장하고 다시 골라 주세요.',
  xlsb: '엑셀 바이너리 형식(.xlsb)입니다. 엑셀에서 연 뒤 다른 이름으로 저장 > Excel 통합 문서(*.xlsx)로 저장하고 다시 골라 주세요.',
  docx: '워드 파일입니다. 여기서는 엑셀 파일만 볼 수 있습니다.',
  pptx: '파워포인트 파일입니다. 여기서는 엑셀 파일만 볼 수 있습니다.',
  hwpx: '한글 파일입니다. 여기서는 엑셀 파일만 볼 수 있습니다.',
  ods: '오픈오피스 형식(.ods)입니다. 엑셀 형식(.xlsx)으로 저장하고 다시 골라 주세요.',
  numbers: '맥의 Numbers 파일입니다. 파일 > 다음으로 내보내기 > Excel로 저장하고 다시 골라 주세요.',
  csv: '글자만 든 파일(CSV)입니다. 식이 없어서 검사할 것이 없습니다. 이 자료를 가져다 쓰는 엑셀 파일을 골라 주세요.',
  big: '파일이 너무 커서 이 화면에서는 다 읽지 못했습니다. 컴퓨터에서 다시 해 보시거나, 시트를 나누어 저장한 뒤 하나씩 골라 주세요.',
  pdf: 'PDF 파일입니다. 여기서는 엑셀 파일만 볼 수 있습니다.',
  torn: '시트가 사라진 깨진 파일입니다. 남은 것만 보고 괜찮다고 말씀드릴 수 없어서 멈췄습니다. 먼저 살린 다음 그 파일로 다시 해 주세요.',
  other: '엑셀 파일이 아니거나 깨진 파일입니다. 엑셀에서 열리는지 먼저 보세요.',
};
export const shut = why => NOT[why] ?? NOT.other;
// 여기서는 못 읽어도 이 사이트의 다른 쪽(pages/excel-rescue.mjs)이 받아 주는 파일: [주소, 할 말]
const MADE = ['/excel/repair', '여기서 엑셀 파일로 바꾸기'];
const ONWARD = { xml: MADE, html: MADE, csv: ['/excel/csv', 'CSV를 엑셀 파일로 바꾸기'], torn: ['/excel/repair', '깨진 파일 살리기'], other: ['/excel/repair', '왜 안 열리는지 보기'] };
export const onward = why => ONWARD[NOT[why] ? why : 'other'];
