const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,f);
const {printDiagram}=require('../_lib/diagrams/print.ts');
const {diagramSvg}=require('../_lib/diagrams/svg.ts');
const source=JSON.parse(fs.readFileSync('../daewanggorae/medicine/diagrams/diagram.synaptic-release-pairs.json','utf8'));
test('paired print paths retain every node, edge, label and relation without changing the source',()=>{
 const before=JSON.stringify(source),result=printDiagram(source);
 assert.equal(JSON.stringify(source),before);
 assert.deepEqual(result.nodes.map(n=>[n.id,n.label]),source.nodes.map(n=>[n.id,n.label]));
 assert.deepEqual(result.edges.map(e=>[e.id,e.source,e.target,e.label,e.relation]),source.edges.map(e=>[e.id,e.source,e.target,e.label,e.relation]));
 assert.ok(result.render.canvas.height<source.render.canvas.height/2);
 for(const edge of result.edges){const from=result.nodes.find(n=>n.id===edge.source),to=result.nodes.find(n=>n.id===edge.target);assert.equal(from.y,to.y);assert.ok(from.x+from.width/2<to.x-to.width/2);}
 const colors={surface:'#fff',ink:'#222',muted:'#666',border:'#ccc',primary:'#666',secondary:'#888',tertiary:'#999'};
 const svg=diagramSvg(result,colors,{editorial:true});
 for(const edge of result.edges)assert.ok(svg.includes(`id="${edge.id}"`));
 assert.match(svg,/rx="8"/);assert.match(svg,/stroke-width="0.75"/);
});
test('branched, cyclic and non-graph scientific layouts retain authored geometry',()=>{
 const branch=structuredClone(source);branch.edges.push({...branch.edges[0],id:'branch',target:'n2'});
 assert.equal(printDiagram(branch),branch);
 const cycle=structuredClone(source);cycle.edges.push({...cycle.edges[0],id:'cycle',source:'n1',target:'n0'});
 assert.equal(printDiagram(cycle),cycle);
 const plot={render:{type:'line'}};assert.equal(printDiagram(plot),plot);
});
