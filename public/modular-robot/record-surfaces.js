// Display-only surfaces. Recorded collision boxes and the downloaded estate stay intact.
export function separateFloors(shapes){
  const covered=[],result=[];
  for(const shape of shapes){
    const [body,tag,kind,size,at,q]=shape;
    // The exported static slabs have yaw 0 or 180 degrees. Never trim a moving lift or ramp.
    if(body||tag!=='floor'||kind!=='box'||q[1]||q[2]||(q[0]&&q[3])){
      result.push(shape);continue;
    }
    const [x,y,z]=at,[w,h,d]=size,top=z+d;
    const bounds=[x-w,y-h,x+w,y+h];
    let pieces=[bounds];
    for(const [left,bottom,right,upper,height] of covered){
      if(Math.abs(height-top)>1e-6)continue;
      pieces=pieces.flatMap(rect=>{
        const [a,b,c,e]=rect;
        const l=Math.max(a,left),r=Math.min(c,right),lo=Math.max(b,bottom),hi=Math.min(e,upper);
        if(r-l<1e-7||hi-lo<1e-7)return [rect];
        return [[a,b,l,e],[r,b,c,e],[l,b,r,lo],[l,hi,r,e]].filter(([x0,y0,x1,y1])=>x1-x0>1e-7&&y1-y0>1e-7);
      });
    }
    covered.push([...bounds,top]);
    for(const rect of pieces){
      const [a,b,c,e]=rect;
      result.push(rect===bounds?shape:[body,tag,kind,[(c-a)/2,(e-b)/2,d],[(a+c)/2,(b+e)/2,z],q]);
    }
  }
  return result;
}

// The work mesh uses Y-up coordinates, separate vertex IDs on coloured tiles and
// double-sided materials. Equal positions, including reversed winding, cover one face.
export function uniqueHorizontalFaces(geometry){
  const index=geometry.index,ids=index.array,p=geometry.attributes.position.array;
  const faces=new Set(),keys=[];
  const key=i=>keys[i]??=(p[3*i]+','+p[3*i+1]+','+p[3*i+2]);
  let n=0;
  for(let i=0;i<ids.length;i+=3){
    const a=ids[i],b=ids[i+1],c=ids[i+2],y=p[3*a+1];
    if(Math.max(Math.abs(y-p[3*b+1]),Math.abs(y-p[3*c+1]),Math.abs(p[3*b+1]-p[3*c+1]))<.0001){
      const face=[key(a),key(b),key(c)].sort().join('|');
      if(faces.has(face))continue;
      faces.add(face);
    }
    if(i!==n){ids[n]=a;ids[n+1]=b;ids[n+2]=c}
    n+=3;
  }
  geometry.setDrawRange(0,n);
  return (ids.length-n)/3;
}
