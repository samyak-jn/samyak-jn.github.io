import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../serve.mjs';

test('server serves html and json with correct types', async () => {
  const s = await startServer();
  try {
    const html = await fetch(s.url + '/index.html');
    assert.equal(html.status, 200);
    assert.match(html.headers.get('content-type'), /text\/html/);
    const json = await fetch(s.url + '/data/posts/index.json');
    assert.equal(json.status, 200);
    assert.match(json.headers.get('content-type'), /application\/json/);
    assert.equal((await fetch(s.url + '/nope.html')).status, 404);
    assert.notEqual((await fetch(s.url + '/..%2f..%2fetc/passwd')).status, 200);
  } finally {
    await s.close();
  }
});
