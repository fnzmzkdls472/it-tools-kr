import { Mail } from '@vicons/tabler';
import { defineTool } from '../tool';

export const tool = defineTool({
  name: '이메일 주소 정리기',
  path: '/email-normalizer',
  description: '이메일 주소를 같은 꼴로 맞춰 겹치는 주소를 찾기 쉽게 합니다.',
  keywords: ['email', 'normalizer'],
  component: () => import('./email-normalizer.vue'),
  icon: Mail,
  createdAt: new Date('2024-08-15'),
});
