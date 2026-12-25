import { Temperature } from '@vicons/tabler';
import { defineTool } from '../tool';
import { translate } from '@/plugins/i18n.plugin';

export const tool = defineTool({
  name: translate('tools.temperature-converter.title'),
  title: '온도 변환기, 화씨 섭씨 바꾸기와 오븐 온도표',
  path: '/temperature-converter',
  description: translate('tools.temperature-converter.description'),
  keywords: [
    'temperature',
    'converter',
    'degree',
    'Kelvin',
    'Celsius',
    'Fahrenheit',
    'Rankine',
    'Delisle',
    'Newton',
    'Réaumur',
    'Rømer',
    '섭씨',
    '화씨',
    '오븐 온도',
  ],
  component: () => import('./temperature-converter.vue'),
  icon: Temperature,
});
