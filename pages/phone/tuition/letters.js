// 학부모에게 보낼 글 세 가지. 도구와 안내 글이 함께 쓴다
import { korean } from '../core/day.js';
import { FIRST, bornFrom } from './model.js';

const from = ({ name }) => (name ? `[${name}] ` : '');
const early = (year, kind) => kind === 'study' || year < FIRST;
const born = year => `${bornFrom(year).slice(0, 4)}년 ${korean(bornFrom(year))}`;

// 신청을 받는다고 알릴 때
export function inviting({ shop, kind }, year) {
  return [
    `${from(shop)}${year}년 연말정산에 쓰실 교육비납입증명서를 신청받습니다.`,
    early(year, kind)
      ? '초등학교에 들어가기 전인 아이의 수강료가 공제 대상입니다. 그해에 입학한 아이는 입학하기 전에 내신 것까지입니다.'
      : `${year}년 12월 31일에 초등학교 2학년 이하이거나 9세가 안 된 아이의 수강료가 공제 대상입니다. ${born(year)}부터 태어난 아이는 모두 9세가 안 됩니다.`,
    '필요하신 분은 아이 이름과, 연말정산을 하실 분의 이름을 답장으로 보내 주세요.',
    '주민등록번호는 보내지 마세요. 증명서를 받으신 다음 직접 적으시면 됩니다.',
    shop.phone && `문의 ${shop.phone}`,
  ].filter(Boolean).join('\n');
}

// 증명서를 보낼 때. kid 를 모르면(안내 글) 이름 자리를 비운다
export function handingOver({ shop }, year, name = '○○○') {
  return [
    `${from(shop)}${name} 어린이의 ${year}년 교육비납입증명서를 보내 드립니다.`,
    '신청인 칸의 주민등록번호와 주소, 서명은 직접 적어 주세요. 적으신 다음 연말정산 서류와 함께 회사에 내시면 됩니다.',
    '홈택스 간소화 자료에 저희 이름과 금액이 이미 나와 있으면 이 증명서는 내지 않으셔도 됩니다.',
  ].join('\n');
}

// 공제 대상이 아닌 아이의 학부모가 물을 때
export function declining({ shop, kind }, year, name = '○○○') {
  return [
    `${from(shop)}${year}년 교육비 세액공제는 ${early(year, kind) ? '초등학교에 들어가기 전에 내신 수강료까지만 됩니다.' : '12월 31일에 초등학교 2학년 이하이거나 9세가 안 된 아이의 수강료까지만 됩니다.'}`,
    `${name} 어린이는 여기에 들지 않아서, 증명서를 드려도 공제를 받으시기 어렵습니다.`,
    '자세한 것은 국세상담센터 126에서 물어보실 수 있습니다.',
  ].join('\n');
}
