// The studio sequence is a departure, not a reversible scroll timeline.
const clamp = (x: number) => Math.max(0, Math.min(1, x));
function smooth(start: number, end: number, x: number) {
  const t = clamp((x - start) / (end - start));
  return t * t * (3 - 2 * t);
}

function pose(p: number, returning: boolean, clearance = 0) {
  if (returning) {
    return {
      travel: 0, drift: 0, film: 0,
      // In a stacked layout, make room below the sticky header before
      // revealing the title. Keep the poster moving with the document.
      inset: Math.min(160, Math.max(0, clearance)),
      settle: smooth(.23, .74, p),
      rest: (1 - smooth(.28, .55, p)) * (1 - smooth(100, 160, clearance)),
    };
  }
  return {
    travel: smooth(0, .7, p), drift: smooth(.23, .49, p), film: 1,
    inset: 0, settle: 0, rest: 1 - smooth(.11, .42, p),
  };
}

export function introMotion() {
  let returning = false;
  let edge = 0;
  let current = pose(0, false);
  let turn: { from: typeof current; time: number; at: number } | undefined;

  return (distance: number, height: number, now: number, clearance = 0) => {
    let y = Math.min(height, Math.max(0, distance));
    // Measure from the last extreme so tiny trackpad deltas add up, but
    // inertial jitter can't toggle the shot. Clamp rubber-band overscroll.
    if (y <= 0 || y >= height - 1) {
      returning = y > 0;
      turn = undefined;
    } else if (returning ? y > edge + 8 : y < edge - 8) {
      returning = !returning;
      turn = { from: current, time: now, at: edge };
    } else if (returning ? y > edge : y < edge) {
      y = edge;
    }
    edge = y;
    const target = pose(edge / height, returning, clearance);
    if (turn) {
      // Blend from the pose actually on screen. Finish even if the user
      // stops immediately after turning, or jumps back in one swipe.
      const t = clamp(Math.max((now - turn.time) / 360, Math.abs(edge - turn.at) / (height * .27)));
      const { from } = turn;
      const mix = (a: number, b: number) => b + (a - b) * (1 - t) ** 3;
      current = {
        travel: mix(from.travel, target.travel),
        drift: mix(from.drift, target.drift),
        settle: mix(from.settle, target.settle),
        inset: mix(from.inset, target.inset),
        rest: mix(from.rest, target.rest),
        film: from.film + (target.film - from.film) * smooth(0, .46, t),
      };
      if (t >= 1) turn = undefined;
    } else current = target;
    return { ...current, returning, blending: !!turn };
  };
}
