// 화면에 보일 말. 무엇이 되었고 무엇을 보아야 하는지만 적는다
import { refusal } from '../rescue/words.js';

export const comma = n => n.toLocaleString('ko-KR');
export const short = name => name.length > 34 ? `${name.slice(0, 22)}…${name.slice(-10)}` : name;

// 흔히 쓰는 택배사. 적을 때 골라 넣게 한다. 다른 이름을 적어도 된다
export const COURIERS = ['CJ대한통운', '한진택배', '롯데택배', '우체국택배', '로젠택배', '경동택배', '대신택배', '일양로지스'];

export const ROLES = [
  ['orders', '주문 파일'],
  ['form', '택배사 양식'],
  ['tracks', '송장번호가 든 파일'],
  ['upload', '송장 올리는 양식'],
  ['none', '쓰지 않기'],
];

const REPAIR = '‘안 열리는 엑셀 파일 살리기’에서 먼저 살린 다음 넣어 주세요.';
// 읽지 못한 파일. 무엇이고 어떻게 하면 되는지
export function closed(why) {
  return {
    xls: '옛 엑셀 파일인데 속을 읽지 못했습니다. 엑셀에서 열어 .xlsx 로 저장한 다음 넣어 주세요.',
    cipher: '여기서 풀 수 없는 옛 방식으로 잠근 파일입니다. 엑셀에서 열어 비밀번호를 없애고 저장한 다음 넣어 주세요.',
    zip: `엑셀 파일이 깨져 있습니다. ${REPAIR}`,
    torn: `엑셀 파일이 깨져 있습니다. ${REPAIR}`,
    empty: '속이 비어 있는 파일입니다. 받은 곳에서 다시 받아 주세요.',
    zeros: '속이 비어 있는 파일입니다. 받은 곳에서 다시 받아 주세요.',
    packed: '압축 파일입니다. 압축을 푼 다음, 그 안의 엑셀 파일을 넣어 주세요.',
    other: '엑셀 파일이 아닙니다. 압축 파일이면 먼저 풀고, 그 안의 엑셀 파일을 넣어 주세요.',
    json: '엑셀이 아니라 오류 글이 저장되었습니다. 그 사이트에 다시 로그인해서 받아 주세요.',
    blank: '적힌 것이 없는 파일입니다. 받은 곳에서 기간이나 조건을 다시 보고 받아 주세요.',
    page: '엑셀이 아니라 웹 화면이 저장되었습니다. 그 사이트에 다시 로그인해서 받아 주세요.',
    xlsb: '엑셀 바이너리 파일(.xlsb)은 읽지 못합니다. 엑셀에서 .xlsx 로 저장한 다음 넣어 주세요.',
    long: '글이 든 줄이 6만 줄을 넘는 파일입니다. 기간을 나누어 받은 다음 넣어 주세요.',
    big: '파일이 너무 커서 읽지 못했습니다. 컴퓨터에서 다시 해 보세요.',
  }[why] ?? (({ title, text }) => `${title}. ${text[0] ?? ''}`)(refusal({ why, size: 0, right: '' }));
}

export const ASIDE = { cancel: '취소, 반품이거나 입금 전', sent: '이미 보낸 것', twice: '다른 파일에도 있는 같은 주문' };

const names = (list, most = 6) => `${list.slice(0, most).map(([name, why]) => why ? `${name}(${why})` : name).join(', ')}${list.length > most ? ` 밖에 ${comma(list.length - most)}분` : ''}`;
// 보내기 전에 볼 것: [무엇, 누구, 어떻게]
export function doubtText({ kind, list }) {
  const who = names(list);
  return {
    phone: ['전화번호가 없거나 자릿수가 이상합니다', who, '쇼핑몰에서 번호를 다시 보세요.'],
    address: ['주소에 번지가 없습니다', who, '주소가 다 적혔는지 보세요.'],
    shrunk: ['주문번호의 뒷자리가 사라진 파일입니다', who, '5.68E+11 처럼 줄어든 번호는 되돌릴 수 없습니다. 쇼핑몰에서 파일을 새로 받아 엑셀에서 저장하지 말고 넣어 주세요.'],
    pay: ['착불로 적힌 주문입니다', who, '운임 칸을 분마다 따로 적어야 하면 받은 파일에서 고치세요.'],
    claim: ['수량이 바뀌었거나 취소를 묻는 주문입니다', who, '쇼핑몰에서 먼저 보세요.'],
    near: ['같은 분일 수도 있습니다', who, '조금 다르게 적혀 있어서 따로 두었습니다. 한 상자로 보내려면 받은 파일에서 한 줄을 지우세요.'],
    far: ['제주와 울릉도로 가는 것입니다', who, '운임이 더 붙는지 보세요. 다른 섬은 여기서 가려내지 못합니다.'],
    picture: ['배송 메시지의 그림 문자를 뺐습니다', who, '택배사 프로그램에서 글자가 깨질 수 있어서입니다.'],
  }[kind];
}

export function title({ live, aside, boxes, form, got, tracks, waiting }) {
  if (got) {
    const done = got.numbers.filter(Boolean).length;
    return done ? `주문 ${comma(live.length)}줄 가운데 ${comma(done)}줄에 송장번호를 붙였습니다` : '아직 붙인 송장번호가 없습니다';
  }
  if (live.length) {
    return form ? `${comma(boxes.length)}건을 ${form.basic ? '표 하나로' : '택배사 양식으로'} 옮겼습니다` : `주문 ${comma(live.length)}줄을 읽었습니다`;
  }
  return waiting ? '비밀번호를 적어 주세요' : aside.length ? '새로 보낼 주문이 없습니다' : tracks.length ? '주문 파일도 넣어 주세요' : form ? '양식을 읽었습니다. 이제 주문 파일을 넣어 주세요' : '주문을 찾지 못했습니다';
}

// 상자 하나에 든 것을 한 줄로: '제주 감귤 5kg 밖에 1가지'
export const packed = items => `${items[0]}${items.length > 1 ? ` 밖에 ${items.length - 1}가지` : ''}`;

// 유료 쪽으로 넘길 글. 파일의 이름이나 주문은 넣지 않고 개수만 적는다
export function daily({ orders, live, boxes }) {
  const kinds = Array.from(new Set(orders.map(x => x.file.info.type)));
  return [
    '날마다 이런 일을 합니다.',
    `- 쇼핑몰 주문 파일 ${orders.length}개(${kinds.join(', ')}), 주문 ${comma(live.length)}줄, 택배 ${comma(boxes.length)}건`,
    '',
    '붙여 넣으면 이렇게 나오는 엑셀을 만들고 싶습니다. (예: 공급처마다 나눈 발주서, 하루 정산표, 남은 재고)',
    '',
  ].join('\n');
}
