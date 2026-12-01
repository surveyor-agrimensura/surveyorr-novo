import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../deploy/cloudflare-geoservices/src/worker.js';

const origin = 'https://www.surveyorr.com.br';

test('proxy de relevo valida tiles, aplica CORS e cache e encaminha o PNG', async (t) => {
  const previousFetch = globalThis.fetch;
  let requestedUrl = '';
  let requestedMethod = '';
  const tileBytes = new Uint8Array([137, 80, 78, 71]);
  t.after(() => { globalThis.fetch = previousFetch; });
  globalThis.fetch = async (url, init = {}) => {
    requestedUrl = String(url);
    requestedMethod = init.method;
    return new Response(tileBytes, { status: 200, headers: { 'content-type': 'image/png' } });
  };

  const response = await worker.fetch(new Request('https://worker.test/terrain/13/4096/4870.png', { headers: { Origin: origin } }));
  assert.equal(response.status, 200);
  assert.equal(requestedUrl, 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/13/4096/4870.png');
  assert.equal(requestedMethod, 'GET');
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
  assert.match(response.headers.get('cache-control') || '', /s-maxage=604800/);
  assert.equal(response.headers.get('x-georural-version'), '1.0.0-rc.185.78');
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), tileBytes);
});

test('proxy de relevo rejeita coordenadas fora dos limites sem chamar a fonte', async (t) => {
  const previousFetch = globalThis.fetch;
  let requested = false;
  t.after(() => { globalThis.fetch = previousFetch; });
  globalThis.fetch = async () => { requested = true; throw new Error('não deveria consultar'); };

  const response = await worker.fetch(new Request('https://worker.test/terrain/16/0/0.png', { headers: { Origin: origin } }));
  assert.equal(response.status, 400);
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
  assert.equal(requested, false);
});

test('proxy de relevo converte falha da fonte em HTTP 502', async (t) => {
  const previousFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = previousFetch; });
  globalThis.fetch = async () => new Response('missing tile', { status: 404, headers: { 'content-type': 'text/plain' } });

  const response = await worker.fetch(new Request('https://worker.test/terrain/13/4096/4870.png', { headers: { Origin: origin } }));
  assert.equal(response.status, 502);
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
  assert.equal((await response.json()).ok, false);
});
