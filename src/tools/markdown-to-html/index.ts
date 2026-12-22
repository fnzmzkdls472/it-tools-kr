import { Markdown } from '@vicons/tabler';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: 'Markdown → HTML',
  path: '/markdown-to-html',
  description: 'Markdown을 HTML로 바꿉니다. PDF로 인쇄할 수도 있습니다.',
  keywords: ['마크다운', 'markdown', 'html', 'converter', 'pdf'],
  component: () => import('./markdown-to-html.vue'),
  icon: Markdown,
  createdAt: new Date('2024-08-25'),
});
