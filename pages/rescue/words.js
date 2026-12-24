// 화면에 보일 말. 무엇이 일어났고 다음에 무엇을 하면 되는지만 적는다
import { eul, josa } from '../phone/core/josa.js';
import { slip } from './strings.js';

export const comma = n => n.toLocaleString('ko-KR');
export const short = name => name.length > 34 ? `${name.slice(0, 22)}…${name.slice(-10)}` : name;
export function sizeOf(n) {
  return n < 1024 ? `${n}바이트` : n < 1024 * 1024 ? `${comma(Math.round(n / 1024))}KB` : `${(n / 1024 / 1024).toFixed(1)}MB`;
}
const some = (list, most = 5) => `${list.slice(0, most).join(', ')}${list.length > most ? ` 밖에 ${list.length - most}개` : ''}`;

const REPAIR = '엑셀에서 파일 > 열기 > 찾아보기로 가서 이 파일을 한 번만 누르고, 열기 단추 옆의 화살표를 눌러 ‘열기 및 복구’를 고르세요.';
const AGAIN = '받은 곳에서 다시 받거나, 보낸 분에게 한 번 더 보내 달라고 하는 것이 가장 빠릅니다.';
// 엑셀 파일이 아닌 것: [무엇, 이름 끝]
const OTHERS = {
  docx: '워드 문서',
  doc: '옛 워드 문서',
  pptx: '파워포인트 문서',
  ppt: '옛 파워포인트 문서',
  hwpx: '한글 문서',
  hwp: '한글 문서',
  ods: '오픈오피스 스프레드시트',
  numbers: '맥의 넘버스 문서',
  pdf: 'PDF 문서',
  picture: '그림',
  rtf: '서식 있는 글(RTF)',
  mail: '아웃룩에 저장한 메일',
};

// 못 여는 파일: { title, text: [문단], more: 회색 상자에 보일 것 }
export function refusal({ why, size, right, names = [], title = '', words = '' }) {
  if (OTHERS[why]) {
    return { title: `엑셀 파일이 아니라 ${OTHERS[why]}입니다`, text: [right ? `깨진 것이 아니라 이름이 잘못되었습니다. 이름 끝을 .${right} 로 고치면 열립니다.` : '엑셀 파일을 골라 주세요.'] };
  }
  const known = names.filter(x => !/^시트 \d+$/.test(x));
  return {
    empty: { title: '파일이 비어 있습니다', text: ['크기가 0입니다. 내려받거나 복사하다가 시작도 못 하고 끝난 파일이라 되살릴 것이 없습니다.', AGAIN] },
    zeros: { title: '크기만 있고 속은 비어 있습니다', text: [`${sizeOf(size)}가 처음부터 끝까지 0으로 차 있습니다. 저장하는 사이에 컴퓨터가 꺼지거나 USB를 일찍 뽑으면 이런 파일이 남습니다. 이 파일에서는 꺼낼 것이 없습니다.`, '예전에 저장된 것을 찾아야 합니다. 어디를 볼지는 아래 글에 적어 두었습니다.'] },
    owner: { title: '내용이 없는 파일입니다', text: ['이름 앞에 ~$ 가 붙은 파일은 엑셀이 문서를 열어 둔 동안만 만들어 두는 것입니다. 같은 폴더에서 ~$ 가 없는 파일을 골라 주세요.'] },
    drm: { title: '문서 보안이 걸린 파일입니다', text: ['깨진 것이 아닙니다. 회사에서 쓰는 문서 보안 프로그램이 잠근 파일이라, 그 프로그램이 깔려 있고 권한이 있는 컴퓨터에서만 열립니다.', '보낸 분에게 보안을 푼 파일을 달라고 하세요.'] },
    password: { title: '비밀번호가 걸린 파일입니다', text: ['깨진 것이 아닙니다. 파일을 만든 분에게 비밀번호를 물어보세요. 여기서는 비밀번호를 풀어 드리지 않습니다.'] },
    xls: right
      ? { title: '이름만 고치면 됩니다', text: ['속은 옛 엑셀 파일(.xls)인데 이름이 다르게 붙어 있습니다. 엑셀은 이름과 속이 다르면 경고를 띄우거나 열지 않습니다. 이름 끝을 .xls 로 고쳐서 열어 보세요.'] }
      : { title: '옛 엑셀 파일(.xls)입니다', text: ['여기서 고칠 수 있는 것은 .xlsx 와 .xlsm 파일입니다. 옛 파일은 엑셀에 든 기능으로 해 보세요.', REPAIR] },
    xlsb: { title: '엑셀 바이너리 파일(.xlsb)입니다', text: ['여기서는 고칠 수 없는 형식입니다. 엑셀에 든 기능으로 해 보세요.', REPAIR] },
    zip: { title: '압축 파일입니다', text: [names.length ? `안에 이런 파일이 들어 있습니다: ${some(names)}` : '', right ? '이름 끝을 .zip 으로 고치고 압축을 푼 다음, 그 안의 엑셀 파일을 골라 주세요.' : '압축을 푼 다음, 그 안의 엑셀 파일을 골라 주세요.'].filter(Boolean) },
    packed: { title: '압축 파일입니다', text: [right ? `이름 끝을 .${right} 로 고치고 압축을 푼 다음, 그 안의 엑셀 파일을 골라 주세요.` : '압축을 푼 다음, 그 안의 엑셀 파일을 골라 주세요.'] },
    gone: { title: '시트가 남아 있지 않습니다', text: [`파일 앞부분만 남아 있고, 칸이 적힌 자리는 모두 사라졌습니다.${known.length ? ` 이런 시트가 있던 파일입니다: ${some(known)}` : ''}`, AGAIN] },
    page: { title: '엑셀이 아니라 웹 화면이 저장되었습니다', text: [title ? `${josa(`‘${title}’`, '이라는', '라는')} 화면입니다.` : '', '내려받는 사이에 로그인이 풀리면 이렇게 됩니다. 그 사이트에 다시 로그인해서 받아 주세요.'].filter(Boolean), more: words },
    json: { title: '엑셀이 아니라 오류 글이 저장되었습니다', text: ['내려받은 곳에서 파일 대신 이런 답을 보냈습니다. 그 사이트에 다시 로그인하거나, 잠시 뒤에 다시 받아 주세요.'], more: words },
    blank: { title: '글자가 하나도 없는 파일입니다', text: ['빈칸이나 줄바꿈만 있습니다. 받은 곳에서 기간이나 조건을 다시 보고 받아 주세요.'] },
    scrambled: { title: '속이 뒤섞여 있어 읽을 수 없습니다', text: ['회사의 문서 보안 프로그램이 잠갔거나, 랜섬웨어가 바꾸어 놓은 파일이 이렇게 보입니다. 회사 파일이면 회사 컴퓨터에서 열리는지 먼저 보세요.', '다른 파일도 한꺼번에 안 열린다면 인터넷과 외장 하드를 떼고, 컴퓨터는 켜 둔 채 국번 없이 118에 전화하세요. 한국인터넷진흥원이 하루 내내 받습니다.'] },
    program: { title: '실행 파일입니다. 열지 마세요', text: ['엑셀 이름을 하고 있지만 컴퓨터에서 도는 프로그램입니다. 문서로 알고 받으셨다면 누르지 말고 지우세요. 이미 눌렀다면 국번 없이 118에 물어보세요.'] },
    stuck: { title: '파일을 읽다가 멈췄습니다', text: [`여기서는 읽지 못하는 모양의 파일입니다. ${REPAIR}`] }, // 이 도구가 생각하지 못한 파일
    big: { title: '파일이 너무 커서 열지 못했습니다', text: ['이 기기의 기억 자리가 모자랍니다. 컴퓨터에서 다시 해 보세요.'] },
  }[why] ?? { title: '무슨 파일인지 알 수 없습니다', text: ['첫머리가 엑셀 파일과 다릅니다. 앞부분이 사라졌거나, 다른 프로그램이 만든 파일입니다.', AGAIN] };
}

// ---- 살린 엑셀 파일
const LOST = [['picture', '그림'], ['drawing', '그림과 도형이 놓인 자리'], ['chart', '차트'], ['note', '메모'], ['table', '표'], ['pivot', '피벗 테이블'], ['macro', '매크로'], ['link', '다른 파일 연결'], ['slicer', '슬라이서'], ['object', '안에 넣은 파일']];
const CUT = [['merges', '서로 겹친 셀 병합'], ['lists', '255자를 넘거나 없는 곳을 가리키는 드롭다운 목록'], ['looks', '없는 곳을 가리키는 조건부 서식']]; // 엑셀이 받지 않아서 뺀 것
const PART = { sst: '글자', styleSheet: '모양', workbook: '시트 이름' };

// 왜 안 열렸는지. 아는 것만 적는다
export function reasons({ short: cut, half, report, sheets, styles, words, long }) {
  const bad = sheets.filter(x => x.wrong || Object.keys(x.told).length).length;
  const [gone, names] = [report.gone.length > 0, report.names + report.twice];
  const list = [
    half && '내려받다 만 파일입니다. 이름에 그 표시가 붙어 있습니다.',
    cut && '파일의 끝부분이 없습니다. 내려받거나 복사하다 끊긴 파일이 이렇습니다.',
    report.from > 0 && '파일 맨 앞에 다른 글이 끼어 있어서 엑셀이 알아보지 못했습니다.',
    !cut && (report.hurt || sheets.some(x => x.hurt)) && '파일 가운데에 상한 자리가 있습니다.',
    !cut && !report.lists && '파일 안에 무엇이 들었는지 적어 둔 목록이 없거나 틀렸습니다.',
    !cut && !report.book && '시트의 이름과 차례를 적어 둔 조각이 없거나 상했습니다.',
    !cut && !report.hurt && gone && '시트가 적혀 있던 조각이 파일에 없습니다.',
    !cut && styles && '칸의 모양을 적어 둔 조각이 파일에 없거나 모자랍니다.',
    !cut && words > 0 && '글자를 모아 둔 조각이 파일에 없거나 상했습니다.',
    !cut && !gone && names > 0 && `틀린 이름 정의가 ${comma(names)}개 있었습니다.`,
    report.soothed && '글자 속에 엑셀이 받지 않는 기호가 있었습니다.',
    long > 0 && '칸 하나에 담을 수 있는 것보다 긴 글이 있었습니다.',
    !cut && !gone && bad > 0 && `시트 ${comma(bad)}장에 엑셀의 규칙과 맞지 않는 데가 있었습니다.`,
  ].filter(Boolean);
  return list.length ? list : ['엑셀의 규칙과 맞지 않는 데가 있었습니다.'];
}

const thingsOf = lost => LOST.filter(([key]) => lost[key]).map(([key, name]) => `${name} ${comma(lost[key])}개`);
export const RAW = n => `계산된 값이 없던 계산식 ${comma(n)}개는 식을 글자로 적어 두었습니다.`;

// 무엇을 잃었는지. 숨기지 않고 적는다
export function losses({ report, sheets, words, word, styles }) {
  const [frozen, raw, dropped] = ['frozen', 'raw', 'dropped'].map(key => sheets.reduce((n, x) => n + x[key], 0));
  const things = thingsOf(report.lost);
  const unsure = report.unsure.map(x => PART[x] ?? x).filter(x => !/^[a-z]/i.test(x) || sheets.some(y => y.name === x));
  return [
    report.gone.length > 0 && `되살리지 못한 시트: ${some(report.gone)}`,
    ...sheets.filter(x => x.hurt).map(x => `‘${x.name}’ 시트${x.rows ? `는 ${comma(x.rows)}번째 줄까지만 남았습니다. 그 뒤는 파일에 없습니다.` : '에는 남은 칸이 없습니다.'}`).slice(0, 6),
    report.bare > 0 && `시트 ${comma(report.bare)}장은 이름이 사라져서 ‘시트 1’처럼 번호로 적었습니다.`,
    words > 0 && `글자가 든 칸 ${comma(words)}개는 글자가 사라져서 ${slip(word)} 처럼 번호로 적었습니다. 번호가 같으면 같은 글자입니다.`,
    ...sheets.map(x => [x.name, CUT.filter(([key]) => x.told[key]).map(([key, name]) => `${name} ${comma(x.told[key])}개`)]).filter(([, list]) => list.length).slice(0, 6).map(([name, list]) => `‘${name}’ 시트에서 뺀 것: ${list.join(', ')}`),
    frozen > 0 && `계산식 ${comma(frozen)}개는 사라진 것을 가리키고 있어서, 마지막에 계산된 값으로 적었습니다.`,
    raw > 0 && RAW(raw),
    dropped > 0 && `읽을 수 없는 곳 ${comma(dropped)}군데는 뺐습니다.`,
    things.length > 0 && `되살리지 못한 것: ${things.join(', ')}`,
    styles && '글꼴, 색, 날짜 모양은 처음 상태로 돌아갔습니다. 날짜가 46380 같은 숫자로 보이면 표시 형식을 날짜로 바꾸면 됩니다.',
    unsure.length > 0 && `${some(unsure)}: 파일에 적힌 확인 번호와 맞지 않는데 어디가 틀렸는지는 보이지 않습니다. 틀린 값이 섞여 있을 수 있으니 원래 자료와 견주어 보세요.`,
    report.fitted > 0 && `표 ${comma(report.fitted)}개는 표의 칸 이름을 시트의 제목 줄에 맞췄습니다.`,
    report.still > 0 && `차트 ${comma(report.still)}개는 가리키던 시트가 없어서 숫자를 차트 안에 적어 넣었습니다.`,
  ].filter(Boolean);
}
export const sheetNote = ({ filled, formulas, state }) => [filled ? `칸 ${comma(filled)}개` : '빈 시트', formulas && `식 ${comma(formulas)}개`, state !== 'visible' && '숨긴 시트'].filter(Boolean).join(', ');

// ---- 맡기려고 신청 칸으로 갈 때 미리 적어 둘 글. 보내기 전에 읽고 고칠 수 있다
// 살린 엑셀. 시트 이름은 손님 이름일 수도 있어서 적지 않는다
export function rebuild({ report, sheets, words, styles }) {
  const sum = key => sheets.reduce((n, x) => n + x[key], 0);
  const cut = sheets.filter(x => x.hurt).length;
  const list = [
    report.gone.length > 0 && `시트 ${comma(report.gone.length)}장`,
    cut > 0 && `시트 ${comma(cut)}장의 뒷부분`,
    words > 0 && `칸 ${comma(words)}개의 글자`,
    sum('frozen') + sum('raw') > 0 && `계산식 ${comma(sum('frozen') + sum('raw'))}개`,
    ...thingsOf(report.lost),
    styles && '글꼴, 색, 날짜 모양',
  ].filter(Boolean);
  return [`안 열리던 엑셀에서 시트 ${comma(sheets.length)}장, 칸 ${comma(sum('filled'))}개를 살렸습니다.`, ...list.length ? ['되살리지 못한 것:', ...list.map(x => `- ${x}`)] : [], '', '쓰던 모양대로 다시 만들어 주세요.', ''].join('\n');
}
// 날마다 받는 표. 칸 이름만 적고 안에 든 것은 적지 않는다
export function daily({ tables }) {
  const [{ columns, head }] = Array.from(tables).sort((a, b) => b.count - a.count);
  const names = head < 0 ? [] : columns.map(x => x.name.trim().slice(0, 20)).filter(Boolean);
  return [`이런 표를 자주 받습니다. 칸이 ${comma(columns.length)}개입니다${names.length ? `: ${names.slice(0, 30).join(', ')}${names.length > 30 ? ' …' : ''}` : '.'}`, '', '이 표를 붙여 넣으면 이렇게 바뀌게 해 주세요.', '- '].join('\n');
}

// ---- 줄과 칸으로 읽은 파일
export const TYPES = { text: '글자 그대로', number: '숫자', date: '날짜', zero: '앞에 0 붙이기' };
export const LETTERS = [['', '알아서 고르기'], ['utf-8', 'UTF-8'], ['cp949', '옛 한글(CP949, EUC-KR)'], ['utf-16le', '유니코드(UTF-16)'], ['shift_jis', '일본어(Shift_JIS)'], ['gb18030', '중국어(GB18030)']];

export function letterNote({ code, bom, lost, mixed, mended, plain } = { plain: true }) {
  if (mended) {
    return `한글이 이미 다른 글자로 바뀐 채 저장된 파일입니다. ${comma(mended.found)}자를 되찾았습니다.${mended.lost ? ` ${comma(mended.lost)}자는 저장할 때 사라져서 □ 로 적었습니다. 처음 받은 파일이 있으면 그것으로 다시 해 보세요.` : ''}`;
  }
  const main = plain
    ? ''
    : mixed
      ? '한글을 적는 방식 두 가지가 한 파일에 섞여 있어서, 줄마다 맞는 방식으로 읽었습니다.'
      : {
          'utf-8': bom ? '한글은 엑셀에서 바로 열어도 깨지지 않는 파일입니다.' : '한글을 UTF-8로 적었는데 그렇다는 표시가 없는 파일입니다. 그래서 엑셀에서 바로 열면 한글이 깨집니다.',
          'cp949': '한글을 옛 방식(CP949)으로 적은 파일입니다. 윈도우 엑셀에서는 바로 열어도 보이지만, UTF-8만 읽는 프로그램에서는 깨집니다.',
          'utf-16le': '유니코드(UTF-16)로 적은 파일입니다.',
          'utf-16be': '유니코드(UTF-16)로 적은 파일입니다.',
          'shift_jis': '일본어 방식(Shift_JIS)으로 적은 파일로 보고 읽었습니다.',
          'gb18030': '중국어 방식(GB18030)으로 적은 파일로 보고 읽었습니다.',
        }[code] ?? '';
  return `${main}${lost ? ` 읽지 못한 글자가 ${comma(lost)}자 있습니다.` : ''}`.trim();
}

export const TORN = '끝이 잘린 파일로 보입니다. 다시 받을 수 있으면 다시 받으시고, 아니면 마지막 줄이 맞는지 보세요.';
// 표에서 손본 것
export function tableNotes({ joined, columns, name }, many) {
  const of = why => columns.filter(x => x.why === why).map(x => x.name || '이름 없는 칸');
  const [phone, zip, gone, packed] = ['phone', 'zip', 'gone', 'packed'].map(of);
  const where = many ? `${name}: ` : '';
  return [
    joined.count > 0 && `${where}쉼표 때문에 칸이 밀린 줄 ${comma(joined.count)}개를 바로잡았습니다(${joined.lines.join(', ')}${joined.count > joined.lines.length ? ' …' : ''}번째 줄). 주소나 상품명에 쉼표가 들었는데 따옴표로 묶지 않은 줄입니다.${joined.unsure ? ` 그 가운데 ${comma(joined.unsure)}줄은 어느 칸의 쉼표인지 뚜렷하지 않으니 한번 보세요.` : ''}`,
    phone.length > 0 && `${where}${eul(some(phone))} 보니 맨 앞의 0이 이미 지워져 있어서 0을 붙였습니다.`,
    zip.length > 0 && `${where}${some(zip)}에서 네 자리가 된 우편번호에 0을 붙였습니다.`,
    gone.length > 0 && `${where}${some(gone)}에는 5.68E+11 같은 숫자만 남아 있습니다. 뒷자리는 파일에 없어서 되찾을 수 없으니, 엑셀에서 저장하기 전의 처음 파일로 다시 해 주세요.`,
    packed.length > 0 && `${where}${some(packed)}에는 20261224처럼 붙여 적은 날짜가 들어 있습니다. 표 위에서 ‘날짜’를 고르면 2026-12-24로 바꿔 넣습니다.`,
  ].filter(Boolean);
}
