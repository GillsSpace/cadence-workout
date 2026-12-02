import React, { useEffect, useState } from 'react';
import { AnimationPoseId } from '../types';

type Pt = [number, number];

interface PoseFrame {
  head: Pt;
  neck: Pt;
  hip: Pt;
  spineCtrl?: Pt;
  shoulderL: Pt;
  elbowL: Pt;
  handL: Pt;
  shoulderR: Pt;
  elbowR: Pt;
  handR: Pt;
  hipL: Pt;
  kneeL: Pt;
  footL: Pt;
  hipR: Pt;
  kneeR: Pt;
  footR: Pt;
}

interface PoseDefinition {
  start: PoseFrame;
  end: PoseFrame;
  cycleMs: number;
  wall?: 'left' | 'right' | 'backdrop';
  hotspots: Array<keyof Omit<PoseFrame, 'spineCtrl'>>;
  guideLabel?: string;
  isIsometric?: boolean;
}

// Helper for side-profile poses where L (back limb) is slightly offset from R (front limb)
function sideFrame(p: {
  head: Pt;
  neck: Pt;
  hip: Pt;
  spineCtrl?: Pt;
  elbow: Pt;
  hand: Pt;
  elbowBack?: Pt;
  handBack?: Pt;
  knee: Pt;
  foot: Pt;
  kneeBack?: Pt;
  footBack?: Pt;
}): PoseFrame {
  const off: Pt = [-4, -3];
  const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
  return {
    head: p.head,
    neck: p.neck,
    hip: p.hip,
    spineCtrl: p.spineCtrl,
    shoulderR: p.neck,
    elbowR: p.elbow,
    handR: p.hand,
    shoulderL: add(p.neck, off),
    elbowL: p.elbowBack || add(p.elbow, off),
    handL: p.handBack || add(p.hand, [off[0], 0]),
    hipR: p.hip,
    kneeR: p.knee,
    footR: p.foot,
    hipL: add(p.hip, off),
    kneeL: p.kneeBack || add(p.knee, off),
    footL: p.footBack || add(p.foot, [off[0], 0]),
  };
}

// Floor sits at y = 166
const POSES: Record<AnimationPoseId, PoseDefinition> = {
  // 1. Standard Hollow Push-up
  pushup: {
    cycleMs: 3000,
    hotspots: ['shoulderR', 'elbowR', 'hip'],
    guideLabel: '45° elbow tuck · rigid plank',
    start: sideFrame({
      head: [208, 96],
      neck: [190, 104],
      hip: [130, 126],
      elbow: [188, 134],
      hand: [194, 164],
      knee: [96, 144],
      foot: [64, 164],
    }),
    end: sideFrame({
      head: [212, 138],
      neck: [192, 144],
      hip: [128, 150],
      elbow: [168, 134],
      hand: [194, 164],
      knee: [95, 156],
      foot: [64, 164],
    }),
  },

  // 2. Eccentric / Tempo Push-up
  'incline-pushup': {
    cycleMs: 3800,
    hotspots: ['shoulderR', 'elbowR'],
    guideLabel: 'Slow 3-sec lower to hover',
    start: sideFrame({
      head: [208, 94],
      neck: [190, 102],
      hip: [130, 126],
      elbow: [188, 134],
      hand: [194, 164],
      knee: [96, 144],
      foot: [64, 164],
    }),
    end: sideFrame({
      head: [212, 140],
      neck: [192, 146],
      hip: [128, 152],
      elbow: [168, 136],
      hand: [194, 164],
      knee: [96, 160],
      foot: [64, 164],
    }),
  },

  // 3. Diamond Push-up (hands slightly closer under sternum, tight elbow tuck)
  'diamond-pushup': {
    cycleMs: 3600,
    hotspots: ['elbowR', 'shoulderR'],
    guideLabel: 'Close hands · elbows graze ribs',
    start: sideFrame({
      head: [210, 96],
      neck: [192, 104],
      hip: [130, 126],
      elbow: [182, 134],
      hand: [184, 164],
      knee: [96, 144],
      foot: [64, 164],
    }),
    end: sideFrame({
      head: [216, 138],
      neck: [196, 144],
      hip: [130, 150],
      elbow: [160, 138],
      hand: [184, 164],
      knee: [96, 157],
      foot: [64, 164],
    }),
  },

  // 4. Archer Push-up (Front view wide stance shifting side to side!)
  'archer-pushup': {
    cycleMs: 3400,
    hotspots: ['shoulderR', 'elbowR', 'shoulderL'],
    guideLabel: 'Shift load onto bent arm · assist arm straight',
    start: {
      head: [140, 96],
      neck: [140, 112],
      hip: [140, 132],
      shoulderL: [122, 114],
      elbowL: [98, 136],
      handL: [76, 164],
      shoulderR: [158, 114],
      elbowR: [182, 136],
      handR: [204, 164],
      hipL: [130, 134],
      kneeL: [122, 150],
      footL: [114, 164],
      hipR: [150, 134],
      kneeR: [158, 150],
      footR: [166, 164],
    },
    end: {
      head: [176, 134],
      neck: [174, 144],
      hip: [162, 150],
      shoulderL: [154, 144],
      elbowL: [114, 154],
      handL: [76, 164],
      shoulderR: [190, 144],
      elbowR: [214, 136],
      handR: [204, 164],
      hipL: [150, 150],
      kneeL: [130, 158],
      footL: [114, 164],
      hipR: [170, 150],
      kneeR: [168, 158],
      footR: [166, 164],
    },
  },

  // 5. Pike Push-up (High inverted V, head travels FORWARD of hands!)
  'pike-pushup': {
    cycleMs: 3200,
    hotspots: ['shoulderR', 'elbowR'],
    guideLabel: 'Hips high · head travels forward into tripod',
    start: sideFrame({
      head: [178, 122],
      neck: [168, 106],
      hip: [128, 68],
      elbow: [182, 135],
      hand: [194, 164],
      knee: [102, 116],
      foot: [78, 164],
    }),
    end: sideFrame({
      head: [214, 152],
      neck: [196, 136],
      hip: [142, 76],
      elbow: [176, 132],
      hand: [194, 164],
      knee: [108, 120],
      foot: [78, 164],
    }),
  },

  // 6. Wall-Facing Handstand Hold (Dorm wall on Left)
  'wall-handstand': {
    cycleMs: 3800,
    wall: 'left',
    isIsometric: true,
    hotspots: ['shoulderR', 'hip'],
    guideLabel: 'Push floor away · ribs stacked against wall',
    start: sideFrame({
      head: [92, 126],
      neck: [88, 110],
      hip: [70, 72],
      elbow: [92, 138],
      hand: [96, 164],
      knee: [58, 48],
      foot: [46, 26],
    }),
    end: sideFrame({
      head: [90, 122],
      neck: [86, 106],
      hip: [68, 69],
      elbow: [91, 136],
      hand: [96, 164],
      knee: [56, 46],
      foot: [46, 24],
    }),
  },

  // 7. Dorm Wall Scapular Angels (Front view against wall backdrop: W <-> Y)
  'wall-angel': {
    cycleMs: 3800,
    wall: 'backdrop',
    hotspots: ['shoulderL', 'shoulderR', 'neck'],
    guideLabel: 'Keep wrists, elbows & low back gently on wall',
    start: {
      head: [140, 44],
      neck: [140, 62],
      hip: [140, 108],
      shoulderL: [122, 65],
      elbowL: [98, 86],
      handL: [94, 56],
      shoulderR: [158, 65],
      elbowR: [182, 86],
      handR: [186, 56],
      hipL: [129, 108],
      kneeL: [126, 136],
      footL: [124, 164],
      hipR: [151, 108],
      kneeR: [154, 136],
      footR: [156, 164],
    },
    end: {
      head: [140, 44],
      neck: [140, 62],
      hip: [140, 108],
      shoulderL: [122, 63],
      elbowL: [104, 42],
      handL: [92, 22],
      shoulderR: [158, 63],
      elbowR: [176, 42],
      handR: [188, 22],
      hipL: [129, 108],
      kneeL: [126, 136],
      footL: [124, 164],
      hipR: [151, 108],
      kneeR: [154, 136],
      footR: [156, 164],
    },
  },

  // 8. Prone Y-T-W Swimmers (Top/angled prone view showing sweeping arms Y -> W!)
  'prone-ytw': {
    cycleMs: 3600,
    hotspots: ['shoulderL', 'shoulderR', 'neck'],
    guideLabel: 'Chest hovering · sweep overhead Y into tight W squeeze',
    start: {
      head: [140, 56],
      neck: [140, 72],
      hip: [140, 118],
      shoulderL: [122, 74],
      elbowL: [104, 50],
      handL: [86, 28],
      shoulderR: [158, 74],
      elbowR: [176, 50],
      handR: [194, 28],
      hipL: [131, 118],
      kneeL: [128, 142],
      footL: [126, 164],
      hipR: [149, 118],
      kneeR: [152, 142],
      footR: [154, 164],
    },
    end: {
      head: [140, 52],
      neck: [140, 69],
      hip: [140, 118],
      shoulderL: [123, 72],
      elbowL: [104, 96],
      handL: [94, 72],
      shoulderR: [157, 72],
      elbowR: [176, 96],
      handR: [186, 72],
      hipL: [131, 118],
      kneeL: [128, 142],
      footL: [126, 164],
      hipR: [149, 118],
      kneeR: [152, 142],
      footR: [154, 164],
    },
  },

  // 9. Supine Elbow Floor Row ("Back Widow") — Side profile clearly showing elbows planted at y=164 lifting chest & upper back off floor!
  'back-widow': {
    cycleMs: 3600,
    hotspots: ['shoulderR', 'elbowR', 'neck'],
    guideLabel: 'Dig elbows into floor · lift chest & pinch blades 2s',
    start: sideFrame({
      head: [66, 152],
      neck: [86, 156],
      hip: [146, 158],
      elbow: [96, 164],
      hand: [98, 130],
      knee: [184, 122],
      foot: [214, 164],
    }),
    end: sideFrame({
      head: [72, 124],
      neck: [92, 134],
      hip: [146, 158],
      spineCtrl: [118, 142],
      elbow: [96, 164],
      hand: [102, 128],
      knee: [184, 122],
      foot: [214, 164],
    }),
  },

  // 10. Self-Resisted Dynamic Bicep Curl
  'self-curl': {
    cycleMs: 3600,
    hotspots: ['elbowR', 'shoulderL'],
    guideLabel: 'Left palm presses down on right wrist · fight both ways',
    start: {
      head: [140, 42],
      neck: [140, 60],
      hip: [140, 108],
      shoulderL: [123, 64],
      elbowL: [116, 90],
      handL: [156, 104],
      shoulderR: [157, 64],
      elbowR: [162, 92],
      handR: [158, 108],
      hipL: [130, 108],
      kneeL: [128, 136],
      footL: [126, 164],
      hipR: [150, 108],
      kneeR: [152, 136],
      footR: [154, 164],
    },
    end: {
      head: [140, 42],
      neck: [140, 60],
      hip: [140, 108],
      shoulderL: [123, 64],
      elbowL: [116, 82],
      handL: [154, 70],
      shoulderR: [157, 64],
      elbowR: [162, 92],
      handR: [156, 72],
      hipL: [130, 108],
      kneeL: [128, 136],
      footL: [126, 164],
      hipR: [150, 108],
      kneeR: [152, 136],
      footR: [154, 164],
    },
  },

  // 11. Tempo Bodyweight Squat
  squat: {
    cycleMs: 3400,
    hotspots: ['kneeR', 'hip'],
    guideLabel: '3s sit below parallel · arms counterbalance forward',
    start: sideFrame({
      head: [146, 40],
      neck: [144, 58],
      hip: [138, 104],
      elbow: [148, 84],
      hand: [156, 104],
      knee: [144, 134],
      foot: [148, 164],
    }),
    end: sideFrame({
      head: [150, 74],
      neck: [142, 90],
      hip: [112, 128],
      elbow: [168, 92],
      hand: [194, 88],
      knee: [156, 126],
      foot: [148, 164],
    }),
  },

  // 12. Split Squat
  'split-squat': {
    cycleMs: 3200,
    hotspots: ['kneeR', 'hip', 'kneeL'],
    guideLabel: '80% weight on front leg · back knee kisses carpet',
    start: {
      head: [144, 40],
      neck: [142, 58],
      hip: [138, 102],
      shoulderL: [138, 58],
      elbowL: [134, 84],
      handL: [142, 100],
      shoulderR: [144, 58],
      elbowR: [148, 84],
      handR: [154, 100],
      hipL: [134, 102],
      kneeL: [108, 134],
      footL: [84, 164],
      hipR: [142, 102],
      kneeR: [168, 132],
      footR: [182, 164],
    },
    end: {
      head: [148, 68],
      neck: [144, 86],
      hip: [138, 128],
      shoulderL: [140, 86],
      elbowL: [156, 98],
      handL: [172, 92],
      shoulderR: [146, 86],
      elbowR: [164, 98],
      handR: [180, 92],
      hipL: [134, 128],
      kneeL: [112, 158],
      footL: [84, 164],
      hipR: [142, 128],
      kneeR: [188, 128],
      footR: [182, 164],
    },
  },

  // 13. Wall-Assisted Shrimp Squat
  'shrimp-squat': {
    cycleMs: 3600,
    wall: 'left',
    hotspots: ['kneeR', 'hip'],
    guideLabel: 'Light fingertip wall balance · 3s single-leg descent',
    start: {
      head: [122, 42],
      neck: [120, 60],
      hip: [118, 104],
      shoulderL: [114, 60],
      elbowL: [82, 74],
      handL: [46, 72],
      shoulderR: [124, 60],
      elbowR: [142, 82],
      handR: [158, 86],
      hipL: [114, 104],
      kneeL: [102, 134],
      footL: [82, 126],
      hipR: [120, 104],
      kneeR: [128, 134],
      footR: [130, 164],
    },
    end: {
      head: [134, 72],
      neck: [126, 88],
      hip: [108, 128],
      shoulderL: [120, 88],
      elbowL: [82, 90],
      handL: [46, 86],
      shoulderR: [130, 88],
      elbowR: [158, 94],
      handR: [180, 90],
      hipL: [104, 128],
      kneeL: [94, 160],
      footL: [68, 152],
      hipR: [112, 128],
      kneeR: [148, 128],
      footR: [130, 164],
    },
  },

  // 14. Dorm Wall Sit (+ March)
  'wall-sit': {
    cycleMs: 3200,
    wall: 'left',
    hotspots: ['kneeR', 'kneeL', 'hip'],
    guideLabel: 'Back flat to wall · 90° thigh angle · hands off legs',
    start: {
      head: [56, 62],
      neck: [54, 80],
      hip: [54, 124],
      shoulderL: [54, 80],
      elbowL: [68, 100],
      handL: [84, 96],
      shoulderR: [56, 80],
      elbowR: [72, 102],
      handR: [88, 96],
      hipL: [54, 124],
      kneeL: [96, 124],
      footL: [98, 164],
      hipR: [56, 126],
      kneeR: [100, 126],
      footR: [102, 164],
    },
    end: {
      head: [56, 62],
      neck: [54, 80],
      hip: [54, 124],
      shoulderL: [54, 80],
      elbowL: [68, 100],
      handL: [84, 96],
      shoulderR: [56, 80],
      elbowR: [72, 102],
      handR: [88, 96],
      hipL: [54, 124],
      kneeL: [96, 124],
      footL: [98, 164],
      hipR: [56, 126],
      kneeR: [102, 124],
      footR: [138, 132],
    },
  },

  // 15. Paused Wall Calf Raise (Wall on right)
  'wall-calf': {
    cycleMs: 2800,
    wall: 'right',
    hotspots: ['footR', 'kneeR'],
    guideLabel: 'Rise high over big toe · 1s peak hold',
    start: sideFrame({
      head: [158, 42],
      neck: [158, 60],
      hip: [156, 106],
      elbow: [194, 78],
      hand: [234, 72],
      knee: [158, 136],
      foot: [162, 164],
    }),
    end: sideFrame({
      head: [162, 28],
      neck: [162, 46],
      hip: [160, 92],
      elbow: [196, 68],
      hand: [234, 72],
      knee: [162, 122],
      foot: [166, 152],
    }),
  },

  // 16. Glute Bridge
  'glute-bridge': {
    cycleMs: 3200,
    hotspots: ['hip', 'kneeR'],
    guideLabel: 'Drive through heels · straight knee-hip-shoulder line',
    start: sideFrame({
      head: [70, 154],
      neck: [90, 158],
      hip: [148, 158],
      elbow: [116, 162],
      hand: [144, 164],
      knee: [182, 118],
      foot: [208, 164],
    }),
    end: sideFrame({
      head: [70, 154],
      neck: [90, 154],
      hip: [146, 126],
      elbow: [116, 162],
      hand: [144, 164],
      knee: [186, 116],
      foot: [208, 164],
    }),
  },

  // 17. Carpet Hamstring Bridge Walkout
  'hamstring-walkout': {
    cycleMs: 3600,
    hotspots: ['kneeR', 'hip'],
    guideLabel: 'Hips stay elevated · tiny heel steps out & back',
    start: sideFrame({
      head: [66, 154],
      neck: [86, 154],
      hip: [138, 130],
      elbow: [112, 162],
      hand: [138, 164],
      knee: [176, 120],
      foot: [198, 164],
    }),
    end: sideFrame({
      head: [66, 154],
      neck: [86, 154],
      hip: [142, 138],
      elbow: [112, 162],
      hand: [138, 164],
      knee: [194, 144],
      foot: [242, 164],
    }),
  },

  // 18. Single-Leg Glute Bridge
  'single-leg-bridge': {
    cycleMs: 3200,
    hotspots: ['hip', 'kneeR'],
    guideLabel: 'Tuck free knee · drive single planted heel',
    start: {
      head: [68, 154],
      neck: [88, 158],
      hip: [144, 158],
      shoulderL: [88, 158],
      elbowL: [114, 162],
      handL: [138, 164],
      shoulderR: [88, 158],
      elbowR: [116, 162],
      handR: [142, 164],
      hipL: [142, 156],
      kneeL: [130, 122],
      footL: [148, 112],
      hipR: [146, 158],
      kneeR: [184, 120],
      footR: [210, 164],
    },
    end: {
      head: [68, 154],
      neck: [88, 154],
      hip: [144, 126],
      shoulderL: [88, 154],
      elbowL: [114, 162],
      handL: [138, 164],
      shoulderR: [88, 154],
      elbowR: [116, 162],
      handR: [142, 164],
      hipL: [142, 124],
      kneeL: [122, 96],
      footL: [138, 86],
      hipR: [146, 126],
      kneeR: [186, 116],
      footR: [210, 164],
    },
  },

  // 19. Contralateral Dead Bug
  'dead-bug': {
    cycleMs: 3600,
    hotspots: ['hip', 'shoulderL'],
    guideLabel: 'Crush low back into carpet · slow opposite reach',
    start: {
      head: [76, 152],
      neck: [96, 158],
      hip: [152, 158],
      shoulderL: [96, 156],
      elbowL: [98, 126],
      handL: [100, 96],
      shoulderR: [96, 158],
      elbowR: [102, 126],
      handR: [104, 96],
      hipL: [150, 156],
      kneeL: [150, 118],
      footL: [186, 118],
      hipR: [154, 158],
      kneeR: [154, 120],
      footR: [190, 120],
    },
    end: {
      head: [76, 152],
      neck: [96, 158],
      hip: [152, 158],
      shoulderL: [96, 156],
      elbowL: [68, 148],
      handL: [38, 144],
      shoulderR: [96, 158],
      elbowR: [102, 126],
      handR: [104, 96],
      hipL: [150, 156],
      kneeL: [150, 118],
      footL: [186, 118],
      hipR: [154, 158],
      kneeR: [196, 150],
      footR: [238, 148],
    },
  },

  // 20. RKC Forearm Plank
  plank: {
    cycleMs: 3400,
    isIsometric: true,
    hotspots: ['hip', 'shoulderR', 'elbowR'],
    guideLabel: 'Drag elbows toward toes · full-body RKC brace',
    start: sideFrame({
      head: [212, 122],
      neck: [192, 126],
      hip: [128, 134],
      elbow: [188, 164],
      hand: [216, 164],
      knee: [94, 148],
      foot: [60, 164],
    }),
    end: sideFrame({
      head: [212, 120],
      neck: [192, 124],
      hip: [128, 131],
      elbow: [188, 164],
      hand: [216, 164],
      knee: [94, 146],
      foot: [60, 164],
    }),
  },

  // 21. Bear Hover Taps
  'bear-hover': {
    cycleMs: 2800,
    hotspots: ['hip', 'kneeR', 'shoulderR'],
    guideLabel: 'Knees 1 inch off carpet · flat tabletop back',
    start: {
      head: [204, 98],
      neck: [184, 104],
      hip: [122, 106],
      shoulderL: [182, 104],
      elbowL: [182, 134],
      handL: [184, 164],
      shoulderR: [186, 106],
      elbowR: [188, 134],
      handR: [190, 164],
      hipL: [120, 106],
      kneeL: [118, 152],
      footL: [84, 164],
      hipR: [124, 106],
      kneeR: [124, 154],
      footR: [90, 164],
    },
    end: {
      head: [204, 98],
      neck: [184, 104],
      hip: [122, 106],
      shoulderL: [182, 104],
      elbowL: [182, 134],
      handL: [184, 164],
      shoulderR: [186, 106],
      elbowR: [168, 122],
      handR: [180, 106],
      hipL: [120, 106],
      kneeL: [118, 152],
      footL: [84, 164],
      hipR: [124, 106],
      kneeR: [124, 154],
      footR: [90, 164],
    },
  },

  // 22. Hollow Body Hold
  'hollow-hold': {
    cycleMs: 3600,
    isIsometric: true,
    hotspots: ['hip', 'neck'],
    guideLabel: 'Lower back glued flat · shoulders & legs lifted',
    start: sideFrame({
      head: [82, 132],
      neck: [98, 146],
      hip: [148, 160],
      spineCtrl: [124, 162],
      elbow: [66, 120],
      hand: [42, 108],
      knee: [188, 138],
      foot: [228, 118],
    }),
    end: sideFrame({
      head: [84, 128],
      neck: [100, 144],
      hip: [148, 160],
      spineCtrl: [124, 162],
      elbow: [68, 116],
      hand: [44, 104],
      knee: [188, 135],
      foot: [226, 113],
    }),
  },

  // 23. Jumping Jacks
  'jumping-jack': {
    cycleMs: 1300,
    hotspots: ['shoulderL', 'shoulderR', 'footL'],
    guideLabel: 'Elastic ball-of-foot bounce · full overhead sweep',
    start: {
      head: [140, 42],
      neck: [140, 60],
      hip: [140, 106],
      shoulderL: [124, 62],
      elbowL: [116, 88],
      handL: [118, 114],
      shoulderR: [156, 62],
      elbowR: [164, 88],
      handR: [162, 114],
      hipL: [132, 106],
      kneeL: [132, 136],
      footL: [132, 164],
      hipR: [148, 106],
      kneeR: [148, 136],
      footR: [148, 164],
    },
    end: {
      head: [140, 36],
      neck: [140, 54],
      hip: [140, 100],
      shoulderL: [124, 56],
      elbowL: [104, 34],
      handL: [126, 16],
      shoulderR: [156, 56],
      elbowR: [176, 34],
      handR: [154, 16],
      hipL: [130, 100],
      kneeL: [112, 130],
      footL: [94, 160],
      hipR: [150, 100],
      kneeR: [168, 130],
      footR: [186, 160],
    },
  },

  // 24. Quiet Low-Stance Step Jacks
  'step-jack': {
    cycleMs: 1450,
    hotspots: ['kneeL', 'shoulderR'],
    guideLabel: 'Quiet Mode: low athletic squat + silent wide tap',
    start: {
      head: [140, 52],
      neck: [140, 70],
      hip: [140, 114],
      shoulderL: [124, 72],
      elbowL: [116, 94],
      handL: [124, 112],
      shoulderR: [156, 72],
      elbowR: [164, 94],
      handR: [156, 112],
      hipL: [130, 114],
      kneeL: [124, 138],
      footL: [128, 164],
      hipR: [150, 114],
      kneeR: [156, 138],
      footR: [152, 164],
    },
    end: {
      head: [136, 54],
      neck: [136, 72],
      hip: [136, 116],
      shoulderL: [120, 72],
      elbowL: [102, 46],
      handL: [122, 24],
      shoulderR: [152, 72],
      elbowR: [172, 46],
      handR: [152, 24],
      hipL: [126, 116],
      kneeL: [118, 140],
      footL: [122, 164],
      hipR: [146, 116],
      kneeR: [172, 140],
      footR: [198, 164],
    },
  },

  // 25. Athletic Burpee Sprawl
  'burpee-sprawl': {
    cycleMs: 2200,
    hotspots: ['hip', 'shoulderR', 'kneeR'],
    guideLabel: 'Snap crisp plank ↔ explosive overhead stand',
    start: sideFrame({
      head: [206, 98],
      neck: [188, 106],
      hip: [128, 128],
      elbow: [188, 136],
      hand: [192, 164],
      knee: [94, 146],
      foot: [62, 164],
    }),
    end: sideFrame({
      head: [156, 36],
      neck: [154, 54],
      hip: [150, 102],
      elbow: [162, 30],
      hand: [166, 14],
      knee: [154, 132],
      foot: [156, 160],
    }),
  },

  // 26. Silent Walkout Sprawl
  'walkout-sprawl': {
    cycleMs: 2800,
    hotspots: ['shoulderR', 'hip'],
    guideLabel: 'Quiet Mode: fast plank walkout + push-up + tall reach',
    start: sideFrame({
      head: [210, 132],
      neck: [192, 138],
      hip: [128, 146],
      elbow: [172, 134],
      hand: [192, 164],
      knee: [94, 154],
      foot: [62, 164],
    }),
    end: sideFrame({
      head: [148, 40],
      neck: [146, 58],
      hip: [142, 104],
      elbow: [154, 34],
      hand: [158, 16],
      knee: [146, 134],
      foot: [148, 164],
    }),
  },

  // 27. Mountain Climbers / Silent Piston Knee Drives
  'mountain-climber': {
    cycleMs: 1400,
    hotspots: ['hip', 'kneeR', 'shoulderR'],
    guideLabel: 'Shoulders stacked over wrists · drive knees cleanly',
    start: {
      head: [210, 94],
      neck: [190, 102],
      hip: [128, 118],
      shoulderL: [188, 102],
      elbowL: [190, 132],
      handL: [192, 164],
      shoulderR: [192, 104],
      elbowR: [194, 134],
      handR: [196, 164],
      hipL: [126, 118],
      kneeL: [92, 142],
      footL: [60, 164],
      hipR: [130, 120],
      kneeR: [168, 132],
      footR: [138, 150],
    },
    end: {
      head: [210, 94],
      neck: [190, 102],
      hip: [128, 118],
      shoulderL: [188, 102],
      elbowL: [190, 132],
      handL: [192, 164],
      shoulderR: [192, 104],
      elbowR: [194, 134],
      handR: [196, 164],
      hipL: [126, 118],
      kneeL: [166, 130],
      footL: [136, 148],
      hipR: [130, 120],
      kneeR: [94, 142],
      footR: [62, 164],
    },
  },

  // 28. Lateral Skater Hops
  'skater-hop': {
    cycleMs: 1800,
    hotspots: ['hip', 'kneeL', 'kneeR'],
    guideLabel: 'Bound across 4 ft width · absorb into single hip',
    start: {
      head: [108, 56],
      neck: [106, 74],
      hip: [98, 114],
      shoulderL: [94, 74],
      elbowL: [78, 94],
      handL: [92, 106],
      shoulderR: [116, 76],
      elbowR: [136, 94],
      handR: [118, 108],
      hipL: [92, 114],
      kneeL: [88, 140],
      footL: [92, 164],
      hipR: [104, 114],
      kneeR: [126, 138],
      footR: [146, 152],
    },
    end: {
      head: [172, 56],
      neck: [174, 74],
      hip: [182, 114],
      shoulderL: [164, 76],
      elbowL: [144, 94],
      handL: [162, 108],
      shoulderR: [186, 74],
      elbowR: [202, 94],
      handR: [188, 106],
      hipL: [176, 114],
      kneeL: [154, 138],
      footL: [134, 152],
      hipR: [188, 114],
      kneeR: [192, 140],
      footR: [188, 164],
    },
  },

  // 29. Silent Continuous Curtsy Pulses
  'curtsy-pulse': {
    cycleMs: 2200,
    hotspots: ['hip', 'kneeL', 'kneeR'],
    guideLabel: 'Quiet Mode: diagonal step-back · continuous glute tension',
    start: {
      head: [132, 56],
      neck: [132, 74],
      hip: [132, 116],
      shoulderL: [120, 76],
      elbowL: [116, 96],
      handL: [132, 94],
      shoulderR: [144, 76],
      elbowR: [148, 96],
      handR: [132, 94],
      hipL: [124, 116],
      kneeL: [118, 140],
      footL: [118, 164],
      hipR: [140, 118],
      kneeR: [104, 154],
      footR: [88, 164],
    },
    end: {
      head: [148, 56],
      neck: [148, 74],
      hip: [148, 116],
      shoulderL: [136, 76],
      elbowL: [132, 96],
      handL: [148, 94],
      shoulderR: [160, 76],
      elbowR: [164, 96],
      handR: [148, 94],
      hipL: [140, 118],
      kneeL: [176, 154],
      footL: [192, 164],
      hipR: [156, 116],
      kneeR: [162, 140],
      footR: [162, 164],
    },
  },

  // 30. World's Greatest Lunge + T-Spine Reach
  'lunge-twist': {
    cycleMs: 3800,
    hotspots: ['hip', 'neck', 'shoulderR'],
    guideLabel: 'Sink elbow inside ankle → exhale rotate to ceiling',
    start: {
      head: [192, 118],
      neck: [174, 122],
      hip: [122, 134],
      shoulderL: [172, 122],
      elbowL: [174, 144],
      handL: [176, 164],
      shoulderR: [176, 124],
      elbowR: [182, 150],
      handR: [192, 158],
      hipL: [118, 134],
      kneeL: [84, 152],
      footL: [52, 164],
      hipR: [126, 134],
      kneeR: [188, 122],
      footR: [196, 164],
    },
    end: {
      head: [186, 102],
      neck: [172, 112],
      hip: [122, 134],
      shoulderL: [170, 114],
      elbowL: [174, 140],
      handL: [176, 164],
      shoulderR: [174, 108],
      elbowR: [176, 74],
      handR: [178, 42],
      hipL: [118, 134],
      kneeL: [84, 152],
      footL: [52, 164],
      hipR: [126, 134],
      kneeR: [188, 122],
      footR: [196, 164],
    },
  },

  // 31. Cat-Cow & Scapular Flow
  'cat-cow': {
    cycleMs: 3800,
    hotspots: ['neck', 'hip', 'shoulderR'],
    guideLabel: 'Segmental wave through spine + straight-arm wrist prep',
    start: sideFrame({
      head: [198, 92],
      neck: [180, 104],
      hip: [114, 104],
      spineCtrl: [148, 120],
      elbow: [182, 134],
      hand: [186, 164],
      knee: [114, 164],
      foot: [82, 164],
    }),
    end: sideFrame({
      head: [188, 116],
      neck: [178, 102],
      hip: [114, 106],
      spineCtrl: [146, 78],
      elbow: [184, 134],
      hand: [186, 164],
      knee: [114, 164],
      foot: [82, 164],
    }),
  },

  // 32. Deep Squat Pry & Overhead Reach
  'deep-squat-pry': {
    cycleMs: 3800,
    hotspots: ['hip', 'kneeL', 'shoulderR'],
    guideLabel: 'Elbows gently pry knees · alternate tall thoracic reach',
    start: {
      head: [140, 78],
      neck: [140, 96],
      hip: [140, 144],
      shoulderL: [126, 98],
      elbowL: [114, 124],
      handL: [136, 118],
      shoulderR: [154, 98],
      elbowR: [166, 124],
      handR: [144, 118],
      hipL: [128, 144],
      kneeL: [106, 124],
      footL: [112, 164],
      hipR: [152, 144],
      kneeR: [174, 124],
      footR: [168, 164],
    },
    end: {
      head: [144, 74],
      neck: [142, 92],
      hip: [140, 144],
      shoulderL: [126, 96],
      elbowL: [114, 124],
      handL: [122, 142],
      shoulderR: [156, 90],
      elbowR: [168, 60],
      handR: [178, 30],
      hipL: [128, 144],
      kneeL: [106, 124],
      footL: [112, 164],
      hipR: [152, 144],
      kneeR: [174, 124],
      footR: [168, 164],
    },
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPt(a: Pt, b: Pt, t: number): Pt {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
}

function interpolatePose(a: PoseFrame, b: PoseFrame, t: number): PoseFrame {
  const ctrlA = a.spineCtrl || [(a.neck[0] + a.hip[0]) / 2, (a.neck[1] + a.hip[1]) / 2];
  const ctrlB = b.spineCtrl || [(b.neck[0] + b.hip[0]) / 2, (b.neck[1] + b.hip[1]) / 2];
  return {
    head: lerpPt(a.head, b.head, t),
    neck: lerpPt(a.neck, b.neck, t),
    hip: lerpPt(a.hip, b.hip, t),
    spineCtrl: lerpPt(ctrlA, ctrlB, t),
    shoulderL: lerpPt(a.shoulderL, b.shoulderL, t),
    elbowL: lerpPt(a.elbowL, b.elbowL, t),
    handL: lerpPt(a.handL, b.handL, t),
    shoulderR: lerpPt(a.shoulderR, b.shoulderR, t),
    elbowR: lerpPt(a.elbowR, b.elbowR, t),
    handR: lerpPt(a.handR, b.handR, t),
    hipL: lerpPt(a.hipL, b.hipL, t),
    kneeL: lerpPt(a.kneeL, b.kneeL, t),
    footL: lerpPt(a.footL, b.footL, t),
    hipR: lerpPt(a.hipR, b.hipR, t),
    kneeR: lerpPt(a.kneeR, b.kneeR, t),
    footR: lerpPt(a.footR, b.footR, t),
  };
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
  const def = POSES[poseId] || POSES.pushup;
  const [phaseT, setPhaseT] = useState(0.35);
  const [phaseDir, setPhaseDir] = useState<'out' | 'back'>('out');
  const [slowMo, setSlowMo] = useState(false);

  useEffect(() => {
    if (paused) return;
    let rafId = 0;
    const startMs = performance.now();

    const loop = (now: number) => {
      const effectiveCycle = def.cycleMs * (slowMo ? 2.1 : 1);
      const raw = ((now - startMs) % effectiveCycle) / effectiveCycle; // 0..1
      // Smooth cosine wave with subtle pause at peak contraction (raw ~ 0.5)
      const angle = raw * Math.PI * 2;
      const smooth = (1 - Math.cos(angle)) / 2;
      setPhaseT(smooth);
      setPhaseDir(raw < 0.5 ? 'out' : 'back');
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [def.cycleMs, paused, slowMo, poseId]);

  const f = interpolatePose(def.start, def.end, phaseT);
  const spineCtrl = f.spineCtrl || [(f.neck[0] + f.hip[0]) / 2, (f.neck[1] + f.hip[1]) / 2];

  const activeBreathText = breathCue
    ? def.isIsometric
      ? breathCue.eccentric
      : phaseDir === 'out'
        ? breathCue.eccentric
        : breathCue.concentric
    : undefined;

  const glowRadius = compact ? 9 : 12 + phaseT * 4;
  const glowOpacity = 0.24 + phaseT * 0.28;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        borderRadius: compact ? '16px' : '22px',
        background: 'var(--bg-linen)',
        border: '1px solid var(--border-subtle)',
        overflow: 'hidden',
      }}
    >
      {/* Top Floating Breath & Slow-Mo Header */}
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
                color: phaseDir === 'out' ? 'var(--eucalyptus-deep)' : 'var(--terracotta-deep)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: phaseDir === 'out' ? 'var(--eucalyptus)' : 'var(--terracotta)',
                  transition: 'background-color 0.25s ease',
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
                fontWeight: 600,
                padding: '4px 9px',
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
        viewBox="0 0 280 192"
        style={{
          width: '100%',
          height: compact ? '96px' : '178px',
          display: 'block',
        }}
        aria-label={`Animated exercise demonstration for ${poseId}`}
      >
        {/* Optional Dorm Wall Backdrop (for Wall Angels) */}
        {def.wall === 'backdrop' && (
          <g>
            <rect
              x="76"
              y="14"
              width="128"
              height="154"
              rx="10"
              fill="var(--bg-sand)"
              opacity="0.65"
              stroke="var(--border-strong)"
              strokeDasharray="4 4"
            />
            <text
              x="140"
              y="160"
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="600"
              fill="var(--ink-muted)"
            >
              DORM WALL
            </text>
          </g>
        )}

        {/* Optional Left Dorm Wall */}
        {def.wall === 'left' && (
          <g>
            <rect x="24" y="16" width="18" height="152" rx="4" fill="var(--bg-sand)" />
            <line
              x1="42"
              y1="16"
              x2="42"
              y2="168"
              stroke="var(--sage)"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Optional Right Dorm Wall */}
        {def.wall === 'right' && (
          <g>
            <rect x="238" y="16" width="18" height="152" rx="4" fill="var(--bg-sand)" />
            <line
              x1="238"
              y1="16"
              x2="238"
              y2="168"
              stroke="var(--sage)"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Dorm Thin Carpet / Mat Line */}
        <line
          x1="24"
          y1="168"
          x2="256"
          y2="168"
          stroke="var(--border-strong)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <line
          x1="56"
          y1="173"
          x2="224"
          y2="173"
          stroke="var(--terracotta)"
          strokeOpacity="0.28"
          strokeWidth="2"
          strokeDasharray="6 6"
          strokeLinecap="round"
        />

        {/* Target Muscle Activation Glows */}
        {def.hotspots.map((jointKey) => {
          const pt = f[jointKey];
          if (!pt) return null;
          return (
            <circle
              key={jointKey}
              cx={pt[0]}
              cy={pt[1]}
              r={glowRadius}
              fill="var(--terracotta)"
              opacity={glowOpacity}
            />
          );
        })}

        {/* Back Limbs (Left in side view) */}
        <polyline
          points={`${f.hipL[0]},${f.hipL[1]} ${f.kneeL[0]},${f.kneeL[1]} ${f.footL[0]},${f.footL[1]}`}
          fill="none"
          stroke="var(--ink-muted)"
          strokeWidth="7.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.68"
        />
        <polyline
          points={`${f.shoulderL[0]},${f.shoulderL[1]} ${f.elbowL[0]},${f.elbowL[1]} ${f.handL[0]},${f.handL[1]}`}
          fill="none"
          stroke="var(--ink-muted)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.68"
        />

        {/* Torso / Spine */}
        <path
          d={`M ${f.neck[0]} ${f.neck[1]} Q ${spineCtrl[0]} ${spineCtrl[1]} ${f.hip[0]} ${f.hip[1]}`}
          fill="none"
          stroke="var(--terracotta-deep)"
          strokeWidth="12"
          strokeLinecap="round"
        />

        {/* Pelvis Anchor */}
        <circle cx={f.hip[0]} cy={f.hip[1]} r="6.2" fill="var(--ink-primary)" />

        {/* Front Leg */}
        <polyline
          points={`${f.hipR[0]},${f.hipR[1]} ${f.kneeR[0]},${f.kneeR[1]} ${f.footR[0]},${f.footR[1]}`}
          fill="none"
          stroke="var(--ink-primary)"
          strokeWidth="8.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Head */}
        <circle
          cx={f.head[0]}
          cy={f.head[1]}
          r="11.5"
          fill="var(--bg-surface)"
          stroke="var(--ink-primary)"
          strokeWidth="3.5"
        />

        {/* Front Arm */}
        <polyline
          points={`${f.shoulderR[0]},${f.shoulderR[1]} ${f.elbowR[0]},${f.elbowR[1]} ${f.handR[0]},${f.handR[1]}`}
          fill="none"
          stroke="var(--ink-primary)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Active Joint Nodes */}
        <circle cx={f.shoulderR[0]} cy={f.shoulderR[1]} r="3.5" fill="var(--ochre)" />
        <circle cx={f.kneeR[0]} cy={f.kneeR[1]} r="3.2" fill="var(--sage)" />
      </svg>

      {!compact && def.guideLabel && (
        <div
          style={{
            padding: '0 14px 10px',
            fontSize: '0.75rem',
            color: 'var(--ink-secondary)',
            textAlign: 'center',
            fontWeight: 500,
          }}
        >
          {def.guideLabel}
        </div>
      )}
    </div>
  );
};
