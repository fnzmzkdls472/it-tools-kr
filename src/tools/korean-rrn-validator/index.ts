import { defineTool } from '../tool';
import CardAccountDetails from '~icons/mdi/card-account-details';

export const tool = defineTool({
  name: '주민등록번호 검증',
  title: '주민등록번호 검증, 유효성 검사로 잘못 적은 번호 찾기',
  path: '/korean-rrn-validator',
  description: '주민등록번호 13자리를 적으면 유효성 검사(체크섬)로 번호 규칙에 맞는지, 생년월일과 만 나이, 성별이 나옵니다. 적은 번호는 어디로도 보내지 않습니다. 2020년 10월부터 새로 받은 번호는 규칙에 맞지 않을 수 있습니다.',
  keywords: ['korean', 'rrn', 'resident', 'registration', 'number', 'validator', '주민등록번호', '주민번호', '검증', '유효성', '생년월일'],
  component: () => import('./korean-rrn-validator.vue'),
  icon: CardAccountDetails,
  createdAt: new Date('2026-06-15'),
});
