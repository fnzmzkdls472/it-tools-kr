// 적다 만 것. 적을 때마다 이름을 붙여 남겨 두고, 그 화면을 다시 열면 채워 준다
// store: 자료(store.js), tell: 화면 틀(local.js 의 frame)이 준 것
export function drafter({ store, tell }) {
  // name: 무엇을 적던 것인지, plain: 아무것도 적지 않았을 때의 값들. 돌려주는 f 에 적는 값을 넣고 keep() 을 부른다
  return (name, plain) => {
    const left = store.drafts[name];
    const bare = JSON.stringify(plain);
    const f = { ...JSON.parse(bare), ...left };
    return {
      f,
      left: Boolean(left),
      keep: () => store.setDraft(name, JSON.stringify(f) === bare ? null : f),
      clear: () => store.setDraft(name, null),
      leave: () => store.drafts[name] && tell('저장하지 않았습니다. 적던 것은 남겨 두었습니다.'),
    };
  };
}
