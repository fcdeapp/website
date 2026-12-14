type Point = [number, number];

// All map layers use the same square units, including on portrait screens.
export function roadMarker(points: Point[]) {
  const distances = [0];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i], prev = points[i - 1];
    distances.push(distances[i - 1] + Math.hypot(x - prev[0], y - prev[1]));
  }
  return (fraction: number) => {
    const distance = distances[distances.length - 1] * Math.min(1, Math.max(0, fraction));
    let lo = 0, hi = points.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (distances[mid] <= distance) lo = mid;
      else hi = mid;
    }
    // A repeated endpoint has no tangent. Use the last nonzero leg.
    while (lo > 0 && distances[hi] === distances[lo]) lo--;
    const f = (distance - distances[lo]) / (distances[hi] - distances[lo] || 1);
    const [x, y] = points[lo], dx = points[hi][0] - x, dy = points[hi][1] - y;
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;
    return { x: x + dx * f, y: y + dy * f, hi, angle };
  };
}

// The middle band spans 1400 × 700. An equally sized band on either side
// of it supplies the extra north/south extent for tall windows.
export function routeFrame(points: Point[], heightOverWidth: number) {
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  const height=1400*heightOverWidth;
  const scale=Math.max(1,Math.min(2.8,1060/(right-left),height*.56/(bottom-top)));
  const shiftX=Math.max(1400*(1-scale),Math.min(0,700-(left+right)*scale/2));
  const extra=height>700?700:0;
  const minY=(700+height)/2-(700+extra)*scale;
  const maxY=(700-height)/2+extra*scale;
  const shiftY=Math.max(minY,Math.min(maxY,350-(top+bottom)*scale/2));
  return {scale,shiftX,shiftY};
}
