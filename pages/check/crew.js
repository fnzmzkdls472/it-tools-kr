// 파일을 여는 일과 바꾸는 일을 작업자(worker)에게 맡긴다. 작업자를 못 쓰는 곳에서는 여기서 한다.
// 작업자가 돌릴 글은 쪽에 든 스크립트 그대로다. 새로 받아 오는 것이 없어서 인터넷이 끊겨도 된다
import { reason } from './answer.js';

export class Refused extends Error {}
const rest = () => new Promise(resolve => setTimeout(resolve));

// session(바이트, { tell, rest, …더 줄 것 }) → { info, make(고른 것) }
export function crew(session) {
  function here(bytes, tell, more) {
    const opened = session(bytes, { ...more, tell, rest });
    const safe = promise => promise.catch((error) => {
      throw new Refused(reason(error));
    });
    return { info: safe(opened.then(x => x.info)), make: plan => safe(opened.then(x => x.make(plan))), stop: () => {} };
  }

  // { info: 찾은 것의 약속, make(고른 것): 바꾼 파일의 약속, stop: 그만두기 }
  function hire(code, bytes, tell = () => {}, more = {}) {
    let worker, address;
    try {
      if (!code) {
        return here(bytes, tell, more);
      }
      address = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      worker = new Worker(address);
    }
    catch {
      return here(bytes, tell, more);
    }
    const waiting = new Map();
    let [turn, local] = [0, null];
    const stop = () => {
      worker.terminate();
      URL.revokeObjectURL(address);
    };
    const ask = (what, again) => {
      if (local) {
        return again(local);
      }
      turn += 1;
      const id = turn;
      return new Promise((resolve, reject) => {
        waiting.set(id, { resolve, reject, again });
        worker.postMessage({ id, ...what });
      });
    };
    worker.onmessage = ({ data }) => {
      if (data.tell) {
        tell(...data.tell);
        return;
      }
      const { resolve, reject } = waiting.get(data.id);
      waiting.delete(data.id);
      data.why ? reject(new Refused(data.why)) : resolve(data.value);
    };
    worker.onerror = (event) => { // 작업자를 띄우지 못하는 브라우저이거나, 기억 자리가 모자랐다
      event.preventDefault?.();
      stop();
      local = here(bytes, tell, more);
      waiting.forEach(({ resolve, reject, again }) => again(local).then(resolve, reject));
      waiting.clear();
    };
    return {
      info: ask({ bytes, more }, one => one.info),
      make: plan => ask({ plan }, one => one.make(plan)),
      stop,
    };
  }

  // 작업자 쪽
  function work(self) {
    let opened;
    self.onmessage = async ({ data: { id, bytes, more, plan } }) => {
      try {
        opened ??= session(bytes, { ...more, tell: (...args) => self.postMessage({ tell: args }) });
        const one = await opened;
        self.postMessage({ id, value: plan ? await one.make(plan) : one.info });
      }
      catch (error) {
        self.postMessage({ id, why: reason(error) });
      }
    };
  }
  return { hire, work };
}
