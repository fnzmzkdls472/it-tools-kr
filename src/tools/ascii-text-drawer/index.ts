import { Artboard } from '@vicons/tabler';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: 'ASCII 글자 그림 만들기',
  path: '/ascii-text-drawer',
  description: '적은 글자를 여러 글꼴의 ASCII 그림으로 바꿉니다.',
  keywords: ['아스키', 'ascii', 'asciiart', 'text', 'drawer'],
  component: () => import('./ascii-text-drawer.vue'),
  icon: Artboard,
  createdAt: new Date('2024-03-03'),
});
