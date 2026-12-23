// 저장된 목록에서 하나를 찾고, 넣거나 고치고, 지운다. kind 는 자료 안의 목록 이름이다. 무엇의 목록인지는 모른다
// put 과 drop 이 돌려주는 것은 되돌리는 함수
export function shelf(store) {
  const find = (kind, id) => store.data[kind].find(one => one.id === id);

  // count: 보관하라고 알릴 때 셀 것인지. 한 번에 여럿을 누르는 것은 세지 않는다
  function put(kind, one, count = 1) {
    const old = find(kind, one.id);
    store.change((data) => {
      const at = data[kind].findIndex(({ id }) => id === one.id);
      data[kind].splice(at < 0 ? data[kind].length : at, 1, one);
    }, count);
    return () => (old ? put(kind, old) : drop(kind, [one.id]));
  }
  function drop(kind, ids) {
    const old = store.data[kind];
    store.change(data => (data[kind] = data[kind].filter(({ id }) => !ids.includes(id))));
    return () => store.change((data) => { // 지운 것을 있던 자리에 되돌린다. 그사이 고치거나 더 적은 것은 그대로 둔다
      const now = data[kind];
      data[kind] = [...old.map(one => now.find(({ id }) => id === one.id) ?? one).filter(({ id }) => ids.includes(id) || now.some(one => one.id === id)), ...now.filter(({ id }) => !old.some(one => one.id === id))];
    });
  }
  return { find, put, drop };
}
