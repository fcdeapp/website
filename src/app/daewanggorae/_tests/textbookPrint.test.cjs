const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const vm=require('node:vm');
function fixture(blocks){
 const data={'references/references.json':{references:[]},'lesson.json':{id:'lesson',title:{ko:'실제 제목',en:'Title'},blocks,learningObjectives:[],keyFacts:['정리'],glossary:[],references:[]}};
 const mocks={'./pdfCopyright':{PDF_COPYRIGHT_CSS:'',pdfCopyrightMarkup:()=>'<footer>저작권 보호 센터</footer>'},'./content':{content:{read:async p=>{if(!data[p])throw Error('missing '+p);return data[p]}},fileURL:async p=>'/'+p},'./bookCovers':{bookCover:()=>undefined},'./diagrams/print':{},'./diagrams/validate':{},'./diagrams/responsive':{},'./diagrams/svg':{},'./textbookPrintStyle':{textbookPrintCSS:''}};
 const exports={};
 const code=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../_lib/textbookPrint.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInNewContext(code,{exports,require:p=>mocks[p],location:{origin:'https://example.com'},URL,Intl,Date,AbortController,DOMException,setTimeout,clearTimeout});
 const catalog={version:'test',domains:[{id:'d',title:{ko:'교재'}}],subjects:[{id:'s',domainId:'d',title:'과목'}],chapters:[{id:'c',subjectId:'s',title:'챕터'}],lessons:[{id:'lesson',domainId:'d',subjectId:'s',chapterId:'c',path:'lesson.json',title:'단원'}],questions:[]};
 return {exports,catalog,render:{markdown:t=>'<p>'+exports.escapeHTML(t)+'</p>',formula:t=>'<span>'+exports.escapeHTML(t)+'</span>'}};
}
test('all blocks, ordered table values including zero, cover scope and Korean filename survive export',async()=>{
 const f=fixture([{id:'a',type:'paragraph',markdown:'앞 본문'},{id:'b',type:'table',data:{columns:['값','단위'],rows:[[0,'mV'],['누락 아님','—']]}},{id:'c',type:'equation',latex:'x_0',variables:{x:'변수'},assumptions:[]},{id:'d',type:'paragraph',markdown:'뒤 본문'}]);
 const book=await f.exports.prepareTextbook(f.catalog,'d','',f.render,new AbortController().signal,()=>{});
 assert.equal(book.blocks,4);assert.equal(book.lessons,1);
 for(const value of ['앞 본문','<p>0</p>','mV','x_0','뒤 본문','핵심 정리'])assert.ok(book.html.includes(value),value);
 assert.ok(book.html.indexOf('data-block-id="a"')<book.html.indexOf('data-block-id="d"'));
 assert.match(book.filename,/^대왕고래_교재_교재_\d{6}\.pdf$/);
});
test('unknown blocks fail explicitly instead of disappearing',async()=>{
 const f=fixture([{id:'new',type:'future-block',data:{}}]);
 await assert.rejects(()=>f.exports.prepareTextbook(f.catalog,'d','',f.render,new AbortController().signal,()=>{}),/출력할 수 없는 본문/);
});
test('cancellation and missing assets do not produce a partial printable book',async()=>{
 const f=fixture([{id:'d',type:'diagram',diagramRef:'missing'}]);
 const a=new AbortController();a.abort();
 await assert.rejects(()=>f.exports.prepareTextbook(f.catalog,'d','',f.render,a.signal,()=>{}),/취소/);
 await assert.rejects(()=>f.exports.prepareTextbook(f.catalog,'d','',f.render,new AbortController().signal,()=>{}),/missing diagrams/);
});
test('print audit rejects removed blocks and horizontal clipping',async()=>{
 const f=fixture([]);
 const doc={fonts:{ready:Promise.resolve()},images:[],querySelectorAll:s=>s==='.lesson'?[{}]:s==='[data-block-id]'?[]:[]};
 await assert.rejects(()=>f.exports.readyTextbook(doc,{lessons:1,blocks:1}),/누락/);
 doc.querySelectorAll=s=>s==='.lesson'||s==='[data-block-id]'?[{}]:[{scrollWidth:700,clientWidth:500}];
 await assert.rejects(()=>f.exports.readyTextbook(doc,{lessons:1,blocks:1}),/인쇄 폭/);
});
