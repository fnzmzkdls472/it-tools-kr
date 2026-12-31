// 연봉 계산기(타입스크립트)가 numbers.js 를 읽을 때 쓰는 모양. 값은 적지 않는다
type Rate = [times: number, by: number];

interface Limits {
  least: number
  most: number
}

export const YEARS: Record<2026 | 2027, { wage: number } & Record<'pension' | 'health' | 'care' | 'job' | 'boss' | 'steady', Rate>>;
export const HEALTH: Record<2026 | 2027, Limits>;
export const PENSION: ({ from: string } & Limits)[];
export function pensionAt(month: string): { from: string } & Limits;
