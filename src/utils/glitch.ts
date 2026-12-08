/** Pure timing for glitch blocks (unit-tested). */
export function glitchSolidAt(
  time: number,
  period: number,
  offset: number,
  onRatio: number,
): { solid: boolean; warning: boolean } {
  const phase = (((time + offset) % period) + period) % period;
  const onTime = period * onRatio;
  const solid = phase < onTime;
  const warning = solid && phase > onTime - 450;
  return { solid, warning };
}
