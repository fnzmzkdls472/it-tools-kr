const DAYS = ['일', '월', '화', '수', '목', '금', '토'];

// 걸리는 시간. 1분이 넘으면 초 아래는 적지 않는다
export function formatMsDuration(duration: number) {
  if (!Number.isFinite(duration)) {
    return '';
  }
  const all = Math.round(duration);
  if (all < 1000) {
    return `${all}밀리초`;
  }
  const seconds = Math.round(all / 1000);
  const parts: [number, string][] = [
    [Math.floor(seconds / 86400), '일'],
    [Math.floor(seconds / 3600) % 24, '시간'],
    [Math.floor(seconds / 60) % 60, '분'],
    [seconds % 60, '초'],
  ];
  return parts.filter(([count]) => count > 0).map(([count, unit]) => `${count}${unit}`).join(' ');
}

const dayOf = (time: Date) => new Date(time.getFullYear(), time.getMonth(), time.getDate()).getTime();

// 끝나는 때. 가까우면 '내일 오전 9시 5분', 멀면 '12월 28일 (월) 오후 1시'
export function formatEnd(end: Date, now: Date) {
  if (Number.isNaN(end.getTime())) {
    return '';
  }
  const hour = end.getHours();
  const minute = end.getMinutes();
  const time = `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}시${minute ? ` ${minute}분` : ''}`;
  const near = ['어제', '오늘', '내일', '모레'][Math.round((dayOf(end) - dayOf(now)) / 86400000) + 1];
  const year = end.getFullYear() === now.getFullYear() ? '' : `${end.getFullYear()}년 `;
  return `${near ?? `${year}${end.getMonth() + 1}월 ${end.getDate()}일 (${DAYS[end.getDay()]})`} ${time}`;
}
