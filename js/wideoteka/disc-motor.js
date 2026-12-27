// Display speed, deliberately slower than a physical drive so the machining
// remains legible. Angle is the integral of speed, independent of frame rate.
const turn = Math.PI * 2;
export const cruise = turn / 2.45;
export const spinUp = 1.15;
export const coast = 2.6;

export function createDiscMotor(angle = 0) {
  let phase = angle, start = 0, target = 0, since = 0, duration = 0;
  function sample(now) {
    const t = Math.max(0, (now - since) / 1000);
    const u = duration ? Math.min(t / duration, 1) : 1;
    // The torque tapers off at the target. Integrate the ramp exactly so
    // even a background tab resumes at the right angle after coasting.
    const delta = target - start;
    const speed = start + delta * u * (2 - u);
    const travelled = target * t - delta * duration * u * (1 - u + u * u / 3);
    return { angle: (phase + travelled) % turn, speed: u === 1 ? target : speed };
  }
  function drive(now, ratio) {
    const next = cruise * ratio;
    if (next === target) return;
    const state = sample(now);
    phase = state.angle;
    start = state.speed;
    since = now;
    target = next;
    // A direction change under the seek keys uses active braking.
    duration = ratio === 0 ? coast * Math.min(1, Math.abs(start) / cruise)
      : Math.abs(ratio) > 1 ? 0.32 : spinUp * Math.min(1, Math.abs(target - start) / cruise);
  }
  return { sample, drive };
}
