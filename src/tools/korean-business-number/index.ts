import { defineTool } from '../tool';
import OfficeBuilding from '~icons/mdi/office-building';

export const tool = defineTool({
  name: '사업자등록번호 형식 확인',
  title: '사업자등록번호 유효성 검사(검증), 잘못 적은 번호 찾기',
  path: '/korean-business-number',
  description: '사업자등록번호 10자리를 적으면 유효성 검사(체크섬)를 해서 번호 규칙에 맞는지, 개인인지 법인인지 알려 줍니다. 휴업이나 폐업은 홈택스의 사업자상태 조회에서 볼 수 있습니다.',
  keywords: ['korean', 'business', 'registration', 'number', 'validator', '사업자등록번호', '사업자', '검증', '유효성', '사업자번호', '사업자등록번호 검증', '사업자등록번호 조회'],
  component: () => import('./korean-business-number.vue'),
  icon: OfficeBuilding,
  createdAt: new Date('2026-06-15'),
});
