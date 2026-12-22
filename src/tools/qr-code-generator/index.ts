import { Qrcode } from '@vicons/tabler';
import { defineTool } from '../tool';
import { translate } from '@/plugins/i18n.plugin';

export const tool = defineTool({
  name: translate('tools.qrcode-generator.title'),
  title: 'QR코드 만들기, 주소를 넣어 그림으로 받기',
  path: '/qrcode-generator',
  description: translate('tools.qrcode-generator.description'),
  keywords: ['qr', 'code', 'generator', 'square', 'color', 'link', 'low', 'medium', 'quartile', 'high', 'transparent', '큐알', '큐알코드'],
  component: () => import('./qr-code-generator.vue'),
  icon: Qrcode,
});
