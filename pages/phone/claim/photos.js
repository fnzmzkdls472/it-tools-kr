// 접수증의 사진. 다 같은 자리에 둔다
import { photoBox } from '../core/photos.js';

export const box = photoBox('too-liz.claim', '지난 접수증을');
export const { addPhoto, imagesOf, srcOf, sweep } = box;
