import React, { useEffect, useState } from 'react';
import { AnimationPoseId } from '../types';

type Pt = [number, number];

const DEG = Math.PI / 180;
const FLOOR_Y = 168;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPt(a: Pt, b: Pt, t: number): Pt {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
}

function polar(origin: Pt, len: number, deg: number): Pt {
  return [origin[0] + len * Math.cos(deg * DEG), origin[1] + len * Math.sin(deg * DEG)];
}

// 2-bone Inverse Kinematics: guarantees constant anatomical bone lengths with zero rubber stretching!
function solveIK(root: Pt, target: Pt, len1: number, len2: number, bendSign: 1 | -1): Pt {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const rawDist = Math.hypot(dx, dy) || 0.001;
  const minD = Math.abs(len1 - len2) + 0.5;
  const maxD = len1 + len2 - 0.25;
  const d = Math.max(minD, Math.min(maxD, rawDist));
  const cosA = Math.max(-1, Math.min(1, (len1 * len1 + d * d - len2 * len2) / (2 * len1 * d)));
  const baseAngle = Math.atan2(dy, dx);
  const jointAngle = baseAngle + bendSign * Math.acos(cosA);
  return [root[0] + len1 * Math.cos(jointAngle), root[1] + len1 * Math.sin(jointAngle)];
}

// Sculpted SVG capsule path from point A (radius rA) to point B (radius rB)
function capsulePath(a: Pt, b: Pt, rA: number, rB: number): string {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  if (len < 0.5) {
    const r = Math.max(rA, rB);
    return `M ${a[0] - r} ${a[1]} A ${r} ${r} 0 1 0 ${a[0] + r} ${a[1]} A ${r} ${r} 0 1 0 ${a[0] - r} ${a[1]} Z`;
  }
  const nx = -dy / len;
  const ny = dx / len;
  const a1x = a[0] + nx * rA;
  const a1y = a[1] + ny * rA;
  const a2x = a[0] - nx * rA;
  const a2y = a[1] - ny * rA;
  const b1x = b[0] + nx * rB;
  const b1y = b[1] + ny * rB;
  const b2x = b[0] - nx * rB;
  const b2y = b[1] - ny * rB;

  return [
    `M ${a1x.toFixed(1)} ${a1y.toFixed(1)}`,
    `L ${b1x.toFixed(1)} ${b1y.toFixed(1)}`,
    `A ${rB.toFixed(1)} ${rB.toFixed(1)} 0 0 1 ${b2x.toFixed(1)} ${b2y.toFixed(1)}`,
    `L ${a2x.toFixed(1)} ${a2y.toFixed(1)}`,
    `A ${rA.toFixed(1)} ${rA.toFixed(1)} 0 0 1 ${a1x.toFixed(1)} ${a1y.toFixed(1)}`,
    'Z',
  ].join(' ');
}

// Sculpted athletic shoe from ankle to toe
function shoePath(ankle: Pt, toe: Pt): string {
  const dx = toe[0] - ankle[0];
  const dy = toe[1] - ankle[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Normal pointing toward sole
  const sx = -uy;
  const sy = ux;
  // Ensure sole faces downward/outward naturally
  const sign = sy >= 0 ? 1 : -1;
  const nx = sx * sign;
  const ny = sy * sign;

  const heelBack: Pt = [ankle[0] - ux * 4 + nx * 4.5, ankle[1] - uy * 4 + ny * 4.5];
  const heelTop: Pt = [ankle[0] - ux * 3 - nx * 2.5, ankle[1] - uy * 3 - ny * 2.5];
  const instep: Pt = [ankle[0] + ux * (len * 0.55) - nx * 2.2, ankle[1] + uy * (len * 0.55) - ny * 2.2];
  const toeTip: Pt = [toe[0] + ux * 2.5 + nx * 1.5, toe[1] + uy * 2.5 + ny * 1.5];
  const soleFront: Pt = [toe[0] + ux * 1 + nx * 4.5, toe[1] + uy * 1 + ny * 4.5];

  return `M ${heelTop[0].toFixed(1)} ${heelTop[1].toFixed(1)} L ${instep[0].toFixed(1)} ${instep[1].toFixed(1)} Q ${toeTip[0].toFixed(1)} ${toeTip[1].toFixed(1)} ${soleFront[0].toFixed(1)} ${soleFront[1].toFixed(1)} L ${heelBack[0].toFixed(1)} ${heelBack[1].toFixed(1)} Z`;
}

interface AthleteRig {
  view: 'side' | 'front';
  facingAngleDeg: number; // Direction face/gaze points in side view (0=right, 180=left, -90=up, 90=down)
  head: Pt;
  neck: Pt;
  shoulderL: Pt;
  elbowL: Pt;
  handL: Pt;
  shoulderR: Pt;
  elbowR: Pt;
  handR: Pt;
  hipCenter: Pt;
  hipL: Pt;
  kneeL: Pt;
  ankleL: Pt;
  toeL: Pt;
  hipR: Pt;
  kneeR: Pt;
  ankleR: Pt;
  toeR: Pt;
  spineArchOffset?: number; // Positive bends spine one way, negative the other (Cat-Cow, Hollow, Back Widow)
  wall?: 'left' | 'right' | 'backdrop';
  carpetPadAt?: Pt; // Optional folded hoodie/pad marker for elbow/forearm comfort
  hotspots: Pt[];
  arrow?: { from: Pt; to: Pt };
}

interface PoseSpec {
  cycleMs: number;
  style: 'strength-hold' | 'cardio-bounce' | 'isometric' | 'flow';
  guideLabel: string;
  sample: (t: number) => AthleteRig;
}

// Helper to construct a clean side-profile rig with realistic depth offset for far-side (L) limbs
function makeSideRig(cfg: {
  facingAngleDeg: number;
  head?: Pt;
  shoulder: Pt;
  hip: Pt;
  elbowR: Pt;
  handR: Pt;
  elbowL?: Pt;
  handL?: Pt;
  kneeR: Pt;
  ankleR: Pt;
  toeR: Pt;
  kneeL?: Pt;
  ankleL?: Pt;
  toeL?: Pt;
  spineArchOffset?: number;
  wall?: 'left' | 'right';
  carpetPadAt?: Pt;
  hotspots?: Pt[];
  arrow?: { from: Pt; to: Pt };
}): AthleteRig {
  const dx = cfg.shoulder[0] - cfg.hip[0];
  const dy = cfg.shoulder[1] - cfg.hip[1];
  const tLen = Math.hypot(dx, dy) || 1;
  const ux = dx / tLen;
  const uy = dy / tLen;

  const computedHead: Pt = cfg.head || [cfg.shoulder[0] + ux * 15, cfg.shoulder[1] + uy * 15];
  const backShift: Pt = [-4, -2.5];
  const shift = (p: Pt): Pt => [p[0] + backShift[0], p[1] + backShift[1]];

  return {
    view: 'side',
    facingAngleDeg: cfg.facingAngleDeg,
    head: computedHead,
    neck: [cfg.shoulder[0] + ux * 4, cfg.shoulder[1] + uy * 4],
    shoulderR: cfg.shoulder,
    elbowR: cfg.elbowR,
    handR: cfg.handR,
    shoulderL: shift(cfg.shoulder),
    elbowL: cfg.elbowL || shift(cfg.elbowR),
    handL: cfg.handL || [cfg.handR[0] - 4, cfg.handR[1]],
    hipCenter: cfg.hip,
    hipR: cfg.hip,
    kneeR: cfg.kneeR,
    ankleR: cfg.ankleR,
    toeR: cfg.toeR,
    hipL: shift(cfg.hip),
    kneeL: cfg.kneeL || shift(cfg.kneeR),
    ankleL: cfg.ankleL || [cfg.ankleR[0] - 5, cfg.ankleR[1]],
    toeL: cfg.toeL || [cfg.toeR[0] - 5, cfg.toeR[1]],
    spineArchOffset: cfg.spineArchOffset || 0,
    wall: cfg.wall,
    carpetPadAt: cfg.carpetPadAt,
    hotspots: cfg.hotspots || [],
    arrow: cfg.arrow,
  };
}

// Helper for symmetric/asymmetric front-facing exercises (Wall Angels, Jumping Jacks, Archer, Prone Y-T-W, etc.)
function makeFrontRig(cfg: {
  head: Pt;
  neck: Pt;
  hipCenter: Pt;
  shoulderSpan?: number;
  hipSpan?: number;
  elbowL: Pt;
  handL: Pt;
  elbowR: Pt;
  handR: Pt;
  kneeL: Pt;
  ankleL: Pt;
  toeL?: Pt;
  kneeR: Pt;
  ankleR: Pt;
  toeR?: Pt;
  wall?: 'backdrop';
  faceFeatures?: boolean;
  hotspots?: Pt[];
  arrow?: { from: Pt; to: Pt };
}): AthleteRig {
  const sHalf = (cfg.shoulderSpan ?? 34) / 2;
  const hHalf = (cfg.hipSpan ?? 21) / 2;
  const shoulderL: Pt = [cfg.neck[0] - sHalf, cfg.neck[1] + 3];
  const shoulderR: Pt = [cfg.neck[0] + sHalf, cfg.neck[1] + 3];
  const hipL: Pt = [cfg.hipCenter[0] - hHalf, cfg.hipCenter[1]];
  const hipR: Pt = [cfg.hipCenter[0] + hHalf, cfg.hipCenter[1]];

  return {
    view: 'front',
    facingAngleDeg: cfg.faceFeatures === false ? -90 : 90,
    head: cfg.head,
    neck: cfg.neck,
    shoulderL,
    elbowL: cfg.elbowL,
    handL: cfg.handL,
    shoulderR,
    elbowR: cfg.elbowR,
    handR: cfg.handR,
    hipCenter: cfg.hipCenter,
    hipL,
    kneeL: cfg.kneeL,
    ankleL: cfg.ankleL,
    toeL: cfg.toeL || [cfg.ankleL[0] - 5, Math.min(FLOOR_Y - 1, cfg.ankleL[1] + 4)],
    hipR,
    kneeR: cfg.kneeR,
    ankleR: cfg.ankleR,
    toeR: cfg.toeR || [cfg.ankleR[0] + 5, Math.min(FLOOR_Y - 1, cfg.ankleR[1] + 4)],
    wall: cfg.wall,
    hotspots: cfg.hotspots || [],
    arrow: cfg.arrow,
  };
}

// Reusable Push-up IK generator (rigid plank pivoting from toes, hands locked to floor!)
function samplePushupVariant(
  t: number,
  opts: { handX: number; topAngleDeg: number; bottomAngleDeg: number; elbowBendSign?: 1 | -1 }
): AthleteRig {
  const toe: Pt = [68, FLOOR_Y - 2];
  const ankle: Pt = [72, FLOOR_Y - 10];
  const angle = lerp(opts.topAngleDeg, opts.bottomAngleDeg, t); // negative degrees up-right from ankle
  const knee = polar(ankle, 34, angle);
  const hip = polar(ankle, 68, angle);
  const shoulder = polar(ankle, 114, angle);
  const hand: Pt = [opts.handX, FLOOR_Y - 3];
  const elbow = solveIK(shoulder, hand, 27, 26, opts.elbowBendSign ?? 1);

  return makeSideRig({
    facingAngleDeg: 75,
    shoulder,
    hip,
    elbowR: elbow,
    handR: hand,
    kneeR: knee,
    ankleR: ankle,
    toeR: toe,
    hotspots: [shoulder, elbow],
    arrow: { from: [shoulder[0], shoulder[1] - 18], to: [shoulder[0], shoulder[1] - 4] },
  });
}

const POSE_SPECS: Record<AnimationPoseId, PoseSpec> = {
  // 1. Strict Hollow Push-up
  pushup: {
    cycleMs: 3100,
    style: 'strength-hold',
    guideLabel: 'Rigid head-to-heel plank · 45° elbow tuck · chest 1" off carpet',
    sample: (t) => samplePushupVariant(t, { handX: 186, topAngleDeg: -23, bottomAngleDeg: -5.5 }),
  },

  // 2. 3-Sec Eccentric Push-up
  'incline-pushup': {
    cycleMs: 3800,
    style: 'strength-hold',
    guideLabel: 'Slow 3-second controlled descent · zero hip sag',
    sample: (t) => samplePushupVariant(t, { handX: 186, topAngleDeg: -24, bottomAngleDeg: -6 }),
  },

  // 3. Diamond Tempo Push-up
  'diamond-pushup': {
    cycleMs: 3600,
    style: 'strength-hold',
    guideLabel: 'Hands close under chest · elbows hug ribs for deep tricep load',
    sample: (t) => samplePushupVariant(t, { handX: 174, topAngleDeg: -23, bottomAngleDeg: -6 }),
  },

  // 4. Alternating Archer Push-up (Front view wide stance, IK on bent arm, straight assist arm!)
  'archer-pushup': {
    cycleMs: 3600,
    style: 'strength-hold',
    guideLabel: 'Shift 75% weight over working arm while assist arm stays long',
    sample: (t) => {
      const handL: Pt = [78, FLOOR_Y - 3];
      const handR: Pt = [222, FLOOR_Y - 3];
      const cx = lerp(150, 186, t);
      const neckY = lerp(104, 134, t);
      const hipY = lerp(126, 146, t);
      const neck: Pt = [cx, neckY];
      const hipCenter: Pt = [lerp(150, 174, t), hipY];
      const shoulderL: Pt = [neck[0] - 17, neck[1] + 3];
      const shoulderR: Pt = [neck[0] + 17, neck[1] + 3];
      const elbowL = solveIK(shoulderL, handL, 38, 38, -1);
      const elbowR = solveIK(shoulderR, handR, 28, 27, 1);

      return makeFrontRig({
        head: [cx, neckY - 14],
        neck,
        hipCenter,
        elbowL,
        handL,
        elbowR,
        handR,
        kneeL: [lerp(132, 142, t), lerp(148, 156, t)],
        ankleL: [122, FLOOR_Y - 4],
        kneeR: [lerp(168, 176, t), lerp(148, 156, t)],
        ankleR: [178, FLOOR_Y - 4],
        hotspots: [shoulderR, elbowR],
        arrow: { from: [145, 80], to: [184, 96] },
      });
    },
  },

  // 5. Floor Pike Push-up (Inverted V, head travels FORWARD of hands into tripod!)
  'pike-pushup': {
    cycleMs: 3300,
    style: 'strength-hold',
    guideLabel: 'Hips stay high · crown of head travels FORWARD ahead of hands',
    sample: (t) => {
      const toe: Pt = [78, FLOOR_Y - 2];
      const ankle: Pt = [83, FLOOR_Y - 9];
      const hand: Pt = [190, FLOOR_Y - 3];
      const hip: Pt = lerpPt([132, 74], [146, 82], t);
      const knee = solveIK(hip, ankle, 36, 35, -1);
      const shoulder: Pt = lerpPt([168, 112], [194, 136], t);
      const head: Pt = lerpPt([176, 126], [212, 154], t);
      const elbow = solveIK(shoulder, hand, 27, 26, 1);

      return makeSideRig({
        facingAngleDeg: 145,
        head,
        shoulder,
        hip,
        elbowR: elbow,
        handR: hand,
        kneeR: knee,
        ankleR: ankle,
        toeR: toe,
        hotspots: [shoulder, elbow],
        arrow: { from: [182, 118], to: [214, 146] },
      });
    },
  },

  // 6. Wall-Facing Handstand Hold
  'wall-handstand': {
    cycleMs: 3600,
    style: 'isometric',
    guideLabel: 'Walk feet up dorm wall · push floor tall · tuck ribs hollow',
    sample: (t) => {
      const breathe = Math.sin(t * Math.PI) * 2;
      const hand: Pt = [102, FLOOR_Y - 3];
      const shoulder: Pt = [96, 116 - breathe];
      const elbow = solveIK(shoulder, hand, 26, 26, -1);
      const hip: Pt = [78, 72 - breathe];
      const knee: Pt = [62, 44 - breathe * 0.5];
      const ankle: Pt = [48, 22];
      const toe: Pt = [46, 14];
      const head: Pt = [102, 130 - breathe];

      return makeSideRig({
        facingAngleDeg: 175,
        head,
        shoulder,
        hip,
        elbowR: elbow,
        handR: hand,
        kneeR: knee,
        ankleR: ankle,
        toeR: toe,
        wall: 'left',
        hotspots: [shoulder, hip],
      });
    },
  },

  // 7. Dorm Wall Scapular Angels (True angular arm arcs so limbs NEVER shrink!)
  'wall-angel': {
    cycleMs: 3800,
    style: 'flow',
    guideLabel: 'Back & wrists stay on wall · slide from goalpost W up to tall Y',
    sample: (t) => {
      const neck: Pt = [150, 66];
      const hipCenter: Pt = [150, 112];
      const shoulderL: Pt = [133, 69];
      const shoulderR: Pt = [167, 69];

      // Upper arm sweeps from +32° below horizontal (W) to -48° above horizontal (Y)
      const uAngleR = lerp(34, -48, t);
      const fAngleR = lerp(-76, -68, t);
      const elbowR = polar(shoulderR, 25, uAngleR);
      const handR = polar(elbowR, 24, fAngleR);

      const elbowL: Pt = [300 - elbowR[0], elbowR[1]];
      const handL: Pt = [300 - handR[0], handR[1]];

      return makeFrontRig({
        head: [150, 48],
        neck,
        hipCenter,
        elbowL,
        handL,
        elbowR,
        handR,
        kneeL: [138, 138],
        ankleL: [137, FLOOR_Y - 5],
        kneeR: [162, 138],
        ankleR: [163, FLOOR_Y - 5],
        wall: 'backdrop',
        hotspots: [shoulderL, shoulderR],
        arrow: { from: [204, 82], to: [204, 34] },
      });
    },
  },

  // 8. Prone Y-T-W Swimmers (Side-angled prone view + sweeping arm arc & upper-back extension!)
  'prone-ytw': {
    cycleMs: 3600,
    style: 'strength-hold',
    guideLabel: 'Hover chest off carpet · sweep arms from overhead Y back into tight W',
    sample: (t) => {
      // Prone on carpet: feet anchored left, chest lifts slightly as arms pull from Y (forward) to W (by ribs)!
      const hip: Pt = [122, FLOOR_Y - 7];
      const ankle: Pt = [60, FLOOR_Y - 5];
      const toe: Pt = [52, FLOOR_Y - 1];
      const knee: Pt = [92, FLOOR_Y - 6];
      const shoulder: Pt = [170, lerp(FLOOR_Y - 14, FLOOR_Y - 26, t)];
      const head: Pt = [188, lerp(FLOOR_Y - 18, FLOOR_Y - 32, t)];

      // Arm sweeps from overhead forward reach (t=0) back to high W squeeze by ribs (t=1)
      const uAngle = lerp(-8, -148, t);
      const fAngle = lerp(-6, -95, t);
      const elbow = polar(shoulder, 26, uAngle);
      const hand = polar(elbow, 24, fAngle);

      return makeSideRig({
        facingAngleDeg: 85,
        head,
        shoulder,
        hip,
        elbowR: elbow,
        handR: hand,
        elbowL: [elbow[0] - 4, elbow[1] - 5],
        handL: [hand[0] - 4, hand[1] - 6],
        kneeR: knee,
        ankleR: ankle,
        toeR: toe,
        spineArchOffset: -4 * t,
        hotspots: [shoulder, [148, shoulder[1] + 4]],
        arrow: { from: [216, 132], to: [156, 118] },
      });
    },
  },

  // 9. Supine Elbow Floor Row ("Back Widow") — Crystal-clear supine view: elbows planted on pad, chest drives UP!
  'back-widow': {
    cycleMs: 3600,
    style: 'strength-hold',
    guideLabel: 'Dig elbows down into carpet · lift chest & pinch shoulder blades 2s',
    sample: (t) => {
      const hip: Pt = [158, FLOOR_Y - 7];
      const ankle: Pt = [220, FLOOR_Y - 5];
      const toe: Pt = [233, FLOOR_Y - 2];
      const knee = solveIK(hip, ankle, 37, 36, -1);

      // Elbows STAY PLANTED on the carpet while driving shoulders & chest upward!
      const elbow: Pt = [108, FLOOR_Y - 4];
      const hand: Pt = [110, FLOOR_Y - 30];
      const shoulder: Pt = [lerp(96, 104, t), lerp(FLOOR_Y - 11, FLOOR_Y - 31, t)];
      const head: Pt = [lerp(78, 88, t), lerp(FLOOR_Y - 14, FLOOR_Y - 38, t)];

      return makeSideRig({
        facingAngleDeg: -80,
        head,
        shoulder,
        hip,
        elbowR: elbow,
        handR: hand,
        kneeR: knee,
        ankleR: ankle,
        toeR: toe,
        spineArchOffset: -6 * t,
        carpetPadAt: elbow,
        hotspots: [shoulder, elbow],
        arrow: { from: [104, 122], to: [104, 96] },
      });
    },
  },

  // 10. Self-Resisted Dynamic Bicep Curl
  'self-curl': {
    cycleMs: 3400,
    style: 'strength-hold',
    guideLabel: 'Pin elbow to ribs · press opposite palm on wrist for heavy 3s resistance',
    sample: (t) => {
      const shoulder: Pt = [146, 66];
      const hip: Pt = [144, 112];
      const ankle: Pt = [146, FLOOR_Y - 6];
      const toe: Pt = [160, FLOOR_Y - 2];
      const knee: Pt = [147, 138];

      // Right elbow pinned at side; forearm curls from +68° up to -52°
      const elbowR: Pt = [145, 93];
      const curlDeg = lerp(65, -48, t);
      const handR = polar(elbowR, 25, curlDeg);

      // Left arm reaches across to press down on right wrist!
      const shoulderL: Pt = [140, 65];
      const handL: Pt = [handR[0], handR[1] - 3];
      const elbowL = solveIK(shoulderL, handL, 26, 25, 1);

      return makeSideRig({
        facingAngleDeg: 0,
        shoulder,
        hip,
        elbowR,
        handR,
        elbowL,
        handL,
        kneeR: knee,
        ankleR: ankle,
        toeR: toe,
        hotspots: [elbowR, handR],
        arrow: { from: [182, 108], to: [182, 74] },
      });
    },
  },

  // 11. Tempo Bodyweight Squat (Feet locked, 2-bone IK knees, arms counterbalance forward)
  squat: {
    cycleMs: 3400,
    style: 'strength-hold',
    guideLabel: '3s sit below parallel · knees track toes · heels stay flat',
    sample: (t) => {
      const ankle: Pt = [152, FLOOR_Y - 6];
      const toe: Pt = [167, FLOOR_Y - 2];
      const hip: Pt = lerpPt([146, 108], [116, 133], t);
      const knee = solveIK(hip, ankle, 37, 36, -1);
      const torsoAngle = lerp(-87, -60, t);
      const shoulder = polar(hip, 45, torsoAngle);

      // Arms swing from relaxed by sides (75°) to forward counterbalance (-4°)
      const uArmAngle = lerp(75, -2, t);
      const fArmAngle = lerp(65, -8, t);
      const elbow = polar(shoulder, 25, uArmAngle);
      const hand = polar(elbow, 24, fArmAngle);

      return makeSideRig({
        facingAngleDeg: 0,
        shoulder,
        hip,
        elbowR: elbow,
        handR: hand,
        kneeR: knee,
        ankleR: ankle,
        toeR: toe,
        hotspots: [hip, knee],
      });
    },
  },

  // 12. Deep Stationary Split Squat (Clear front vs back leg separation!)
  'split-squat': {
    cycleMs: 3200,
    style: 'strength-hold',
    guideLabel: '80% weight on front foot · back knee hovers 1" above carpet',
    sample: (t) => {
      const ankleR: Pt = [184, FLOOR_Y - 6];
      const toeR: Pt = [199, FLOOR_Y - 2];
      const toeL: Pt = [90, FLOOR_Y - 2];
      const ankleL: Pt = [94, lerp(FLOOR_Y - 12, FLOOR_Y - 16, t)];

      const hip: Pt = lerpPt([144, 106], [146, 132], t);
      const kneeR = solveIK(hip, ankleR, 37, 36, -1);
      const kneeL = solveIK(hip, ankleL, 36, 35, 1);

      const shoulder = polar(hip, 45, lerp(-88, -80, t));
      const elbow = polar(shoulder, 24, lerp(72, 24, t));
      const hand = polar(elbow, 23, lerp(45, -12, t));

      return makeSideRig({
        facingAngleDeg: 0,
        shoulder,
        hip,
        elbowR: elbow,
        handR: hand,
        kneeR,
        ankleR,
        toeR,
        kneeL,
        ankleL,
        toeL,
        hotspots: [kneeR, hip],
      });
    },
  },

  // 13. Wall-Assisted Shrimp / Pistol Squat
  'shrimp-squat': {
    cycleMs: 3600,
    style: 'strength-hold',
    guideLabel: '2-finger balance on dorm wall · 3s single-leg descent',
    sample: (t) => {
      const ankleR: Pt = [142, FLOOR_Y - 6];
      const toeR: Pt = [157, FLOOR_Y - 2];
      const hip: Pt = lerpPt([134, 108], [116, 134], t);
      const kneeR = solveIK(hip, ankleR, 37, 36, -1);

      // Rear leg bent behind, rear knee kissing carpet at t=1
      const kneeL: Pt = lerpPt([118, 136], [104, FLOOR_Y - 6], t);
      const ankleL: Pt = lerpPt([94, 128], [78, 148], t);
      const toeL: Pt = [ankleL[0] - 8, ankleL[1] + 6];

      const shoulder = polar(hip, 44, lerp(-86, -64, t));
      // Back hand lightly touches left dorm wall at x=44
      const handL: Pt = [45, lerp(78, 96, t)];
      const elbowL = solveIK(shoulder, handL, 28, 28, -1);
      const elbowR = polar(shoulder, 24, lerp(60, 4, t));
      const handR = polar(elbowR, 23, lerp(40, -6, t));

      return makeSideRig({
        facingAngleDeg: 0,
        shoulder,
        hip,
        elbowR,
        handR,
        elbowL,
        handL,
        kneeR,
        ankleR,
        toeR,
        kneeL,
        ankleL,
        toeL,
        wall: 'left',
        hotspots: [kneeR, hip],
      });
    },
  },

  // 14. Dorm Wall Sit (+ March)
  'wall-sit': {
    cycleMs: 3200,
    style: 'strength-hold',
    guideLabel: 'Back flat to dorm wall · 90° thigh angle · hands across chest',
    sample: (t) => {
      const hip: Pt = [56, 128];
      const shoulder: Pt = [55, 83];
      const ankleL: Pt = [96, FLOOR_Y - 6];
      const toeL: Pt = [110, FLOOR_Y - 2];
      const kneeL: Pt = [95, 128];

      // Front leg demonstrates optional marching extension
      const kneeR: Pt = [96, 128];
      const marchAngle = lerp(88, 36, t);
      const ankleR = polar(kneeR, 34, marchAngle);
      const toeR: Pt = [ankleR[0] + 13, ankleR[1] + 2];

      const elbow: Pt = [68, 104];
      const hand: Pt = [82, 92];

      return makeSideRig({
        facingAngleDeg: 0,
        shoulder,
        hip,
        elbowR: elbow,
        handR: hand,
        kneeR,
        ankleR,
        toeR,
        kneeL,
        ankleL,
        toeL,
        wall: 'left',
        hotspots: [kneeR, hip],
      });
    },
  },

  // 15. Paused Wall Calf Raise
  'wall-calf': {
    cycleMs: 2800,
    style: 'strength-hold',
    guideLabel: 'Press straight up over big toe · 1s peak hold at top',
    sample: (t) => {
      const lift = t * 14;
      const toe: Pt = [174, FLOOR_Y - 2];
      const ankle: Pt = [160, FLOOR_Y - 6 - lift];
      const knee: Pt = [160 + t * 3, 134 - lift];
      const hip: Pt = [158 + t * 4, 102 - lift];
      const shoulder: Pt = [160 + t * 4, 58 - lift];
      const hand: Pt = [242, 74];
      const elbow = solveIK(shoulder, hand, 26, 26, 1);

      return makeSideRig({
        facingAngleDeg: 0,
        shoulder,
        hip,
        elbowR: elbow,
        handR: hand,
        kneeR: knee,
        ankleR: ankle,
        toeR: toe,
        wall: 'right',
        hotspots: [[156, 144 - lift], ankle],
        arrow: { from: [134, 148], to: [134, 124] },
      });
    },
  },

  // 16. Paused Glute Bridge
  'glute-bridge': {
    cycleMs: 3200,
    style: 'strength-hold',
    guideLabel: 'Drive through heels · lock knee-hip-shoulder line for 2s',
    sample: (t) => {
      const shoulder: Pt = [92, FLOOR_Y - 10];
      const head: Pt = [72, FLOOR_Y - 12];
      const ankle: Pt = [206, FLOOR_Y - 6];
      const toe: Pt = [220, FLOOR_Y - 4];
      const hip: Pt = lerpPt([146, FLOOR_Y - 8], [146, 128], t);
      const knee = solveIK(hip, ankle, 38, 36, -1);
      const elbow: Pt = [118, FLOOR_Y - 5];
      const hand: Pt = [142, FLOOR_Y - 4];

      return makeSideRig({
        facingAngleDeg: -90,
        head,
        shoulder,
        hip,
        elbowR: elbow,
        handR: hand,
        kneeR: knee,
        ankleR: ankle,
        toeR: toe,
        hotspots: [hip, knee],
        arrow: { from: [146, 152], to: [146, 114] },
      });
    },
  },

  // 17. Carpet Hamstring Bridge Walkout
  'hamstring-walkout': {
    cycleMs: 3600,
    style: 'strength-hold',
    guideLabel: 'Keep hips hovering · walk heels out in 4 tiny steps & back',
    sample: (t) => {
      const shoulder: Pt = [84, FLOOR_Y - 10];
      const head: Pt = [64, FLOOR_Y - 12];
      const hip: Pt = lerpPt([138, 132], [142, 140], t);
      const ankle: Pt = [lerp(196, 238, t), FLOOR_Y - 5];
      const toe: Pt = [ankle[0] + 12, FLOOR_Y - 12]; // Toes pulled up!
      const knee = solveIK(hip, ankle, 39, 38, -1);
      const elbow: Pt = [110, FLOOR_Y - 5];
      const hand: Pt = [134, FLOOR_Y - 4];

      return makeSideRig({
        facingAngleDeg: -90,
        head,
        shoulder,
        hip,
        elbowR: elbow,
        handR: hand,
        kneeR: knee,
        ankleR: ankle,
        toeR: toe,
        hotspots: [[168, 142], hip],
        arrow: { from: [198, 158], to: [238, 158] },
      });
    },
  },

  // 18. Single-Leg Glute Bridge
  'single-leg-bridge': {
    cycleMs: 3200,
    style: 'strength-hold',
    guideLabel: 'Hug free knee toward chest · drive single planted heel tall',
    sample: (t) => {
      const shoulder: Pt = [90, FLOOR_Y - 10];
      const head: Pt = [70, FLOOR_Y - 12];
      const hip: Pt = lerpPt([144, FLOOR_Y - 8], [144, 128], t);
      const ankleR: Pt = [206, FLOOR_Y - 6];
      const toeR: Pt = [220, FLOOR_Y - 3];
      const kneeR = solveIK(hip, ankleR, 38, 36, -1);

      // Tucked left leg moves with pelvis
      const kneeL = polar(hip, 34, -120);
      const ankleL = polar(kneeL, 32, -25);
      const toeL: Pt = [ankleL[0] + 11, ankleL[1] - 4];

      return makeSideRig({
        facingAngleDeg: -90,
        head,
        shoulder,
        hip,
        elbowR: [116, FLOOR_Y - 5],
        handR: [140, FLOOR_Y - 4],
        kneeR,
        ankleR,
        toeR,
        kneeL,
        ankleL,
        toeL,
        hotspots: [hip, kneeR],
      });
    },
  },

  // 19. Slow Contralateral Dead Bug
  'dead-bug': {
    cycleMs: 3600,
    style: 'flow',
    guideLabel: 'Glue low back flat into carpet · extend opposite arm & leg 2" off floor',
    sample: (t) => {
      const shoulder: Pt = [98, FLOOR_Y - 10];
      const head: Pt = [78, FLOOR_Y - 12];
      const hip: Pt = [152, FLOOR_Y - 8];

      // Left arm reaches overhead while Right leg extends long!
      const armLAngle = lerp(-90, -168, t);
      const elbowL = polar(shoulder, 24, armLAngle);
      const handL = polar(elbowL, 23, armLAngle);

      const elbowR = polar(shoulder, 24, -88);
      const handR = polar(elbowR, 23, -88);

      const kneeL = polar(hip, 34, -92);
      const ankleL = polar(kneeL, 32, 0);
      const toeL: Pt = [ankleL[0] + 4, ankleL[1] - 11];

      const thighRAngle = lerp(-88, -12, t);
      const shinRAngle = lerp(0, -8, t);
      const kneeR = polar(hip, 35, thighRAngle);
      const ankleR = polar(kneeR, 34, shinRAngle);
      const toeR: Pt = [ankleR[0] + 6, ankleR[1] - 10];

      return makeSideRig({
        facingAngleDeg: -90,
        head,
        shoulder,
        hip,
        elbowR,
        handR,
        elbowL,
        handL,
        kneeR,
        ankleR,
        toeR,
        kneeL,
        ankleL,
        toeL,
        hotspots: [[126, FLOOR_Y - 12], hip],
      });
    },
  },

  // 20. RKC Forearm Plank
  plank: {
    cycleMs: 3200,
    style: 'isometric',
    guideLabel: 'Pull elbows toward toes · full-body RKC brace (glutes, quads, lats)',
    sample: (t) => {
      const brace = Math.sin(t * Math.PI) * 1.8;
      const toe: Pt = [62, FLOOR_Y - 2];
      const ankle: Pt = [66, FLOOR_Y - 10];
      const knee: Pt = [102, 146 - brace];
      const hip: Pt = [138, 134 - brace];
      const shoulder: Pt = [190, 126 - brace];
      const head: Pt = [208, 124 - brace];
      const elbow: Pt = [190, FLOOR_Y - 4];
      const hand: Pt = [216, FLOOR_Y - 4];

      return makeSideRig({
        facingAngleDeg: 85,
        head,
        shoulder,
        hip,
        elbowR: elbow,
        handR: hand,
        kneeR: knee,
        ankleR: ankle,
        toeR: toe,
        carpetPadAt: elbow,
        hotspots: [hip, shoulder],
      });
    },
  },

  // 21. Bear Hover Taps
  'bear-hover': {
    cycleMs: 2800,
    style: 'strength-hold',
    guideLabel: 'Shins hover 1 inch above carpet · tap shoulder with zero hip sway',
    sample: (t) => {
      const shoulder: Pt = [184, 108];
      const hip: Pt = [126, 108];
      const head: Pt = [203, 104];
      const kneeR: Pt = [126, FLOOR_Y - 14];
      const ankleR: Pt = [90, FLOOR_Y - 8];
      const toeR: Pt = [86, FLOOR_Y - 2];

      const handL: Pt = [186, FLOOR_Y - 3];
      const elbowL = solveIK(shoulder, handL, 28, 28, -1);

      const handR: Pt = lerpPt([190, FLOOR_Y - 3], [180, 112], t);
      const elbowR = solveIK(shoulder, handR, 28, 27, 1);

      return makeSideRig({
        facingAngleDeg: 80,
        head,
        shoulder,
        hip,
        elbowR,
        handR,
        elbowL,
        handL,
        kneeR,
        ankleR,
        toeR,
        hotspots: [hip, kneeR, shoulder],
      });
    },
  },

  // 22. Gymnastic Hollow Body Hold
  'hollow-hold': {
    cycleMs: 3600,
    style: 'isometric',
    guideLabel: 'Lumbar spine glued flat to carpet · ribs tucked · legs & arms long',
    sample: (t) => {
      const pulse = Math.sin(t * Math.PI) * 2.5;
      const hip: Pt = [148, FLOOR_Y - 8];
      const shoulder: Pt = [100, FLOOR_Y - 22 - pulse];
      const head: Pt = [86, FLOOR_Y - 33 - pulse];
      const elbow = polar(shoulder, 24, -152);
      const hand = polar(elbow, 23, -155);
      const knee = polar(hip, 35, -26 - pulse * 0.6);
      const ankle = polar(knee, 34, -26 - pulse * 0.6);
      const toe = polar(ankle, 12, -20);

      return makeSideRig({
        facingAngleDeg: -55,
        head,
        shoulder,
        hip,
        elbowR: elbow,
        handR: hand,
        kneeR: knee,
        ankleR: ankle,
        toeR: toe,
        spineArchOffset: 5,
        hotspots: [[126, FLOOR_Y - 12], hip],
      });
    },
  },

  // 23. Crisp Jumping Jacks (True angular arm arcs + elastic jump!)
  'jumping-jack': {
    cycleMs: 1350,
    style: 'cardio-bounce',
    guideLabel: 'Soft ball-of-foot bounce · full overhead sweep',
    sample: (t) => {
      const jumpY = t * 8;
      const neck: Pt = [150, 62 - jumpY];
      const hipCenter: Pt = [150, 108 - jumpY];
      const shoulderL: Pt = [133, 65 - jumpY];
      const shoulderR: Pt = [167, 65 - jumpY];

      const armAngle = lerp(74, -64, t);
      const foreAngle = lerp(80, -76, t);
      const elbowR = polar(shoulderR, 25, armAngle);
      const handR = polar(elbowR, 24, foreAngle);
      const elbowL: Pt = [300 - elbowR[0], elbowR[1]];
      const handL: Pt = [300 - handR[0], handR[1]];

      const legSpread = lerp(5, 32, t);
      const ankleL: Pt = [150 - legSpread, FLOOR_Y - 5 - jumpY * 0.5];
      const ankleR: Pt = [150 + legSpread, FLOOR_Y - 5 - jumpY * 0.5];
      const kneeL: Pt = [(140 + ankleL[0]) / 2 - 2, 135 - jumpY * 0.7];
      const kneeR: Pt = [(160 + ankleR[0]) / 2 + 2, 135 - jumpY * 0.7];

      return makeFrontRig({
        head: [150, 44 - jumpY],
        neck,
        hipCenter,
        elbowL,
        handL,
        elbowR,
        handR,
        kneeL,
        ankleL,
        kneeR,
        ankleR,
        hotspots: [shoulderL, shoulderR],
      });
    },
  },

  // 24. Quiet Low-Stance Step Jacks
  'step-jack': {
    cycleMs: 1500,
    style: 'cardio-bounce',
    guideLabel: 'Quiet Mode: stay low in athletic stance · rapid silent lateral tap',
    sample: (t) => {
      const shiftX = -t * 6;
      const neck: Pt = [150 + shiftX, 70];
      const hipCenter: Pt = [150 + shiftX, 116];
      const shoulderR: Pt = [neck[0] + 17, neck[1] + 3];

      const armAngle = lerp(70, -62, t);
      const foreAngle = lerp(76, -74, t);
      const elbowR = polar(shoulderR, 25, armAngle);
      const handR = polar(elbowR, 24, foreAngle);
      const elbowL: Pt = [neck[0] * 2 - elbowR[0], elbowR[1]];
      const handL: Pt = [neck[0] * 2 - handR[0], handR[1]];

      const ankleL: Pt = [134, FLOOR_Y - 5];
      const kneeL: Pt = [126, 140];
      const ankleR: Pt = [lerp(164, 208, t), FLOOR_Y - 4];
      const kneeR: Pt = [lerp(170, 188, t), 140];

      return makeFrontRig({
        head: [neck[0], 52],
        neck,
        hipCenter,
        elbowL,
        handL,
        elbowR,
        handR,
        kneeL,
        ankleL,
        kneeR,
        ankleR,
        hotspots: [kneeL, shoulderR],
      });
    },
  },

  // 25. Athletic Burpee Sprawl
  'burpee-sprawl': {
    cycleMs: 2300,
    style: 'cardio-bounce',
    guideLabel: 'Crisp rigid plank sprawl ↔ explosive stand & overhead reach',
    sample: (t) => {
      const ankle: Pt = [lerp(72, 152, t), lerp(FLOOR_Y - 9, FLOOR_Y - 8, t)];
      const toe: Pt = [ankle[0] + lerp(-4, 14, t), FLOOR_Y - 2];
      const hip: Pt = lerpPt([132, 128], [150, 104], t);
      const shoulder: Pt = lerpPt([186, 108], [152, 58], t);
      const knee = solveIK(hip, ankle, 36, 35, t > 0.45 ? -1 : 1);

      const handTarget: Pt = lerpPt([188, FLOOR_Y - 3], [160, 14], t);
      const elbow = solveIK(shoulder, handTarget, 26, 25, 1);

      return makeSideRig({
        facingAngleDeg: lerp(75, -15, t),
        shoulder,
        hip,
        elbowR: elbow,
        handR: handTarget,
        kneeR: knee,
        ankleR: ankle,
        toeR: toe,
        hotspots: [hip, shoulder],
      });
    },
  },

  // 26. Silent Walkout Sprawl + Push-up
  'walkout-sprawl': {
    cycleMs: 2800,
    style: 'flow',
    guideLabel: 'Quiet Mode: swift walkout to push-up → step in & reach tall',
    sample: (t) => {
      const ankle: Pt = [lerp(72, 146, t), FLOOR_Y - 7];
      const toe: Pt = [ankle[0] + lerp(-4, 14, t), FLOOR_Y - 2];
      const hip: Pt = lerpPt([130, 146], [144, 106], t);
      const shoulder: Pt = lerpPt([186, 136], [146, 60], t);
      const knee = solveIK(hip, ankle, 36, 35, -1);
      const handTarget: Pt = lerpPt([186, FLOOR_Y - 3], [154, 16], t);
      const elbow = solveIK(shoulder, handTarget, 26, 25, 1);

      return makeSideRig({
        facingAngleDeg: lerp(80, -10, t),
        shoulder,
        hip,
        elbowR: elbow,
        handR: handTarget,
        kneeR: knee,
        ankleR: ankle,
        toeR: toe,
        hotspots: [shoulder, hip],
      });
    },
  },

  // 27. Mountain Climbers / Silent Piston Knee Drives
  'mountain-climber': {
    cycleMs: 1350,
    style: 'cardio-bounce',
    guideLabel: 'Shoulders stacked over wrists · drive knees cleanly without bouncing hips',
    sample: (t) => {
      const hand: Pt = [194, FLOOR_Y - 3];
      const shoulder: Pt = [190, 106];
      const elbow = solveIK(shoulder, hand, 30, 30, -1);
      const hip: Pt = [132, 118];

      // Right leg drives forward while Left leg extends back, and vice versa!
      const ankleR: Pt = lerpPt([68, FLOOR_Y - 8], [138, 148], t);
      const toeR: Pt = [ankleR[0] - 4, Math.min(FLOOR_Y - 2, ankleR[1] + 8)];
      const kneeR = solveIK(hip, ankleR, 36, 35, 1);

      const ankleL: Pt = lerpPt([138, 148], [68, FLOOR_Y - 8], t);
      const toeL: Pt = [ankleL[0] - 4, Math.min(FLOOR_Y - 2, ankleL[1] + 8)];
      const kneeL = solveIK(hip, ankleL, 36, 35, 1);

      return makeSideRig({
        facingAngleDeg: 75,
        shoulder,
        hip,
        elbowR: elbow,
        handR: hand,
        kneeR,
        ankleR,
        toeR,
        kneeL,
        ankleL,
        toeL,
        hotspots: [hip, kneeR],
      });
    },
  },

  // 28. Lateral Skater Bounds
  'skater-hop': {
    cycleMs: 1800,
    style: 'cardio-bounce',
    guideLabel: 'Bound smoothly across 4 ft width · absorb softly into hip & knee',
    sample: (t) => {
      const arcLift = Math.sin(t * Math.PI) * 14;
      const cx = lerp(108, 192, t);
      const neck: Pt = [cx, 72 - arcLift];
      const hipCenter: Pt = [cx, 116 - arcLift * 0.8];

      const ankleL: Pt = lerpPt([98, FLOOR_Y - 5], [148, 148 - arcLift * 0.4], t);
      const kneeL: Pt = lerpPt([92, 140], [164, 138 - arcLift * 0.5], t);

      const ankleR: Pt = lerpPt([152, 148 - arcLift * 0.4], [202, FLOOR_Y - 5], t);
      const kneeR: Pt = lerpPt([136, 138 - arcLift * 0.5], [208, 140], t);

      const swing = lerp(-1, 1, t);
      const shoulderL: Pt = [neck[0] - 16, neck[1] + 3];
      const shoulderR: Pt = [neck[0] + 16, neck[1] + 3];
      const elbowL = polar(shoulderL, 23, 70 - swing * 25);
      const handL = polar(elbowL, 22, 40 - swing * 35);
      const elbowR = polar(shoulderR, 23, 70 - swing * 25);
      const handR = polar(elbowR, 22, 140 - swing * 35);

      return makeFrontRig({
        head: [cx, 54 - arcLift],
        neck,
        hipCenter,
        elbowL,
        handL,
        elbowR,
        handR,
        kneeL,
        ankleL,
        kneeR,
        ankleR,
        hotspots: [hipCenter],
      });
    },
  },

  // 29. Silent Continuous Curtsy Lunges
  'curtsy-pulse': {
    cycleMs: 2300,
    style: 'flow',
    guideLabel: 'Quiet Mode: diagonal step behind · non-stop glute tension',
    sample: (t) => {
      const cx = lerp(138, 162, t);
      const dip = Math.sin(t * Math.PI) * -10 + 10; // dips at ends, rises slightly mid-switch
      const neck: Pt = [cx, 66 + dip * 0.6];
      const hipCenter: Pt = [cx, 112 + dip * 0.6];

      const ankleL: Pt = lerpPt([126, FLOOR_Y - 5], [192, FLOOR_Y - 4], t);
      const kneeL: Pt = lerpPt([122, 138], [178, 154], t);

      const ankleR: Pt = lerpPt([108, FLOOR_Y - 4], [174, FLOOR_Y - 5], t);
      const kneeR: Pt = lerpPt([122, 154], [178, 138], t);

      return makeFrontRig({
        head: [cx, neck[1] - 18],
        neck,
        hipCenter,
        elbowL: [cx - 20, neck[1] + 24],
        handL: [cx, neck[1] + 20],
        elbowR: [cx + 20, neck[1] + 24],
        handR: [cx, neck[1] + 20],
        kneeL,
        ankleL,
        kneeR,
        ankleR,
        hotspots: [hipCenter],
      });
    },
  },

  // 30. World's Greatest Lunge + Thoracic Reach
  'lunge-twist': {
    cycleMs: 3800,
    style: 'flow',
    guideLabel: 'Sink hip into long lunge → exhale and reach top arm to ceiling',
    sample: (t) => {
      const ankleR: Pt = [202, FLOOR_Y - 6];
      const toeR: Pt = [217, FLOOR_Y - 2];
      const ankleL: Pt = [62, FLOOR_Y - 8];
      const toeL: Pt = [56, FLOOR_Y - 2];
      const hip: Pt = [132, 132];
      const kneeR = solveIK(hip, ankleR, 38, 36, -1);
      const kneeL: Pt = [96, 150];

      const shoulder: Pt = [176, lerp(120, 108, t)];
      const handL: Pt = [180, FLOOR_Y - 3];
      const elbowL = solveIK(shoulder, handL, 28, 28, -1);

      const reachAngle = lerp(74, -84, t);
      const elbowR = polar(shoulder, 25, reachAngle);
      const handR = polar(elbowR, 24, reachAngle - 6);

      return makeSideRig({
        facingAngleDeg: lerp(65, -45, t),
        shoulder,
        hip,
        elbowR,
        handR,
        elbowL,
        handL,
        kneeR,
        ankleR,
        toeR,
        kneeL,
        ankleL,
        toeL,
        hotspots: [shoulder, hip],
        arrow: { from: [204, 114], to: [196, 56] },
      });
    },
  },

  // 31. Cat-Cow & Scapular Flow
  'cat-cow': {
    cycleMs: 3800,
    style: 'flow',
    guideLabel: 'Ripple spine smoothly between Cow extension and high Cat arch',
    sample: (t) => {
      const hand: Pt = [190, FLOOR_Y - 3];
      const knee: Pt = [118, FLOOR_Y - 5];
      const ankle: Pt = [86, FLOOR_Y - 4];
      const toe: Pt = [78, FLOOR_Y - 2];
      const hip: Pt = [118, 112];
      const shoulder: Pt = [186 + t * 4, 108 - t * 4];
      const elbow = solveIK(shoulder, hand, 30, 29, -1);
      const head: Pt = lerpPt([204, 94], [194, 122], t);

      return makeSideRig({
        facingAngleDeg: lerp(15, 115, t),
        head,
        shoulder,
        hip,
        elbowR: elbow,
        handR: hand,
        kneeR: knee,
        ankleR: ankle,
        toeR: toe,
        spineArchOffset: lerp(12, -16, t),
        hotspots: [[152, lerp(118, 92, t)], shoulder],
      });
    },
  },

  // 32. Deep Squat Pry & Overhead Reach
  'deep-squat-pry': {
    cycleMs: 3800,
    style: 'flow',
    guideLabel: 'Settle into deep squat · pry knees gently · reach overhead',
    sample: (t) => {
      const neck: Pt = [150, 94];
      const hipCenter: Pt = [150, 144];
      const kneeL: Pt = [112, 122];
      const ankleL: Pt = [120, FLOOR_Y - 5];
      const kneeR: Pt = [188, 122];
      const ankleR: Pt = [180, FLOOR_Y - 5];

      const shoulderR: Pt = [166, 97];
      const reachAngle = lerp(58, -68, t);
      const elbowR = polar(shoulderR, 24, reachAngle);
      const handR = polar(elbowR, 23, lerp(115, -76, t));

      return makeFrontRig({
        head: [150 + t * 3, 76],
        neck,
        hipCenter,
        elbowL: [120, 122],
        handL: [138, 120],
        elbowR,
        handR,
        kneeL,
        ankleL,
        kneeR,
        ankleR,
        hotspots: [hipCenter, shoulderR],
      });
    },
  },
};

// Realistic biomechanical phase curve instead of robotic linear ping-pong!
function computeMotionT(raw01: number, style: PoseSpec['style']): { t: number; dir: 'out' | 'back' } {
  const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  if (style === 'strength-hold') {
    // 0..0.42 smooth eccentric -> 0.42..0.58 peak pause -> 0.58..0.90 crisp concentric -> 0.90..1.00 top lock
    if (raw01 < 0.42) return { t: ease(raw01 / 0.42), dir: 'out' };
    if (raw01 < 0.58) return { t: 1, dir: 'out' };
    if (raw01 < 0.9) return { t: 1 - ease((raw01 - 0.58) / 0.32), dir: 'back' };
    return { t: 0, dir: 'back' };
  }

  if (style === 'cardio-bounce') {
    const s = Math.sin(raw01 * Math.PI);
    return { t: Math.pow(s, 0.85), dir: raw01 < 0.5 ? 'out' : 'back' };
  }

  // flow or isometric
  const t = (1 - Math.cos(raw01 * Math.PI * 2)) / 2;
  return { t, dir: raw01 < 0.5 ? 'out' : 'back' };
}

// Render sculpted anatomical side torso (with optional curved spine & athletic shorts waist)
function renderSideTorso(rig: AthleteRig) {
  const s = rig.shoulderR;
  const h = rig.hipCenter;
  const dx = h[0] - s[0];
  const dy = h[1] - s[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const arch = rig.spineArchOffset || 0;

  const midX = (s[0] + h[0]) / 2 + nx * arch;
  const midY = (s[1] + h[1]) / 2 + ny * arch;

  const rChest = 9.8;
  const rWaist = 8.2;

  const p1: Pt = [s[0] + nx * rChest, s[1] + ny * rChest];
  const p2: Pt = [h[0] + nx * rWaist, h[1] + ny * rWaist];
  const p3: Pt = [h[0] - nx * rWaist, h[1] - ny * rWaist];
  const p4: Pt = [s[0] - nx * rChest, s[1] - ny * rChest];
  const cTop: Pt = [midX + nx * 9.2, midY + ny * 9.2];
  const cBot: Pt = [midX - nx * 9.2, midY - ny * 9.2];

  const torsoD = [
    `M ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`,
    `Q ${cTop[0].toFixed(1)} ${cTop[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`,
    `A ${rWaist} ${rWaist} 0 0 1 ${p3[0].toFixed(1)} ${p3[1].toFixed(1)}`,
    `Q ${cBot[0].toFixed(1)} ${cBot[1].toFixed(1)} ${p4[0].toFixed(1)} ${p4[1].toFixed(1)}`,
    `A ${rChest} ${rChest} 0 0 1 ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`,
    'Z',
  ].join(' ');

  return (
    <g>
      <path d={torsoD} fill="var(--terracotta)" />
      {/* Pelvis / Athletic Shorts Hip Cap */}
      <circle cx={h[0]} cy={h[1]} r={8.8} fill="var(--sage)" />
    </g>
  );
}

// Render sculpted V-taper front/back athletic torso
function renderFrontTorso(rig: AthleteRig) {
  const sL = rig.shoulderL;
  const sR = rig.shoulderR;
  const hL = rig.hipL;
  const hR = rig.hipR;

  const tankD = [
    `M ${(sL[0] - 3).toFixed(1)} ${sL[1].toFixed(1)}`,
    `Q ${rig.neck[0].toFixed(1)} ${(rig.neck[1] - 3).toFixed(1)} ${(sR[0] + 3).toFixed(1)} ${sR[1].toFixed(1)}`,
    `L ${(hR[0] + 2).toFixed(1)} ${(hR[1] - 2).toFixed(1)}`,
    `L ${(hL[0] - 2).toFixed(1)} ${(hL[1] - 2).toFixed(1)}`,
    'Z',
  ].join(' ');

  const pelvisD = [
    `M ${(hL[0] - 3).toFixed(1)} ${(hL[1] - 4).toFixed(1)}`,
    `L ${(hR[0] + 3).toFixed(1)} ${(hR[1] - 4).toFixed(1)}`,
    `L ${(hR[0] + 4).toFixed(1)} ${(hR[1] + 8).toFixed(1)}`,
    `Q ${rig.hipCenter[0].toFixed(1)} ${(rig.hipCenter[1] + 11).toFixed(1)} ${(hL[0] - 4).toFixed(1)} ${(hL[1] + 8).toFixed(1)}`,
    'Z',
  ].join(' ');

  return (
    <g>
      <path d={tankD} fill="var(--terracotta)" />
      <path d={pelvisD} fill="var(--sage)" />
    </g>
  );
}

function renderLeg(hip: Pt, knee: Pt, ankle: Pt, toe: Pt, isBackLimb: boolean) {
  // Athletic shorts cover upper 56% of thigh!
  const shortsEnd = lerpPt(hip, knee, 0.56);
  return (
    <g opacity={isBackLimb ? 0.46 : 1}>
      {/* Full Quad / Thigh Skin */}
      <path d={capsulePath(hip, knee, 8.2, 5.4)} fill="var(--ink-primary)" />
      {/* Sage Athletic Shorts Leg */}
      <path d={capsulePath(hip, shortsEnd, 8.8, 7.1)} fill="var(--sage)" />
      {/* Lower Leg / Calf */}
      <path d={capsulePath(knee, ankle, 5.3, 3.3)} fill="var(--ink-primary)" />
      {/* Sculpted Shoe + Ochre Sole Accent */}
      <path d={shoePath(ankle, toe)} fill="var(--ink-primary)" />
      <circle cx={ankle[0]} cy={ankle[1]} r={2.4} fill="var(--ochre)" />
    </g>
  );
}

function renderArm(shoulder: Pt, elbow: Pt, hand: Pt, isBackLimb: boolean) {
  return (
    <g opacity={isBackLimb ? 0.44 : 1}>
      <path d={capsulePath(shoulder, elbow, 6.1, 4.4)} fill="var(--ink-primary)" />
      <path d={capsulePath(elbow, hand, 4.3, 3.0)} fill="var(--ink-primary)" />
      <circle cx={hand[0]} cy={hand[1]} r={3.8} fill="var(--ink-primary)" />
    </g>
  );
}

function renderHead(rig: AthleteRig) {
  const gaze = polar(rig.head, 6.2, rig.facingAngleDeg);
  return (
    <g>
      {/* Neck stem */}
      <path d={capsulePath(rig.neck, rig.head, 4.4, 4.2)} fill="var(--ink-primary)" />
      {/* Sculpted Head */}
      <circle
        cx={rig.head[0]}
        cy={rig.head[1]}
        r={10.2}
        fill="var(--bg-surface)"
        stroke="var(--ink-primary)"
        strokeWidth="3.2"
      />
      {/* Subtle Gaze / Orientation Indicator so head direction is unmistakable */}
      {rig.view === 'side' ? (
        <circle cx={gaze[0]} cy={gaze[1]} r={2.2} fill="var(--terracotta)" />
      ) : (
        <line
          x1={rig.head[0] - 4}
          y1={rig.head[1] - 1}
          x2={rig.head[0] + 4}
          y2={rig.head[1] - 1}
          stroke="var(--terracotta)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

interface ExerciseFigureProps {
  poseId: AnimationPoseId;
  breathCue?: { eccentric: string; concentric: string };
  compact?: boolean;
  paused?: boolean;
  showControls?: boolean;
}

export const ExerciseFigure: React.FC<ExerciseFigureProps> = ({
  poseId,
  breathCue,
  compact = false,
  paused = false,
  showControls = false,
}) => {
  const spec = POSE_SPECS[poseId] || POSE_SPECS.pushup;
  const [motion, setMotion] = useState<{ t: number; dir: 'out' | 'back'; raw: number }>({
    t: 0.45,
    dir: 'out',
    raw: 0.25,
  });
  const [slowMo, setSlowMo] = useState(false);

  useEffect(() => {
    if (paused) return;
    let rafId = 0;
    const startMs = performance.now();

    const tick = (now: number) => {
      const cycle = spec.cycleMs * (slowMo ? 2.15 : 1);
      const raw = ((now - startMs) % cycle) / cycle;
      const { t, dir } = computeMotionT(raw, spec.style);
      setMotion({ t, dir, raw });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [spec, paused, slowMo, poseId]);

  const rig = spec.sample(motion.t);

  const activeBreathText = breathCue
    ? spec.style === 'isometric'
      ? breathCue.eccentric
      : motion.dir === 'out'
        ? breathCue.eccentric
        : breathCue.concentric
    : undefined;

  const glowRadius = compact ? 11 : 14 + motion.t * 5;
  const glowOpacity = 0.16 + motion.t * 0.24;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        borderRadius: compact ? '14px' : '22px',
        background:
          'radial-gradient(circle at 50% 35%, var(--bg-surface) 0%, var(--bg-linen) 100%)',
        border: '1px solid var(--border-subtle)',
        overflow: 'hidden',
      }}
    >
      {/* Top Synchronized Breathing & Speed Controls */}
      {!compact && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '10px 12px 0',
            gap: '8px',
          }}
        >
          {activeBreathText ? (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.73rem',
                fontWeight: 600,
                padding: '4px 10px',
                borderRadius: '999px',
                background: 'var(--bg-surface)',
                color: motion.dir === 'out' ? 'var(--eucalyptus-deep)' : 'var(--terracotta-deep)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: motion.dir === 'out' ? 'var(--eucalyptus)' : 'var(--terracotta)',
                }}
              />
              {activeBreathText}
            </span>
          ) : (
            <span />
          )}

          {showControls && (
            <button
              type="button"
              onClick={() => setSlowMo((s) => !s)}
              style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                padding: '4px 10px',
                borderRadius: '999px',
                background: slowMo ? 'var(--ochre-soft)' : 'var(--bg-surface)',
                color: slowMo ? 'var(--ochre-deep)' : 'var(--ink-secondary)',
                border: `1px solid ${slowMo ? 'var(--ochre-border)' : 'var(--border-subtle)'}`,
              }}
            >
              {slowMo ? '0.5× Form Study' : '1× Speed'}
            </button>
          )}
        </div>
      )}

      <svg
        viewBox="0 0 300 190"
        style={{
          width: '100%',
          height: compact ? '94px' : '180px',
          display: 'block',
        }}
        aria-label={`Animated anatomical guide for ${poseId}`}
      >
        <defs>
          <marker
            id={`arrow-${poseId}`}
            viewBox="0 0 10 10"
            refX="6"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--ochre-deep)" />
          </marker>
        </defs>

        {/* Subtle Studio Reference Grid Line */}
        {!compact && (
          <line
            x1="40"
            y1="95"
            x2="260"
            y2="95"
            stroke="var(--border-subtle)"
            strokeWidth="1"
            strokeDasharray="3 5"
            opacity="0.6"
          />
        )}

        {/* Dorm Wall Backdrop (Wall Angels) */}
        {rig.wall === 'backdrop' && (
          <g>
            <rect
              x="82"
              y="14"
              width="136"
              height="154"
              rx="12"
              fill="var(--bg-sand)"
              opacity="0.58"
              stroke="var(--border-strong)"
              strokeDasharray="4 4"
            />
            <text
              x="150"
              y="160"
              textAnchor="middle"
              fontSize="8"
              fontWeight="700"
              letterSpacing="0.08em"
              fill="var(--ink-muted)"
            >
              DORM WALL
            </text>
          </g>
        )}

        {/* Left Dorm Wall */}
        {rig.wall === 'left' && (
          <g>
            <rect x="26" y="12" width="17" height="156" rx="4" fill="var(--bg-sand)" />
            <line
              x1="43"
              y1="12"
              x2="43"
              y2={FLOOR_Y}
              stroke="var(--sage)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Right Dorm Wall */}
        {rig.wall === 'right' && (
          <g>
            <rect x="245" y="12" width="17" height="156" rx="4" fill="var(--bg-sand)" />
            <line
              x1="245"
              y1="12"
              x2="245"
              y2={FLOOR_Y}
              stroke="var(--sage)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Dorm Carpet Floor Surface */}
        <rect
          x="26"
          y={FLOOR_Y}
          width="248"
          height="6"
          rx="3"
          fill="var(--bg-sand)"
          stroke="var(--border-strong)"
          strokeWidth="1"
        />

        {/* Optional Elbow/Forearm Comfort Pad Marker on Thin Carpet */}
        {rig.carpetPadAt && (
          <rect
            x={rig.carpetPadAt[0] - 15}
            y={FLOOR_Y - 3}
            width="30"
            height="4.5"
            rx="2"
            fill="var(--ochre)"
            opacity="0.7"
          />
        )}

        {/* Target Muscle Tension Halo */}
        {rig.hotspots.map((pt, idx) => (
          <circle
            key={idx}
            cx={pt[0]}
            cy={pt[1]}
            r={glowRadius}
            fill="var(--terracotta)"
            opacity={glowOpacity}
          />
        ))}

        {/* Directional Coaching Vector Arrow */}
        {!compact && rig.arrow && (
          <line
            x1={rig.arrow.from[0]}
            y1={rig.arrow.from[1]}
            x2={rig.arrow.to[0]}
            y2={rig.arrow.to[1]}
            stroke="var(--ochre-deep)"
            strokeWidth="2"
            strokeDasharray="3 3"
            markerEnd={`url(#arrow-${poseId})`}
            opacity={0.45 + motion.t * 0.45}
          />
        )}

        {/* Render Order: Far Limbs -> Sculpted Torso -> Head -> Near Limbs */}
        {rig.view === 'side' ? (
          <>
            {renderLeg(rig.hipL, rig.kneeL, rig.ankleL, rig.toeL, true)}
            {renderArm(rig.shoulderL, rig.elbowL, rig.handL, true)}
            {renderSideTorso(rig)}
            {renderHead(rig)}
            {renderLeg(rig.hipR, rig.kneeR, rig.ankleR, rig.toeR, false)}
            {renderArm(rig.shoulderR, rig.elbowR, rig.handR, false)}
          </>
        ) : (
          <>
            {renderLeg(rig.hipL, rig.kneeL, rig.ankleL, rig.toeL, false)}
            {renderLeg(rig.hipR, rig.kneeR, rig.ankleR, rig.toeR, false)}
            {renderFrontTorso(rig)}
            {renderHead(rig)}
            {renderArm(rig.shoulderL, rig.elbowL, rig.handL, false)}
            {renderArm(rig.shoulderR, rig.elbowR, rig.handR, false)}
          </>
        )}
      </svg>

      {/* Subtle Tempo Progress Bar + Coaching Caption */}
      {!compact && (
        <div style={{ padding: '0 14px 10px' }}>
          <div
            style={{
              height: 3,
              borderRadius: 99,
              background: 'var(--bg-sand)',
              overflow: 'hidden',
              marginBottom: '7px',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${Math.round(motion.t * 100)}%`,
                background: motion.t > 0.88 ? 'var(--terracotta)' : 'var(--sage)',
                borderRadius: 99,
              }}
            />
          </div>
          <div
            style={{
              fontSize: '0.75rem',
              color: 'var(--ink-secondary)',
              textAlign: 'center',
              fontWeight: 500,
            }}
          >
            {spec.guideLabel}
          </div>
        </div>
      )}
    </div>
  );
};
