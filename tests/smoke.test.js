import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('приложение запускается и отдаёт страницу и входной модуль', async () => {
  // Запускаем сервер на свободном локальном порту.
  const server = await createServer({
    server: { host: '127.0.0.1' },
    optimizeDeps: { noDiscovery: true, include: [] },
    logLevel: 'silent',
  });
  try {
    await server.listen();
    const url = `http://127.0.0.1:${server.httpServer.address().port}`;

    const page = await fetch(url);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /src="\/src\/main\.jsx"/);

    const entry = await fetch(`${url}/src/main.jsx`);
    assert.equal(entry.status, 200);
    assert.match(await entry.text(), /App\.jsx/);
  } finally {
    await server.close();
  }
});
