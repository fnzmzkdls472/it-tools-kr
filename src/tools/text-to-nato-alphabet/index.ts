import { Speakerphone } from '@vicons/tabler';
import { defineTool } from '../tool';
import { translate } from '@/plugins/i18n.plugin';

export const tool = defineTool({
  name: translate('tools.text-to-nato-alphabet.title'),
  title: 'NATO 음성기호 변환, 알파 브라보 찰리 전체 표',
  path: '/text-to-nato-alphabet',
  description: translate('tools.text-to-nato-alphabet.description'),
  keywords: ['string', 'nato', 'alphabet', 'phonetic', 'oral', 'transmission', '포네틱 코드', '음성기호', '통화표', '알파 브라보'],
  component: () => import('./text-to-nato-alphabet.vue'),
  icon: Speakerphone,
});
