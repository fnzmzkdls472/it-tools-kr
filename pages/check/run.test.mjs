// 작업자(worker)에게 맡기는 일: 다 읽었을 때, 못 읽었을 때, 작업자를 띄우지 못하는 브라우저일 때
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { make } from './make.mjs';
import { Refused, run, work } from './run.js';

const FILE = make({ 표: { rows: [[1, 0, { f: 'A1/B1', e: '#DIV/0!' }]] } });
const [revoked, workers] = [[], []];
const last = () => workers[workers.length - 1];

beforeEach(() => {
  revoked.length = 0;
  vi.stubGlobal('Worker', class {
    constructor(address) {
      Object.assign(this, { address, stopped: false, sent: [] });
      workers.push(this);
    }

    postMessage(bytes) {
      this.sent.push(bytes);
    }

    terminate() {
      this.stopped = true;
    }
  });
  URL.createObjectURL = () => 'blob:1';
  URL.revokeObjectURL = address => revoked.push(address);
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete URL.createObjectURL;
  delete URL.revokeObjectURL;
});

it('작업자가 보낸 말과 답을 넘기고, 끝나면 치운다', async () => {
  const told = [];
  const { done } = run('글', FILE, (...args) => told.push(args));
  expect(last().sent).toEqual([FILE]);
  last().onmessage({ data: { tell: [0, 1, '표'] } });
  last().onmessage({ data: { answer: { cards: [] } } });
  expect(await done).toEqual({ cards: [] });
  expect([told, last().stopped, revoked]).toEqual([[[0, 1, '표']], true, ['blob:1']]);
});

it('못 읽은 까닭을 넘긴다', async () => {
  const { done } = run('글', FILE, () => {});
  last().onmessage({ data: { why: 'password' } });
  const error = await done.catch(x => x);
  expect(error).toBeInstanceOf(Refused);
  expect(error.message).toBe('password');
});

it('작업자가 죽으면 이 화면에서 읽는다', async () => {
  const { done } = run('글', FILE, () => {});
  const event = { preventDefault: vi.fn() };
  last().onerror(event);
  expect((await done).cards.map(x => x.id)).toEqual(['error']);
  expect(event.preventDefault).toHaveBeenCalled();
});

it('작업자를 만들 수 없으면 처음부터 이 화면에서 읽는다', async () => {
  vi.stubGlobal('Worker', undefined);
  const { done, stop } = run('글', FILE, () => {});
  stop();
  expect((await done).cards).toHaveLength(1);
});

it('작업자 쪽: 읽는 시트를 알리고 답을 보낸다. 못 읽으면 까닭을 보낸다', async () => {
  const self = { sent: [], postMessage: x => self.sent.push(structuredClone(x)) };
  work(self);
  await self.onmessage({ data: FILE });
  expect(self.sent.map(x => Object.keys(x)[0])).toEqual(['tell', 'answer']);
  expect(self.sent[0].tell).toEqual([0, 1, '표']);
  self.sent.length = 0;
  await self.onmessage({ data: new Uint8Array(0) });
  expect(self.sent).toEqual([{ why: 'empty' }]);
});
