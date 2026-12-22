import { Language } from '@vicons/tabler';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: '정규식 시험기',
  path: '/regex-tester',
  description: '정규식이 글에서 무엇을 찾는지 바로 봅니다.',
  keywords: ['regex', 'tester', 'sample', 'expression'],
  component: () => import('./regex-tester.vue'),
  icon: Language,
  createdAt: new Date('2024-09-20'),
});
