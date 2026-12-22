import { defineTool } from '../tool';
import Calculator from '~icons/mdi/calculator';

export const tool = defineTool({
  name: '부가세 계산기',
  title: '부가세 계산기, 부가세 포함과 별도 금액 계산',
  path: '/korean-vat-calculator',
  description: '공급가액을 넣으면 부가세와 합계금액이, 합계금액을 넣으면 공급가액과 부가세가 나옵니다. 부가세율 10%로 계산합니다.',
  keywords: ['세금', 'korean', 'vat', 'tax', 'calculator', '부가세', '부가가치세', '공급가액', '계산기', '역산'],
  component: () => import('./korean-vat-calculator.vue'),
  icon: Calculator,
  createdAt: new Date('2026-06-15'),
});
