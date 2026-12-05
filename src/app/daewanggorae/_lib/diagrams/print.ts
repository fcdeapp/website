import type { DiagramDocument, DiagramNode } from '../schemas/diagram';
import { wrapLabel } from './geometry';

/** Reflow independent short paths into workbook rows; never infer or add connections.
 * Branches/cycles retain authored geometry, where spatial relationships may carry meaning. */
export function printDiagram(document:DiagramDocument):DiagramDocument {
  if(document.render.type!=='graph'||!document.nodes?.length||!document.edges?.length)return document;
  const nodes=document.nodes,edges=document.edges;
  const incoming=new Map<string,number>(),outgoing=new Map<string,typeof edges[number]>();
  for(const edge of edges){
    incoming.set(edge.target,(incoming.get(edge.target)||0)+1);
    if(outgoing.has(edge.source))return document;
    outgoing.set(edge.source,edge);
  }
  if([...incoming.values()].some(count=>count>1))return document;
  const byId=new Map(nodes.map(node=>[node.id,node]));
  const paths:DiagramNode[][]=[],seen=new Set<string>();
  for(const start of nodes.filter(node=>!incoming.has(node.id))){
    const path:DiagramNode[]=[];let current:DiagramNode|undefined=start;
    while(current){
      if(seen.has(current.id))return document;
      seen.add(current.id);path.push(current);
      const next=outgoing.get(current.id);current=next?byId.get(next.target):undefined;
    }
    paths.push(path);
  }
  if(seen.size!==nodes.length||paths.some(path=>path.length>3))return document;
  const fontSize=12.5,canvasWidth=440,padding=8,gap=90;
  let y=16;
  const positions=new Map<string,DiagramNode>();
  for(const path of paths){
    const width=(canvasWidth-padding*2-gap*(path.length-1))/path.length;
    const height=Math.max(50,...path.map(node=>wrapLabel(node.label,width-24,fontSize).length*17+24));
    path.forEach((node,index)=>positions.set(node.id,{...node,x:padding+width/2+index*(width+gap),y:y+height/2,width,height}));
    y+=height+32;
  }
  return {...document,nodes:nodes.map(node=>positions.get(node.id)!),
    edges:edges.map(edge=>({...edge,via:undefined,labelPosition:undefined})),
    render:{...document.render,canvas:{width:canvasWidth,height:y-16},fontSize,compact:undefined}};
}
