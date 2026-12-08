export type BackpackStage = 'hidden' | 'appear' | 'grab' | 'open' | 'ready';

export interface BackpackPose {
  stage: BackpackStage;
  bagScale: number;
  bagPos: [number, number, number];
  bagYaw: number;
  bagPitch: number;
  bagOpen: number;
  bagGlow: number;
  bagOnBack: number;
  bagHold: number;
  bagLidReach: number;
  charYawOverride: number | null;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function computeBackpackPose(
  active: boolean,
  elapsedSec: number,
  pullPulse = 0
): BackpackPose {
  if (!active) {
    return {
      stage: 'hidden',
      bagScale: 0,
      bagPos: [0, 0.56, -0.34],
      bagYaw: Math.PI,
      bagPitch: 0.08,
      bagOpen: 0,
      bagGlow: 0,
      bagOnBack: 0,
      bagHold: 0,
      bagLidReach: 0,
      charYawOverride: null,
    };
  }

  // Phase 1: 0.0s -> 1.2s: Backpack materializes on Aldar's back while he turns 3/4 to show his back
  if (elapsedSec < 1.2) {
    const p = clamp01(elapsedSec / 0.75);
    const spring = p < 1 ? Math.sin(p * Math.PI * 0.5) * (1 + 0.14 * Math.sin(p * Math.PI)) : 1;
    const yawPhase = smoothstep(elapsedSec / 0.55);
    return {
      stage: 'appear',
      bagScale: Math.max(0.01, spring),
      bagPos: [0, 0.56 + (1 - p) * 0.12, -0.34],
      bagYaw: Math.PI,
      bagPitch: 0.08,
      bagOpen: 0,
      bagGlow: Math.sin(p * Math.PI) * 0.6,
      bagOnBack: 1,
      bagHold: smoothstep((elapsedSec - 0.95) / 0.25) * 0.35,
      bagLidReach: 0,
      charYawOverride: lerp(-0.35, -2.45, yawPhase),
    };
  }

  // Phase 2: 1.2s -> 2.5s: Aldar grabs backpack from behind, slips straps off, swings it around to front in both hands
  if (elapsedSec < 2.5) {
    const t = smoothstep((elapsedSec - 1.2) / 1.3);
    const arcAngle = t * Math.PI;
    const x = Math.sin(arcAngle) * 0.46;
    const z = lerp(-0.34, 0.50, t);
    const y = 0.56 + Math.sin(arcAngle) * 0.09 - t * 0.07;
    const bagYaw = lerp(Math.PI, 0.0, t);
    const bagOnBack = clamp01(1 - t * 2.4);
    const bagHold = lerp(0.35, 1.0, smoothstep(t * 1.4));
    const charYaw = lerp(-2.45, -0.26, smoothstep(t));

    return {
      stage: 'grab',
      bagScale: 1,
      bagPos: [x, y, z],
      bagYaw,
      bagPitch: lerp(0.08, 0.14, t),
      bagOpen: 0,
      bagGlow: 0.15,
      bagOnBack,
      bagHold,
      bagLidReach: 0,
      charYawOverride: charYaw,
    };
  }

  // Phase 3: 2.5s -> 3.7s: Aldar holds the backpack in front, reaches up to unfasten clasp, and opens the 3D flap!
  if (elapsedSec < 3.7) {
    const t = smoothstep((elapsedSec - 2.5) / 1.2);
    const reachBell = Math.sin(clamp01(t / 0.7) * Math.PI);
    const openT = smoothstep((t - 0.22) / 0.78);

    return {
      stage: 'open',
      bagScale: 1,
      bagPos: [0, 0.49 + Math.sin(openT * Math.PI) * 0.03, 0.50],
      bagYaw: 0,
      bagPitch: lerp(0.14, 0.22, openT),
      bagOpen: openT,
      bagGlow: openT * 1.25,
      bagOnBack: 0,
      bagHold: 1,
      bagLidReach: reachBell,
      charYawOverride: -0.26,
    };
  }

  // Phase 4: >= 3.7s: Backpack stays open in Aldar's hands, gently floating/breathing and pulsing when an item is drawn
  const breath = Math.sin((elapsedSec - 3.7) * 2.4) * 0.012;
  const bounce = pullPulse * 0.05;
  return {
    stage: 'ready',
    bagScale: 1 + pullPulse * 0.08,
    bagPos: [0, 0.49 + breath + bounce, 0.50],
    bagYaw: Math.sin((elapsedSec - 3.6) * 1.4) * 0.04,
    bagPitch: 0.22 - pullPulse * 0.08,
    bagOpen: 1,
    bagGlow: 0.95 + pullPulse * 0.9,
    bagOnBack: 0,
    bagHold: 1,
    bagLidReach: pullPulse * 0.4,
    charYawOverride: null,
  };
}
