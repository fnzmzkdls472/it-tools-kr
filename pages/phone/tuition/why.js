// 명단을 읽으면서 헷갈린 것을 사람에게 알리는 말
import { closed } from '../../ship/words.js';
import { comma } from '../core/money.js';
import { FIRST, bornFrom, monthsText } from './model.js';

const won = n => `${comma(n)}원`;

// 아이 하나에 붙은 까닭(roster 의 doubts) 하나를 한 줄로
export function doubtText(x) {
  return {
    refund: () => '돌려준 돈을 뺐습니다. 남은 금액이 맞는지 보세요.',
    fee: () => `${monthsText(x.months)}은 냈다는 표시만 있고 금액이 없습니다.`,
    odd: () => `읽지 못한 칸이 있습니다: ${x.list.map(({ month, text }) => `${month}월의 '${text}'`).join(', ')}. 낸 돈이면 적어 주세요.`,
    none: () => '낸 돈이 없습니다.',
    sum: () => `장부에 적힌 합계는 ${won(x.told)}입니다. 읽은 것과 다릅니다.`,
    size: () => `${won(x.won)}이 맞는지 보세요. 한 달 수강료치고 너무 적거나 많습니다.`,
    same: () => '이름이 같은 아이가 또 있습니다.',
    joined: () => '이름이 같은 여러 줄을 한 아이로 더했습니다. 다른 아이면 나누어 적으세요.',
    two: () => `한 칸에 두 아이가 적혀 있습니다(${x.text}). 따로 적어 주세요.`,
    enter: () => '한 해 합계라서 입학하기 전에 낸 돈만 가리지 못했습니다. 1월과 2월에 낸 것만 적어 주세요.',
  }[x.kind]();
}

// 명단을 어떻게 읽었는지
export function howText({ how, month }) {
  return {
    months: '한 줄에 한 아이씩, 달마다 낸 돈이 적힌 장부로 읽었습니다.',
    log: '낼 때마다 한 줄씩 적은 장부로 읽고, 돈을 낸 달마다 모았습니다.',
    sheet: month ? `${month}월 한 달 명단으로 읽었습니다.` : '달마다 따로 적은 명단으로 읽고, 아이마다 한 해로 모았습니다.',
    fee: '금액이 하나씩 적힌 명단으로 읽었습니다.',
    names: '이름만 적힌 명단으로 읽었습니다. 한 달 수강료와 낸 달을 적어 주세요.',
  }[how];
}

// 읽지 못한 파일. 무엇이고 어떻게 하면 되는지
export function shutText(why) {
  return {
    empty: '속이 비어 있는 파일입니다. 다른 파일을 골라 주세요.',
    zeros: '속이 비어 있는 파일입니다. 다른 파일을 골라 주세요.',
    blank: '적힌 것이 없는 파일입니다. 다른 파일을 골라 주세요.',
    long: '글이 든 줄이 6만 줄을 넘는 파일입니다. 한 해씩 나누어 저장한 다음 넣어 주세요.',
  }[why] ?? closed(/^[a-z]+$/.test(why) ? why : 'torn');
}

// 공제되는 아이. 2025년까지는 초등학교에 들어가기 전인 아이만 된다
export function whoText(year, kind) {
  if (kind === 'study' || year < FIRST) {
    return '초등학교에 들어가기 전인 아이만 공제됩니다. 그해에 입학한 아이는 입학하기 전에 낸 것까지입니다.';
  }
  const [y, m, d] = bornFrom(year).split('-').map(Number);
  return `${year}년 12월 31일에 9세가 안 됐거나(${y}년 ${m}월 ${d}일부터 태어난 아이) 초등학교 2학년 이하인 아이가 공제됩니다.`;
}
