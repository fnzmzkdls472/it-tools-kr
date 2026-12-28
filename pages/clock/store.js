// 다음 달에 다시 고르지 않게 이 브라우저에 남겨 두는 것: 세는 규칙뿐이다. 이름과 시각은 남기지 않는다
import { isDay } from '../phone/core/day.js';
import { RULES } from './count.js';

const KEY = 'too-liz.clock';
const isMinute = (x, most = 2880) => Number.isInteger(x) && x >= 0 && x <= most;
const isPairs = most => x => Array.isArray(x) && x.length > 0 && x.length <= 6 && x.every(y => Array.isArray(y) && y.length === 2 && y.every(z => isMinute(z, most)));
const isFlag = x => typeof x === 'boolean';
const isClock = x => x === null || isMinute(x, 1439);
const TESTS = {
  rest: x => ['none', 'stay', 'each', 'clock'].includes(x),
  steps: isPairs(1440),
  each: x => isMinute(x, 600),
  at: isPairs(1439),
  file: isFlag,
  dark: isFlag,
  day: x => isMinute(x, 1440) && x > 0,
  week: x => isMinute(x, 10080) && x > 0,
  start: x => Number.isInteger(x) && x >= 0 && x < 7,
  off: x => Array.isArray(x) && x.every(y => Number.isInteger(y) && y >= 0 && y < 7),
  red: isFlag,
  dates: x => Boolean(x) && typeof x === 'object' && !Array.isArray(x) && Object.entries(x).every(([day, on]) => isDay(day) && isFlag(on)),
  zero: isFlag,
  apart: isFlag,
  from: isClock,
  until: isClock,
  late: isFlag,
};
const DATES = 60; // 하루씩 고른 휴일은 새것부터 이만큼만 남긴다
export function clean(data) {
  const all = { ...RULES, ...Object.fromEntries(Object.entries(TESTS).filter(([key, test]) => data?.[key] !== undefined && test(data[key])).map(([key]) => [key, data[key]])) };
  return { ...all, dates: Object.fromEntries(Object.entries(all.dates).sort().slice(-DATES)) };
}

export function load() {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY));
    return kept ? { rules: clean(kept), kept: true } : { rules: { ...RULES }, kept: false };
  }
  catch {
    return { rules: { ...RULES }, kept: false }; // 저장이 막힌 브라우저이거나 남은 것이 깨졌다
  }
}
export function save(rules) {
  try {
    localStorage.setItem(KEY, JSON.stringify(clean(rules)));
  }
  catch {
    // 저장이 막힌 브라우저에서는 이번에만 쓴다
  }
}
export function forget() {
  try {
    localStorage.removeItem(KEY);
  }
  catch {
    // 남은 것도 없다
  }
}
