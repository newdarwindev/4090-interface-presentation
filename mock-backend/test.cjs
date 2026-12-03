'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {test} = require('node:test');
const {createHandler,normalizeCatalog} = require('./server.cjs');

const file = process.env.FIXTURE_CATALOG || path.join(__dirname,'../pages/fixtures/interfaces.json');
const catalog = JSON.parse(readFileSync(file,'utf8'));
const apps = normalizeCatalog(catalog);

test('all 25 fixtures are isolated, deterministic and resettable', async t => {
  const server = http.createServer(createHandler(catalog,{pagesRoot:process.env.FIXTURE_CATALOG ? path.dirname(file) : path.join(__dirname,'../pages')}));
  await new Promise((resolve,reject) => {
    server.on('error',reject);
    server.listen(0,'127.0.0.1',resolve);
  });
  t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)); });
  assert.equal(server.address().address,'127.0.0.1');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const request = async (route, options = {}, code = 200) => {
    const r = await fetch(origin + route,options);
    assert.equal(r.status,code);
    assert.equal(r.headers.get('cache-control'),'no-store');
    return r.json();
  };
  const catalogResult = await request('/api/catalog');
  assert.equal(catalogResult.length,25);
  assert.deepEqual(catalogResult,[...apps.values()]);
  const post = {method:'POST'};
  for (const [id, app] of apps) {
    const route = '/api/' + id;
    const get = (verb = '', sid = 'tab-a') => request(route+(verb ? '/'+verb : '')+'?session='+sid,verb ? post : {});
    const initial = await get();
    assert.equal(initial.simulation,true);
    assert.equal(initial.state,'ready');
    assert.equal(initial.next,app.steps[0]);
    for (let i = 0; i < app.steps.length; i++) {
      const current = await get('step');
      assert.equal(current.step,i+1);
      assert.equal(current.events[i].label,app.steps[i]);
      assert.equal(current.events[i].n,i+1);
      assert.equal((await get('','tab-b')).step,0);
    }
    const done = await get();
    assert.equal(done.state,'complete');
    assert.equal(done.next,null);
    assert.deepEqual(await get('step'),done);
    assert.deepEqual(await get('reset'),initial);
  }
  const id = apps.keys().next().value;
  const api = '/api/' + id;
  await request(api+'/step',{},405);
  await request(api,{method:'POST',body:''},405);
  await request(api+'/step',{method:'POST',body:'x'},400);
  await request(api+'?session=bad%20id',{},400);
  await request(api+'?session=a&session=b',{},400);
  await request(api+'/step',{method:'POST',headers:{origin:'https://example.invalid'}},403);
  await request('/api/does-not-exist',{},404);
  await request('/docs/grounding/example.md',{},404);
  await request('/.git/config',{},404);
  const html = await fetch(origin + '/');
  if (!process.env.FIXTURE_CATALOG) {
    assert.equal(html.status,200);
    assert.match(html.headers.get('content-type'),/text\/html/);
    assert.match(await html.text(), /presentation\.mjs/);
    for (const file of ['/style.css','/engine.mjs','/presentation.mjs']) {
      assert.equal((await fetch(origin + file)).status,200);
    }
    assert.equal((await request('/fixtures/interfaces.json')).interfaces.length,25);
  }
});

test('reject malformed and duplicate catalog entries', () => {
  const sample = {id:'one',title:'A test fixture',steps:['read']};
  assert.throws(() => normalizeCatalog([sample,sample]), /duplicate/);
  assert.throws(() => normalizeCatalog([{...sample,id:'../x'}]), /Invalid/);
  assert.throws(() => normalizeCatalog([{...sample,steps:[]}]), /Invalid/);
});
