import { useEffect, useRef } from 'react';
import { soundFx } from './soundFx';
import { computeBackpackPose, type BackpackStage } from './backpackChoreo';

export interface CharacterPoseTarget {
  x: number;
  s: number;
  z: number;
  ty: number;
  yaw: number;
  wv: number;
  pt: number;
  smile: number;
  tilt: number;
  nod: number;
  side: number;
  scan: number;
  gl: number;
  big: number;
}

interface AldarCanvasProps {
  poseTarget: CharacterPoseTarget;
  happyUntil: number;
  sadUntil: number;
  talkUntil: number;
  bowAmount?: number;
  introPhase: number;
  introDarkBg: boolean;
  onIntroArrive: () => void;
  backpackActive: boolean;
  backpackPullTrigger: number;
  onBackpackStageChange?: (stage: BackpackStage) => void;
  onCanvasClick?: () => void;
  onWebGLUnavailable?: () => void;
}

const FRAGMENT_SHADER = `precision highp float;
uniform vec2 R, look;
uniform float T, yaw, blink, joy, gloom, talk, bow, walk, W, wv, pt, smile, tilt, nod, zoom, ty, side, stageGlow;
uniform vec3 bagPos;
uniform float bagScale, bagYaw, bagPitch, bagOpen, bagGlow, bagOnBack, bagHold, bagLidReach;

float sm(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float el(vec3 p, vec3 r) {
  float k = length(p / r);
  float k1 = length(p / (r * r));
  return k * (k - 1.0) / max(k1, 0.0001);
}

float cap(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0)) - r;
}

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

vec2 u(vec2 a, float d, float m) {
  return d < a.x ? vec2(d, m) : a;
}

mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, s, -s, c);
}

float bob() {
  float idleBreath = sin(T * 2.15) * 0.008;
  float walkBob = walk * abs(sin(W)) * 0.058;
  float joyBob = joy * abs(sin(T * 8.2)) * 0.105;
  return idleBreath + walkBob + joyBob;
}

vec3 applyWaistBow(vec3 p) {
  vec3 bp = p;
  bp.y -= 0.28;
  bp.yz = rot2(bow * 0.34) * bp.yz;
  bp.y += 0.28;
  return bp;
}

vec3 HD(vec3 p) {
  vec3 wp = applyWaistBow(p);
  vec3 h = wp - vec3(0.0, 1.5, 0.0);
  h.y += gloom * 0.05 + sin(T * 2.1) * 0.006 + 0.55;
  float headWalkTilt = walk * sin(W) * 0.036;
  float headIdleSway = (1.0 - walk) * sin(T * 1.15) * 0.025;
  float headShake = gloom * sin(T * 9.0) * 0.09;
  h.xy = rot2(tilt + headWalkTilt + headIdleSway) * h.xy;
  h.xz = rot2(headShake) * h.xz;
  h.yz = rot2(nod + bow * 0.14) * h.yz;
  h.y -= 0.55;
  return h;
}

vec3 toBagLocal(vec3 p) {
  vec3 bp = p - bagPos;
  bp.xz = rot2(-bagYaw) * bp.xz;
  bp.yz = rot2(-bagPitch) * bp.yz;
  bp /= max(bagScale, 0.01);
  return bp;
}

vec2 mapBag(vec3 p) {
  vec3 bp = toBagLocal(p);
  float bound = (length(bp) - 0.52) * bagScale;
  if (bound > 0.18) {
    return vec2(bound, 10.0);
  }

  vec3 bpq = vec3(abs(bp.x), bp.y, bp.z);

  float body = sdBox(bp, vec3(0.165, 0.195, 0.105)) - 0.038;
  if (bagOpen > 0.04) {
    float cav = sdBox(bp - vec3(0.0, 0.135, 0.0), vec3(0.125, 0.11 * bagOpen, 0.075)) - 0.014;
    body = max(body, -cav);
  }

  float sidePockets = sdBox(bpq - vec3(0.195, -0.055, 0.0), vec3(0.024, 0.088, 0.062)) - 0.016;
  body = sm(body, sidePockets, 0.012);

  vec2 res = vec2(body, 10.0);

  float frontPocket = sdBox(bp - vec3(0.0, -0.075, 0.118), vec3(0.12, 0.078, 0.026)) - 0.014;
  res = u(res, frontPocket, 11.0);

  float handle = cap(bpq, vec3(0.055, 0.225, -0.075), vec3(0.0, 0.285, -0.075), 0.017);
  res = u(res, handle, 11.0);

  if (bagOnBack > 0.05) {
    float strapTop = cap(bpq, vec3(0.13, 0.17, 0.06), vec3(0.165, 0.25, 0.26 * bagOnBack), 0.021);
    float strapFront = cap(bpq, vec3(0.165, 0.25, 0.26 * bagOnBack), vec3(0.18, -0.10, 0.42 * bagOnBack), 0.020);
    float strapLow = cap(bpq, vec3(0.18, -0.10, 0.42 * bagOnBack), vec3(0.15, -0.15, 0.07), 0.019);
    res = u(res, min(strapTop, min(strapFront, strapLow)), 11.0);
  } else {
    float sideStrap = cap(bpq, vec3(0.155, 0.14, -0.105), vec3(0.165, -0.13, -0.105), 0.016);
    res = u(res, sideStrap, 11.0);
  }

  vec3 lp = bp - vec3(0.0, 0.20, -0.105);
  lp.yz = rot2(bagOpen * 2.05) * lp.yz;
  lp -= vec3(0.0, -0.005, 0.112);

  float flapTop = sdBox(lp, vec3(0.178, 0.022, 0.115)) - 0.016;
  float flapFront = sdBox(lp - vec3(0.0, -0.062, 0.114), vec3(0.162, 0.058, 0.015)) - 0.012;
  float flap = sm(flapTop, flapFront, 0.018);
  res = u(res, flap, 10.0);

  vec3 mp = bp - vec3(0.0, -0.072, 0.148);
  float medallion = el(mp, vec3(0.044, 0.044, 0.018));
  float clasp = sdBox(lp - vec3(0.0, -0.088, 0.132), vec3(0.032, 0.028, 0.014)) - 0.006;
  float sideBuckles = sdBox(bpq - vec3(0.22, -0.01, 0.0), vec3(0.008, 0.018, 0.020)) - 0.004;
  res = u(res, min(medallion, min(clasp, sideBuckles)), 12.0);

  if (bagOpen > 0.12) {
    float core = sdBox(bp - vec3(0.0, 0.10, 0.0), vec3(0.105, 0.055 * bagOpen, 0.058)) - 0.01;
    float orb = length(bp - vec3(0.0, 0.17 + 0.06 * bagOpen + 0.02 * sin(T * 3.5), 0.01)) - 0.045 * bagOpen;
    res = u(res, min(core, orb), 13.0);
  }

  res.x *= bagScale;
  return res;
}

vec2 map(vec3 p) {
  p.y -= bob();
  float sg = p.x < 0.0 ? -1.0 : 1.0;

  // Natural torso waist bow + hip weight shift + walk counter-twist
  vec3 tp = applyWaistBow(p);
  float hipSway = walk * sin(W) * 0.062 + (1.0 - walk) * sin(T * 1.15) * 0.022;
  tp.xz = rot2(hipSway) * tp.xz;
  vec3 tq = vec3(abs(tp.x), tp.y, tp.z);

  vec3 q = vec3(abs(p.x), p.y, p.z);
  vec3 h = HD(p);
  vec3 hq = vec3(abs(h.x), h.y, h.z);

  // Soft sculpted head with expressive cheeks, nose bridge, ears, and neck
  float head = el(h, vec3(0.57, 0.55, 0.53));
  head = sm(head, el(h - vec3(0.0, -0.17, 0.06), vec3(0.45, 0.34, 0.43)), 0.15);
  head = sm(head, el(hq - vec3(0.25, -0.105 + (smile + joy * 0.4) * 0.022, 0.415), vec3(0.14, 0.105, 0.12)), 0.085);
  head = max(head, -(length(hq - vec3(0.2, 0.02, 0.52)) - 0.135));
  head = sm(head, el(h - vec3(0.0, -0.105, 0.545), vec3(0.062, 0.052, 0.062)), 0.05);
  head = sm(head, el(hq - vec3(0.56, -0.03, 0.0), vec3(0.08, 0.13, 0.07)), 0.04);
  head = sm(head, cap(tp, vec3(0.0, 0.8, 0.0), vec3(0.0, 1.1, 0.0), 0.142), 0.06);
  vec2 r = vec2(head, 1.0);

  // Eyes
  r = u(r, length(hq - vec3(0.2, 0.02, 0.385)) - 0.13, 2.0);

  // Expressive arched eyebrows synced with smile, wave, joy & talk
  float by = 0.2 + joy * 0.036 + smile * 0.018 + wv * 0.016 + talk * 0.01;
  r = u(
    r,
    min(
      cap(hq, vec3(0.1, by + 0.015 + gloom * 0.05, 0.53), vec3(0.2, by + 0.045, 0.52), 0.016),
      cap(hq, vec3(0.2, by + 0.04, 0.52), vec3(0.31, by + 0.012, 0.46), 0.012)
    ),
    3.0
  );

  // Hair & takiya hat with swaying golden tassel
  float hair = el(h - vec3(0.0, 0.05, -0.03), vec3(0.61, 0.57, 0.57));
  hair = max(hair, -el(h - vec3(0.0, -0.2, 0.46), vec3(0.53, 0.52, 0.42)));
  hair = max(hair, -(h.y + 0.2 - h.z * 0.3));
  hair += 0.008 * sin(atan(h.x, h.z) * 34.0 + h.y * 14.0);
  r = u(r, hair * 0.8, 3.0);

  float hat = max(el(h - vec3(0.0, 0.2, -0.02), vec3(0.52, 0.5, 0.5)), 0.34 - h.y + h.z * 0.1);
  r = u(r, hat - 0.015, 4.0);
  float tasselSway = walk * sin(W) * 0.042 + wv * sin(T * 3.0) * 0.018 + bow * 0.04;
  r = u(r, length(h - vec3(tasselSway, 0.72, -0.02)) - 0.05, 9.0);

  // Breathing chapan torso + collar detail
  float breathExpand = 1.0 + sin(T * 2.15) * 0.016;
  float torso = cap(tp, vec3(0.0, 0.38, 0.0), vec3(0.0, 0.72, 0.0), 0.275 * breathExpand);
  torso = sm(torso, el(tp - vec3(0.0, 0.37, 0.0), vec3(0.335 * breathExpand, 0.22, 0.27)), 0.1);
  r = u(r, torso, 5.0);

  // Articulated arms: relaxed natural elbow bend at idle, walk swing, expressive wave, & backpack hold
  float sw = sin(W) * walk * sg;
  float armBackSwing = -sw * 0.48;
  float idleBreathArm = (1.0 - walk) * sin(T * 2.15) * 0.012;
  vec3 shQ = vec3(0.25, 0.78, 0.0);
  float waveMask = step(0.0, p.x * side);

  vec3 hr = vec3(0.51 + idleBreathArm, 0.34 + max(0.0, -sw) * 0.06, 0.09 + armBackSwing);
  vec3 el1 = vec3(0.44 + idleBreathArm * 0.5, 0.56, 0.01 + armBackSwing * 0.55);

  float w = max(joy, wv);
  float wavePhase = sin(T * 5.2);
  float waveWrist = cos(T * 5.2);
  vec3 waveHand = vec3(0.73 + 0.13 * wavePhase, 1.16 + 0.045 * waveWrist, 0.17);
  vec3 waveElbow = vec3(0.55 + 0.03 * wavePhase, 0.80, 0.07);

  vec3 hl = mix(hr, waveHand, w);
  vec3 ell = mix(el1, waveElbow, w);
  hl = mix(hl, vec3(0.85, 0.8, 0.16), pt * (1.0 - w));
  ell = mix(ell, vec3(0.52, 0.7, 0.05), pt * (1.0 - w));

  vec3 hh = mix(hr, hl, waveMask);
  vec3 ee = mix(el1, ell, waveMask);
  if (joy > 0.5) {
    hh = hl;
    ee = ell;
  }

  vec3 armSh = shQ;
  vec3 armP = tq;
  if (bagHold > 0.01) {
    armSh = vec3(0.25 * sg, 0.78, 0.0);
    armP = p;
    vec3 handOffset = vec3(
      0.21 * sg,
      -0.01 + (sg > 0.0 ? bagLidReach * 0.24 : 0.0),
      0.01 + (sg > 0.0 ? bagLidReach * 0.14 : 0.0)
    );
    handOffset.xz = rot2(bagYaw) * handOffset.xz;
    vec3 bagHand = bagPos + handOffset;
    vec3 bagElbow = mix(armSh, bagHand, 0.46) + vec3(0.21 * sg, -0.09, -0.04);

    vec3 stdHand = vec3(hh.x * sg, hh.y, hh.z);
    vec3 stdElbow = vec3(ee.x * sg, ee.y, ee.z);
    hh = mix(stdHand, bagHand, bagHold);
    ee = mix(stdElbow, bagElbow, bagHold);
  }

  r = u(r, sm(cap(armP, armSh, ee, 0.1), cap(armP, ee, hh, 0.085), 0.045), 6.0);
  float thumbSign = bagHold > 0.01 ? sg : 1.0;
  float palm = length(armP - hh - normalize(hh - ee) * 0.08) - 0.095;
  float thumb = length(armP - hh - vec3(-0.07 * thumbSign, 0.035, 0.09)) - 0.042;
  r = u(r, sm(palm, thumb, 0.04), 1.0);

  // Articulated knee-jointed legs & heel-toe tilted boots
  float stride = sin(W) * walk * sg;
  float kneeLift = max(0.0, cos(W) * sg) * walk * 0.135;
  vec3 hip = vec3(0.15, 0.28, 0.0);
  vec3 knee = vec3(0.16, 0.05 + kneeLift * 0.75, stride * 0.22 + kneeLift * 0.45);
  vec3 ankle = vec3(0.17, -0.19 + kneeLift, stride * 0.34);

  float thigh = cap(q, hip, knee, 0.128);
  float shin = cap(q, knee, ankle, 0.118);
  r = u(r, sm(thigh, shin, 0.04), 7.0);

  vec3 bpBoot = q - vec3(0.18, ankle.y - 0.12, ankle.z + 0.07);
  bpBoot.yz = rot2(-stride * 0.45) * bpBoot.yz;
  float bootFoot = el(bpBoot, vec3(0.16, 0.11, 0.23));
  float bootCuff = cap(q, ankle - vec3(0.0, 0.11, 0.0), ankle + vec3(0.0, 0.08, 0.0), 0.132);
  r = u(r, sm(bootFoot, bootCuff, 0.05), 8.0);

  if (bagScale > 0.02) {
    vec2 bd = mapBag(p);
    r = u(r, bd.x, bd.y);
  }

  return r;
}

vec3 nor(vec3 p) {
  vec2 e = vec2(0.0022, -0.0022);
  return normalize(
    e.xyy * map(p + e.xyy).x +
    e.yyx * map(p + e.yyx).x +
    e.yxy * map(p + e.yxy).x +
    e.xxx * map(p + e.xxx).x
  );
}

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - R) / R.y;
  vec3 ro = vec3(0.0, 1.0 + ty, 6.0);
  vec3 rd = normalize(vec3(uv * 1.46 / zoom, -6.0));
  float c = cos(yaw), s = sin(yaw);
  mat3 M = mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
  ro = M * ro;
  rd = M * rd;

  float t = 4.0, m = 0.0;
  bool hit = false;
  for (int i = 0; i < 96; i++) {
    vec2 d = map(ro + rd * t);
    if (d.x < 0.0014) {
      hit = true;
      m = d.y;
      break;
    }
    t += d.x * 0.86;
    if (t > 8.2) break;
  }

  if (!hit) {
    float k = (-0.43 - ro.y) / rd.y;
    vec4 bgOut = vec4(0.0);
    if (k > 0.0) {
      vec3 g = ro + rd * k;
      float r2 = dot(g.xz, g.xz);
      float sh = 0.36 * exp(-3.4 * r2);
      float edgeFade = smoothstep(0.95, 0.25, length(g.xz));
      float spot = stageGlow * 0.56 * exp(-1.9 * r2) * edgeFade;
      bgOut = vec4(vec3(1.0, 0.87, 0.48) * spot, max(sh, spot));
    }
    gl_FragColor = bgOut;
    return;
  }

  vec3 p = ro + rd * t, n = nor(p);
  vec3 o = p;
  o.y -= bob();
  vec3 ot = applyWaistBow(o);
  vec3 h = HD(o);
  vec3 hq = vec3(abs(h.x), h.y, h.z);

  vec3 col = vec3(0.5);
  float spec = 0.08, pw = 16.0;
  float emissive = 0.0;

  if (m < 1.5) {
    // Warm skin tone with rosy cheek gradient + soft nose highlight
    col = vec3(0.93, 0.66, 0.48);
    col = mix(
      col,
      vec3(0.96, 0.42, 0.38),
      (0.56 + smile * 0.18) * exp(-56.0 * dot(hq.xy - vec2(0.32, -0.12), hq.xy - vec2(0.32, -0.12))) * step(0.2, h.z)
    );
    // Subtle soft highlight on nose tip
    col += vec3(0.06, 0.04, 0.03) * exp(-180.0 * dot(h.xy - vec2(0.0, -0.10), h.xy - vec2(0.0, -0.10))) * step(0.45, h.z);

    if (h.z > 0.3) {
      float talkAnim = talk * (0.5 + 0.5 * sin(T * 15.0));
      float open = joy * 0.055 + smile * 0.015 + talkAnim * 0.046;
      float cy = -0.25 + (0.9 + smile * 0.62 - gloom * 1.8) * h.x * h.x;
      float d = abs(h.y - cy);
      if (abs(h.x) < 0.15) {
        if (h.y < cy && h.y > cy - open * (1.0 - h.x * h.x / 0.0225) * 1.6) {
          col = vec3(0.42, 0.07, 0.10);
        }
        col = mix(vec3(0.62, 0.2, 0.2), col, smoothstep(0.008, 0.018, d));
      }
    }
  } else if (m < 2.5) {
    vec3 e = hq - vec3(0.2, 0.02, 0.385);
    e.x *= sign(h.x);
    vec3 dir = normalize(vec3(look.x * 0.35, look.y * 0.3, 1.0));
    float a = distance(normalize(e), dir);
    col = vec3(0.97);
    if (a < 0.52) col = mix(vec3(0.54, 0.29, 0.09), vec3(0.18, 0.08, 0.03), smoothstep(0.26, 0.52, a));
    if (a < 0.27) col = vec3(0.02);
    if (distance(normalize(e), normalize(dir + vec3(-0.2, 0.25, 0.0))) < 0.12) col = vec3(1.65);
    if (distance(normalize(e), normalize(dir + vec3(0.18, -0.18, 0.0))) < 0.055) col = vec3(1.25);
    float lid = 0.13 - blink * 0.27;
    if (e.y > lid) col = vec3(0.86, 0.56, 0.42);
    if (abs(e.y - lid) < 0.014) col = vec3(0.1, 0.04, 0.02);
    spec = 0.65;
    pw = 85.0;
  } else if (m < 3.5) {
    col = vec3(0.075, 0.045, 0.035);
    spec = 0.28;
    pw = 24.0;
  } else if (m < 4.5) {
    float a = atan(h.x, h.z);
    col = vec3(0.04, 0.36, 0.45);
    float y = h.y - h.z * 0.1;
    float z = abs(fract(a * 3.8197) - 0.5);
    if (y < 0.46) col = vec3(0.62, 0.05, 0.07);
    if (abs(y - 0.405) < 0.045 * (1.0 - 2.0 * z)) col = vec3(1.0, 0.72, 0.15);
    if (abs(y - 0.47) < 0.012 || abs(y - 0.35) < 0.01) col = vec3(1.0, 0.72, 0.15);
    if (y > 0.52 && abs(length(vec2(z * 0.35, y - 0.57)) - 0.038) < 0.01) col = vec3(1.0, 0.72, 0.15);
  } else if (m < 5.5) {
    col = vec3(0.93, 0.92, 0.86);
    float open = 0.045 + (ot.y - 0.3) * 0.17;
    if (abs(ot.x) > open || ot.z < 0.0) {
      col = vec3(0.55, 0.06, 0.09);
      if (ot.z > 0.0 && abs(ot.x) - open < 0.045) {
        col = vec3(1.0, 0.72, 0.15);
        if (fract(ot.y * 16.0) < 0.3) col = vec3(0.04, 0.36, 0.45);
      }
      float f = length(vec2(abs(ot.x) - 0.18, ot.y - 0.55));
      if (ot.z > 0.0 && (abs(f - 0.065) < 0.012 || f < 0.022)) col = vec3(1.0, 0.72, 0.15);
    }
    if (abs(ot.y - 0.33) < 0.045) {
      col = vec3(0.2, 0.1, 0.05);
      if (abs(ot.x) < 0.06 && ot.z > 0.0) col = vec3(1.0, 0.75, 0.2);
    }
  } else if (m < 6.5) {
    col = vec3(0.93, 0.92, 0.86);
  } else if (m < 7.5) {
    col = vec3(0.08, 0.13, 0.3);
  } else if (m < 8.5) {
    col = vec3(0.28, 0.12, 0.05);
    if (abs(o.y + 0.18) < 0.025) col = vec3(1.0, 0.72, 0.15);
    spec = 0.35;
    pw = 30.0;
  } else if (m < 9.5) {
    col = vec3(1.0, 0.72, 0.15);
    spec = 0.7;
    pw = 40.0;
  } else if (m < 10.5) {
    vec3 bp = toBagLocal(o);
    col = vec3(0.74, 0.11, 0.14);
    float weave = abs(fract(bp.x * 16.0 + bp.y * 16.0) - 0.5) + abs(fract(bp.x * 16.0 - bp.y * 16.0) - 0.5);
    if (weave < 0.24 && bp.y > 0.02) col = mix(col, vec3(0.95, 0.68, 0.16), 0.38);
    if (abs(bp.y - 0.11) < 0.012 && bp.z > 0.06) col = vec3(1.0, 0.75, 0.18);
    spec = 0.22;
    pw = 24.0;
  } else if (m < 11.5) {
    vec3 bp = toBagLocal(o);
    if (bp.z > 0.08 && bp.y < 0.04) {
      col = vec3(0.05, 0.42, 0.52);
      if (abs(abs(bp.x) - 0.105) < 0.008 || abs(bp.y + 0.14) < 0.008) col = vec3(1.0, 0.74, 0.16);
    } else {
      col = vec3(0.26, 0.10, 0.07);
    }
    spec = 0.3;
    pw = 28.0;
  } else if (m < 12.5) {
    col = vec3(1.0, 0.76, 0.18);
    spec = 0.85;
    pw = 64.0;
  } else {
    col = vec3(1.0, 0.88, 0.42);
    emissive = 0.95 * bagGlow;
  }

  vec3 l = normalize(M * vec3(-0.6, 0.7, 0.8));
  float sd = 1.0, k = 0.03;
  for (int i = 0; i < 16; i++) {
    float d = map(p + n * 0.004 + l * k).x;
    sd = min(sd, 10.0 * d / k);
    k += clamp(d, 0.03, 0.16);
    if (sd < 0.0) break;
  }
  sd = clamp(sd, 0.0, 1.0);
  float ao = clamp(0.45 + 0.55 * map(p + n * 0.12).x / 0.12, 0.0, 1.0);
  float df = max(dot(n, l), 0.0) * sd;
  vec3 lin = col * col;
  if (col.r > 1.0) lin = col;
  vec3 c1 = lin * (df * vec3(1.15, 1.05, 0.92) + ao * (0.38 + 0.16 * n.y) * vec3(0.85, 0.92, 1.08));
  if (m < 1.5) c1 += lin * vec3(0.28, 0.05, 0.02) * (1.0 - df) * ao;
  c1 += spec * pow(max(dot(n, normalize(l - rd)), 0.0), pw) * sd;
  c1 += (0.22 + 0.16 * stageGlow) * pow(1.0 - max(dot(n, -rd), 0.0), 3.0) * ao * vec3(0.75, 0.88, 1.0);

  if (bagOpen > 0.05 && bagGlow > 0.05) {
    vec3 glowOrigin = bagPos + vec3(0.0, 0.12, 0.0);
    float distGlow = length(o - glowOrigin);
    c1 += vec3(1.0, 0.65, 0.15) * (0.38 * bagGlow * exp(-3.8 * distGlow));
  }
  c1 += lin * emissive;

  gl_FragColor = vec4(sqrt(max(c1, vec3(0.0))), 1.0);
}`;

export function AldarCanvas({
  poseTarget,
  happyUntil,
  sadUntil,
  talkUntil,
  bowAmount = 0,
  introPhase,
  introDarkBg,
  onIntroArrive,
  backpackActive,
  backpackPullTrigger,
  onBackpackStageChange,
  onCanvasClick,
  onWebGLUnavailable,
}: AldarCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    poseTarget,
    happyUntil,
    sadUntil,
    talkUntil,
    bowAmount,
    introPhase,
    introDarkBg,
    onIntroArrive,
    backpackActive,
    onBackpackStageChange,
    onCanvasClick,
    onWebGLUnavailable,
  });

  propsRef.current = {
    poseTarget,
    happyUntil,
    sadUntil,
    talkUntil,
    bowAmount,
    introPhase,
    introDarkBg,
    onIntroArrive,
    backpackActive,
    onBackpackStageChange,
    onCanvasClick,
    onWebGLUnavailable,
  };

  const bagStartRef = useRef<number | null>(null);
  const lastStageRef = useRef<BackpackStage>('hidden');
  const pullPulseRef = useRef<number>(0);

  useEffect(() => {
    if (backpackActive) {
      bagStartRef.current = performance.now();
      lastStageRef.current = 'hidden';
    } else {
      bagStartRef.current = null;
      if (lastStageRef.current !== 'hidden') {
        lastStageRef.current = 'hidden';
        onBackpackStageChange?.('hidden');
      }
    }
  }, [backpackActive, onBackpackStageChange]);

  useEffect(() => {
    if (backpackPullTrigger > 0) {
      pullPulseRef.current = 1.0;
    }
  }, [backpackPullTrigger]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;

    const gl = cv.getContext('webgl', {
      premultipliedAlpha: true,
      antialias: false,
      powerPreference: 'default',
    });

    if (!gl) {
      propsRef.current.onWebGLUnavailable?.();
      return;
    }

    let isSoftwareGl = false;
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        isSoftwareGl = /SwiftShader|llvmpipe|Software|Mesa OffScreen/i.test(rendererStr);
      }
    } catch {
      isSoftwareGl = false;
    }

    cv.width = isSoftwareGl ? 300 : 480;
    cv.height = isSoftwareGl ? 400 : 640;

    const compileShader = (type: number, source: string) => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error('Shader compile error:', gl.getShaderInfoLog(s));
        gl.deleteShader(s);
        return null;
      }
      return s;
    };

    const vs = compileShader(
      gl.VERTEX_SHADER,
      'attribute vec2 a;void main(){gl_Position=vec4(a,0.0,1.0);}'
    );
    const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      propsRef.current.onWebGLUnavailable?.();
      return;
    }

    const pr = gl.createProgram();
    if (!pr) return;
    gl.attachShader(pr, vs);
    gl.attachShader(pr, fs);
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(pr));
      propsRef.current.onWebGLUnavailable?.();
      return;
    }
    gl.useProgram(pr);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const uniformNames = [
      'R',
      'T',
      'yaw',
      'blink',
      'joy',
      'gloom',
      'talk',
      'bow',
      'look',
      'walk',
      'W',
      'wv',
      'pt',
      'smile',
      'tilt',
      'nod',
      'zoom',
      'ty',
      'side',
      'stageGlow',
      'bagPos',
      'bagScale',
      'bagYaw',
      'bagPitch',
      'bagOpen',
      'bagGlow',
      'bagOnBack',
      'bagHold',
      'bagLidReach',
    ] as const;

    const L: Record<string, WebGLUniformLocation | null> = {};
    for (const name of uniformNames) {
      L[name] = gl.getUniformLocation(pr, name);
    }

    const P = {
      x: propsRef.current.poseTarget.x,
      walk: 0,
      W: 0,
      yaw: -1.12,
      z: 1,
      ty: 0,
      s: 1,
      big: propsRef.current.poseTarget.big,
      wv: 0,
      pt: 0,
      smile: 0.5,
      tilt: 0,
      nod: 0,
      gl: 0,
      talk: 0,
      bow: 0,
      side: 1,
      stageGlow: propsRef.current.introDarkBg ? 1 : 0,
    };

    let dragX: number | null = null;
    let dragMoved = false;
    let dyaw = 0;
    let lx = 0;
    let ly = 0;
    let last = performance.now();
    const t0 = last;
    let arriveSignaled = false;
    let lastStepHalf = 0;
    let rafId = 0;
    let disposed = false;

    const ez = (a: number, b: number, k: number, dt: number) =>
      a + (b - a) * (1 - Math.exp(-k * dt));

    const onPointerDown = (e: PointerEvent) => {
      dragX = e.clientX;
      dragMoved = false;
      cv.setPointerCapture(e.pointerId);
    };
    const onPointerUp = () => {
      if (dragX !== null && !dragMoved) {
        propsRef.current.onCanvasClick?.();
      }
      dragX = null;
    };
    const onPointerMove = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      lx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 400));
      ly = Math.max(-1, Math.min(1, -(e.clientY - r.top - r.height * 0.3) / 400));
      if (dragX !== null) {
        const delta = e.clientX - dragX;
        if (Math.abs(delta) > 4) dragMoved = true;
        dyaw -= delta * 0.012;
        dragX = e.clientX;
      }
    };

    cv.addEventListener('pointerdown', onPointerDown);
    cv.addEventListener('pointerup', onPointerUp);
    cv.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('pointermove', onPointerMove);

    const frameInterval = isSoftwareGl ? 50 : 33;

    const renderFrame = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(renderFrame);
      if (now - last < frameInterval) return;

      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const T = (now - t0) / 1000;
      const {
        poseTarget: G,
        happyUntil: happyEnd,
        sadUntil: sadEnd,
        talkUntil: talkEnd,
        bowAmount: targetBow,
        introPhase: phase,
        introDarkBg: darkStage,
        onIntroArrive: arriveCb,
        backpackActive: bagOn,
        onBackpackStageChange: stageCb,
      } = propsRef.current;

      const W = window.innerWidth;
      const H = window.innerHeight;
      const por = H > W * 0.95 || W < 768;
      const targetX = por && phase >= 3 ? 0.5 + (G.x - 0.5) * 0.35 : G.x;
      const d = targetX - P.x;
      const absD = Math.abs(d);
      const mv = absD > 0.003;

      if (mv) {
        const maxSpeed = phase < 3 ? 0.62 : 0.56;
        const speed = Math.min(maxSpeed, Math.max(0.11, absD * 2.1));
        P.x += Math.sign(d) * Math.min(absD, speed * dt);
      }

      const walkTarget = mv ? Math.min(1, absD * 7.5) : 0;
      P.walk = ez(P.walk, walkTarget, 10, dt);
      P.W += dt * (6.6 + 2.4 * P.walk) * P.walk;

      const stepHalf = Math.floor(P.W / Math.PI);
      if (stepHalf !== lastStepHalf) {
        lastStepHalf = stepHalf;
        if (P.walk > 0.35) {
          soundFx.playStep();
        }
      }

      if (phase === 1 && absD < 0.035 && !arriveSignaled) {
        arriveSignaled = true;
        arriveCb();
      }
      if (phase === 0) {
        arriveSignaled = false;
      }

      pullPulseRef.current = Math.max(0, pullPulseRef.current - dt * 1.9);
      const bagElapsed = bagOn && bagStartRef.current !== null ? (now - bagStartRef.current) / 1000 : 0;
      const bagPose = computeBackpackPose(bagOn, bagElapsed, pullPulseRef.current);

      if (bagPose.stage !== lastStageRef.current) {
        lastStageRef.current = bagPose.stage;
        stageCb?.(bagPose.stage);
      }

      const moveYaw = d < 0 ? -1.05 : 1.05;
      const yawMoveBlend = mv ? Math.min(1, absD / 0.16) : 0;
      const desiredYaw =
        bagPose.charYawOverride !== null
          ? bagPose.charYawOverride
          : moveYaw * yawMoveBlend + G.yaw * (1 - yawMoveBlend);

      P.yaw = ez(P.yaw, desiredYaw, bagOn ? 5.5 : 5.2, dt);
      P.z = ez(P.z, G.z, 3.6, dt);
      P.ty = ez(P.ty, G.ty, 3.6, dt);
      P.s = ez(P.s, G.s, 3.6, dt);
      P.smile = ez(P.smile, G.smile, 4.0, dt);
      P.tilt = ez(P.tilt, G.tilt, 4.0, dt);
      P.nod = ez(P.nod, G.nod, 4.0, dt);
      P.big = ez(P.big, G.big, 3.2, dt);
      P.stageGlow = ez(P.stageGlow, darkStage ? 1 : 0, 3.2, dt);
      P.talk = ez(P.talk, now < talkEnd ? 1 : 0, 10, dt);
      P.bow = ez(P.bow, targetBow, 4.2, dt);

      P.wv = ez(P.wv, mv && absD > 0.08 ? 0 : bagOn ? 0 : G.wv, 6.0, dt);
      P.pt = ez(P.pt, mv || bagOn ? 0 : G.pt, 5.5, dt);
      if (P.wv + P.pt < 0.06) P.side = G.side;
      P.gl = ez(P.gl, Math.max(G.gl, now < sadEnd ? 1 : 0), 6, dt);
      if (dragX === null) dyaw *= Math.exp(-0.3 * dt);

      const blinkPhase = T % 4.1;
      const blinkVal =
        blinkPhase < 0.22
          ? Math.sin((blinkPhase / 0.22) * Math.PI)
          : blinkPhase > 0.34 && blinkPhase < 0.52
          ? Math.sin(((blinkPhase - 0.34) / 0.18) * Math.PI) * 0.85
          : 0;

      let ex = lx;
      let ey = ly;
      if (phase === 2 || targetBow > 0.05) {
        ex = 0.0;
        ey = 0.05;
      } else if (G.scan && !mv) {
        ex = Math.sin(T * 1.1) * 0.9;
        ey = -0.4;
      } else if (bagOn && bagPose.stage !== 'appear') {
        ex = 0.0;
        ey = -0.45;
      }

      const k = 1 - P.walk * 0.7;

      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(L.R, cv.width, cv.height);
      gl.uniform1f(L.T, T);
      gl.uniform1f(L.yaw, P.yaw + dyaw + Math.sin(T * 0.7) * 0.05);
      gl.uniform1f(L.blink, blinkVal);
      gl.uniform1f(L.joy, now < happyEnd ? 1 : 0);
      gl.uniform1f(L.gloom, P.gl);
      gl.uniform1f(L.talk, P.talk);
      gl.uniform1f(L.bow, P.bow);
      gl.uniform2f(L.look, ex * k, ey * k);
      gl.uniform1f(L.walk, P.walk);
      gl.uniform1f(L.W, P.W);
      gl.uniform1f(L.wv, P.wv);
      gl.uniform1f(L.pt, P.pt);
      gl.uniform1f(L.smile, P.smile);
      gl.uniform1f(L.tilt, P.tilt + Math.sin(T * 0.85) * 0.022);
      gl.uniform1f(L.nod, P.nod + Math.sin(T * 1.3) * 0.02);
      gl.uniform1f(L.zoom, P.z);
      gl.uniform1f(L.ty, P.ty);
      gl.uniform1f(L.side, P.side);
      gl.uniform1f(L.stageGlow, P.stageGlow);

      gl.uniform3f(L.bagPos, bagPose.bagPos[0], bagPose.bagPos[1], bagPose.bagPos[2]);
      gl.uniform1f(L.bagScale, bagPose.bagScale);
      gl.uniform1f(L.bagYaw, bagPose.bagYaw);
      gl.uniform1f(L.bagPitch, bagPose.bagPitch);
      gl.uniform1f(L.bagOpen, bagPose.bagOpen);
      gl.uniform1f(L.bagGlow, bagPose.bagGlow);
      gl.uniform1f(L.bagOnBack, bagPose.bagOnBack);
      gl.uniform1f(L.bagHold, bagPose.bagHold);
      gl.uniform1f(L.bagLidReach, bagPose.bagLidReach);

      gl.drawArrays(gl.TRIANGLES, 0, 3);

      const hh = (por ? (0.38 + 0.30 * P.big) * H : 0.84 * H) * P.s;
      const cw = hh * 0.75;
      const by = por ? (0.58 - 0.45 * P.big) * H : 0;
      cv.style.width = `${cw}px`;
      cv.style.height = `${hh}px`;
      cv.style.transform = `translate(${P.x * W - cw / 2}px, ${H - by - hh}px)`;
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      cv.removeEventListener('pointerdown', onPointerDown);
      cv.removeEventListener('pointerup', onPointerUp);
      cv.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('pointermove', onPointerMove);
      gl.deleteBuffer(buf);
      gl.deleteProgram(pr);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="aldar-3d-canvas"
      aria-label="Алдар 3D кейіпкері"
      style={{
        position: 'fixed',
        left: 0,
        top: 0,
        zIndex: 30,
        touchAction: 'none',
        cursor: backpackActive ? 'pointer' : 'grab',
      }}
    />
  );
}
