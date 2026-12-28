// 전산이나 단말기에서 내려받은 표의 영어 줄임말 이름표를 조각으로 나누어 읽는다: EMP_NM, WORK_YMD, IN_TM, restMin
const PARTS = new Map(Object.entries({
  who: 'emp employee user usr staff person psn worker member mem ac att_user',
  name: 'nm name knm kname',
  id: 'no id cd code num number sn',
  date: 'ymd dt date day',
  at: 'dttm datetime dtm',
  time: 'tm time hm hms hhmm clock clk',
  in: 'in start strt st begin bgn from gtw gtwk attend atnd arrive arrv arrival on first',
  out: 'out end ed finish fin leave lv lvwk off to depart departure last',
  rest: 'rest rst break brk lunch',
  dept: 'dept department org team div division part branch store shop site',
  work: 'work wrk wk duty punch att attd attendance real act actual labor shift',
  min: 'min mins mm minute minutes',
  hour: 'hr hrs hour hours h',
  total: 'total tot sum net',
  plan: 'plan planned sched schd schedule scheduled std',
  note: 'note notes memo remark remarks rmk desc comment reason',
  kind: 'type gb gbn kind mode state status stat',
}).flatMap(([part, words]) => words.split(' ').map(x => [x, part])));

// { role, group, unit } 또는 null
export function abbrOf(given) {
  if (!/^[\s*[(]*[A-Za-z][\w\s./()*-]*$/.test(given)) {
    return null;
  }
  const words = given.replace(/([a-z])(?=[A-Z])/g, '$1_').toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const list = words.map(x => PARTS.get(x));
  if (words.length < 2 || words.length > 5 || list.some(x => !x)) {
    return null;
  }
  const has = (...parts) => parts.some(x => list.includes(x));
  return { role: roleIn(has), group: has('plan') ? 'plan' : '', unit: has('min') ? 'min' : has('hour') ? 'hour' : '' };
}
function roleIn(has) {
  if (has('dept')) {
    return 'dept';
  }
  if (has('name')) {
    return 'name';
  }
  if (has('id')) {
    return has('who') ? 'id' : 'skip';
  }
  if (has('note')) {
    return 'word';
  }
  if (has('kind')) {
    return 'mode';
  }
  if (has('rest')) {
    return has('in') ? 'restin' : has('out') ? 'restout' : 'break';
  }
  if (has('in', 'out') && !(has('in') && has('out'))) {
    return has('date') ? has('in') ? 'date' : 'dateout' : has('in') ? 'in' : 'out';
  }
  return has('date') ? 'date' : has('at') ? 'at' : has('work', 'total') && has('time', 'min', 'hour') ? 'told' : 'skip';
}
