// 파일을 검사하는 일을 작업자(worker)에게 맡긴다. 큰 파일을 읽는 동안에도 화면이 멈추지 않는다.
// 작업자가 돌릴 글은 쪽에 든 스크립트 그대로다. 새로 받아 오는 것이 없어서 인터넷이 끊겨도 된다
import { answer, reason } from './answer.js';

export class Refused extends Error {}

async function here(bytes, tell) {
  try {
    return await answer(bytes, { tell, rest: () => new Promise(resolve => setTimeout(resolve)) });
  }
  catch (error) {
    throw new Refused(reason(error));
  }
}

// { done: 결과의 약속, stop: 그만두기 }
export function run(code, bytes, tell) {
  let worker, address;
  try {
    address = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    worker = new Worker(address);
  }
  catch {
    return { done: here(bytes, tell), stop: () => {} };
  }
  const stop = () => {
    worker.terminate();
    URL.revokeObjectURL(address);
  };
  const done = new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => {
      if (data.tell) {
        tell(...data.tell);
        return;
      }
      stop();
      data.why ? reject(new Refused(data.why)) : resolve(data.answer);
    };
    worker.onerror = (event) => { // 작업자를 띄우지 못하는 브라우저이거나, 읽다가 기억 자리가 모자랐다
      event.preventDefault();
      stop();
      bytes.length ? here(bytes, tell).then(resolve, reject) : reject(new Refused('big'));
    };
    worker.postMessage(bytes);
  });
  return { done, stop };
}

// 작업자 쪽
export function work(self) {
  self.onmessage = async ({ data }) => {
    try {
      self.postMessage({ answer: await answer(data, { tell: (...args) => self.postMessage({ tell: args }) }) });
    }
    catch (error) {
      self.postMessage({ why: reason(error) });
    }
  };
}
