import { Percentage } from '@vicons/tabler';
import { defineTool } from '../tool';
import { translate } from '@/plugins/i18n.plugin';

export const tool = defineTool({
  name: translate('tools.percentage-calculator.title'),
  title: '퍼센트 계산기, 할인율과 증감률 계산',
  path: '/percentage-calculator',
  description: translate('tools.percentage-calculator.description'),
  keywords: ['percentage', 'calculator', 'calculate', 'value', 'number', '%', '백분율', '할인율', '비율', '증감률'],
  component: () => import('./percentage-calculator.vue'),
  icon: Percentage,
  createdAt: new Date('2023-06-18'),
});
