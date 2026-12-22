import { defineTool } from '../tool';
import FilePdfBox from '~icons/mdi/file-pdf-box';

export const tool = defineTool({
  name: '사진 PDF 변환',
  title: '사진 PDF 변환, JPG 여러 장을 PDF 하나로',
  path: '/image-to-pdf',
  description: '사진 여러 장을 고르면 PDF 하나로 묶어 줍니다. 사진은 다른 곳으로 보내지 않고, 쓰시는 휴대폰이나 컴퓨터 안에서만 묶습니다.',
  keywords: ['image', 'pdf', 'converter', 'jpg', 'png', 'jpg pdf 변환', '이미지 pdf', '이미지 PDF 변환기', '사진 pdf', 'png pdf', 'pdf 변환'],
  component: () => import('./image-to-pdf.vue'),
  icon: FilePdfBox,
  createdAt: new Date('2026-06-17'),
});
