/* eslint-disable no-restricted-globals -- 서비스 워커에서는 self 로 쓴다 */
// 예전 사이트는 화면을 휴대폰에 저장해 두고 보여 주었다. 그대로 두면 다시 온 사람에게 옛 화면이 보인다.
// 이 파일이 옛것의 자리를 이어받아, 저장된 화면을 지우고 열려 있는 창을 새 화면으로 바꾼 뒤 스스로 물러난다.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.map(name => caches.delete(name)));
    await self.registration.unregister();
    const windows = await self.clients.matchAll({ type: 'window' });
    await Promise.all(windows.map(client => client.navigate(client.url).catch(() => null)));
  })());
});
