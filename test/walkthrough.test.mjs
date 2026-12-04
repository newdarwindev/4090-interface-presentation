import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chapters,createWalkthrough} from '../walkthrough-engine.mjs';
const fixture=async name=>JSON.parse(await readFile(new URL('../fixtures/'+name+'.json',import.meta.url),'utf8'));
const [story,lab,grounding,rebuild]=await Promise.all(['walkthrough','interfaces','grounding','rebuild-assets'].map(fixture));
test('all 77 ordered PDF screens have source pages, editorial transitions and four distinct actions',()=>{
  assert.equal(story.schemaVersion,1);
  const seen=new Set(), families=new Set();
  for(const [i,s] of story.scenes.entries()){
    assert.equal(s.number,i+1);
    assert.equal(s.sourcePage,i*2+1);
    assert.ok(s.brief.length>45 && s.transition.length>40);
    assert.ok(!seen.has(s.title));seen.add(s.title);
    families.add(s.family);
    assert.equal(new Set(s.actions).size,4);
    assert.doesNotMatch([s.title,s.brief,s.transition,...s.actions].join('\n'),/https?:\/\/|\/Users\/|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|\b(?:sk-proj-|ghp_)/i);
  }
  assert.equal(seen.size,77);
  assert.equal(families.size,lab.interfaces.length);
  assert.ok(chapters.every(([n],i)=>!i||n>chapters[i-1][0]));
  assert.equal(chapters.at(-1)[0],75);
});
test('every fixture supports input change, four bounded actions, completion and isolated reset',()=>{
  const eng=createWalkthrough(story.scenes,lab.interfaces);
  assert.equal(eng.describe('abc').scene.number,1);
  assert.equal(eng.describe(78).scene.number,1);
  for(const s of story.scenes){
    assert.equal(eng.describe(s.number).step,0);
    for(let k=1;k<=4;k++){
      const ui=eng.advance(s.number);
      assert.equal(ui.step,k);
      assert.equal(ui.values.filter(x=>x.status==='done').length,k);
      assert.equal(ui.complete,k===4);
    }
    assert.equal(eng.advance(s.number).step,4);
    assert.equal(eng.select(s.number,99).step,4);
    assert.equal(eng.select(s.number,1).step,0);
    eng.advance(s.number);
  }
  eng.reset(60);
  assert.equal(eng.describe(60).step,0);
  assert.equal(eng.describe(59).step,1);
  assert.equal(eng.describe(59).selected,1);
});
test('browser entry supports direct scene routes, selectors, changed fixtures, and back navigation',async()=>{
  const elements=new Map(),events={};
  class Element {
    constructor(){this.children=[];this.dataset={};this.listeners={};}
    append(...items){this.children.push(...items);}
    replaceChildren(...items){this.children=items;}
    setAttribute(key,value){this[key]=value;}
    addEventListener(type,fn){this.listeners[type]=fn;}
    fire(type,value){this.listeners[type]({target:{value},preventDefault(){}});}
  }
  const get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
  globalThis.document={getElementById:get,createElement:()=>new Element()};
  globalThis.location={href:'https://example.invalid/4090/walkthrough.html?screen=60'};
  globalThis.history={pushState:(_,__,url)=>{location.href=new URL(url,location.href).href}};
  globalThis.addEventListener=(k,v)=>events[k]=v;
  const catalog={'./fixtures/walkthrough.json':story,'./fixtures/interfaces.json':lab,'./fixtures/grounding.json':grounding,'./fixtures/rebuild-assets.json':rebuild};
  globalThis.fetch=async url=>{assert.ok(catalog[url]);return {ok:true,json:async()=>catalog[url]};};
  await import('../walkthrough.mjs');
  assert.equal(get('scene-title').textContent,'Detecting a stalled worker');
  assert.equal(get('scenes').children.length,77);
  assert.equal(get('chapters').children.length,22);
  assert.equal(get('family-link').href,'./?app=scheduler');
  get('case-input').fire('change','1');
  for(let i=0;i<4;i++)get('advance').fire('click');
  assert.equal(get('advance').disabled,true);
  assert.match(get('scene-status').textContent,/Fixture complete/);
  get('reset').fire('click');
  assert.equal(get('scene-progress').value,0);
  get('scenes').fire('change','77');
  assert.match(location.href,/screen=77$/);
  assert.equal(get('next').disabled,true);
  assert.equal(get('next-link').hidden,true);
  get('chapters').fire('change','1');
  assert.equal(get('previous').disabled,true);
  assert.equal(get('next-link').href,'./walkthrough.html?screen=2');
  location.href='https://example.invalid/4090/walkthrough.html?screen=35';events.popstate();
  assert.equal(get('scene-title').textContent,'Comparing worlds');
  assert.equal(get('family-link').href,'./?app=multiverse');
});
