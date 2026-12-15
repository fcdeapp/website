// Interleaved original sample time (s), path and localization errors (mm), speed (m/s).
export function monitor(data:Float32Array){
  const n=data.length/4;
  if(!Number.isInteger(n)||!n)throw Error("Empty series");
  const sums=new Float64Array(n),peaks=new Float64Array(n);
  for(let i=0;i<n;i++){
    const j=4*i,v=data[j+1];
    if(!Number.isFinite(data[j])||i>0&&data[j]<=data[j-4])throw Error("Clock mismatch");
    sums[i]=(i?sums[i-1]:0)+v*v;
    peaks[i]=Math.max(i?peaks[i-1]:0,v);
  }
  const duration=data[data.length-4];
  const ceiling=Math.max(.01,peaks[n-1]);
  // Select the peak in each bin so narrow excursions survive downsampling.
  const bin=Math.max(1,Math.ceil(n/240));
  const points=[];
  if(Number.isFinite(ceiling))for(let i=0;i<n;i+=bin){
    let peak=i;
    for(let j=i+1;j<Math.min(n,i+bin);j++)if(data[4*j+1]>data[4*peak+1])peak=j;
    points.push((data[4*peak]/duration*300).toFixed(2)+","+(55-50*data[4*peak+1]/ceiling).toFixed(2));
  }
  function sample(time:number){
    let lo=0,hi=n;
    while(lo+1<hi){
      const mid=(lo+hi)>>1;
      if(data[4*mid]<=time+.00001)lo=mid;else hi=mid;
    }
    const j=4*lo;
    return {time:data[j],path:data[j+1],loc:data[j+2],speed:data[j+3],peak:peaks[lo],rms:Math.sqrt(sums[lo]/(lo+1))};
  }
  return {sample,points:points.join(" "),duration,ceiling,n};
}
