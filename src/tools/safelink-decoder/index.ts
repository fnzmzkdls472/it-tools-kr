import { Mailbox } from '@vicons/tabler';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: 'Outlook SafeLink 풀기',
  path: '/safelink-decoder',
  description: 'Outlook SafeLink 주소에서 원래 주소를 꺼냅니다.',
  keywords: ['아웃룩', 'outlook', 'safelink', 'decoder'],
  component: () => import('./safelink-decoder.vue'),
  icon: Mailbox,
  createdAt: new Date('2024-03-11'),
});
