import {chapters, createWalkthrough, presentations} from './walkthrough-engine.mjs';
const el = id => document.getElementById(id);
const make = (tag,text) => Object.assign(document.createElement(tag),{textContent:text});
const required = async path => { const r=await fetch(path); if(!r.ok) throw new Error('Could not load storyboard data'); return r.json(); };
const route = n => './walkthrough.html?screen='+n;
const selectedRoute = () => new URL(location.href).searchParams.get('screen');
const safeImage=name=>typeof name==='string' && /^[a-z0-9-]+\.(?:webp|svg)$/.test(name);
let engine, active, sceneCount, sourceImages={}, rebuild={};
const inputs=['chapters','scenes','previous','next','advance','reset','case-input'];
function render(s) {
  const {scene,fixture,choices,selected,step,values,complete}=s;
  const [mode,surface]=presentations[fixture.layout]??presentations.board;
  el('simulation-title').textContent=surface;
  el('case-input').value=String(selected);
  const stage=make('div','');stage.className='stage-view';stage.dataset.mode=mode;
  const heading=make('h3',mode==='terminal'?'Mock input › '+choices[selected]:'Active fixture: '+choices[selected]);
  const list=make('ol','');list.className='stage-list';
  for (const [i,stage] of values.entries()) {
    const li=make('li','');li.dataset.state=stage.status;
    if(stage.status==='current')li.setAttribute('aria-current','step');
    const no=make('span',String(i+1).padStart(2,'0'));no.className='stage-no';
    const label=make('strong',stage.action);
    const status=make('span',({done:'Recorded',current:'Next action',pending:'Waiting'})[stage.status]);status.className='stage-state';
    li.append(no,label,status);list.append(li);
  }
  const meter=make('div','');meter.className='stage-meter';meter.setAttribute('aria-hidden','true');
  for(let i=0;i<4;i++){const part=make('span','');part.dataset.active=String(i<step);meter.append(part);}
  const output=make(mode==='terminal'?'pre':'p',step ? 'Fixture record '+scene.number+'.'+step+' · '+choices[selected]+' · '+scene.actions[step-1] : 'No fixture actions recorded yet.');
  output.className='fixture-output';
  stage.append(heading,list,meter,output);
  el('stage-view').replaceChildren(stage);
  el('scene-progress').value=step;
  el('scene-status').textContent=complete?'Fixture complete · 4 actions recorded':step+' of 4 actions recorded';
  el('advance').disabled=complete;
  el('advance').textContent=complete?'All actions recorded':scene.actions[step];
  el('reset').disabled=!step;
}
function renderArt(scene) {
  const asset=rebuild[scene.family]?.[0];
  const g=sourceImages[scene.family];
  let file, caption, area;
  if(safeImage(asset?.file)){file=asset.file;area='./rebuild-assets/';caption=asset.caption;}
  else if(safeImage(g?.image)){file=g.image;area='./reference/';caption=g.kind;}
  const target=el('scene-art');target.replaceChildren();
  if(!file)return;
  const figure=make('figure',''), link=make('a',''), img=make('img','');
  Object.assign(link,{href:area+file,target:'_blank',rel:'noopener'});
  Object.assign(img,{src:area+file,alt:'Illustration for '+scene.family,loading:'lazy',decoding:'async'});
  link.append(img);
  figure.append(link,make('figcaption',caption+' · Related concept art, not a screenshot of this simulation.'));
  target.append(figure);
}
function show(n, push) {
  const s=engine.describe(n), scene=s.scene;
  active=scene.number;
  if(push && selectedRoute()!==String(active))history.pushState(null,'',route(active));
  el('scene-index').textContent='Screen '+String(active).padStart(2,'0')+' / '+sceneCount+' · '+s.fixture.title;
  el('scene-title').textContent=scene.title;
  el('scene-brief').textContent=scene.brief;
  el('scene-transition').textContent=scene.transition;
  el('source').textContent='PDF screen '+scene.number+' · artwork on page '+scene.sourcePage+(active<77?' · transition on page '+(scene.sourcePage+1):'');
  el('family-link').href='./?app='+scene.family;
  el('chapters').value=String(chapters.reduce((last,[num])=>num<=active?num:last,1));
  el('scenes').value=String(active);
  el('previous').disabled=active===1;
  el('next').disabled=active===sceneCount;
  el('next-link').hidden=active===sceneCount;
  el('next-link').href=route(Math.min(sceneCount,active+1));
  el('case-input').replaceChildren(...s.choices.map((label,i)=>Object.assign(make('option',label),{value:String(i)})));
  renderArt(scene);
  render(s);
}
try {
  const [tour,lab,sources,visuals]=await Promise.all([
    required('./fixtures/walkthrough.json'),required('./fixtures/interfaces.json'),
    required('./fixtures/grounding.json').catch(()=>null),
    required('./fixtures/rebuild-assets.json').catch(()=>null),
  ]);
  if(tour.schemaVersion!==1||lab.schemaVersion!==1)throw new Error('Unsupported fixtures');
  sceneCount=tour.scenes.length;
  sourceImages=sources?.records??{};rebuild=visuals?.records??{};
  engine=createWalkthrough(tour.scenes,lab.interfaces);
  el('chapters').replaceChildren(...chapters.map(([n,name])=>Object.assign(make('option',name),{value:String(n)})));
  el('scenes').replaceChildren(...tour.scenes.map(s=>Object.assign(make('option',s.number+'. '+s.title),{value:String(s.number)})));
  for(const id of inputs)el(id).disabled=false;
  el('chapters').addEventListener('change',e=>show(e.target.value,true));
  el('scenes').addEventListener('change',e=>show(e.target.value,true));
  el('previous').addEventListener('click',()=>{if(active>1)show(active-1,true);});
  el('next').addEventListener('click',()=>{if(active<sceneCount)show(active+1,true);});
  el('next-link').addEventListener('click',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();if(active<sceneCount)show(active+1,true);}});
  el('case-input').addEventListener('change',e=>render(engine.select(active,e.target.value)));
  el('advance').addEventListener('click',()=>render(engine.advance(active)));
  el('reset').addEventListener('click',()=>render(engine.reset(active)));
  addEventListener('popstate',()=>show(selectedRoute(),false));
  show(selectedRoute(),false);
} catch(error) {
  el('scene-title').textContent='Walkthrough unavailable';
  el('scene-status').textContent=error.message;
}
