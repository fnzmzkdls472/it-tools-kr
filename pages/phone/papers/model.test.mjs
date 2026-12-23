import { describe, expect, it } from 'vitest';
import { FIELDS, KEYS, MAX, clean, empty, known, labelOf, neededBy } from './model.js';

const kept = data => JSON.stringify({ v: 1, data });
const from = saved => known(key => saved[key] ?? null);

describe('빈 양식에 찍을 가게 정보', () => {
  it('저장된 것이 이상해도 칸마다 글 하나가 되고, 길면 자른다', () => {
    expect(clean({})).toEqual(empty());
    expect(clean({ name: '  보기\n 세탁소 ', tel: 21234567, addr: null, other: '남은 것' })).toEqual({ ...empty(), name: '보기 세탁소' });
    expect(clean({ name: '가'.repeat(99) }).name).toHaveLength(MAX.name);
  });

  it('번호를 읽기 좋게 끊는다. 다 적지 않은 것은 그대로 둔다', () => {
    expect(FIELDS.tel.tidy('0212345678')).toBe('02-1234-5678');
    expect(FIELDS.bizno.tidy('0001234567')).toBe('000-12-34567');
    expect(FIELDS.bizno.tidy('000-12-34567')).toBe('000-12-34567');
    expect(FIELDS.bizno.tidy(' 00012 ')).toBe('00012');
  });

  it('양식에 찍힌 말과 같게 부른다', () => {
    expect(labelOf('laundry', 'name')).toBe('가게 이름');
    expect(labelOf('academy', 'name')).toBe('학원 이름');
    expect(labelOf('dojang', 'owner')).toBe('관장');
    expect(labelOf('academy', 'tel')).toBe('전화번호');
    expect(neededBy([{ what: 'all' }, { what: 'name owner' }])).toEqual(['name', 'tel', 'addr', 'owner']);
    expect(neededBy([])).toEqual([]);
  });

  it('다른 도구에 적어 둔 것을 모은다. 여러 곳에 있으면 앞의 것을 쓰고, 망가진 것은 건너뛴다', () => {
    expect(from({})).toEqual(empty());
    expect(from({
      'too-liz.statement': kept({ me: { name: '보기상사', owner: '김보기', number: '', address: '', phone: '' } }),
      'too-liz.claim': kept({ shop: { name: '보기세탁소', phone: '02-123-4567', place: '보기로 12' } }),
      'too-liz.vehicle': kept({ name: '보기', no: '000-00-00000' }),
      'too-liz.order': '망가진 글',
    })).toEqual({ ...empty(), name: '보기상사', owner: '김보기', tel: '02-123-4567', addr: '보기로 12', bizno: '000-00-00000' });
    expect(from({ 'too-liz.consent': kept({ shop: '보기필라테스', tel: '02-123-4567', about: '' }), 'too-liz.notice': kept({ shop: '다른 이름' }) })).toMatchObject({ name: '보기필라테스', tel: '02-123-4567' });
    for (const key of ['too-liz.notice', 'too-liz.schedule', 'too-liz.closing']) {
      expect(from({ [key]: kept({ shop: '보기카페' }) }).name).toBe('보기카페');
    }
    expect(KEYS).toHaveLength(7);
  });
});
