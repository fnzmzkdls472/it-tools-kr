// @vitest-environment node
// 작업자(worker)에게 맡기는 길과, 못 맡길 때 화면에서 하는 길이 같은 답을 주는지 본다
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Shut } from './book.js';
import { Refused, crew } from './crew.js';

const later = turn => setTimeout(turn, 0);
// 파일 대신 글자 몇 개를 여는 흉내
function session(bytes, { name, tell }) {
  tell('읽기', bytes.length);
  if (name === '못 여는 것') {
    return Promise.reject(new Shut('torn'));
  }
  if (name === '너무 큰 것') {
    return Promise.reject(new RangeError('Invalid array length'));
  }
  return Promise.resolve({
    info: { size: bytes.length, name },
    make: async plan => plan.bad ? Promise.reject(new Error('뜻밖의 일')) : { made: plan.as },
  });
}
const { hire, work } = crew(session);

// 진짜 작업자처럼 따로 돌고 말로만 주고받는다. how: 'ok' 잘 됨, 'dead' 만들자마자 죽음, 'late' 첫 답을 준 뒤에 죽음
function stub(how) {
  const made = [];
  vi.stubGlobal('Worker', class {
    constructor() {
      if (how === 'none') {
        throw new Error('작업자를 못 씁니다');
      }
      made.push(this);
      this.stopped = false;
      this.self = { postMessage: data => later(() => this.stopped || this.onmessage({ data: structuredClone(data) })) };
      work(this.self);
    }

    postMessage(data) {
      const dead = how === 'dead' || (how === 'late' && data.plan);
      later(() => dead ? this.onerror({ preventDefault() {} }) : this.self.onmessage({ data: structuredClone(data) }));
    }

    terminate() {
      this.stopped = true;
    }
  });
  return made;
}
afterEach(() => vi.unstubAllGlobals());
const BYTES = Uint8Array.of(1, 2, 3);

describe('파일을 여는 일을 맡기기', () => {
  it.each([['작업자가 할 때', 'ok', 'code'], ['스크립트를 모를 때', 'ok', ''], ['작업자를 못 만들 때', 'none', 'code'], ['작업자가 뜨지 못할 때', 'dead', 'code'], ['만들다가 작업자가 죽을 때', 'late', 'code']])('%s', async (_, how, code) => {
    const made = stub(how);
    const told = [];
    const one = hire(code, BYTES, (...x) => told.push(x), { name: '장부' });
    expect(await one.info).toEqual({ size: 3, name: '장부' });
    expect(await one.make({ as: 'whole' })).toEqual({ made: 'whole' });
    expect(await one.make({ as: 'bare' })).toEqual({ made: 'bare' });
    expect(told[0]).toEqual(['읽기', 3]);
    expect(made.length).toBe(how === 'none' || !code ? 0 : 1);
    one.stop();
    made.forEach(x => expect(x.stopped).toBe(true));
  });

  it.each([['ok'], ['none']])('못 여는 까닭이 그대로 온다(%s)', async (how) => {
    stub(how);
    const why = name => hire('code', BYTES, undefined, { name }).info.catch(error => [error instanceof Refused, error.message]);
    expect(await why('못 여는 것')).toEqual([true, 'torn']);
    expect(await why('너무 큰 것')).toEqual([true, 'big']);
    const one = hire('code', BYTES, undefined, { name: '장부' });
    expect(await one.make({ bad: true }).catch(error => error.message)).toBe('other');
    expect(await one.make({ as: 'whole' })).toEqual({ made: 'whole' }); // 한 번 틀려도 다시 할 수 있다
  });

  it('그만두면 뒤늦은 답이 오지 않는다', async () => {
    const [worker] = [stub('ok')];
    const one = hire('code', BYTES, undefined, { name: '장부' });
    let answered = false;
    one.info.then(() => {
      answered = true;
    });
    one.stop();
    await new Promise(resolve => setTimeout(resolve, 20));
    expect([answered, worker[0].stopped]).toEqual([false, true]);
  });
});
