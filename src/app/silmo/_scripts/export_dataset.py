"""Exports a 실모 dataset release (the folder inside the release zip) into the app's content format.

    python3 src/app/silmo/_scripts/export_dataset.py <dataset dir> <out dir>

Same rules as the app's scripts/build_content.py, from which this is derived; the dataset is read,
never changed. Adds the release's reader layer (highlights and concept links) to each section, kept
only where the paragraph text still matches the annotation's SHA-256.
"""
import json,re,hashlib,sys
from pathlib import Path
from collections import Counter
DATA=Path(sys.argv[1]).resolve(); OUT=Path(sys.argv[2]).resolve()/'content'; GEN=Path(sys.argv[2]).resolve()/'generated'
VERSION=json.loads((DATA/'manifest.json').read_text()).get('dataset_version','0.0.0')
def rg(pattern):
 # Superseded copies live under history/ (per item) and are not part of the release.
 return [p for p in DATA.rglob(pattern) if 'history' not in p.relative_to(DATA).parts]
def read(p):return json.loads(p.read_text())
def dump(p,data):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
def title(t):return re.sub(r'^\d+\s*','',t)
def safe_svg(path):
 s=path.read_text()
 if re.search(r'<script\b|<foreignObject\b|\bon\w+\s*=|(?:href|src)\s*=\s*[\"\'](?:https?:|javascript:|//)',s,re.I):raise ValueError(f'Unsafe SVG: {path}')
 return s
warnings=[];curriculum=[]
for p in sorted(rg('교육과정-집필현황.json')):curriculum+=read(p)
standards={x['chapter_ref']:x for x in curriculum if x.get('chapter_ref')}
section_files={}
for p in rg('section.json'):
 s=read(p)
 if s.get('id'):section_files[s['id']]=p
catalog={'version':VERSION,'courses':[],'chapters':[],'sections':[],'questions':[],'forms':[],'sources':[]}; registry={};answers={};search=[];source_ids=set();chapter_items={}
def export(key,data,ext='silmo'):

 path=OUT/(key+'.'+ext);dump(path,data);registry[key]=f'../content/{key}.{ext}'
reader={}
for p in sorted((DATA/'reader/annotations').glob('*.json')) if (DATA/'reader/annotations').is_dir() else []:
 d=read(p);reader[d['documentId']]={b['blockId']:b for b in d['blocks']}
concepts={c['id']:c for c in read(DATA/'reader/concepts.json')['concepts']} if (DATA/'reader/concepts.json').is_file() else {}
dropped=0
def annotate(sid,paragraph):
 global dropped
 block=reader.get(sid,{}).get(paragraph['id'])
 if not block or not block.get('annotations'):return
 text=paragraph['text']
 if hashlib.sha256(text.encode()).hexdigest()!=block.get('sourceSha256'):dropped+=len(block['annotations']);return
 units=text.encode('utf-16-le');out=[]
 for a in block['annotations']:
  sel=a['selector'];start,end=sel['start'],sel['end']
  if units[start*2:end*2].decode('utf-16-le')!=sel['exact']:dropped+=1;continue
  # Store as code-point offsets so the site can slice strings without UTF-16 arithmetic.
  cs=len(units[:start*2].decode('utf-16-le'));ce=cs+len(sel['exact'])
  if a['kind']=='highlight':out.append({'kind':'highlight','start':cs,'end':ce,'level':a.get('level','key')})
  elif a['kind']=='conceptLink' and a.get('targetDocumentId'):
   c=concepts.get(a.get('conceptId'),{});out.append({'kind':'link','start':cs,'end':ce,'target':a['targetDocumentId'],'label':c.get('label',sel['exact'])})
 if out:paragraph['marks']=sorted(out,key=lambda m:m['start'])
def figure_asset(svg,caption):
 xml=safe_svg(svg); key='figure.'+hashlib.sha256(xml.encode()).hexdigest()[:24]
 export(key,{'svg':xml})
 return {'id':svg.stem,'assetKey':key,'caption':caption}
for p in sorted(rg('chapter.json'),key=lambda p:read(p)['id']):
 c=read(p); cid=c['id']; meta=standards.get(cid,{});course=meta.get('course') or p.parts[-4];unit=meta.get('unit') or p.parts[-3]
 cm={'id':cid,'title':c['title'],'course':course,'unit':unit,'standard':c.get('standard',''),'revision':c.get('revision',''),'sections':[s['id'] for s in c['sections']]}
 catalog['chapters'].append(cm)
 chapter_items[cid]=c.get('related_item_refs',[])
 for index,s in enumerate(c['sections']):
  sid=s['id'];s['title']=title(s['title']);s['number']=index+1;s['figures']=[]
  sp=section_files.get(sid)
  if sp:
   for svg in sorted(sp.parent.glob('*.svg')):s['figures'].append(figure_asset(svg,s['title']))
  if s.get('figure') and not s['figures']:warnings.append({'kind':'missing-section-svg','id':sid,'figure':s['figure']})
  sm={'id':sid,'title':s['title'],'chapterId':cid,'course':course,'unit':unit,'number':index+1};catalog['sections'].append(sm)
  for paragraph in s.get('paragraphs',[]):
   annotate(sid,paragraph)
   source_ids.update(paragraph.get('source_refs',[]));search.append({'id':paragraph['id'],'type':'paragraph','title':s['title'],'text':paragraph['text'],'target':sid,'course':course})
 c['meta']=cm
 export(cid,c)
for p in sorted(rg('item.json'),key=lambda p:(read(p).get('id') or read(p).get('item_id'))):
 q=read(p);qid=q.get('id') or q['item_id'];revision=q.get('revision','');subject='통합사회' if qid.startswith('social.') else '통합과학'
 fid='.'.join(qid.split('.')[:2]); blocks=[];unknown=[];used=set()
 asset_meta=read(p.parent/'assets.json')
 public_assets={}
 if isinstance(asset_meta.get('figure'),dict):
  figure=asset_meta['figure'];public_assets[figure['id']]=figure.get('path','figure.svg')
 for asset in asset_meta.get('assets',[]):
  public_assets[asset.get('asset_id',asset.get('id',''))]=asset.get('file',asset.get('path',''))
 def add_public(name,block=None):
  if not name:return
  file=p.parent/name
  if file.parent!=p.parent or file.suffix!='.svg' or not file.is_file():
   unknown.append({'kind':'missing-figure','path':name});return
  if name not in used:blocks.append({'type':'figure',**figure_asset(file,'자료')});used.add(name)
 stem_text=''
 for block in q.get('blocks',[]):
  kind=block['type']
  if kind=='stem':stem_text=block.get('content','')
  elif kind=='condition':blocks.append({'type':'text','kind':'condition','text':block.get('content','')})
  elif kind in ['rich_text','material']:blocks.append({'type':'text','text':block.get('content',block.get('text',''))})
  elif kind in ['asset','figure']:
   ref=block.get('asset_ref');ref=ref.get('id') if isinstance(ref,dict) else ref
   name=public_assets.get(ref,ref if isinstance(ref,str) and ref.endswith('.svg') else None)
   if name:add_public(name,block)
   else:unknown.append({'kind':'unresolved-asset','ref':ref})
  else:unknown.append({'kind':'unsupported-block','block':block})
 for name in q.get('figures',[]):add_public(name)
 warnings.extend({'id':qid,**x} for x in unknown)
 stem=stem_text or q.get('stem',{}).get('text','')
 if not stem and blocks and blocks[0]['type']=='text':stem=blocks.pop(0)['text']
 opts=q.get('response',{}).get('options') or q.get('choices',[])
 options=[{'id':str(o.get('id',o.get('number'))),'text':o.get('content',o.get('text',''))} for o in opts]
 if len(options)<2 or len({o['id'] for o in options})!=len(options):raise ValueError(f'Invalid options {qid}')
 statements=q.get('response',{}).get('statements') or q.get('bogi',[])
 standards_q=q.get('curriculum',{}).get('standards',q.get('curriculum_codes',[]))
 related=[c['id'] for c in catalog['chapters'] if qid in chapter_items[c['id']] or c['standard'] in standards_q]
 number=int(qid.split('.')[-1]);meta={'id':qid,'revision':revision,'subject':subject,'formId':fid,'number':number,'title':stem,'chapterIds':related,'points':q.get('points')}
 catalog['questions'].append(meta)
 export(qid,{'meta':meta,'stem':stem,'blocks':blocks,'format':q.get('format',{}).get('kind') or q.get('response',{}).get('kind',''),'statements':[{'id':b.get('id',b.get('block_id',b['label'])),'label':b.get('label',''),'text':b['text']} for b in statements],'options':options,'issues':unknown})
 a=read(p.parent/'answer.json');answer=str(a.get('correct_option_id',a.get('answer','')))
 if answer not in [o['id'] for o in options]:raise ValueError(f'Invalid answer {qid}: {answer}')
 if revision!=a.get('revision'):warnings.append({'kind':'answer-revision-differs','id':qid,'item':revision,'answer':a.get('revision')})
 solution={'id':qid,'revision':revision,'sourceRevision':a.get('revision'),'answer':answer,'explanation':a.get('solution',a.get('explanation','')),'options':a.get('option_proofs') or [],'statements':a.get('statement_reviews') or [{'id':t['id'],'label':t.get('label',''),'text':next((b['text'] for b in statements if b.get('id')==t['id']),''),'truth':t.get('truth'),'reason':t.get('reason','')} for t in a.get('statement_truth',[])],'note':a.get('distractor_rationale',''),'textbook':[r['document_id'] for r in a.get('textbook_refs',[]) if r.get('document_id')]}
 solution['steps']=[]
 math_assets={x.get('id'):x for x in asset_meta.get('math',[])}
 for step in a.get('worked_steps',[]):
  if step.get('type')=='paragraph':
   if step.get('text') and step['text']!=solution['explanation']:solution['steps'].append({'type':'text','text':step['text']})
  elif step.get('type')=='math':
   asset=math_assets.get(step.get('id'))
   if not asset:raise ValueError(f'Missing worked math {qid}: {step.get("id")}')
   solution['steps'].append({'type':'figure','kind':'formula',**figure_asset(p.parent/asset['path'],'풀이 과정')})
  else:raise ValueError(f'Unknown worked step {qid}')
 export(qid+'.answer',solution,'solution');answers[qid]=solution
 search.append({'id':qid,'type':'question','title':f'{subject} · {int(qid.split(".")[1])}회 {number}번','text':stem+' '+ ' '.join(b.get('text','') for b in blocks),'target':qid,'course':subject})
for name in sorted({c['course'] for c in catalog['chapters']}):
 cs=[c for c in catalog['chapters'] if c['course']==name]
 catalog['courses'].append({'id':name,'title':name,'subject':'통합사회' if '사회'in name else '통합과학','chapters':[c['id'] for c in cs],'sectionCount':sum(len(c['sections']) for c in cs)})
for fid in sorted({q['formId'] for q in catalog['questions']}):
 qs=[q for q in catalog['questions'] if q['formId']==fid];catalog['forms'].append({'id':fid,'subject':qs[0]['subject'],'title':f'{qs[0]["subject"]} {int(fid.split(".")[1])}회','questions':[q['id'] for q in qs]})
# Keep actual source records without publishing production/review documents.
for p in rg('*.json'):
 if p.name in ['sources.json','source-registry.json']:
  catalog['sources'].append({'path':str(p.relative_to(DATA)),'data':read(p)})
references={}
for record in catalog['sources']:
 entries=record['data'] if isinstance(record['data'],list) else []
 for entry in entries:
  if isinstance(entry,dict) and entry.get('id') and entry.get('title'):
   references[entry['id']]={k:entry[k] for k in ['id','title','url','locator','usage'] if isinstance(entry.get(k),str)}
catalog['references']=list(references.values())
licenses={}
for text in rg('*.txt'):
 if '/fonts/' in text.as_posix() and ('LICENSE' in text.name.upper() or 'OFL' in text.name.upper()):
  licenses[text.name]={'name':text.name,'text':text.read_text()}
catalog['licenses']=list(licenses.values())
catalog['sourceIds']=sorted(source_ids)
export('search',search)
dump(GEN/'catalog.json',catalog)
(GEN/'assets.ts').write_text('/* Generated by scripts/build_content.py */\nexport const assets: Record<string, number> = {\n'+''.join(f'  {json.dumps(k)}: require({json.dumps(v)}),\n' for k,v in sorted(registry.items()))+'};\n')
report={'datasetArchiveVersion':VERSION,'readerMarksDropped':dropped,'sourceManifest':read(DATA/'manifest.json'),'actual':{'chapters':len(catalog['chapters']),'sections':len(catalog['sections']),'questions':len(catalog['questions']),'forms':len(catalog['forms'])},'issues':warnings,'answerBoundary':'Separate on-demand .solution assets; offline packages cannot keep answers secret.'}
dump(GEN/'import-report.json',report)
print(json.dumps(report['actual'],ensure_ascii=False)); print('Import diagnostics:',len(warnings))
