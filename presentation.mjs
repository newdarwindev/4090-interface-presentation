import { createEngine } from './engine.mjs';
const el = id => document.getElementById(id);
const make = (tag, content) => Object.assign(document.createElement(tag), {textContent: content});
const controls = ['step','play','reset','prev','next','selector'];
let engine, active, timer, grounding = {}, rebuild = {};
function renderRebuild(app) {
  const entries = Array.isArray(rebuild[app.id]) ? rebuild[app.id] : [];
  const figures = entries.flatMap(({file,caption,width,height}) => {
    const safe = typeof file === 'string' && /^[a-z0-9-]+\.webp$/.test(file);
    if (!safe || typeof caption !== 'string' || !Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) return [];
    const src = './rebuild-assets/'+file;
    const figure = make('figure','');
    const link = Object.assign(make('a',''), {href: src, target:'_blank', rel:'noopener'});
    link.append(Object.assign(make('img',''),{src, alt:caption, width, height, loading:'lazy', decoding:'async'}));
    figure.append(link, make('figcaption',caption));
    return [figure];
  });
  el('rebuild-references').hidden = figures.length === 0;
  el('rebuild-images').replaceChildren(...figures);
}
const modes = new Set(['console','board','timeline','split','graph','gallery','blueprint','catalog']);
function renderGrounding(app) {
  const g = grounding[app.id];
  const specimen = el('specimen');
  specimen.dataset.mode = modes.has(g?.mode) ? g.mode : 'board';
  const tone = /^#[0-9a-f]{6}$/i.test(g?.accent ?? '') ? g.accent : '#81e7bf';
  specimen.setAttribute('style', `--cue:${tone}`);
  el('relation').textContent = g?.relation ?? 'No public source note available.';
  el('history').replaceChildren(...(g?.history ?? []).map(entry => {
    const article = make('article','');
    article.append(make('h3',entry.title),make('p',entry.summary));
    return article;
  }));
  const asset = g?.image?.match(/^[a-z0-9-]+\.(?:webp|svg)$/)?.[0];
  el('reference-link').hidden = !asset;
  if (asset) {
    const src = './reference/'+asset;
    el('reference-link').href = src;
    el('reference-image').src = src;
    el('reference-image').alt = g.kind+' for '+app.title;
  }
  el('reference-note').textContent = asset ? `${g.kind}. ${g.note} Click to enlarge.` : 'No public visual reference available.';
}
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
  const g = grounding[app.id];
  const tiles = g?.panels?.length === 4 ? g.panels : app.tiles;
  specimen.replaceChildren(...tiles.map((tile,i) => {
    const d = make('div','');
    d.className = 'tile';
    d.dataset.active = String(step > i);
    d.append(make('span',tile.label),make('strong',tile.phase && step < tile.phase ? app.steps[i] : tile.value));
    if (i === 0) d.dataset.primary='true';
    if (tile.phase) {
      const label = step >= tile.phase ? 'Fixture reached' : 'Pending';
      const status = make('small',label);
      status.className = 'tile-state';
      d.append(status);
    }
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
  renderGrounding(s.app);
  renderRebuild(s.app);
  draw(s);
}
try {
  const [response, sources, artifacts] = await Promise.all([
    fetch('./fixtures/interfaces.json'),
    fetch('./fixtures/grounding.json').catch(() => null),
    fetch('./fixtures/rebuild-assets.json').catch(() => null),
  ]);
  if (sources?.ok) {
    const data = await sources.json().catch(() => null);
    if (data?.schemaVersion === 1) grounding = data.records;
  }
  if (artifacts?.ok) {
    const data = await artifacts.json().catch(() => null);
    if (data?.schemaVersion === 1 && data.records) rebuild = data.records;
  }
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
