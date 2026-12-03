export function createEngine(interfaces) {
  if (!Array.isArray(interfaces) || !interfaces.length) throw new Error('Missing fixture catalogue');
  const positions = new Map(interfaces.map((app, index) => [app.id, index]));
  if (positions.size !== interfaces.length || interfaces.some(x => !/^[a-z0-9-]+$/.test(x.id) || !Array.isArray(x.steps) || !x.steps.length)) throw new Error('Invalid fixture catalogue');
  const progress = new Map();
  const indexFor = id => positions.get(id) ?? 0;
  const describe = id => {
    const index = indexFor(id), app = interfaces[index], step = progress.get(app.id) ?? 0;
    const events = app.steps.slice(0, step).map((label, i) => ({ sequence: i + 1, label, result: i + 1 === app.steps.length ? 'Fixture complete' : 'Fixture event' }));
    return { app, index, total: interfaces.length, step, events, complete: step === app.steps.length };
  };
  return {
    describe,
    step(id) { const {app, step} = describe(id); progress.set(app.id, Math.min(step + 1, app.steps.length)); return describe(app.id); },
    reset(id) { const {app} = describe(id); progress.delete(app.id); return describe(app.id); },
    adjacent(id, delta) { return interfaces[(indexFor(id) + delta + interfaces.length) % interfaces.length].id; }
  };
}
