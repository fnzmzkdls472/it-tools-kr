import { Hourglass } from '@vicons/tabler';
import { defineTool } from '../tool';
import { translate } from '@/plugins/i18n.plugin';

export const tool = defineTool({
  name: translate('tools.eta-calculator.title'),
  title: '예상 소요 시간 계산기, 걸리는 시간과 끝나는 때 셈하기',
  path: '/eta-calculator',
  description: translate('tools.eta-calculator.description'),
  keywords: ['eta', 'calculator', 'estimated', 'time', 'arrival', 'average', '예상 시간', '소요 시간', '걸리는 시간'],
  component: () => import('./eta-calculator.vue'),
  icon: Hourglass,
});
