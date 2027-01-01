import { ArrowsShuffle } from '@vicons/tabler';
import { defineTool } from '../tool';
import { translate } from '@/plugins/i18n.plugin';

export const tool = defineTool({
  name: translate('tools.token-generator.title'),
  title: '비밀번호 생성기, 무작위 토큰 만들기',
  path: '/token-generator',
  description: translate('tools.token-generator.description'),
  keywords: ['token', 'random', 'string', 'alphanumeric', 'symbols', 'number', 'letters', 'lowercase', 'uppercase', 'password', '비밀번호', '비밀번호 만들기', '패스워드'],
  component: () => import('./token-generator.tool.vue'),
  icon: ArrowsShuffle,
});
