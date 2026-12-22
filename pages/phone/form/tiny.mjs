// 시험할 때만 쓴다. 적는 칸과 그릴 것만 주면 나머지를 채워 정의를 만든다
export function tiny(fields, draw = [], more = {}) {
  return {
    name: '시험',
    v: 1,
    size: 'A4',
    file: '시험',
    list: ['', '', ''],
    ask: [{ title: '묶음', fields }],
    pages: [{ draw }],
    example: {},
    ...more,
  };
}
