import { defineTool } from '../tool';
import CashMultiple from '~icons/mdi/cash-multiple';

export const tool = defineTool({
  name: '연봉 실수령액 계산기',
  title: '연봉 실수령액 계산기 2027, 월급 세후 금액과 4대보험',
  path: '/korean-salary-calculator',
  description: '연봉을 넣으면 4대보험료와 소득세를 뺀 월 실수령액과 연 실수령액을 추정합니다. 2026년과 2027년 중에서 고를 수 있습니다.',
  keywords: ['korean', 'salary', 'net', 'calculator', '연봉', '실수령액', '실수령', '월급 계산기', '세후', '4대보험', '세금'],
  component: () => import('./korean-salary-calculator.vue'),
  icon: CashMultiple,
  createdAt: new Date('2026-06-16'),
});
