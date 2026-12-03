import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createEngine} from '../engine.mjs';

const {interfaces,schemaVersion}=JSON.parse(await readFile(new URL('../fixtures/interfaces.json',import.meta.url),'utf8'));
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
  globalThis.fetch=async path=>{assert.equal(path,'./fixtures/interfaces.json');return {ok:true,json:async()=>({interfaces,schemaVersion})};};
  let tick;globalThis.setInterval=fn=>{tick=fn;return 1;};globalThis.clearInterval=()=>{tick=undefined;};
  await import('../presentation.mjs');
  assert.equal(get('title').textContent,'Scheduler observability');
  assert.equal(get('selector').children.length,25);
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
});
