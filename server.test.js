import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';

test('per-client limit covers root and SQL before body processing', async t => {
  const listen = express.application.listen;
  let server;
  express.application.listen = function () { return server = listen.call(this, 0, '127.0.0.1'); };
  try { await import('./server.js'); } finally { express.application.listen = listen; }
  t.after(() => new Promise(resolve => server.close(resolve)));
  if (!server.listening) await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}`;
  const first = await fetch(url);
  assert.equal(first.headers.get('ratelimit-limit'), '60');
  assert.equal(first.status, 200);
  for (let i = 1; i < 60; ++i) assert.equal((await fetch(url, {method:'HEAD'})).status, 200);
  const blocked = await fetch(url + '/query', {method:'POST', headers:{'content-type':'application/json'},body:'{'});
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  assert.equal((await fetch(url)).status, 429);
});
