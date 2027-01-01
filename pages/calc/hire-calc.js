// 직원 한 명에게 한 달에 드는 돈: 월급, 사장님 몫의 4대보험료, 산재보험료, 쌓아 둘 퇴직금. 칸의 움직임은 hire.js, 글은 hire.mjs 에 있다
// 4대보험 요율과 상한은 wage/numbers.js 에서 가져온다
// 산재보험료율: 고용노동부 '2027년도 사업종류별 산재보험료율' 고시(2026년 12월 31일, 안은 공고 제2026-584호의 붙임에서 읽음). 천분율이고 출퇴근 재해 0.6 을 더한다. 해마다 12월 말에 새로 나온다
import { cuts } from '../wage/rates.js';

export const HURT = 0.6;
export const WORKS = [ // [이름, 천분율]
  ['음식점, 가게, 숙박', 8],
  ['학원, 병원, 헬스장', 6],
  ['그 밖의 서비스', 8],
  ['음식 만드는 공장', 16],
  ['건설', 35],
  ['운수', 18],
];

const ten = x => Math.floor(Math.round(x * 1000) / 10000) * 10;

// pay: 세금이 붙는 월급, meal: 세금이 안 붙는 식대, work: WORKS 의 차례, retire: 퇴직금을 쌓는지
export function hire({ pay, meal = 0, work = 0, retire = true, year = 2027, month }) {
  const c = cuts({ year, month, told: pay, paid: pay, total: pay + meal });
  const parts = { pension: c.pension, health: c.health, care: c.care, job: c.boss - c.pension - c.health - c.care };
  const hurt = ten(pay * (WORKS[work][1] + HURT) / 1000);
  const later = retire ? Math.ceil((pay + meal) * 240 / 209 / 12) : 0; // 한 해에 통상임금 30일 치(하루 8시간)다. 월급은 209시간 치라 한 달 월급보다 15%쯤 많다. 평균임금이 이보다 적으면 통상임금으로 준다(근로기준법 제2조 제2항)
  const boss = c.boss + hurt;
  const total = pay + meal + boss + later;
  return { ...parts, hurt, boss, later, total, year: total * 12, sent: pay + meal - c.sum, cut: c.sum, times: total / (pay + meal) };
}
