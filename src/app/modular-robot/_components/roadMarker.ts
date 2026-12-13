type Point = [number, number];

// Position follows arc length in Seoul's 1400 × 700 map coordinates. Heading
// follows the same segment after its non-uniform stretch into the viewport.
export function roadMarker(points: Point[]) {
  const distances = [0];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i], prev = points[i - 1];
    distances.push(distances[i - 1] + Math.hypot(x - prev[0], y - prev[1]));
  }
  return (fraction: number, aspect: number) => {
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
    const angle = Math.atan2(dy, dx * aspect / 2) * 180 / Math.PI;
    return { x: x + dx * f, y: y + dy * f, hi, angle };
  };
}
