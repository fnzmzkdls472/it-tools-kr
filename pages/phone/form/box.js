// 자료를 넣어 두는 곳. 이 휴대폰(IndexedDB)이거나, 저장이 안 될 때 잠시 들고 있는 메모리다. 둘은 쓰는 법이 같다.
const STORES = ['docs', 'pictures', 'rest', 'before'];
const SLOW = 4000; // 열다가 멈추는 브라우저가 있어서, 이만큼 기다려도 안 되면 저장 없이 간다

// all(어디) 는 [[이름, 값], …], keys(어디) 는 이름들, get(어디, 이름) 은 값. write([[어디, 이름, 값], …]) 는 값이 없으면(undefined) 지운다
export async function disk(name) {
  const open = () => new Promise((resolve, reject) => {
    setTimeout(reject, SLOW);
    const ask = indexedDB.open(name, 1);
    ask.onupgradeneeded = () => STORES.forEach(store => ask.result.createObjectStore(store));
    ask.onsuccess = () => resolve(ask.result);
    ask.onerror = () => reject(ask.error);
  });
  let db = await open();

  // 한 번에 모두 되거나 하나도 안 된다. 아이폰은 창을 오래 덮어 두면 연결을 끊어서, 안 되면 다시 열어 한 번 더 한다
  async function deal(mode, work, again = true) {
    try {
      const all = db.transaction(STORES, mode);
      const answer = work(store => all.objectStore(store));
      await new Promise((resolve, reject) => {
        all.oncomplete = resolve;
        all.onabort = () => reject(all.error);
      });
      return answer;
    }
    catch (error) {
      if (!again || error?.name === 'QuotaExceededError') {
        throw error;
      }
      db = await open();
      return deal(mode, work, false);
    }
  }
  return {
    async all(store) {
      const [keys, values] = await deal('readonly', at => [at(store).getAllKeys(), at(store).getAll()]);
      return keys.result.map((key, i) => [key, values.result[i]]);
    },
    keys: async store => (await deal('readonly', at => at(store).getAllKeys())).result,
    get: async (store, key) => (await deal('readonly', at => at(store).get(key))).result,
    write: list => deal('readwrite', at => list.forEach(([store, key, value]) => (value === undefined ? at(store).delete(key) : at(store).put(value, key)))),
  };
}

// 저장이 막힌 곳(시크릿 창 따위)과 본보기에서 쓴다. 창을 닫으면 사라진다
export function memory() {
  const stores = Object.fromEntries(STORES.map(store => [store, new Map()]));
  return {
    all: async store => [...stores[store]],
    keys: async store => [...stores[store].keys()],
    get: async (store, key) => stores[store].get(key),
    write: async list => list.forEach(([store, key, value]) => (value === undefined ? stores[store].delete(key) : stores[store].set(key, value))),
  };
}
