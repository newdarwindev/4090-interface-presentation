import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createEngine} from '../engine.mjs';

const {interfaces,schemaVersion}=JSON.parse(await readFile(new URL('../fixtures/interfaces.json',import.meta.url),'utf8'));
const grounding=JSON.parse(await readFile(new URL('../fixtures/grounding.json',import.meta.url),'utf8'));
const assets=JSON.parse(await readFile(new URL('../fixtures/rebuild-assets.json',import.meta.url),'utf8'));
const gallery=await readFile(new URL('../artifacts.html',import.meta.url),'utf8');
test('static gallery and per-interface images use the same reviewed, local manifest',async()=>{
  assert.equal(assets.schemaVersion,1);
  assert.ok(Object.keys(assets.records).length >= 15);
  const valid=new Set(interfaces.map(x=>x.id));
  const seen=new Set();
  for(const [id,entries] of Object.entries(assets.records)){
    assert.ok(valid.has(id));
    assert.ok(gallery.includes('href="./?app='+id+'"'));
    for(const {file,caption,width,height} of entries){
      assert.match(file,/^[a-z0-9-]+\.webp$/);
      assert.ok(!seen.has(file));
      seen.add(file);
      assert.ok(caption.length > 12 && !caption.includes('://'));
      assert.ok(width>0 && width<=1400 && height>0 && height<=1400);
      assert.equal(gallery.split('src="./rebuild-assets/'+file+'"').length,2);
      const data=await readFile(new URL('../rebuild-assets/'+file,import.meta.url));
      assert.equal(data.subarray(0,4).toString(),'RIFF');
      assert.equal(data.subarray(8,12).toString(),'WEBP');
      assert.ok(data.length<450000);
    }
  }
});

test('all 25 routes have safe presentation records and complete/reset independently',()=>{
  assert.equal(schemaVersion,1);
  assert.equal(interfaces.length,25);
  const engine=createEngine(interfaces);
  for(const app of interfaces){
    assert.equal(engine.describe(app.id).app.id,app.id);
    assert.equal(engine.describe(app.id).step,0);
    assert.equal(app.steps.length,4);
    assert.ok(app.tiles.length>=3);
    assert.deepEqual(Object.keys(app).sort(),['id','layout','steps','tiles','title']);
    for (const value of [app.title,...app.steps,...app.tiles.flatMap(Object.values)]) assert.doesNotMatch(value,/https?:\/\/|\/Users\/|\b(?:sk-proj-|ghp_)/i);
    for(let i=1;i<=app.steps.length;i++){
      const result=engine.step(app.id);
      assert.equal(result.step,i);
      assert.equal(result.events.length,i);
      assert.equal(result.events[i-1].label,app.steps[i-1]);
      assert.equal(result.complete,i===app.steps.length);
    }
    assert.equal(engine.step(app.id).events.length,app.steps.length);
    assert.deepEqual(engine.reset(app.id).events,[]);
  }
});
test('back/next wraps, bad deep link falls back, and completion state is scoped',()=>{
  const engine=createEngine(interfaces);
  const first=interfaces[0].id,last=interfaces.at(-1).id;
  assert.equal(engine.describe('unknown').app.id,first);
  assert.equal(engine.adjacent(first,-1),last);
  assert.equal(engine.adjacent(last,1),first);
  engine.step(first);engine.step(last);engine.reset(last);
  assert.equal(engine.describe(first).step,1);
  assert.equal(engine.describe(last).step,0);
  assert.equal(createEngine(interfaces).describe(first).step,0);
});
test('entry point renders deep links and clickable controls without a service API',async()=>{
  const origin='https://example.invalid/interface-lab/';
  const elements=new Map();
  class Element {
    constructor(){this.dataset={};this.listeners={};}
    append(...children){(this.children??=[]).push(...children);}
    replaceChildren(...children){this.children=children;}
    setAttribute(key,value){this[key]=value;}
    addEventListener(type,fn){this.listeners[type]=fn;}
    fire(type,value){this.listeners[type]({target:{value}});}
  }
  globalThis.document={getElementById:id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);},createElement:()=>new Element()};
  const get=id=>document.getElementById(id);
  globalThis.location={href:origin+'?app=scheduler'};
  globalThis.history={pushState:(_,__,url)=>{location.href=url.href;}};
  const browserEvents={};globalThis.addEventListener=(name,fn)=>{browserEvents[name]=fn;};
  const fixtureOriginal=Object.fromEntries(Object.entries(assets.records).map(([id,entries])=>[id,entries.map(x=>({...x}))]));
  fixtureOriginal.scheduler=[...(fixtureOriginal.scheduler??[]),{file:'../../secret.webp',caption:'invalid fixture',width:10,height:10}];
  const payloads={'./fixtures/interfaces.json':{interfaces,schemaVersion},'./fixtures/grounding.json':grounding,'./fixtures/rebuild-assets.json':{...assets,records:fixtureOriginal}};
  globalThis.fetch=async path=>{assert.ok(payloads[path]);return {ok:true,json:async()=>payloads[path]};};
  let tick;globalThis.setInterval=fn=>{tick=fn;return 1;};globalThis.clearInterval=()=>{tick=undefined;};
  await import('../presentation.mjs');
  assert.equal(get('title').textContent,'Scheduler observability');
  assert.equal(get('selector').children.length,25);
  assert.equal(get('rebuild-references').hidden,!(assets.records.scheduler?.length));
  assert.equal(get('rebuild-images').children.length,assets.records.scheduler?.length??0);
  for (const fig of get('rebuild-images').children) assert.match(fig.children[0].href,/^\.\/rebuild-assets\/scheduler-\d+\.webp$/);
  assert.equal(get('reference-image').src,'./reference/'+grounding.records.scheduler.image);
  assert.equal(get('progress').value,0);
  get('step').fire('click');
  assert.equal(get('events').children.length,1);
  get('next').fire('click');
  assert.equal(location.href,origin+'?app=instructions');
  assert.equal(get('progress').value,0);
  get('prev').fire('click');
  assert.equal(get('progress').value,1);
  get('play').fire('click');assert.equal(get('play').textContent,'Pause');
  tick();tick();
  assert.equal(get('play').textContent,'Play');
  assert.equal(get('step').disabled,true);
  get('reset').fire('click');
  assert.equal(get('progress').value,0);
  get('selector').fire('change','hardware');
  assert.equal(get('specimen').dataset.layout,'topology');
  location.href=origin+'?app=notebook-cinema';
  browserEvents.popstate();
  assert.equal(get('specimen').dataset.layout,'editor');
  get('selector').fire('change','research');
  assert.equal(get('rebuild-references').hidden,true);
  assert.equal(get('rebuild-images').children.length,0);
  assert.equal(get('reference-image').src,'./reference/'+grounding.records.research.image);
});
