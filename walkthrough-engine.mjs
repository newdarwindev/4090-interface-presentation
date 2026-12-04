export const chapters = [
  [1,'Equalizer: request to receipt'],[6,'Sofia: channels and sessions'],
  [9,'4090 lab: inventory and topology'],[13,'PromptPort: build and delivery'],
  [15,'ChatGPTDOS: virtual files'],[19,'RogueVM: rooms and previews'],
  [23,'ROCK: reproducible release'],[26,'.link Suite: storage to playback'],
  [29,'Catalog-to-artifact: render and review'],[32,'Notebook Cinema: author and publish'],
  [35,'Multiverse: compare and synthesize'],[37,'Guild: workspace and roles'],
  [41,'Tchatbot: business-action registry'],[44,'Research: fictional examples'],
  [48,'Bot roadmap: change and evidence'],[53,'Operator lab: replay and compare'],
  [59,'Scheduler: allocation and recovery'],[61,'Container Lab: rooms and equipment'],
  [66,'Mathematics: trajectories and checks'],[70,'MetaGame: cards and products'],
  [73,'OWL: world and scene catalog'],[75,'FM-Lab: fieldwork and roadmap'],
];
const variants = {
  equalizer:['Workspace summary','Build report'],
  sofia:['Demo Mac session','Demo PC session'],
  hardware:['Station A','Station B'],
  promptport:['iPad archive fixture','Preview build fixture'],
  chatgptdos:['docs/demo.txt','examples/session.txt'],
  roguevm:['Archive room','Workshop room'],
  rock:['Release fixture A','Reproduction fixture B'],
  'link-suite':['example-clip.link','example-report.link'],
  'catalog-artifacts':['Illustration entry','Technical brief entry'],
  'notebook-cinema':['Comic preview','Paper preview','Game preview'],
  multiverse:['Orchard world','Harbor world'],
  guild:['Member role','Reviewer role'],
  tchatbot:['Catalog lookup','Draft a receipt'],
  research:['Fictional example A','Fictional example B'],
  'bots-dashboard':['Document fixture','App build fixture'],
  benchmark:['Start-to-finish fixture','Interrupted fixture'],
  instructions:['Baseline instructions','Revised fixture instructions'],
  'operator-replay':['Baseline trace','Candidate trace'],
  scheduler:['Worker A','Worker B'],
  'container-lab':['North work cell','South work cell'],
  mathematics:['Sample vector A','Sample vector B'],
  'main-loop':['C05 integration turn','C05 verification turn'],

  metagame:['Composer card','Styler card'],
  owl:['Clockwork Orchard','Submerged Cathedral','Cloudharvest Station'],
  'fm-lab':['Release storyboard','Field-test storyboard']
};
export const presentations = {
  terminal:['terminal','Terminal and output'], timeline:['timeline','Event timeline'],
  graph:['topology','System topology'], topology:['topology','Topology and assignment'],
  catalog:['catalog','Catalog and readback'], board:['board','Board and turn state'],
  editor:['split','Editor and preview'], media:['split','Playback and evidence'],
};
export function createWalkthrough(scenes, fixtures) {
  if (!Array.isArray(scenes)||scenes.length!==77) throw new Error('Incomplete walkthrough fixture');
  const families = new Map(fixtures.map(x=>[x.id,x]));
  const seen = new Set();
  for (const [i,s] of scenes.entries()) {
    if (s.number!==i+1||s.sourcePage!==2*s.number-1||!families.has(s.family)||!variants[s.family]||!Array.isArray(s.actions)||s.actions.length!==4||new Set(s.actions).size!==4||seen.has(s.title)) throw new Error('Invalid storyboard scene');
    seen.add(s.title);
  }
  const state = new Map();
  function describe(n) {
    let i = Number(n);
    if (!Number.isInteger(i)||i<1||i>scenes.length) i=1;
    const scene=scenes[i-1], fixture=families.get(scene.family), choices=variants[scene.family].slice();
    const saved=state.get(i)??{step:0,selected:0};
    return {scene,fixture,choices,selected:saved.selected,step:saved.step,complete:saved.step===4,
      values:scene.actions.map((action,k)=>({action,status:k<saved.step?'done':k===saved.step?'current':'pending'}))};
  }
  return {
    describe,
    select(n,choice) {
      const s=describe(n), index=Number(choice);
      if (Number.isInteger(index) && index>=0 && index<s.choices.length && index!==s.selected) state.set(s.scene.number,{step:0,selected:index});
      return describe(n);
    },
    advance(n) {
      const s=describe(n);
      state.set(s.scene.number,{step:Math.min(s.step+1,4),selected:s.selected});
      return describe(n);
    },
    reset(n) {
      const s=describe(n);state.set(s.scene.number,{step:0,selected:s.selected});
      return describe(n);
    },
  };
}
