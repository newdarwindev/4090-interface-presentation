import { createEngine } from './engine.mjs';
const el = id => document.getElementById(id);
const make = (tag, content) => Object.assign(document.createElement(tag), {textContent: content});
const controls = ['step','play','reset','prev','next','selector'];
let engine, active, timer;
function stop() {
  if (timer !== undefined) clearInterval(timer);
  timer = undefined;
  el('play').textContent = 'Play';
  el('play').setAttribute('aria-pressed','false');
}
function draw({app,index,total,step,events,complete}) {
  el('slide').textContent = `Interface ${String(index+1).padStart(2,'0')} / ${total} · ${app.layout}`;
  el('title').textContent = app.title;
  el('selector').value = app.id;
  el('progress').max = app.steps.length;
  el('progress').value = step;
  el('status').textContent = `${complete?'Complete':step?'In progress':'Ready'} · ${step} of ${app.steps.length} steps`;
  const specimen = el('specimen');
  specimen.dataset.layout = app.layout;
  specimen.replaceChildren(...app.tiles.map((tile,i) => {
    const d = make('div','');
    d.className = 'tile';
    d.dataset.active = String(step > i);
    d.append(make('span',tile.label),make('strong',tile.value));
    return d;
  }));
  el('steps').replaceChildren(...app.steps.map((label,i) => {
    const d = make('li', label);
    if (i === step) d.setAttribute('aria-current','step');
    if (i < step) d.dataset.done = 'true';
    return d;
  }));
  el('events').replaceChildren(...events.map(a => {
    const d = make('li', a.label);
    d.append(make('small',a.result));
    return d;
  }));
  el('empty').hidden = Boolean(events.length);
  el('step').disabled = complete;
  el('play').disabled = complete;
  if (complete) stop();
}
function readRoute() { return new URL(location.href).searchParams.get('app'); }
function navigate(id, writeHistory) {
  stop();
  const s = engine.describe(id);
  active = s.app.id;
  if (writeHistory && readRoute() !== active) {
    const url = new URL(location.href);
    url.searchParams.set('app',active);
    history.pushState(null,'',url);
  }
  draw(s);
}
try {
  const response = await fetch('./fixtures/interfaces.json');
  if (!response.ok) throw new Error('Could not load fixture catalogue');
  const {schemaVersion,interfaces} = await response.json();
  if (schemaVersion !== 1) throw new Error('Unsupported fixture catalogue version');
  engine = createEngine(interfaces);
  el('selector').replaceChildren(...interfaces.map(app => Object.assign(make('option',app.title),{value:app.id})));
  for (const id of controls) el(id).disabled = false;
  el('selector').addEventListener('change', e => navigate(e.target.value,true));
  el('prev').addEventListener('click', () => navigate(engine.adjacent(active,-1),true));
  el('next').addEventListener('click', () => navigate(engine.adjacent(active,1),true));
  el('step').addEventListener('click', () => draw(engine.step(active)));
  el('reset').addEventListener('click', () => { stop(); draw(engine.reset(active)); });
  el('play').addEventListener('click', () => {
    if (timer !== undefined) return stop();
    el('play').textContent = 'Pause';
    el('play').setAttribute('aria-pressed','true');
    timer = setInterval(() => draw(engine.step(active)),720);
    draw(engine.step(active));
  });
  addEventListener('popstate',() => navigate(readRoute(),false));
  navigate(readRoute(),false);
} catch (error) {
  el('title').textContent = 'Fixture presentation unavailable';
  el('status').textContent = error.message;
}
