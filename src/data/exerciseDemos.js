const SIDE_JOINTS = ['head', 'sh', 'hip', 'fKnee', 'fAnkle', 'bKnee', 'bAnkle', 'fElb', 'fHand', 'bElb', 'bHand'];
const FRONT_JOINTS = ['head', 'lSh', 'rSh', 'lHip', 'rHip', 'lKnee', 'rKnee', 'lAnkle', 'rAnkle', 'lElb', 'lHand', 'rElb', 'rHand'];

const LEGACY_ID_TO_CODE = {
  bulgarian: 'B12',
  dead_bug: 'D01',
  shoulder_press: 'C15',
  plank_row: 'C16',
  weighted_lunge: 'B18',
};

const VALID_PROPS = new Set([
  'none',
  'bulgarian',
  'rowBench',
  'mat',
  'wall',
  'band',
  'cable',
  'dumbbell',
  'bar',
  'roller',
  'badminton',
  'ball',
  'rope',
  'bench',
]);

function easeInOutCubic(u) {
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

export const DEMO_ARCHETYPES = {
  // 1. Bulgarian split squat (approved reference)
  bulgarian_split_squat: {
    view: 'side',
    duration: 2800,
    defaultProp: 'bulgarian',
    defaultHighlight: ['frontThigh', 'frontShin', 'torso'],
    phases: {
      zh: [{ at: 0, label: '起始站姿' }, { at: 0.18, label: '離心下蹲' }, { at: 0.45, label: '底部控制' }, { at: 0.68, label: '前腳推起' }],
      en: [{ at: 0, label: 'Start stance' }, { at: 0.18, label: 'Lower with control' }, { at: 0.45, label: 'Bottom hold' }, { at: 0.68, label: 'Drive up' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [162, 56], sh: [158, 76], hip: [152, 118], fKnee: [178, 148], fAnkle: [186, 180], bKnee: [126, 142], bAnkle: [96, 146], fElb: [161, 102], fHand: [163, 126], bElb: [152, 102], bHand: [153, 125] } },
      { t: 0.45, p: { head: [158, 84], sh: [154, 104], hip: [146, 146], fKnee: [190, 148], fAnkle: [186, 180], bKnee: [124, 170], bAnkle: [96, 146], fElb: [158, 130], fHand: [160, 154], bElb: [148, 130], bHand: [149, 153] } },
      { t: 0.58, p: { head: [158, 84], sh: [154, 104], hip: [146, 146], fKnee: [190, 148], fAnkle: [186, 180], bKnee: [124, 170], bAnkle: [96, 146], fElb: [158, 130], fHand: [160, 154], bElb: [148, 130], bHand: [149, 153] } },
      { t: 1.00, p: { head: [162, 56], sh: [158, 76], hip: [152, 118], fKnee: [178, 148], fAnkle: [186, 180], bKnee: [126, 142], bAnkle: [96, 146], fElb: [161, 102], fHand: [163, 126], bElb: [152, 102], bHand: [153, 125] } },
    ],
    arc: 'M 152 118 L 146 146',
  },

  // 2. Split squat / forward lunge
  split_squat: {
    view: 'side',
    duration: 2800,
    defaultProp: 'none',
    defaultHighlight: ['frontThigh', 'frontShin', 'backThigh'],
    phases: {
      zh: [{ at: 0, label: '前後分腿站穩' }, { at: 0.2, label: '垂直緩慢下蹲' }, { at: 0.46, label: '底部穩定' }, { at: 0.68, label: '前腳推地回起' }],
      en: [{ at: 0, label: 'Split stance' }, { at: 0.2, label: 'Lower vertically' }, { at: 0.46, label: 'Bottom control' }, { at: 0.68, label: 'Drive back up' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [162, 54], sh: [158, 74], hip: [152, 116], fKnee: [182, 148], fAnkle: [192, 180], bKnee: [128, 148], bAnkle: [110, 180], fElb: [162, 100], fHand: [166, 124], bElb: [150, 100], bHand: [152, 124] } },
      { t: 0.45, p: { head: [158, 84], sh: [154, 104], hip: [148, 146], fKnee: [192, 148], fAnkle: [192, 180], bKnee: [132, 174], bAnkle: [104, 178], fElb: [160, 130], fHand: [164, 154], bElb: [146, 130], bHand: [148, 154] } },
      { t: 0.58, p: { head: [158, 84], sh: [154, 104], hip: [148, 146], fKnee: [192, 148], fAnkle: [192, 180], bKnee: [132, 174], bAnkle: [104, 178], fElb: [160, 130], fHand: [164, 154], bElb: [146, 130], bHand: [148, 154] } },
      { t: 1.00, p: { head: [162, 54], sh: [158, 74], hip: [152, 116], fKnee: [182, 148], fAnkle: [192, 180], bKnee: [128, 148], bAnkle: [110, 180], fElb: [162, 100], fHand: [166, 124], bElb: [150, 100], bHand: [152, 124] } },
    ],
    arc: 'M 152 116 L 148 146',
  },

  // 3. Reverse lunge with overhead reach / dynamic flow
  reverse_lunge_reach: {
    view: 'side',
    duration: 3000,
    defaultProp: 'none',
    defaultHighlight: ['frontThigh', 'torso', 'frontArm'],
    phases: {
      zh: [{ at: 0, label: '直立站姿' }, { at: 0.2, label: '後撤步下蹲' }, { at: 0.45, label: '雙手上延伸展' }, { at: 0.72, label: '收腳回中' }],
      en: [{ at: 0, label: 'Tall stance' }, { at: 0.2, label: 'Step back' }, { at: 0.45, label: 'Reach overhead' }, { at: 0.72, label: 'Return upright' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [168, 52], sh: [164, 72], hip: [162, 114], fKnee: [168, 146], fAnkle: [168, 180], bKnee: [158, 146], bAnkle: [158, 180], fElb: [168, 98], fHand: [172, 122], bElb: [158, 98], bHand: [160, 122] } },
      { t: 0.44, p: { head: [162, 82], sh: [158, 102], hip: [150, 144], fKnee: [194, 146], fAnkle: [196, 180], bKnee: [124, 174], bAnkle: [94, 178], fElb: [168, 72], fHand: [176, 44], bElb: [154, 72], bHand: [162, 46] } },
      { t: 0.60, p: { head: [162, 82], sh: [158, 102], hip: [150, 144], fKnee: [194, 146], fAnkle: [196, 180], bKnee: [124, 174], bAnkle: [94, 178], fElb: [168, 72], fHand: [176, 44], bElb: [154, 72], bHand: [162, 46] } },
      { t: 1.00, p: { head: [168, 52], sh: [164, 72], hip: [162, 114], fKnee: [168, 146], fAnkle: [168, 180], bKnee: [158, 146], bAnkle: [158, 180], fElb: [168, 98], fHand: [172, 122], bElb: [158, 98], bHand: [160, 122] } },
    ],
    arc: 'M 172 120 Q 190 80 176 44',
  },

  // 4. Lateral lunge / side weight shift
  lateral_lunge: {
    view: 'front',
    duration: 3000,
    defaultProp: 'none',
    defaultHighlight: ['lLeg', 'rLeg'],
    phases: {
      zh: [{ at: 0, label: '寬站距預備' }, { at: 0.2, label: '重心側移下沉' }, { at: 0.5, label: '回中轉換' }, { at: 0.72, label: '對側重心下沉' }],
      en: [{ at: 0, label: 'Wide stance' }, { at: 0.2, label: 'Shift right' }, { at: 0.5, label: 'Center reset' }, { at: 0.72, label: 'Shift left' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [160, 56], lSh: [138, 78], rSh: [182, 78], lHip: [146, 120], rHip: [174, 120], lKnee: [124, 150], rKnee: [196, 150], lAnkle: [104, 180], rAnkle: [216, 180], lElb: [134, 102], lHand: [148, 108], rElb: [186, 102], rHand: [172, 108] } },
      { t: 0.26, p: { head: [200, 74], lSh: [178, 96], rSh: [222, 96], lHip: [184, 136], rHip: [212, 136], lKnee: [146, 158], rKnee: [222, 148], lAnkle: [104, 180], rAnkle: [216, 180], lElb: [172, 118], lHand: [190, 120], rElb: [226, 118], rHand: [208, 120] } },
      { t: 0.50, p: { head: [160, 56], lSh: [138, 78], rSh: [182, 78], lHip: [146, 120], rHip: [174, 120], lKnee: [124, 150], rKnee: [196, 150], lAnkle: [104, 180], rAnkle: [216, 180], lElb: [134, 102], lHand: [148, 108], rElb: [186, 102], rHand: [172, 108] } },
      { t: 0.76, p: { head: [120, 74], lSh: [98, 96], rSh: [142, 96], lHip: [108, 136], rHip: [136, 136], lKnee: [98, 148], rKnee: [174, 158], lAnkle: [104, 180], rAnkle: [216, 180], lElb: [94, 118], lHand: [112, 120], rElb: [148, 118], rHand: [130, 120] } },
      { t: 1.00, p: { head: [160, 56], lSh: [138, 78], rSh: [182, 78], lHip: [146, 120], rHip: [174, 120], lKnee: [124, 150], rKnee: [196, 150], lAnkle: [104, 180], rAnkle: [216, 180], lElb: [134, 102], lHand: [148, 108], rElb: [186, 102], rHand: [172, 108] } },
    ],
    arc: 'M 118 136 Q 160 120 202 136',
  },

  // 5. Goblet squat
  goblet_squat: {
    view: 'side',
    duration: 2800,
    defaultProp: 'dumbbell',
    propMeta: { hands: 'front' },
    defaultHighlight: ['frontThigh', 'frontShin', 'torso'],
    phases: {
      zh: [{ at: 0, label: '胸前抱穩啞鈴' }, { at: 0.2, label: '屈髖屈膝下蹲' }, { at: 0.46, label: '底部穩定' }, { at: 0.68, label: '全腳掌推起' }],
      en: [{ at: 0, label: 'Goblet hold' }, { at: 0.2, label: 'Squat down' }, { at: 0.46, label: 'Bottom pause' }, { at: 0.68, label: 'Stand tall' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [162, 52], sh: [158, 72], hip: [156, 116], fKnee: [164, 148], fAnkle: [162, 180], bKnee: [156, 148], bAnkle: [154, 180], fElb: [166, 98], fHand: [184, 86], bElb: [160, 98], bHand: [178, 86] } },
      { t: 0.46, p: { head: [174, 88], sh: [158, 106], hip: [128, 146], fKnee: [180, 148], fAnkle: [162, 180], bKnee: [172, 148], bAnkle: [154, 180], fElb: [168, 130], fHand: [184, 118], bElb: [162, 130], bHand: [178, 118] } },
      { t: 0.58, p: { head: [174, 88], sh: [158, 106], hip: [128, 146], fKnee: [180, 148], fAnkle: [162, 180], bKnee: [172, 148], bAnkle: [154, 180], fElb: [168, 130], fHand: [184, 118], bElb: [162, 130], bHand: [178, 118] } },
      { t: 1.00, p: { head: [162, 52], sh: [158, 72], hip: [156, 116], fKnee: [164, 148], fAnkle: [162, 180], bKnee: [156, 148], bAnkle: [154, 180], fElb: [166, 98], fHand: [184, 86], bElb: [160, 98], bHand: [178, 86] } },
    ],
    arc: 'M 156 116 Q 134 132 128 146',
  },

  // 6. Hip hinge / Romanian deadlift / Band hinge / Cable pull-through
  hip_hinge: {
    view: 'side',
    duration: 2800,
    defaultProp: 'none',
    propMeta: { anchorY: 162, hands: 'both' },
    defaultHighlight: ['backThigh', 'frontThigh', 'torso'],
    phases: {
      zh: [{ at: 0, label: '中立站姿' }, { at: 0.2, label: '臀部水平後推' }, { at: 0.48, label: '腿後張力感' }, { at: 0.7, label: '夾臀伸髖站起' }],
      en: [{ at: 0, label: 'Neutral stance' }, { at: 0.2, label: 'Hinge hips back' }, { at: 0.48, label: 'Hamstring load' }, { at: 0.7, label: 'Drive hips through' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [166, 52], sh: [162, 72], hip: [158, 114], fKnee: [162, 148], fAnkle: [162, 180], bKnee: [156, 148], bAnkle: [154, 180], fElb: [164, 98], fHand: [166, 124], bElb: [158, 98], bHand: [160, 124] } },
      { t: 0.46, p: { head: [204, 90], sh: [184, 102], hip: [130, 120], fKnee: [158, 150], fAnkle: [162, 180], bKnee: [152, 150], bAnkle: [154, 180], fElb: [180, 130], fHand: [176, 156], bElb: [174, 130], bHand: [170, 156] } },
      { t: 0.58, p: { head: [204, 90], sh: [184, 102], hip: [130, 120], fKnee: [158, 150], fAnkle: [162, 180], bKnee: [152, 150], bAnkle: [154, 180], fElb: [180, 130], fHand: [176, 156], bElb: [174, 130], bHand: [170, 156] } },
      { t: 1.00, p: { head: [166, 52], sh: [162, 72], hip: [158, 114], fKnee: [162, 148], fAnkle: [162, 180], bKnee: [156, 148], bAnkle: [154, 180], fElb: [164, 98], fHand: [166, 124], bElb: [158, 98], bHand: [160, 124] } },
    ],
    arc: 'M 158 114 Q 144 114 130 120',
  },

  // 7. Single-leg RDL (supported)
  single_leg_rdl: {
    view: 'side',
    duration: 3000,
    defaultProp: 'wall',
    defaultHighlight: ['frontThigh', 'torso'],
    phases: {
      zh: [{ at: 0, label: '單腳微扶站穩' }, { at: 0.22, label: '前傾後腳延伸' }, { at: 0.5, label: '骨盆水平穩定' }, { at: 0.72, label: '支撐腳臀部拉起' }],
      en: [{ at: 0, label: 'Supported stance' }, { at: 0.22, label: 'Hinge & extend leg' }, { at: 0.5, label: 'Level pelvis' }, { at: 0.72, label: 'Return tall' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [182, 52], sh: [178, 72], hip: [174, 114], fKnee: [178, 148], fAnkle: [176, 180], bKnee: [168, 146], bAnkle: [164, 174], fElb: [180, 98], fHand: [182, 124], bElb: [204, 86], bHand: [246, 86] } },
      { t: 0.46, p: { head: [224, 98], sh: [202, 108], hip: [156, 122], fKnee: [172, 150], fAnkle: [176, 180], bKnee: [118, 124], bAnkle: [84, 124], fElb: [198, 134], fHand: [194, 158], bElb: [224, 102], bHand: [248, 96] } },
      { t: 0.60, p: { head: [224, 98], sh: [202, 108], hip: [156, 122], fKnee: [172, 150], fAnkle: [176, 180], bKnee: [118, 124], bAnkle: [84, 124], fElb: [198, 134], fHand: [194, 158], bElb: [224, 102], bHand: [248, 96] } },
      { t: 1.00, p: { head: [182, 52], sh: [178, 72], hip: [174, 114], fKnee: [178, 148], fAnkle: [176, 180], bKnee: [168, 146], bAnkle: [164, 174], fElb: [180, 98], fHand: [182, 124], bElb: [204, 86], bHand: [246, 86] } },
    ],
    arc: 'M 164 172 Q 116 156 84 124',
  },

  // 8. Glute bridge / single-leg hamstring bridge
  glute_bridge: {
    view: 'side',
    duration: 2800,
    defaultProp: 'mat',
    defaultHighlight: ['torso', 'frontThigh'],
    phases: {
      zh: [{ at: 0, label: '仰臥屈膝踩穩' }, { at: 0.2, label: '夾臀推起骨盆' }, { at: 0.48, label: '頂點肩髖膝一直線' }, { at: 0.7, label: '逐節慢放回墊' }],
      en: [{ at: 0, label: 'Supine setup' }, { at: 0.2, label: 'Drive hips up' }, { at: 0.48, label: 'Top bridge hold' }, { at: 0.7, label: 'Lower slowly' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [76, 162], sh: [104, 170], hip: [158, 170], fKnee: [192, 138], fAnkle: [212, 174], bKnee: [198, 140], bAnkle: [218, 174], fElb: [128, 172], fHand: [152, 174], bElb: [124, 170], bHand: [148, 172] } },
      { t: 0.46, p: { head: [76, 162], sh: [104, 168], hip: [156, 134], fKnee: [198, 128], fAnkle: [212, 174], bKnee: [204, 130], bAnkle: [218, 174], fElb: [128, 172], fHand: [154, 174], bElb: [124, 170], bHand: [150, 172] } },
      { t: 0.60, p: { head: [76, 162], sh: [104, 168], hip: [156, 134], fKnee: [198, 128], fAnkle: [212, 174], bKnee: [204, 130], bAnkle: [218, 174], fElb: [128, 172], fHand: [154, 174], bElb: [124, 170], bHand: [150, 172] } },
      { t: 1.00, p: { head: [76, 162], sh: [104, 170], hip: [158, 170], fKnee: [192, 138], fAnkle: [212, 174], bKnee: [198, 140], bAnkle: [218, 174], fElb: [128, 172], fHand: [152, 174], bElb: [124, 170], bHand: [148, 172] } },
    ],
    arc: 'M 158 170 L 156 134',
  },

  // 9. Dumbbell hip thrust
  hip_thrust: {
    view: 'side',
    duration: 2800,
    defaultProp: 'bench',
    propMeta: { benchX: 54, benchW: 72, benchY: 138, hands: 'front' },
    defaultHighlight: ['frontThigh', 'torso'],
    phases: {
      zh: [{ at: 0, label: '上背靠凳下放' }, { at: 0.22, label: '腳跟發力頂髖' }, { at: 0.5, label: '頂點夾臀停頓' }, { at: 0.72, label: '控制下放' }],
      en: [{ at: 0, label: 'Lower hips' }, { at: 0.22, label: 'Drive through heels' }, { at: 0.5, label: 'Glute lockout' }, { at: 0.72, label: 'Controlled lower' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [106, 114], sh: [124, 134], hip: [164, 164], fKnee: [208, 142], fAnkle: [218, 180], bKnee: [214, 144], bAnkle: [224, 180], fElb: [144, 152], fHand: [166, 156], bElb: [140, 150], bHand: [162, 154] } },
      { t: 0.46, p: { head: [102, 120], sh: [124, 134], hip: [172, 134], fKnee: [214, 134], fAnkle: [218, 180], bKnee: [220, 136], bAnkle: [224, 180], fElb: [146, 136], fHand: [172, 128], bElb: [142, 134], bHand: [168, 126] } },
      { t: 0.60, p: { head: [102, 120], sh: [124, 134], hip: [172, 134], fKnee: [214, 134], fAnkle: [218, 180], bKnee: [220, 136], bAnkle: [224, 180], fElb: [146, 136], fHand: [172, 128], bElb: [142, 134], bHand: [168, 126] } },
      { t: 1.00, p: { head: [106, 114], sh: [124, 134], hip: [164, 164], fKnee: [208, 142], fAnkle: [218, 180], bKnee: [214, 144], bAnkle: [224, 180], fElb: [144, 152], fHand: [166, 156], bElb: [140, 150], bHand: [162, 154] } },
    ],
    arc: 'M 164 164 L 172 134',
  },

  // 10. Supine hamstring slider curl
  hamstring_slider_curl: {
    view: 'side',
    duration: 3000,
    defaultProp: 'mat',
    defaultHighlight: ['frontThigh', 'frontShin'],
    phases: {
      zh: [{ at: 0, label: '抬臀橋式起始' }, { at: 0.2, label: '腳跟緩慢前滑伸直' }, { at: 0.5, label: '腿後離心控制' }, { at: 0.72, label: '強力勾回腳跟' }],
      en: [{ at: 0, label: 'Bridge start' }, { at: 0.2, label: 'Slide heels out' }, { at: 0.5, label: 'Extended control' }, { at: 0.72, label: 'Curl heels back' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [72, 162], sh: [98, 168], hip: [148, 142], fKnee: [190, 134], fAnkle: [204, 174], bKnee: [196, 136], bAnkle: [210, 174], fElb: [122, 172], fHand: [148, 174], bElb: [118, 170], bHand: [144, 172] } },
      { t: 0.48, p: { head: [72, 162], sh: [98, 168], hip: [148, 158], fKnee: [200, 164], fAnkle: [252, 174], bKnee: [204, 166], bAnkle: [256, 174], fElb: [122, 172], fHand: [148, 174], bElb: [118, 170], bHand: [144, 172] } },
      { t: 0.62, p: { head: [72, 162], sh: [98, 168], hip: [148, 158], fKnee: [200, 164], fAnkle: [252, 174], bKnee: [204, 166], bAnkle: [256, 174], fElb: [122, 172], fHand: [148, 174], bElb: [118, 170], bHand: [144, 172] } },
      { t: 1.00, p: { head: [72, 162], sh: [98, 168], hip: [148, 142], fKnee: [190, 134], fAnkle: [204, 174], bKnee: [196, 136], bAnkle: [210, 174], fElb: [122, 172], fHand: [148, 174], bElb: [118, 170], bHand: [144, 172] } },
    ],
    arc: 'M 204 170 L 252 170',
  },

  // 11. Calf raise (straight / bent / single-leg)
  calf_raise: {
    view: 'side',
    duration: 2400,
    defaultProp: 'none',
    defaultHighlight: ['frontShin'],
    phases: {
      zh: [{ at: 0, label: '腳跟貼地預備' }, { at: 0.2, label: '大腳趾球發力踮起' }, { at: 0.48, label: '頂點停頓收縮' }, { at: 0.68, label: '緩慢離心下放' }],
      en: [{ at: 0, label: 'Heels down' }, { at: 0.2, label: 'Rise onto toes' }, { at: 0.48, label: 'Peak squeeze' }, { at: 0.68, label: 'Slow eccentric lower' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [164, 54], sh: [160, 74], hip: [158, 116], fKnee: [162, 148], fAnkle: [160, 180], bKnee: [156, 148], bAnkle: [154, 180], fElb: [166, 98], fHand: [176, 118], bElb: [154, 98], bHand: [160, 120] } },
      { t: 0.45, p: { head: [164, 40], sh: [160, 60], hip: [158, 102], fKnee: [164, 134], fAnkle: [164, 166], bKnee: [158, 134], bAnkle: [158, 166], fElb: [166, 84], fHand: [176, 104], bElb: [154, 84], bHand: [160, 106] } },
      { t: 0.58, p: { head: [164, 40], sh: [160, 60], hip: [158, 102], fKnee: [164, 134], fAnkle: [164, 166], bKnee: [158, 134], bAnkle: [158, 166], fElb: [166, 84], fHand: [176, 104], bElb: [154, 84], bHand: [160, 106] } },
      { t: 1.00, p: { head: [164, 54], sh: [160, 74], hip: [158, 116], fKnee: [162, 148], fAnkle: [160, 180], bKnee: [156, 148], bAnkle: [154, 180], fElb: [166, 98], fHand: [176, 118], bElb: [154, 98], bHand: [160, 120] } },
    ],
    arc: 'M 178 180 L 178 162',
  },

  // 12. Band lateral walk
  band_lateral_walk: {
    view: 'front',
    duration: 2600,
    defaultProp: 'band',
    propMeta: { bandMode: 'ankles' },
    defaultHighlight: ['lLeg', 'rLeg'],
    phases: {
      zh: [{ at: 0, label: '微蹲撐開彈力帶' }, { at: 0.2, label: '側跨保持張力' }, { at: 0.5, label: '跟步不完全併攏' }, { at: 0.72, label: '反方向側移' }],
      en: [{ at: 0, label: 'Quarter squat tension' }, { at: 0.2, label: 'Step laterally' }, { at: 0.5, label: 'Follow with tension' }, { at: 0.72, label: 'Step opposite way' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [144, 62], lSh: [122, 84], rSh: [166, 84], lHip: [130, 126], rHip: [158, 126], lKnee: [124, 152], rKnee: [164, 152], lAnkle: [124, 180], rAnkle: [164, 180], lElb: [118, 108], lHand: [132, 114], rElb: [170, 108], rHand: [156, 114] } },
      { t: 0.28, p: { head: [176, 62], lSh: [154, 84], rSh: [198, 84], lHip: [162, 126], rHip: [190, 126], lKnee: [142, 152], rKnee: [212, 152], lAnkle: [132, 180], rAnkle: [214, 180], lElb: [150, 108], lHand: [164, 114], rElb: [202, 108], rHand: [188, 114] } },
      { t: 0.50, p: { head: [182, 62], lSh: [160, 84], rSh: [204, 84], lHip: [168, 126], rHip: [196, 126], lKnee: [162, 152], rKnee: [202, 152], lAnkle: [162, 180], rAnkle: [202, 180], lElb: [156, 108], lHand: [170, 114], rElb: [208, 108], rHand: [194, 114] } },
      { t: 0.76, p: { head: [146, 62], lSh: [124, 84], rSh: [168, 84], lHip: [132, 126], rHip: [160, 126], lKnee: [108, 152], rKnee: [180, 152], lAnkle: [106, 180], rAnkle: [188, 180], lElb: [120, 108], lHand: [134, 114], rElb: [172, 108], rHand: [158, 114] } },
      { t: 1.00, p: { head: [144, 62], lSh: [122, 84], rSh: [166, 84], lHip: [130, 126], rHip: [158, 126], lKnee: [124, 152], rKnee: [164, 152], lAnkle: [124, 180], rAnkle: [164, 180], lElb: [118, 108], lHand: [132, 114], rElb: [170, 108], rHand: [156, 114] } },
    ],
  },

  // 13. Seated foot / toe tripod control
  seated_foot_control: {
    view: 'side',
    duration: 2800,
    defaultProp: 'bench',
    propMeta: { benchX: 96, benchW: 68, benchY: 144 },
    defaultHighlight: ['frontShin'],
    phases: {
      zh: [{ at: 0, label: '坐姿三點貼地' }, { at: 0.25, label: '足弓輕微收縮拱起' }, { at: 0.55, label: '穩定維持控制' }, { at: 0.78, label: '放鬆回復' }],
      en: [{ at: 0, label: 'Foot tripod setup' }, { at: 0.25, label: 'Activate arch & toes' }, { at: 0.55, label: 'Hold control' }, { at: 0.78, label: 'Relax smoothly' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [134, 72], sh: [130, 92], hip: [130, 136], fKnee: [182, 138], fAnkle: [186, 180], bKnee: [176, 140], bAnkle: [180, 180], fElb: [146, 116], fHand: [170, 130], bElb: [140, 116], bHand: [164, 130] } },
      { t: 0.45, p: { head: [136, 72], sh: [132, 92], hip: [130, 136], fKnee: [184, 136], fAnkle: [182, 174], bKnee: [176, 140], bAnkle: [180, 180], fElb: [148, 116], fHand: [172, 130], bElb: [140, 116], bHand: [164, 130] } },
      { t: 0.65, p: { head: [136, 72], sh: [132, 92], hip: [130, 136], fKnee: [184, 136], fAnkle: [182, 174], bKnee: [176, 140], bAnkle: [180, 180], fElb: [148, 116], fHand: [172, 130], bElb: [140, 116], bHand: [164, 130] } },
      { t: 1.00, p: { head: [134, 72], sh: [130, 92], hip: [130, 136], fKnee: [182, 138], fAnkle: [186, 180], bKnee: [176, 140], bAnkle: [180, 180], fElb: [146, 116], fHand: [170, 130], bElb: [140, 116], bHand: [164, 130] } },
    ],
    arc: 'M 178 180 Q 190 168 202 180',
  },

  // 14. Single-leg tripod balance / ball toss
  single_leg_balance: {
    view: 'front',
    duration: 2800,
    defaultProp: 'wall',
    defaultHighlight: ['lLeg'],
    phases: {
      zh: [{ at: 0, label: '支撐腳三點踩穩' }, { at: 0.22, label: '抬起對側膝蓋' }, { at: 0.5, label: '穩定骨盆平衡' }, { at: 0.78, label: '控制還原' }],
      en: [{ at: 0, label: 'Foot tripod root' }, { at: 0.22, label: 'Lift free knee' }, { at: 0.5, label: 'Hold balance' }, { at: 0.78, label: 'Reset softly' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [160, 52], lSh: [138, 74], rSh: [182, 74], lHip: [146, 118], rHip: [174, 118], lKnee: [144, 150], rKnee: [178, 150], lAnkle: [144, 180], rAnkle: [178, 180], lElb: [124, 98], lHand: [110, 114], rElb: [196, 98], rHand: [206, 114] } },
      { t: 0.42, p: { head: [154, 52], lSh: [132, 74], rSh: [176, 74], lHip: [142, 118], rHip: [170, 118], lKnee: [144, 150], rKnee: [188, 118], lAnkle: [144, 180], rAnkle: [184, 150], lElb: [114, 96], lHand: [96, 96], rElb: [194, 94], rHand: [212, 84] } },
      { t: 0.65, p: { head: [154, 52], lSh: [132, 74], rSh: [176, 74], lHip: [142, 118], rHip: [170, 118], lKnee: [144, 150], rKnee: [188, 118], lAnkle: [144, 180], rAnkle: [184, 150], lElb: [114, 96], lHand: [96, 96], rElb: [194, 94], rHand: [212, 84] } },
      { t: 1.00, p: { head: [160, 52], lSh: [138, 74], rSh: [182, 74], lHip: [146, 118], rHip: [174, 118], lKnee: [144, 150], rKnee: [178, 150], lAnkle: [144, 180], rAnkle: [178, 180], lElb: [124, 98], lHand: [110, 114], rElb: [196, 98], rHand: [206, 114] } },
    ],
  },

  // 15. Seated 90/90 hip switches / seated hip IR
  seated_90_90: {
    view: 'front',
    duration: 3200,
    defaultProp: 'mat',
    defaultHighlight: ['lLeg', 'rLeg'],
    phases: {
      zh: [{ at: 0, label: '雙膝微開坐穩' }, { at: 0.2, label: '髖關節向右轉動' }, { at: 0.5, label: '中立過渡' }, { at: 0.72, label: '髖關節向左轉動' }],
      en: [{ at: 0, label: 'Seated setup' }, { at: 0.2, label: 'Rotate right' }, { at: 0.5, label: 'Pass center' }, { at: 0.72, label: 'Rotate left' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [160, 88], lSh: [138, 108], rSh: [182, 108], lHip: [146, 154], rHip: [174, 154], lKnee: [114, 140], rKnee: [206, 140], lAnkle: [122, 174], rAnkle: [198, 174], lElb: [124, 134], lHand: [112, 168], rElb: [196, 134], rHand: [208, 168] } },
      { t: 0.26, p: { head: [164, 90], lSh: [142, 110], rSh: [186, 110], lHip: [148, 156], rHip: [176, 156], lKnee: [146, 172], rKnee: [216, 168], lAnkle: [112, 174], rAnkle: [190, 176], lElb: [126, 136], lHand: [116, 170], rElb: [198, 136], rHand: [210, 170] } },
      { t: 0.50, p: { head: [160, 88], lSh: [138, 108], rSh: [182, 108], lHip: [146, 154], rHip: [174, 154], lKnee: [114, 140], rKnee: [206, 140], lAnkle: [122, 174], rAnkle: [198, 174], lElb: [124, 134], lHand: [112, 168], rElb: [196, 134], rHand: [208, 168] } },
      { t: 0.76, p: { head: [156, 90], lSh: [134, 110], rSh: [178, 110], lHip: [144, 156], rHip: [172, 156], lKnee: [104, 168], rKnee: [174, 172], lAnkle: [130, 176], rAnkle: [208, 174], lElb: [122, 136], lHand: [110, 170], rElb: [194, 136], rHand: [204, 170] } },
      { t: 1.00, p: { head: [160, 88], lSh: [138, 108], rSh: [182, 108], lHip: [146, 154], rHip: [174, 154], lKnee: [114, 140], rKnee: [206, 140], lAnkle: [122, 174], rAnkle: [198, 174], lElb: [124, 134], lHand: [112, 168], rElb: [196, 134], rHand: [208, 168] } },
    ],
  },

  // 16. Prone bent-knee active hip internal rotation
  prone_hip_ir: {
    view: 'side',
    duration: 2800,
    defaultProp: 'mat',
    defaultHighlight: ['frontShin', 'frontThigh'],
    phases: {
      zh: [{ at: 0, label: '俯臥屈膝 90 度' }, { at: 0.22, label: '小腿緩慢外倒內旋' }, { at: 0.5, label: '無痛終點停頓' }, { at: 0.72, label: '控制回中' }],
      en: [{ at: 0, label: 'Prone 90° knees' }, { at: 0.22, label: 'Sweep shins out' }, { at: 0.5, label: 'Pain-free hold' }, { at: 0.72, label: 'Return center' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [80, 162], sh: [108, 168], hip: [166, 170], fKnee: [214, 170], fAnkle: [214, 132], bKnee: [220, 168], bAnkle: [220, 132], fElb: [88, 172], fHand: [68, 172], bElb: [94, 170], bHand: [74, 170] } },
      { t: 0.46, p: { head: [80, 162], sh: [108, 168], hip: [166, 170], fKnee: [214, 170], fAnkle: [242, 144], bKnee: [220, 168], bAnkle: [246, 146], fElb: [88, 172], fHand: [68, 172], bElb: [94, 170], bHand: [74, 170] } },
      { t: 0.60, p: { head: [80, 162], sh: [108, 168], hip: [166, 170], fKnee: [214, 170], fAnkle: [242, 144], bKnee: [220, 168], bAnkle: [246, 146], fElb: [88, 172], fHand: [68, 172], bElb: [94, 170], bHand: [74, 170] } },
      { t: 1.00, p: { head: [80, 162], sh: [108, 168], hip: [166, 170], fKnee: [214, 170], fAnkle: [214, 132], bKnee: [220, 168], bAnkle: [220, 132], fElb: [88, 172], fHand: [68, 172], bElb: [94, 170], bHand: [74, 170] } },
    ],
    arc: 'M 214 132 Q 232 134 242 144',
  },

  // 17. Bench supported single-arm dumbbell row (approved reference)
  bench_row: {
    view: 'side',
    duration: 2400,
    defaultProp: 'rowBench',
    defaultHighlight: ['torso', 'frontArm'],
    phases: {
      zh: [{ at: 0, label: '肩胛下放伸展' }, { at: 0.2, label: '手肘往髖後拉' }, { at: 0.48, label: '頂點夾背停頓' }, { at: 0.68, label: '控制慢放' }],
      en: [{ at: 0, label: 'Reach & stabilize' }, { at: 0.2, label: 'Row to hip' }, { at: 0.48, label: 'Squeeze back' }, { at: 0.68, label: 'Controlled lower' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [232, 100], sh: [208, 108], hip: [146, 116], fKnee: [134, 150], fAnkle: [128, 180], bKnee: [190, 140], bAnkle: [160, 142], fElb: [206, 138], fHand: [206, 166], bElb: [222, 126], bHand: [230, 142] } },
      { t: 0.45, p: { head: [232, 100], sh: [208, 108], hip: [146, 116], fKnee: [134, 150], fAnkle: [128, 180], bKnee: [190, 140], bAnkle: [160, 142], fElb: [174, 94], fHand: [174, 126], bElb: [222, 126], bHand: [230, 142] } },
      { t: 0.58, p: { head: [232, 100], sh: [208, 108], hip: [146, 116], fKnee: [134, 150], fAnkle: [128, 180], bKnee: [190, 140], bAnkle: [160, 142], fElb: [174, 94], fHand: [174, 126], bElb: [222, 126], bHand: [230, 142] } },
      { t: 1.00, p: { head: [232, 100], sh: [208, 108], hip: [146, 116], fKnee: [134, 150], fAnkle: [128, 180], bKnee: [190, 140], bAnkle: [160, 142], fElb: [206, 138], fHand: [206, 166], bElb: [222, 126], bHand: [230, 142] } },
    ],
    arc: 'M 206 164 Q 190 148 175 126',
  },

  // 18. Standing cable / band row & face pull
  standing_cable_row: {
    view: 'side',
    duration: 2400,
    defaultProp: 'cable',
    propMeta: { anchorY: 94 },
    defaultHighlight: ['frontArm', 'torso'],
    phases: {
      zh: [{ at: 0, label: '分腿站穩前伸' }, { at: 0.22, label: '肩胛後收拉回' }, { at: 0.5, label: '頂點夾背穩定' }, { at: 0.7, label: '慢放回位' }],
      en: [{ at: 0, label: 'Tall split stance' }, { at: 0.22, label: 'Pull elbow back' }, { at: 0.5, label: 'Squeeze scapula' }, { at: 0.7, label: 'Slow return' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [192, 54], sh: [196, 74], hip: [202, 116], fKnee: [184, 148], fAnkle: [174, 180], bKnee: [218, 148], bAnkle: [230, 180], fElb: [164, 86], fHand: [134, 94], bElb: [202, 102], bHand: [200, 124] } },
      { t: 0.45, p: { head: [196, 54], sh: [202, 74], hip: [204, 116], fKnee: [184, 148], fAnkle: [174, 180], bKnee: [218, 148], bAnkle: [230, 180], fElb: [230, 96], fHand: [198, 96], bElb: [208, 102], bHand: [206, 124] } },
      { t: 0.58, p: { head: [196, 54], sh: [202, 74], hip: [204, 116], fKnee: [184, 148], fAnkle: [174, 180], bKnee: [218, 148], bAnkle: [230, 180], fElb: [230, 96], fHand: [198, 96], bElb: [208, 102], bHand: [206, 124] } },
      { t: 1.00, p: { head: [192, 54], sh: [196, 74], hip: [202, 116], fKnee: [184, 148], fAnkle: [174, 180], bKnee: [218, 148], bAnkle: [230, 180], fElb: [164, 86], fHand: [134, 94], bElb: [202, 102], bHand: [200, 124] } },
    ],
    arc: 'M 136 94 L 198 96',
  },

  // 19. Standing split-stance cable chest press / serratus reach / rotation press
  standing_cable_press: {
    view: 'side',
    duration: 2400,
    defaultProp: 'cable',
    propMeta: { anchorY: 94 },
    defaultHighlight: ['frontArm', 'torso'],
    phases: {
      zh: [{ at: 0, label: '分腿核心收緊' }, { at: 0.22, label: '水平向前推出' }, { at: 0.5, label: '前伸鎖定不聳肩' }, { at: 0.7, label: '控制收回胸側' }],
      en: [{ at: 0, label: 'Split stance brace' }, { at: 0.22, label: 'Press forward' }, { at: 0.5, label: 'Reach & lock' }, { at: 0.7, label: 'Return controlled' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [158, 54], sh: [152, 74], hip: [148, 116], fKnee: [174, 148], fAnkle: [186, 180], bKnee: [128, 148], bAnkle: [112, 180], fElb: [126, 94], fHand: [156, 92], bElb: [148, 102], bHand: [152, 124] } },
      { t: 0.46, p: { head: [162, 54], sh: [158, 74], hip: [150, 116], fKnee: [176, 148], fAnkle: [186, 180], bKnee: [128, 148], bAnkle: [112, 180], fElb: [190, 86], fHand: [222, 86], bElb: [148, 102], bHand: [152, 124] } },
      { t: 0.58, p: { head: [162, 54], sh: [158, 74], hip: [150, 116], fKnee: [176, 148], fAnkle: [186, 180], bKnee: [128, 148], bAnkle: [112, 180], fElb: [190, 86], fHand: [222, 86], bElb: [148, 102], bHand: [152, 124] } },
      { t: 1.00, p: { head: [158, 54], sh: [152, 74], hip: [148, 116], fKnee: [174, 148], fAnkle: [186, 180], bKnee: [128, 148], bAnkle: [112, 180], fElb: [126, 94], fHand: [156, 92], bElb: [148, 102], bHand: [152, 124] } },
    ],
    arc: 'M 156 92 L 222 86',
  },

  // 20. Push-up (floor / incline)
  push_up: {
    view: 'side',
    duration: 2600,
    defaultProp: 'mat',
    defaultHighlight: ['frontArm', 'torso'],
    phases: {
      zh: [{ at: 0, label: '高棒式全身一直線' }, { at: 0.2, label: '手肘微夾慢下放' }, { at: 0.48, label: '胸口近墊控制' }, { at: 0.68, label: '推地回到頂點' }],
      en: [{ at: 0, label: 'High plank' }, { at: 0.2, label: 'Lower chest' }, { at: 0.48, label: 'Bottom control' }, { at: 0.68, label: 'Press back up' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [234, 104], sh: [212, 116], hip: [156, 136], fKnee: [114, 154], fAnkle: [74, 174], bKnee: [118, 156], bAnkle: [78, 174], fElb: [212, 146], fHand: [212, 176], bElb: [218, 146], bHand: [218, 176] } },
      { t: 0.46, p: { head: [238, 142], sh: [214, 152], hip: [156, 160], fKnee: [114, 168], fAnkle: [74, 174], bKnee: [118, 170], bAnkle: [78, 174], fElb: [192, 144], fHand: [212, 176], bElb: [198, 146], bHand: [218, 176] } },
      { t: 0.58, p: { head: [238, 142], sh: [214, 152], hip: [156, 160], fKnee: [114, 168], fAnkle: [74, 174], bKnee: [118, 170], bAnkle: [78, 174], fElb: [192, 144], fHand: [212, 176], bElb: [198, 146], bHand: [218, 176] } },
      { t: 1.00, p: { head: [234, 104], sh: [212, 116], hip: [156, 136], fKnee: [114, 154], fAnkle: [74, 174], bKnee: [118, 156], bAnkle: [78, 174], fElb: [212, 146], fHand: [212, 176], bElb: [218, 146], bHand: [218, 176] } },
    ],
    arc: 'M 212 116 L 214 152',
  },

  // 21. Plank dumbbell row
  plank_row: {
    view: 'side',
    duration: 2800,
    defaultProp: 'dumbbell',
    propMeta: { hands: 'both' },
    defaultHighlight: ['torso', 'frontArm'],
    phases: {
      zh: [{ at: 0, label: '高棒式雙手撐啞鈴' }, { at: 0.22, label: '抗旋轉單手划起' }, { at: 0.5, label: '骨盆水平不晃動' }, { at: 0.7, label: '輕放回地' }],
      en: [{ at: 0, label: 'High plank on bells' }, { at: 0.22, label: 'Row one dumbbell' }, { at: 0.5, label: 'Keep hips square' }, { at: 0.7, label: 'Set down softly' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [234, 106], sh: [212, 118], hip: [156, 138], fKnee: [114, 156], fAnkle: [74, 178], bKnee: [118, 158], bAnkle: [80, 178], fElb: [212, 148], fHand: [212, 178], bElb: [218, 148], bHand: [218, 178] } },
      { t: 0.45, p: { head: [234, 106], sh: [212, 118], hip: [156, 138], fKnee: [114, 156], fAnkle: [74, 178], bKnee: [118, 158], bAnkle: [80, 178], fElb: [178, 106], fHand: [184, 136], bElb: [218, 148], bHand: [218, 178] } },
      { t: 0.58, p: { head: [234, 106], sh: [212, 118], hip: [156, 138], fKnee: [114, 156], fAnkle: [74, 178], bKnee: [118, 158], bAnkle: [80, 178], fElb: [178, 106], fHand: [184, 136], bElb: [218, 148], bHand: [218, 178] } },
      { t: 1.00, p: { head: [234, 106], sh: [212, 118], hip: [156, 138], fKnee: [114, 156], fAnkle: [74, 178], bKnee: [118, 158], bAnkle: [80, 178], fElb: [212, 148], fHand: [212, 178], bElb: [218, 148], bHand: [218, 178] } },
    ],
    arc: 'M 212 176 Q 196 156 184 136',
  },

  // 22. Dumbbell bench press
  bench_press: {
    view: 'side',
    duration: 2600,
    defaultProp: 'bench',
    propMeta: { benchX: 68, benchW: 132, benchY: 146, hands: 'both' },
    defaultHighlight: ['frontArm', 'torso'],
    phases: {
      zh: [{ at: 0, label: '仰躺平凳穩定肩胛' }, { at: 0.2, label: '控制下放至胸側' }, { at: 0.48, label: '底部微停不彈震' }, { at: 0.68, label: '穩定向上推起' }],
      en: [{ at: 0, label: 'Set shoulder blades' }, { at: 0.2, label: 'Lower to chest' }, { at: 0.48, label: 'Controlled pause' }, { at: 0.68, label: 'Press straight up' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [84, 134], sh: [112, 138], hip: [170, 138], fKnee: [212, 142], fAnkle: [218, 180], bKnee: [218, 144], bAnkle: [224, 180], fElb: [114, 108], fHand: [114, 80], bElb: [120, 110], bHand: [120, 82] } },
      { t: 0.45, p: { head: [84, 134], sh: [112, 138], hip: [170, 138], fKnee: [212, 142], fAnkle: [218, 180], bKnee: [218, 144], bAnkle: [224, 180], fElb: [122, 152], fHand: [116, 122], bElb: [128, 154], bHand: [122, 124] } },
      { t: 0.58, p: { head: [84, 134], sh: [112, 138], hip: [170, 138], fKnee: [212, 142], fAnkle: [218, 180], bKnee: [218, 144], bAnkle: [224, 180], fElb: [122, 152], fHand: [116, 122], bElb: [128, 154], bHand: [122, 124] } },
      { t: 1.00, p: { head: [84, 134], sh: [112, 138], hip: [170, 138], fKnee: [212, 142], fAnkle: [218, 180], bKnee: [218, 144], bAnkle: [224, 180], fElb: [114, 108], fHand: [114, 80], bElb: [120, 110], bHand: [120, 82] } },
    ],
    arc: 'M 114 80 L 116 122',
  },

  // 23. Dumbbell floor press
  floor_press: {
    view: 'side',
    duration: 2600,
    defaultProp: 'dumbbell',
    propMeta: { hands: 'both', showMat: true },
    defaultHighlight: ['frontArm', 'torso'],
    phases: {
      zh: [{ at: 0, label: '仰躺屈膝上臂貼地' }, { at: 0.22, label: '向上穩定推舉' }, { at: 0.5, label: '頂點控制' }, { at: 0.72, label: '慢放至上臂輕觸墊' }],
      en: [{ at: 0, label: 'Triceps on mat' }, { at: 0.22, label: 'Press overhead' }, { at: 0.5, label: 'Top control' }, { at: 0.72, label: 'Lower to floor' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [76, 162], sh: [104, 168], hip: [162, 168], fKnee: [194, 136], fAnkle: [214, 174], bKnee: [200, 138], bAnkle: [220, 174], fElb: [116, 172], fHand: [114, 142], bElb: [122, 172], bHand: [120, 144] } },
      { t: 0.45, p: { head: [76, 162], sh: [104, 168], hip: [162, 168], fKnee: [194, 136], fAnkle: [214, 174], bKnee: [200, 138], bAnkle: [220, 174], fElb: [106, 138], fHand: [106, 110], bElb: [112, 140], bHand: [112, 112] } },
      { t: 0.58, p: { head: [76, 162], sh: [104, 168], hip: [162, 168], fKnee: [194, 136], fAnkle: [214, 174], bKnee: [200, 138], bAnkle: [220, 174], fElb: [106, 138], fHand: [106, 110], bElb: [112, 140], bHand: [112, 112] } },
      { t: 1.00, p: { head: [76, 162], sh: [104, 168], hip: [162, 168], fKnee: [194, 136], fAnkle: [214, 174], bKnee: [200, 138], bAnkle: [220, 174], fElb: [116, 172], fHand: [114, 142], bElb: [122, 172], bHand: [120, 144] } },
    ],
    arc: 'M 114 142 L 106 110',
  },

  // 24. Cable lat pulldown (bilateral / single-arm)
  cable_pulldown: {
    view: 'front',
    duration: 2600,
    defaultProp: 'cable',
    propMeta: { anchorX: 160, anchorY: 22, cableMode: 'overhead' },
    defaultHighlight: ['lArm', 'rArm'],
    phases: {
      zh: [{ at: 0, label: '過頭伸展不聳肩' }, { at: 0.22, label: '肩胛下沉手肘下拉' }, { at: 0.5, label: '拉至胸前微停' }, { at: 0.72, label: '控制還原' }],
      en: [{ at: 0, label: 'Overhead reach' }, { at: 0.22, label: 'Pull elbows down' }, { at: 0.5, label: 'Hold at chest' }, { at: 0.72, label: 'Controlled return' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [160, 74], lSh: [138, 96], rSh: [182, 96], lHip: [148, 136], rHip: [172, 136], lKnee: [134, 152], rKnee: [186, 152], lAnkle: [134, 180], rAnkle: [186, 180], lElb: [122, 68], lHand: [118, 40], rElb: [198, 68], rHand: [202, 40] } },
      { t: 0.45, p: { head: [160, 76], lSh: [138, 98], rSh: [182, 98], lHip: [148, 136], rHip: [172, 136], lKnee: [134, 152], rKnee: [186, 152], lAnkle: [134, 180], rAnkle: [186, 180], lElb: [120, 122], lHand: [126, 94], rElb: [200, 122], rHand: [194, 94] } },
      { t: 0.58, p: { head: [160, 76], lSh: [138, 98], rSh: [182, 98], lHip: [148, 136], rHip: [172, 136], lKnee: [134, 152], rKnee: [186, 152], lAnkle: [134, 180], rAnkle: [186, 180], lElb: [120, 122], lHand: [126, 94], rElb: [200, 122], rHand: [194, 94] } },
      { t: 1.00, p: { head: [160, 74], lSh: [138, 96], rSh: [182, 96], lHip: [148, 136], rHip: [172, 136], lKnee: [134, 152], rKnee: [186, 152], lAnkle: [134, 180], rAnkle: [186, 180], lElb: [122, 68], lHand: [118, 40], rElb: [198, 68], rHand: [202, 40] } },
    ],
  },

  // 25. Pull-up / band-assisted pull-up
  pull_up: {
    view: 'front',
    duration: 2800,
    defaultProp: 'bar',
    propMeta: { barY: 28 },
    defaultHighlight: ['lArm', 'rArm'],
    phases: {
      zh: [{ at: 0, label: '主動懸吊肩胛下壓' }, { at: 0.22, label: '背闊發力向上拉' }, { at: 0.48, label: '胸口靠近橫桿' }, { at: 0.7, label: '控制慢放到底' }],
      en: [{ at: 0, label: 'Active hang' }, { at: 0.22, label: 'Pull chest up' }, { at: 0.48, label: 'Top hold' }, { at: 0.7, label: 'Slow lower' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [160, 68], lSh: [138, 86], rSh: [182, 86], lHip: [148, 128], rHip: [172, 128], lKnee: [148, 156], rKnee: [172, 156], lAnkle: [152, 178], rAnkle: [168, 178], lElb: [128, 56], lHand: [124, 28], rElb: [192, 56], rHand: [196, 28] } },
      { t: 0.46, p: { head: [160, 26], lSh: [138, 46], rSh: [182, 46], lHip: [148, 88], rHip: [172, 88], lKnee: [148, 118], rKnee: [172, 118], lAnkle: [152, 146], rAnkle: [168, 146], lElb: [118, 62], lHand: [124, 28], rElb: [202, 62], rHand: [196, 28] } },
      { t: 0.58, p: { head: [160, 26], lSh: [138, 46], rSh: [182, 46], lHip: [148, 88], rHip: [172, 88], lKnee: [148, 118], rKnee: [172, 118], lAnkle: [152, 146], rAnkle: [168, 146], lElb: [118, 62], lHand: [124, 28], rElb: [202, 62], rHand: [196, 28] } },
      { t: 1.00, p: { head: [160, 68], lSh: [138, 86], rSh: [182, 86], lHip: [148, 128], rHip: [172, 128], lKnee: [148, 156], rKnee: [172, 156], lAnkle: [152, 178], rAnkle: [168, 178], lElb: [128, 56], lHand: [124, 28], rElb: [192, 56], rHand: [196, 28] } },
    ],
  },

  // 26. Inverted bodyweight row
  inverted_row: {
    view: 'side',
    duration: 2600,
    defaultProp: 'bar',
    propMeta: { barY: 100 },
    defaultHighlight: ['frontArm', 'torso'],
    phases: {
      zh: [{ at: 0, label: '身體平直懸吊' }, { at: 0.22, label: '胸口拉向橫桿' }, { at: 0.5, label: '頂點夾背停頓' }, { at: 0.72, label: '控制慢放' }],
      en: [{ at: 0, label: 'Straight body hang' }, { at: 0.22, label: 'Pull chest to bar' }, { at: 0.5, label: 'Squeeze top' }, { at: 0.72, label: 'Lower smoothly' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [98, 140], sh: [120, 148], hip: [172, 158], fKnee: [212, 168], fAnkle: [250, 178], bKnee: [216, 170], bAnkle: [254, 178], fElb: [120, 124], fHand: [120, 100], bElb: [126, 124], bHand: [126, 100] } },
      { t: 0.46, p: { head: [92, 104], sh: [116, 114], hip: [168, 138], fKnee: [210, 158], fAnkle: [250, 178], bKnee: [214, 160], bAnkle: [254, 178], fElb: [114, 134], fHand: [120, 100], bElb: [120, 136], bHand: [126, 100] } },
      { t: 0.58, p: { head: [92, 104], sh: [116, 114], hip: [168, 138], fKnee: [210, 158], fAnkle: [250, 178], bKnee: [214, 160], bAnkle: [254, 178], fElb: [114, 134], fHand: [120, 100], bElb: [120, 136], bHand: [126, 100] } },
      { t: 1.00, p: { head: [98, 140], sh: [120, 148], hip: [172, 158], fKnee: [212, 168], fAnkle: [250, 178], bKnee: [216, 170], bAnkle: [254, 178], fElb: [120, 124], fHand: [120, 100], bElb: [126, 124], bHand: [126, 100] } },
    ],
    arc: 'M 120 148 L 116 114',
  },

  // 27. Band shoulder external rotation (approved reference)
  band_ext_rot: {
    view: 'front',
    duration: 2400,
    defaultProp: 'band',
    propMeta: { anchorX: 46, anchorY: 108 },
    defaultHighlight: ['rArm'],
    phases: {
      zh: [{ at: 0, label: '夾肘 90 度準備' }, { at: 0.2, label: '平穩向外旋轉' }, { at: 0.5, label: '終點控制' }, { at: 0.7, label: '慢放抗阻' }],
      en: [{ at: 0, label: 'Elbow tucked 90°' }, { at: 0.2, label: 'Rotate outward' }, { at: 0.5, label: 'End-range hold' }, { at: 0.7, label: 'Slow eccentric' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [172, 50], lSh: [150, 74], rSh: [194, 74], lHip: [158, 120], rHip: [186, 120], lKnee: [156, 152], rKnee: [188, 152], lAnkle: [154, 180], rAnkle: [190, 180], lElb: [142, 106], lHand: [144, 132], rElb: [198, 108], rHand: [168, 110] } },
      { t: 0.45, p: { head: [172, 50], lSh: [150, 74], rSh: [194, 74], lHip: [158, 120], rHip: [186, 120], lKnee: [156, 152], rKnee: [188, 152], lAnkle: [154, 180], rAnkle: [190, 180], lElb: [142, 106], lHand: [144, 132], rElb: [198, 108], rHand: [230, 104] } },
      { t: 0.58, p: { head: [172, 50], lSh: [150, 74], rSh: [194, 74], lHip: [158, 120], rHip: [186, 120], lKnee: [156, 152], rKnee: [188, 152], lAnkle: [154, 180], rAnkle: [190, 180], lElb: [142, 106], lHand: [144, 132], rElb: [198, 108], rHand: [230, 104] } },
      { t: 1.00, p: { head: [172, 50], lSh: [150, 74], rSh: [194, 74], lHip: [158, 120], rHip: [186, 120], lKnee: [156, 152], rKnee: [188, 152], lAnkle: [154, 180], rAnkle: [190, 180], lElb: [142, 106], lHand: [144, 132], rElb: [198, 108], rHand: [168, 110] } },
    ],
    arc: 'M 170 118 Q 200 124 228 112',
  },

  // 28. Wall angel (approved reference) & doorway chest stretch
  wall_angel: {
    view: 'front',
    duration: 3000,
    defaultProp: 'wall',
    defaultHighlight: ['lArm', 'rArm'],
    phases: {
      zh: [{ at: 0, label: 'W 字貼牆預備' }, { at: 0.22, label: '沿牆平滑上舉' }, { at: 0.5, label: 'Y 字伸展控制' }, { at: 0.7, label: '肩胛下沉收回' }],
      en: [{ at: 0, label: 'W-position on wall' }, { at: 0.22, label: 'Slide upward' }, { at: 0.5, label: 'Y-shape stretch' }, { at: 0.7, label: 'Glide back down' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [160, 56], lSh: [138, 78], rSh: [182, 78], lHip: [148, 122], rHip: [172, 122], lKnee: [144, 152], rKnee: [176, 152], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [114, 98], lHand: [110, 70], rElb: [206, 98], rHand: [210, 70] } },
      { t: 0.46, p: { head: [160, 56], lSh: [138, 78], rSh: [182, 78], lHip: [148, 122], rHip: [172, 122], lKnee: [144, 152], rKnee: [176, 152], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [122, 58], lHand: [112, 32], rElb: [198, 58], rHand: [208, 32] } },
      { t: 0.60, p: { head: [160, 56], lSh: [138, 78], rSh: [182, 78], lHip: [148, 122], rHip: [172, 122], lKnee: [144, 152], rKnee: [176, 152], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [122, 58], lHand: [112, 32], rElb: [198, 58], rHand: [208, 32] } },
      { t: 1.00, p: { head: [160, 56], lSh: [138, 78], rSh: [182, 78], lHip: [148, 122], rHip: [172, 122], lKnee: [144, 152], rKnee: [176, 152], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [114, 98], lHand: [110, 70], rElb: [206, 98], rHand: [210, 70] } },
    ],
  },

  // 29. Wall push / serratus forearm wall slide
  wall_push: {
    view: 'side',
    duration: 2600,
    defaultProp: 'wall',
    defaultHighlight: ['frontArm', 'torso'],
    phases: {
      zh: [{ at: 0, label: '面對牆面站穩' }, { at: 0.22, label: '前鋸發力推牆上滑' }, { at: 0.5, label: '頂點肩胛前伸' }, { at: 0.72, label: '慢放回位' }],
      en: [{ at: 0, label: 'Face wall setup' }, { at: 0.22, label: 'Protract & slide up' }, { at: 0.5, label: 'Top scapular reach' }, { at: 0.72, label: 'Return with control' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [190, 56], sh: [184, 76], hip: [172, 118], fKnee: [164, 150], fAnkle: [158, 180], bKnee: [156, 150], bAnkle: [148, 180], fElb: [222, 92], fHand: [246, 78], bElb: [216, 94], bHand: [244, 80] } },
      { t: 0.46, p: { head: [184, 54], sh: [178, 74], hip: [172, 118], fKnee: [164, 150], fAnkle: [158, 180], bKnee: [156, 150], bAnkle: [148, 180], fElb: [220, 68], fHand: [246, 46], bElb: [214, 70], bHand: [244, 48] } },
      { t: 0.60, p: { head: [184, 54], sh: [178, 74], hip: [172, 118], fKnee: [164, 150], fAnkle: [158, 180], bKnee: [156, 150], bAnkle: [148, 180], fElb: [220, 68], fHand: [246, 46], bElb: [214, 70], bHand: [244, 48] } },
      { t: 1.00, p: { head: [190, 56], sh: [184, 76], hip: [172, 118], fKnee: [164, 150], fAnkle: [158, 180], bKnee: [156, 150], bAnkle: [148, 180], fElb: [222, 92], fHand: [246, 78], bElb: [216, 94], bHand: [244, 80] } },
    ],
    arc: 'M 240 80 L 240 46',
  },

  // 30. Standing dumbbell overhead press
  overhead_press: {
    view: 'front',
    duration: 2500,
    defaultProp: 'dumbbell',
    propMeta: { hands: 'both' },
    defaultHighlight: ['lArm', 'rArm'],
    phases: {
      zh: [{ at: 0, label: '啞鈴肩側預備' }, { at: 0.2, label: '核心鎖緊向上推' }, { at: 0.48, label: '過頭伸直不聳肩' }, { at: 0.7, label: '控制慢放回肩' }],
      en: [{ at: 0, label: 'Rack at shoulders' }, { at: 0.2, label: 'Press overhead' }, { at: 0.48, label: 'Top lockout' }, { at: 0.7, label: 'Controlled lower' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [160, 56], lSh: [138, 78], rSh: [182, 78], lHip: [148, 122], rHip: [172, 122], lKnee: [146, 152], rKnee: [174, 152], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [118, 96], lHand: [122, 70], rElb: [202, 96], rHand: [198, 70] } },
      { t: 0.46, p: { head: [160, 56], lSh: [138, 78], rSh: [182, 78], lHip: [148, 122], rHip: [172, 122], lKnee: [146, 152], rKnee: [174, 152], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [130, 52], lHand: [130, 26], rElb: [190, 52], rHand: [190, 26] } },
      { t: 0.58, p: { head: [160, 56], lSh: [138, 78], rSh: [182, 78], lHip: [148, 122], rHip: [172, 122], lKnee: [146, 152], rKnee: [174, 152], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [130, 52], lHand: [130, 26], rElb: [190, 52], rHand: [190, 26] } },
      { t: 1.00, p: { head: [160, 56], lSh: [138, 78], rSh: [182, 78], lHip: [148, 122], rHip: [172, 122], lKnee: [146, 152], rKnee: [174, 152], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [118, 96], lHand: [122, 70], rElb: [202, 96], rHand: [198, 70] } },
    ],
  },

  // 31. Lateral raise / scapular-plane arm raise
  lateral_raise: {
    view: 'front',
    duration: 2600,
    defaultProp: 'dumbbell',
    propMeta: { hands: 'both' },
    defaultHighlight: ['lArm', 'rArm'],
    phases: {
      zh: [{ at: 0, label: '身體直立雙臂垂放' }, { at: 0.22, label: '向側上方平舉' }, { at: 0.48, label: '與肩同高停頓' }, { at: 0.7, label: '緩慢離心下放' }],
      en: [{ at: 0, label: 'Arms at sides' }, { at: 0.22, label: 'Raise laterally' }, { at: 0.48, label: 'Shoulder height' }, { at: 0.7, label: 'Slow lower' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [160, 52], lSh: [138, 74], rSh: [182, 74], lHip: [148, 118], rHip: [172, 118], lKnee: [146, 150], rKnee: [174, 150], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [130, 102], lHand: [128, 128], rElb: [190, 102], rHand: [192, 128] } },
      { t: 0.46, p: { head: [160, 52], lSh: [138, 74], rSh: [182, 74], lHip: [148, 118], rHip: [172, 118], lKnee: [146, 150], rKnee: [174, 150], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [110, 74], lHand: [84, 72], rElb: [210, 74], rHand: [236, 72] } },
      { t: 0.58, p: { head: [160, 52], lSh: [138, 74], rSh: [182, 74], lHip: [148, 118], rHip: [172, 118], lKnee: [146, 150], rKnee: [174, 150], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [110, 74], lHand: [84, 72], rElb: [210, 74], rHand: [236, 72] } },
      { t: 1.00, p: { head: [160, 52], lSh: [138, 74], rSh: [182, 74], lHip: [148, 118], rHip: [172, 118], lKnee: [146, 150], rKnee: [174, 150], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [130, 102], lHand: [128, 128], rElb: [190, 102], rHand: [192, 128] } },
    ],
    arc: 'M 194 126 Q 226 106 236 74',
  },

  // 32. Dumbbell biceps curl
  biceps_curl: {
    view: 'side',
    duration: 2400,
    defaultProp: 'dumbbell',
    propMeta: { hands: 'both' },
    defaultHighlight: ['frontArm'],
    phases: {
      zh: [{ at: 0, label: '手肘穩貼體側' }, { at: 0.22, label: '屈肘上捲啞鈴' }, { at: 0.48, label: '頂點收縮不甩腰' }, { at: 0.7, label: '控制慢放伸直' }],
      en: [{ at: 0, label: 'Elbows tucked' }, { at: 0.22, label: 'Curl smoothly' }, { at: 0.48, label: 'Peak squeeze' }, { at: 0.7, label: 'Slow eccentric' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [164, 52], sh: [160, 72], hip: [158, 114], fKnee: [162, 148], fAnkle: [160, 180], bKnee: [156, 148], bAnkle: [154, 180], fElb: [162, 100], fHand: [166, 128], bElb: [154, 100], bHand: [158, 128] } },
      { t: 0.46, p: { head: [164, 52], sh: [160, 72], hip: [158, 114], fKnee: [162, 148], fAnkle: [160, 180], bKnee: [156, 148], bAnkle: [154, 180], fElb: [164, 100], fHand: [182, 78], bElb: [156, 100], bHand: [174, 78] } },
      { t: 0.58, p: { head: [164, 52], sh: [160, 72], hip: [158, 114], fKnee: [162, 148], fAnkle: [160, 180], bKnee: [156, 148], bAnkle: [154, 180], fElb: [164, 100], fHand: [182, 78], bElb: [156, 100], bHand: [174, 78] } },
      { t: 1.00, p: { head: [164, 52], sh: [160, 72], hip: [158, 114], fKnee: [162, 148], fAnkle: [160, 180], bKnee: [156, 148], bAnkle: [154, 180], fElb: [162, 100], fHand: [166, 128], bElb: [154, 100], bHand: [158, 128] } },
    ],
    arc: 'M 166 128 Q 186 106 182 78',
  },

  // 33. Cable triceps pushdown
  triceps_pushdown: {
    view: 'side',
    duration: 2400,
    defaultProp: 'cable',
    propMeta: { anchorY: 32 },
    defaultHighlight: ['frontArm'],
    phases: {
      zh: [{ at: 0, label: '手肘夾緊體側' }, { at: 0.22, label: '前臂向下壓直' }, { at: 0.5, label: '底部鎖定三頭肌' }, { at: 0.72, label: '控制慢回 90 度' }],
      en: [{ at: 0, label: 'Pin elbows' }, { at: 0.22, label: 'Extend downward' }, { at: 0.5, label: 'Lock out triceps' }, { at: 0.72, label: 'Return to 90°' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [184, 54], sh: [188, 74], hip: [194, 116], fKnee: [184, 148], fAnkle: [180, 180], bKnee: [198, 148], bAnkle: [204, 180], fElb: [184, 102], fHand: [158, 92], bElb: [190, 102], bHand: [164, 92] } },
      { t: 0.46, p: { head: [184, 54], sh: [188, 74], hip: [194, 116], fKnee: [184, 148], fAnkle: [180, 180], bKnee: [198, 148], bAnkle: [204, 180], fElb: [184, 102], fHand: [176, 130], bElb: [190, 102], bHand: [182, 130] } },
      { t: 0.58, p: { head: [184, 54], sh: [188, 74], hip: [194, 116], fKnee: [184, 148], fAnkle: [180, 180], bKnee: [198, 148], bAnkle: [204, 180], fElb: [184, 102], fHand: [176, 130], bElb: [190, 102], bHand: [182, 130] } },
      { t: 1.00, p: { head: [184, 54], sh: [188, 74], hip: [194, 116], fKnee: [184, 148], fAnkle: [180, 180], bKnee: [198, 148], bAnkle: [204, 180], fElb: [184, 102], fHand: [158, 92], bElb: [190, 102], bHand: [164, 92] } },
    ],
    arc: 'M 158 92 Q 160 116 176 130',
  },

  // 34. Dumbbell overhead triceps extension
  overhead_triceps: {
    view: 'side',
    duration: 2500,
    defaultProp: 'dumbbell',
    propMeta: { hands: 'front' },
    defaultHighlight: ['frontArm'],
    phases: {
      zh: [{ at: 0, label: '上臂貼耳高舉固定' }, { at: 0.22, label: '屈肘緩慢下放腦後' }, { at: 0.5, label: '底部伸展控制' }, { at: 0.72, label: '三頭發力伸直' }],
      en: [{ at: 0, label: 'Arms overhead' }, { at: 0.22, label: 'Lower behind head' }, { at: 0.5, label: 'Bottom stretch' }, { at: 0.72, label: 'Extend tall' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [166, 62], sh: [160, 82], hip: [158, 122], fKnee: [162, 152], fAnkle: [160, 180], bKnee: [156, 152], bAnkle: [154, 180], fElb: [158, 54], fHand: [158, 28], bElb: [154, 56], bHand: [154, 30] } },
      { t: 0.46, p: { head: [166, 62], sh: [160, 82], hip: [158, 122], fKnee: [162, 152], fAnkle: [160, 180], bKnee: [156, 152], bAnkle: [154, 180], fElb: [156, 54], fHand: [138, 72], bElb: [152, 56], bHand: [134, 74] } },
      { t: 0.58, p: { head: [166, 62], sh: [160, 82], hip: [158, 122], fKnee: [162, 152], fAnkle: [160, 180], bKnee: [156, 152], bAnkle: [154, 180], fElb: [156, 54], fHand: [138, 72], bElb: [152, 56], bHand: [134, 74] } },
      { t: 1.00, p: { head: [166, 62], sh: [160, 82], hip: [158, 122], fKnee: [162, 152], fAnkle: [160, 180], bKnee: [156, 152], bAnkle: [154, 180], fElb: [158, 54], fHand: [158, 28], bElb: [154, 56], bHand: [154, 30] } },
    ],
    arc: 'M 158 28 Q 140 42 138 72',
  },

  // 35. Prone YTWL / scapular control
  prone_ytwl: {
    view: 'side',
    duration: 2800,
    defaultProp: 'mat',
    defaultHighlight: ['frontArm', 'torso'],
    phases: {
      zh: [{ at: 0, label: '俯臥收腹下巴微收' }, { at: 0.22, label: '肩胛下沉抬臂成 Y/T' }, { at: 0.5, label: '頂點夾背停頓' }, { at: 0.72, label: '慢放回墊' }],
      en: [{ at: 0, label: 'Prone brace' }, { at: 0.22, label: 'Lift arms to Y/T' }, { at: 0.5, label: 'Scapular squeeze' }, { at: 0.72, label: 'Lower softly' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [216, 162], sh: [188, 168], hip: [134, 170], fKnee: [96, 172], fAnkle: [58, 174], bKnee: [92, 170], bAnkle: [54, 172], fElb: [216, 172], fHand: [244, 172], bElb: [220, 170], bHand: [248, 170] } },
      { t: 0.46, p: { head: [218, 152], sh: [188, 160], hip: [134, 170], fKnee: [96, 172], fAnkle: [58, 174], bKnee: [92, 170], bAnkle: [54, 172], fElb: [212, 144], fHand: [240, 134], bElb: [216, 146], bHand: [244, 138] } },
      { t: 0.60, p: { head: [218, 152], sh: [188, 160], hip: [134, 170], fKnee: [96, 172], fAnkle: [58, 174], bKnee: [92, 170], bAnkle: [54, 172], fElb: [212, 144], fHand: [240, 134], bElb: [216, 146], bHand: [244, 138] } },
      { t: 1.00, p: { head: [216, 162], sh: [188, 168], hip: [134, 170], fKnee: [96, 172], fAnkle: [58, 174], bKnee: [92, 170], bAnkle: [54, 172], fElb: [216, 172], fHand: [244, 172], bElb: [220, 170], bHand: [248, 170] } },
    ],
    arc: 'M 244 172 Q 248 152 240 134',
  },

  // 36. Wrist / forearm control & stretch
  wrist_control: {
    view: 'side',
    duration: 2400,
    defaultProp: 'band',
    propMeta: { anchorX: 46, anchorY: 160 },
    defaultHighlight: ['frontArm'],
    phases: {
      zh: [{ at: 0, label: '前臂穩定固定' }, { at: 0.25, label: '手腕平穩上勾／旋轉' }, { at: 0.55, label: '終點控制' }, { at: 0.78, label: '慢放回位' }],
      en: [{ at: 0, label: 'Steady forearm' }, { at: 0.25, label: 'Controlled wrist motion' }, { at: 0.55, label: 'End-range control' }, { at: 0.78, label: 'Slow return' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [144, 54], sh: [140, 74], hip: [138, 116], fKnee: [142, 148], fAnkle: [140, 180], bKnee: [136, 148], bAnkle: [134, 180], fElb: [152, 102], fHand: [182, 112], bElb: [134, 102], bHand: [152, 114] } },
      { t: 0.46, p: { head: [144, 54], sh: [140, 74], hip: [138, 116], fKnee: [142, 148], fAnkle: [140, 180], bKnee: [136, 148], bAnkle: [134, 180], fElb: [152, 102], fHand: [184, 92], bElb: [134, 102], bHand: [152, 114] } },
      { t: 0.60, p: { head: [144, 54], sh: [140, 74], hip: [138, 116], fKnee: [142, 148], fAnkle: [140, 180], bKnee: [136, 148], bAnkle: [134, 180], fElb: [152, 102], fHand: [184, 92], bElb: [134, 102], bHand: [152, 114] } },
      { t: 1.00, p: { head: [144, 54], sh: [140, 74], hip: [138, 116], fKnee: [142, 148], fAnkle: [140, 180], bKnee: [136, 148], bAnkle: [134, 180], fElb: [152, 102], fHand: [182, 112], bElb: [134, 102], bHand: [152, 114] } },
    ],
    arc: 'M 184 114 Q 194 102 184 90',
  },

  // 37. Dead bug (approved reference) & 90/90 wall breathing
  dead_bug: {
    view: 'side',
    duration: 3600,
    defaultProp: 'mat',
    defaultHighlight: ['torso'],
    phases: {
      zh: [{ at: 0, label: '90/90 下背貼墊' }, { at: 0.16, label: '對側手腳延伸（右）' }, { at: 0.45, label: '收核回中' }, { at: 0.66, label: '對側手腳延伸（左）' }],
      en: [{ at: 0, label: '90/90 braced' }, { at: 0.16, label: 'Extend opposite (R)' }, { at: 0.45, label: 'Return center' }, { at: 0.66, label: 'Extend opposite (L)' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [84, 160], sh: [110, 168], hip: [166, 170], fKnee: [166, 134], fAnkle: [202, 134], bKnee: [172, 136], bAnkle: [206, 136], fElb: [110, 140], fHand: [110, 114], bElb: [116, 142], bHand: [116, 116] } },
      { t: 0.25, p: { head: [84, 160], sh: [110, 168], hip: [166, 170], fKnee: [166, 134], fAnkle: [202, 134], bKnee: [204, 166], bAnkle: [242, 164], fElb: [84, 158], fHand: [60, 162], bElb: [116, 142], bHand: [116, 116] } },
      { t: 0.50, p: { head: [84, 160], sh: [110, 168], hip: [166, 170], fKnee: [166, 134], fAnkle: [202, 134], bKnee: [172, 136], bAnkle: [206, 136], fElb: [110, 140], fHand: [110, 114], bElb: [116, 142], bHand: [116, 116] } },
      { t: 0.75, p: { head: [84, 160], sh: [110, 168], hip: [166, 170], fKnee: [204, 166], fAnkle: [242, 164], bKnee: [172, 136], bAnkle: [206, 136], fElb: [110, 140], fHand: [110, 114], bElb: [84, 158], bHand: [60, 162] } },
      { t: 1.00, p: { head: [84, 160], sh: [110, 168], hip: [166, 170], fKnee: [166, 134], fAnkle: [202, 134], bKnee: [172, 136], bAnkle: [206, 136], fElb: [110, 140], fHand: [110, 114], bElb: [116, 142], bHand: [116, 116] } },
    ],
  },

  // 38. 90/90 wall breathing
  wall_breathing_90_90: {
    view: 'side',
    duration: 3600,
    defaultProp: 'wall',
    propMeta: { showMat: true },
    defaultHighlight: ['torso'],
    phases: {
      zh: [{ at: 0, label: '雙腳輕踩牆 90/90' }, { at: 0.25, label: '吐氣肋骨下收骨盆微捲' }, { at: 0.55, label: '維持核心張力吸氣' }, { at: 0.8, label: '平穩循環呼吸' }],
      en: [{ at: 0, label: 'Feet on wall 90/90' }, { at: 0.25, label: 'Exhale & tuck pelvis' }, { at: 0.55, label: 'Inhale into ribs' }, { at: 0.8, label: 'Steady breath cycle' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [96, 162], sh: [122, 168], hip: [176, 170], fKnee: [208, 136], fAnkle: [246, 136], bKnee: [212, 138], bAnkle: [246, 138], fElb: [134, 146], fHand: [152, 144], bElb: [138, 148], bHand: [156, 146] } },
      { t: 0.45, p: { head: [96, 162], sh: [122, 168], hip: [178, 158], fKnee: [210, 134], fAnkle: [246, 136], bKnee: [214, 136], bAnkle: [246, 138], fElb: [130, 136], fHand: [148, 118], bElb: [134, 138], bHand: [152, 120] } },
      { t: 0.65, p: { head: [96, 162], sh: [122, 168], hip: [178, 158], fKnee: [210, 134], fAnkle: [246, 136], bKnee: [214, 136], bAnkle: [246, 138], fElb: [130, 136], fHand: [148, 118], bElb: [134, 138], bHand: [152, 120] } },
      { t: 1.00, p: { head: [96, 162], sh: [122, 168], hip: [176, 170], fKnee: [208, 136], fAnkle: [246, 136], bKnee: [212, 138], bAnkle: [246, 138], fElb: [134, 146], fHand: [152, 144], bElb: [138, 148], bHand: [156, 146] } },
    ],
  },

  // 39. Pallof anti-rotation press
  pallof_press: {
    view: 'front',
    duration: 2800,
    defaultProp: 'cable',
    propMeta: { anchorX: 46, anchorY: 100 },
    defaultHighlight: ['lArm', 'rArm'],
    phases: {
      zh: [{ at: 0, label: '胸前雙手握穩' }, { at: 0.22, label: '吐氣往前推直抗旋轉' }, { at: 0.5, label: '定住不歪斜' }, { at: 0.72, label: '控制收回胸前' }],
      en: [{ at: 0, label: 'Hands at sternum' }, { at: 0.22, label: 'Press straight out' }, { at: 0.5, label: 'Resist rotation' }, { at: 0.72, label: 'Return to chest' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [174, 54], lSh: [152, 76], rSh: [196, 76], lHip: [160, 120], rHip: [188, 120], lKnee: [156, 152], rKnee: [192, 152], lAnkle: [154, 180], rAnkle: [194, 180], lElb: [142, 102], lHand: [172, 100], rElb: [206, 102], rHand: [176, 100] } },
      { t: 0.46, p: { head: [174, 54], lSh: [152, 76], rSh: [196, 76], lHip: [160, 120], rHip: [188, 120], lKnee: [156, 152], rKnee: [192, 152], lAnkle: [154, 180], rAnkle: [194, 180], lElb: [158, 96], lHand: [172, 92], rElb: [190, 96], rHand: [176, 92] } },
      { t: 0.62, p: { head: [174, 54], lSh: [152, 76], rSh: [196, 76], lHip: [160, 120], rHip: [188, 120], lKnee: [156, 152], rKnee: [192, 152], lAnkle: [154, 180], rAnkle: [194, 180], lElb: [158, 96], lHand: [172, 92], rElb: [190, 96], rHand: [176, 92] } },
      { t: 1.00, p: { head: [174, 54], lSh: [152, 76], rSh: [196, 76], lHip: [160, 120], rHip: [188, 120], lKnee: [156, 152], rKnee: [192, 152], lAnkle: [154, 180], rAnkle: [194, 180], lElb: [142, 102], lHand: [172, 100], rElb: [206, 102], rHand: [176, 100] } },
    ],
  },

  // 40. Side plank / Copenhagen adductor plank
  side_plank: {
    view: 'side',
    duration: 3000,
    defaultProp: 'mat',
    defaultHighlight: ['torso', 'frontThigh'],
    phases: {
      zh: [{ at: 0, label: '前臂撐地側躺預備' }, { at: 0.22, label: '側腹發力撐起骨盆' }, { at: 0.55, label: '頭肩髖踝成一直線' }, { at: 0.8, label: '穩定控制下放' }],
      en: [{ at: 0, label: 'Elbow stacked' }, { at: 0.22, label: 'Lift hips up' }, { at: 0.55, label: 'Straight body hold' }, { at: 0.8, label: 'Lower softly' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [232, 122], sh: [208, 134], hip: [154, 166], fKnee: [112, 168], fAnkle: [72, 174], bKnee: [116, 172], bAnkle: [76, 176], fElb: [192, 114], fHand: [164, 148], bElb: [208, 170], bHand: [236, 174] } },
      { t: 0.42, p: { head: [234, 104], sh: [208, 118], hip: [154, 136], fKnee: [112, 154], fAnkle: [72, 172], bKnee: [116, 158], bAnkle: [76, 176], fElb: [188, 96], fHand: [158, 122], bElb: [208, 168], bHand: [236, 174] } },
      { t: 0.68, p: { head: [234, 104], sh: [208, 118], hip: [154, 136], fKnee: [112, 154], fAnkle: [72, 172], bKnee: [116, 158], bAnkle: [76, 176], fElb: [188, 96], fHand: [158, 122], bElb: [208, 168], bHand: [236, 174] } },
      { t: 1.00, p: { head: [232, 122], sh: [208, 134], hip: [154, 166], fKnee: [112, 168], fAnkle: [72, 174], bKnee: [116, 172], bAnkle: [76, 176], fElb: [192, 114], fHand: [164, 148], bElb: [208, 170], bHand: [236, 174] } },
    ],
    arc: 'M 154 166 L 154 136',
  },

  // 41. Bird dog
  bird_dog: {
    view: 'side',
    duration: 3400,
    defaultProp: 'mat',
    defaultHighlight: ['torso', 'frontArm', 'backThigh'],
    phases: {
      zh: [{ at: 0, label: '四足跪姿核心收緊' }, { at: 0.2, label: '對側手腳水平延伸' }, { at: 0.5, label: '回中穩定骨盆' }, { at: 0.72, label: '換邊延伸控制' }],
      en: [{ at: 0, label: 'Quadruped brace' }, { at: 0.2, label: 'Extend opposite' }, { at: 0.5, label: 'Reset square' }, { at: 0.72, label: 'Switch sides' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [216, 108], sh: [192, 118], hip: [134, 120], fKnee: [134, 168], fAnkle: [98, 174], bKnee: [140, 168], bAnkle: [104, 174], fElb: [192, 146], fHand: [192, 174], bElb: [198, 146], bHand: [198, 174] } },
      { t: 0.26, p: { head: [216, 108], sh: [192, 118], hip: [134, 120], fKnee: [134, 168], fAnkle: [98, 174], bKnee: [96, 122], bAnkle: [58, 122], fElb: [222, 116], fHand: [252, 114], bElb: [198, 146], bHand: [198, 174] } },
      { t: 0.50, p: { head: [216, 108], sh: [192, 118], hip: [134, 120], fKnee: [134, 168], fAnkle: [98, 174], bKnee: [140, 168], bAnkle: [104, 174], fElb: [192, 146], fHand: [192, 174], bElb: [198, 146], bHand: [198, 174] } },
      { t: 0.76, p: { head: [216, 108], sh: [192, 118], hip: [134, 120], fKnee: [96, 122], fAnkle: [58, 122], bKnee: [140, 168], bAnkle: [104, 174], fElb: [192, 146], fHand: [192, 174], bElb: [222, 116], bHand: [252, 114] } },
      { t: 1.00, p: { head: [216, 108], sh: [192, 118], hip: [134, 120], fKnee: [134, 168], fAnkle: [98, 174], bKnee: [140, 168], bAnkle: [104, 174], fElb: [192, 146], fHand: [192, 174], bElb: [198, 146], bHand: [198, 174] } },
    ],
  },

  // 42. High-to-low cable chop / rotational chop drive
  cable_chop: {
    view: 'front',
    duration: 2400,
    defaultProp: 'cable',
    propMeta: { anchorX: 46, anchorY: 32 },
    defaultHighlight: ['lArm', 'rArm'],
    phases: {
      zh: [{ at: 0, label: '高位雙手握把預備' }, { at: 0.22, label: '核心發力斜向下拉' }, { at: 0.5, label: '對側髖旁穩定煞停' }, { at: 0.72, label: '控制慢回高位' }],
      en: [{ at: 0, label: 'High start' }, { at: 0.22, label: 'Chop diagonally down' }, { at: 0.5, label: 'Brake at opposite hip' }, { at: 0.72, label: 'Controlled return' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [172, 54], lSh: [152, 76], rSh: [194, 76], lHip: [160, 120], rHip: [188, 120], lKnee: [154, 152], rKnee: [194, 152], lAnkle: [150, 180], rAnkle: [198, 180], lElb: [130, 62], lHand: [110, 48], rElb: [162, 64], rHand: [116, 52] } },
      { t: 0.45, p: { head: [178, 56], lSh: [156, 78], rSh: [198, 78], lHip: [162, 122], rHip: [190, 122], lKnee: [156, 152], rKnee: [196, 152], lAnkle: [150, 180], rAnkle: [198, 180], lElb: [184, 108], lHand: [218, 130], rElb: [212, 108], rHand: [222, 132] } },
      { t: 0.58, p: { head: [178, 56], lSh: [156, 78], rSh: [198, 78], lHip: [162, 122], rHip: [190, 122], lKnee: [156, 152], rKnee: [196, 152], lAnkle: [150, 180], rAnkle: [198, 180], lElb: [184, 108], lHand: [218, 130], rElb: [212, 108], rHand: [222, 132] } },
      { t: 1.00, p: { head: [172, 54], lSh: [152, 76], rSh: [194, 76], lHip: [160, 120], rHip: [188, 120], lKnee: [154, 152], rKnee: [194, 152], lAnkle: [150, 180], rAnkle: [198, 180], lElb: [130, 62], lHand: [110, 48], rElb: [162, 64], rHand: [116, 52] } },
    ],
    arc: 'M 110 48 Q 168 92 220 130',
  },

  // 43. Low-to-high cable lift
  cable_lift: {
    view: 'front',
    duration: 2400,
    defaultProp: 'cable',
    propMeta: { anchorX: 46, anchorY: 162 },
    defaultHighlight: ['lArm', 'rArm'],
    phases: {
      zh: [{ at: 0, label: '低位握把核心收緊' }, { at: 0.22, label: '斜向上拉高舉' }, { at: 0.5, label: '頂點不聳肩不後仰' }, { at: 0.72, label: '慢放回低位' }],
      en: [{ at: 0, label: 'Low start' }, { at: 0.22, label: 'Lift diagonally up' }, { at: 0.5, label: 'Tall top control' }, { at: 0.72, label: 'Return smoothly' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [174, 58], lSh: [152, 80], rSh: [194, 80], lHip: [160, 124], rHip: [188, 124], lKnee: [154, 154], rKnee: [194, 154], lAnkle: [150, 180], rAnkle: [198, 180], lElb: [136, 114], lHand: [114, 134], rElb: [168, 114], rHand: [120, 136] } },
      { t: 0.45, p: { head: [176, 54], lSh: [154, 76], rSh: [196, 76], lHip: [160, 120], rHip: [188, 120], lKnee: [154, 152], rKnee: [194, 152], lAnkle: [150, 180], rAnkle: [198, 180], lElb: [184, 66], lHand: [220, 44], rElb: [208, 66], rHand: [224, 48] } },
      { t: 0.58, p: { head: [176, 54], lSh: [154, 76], rSh: [196, 76], lHip: [160, 120], rHip: [188, 120], lKnee: [154, 152], rKnee: [194, 152], lAnkle: [150, 180], rAnkle: [198, 180], lElb: [184, 66], lHand: [220, 44], rElb: [208, 66], rHand: [224, 48] } },
      { t: 1.00, p: { head: [174, 58], lSh: [152, 80], rSh: [194, 80], lHip: [160, 124], rHip: [188, 124], lKnee: [154, 154], rKnee: [194, 154], lAnkle: [150, 180], rAnkle: [198, 180], lElb: [136, 114], lHand: [114, 134], rElb: [168, 114], rHand: [120, 136] } },
    ],
    arc: 'M 116 134 Q 168 88 222 46',
  },

  // 44. Suitcase carry
  suitcase_carry: {
    view: 'front',
    duration: 2400,
    defaultProp: 'dumbbell',
    propMeta: { hands: 'right' },
    defaultHighlight: ['lArm', 'rArm'],
    phases: {
      zh: [{ at: 0, label: '單手提啞鈴軀幹直立' }, { at: 0.25, label: '穩步前行不側傾' }, { at: 0.55, label: '換腳平穩邁步' }, { at: 0.8, label: '保持雙肩等高' }],
      en: [{ at: 0, label: 'Tall neutral posture' }, { at: 0.25, label: 'Walk without leaning' }, { at: 0.55, label: 'Steady alternating stride' }, { at: 0.8, label: 'Keep shoulders level' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [160, 52], lSh: [138, 74], rSh: [182, 74], lHip: [148, 118], rHip: [172, 118], lKnee: [146, 150], rKnee: [174, 150], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [128, 102], lHand: [124, 128], rElb: [190, 102], rHand: [192, 132] } },
      { t: 0.25, p: { head: [160, 50], lSh: [138, 72], rSh: [182, 72], lHip: [148, 116], rHip: [172, 116], lKnee: [144, 138], rKnee: [174, 148], lAnkle: [144, 166], rAnkle: [176, 180], lElb: [126, 100], lHand: [122, 124], rElb: [190, 100], rHand: [192, 130] } },
      { t: 0.50, p: { head: [160, 52], lSh: [138, 74], rSh: [182, 74], lHip: [148, 118], rHip: [172, 118], lKnee: [146, 150], rKnee: [174, 150], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [128, 102], lHand: [124, 128], rElb: [190, 102], rHand: [192, 132] } },
      { t: 0.75, p: { head: [160, 50], lSh: [138, 72], rSh: [182, 72], lHip: [148, 116], rHip: [172, 116], lKnee: [146, 148], rKnee: [176, 138], lAnkle: [144, 180], rAnkle: [176, 166], lElb: [128, 100], lHand: [124, 126], rElb: [190, 100], rHand: [192, 130] } },
      { t: 1.00, p: { head: [160, 52], lSh: [138, 74], rSh: [182, 74], lHip: [148, 118], rHip: [172, 118], lKnee: [146, 150], rKnee: [174, 150], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [128, 102], lHand: [124, 128], rElb: [190, 102], rHand: [192, 132] } },
    ],
  },

  // 45. Vertical jump & stick / snap-down / pogo
  vertical_jump: {
    view: 'side',
    duration: 2400,
    defaultProp: 'none',
    defaultHighlight: ['frontThigh', 'frontShin'],
    phases: {
      zh: [{ at: 0, label: '快速蓄力下沉' }, { at: 0.25, label: '爆發向上起跳' }, { at: 0.5, label: '輕柔屈髖落地' }, { at: 0.72, label: '定住緩衝吸收' }],
      en: [{ at: 0, label: 'Quick load' }, { at: 0.25, label: 'Explode upward' }, { at: 0.5, label: 'Soft landing' }, { at: 0.72, label: 'Stick & absorb' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [168, 76], sh: [158, 94], hip: [138, 134], fKnee: [174, 150], fAnkle: [160, 180], bKnee: [166, 150], bAnkle: [152, 180], fElb: [138, 116], fHand: [122, 128], bElb: [132, 116], bHand: [116, 128] } },
      { t: 0.30, p: { head: [164, 28], sh: [160, 48], hip: [158, 90], fKnee: [162, 122], fAnkle: [160, 154], bKnee: [156, 122], bAnkle: [154, 154], fElb: [166, 26], fHand: [172, 12], bElb: [154, 26], bHand: [158, 12] } },
      { t: 0.58, p: { head: [170, 78], sh: [158, 96], hip: [136, 136], fKnee: [176, 150], fAnkle: [160, 180], bKnee: [168, 150], bAnkle: [152, 180], fElb: [176, 108], fHand: [198, 106], bElb: [168, 108], bHand: [190, 106] } },
      { t: 0.78, p: { head: [170, 78], sh: [158, 96], hip: [136, 136], fKnee: [176, 150], fAnkle: [160, 180], bKnee: [168, 150], bAnkle: [152, 180], fElb: [176, 108], fHand: [198, 106], bElb: [168, 108], bHand: [190, 106] } },
      { t: 1.00, p: { head: [168, 76], sh: [158, 94], hip: [138, 134], fKnee: [174, 150], fAnkle: [160, 180], bKnee: [166, 150], bAnkle: [152, 180], fElb: [138, 116], fHand: [122, 128], bElb: [132, 116], bHand: [116, 128] } },
    ],
    arc: 'M 158 134 L 158 90',
  },

  // 46. Lateral bound & stick / rotational jump / single-leg lateral hops
  lateral_bound: {
    view: 'front',
    duration: 2600,
    defaultProp: 'none',
    defaultHighlight: ['lLeg', 'rLeg'],
    phases: {
      zh: [{ at: 0, label: '單腳蓄力準備' }, { at: 0.2, label: '側向爆發跨跳' }, { at: 0.42, label: '對側單腳定住' }, { at: 0.72, label: '反側跳回定住' }],
      en: [{ at: 0, label: 'Load single leg' }, { at: 0.2, label: 'Bound laterally' }, { at: 0.42, label: 'Stick landing' }, { at: 0.72, label: 'Bound back' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [112, 66], lSh: [92, 86], rSh: [132, 86], lHip: [100, 128], rHip: [126, 128], lKnee: [96, 154], rKnee: [136, 146], lAnkle: [98, 180], rAnkle: [138, 168], lElb: [84, 108], lHand: [106, 112], rElb: [142, 108], rHand: [124, 112] } },
      { t: 0.22, p: { head: [160, 44], lSh: [138, 66], rSh: [182, 66], lHip: [146, 108], rHip: [174, 108], lKnee: [124, 134], rKnee: [194, 132], lAnkle: [110, 156], rAnkle: [204, 158], lElb: [120, 86], lHand: [106, 98], rElb: [200, 86], rHand: [214, 98] } },
      { t: 0.44, p: { head: [208, 66], lSh: [188, 86], rSh: [228, 86], lHip: [194, 128], rHip: [220, 128], lKnee: [184, 146], rKnee: [224, 154], lAnkle: [182, 168], rAnkle: [222, 180], lElb: [178, 108], lHand: [196, 112], rElb: [236, 108], rHand: [214, 112] } },
      { t: 0.58, p: { head: [208, 66], lSh: [188, 86], rSh: [228, 86], lHip: [194, 128], rHip: [220, 128], lKnee: [184, 146], rKnee: [224, 154], lAnkle: [182, 168], rAnkle: [222, 180], lElb: [178, 108], lHand: [196, 112], rElb: [236, 108], rHand: [214, 112] } },
      { t: 0.80, p: { head: [160, 44], lSh: [138, 66], rSh: [182, 66], lHip: [146, 108], rHip: [174, 108], lKnee: [126, 132], rKnee: [196, 134], lAnkle: [116, 158], rAnkle: [210, 156], lElb: [120, 86], lHand: [106, 98], rElb: [200, 86], rHand: [214, 98] } },
      { t: 1.00, p: { head: [112, 66], lSh: [92, 86], rSh: [132, 86], lHip: [100, 128], rHip: [126, 128], lKnee: [96, 154], rKnee: [136, 146], lAnkle: [98, 180], rAnkle: [138, 168], lElb: [84, 108], lHand: [106, 112], rElb: [142, 108], rHand: [124, 112] } },
    ],
    arc: 'M 98 174 Q 160 132 222 174',
  },

  // 47. Single-leg forward / vertical hop & stick
  single_leg_hop: {
    view: 'side',
    duration: 2400,
    defaultProp: 'none',
    defaultHighlight: ['frontThigh', 'frontShin'],
    phases: {
      zh: [{ at: 0, label: '抬膝單腳站穩' }, { at: 0.22, label: '單腳爆發前跳' }, { at: 0.48, label: '單腳落地定住' }, { at: 0.76, label: '收腳回位' }],
      en: [{ at: 0, label: 'Raised-knee stance' }, { at: 0.22, label: 'Single-leg hop' }, { at: 0.48, label: 'Stick on one foot' }, { at: 0.76, label: 'Reset softly' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [116, 62], sh: [110, 82], hip: [104, 124], fKnee: [114, 152], fAnkle: [108, 180], bKnee: [138, 124], bAnkle: [132, 154], fElb: [96, 108], fHand: [112, 114], bElb: [120, 104], bHand: [136, 98] } },
      { t: 0.28, p: { head: [164, 42], sh: [156, 62], hip: [148, 104], fKnee: [162, 134], fAnkle: [154, 162], bKnee: [182, 104], bAnkle: [176, 134], fElb: [170, 80], fHand: [190, 74], bElb: [142, 82], bHand: [128, 92] } },
      { t: 0.50, p: { head: [204, 70], sh: [194, 90], hip: [180, 132], fKnee: [208, 152], fAnkle: [200, 180], bKnee: [212, 132], bAnkle: [204, 160], fElb: [212, 106], fHand: [232, 104], bElb: [182, 110], bHand: [168, 118] } },
      { t: 0.70, p: { head: [204, 70], sh: [194, 90], hip: [180, 132], fKnee: [208, 152], fAnkle: [200, 180], bKnee: [212, 132], bAnkle: [204, 160], fElb: [212, 106], fHand: [232, 104], bElb: [182, 110], bHand: [168, 118] } },
      { t: 1.00, p: { head: [116, 62], sh: [110, 82], hip: [104, 124], fKnee: [114, 152], fAnkle: [108, 180], bKnee: [138, 124], bAnkle: [132, 154], fElb: [96, 108], fHand: [112, 114], bElb: [120, 104], bHand: [136, 98] } },
    ],
    arc: 'M 108 176 Q 154 142 200 176',
  },

  // 48. Dumbbell thruster
  dumbbell_thruster: {
    view: 'side',
    duration: 2600,
    defaultProp: 'dumbbell',
    propMeta: { hands: 'both' },
    defaultHighlight: ['frontThigh', 'frontArm'],
    phases: {
      zh: [{ at: 0, label: '啞鈴肩架預備' }, { at: 0.22, label: '控制深蹲蓄力' }, { at: 0.52, label: '爆發站起順勢推舉' }, { at: 0.78, label: '收啞鈴回肩' }],
      en: [{ at: 0, label: 'Front rack' }, { at: 0.22, label: 'Squat down' }, { at: 0.52, label: 'Drive & press up' }, { at: 0.78, label: 'Return to rack' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [164, 54], sh: [160, 74], hip: [158, 116], fKnee: [164, 148], fAnkle: [162, 180], bKnee: [156, 148], bAnkle: [154, 180], fElb: [176, 94], fHand: [168, 74], bElb: [170, 96], bHand: [162, 76] } },
      { t: 0.34, p: { head: [174, 88], sh: [158, 106], hip: [128, 146], fKnee: [180, 148], fAnkle: [162, 180], bKnee: [172, 148], bAnkle: [154, 180], fElb: [178, 124], fHand: [168, 104], bElb: [172, 126], bHand: [162, 106] } },
      { t: 0.66, p: { head: [164, 52], sh: [160, 72], hip: [158, 116], fKnee: [162, 148], fAnkle: [162, 180], bKnee: [156, 148], bAnkle: [154, 180], fElb: [162, 46], fHand: [164, 20], bElb: [156, 48], bHand: [158, 22] } },
      { t: 0.78, p: { head: [164, 52], sh: [160, 72], hip: [158, 116], fKnee: [162, 148], fAnkle: [162, 180], bKnee: [156, 148], bAnkle: [154, 180], fElb: [162, 46], fHand: [164, 20], bElb: [156, 48], bHand: [158, 22] } },
      { t: 1.00, p: { head: [164, 54], sh: [160, 74], hip: [158, 116], fKnee: [164, 148], fAnkle: [162, 180], bKnee: [156, 148], bAnkle: [154, 180], fElb: [176, 94], fHand: [168, 74], bElb: [170, 96], bHand: [162, 76] } },
    ],
    arc: 'M 168 104 L 164 20',
  },

  // 49. Badminton split-step + front-court lunge (approved reference)
  badminton_lunge: {
    view: 'side',
    duration: 2800,
    defaultProp: 'badminton',
    defaultHighlight: ['frontThigh', 'frontShin'],
    phases: {
      zh: [{ at: 0, label: '中場預備' }, { at: 0.16, label: '分腿墊步' }, { at: 0.42, label: '前場伸拍弓步' }, { at: 0.72, label: '前腳蹬地回位' }],
      en: [{ at: 0, label: 'Mid-court ready' }, { at: 0.16, label: 'Split-step' }, { at: 0.42, label: 'Front-court lunge' }, { at: 0.72, label: 'Push back to base' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [104, 70], sh: [98, 90], hip: [92, 130], fKnee: [112, 154], fAnkle: [108, 180], bKnee: [82, 154], bAnkle: [76, 180], fElb: [118, 108], fHand: [140, 104], bElb: [82, 108], bHand: [96, 120] } },
      { t: 0.16, p: { head: [108, 58], sh: [102, 78], hip: [96, 118], fKnee: [122, 142], fAnkle: [122, 168], bKnee: [78, 142], bAnkle: [70, 168], fElb: [122, 96], fHand: [144, 92], bElb: [84, 96], bHand: [96, 108] } },
      { t: 0.28, p: { head: [116, 74], sh: [108, 94], hip: [98, 134], fKnee: [128, 154], fAnkle: [126, 180], bKnee: [76, 154], bAnkle: [68, 180], fElb: [128, 110], fHand: [150, 104], bElb: [86, 110], bHand: [98, 122] } },
      { t: 0.50, p: { head: [192, 88], sh: [178, 106], hip: [154, 144], fKnee: [210, 148], fAnkle: [216, 180], bKnee: [120, 162], bAnkle: [86, 178], fElb: [206, 106], fHand: [234, 100], bElb: [148, 110], bHand: [126, 114] } },
      { t: 0.65, p: { head: [192, 88], sh: [178, 106], hip: [154, 144], fKnee: [210, 148], fAnkle: [216, 180], bKnee: [120, 162], bAnkle: [86, 178], fElb: [206, 106], fHand: [234, 100], bElb: [148, 110], bHand: [126, 114] } },
      { t: 1.00, p: { head: [104, 70], sh: [98, 90], hip: [92, 130], fKnee: [112, 154], fAnkle: [108, 180], bKnee: [82, 154], bAnkle: [76, 180], fElb: [118, 108], fHand: [140, 104], bElb: [82, 108], bHand: [96, 120] } },
    ],
    arc: 'M 108 174 Q 164 156 214 174',
  },

  // 50. Lateral shuffle / mirror agility / cue start
  lateral_shuffle: {
    view: 'front',
    duration: 2400,
    defaultProp: 'badminton',
    defaultHighlight: ['lLeg', 'rLeg'],
    phases: {
      zh: [{ at: 0, label: '低重心啟動姿勢' }, { at: 0.2, label: '快速側移煞停' }, { at: 0.5, label: '重心回中' }, { at: 0.72, label: '反方向側移急停' }],
      en: [{ at: 0, label: 'Athletic ready' }, { at: 0.2, label: 'Shuffle & brake' }, { at: 0.5, label: 'Recover center' }, { at: 0.72, label: 'Shuffle opposite' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [160, 62], lSh: [138, 84], rSh: [182, 84], lHip: [146, 124], rHip: [174, 124], lKnee: [132, 152], rKnee: [188, 152], lAnkle: [126, 180], rAnkle: [194, 180], lElb: [122, 104], lHand: [116, 98], rElb: [198, 104], rHand: [212, 92] } },
      { t: 0.26, p: { head: [214, 70], lSh: [192, 92], rSh: [236, 92], lHip: [198, 132], rHip: [226, 132], lKnee: [172, 154], rKnee: [242, 150], lAnkle: [152, 180], rAnkle: [244, 180], lElb: [176, 110], lHand: [164, 104], rElb: [252, 106], rHand: [268, 92] } },
      { t: 0.50, p: { head: [160, 62], lSh: [138, 84], rSh: [182, 84], lHip: [146, 124], rHip: [174, 124], lKnee: [132, 152], rKnee: [188, 152], lAnkle: [126, 180], rAnkle: [194, 180], lElb: [122, 104], lHand: [116, 98], rElb: [198, 104], rHand: [212, 92] } },
      { t: 0.76, p: { head: [106, 70], lSh: [84, 92], rSh: [128, 92], lHip: [94, 132], rHip: [122, 132], lKnee: [78, 150], rKnee: [148, 154], lAnkle: [76, 180], rAnkle: [168, 180], lElb: [68, 106], lHand: [56, 98], rElb: [144, 110], rHand: [164, 96] } },
      { t: 1.00, p: { head: [160, 62], lSh: [138, 84], rSh: [182, 84], lHip: [146, 124], rHip: [174, 124], lKnee: [132, 152], rKnee: [188, 152], lAnkle: [126, 180], rAnkle: [194, 180], lElb: [122, 104], lHand: [116, 98], rElb: [198, 104], rHand: [212, 92] } },
    ],
    arc: 'M 90 174 L 230 174',
  },

  // 51. Rear-court hip turn & overhead recovery
  rear_court_footwork: {
    view: 'side',
    duration: 2800,
    defaultProp: 'badminton',
    defaultHighlight: ['backThigh', 'frontThigh', 'frontArm'],
    phases: {
      zh: [{ at: 0, label: '中場分腿啟動' }, { at: 0.2, label: '轉髖側身後退' }, { at: 0.48, label: '後場引拍起跳' }, { at: 0.72, label: '蹬地回中場' }],
      en: [{ at: 0, label: 'Split-step start' }, { at: 0.2, label: 'Turn hip & move back' }, { at: 0.48, label: 'Rear-court overhead' }, { at: 0.72, label: 'Recover to base' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [204, 68], sh: [198, 88], hip: [192, 128], fKnee: [212, 154], fAnkle: [210, 180], bKnee: [182, 154], bAnkle: [176, 180], fElb: [214, 106], fHand: [232, 98], bElb: [182, 106], bHand: [196, 118] } },
      { t: 0.30, p: { head: [152, 66], sh: [146, 86], hip: [138, 126], fKnee: [164, 152], fAnkle: [168, 180], bKnee: [114, 152], bAnkle: [104, 180], fElb: [162, 86], fHand: [176, 68], bElb: [130, 102], bHand: [118, 112] } },
      { t: 0.52, p: { head: [106, 46], sh: [102, 66], hip: [98, 108], fKnee: [118, 136], fAnkle: [114, 166], bKnee: [82, 138], bAnkle: [76, 168], fElb: [112, 46], fHand: [122, 24], bElb: [86, 84], bHand: [76, 98] } },
      { t: 0.68, p: { head: [114, 64], sh: [108, 84], hip: [102, 126], fKnee: [124, 152], fAnkle: [122, 180], bKnee: [84, 154], bAnkle: [78, 180], fElb: [128, 92], fHand: [152, 84], bElb: [90, 104], bHand: [82, 118] } },
      { t: 1.00, p: { head: [204, 68], sh: [198, 88], hip: [192, 128], fKnee: [212, 154], fAnkle: [210, 180], bKnee: [182, 154], bAnkle: [176, 180], fElb: [214, 106], fHand: [232, 98], bElb: [182, 106], bHand: [196, 118] } },
    ],
    arc: 'M 206 174 Q 152 156 104 174',
  },

  // 52. Drop-ball / reaction step & catch
  ball_catch_lunge: {
    view: 'side',
    duration: 2400,
    defaultProp: 'ball',
    defaultHighlight: ['frontThigh', 'frontArm'],
    phases: {
      zh: [{ at: 0, label: '專注預備視線' }, { at: 0.22, label: '快速跨步前衝' }, { at: 0.48, label: '落前接球煞停' }, { at: 0.72, label: '蹬地回位' }],
      en: [{ at: 0, label: 'Focus ready' }, { at: 0.22, label: 'Quick first step' }, { at: 0.48, label: 'Catch & brake' }, { at: 0.72, label: 'Recover back' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [112, 68], sh: [106, 88], hip: [100, 128], fKnee: [118, 154], fAnkle: [114, 180], bKnee: [90, 154], bAnkle: [84, 180], fElb: [124, 106], fHand: [144, 106], bElb: [94, 108], bHand: [112, 116] } },
      { t: 0.46, p: { head: [194, 84], sh: [180, 102], hip: [158, 140], fKnee: [208, 148], fAnkle: [212, 180], bKnee: [126, 160], bAnkle: [94, 178], fElb: [206, 110], fHand: [236, 110], bElb: [154, 114], bHand: [134, 120] } },
      { t: 0.62, p: { head: [194, 84], sh: [180, 102], hip: [158, 140], fKnee: [208, 148], fAnkle: [212, 180], bKnee: [126, 160], bAnkle: [94, 178], fElb: [206, 110], fHand: [236, 110], bElb: [154, 114], bHand: [134, 120] } },
      { t: 1.00, p: { head: [112, 68], sh: [106, 88], hip: [100, 128], fKnee: [118, 154], fAnkle: [114, 180], bKnee: [90, 154], bAnkle: [84, 180], fElb: [124, 106], fHand: [144, 106], bElb: [94, 108], bHand: [112, 116] } },
    ],
    arc: 'M 238 42 L 238 106',
  },

  // 53. Easy aerobic jog / march
  jog_march: {
    view: 'side',
    duration: 1800,
    defaultProp: 'none',
    defaultHighlight: ['frontThigh', 'frontShin'],
    phases: {
      zh: [{ at: 0, label: '輕鬆擺臂邁步' }, { at: 0.25, label: '前腳掌輕落' }, { at: 0.5, label: '交替節奏推進' }, { at: 0.75, label: '保持順暢呼吸' }],
      en: [{ at: 0, label: 'Easy stride' }, { at: 0.25, label: 'Light foot strike' }, { at: 0.5, label: 'Alternating rhythm' }, { at: 0.75, label: 'Steady breathing' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [164, 54], sh: [158, 74], hip: [152, 116], fKnee: [182, 134], fAnkle: [176, 166], bKnee: [138, 148], bAnkle: [122, 176], fElb: [138, 98], fHand: [154, 106], bElb: [174, 96], bHand: [192, 86] } },
      { t: 0.25, p: { head: [164, 50], sh: [158, 70], hip: [152, 112], fKnee: [166, 146], fAnkle: [162, 180], bKnee: [148, 146], bAnkle: [142, 174], fElb: [156, 96], fHand: [174, 96], bElb: [154, 96], bHand: [170, 100] } },
      { t: 0.50, p: { head: [164, 54], sh: [158, 74], hip: [152, 116], fKnee: [138, 148], fAnkle: [122, 176], bKnee: [182, 134], bAnkle: [176, 166], fElb: [174, 96], fHand: [192, 86], bElb: [138, 98], bHand: [154, 106] } },
      { t: 0.75, p: { head: [164, 50], sh: [158, 70], hip: [152, 112], fKnee: [148, 146], fAnkle: [142, 174], bKnee: [166, 146], bAnkle: [162, 180], fElb: [154, 96], fHand: [170, 100], bElb: [156, 96], bHand: [174, 96] } },
      { t: 1.00, p: { head: [164, 54], sh: [158, 74], hip: [152, 116], fKnee: [182, 134], fAnkle: [176, 166], bKnee: [138, 148], bAnkle: [122, 176], fElb: [138, 98], fHand: [154, 106], bElb: [174, 96], bHand: [192, 86] } },
    ],
  },

  // 54. Jump rope
  jump_rope: {
    view: 'front',
    duration: 1400,
    defaultProp: 'rope',
    defaultHighlight: ['lLeg', 'rLeg'],
    phases: {
      zh: [{ at: 0, label: '手腕貼身搖繩' }, { at: 0.25, label: '低幅輕彈起跳' }, { at: 0.55, label: '前腳掌彈性落地' }, { at: 0.8, label: '穩定連續節奏' }],
      en: [{ at: 0, label: 'Wrists spin rope' }, { at: 0.25, label: 'Low elastic hop' }, { at: 0.55, label: 'Soft forefoot land' }, { at: 0.8, label: 'Steady rhythm' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [160, 56], lSh: [138, 78], rSh: [182, 78], lHip: [148, 120], rHip: [172, 120], lKnee: [148, 150], rKnee: [172, 150], lAnkle: [148, 180], rAnkle: [172, 180], lElb: [126, 102], lHand: [110, 114], rElb: [194, 102], rHand: [210, 114] } },
      { t: 0.38, p: { head: [160, 42], lSh: [138, 64], rSh: [182, 64], lHip: [148, 106], rHip: [172, 106], lKnee: [148, 136], rKnee: [172, 136], lAnkle: [148, 166], rAnkle: [172, 166], lElb: [124, 90], lHand: [108, 104], rElb: [196, 90], rHand: [212, 104] } },
      { t: 0.72, p: { head: [160, 58], lSh: [138, 80], rSh: [182, 80], lHip: [148, 122], rHip: [172, 122], lKnee: [146, 152], rKnee: [174, 152], lAnkle: [148, 180], rAnkle: [172, 180], lElb: [126, 104], lHand: [110, 116], rElb: [194, 104], rHand: [210, 116] } },
      { t: 1.00, p: { head: [160, 56], lSh: [138, 78], rSh: [182, 78], lHip: [148, 120], rHip: [172, 120], lKnee: [148, 150], rKnee: [172, 150], lAnkle: [148, 180], rAnkle: [172, 180], lElb: [126, 102], lHand: [110, 114], rElb: [194, 102], rHand: [210, 114] } },
    ],
  },

  // 55. Ankle dorsiflexion rock / wall calf stretch
  ankle_rock: {
    view: 'side',
    duration: 2800,
    defaultProp: 'wall',
    defaultHighlight: ['frontShin'],
    phases: {
      zh: [{ at: 0, label: '腳跟貼地對準牆面' }, { at: 0.22, label: '膝蓋順腳尖前推' }, { at: 0.5, label: '感受小腿與踝前活動' }, { at: 0.72, label: '平穩回正' }],
      en: [{ at: 0, label: 'Heel flat facing wall' }, { at: 0.22, label: 'Drive knee over toes' }, { at: 0.5, label: 'Ankle mobility hold' }, { at: 0.72, label: 'Rock back smoothly' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [186, 62], sh: [178, 82], hip: [164, 122], fKnee: [198, 148], fAnkle: [204, 180], bKnee: [134, 150], bAnkle: [108, 180], fElb: [214, 92], fHand: [246, 82], bElb: [208, 94], bHand: [244, 84] } },
      { t: 0.46, p: { head: [202, 68], sh: [194, 88], hip: [180, 128], fKnee: [226, 148], fAnkle: [204, 180], bKnee: [142, 154], bAnkle: [108, 180], fElb: [224, 92], fHand: [246, 82], bElb: [218, 94], bHand: [244, 84] } },
      { t: 0.60, p: { head: [202, 68], sh: [194, 88], hip: [180, 128], fKnee: [226, 148], fAnkle: [204, 180], bKnee: [142, 154], bAnkle: [108, 180], fElb: [224, 92], fHand: [246, 82], bElb: [218, 94], bHand: [244, 84] } },
      { t: 1.00, p: { head: [186, 62], sh: [178, 82], hip: [164, 122], fKnee: [198, 148], fAnkle: [204, 180], bKnee: [134, 150], bAnkle: [108, 180], fElb: [214, 92], fHand: [246, 82], bElb: [208, 94], bHand: [244, 84] } },
    ],
    arc: 'M 198 148 L 226 148',
  },

  // 56. Side-lying thoracic open book
  open_book: {
    view: 'side',
    duration: 3400,
    defaultProp: 'mat',
    defaultHighlight: ['frontArm', 'torso'],
    phases: {
      zh: [{ at: 0, label: '側躺屈膝雙手合掌' }, { at: 0.22, label: '上臂隨視線向後打開' }, { at: 0.52, label: '胸椎伸展深呼吸' }, { at: 0.74, label: '平穩合回起始' }],
      en: [{ at: 0, label: 'Side-lying hands stacked' }, { at: 0.22, label: 'Sweep top arm open' }, { at: 0.52, label: 'Thoracic stretch' }, { at: 0.74, label: 'Close back smoothly' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [120, 158], sh: [146, 166], hip: [192, 168], fKnee: [218, 140], fAnkle: [196, 172], bKnee: [222, 144], bAnkle: [200, 174], fElb: [176, 154], fHand: [204, 150], bElb: [176, 162], bHand: [204, 156] } },
      { t: 0.48, p: { head: [116, 158], sh: [146, 166], hip: [192, 168], fKnee: [218, 140], fAnkle: [196, 172], bKnee: [222, 144], bAnkle: [200, 174], fElb: [118, 142], fHand: [88, 148], bElb: [176, 162], bHand: [204, 156] } },
      { t: 0.64, p: { head: [116, 158], sh: [146, 166], hip: [192, 168], fKnee: [218, 140], fAnkle: [196, 172], bKnee: [222, 144], bAnkle: [200, 174], fElb: [118, 142], fHand: [88, 148], bElb: [176, 162], bHand: [204, 156] } },
      { t: 1.00, p: { head: [120, 158], sh: [146, 166], hip: [192, 168], fKnee: [218, 140], fAnkle: [196, 172], bKnee: [222, 144], bAnkle: [200, 174], fElb: [176, 154], fHand: [204, 150], bElb: [176, 162], bHand: [204, 156] } },
    ],
    arc: 'M 204 148 Q 146 100 88 148',
  },

  // 57. Cat-cow / quadruped thoracic rotation / child-pose rockback
  cat_cow: {
    view: 'side',
    duration: 3200,
    defaultProp: 'mat',
    defaultHighlight: ['torso'],
    phases: {
      zh: [{ at: 0, label: '四足中立預備' }, { at: 0.22, label: '吐氣拱背貓式伸展' }, { at: 0.52, label: '吸氣展胸牛式延伸' }, { at: 0.8, label: '回到中立脊椎' }],
      en: [{ at: 0, label: 'Quadruped neutral' }, { at: 0.22, label: 'Round back (Cat)' }, { at: 0.52, label: 'Open chest (Cow)' }, { at: 0.8, label: 'Return neutral' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [216, 114], sh: [192, 122], hip: [132, 124], fKnee: [132, 168], fAnkle: [96, 174], bKnee: [138, 168], bAnkle: [102, 174], fElb: [192, 148], fHand: [192, 174], bElb: [198, 148], bHand: [198, 174] } },
      { t: 0.30, p: { head: [208, 132], sh: [192, 110], hip: [134, 112], fKnee: [132, 168], fAnkle: [96, 174], bKnee: [138, 168], bAnkle: [102, 174], fElb: [192, 142], fHand: [192, 174], bElb: [198, 142], bHand: [198, 174] } },
      { t: 0.65, p: { head: [218, 102], sh: [192, 132], hip: [132, 130], fKnee: [132, 168], fAnkle: [96, 174], bKnee: [138, 168], bAnkle: [102, 174], fElb: [192, 152], fHand: [192, 174], bElb: [198, 152], bHand: [198, 174] } },
      { t: 1.00, p: { head: [216, 114], sh: [192, 122], hip: [132, 124], fKnee: [132, 168], fAnkle: [96, 174], bKnee: [138, 168], bAnkle: [102, 174], fElb: [192, 148], fHand: [192, 174], bElb: [198, 148], bHand: [198, 174] } },
    ],
  },

  // 58. Child-pose dynamic rockback
  child_pose_rock: {
    view: 'side',
    duration: 3200,
    defaultProp: 'mat',
    defaultHighlight: ['torso', 'frontThigh'],
    phases: {
      zh: [{ at: 0, label: '四足跪姿手掌貼穩' }, { at: 0.22, label: '臀部緩慢向腳跟後坐' }, { at: 0.52, label: '背部與髖關節伸展' }, { at: 0.74, label: '前移回到四足位' }],
      en: [{ at: 0, label: 'Quadruped setup' }, { at: 0.22, label: 'Rock hips to heels' }, { at: 0.52, label: 'Deep rockback stretch' }, { at: 0.74, label: 'Glide back forward' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [216, 112], sh: [192, 120], hip: [134, 122], fKnee: [134, 168], fAnkle: [96, 174], bKnee: [140, 168], bAnkle: [102, 174], fElb: [192, 146], fHand: [192, 174], bElb: [198, 146], bHand: [198, 174] } },
      { t: 0.46, p: { head: [170, 152], sh: [148, 154], hip: [98, 158], fKnee: [134, 168], fAnkle: [96, 174], bKnee: [140, 168], bAnkle: [102, 174], fElb: [176, 168], fHand: [212, 174], bElb: [182, 168], bHand: [218, 174] } },
      { t: 0.62, p: { head: [170, 152], sh: [148, 154], hip: [98, 158], fKnee: [134, 168], fAnkle: [96, 174], bKnee: [140, 168], bAnkle: [102, 174], fElb: [176, 168], fHand: [212, 174], bElb: [182, 168], bHand: [218, 174] } },
      { t: 1.00, p: { head: [216, 112], sh: [192, 120], hip: [134, 122], fKnee: [134, 168], fAnkle: [96, 174], bKnee: [140, 168], bAnkle: [102, 174], fElb: [192, 146], fHand: [192, 174], bElb: [198, 146], bHand: [198, 174] } },
    ],
    arc: 'M 134 122 Q 112 138 98 158',
  },

  // 59. Standing supported alternating knee flexion
  standing_knee_flex: {
    view: 'side',
    duration: 2400,
    defaultProp: 'wall',
    defaultHighlight: ['frontThigh', 'frontShin'],
    phases: {
      zh: [{ at: 0, label: '手扶穩牆面直立' }, { at: 0.25, label: '順暢屈膝勾向臀部' }, { at: 0.55, label: '輕放換腳交替' }, { at: 0.8, label: '保持核心穩定' }],
      en: [{ at: 0, label: 'Hand on support' }, { at: 0.25, label: 'Flex knee smoothly' }, { at: 0.55, label: 'Alternate sides' }, { at: 0.8, label: 'Keep torso tall' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [186, 52], sh: [182, 72], hip: [178, 114], fKnee: [182, 148], fAnkle: [180, 180], bKnee: [176, 148], bAnkle: [174, 180], fElb: [214, 86], fHand: [246, 84], bElb: [176, 98], bHand: [178, 122] } },
      { t: 0.26, p: { head: [186, 52], sh: [182, 72], hip: [178, 114], fKnee: [184, 148], fAnkle: [146, 148], bKnee: [176, 148], bAnkle: [174, 180], fElb: [214, 86], fHand: [246, 84], bElb: [176, 98], bHand: [178, 122] } },
      { t: 0.50, p: { head: [186, 52], sh: [182, 72], hip: [178, 114], fKnee: [182, 148], fAnkle: [180, 180], bKnee: [176, 148], bAnkle: [174, 180], fElb: [214, 86], fHand: [246, 84], bElb: [176, 98], bHand: [178, 122] } },
      { t: 0.76, p: { head: [186, 52], sh: [182, 72], hip: [178, 114], fKnee: [182, 148], fAnkle: [180, 180], bKnee: [178, 148], bAnkle: [142, 148], fElb: [214, 86], fHand: [246, 84], bElb: [176, 98], bHand: [178, 122] } },
      { t: 1.00, p: { head: [186, 52], sh: [182, 72], hip: [178, 114], fKnee: [182, 148], fAnkle: [180, 180], bKnee: [176, 148], bAnkle: [174, 180], fElb: [214, 86], fHand: [246, 84], bElb: [176, 98], bHand: [178, 122] } },
    ],
  },

  // 60. World's greatest stretch / half-kneeling hip flexor stretch
  worlds_greatest_stretch: {
    view: 'side',
    duration: 3200,
    defaultProp: 'mat',
    defaultHighlight: ['torso', 'frontArm', 'frontThigh'],
    phases: {
      zh: [{ at: 0, label: '深弓步雙手撐墊' }, { at: 0.22, label: '內側手向天空旋展' }, { at: 0.52, label: '胸椎與髖同時打開' }, { at: 0.74, label: '緩慢收手回墊' }],
      en: [{ at: 0, label: 'Deep lunge hands down' }, { at: 0.22, label: 'Rotate chest skyward' }, { at: 0.52, label: 'Open chest & hip' }, { at: 0.74, label: 'Return hand to mat' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [224, 108], sh: [200, 120], hip: [152, 144], fKnee: [204, 140], fAnkle: [214, 174], bKnee: [110, 162], bAnkle: [72, 174], fElb: [198, 148], fHand: [194, 174], bElb: [212, 148], bHand: [212, 174] } },
      { t: 0.46, p: { head: [218, 98], sh: [196, 114], hip: [152, 144], fKnee: [204, 140], fAnkle: [214, 174], bKnee: [110, 162], bAnkle: [72, 174], fElb: [198, 84], fHand: [202, 54], bElb: [212, 148], bHand: [212, 174] } },
      { t: 0.62, p: { head: [218, 98], sh: [196, 114], hip: [152, 144], fKnee: [204, 140], fAnkle: [214, 174], bKnee: [110, 162], bAnkle: [72, 174], fElb: [198, 84], fHand: [202, 54], bElb: [212, 148], bHand: [212, 174] } },
      { t: 1.00, p: { head: [224, 108], sh: [200, 120], hip: [152, 144], fKnee: [204, 140], fAnkle: [214, 174], bKnee: [110, 162], bAnkle: [72, 174], fElb: [198, 148], fHand: [194, 174], bElb: [212, 148], bHand: [212, 174] } },
    ],
    arc: 'M 194 172 Q 168 112 202 54',
  },

  // 61. Downward dog alternating heel pedal
  downward_dog: {
    view: 'side',
    duration: 2600,
    defaultProp: 'mat',
    defaultHighlight: ['frontShin', 'backThigh', 'torso'],
    phases: {
      zh: [{ at: 0, label: '倒 V 下犬式推穩' }, { at: 0.25, label: '左腳跟輕踩伸展小腿' }, { at: 0.55, label: '交替踩下右腳跟' }, { at: 0.8, label: '背部延展不聳肩' }],
      en: [{ at: 0, label: 'Inverted-V setup' }, { at: 0.25, label: 'Pedal left heel down' }, { at: 0.55, label: 'Pedal right heel down' }, { at: 0.8, label: 'Long spine stretch' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [196, 124], sh: [184, 112], hip: [148, 78], fKnee: [122, 124], fAnkle: [98, 174], bKnee: [130, 128], bAnkle: [110, 168], fElb: [212, 144], fHand: [238, 174], bElb: [218, 144], bHand: [244, 174] } },
      { t: 0.25, p: { head: [196, 124], sh: [184, 112], hip: [148, 78], fKnee: [128, 130], fAnkle: [108, 166], bKnee: [120, 124], bAnkle: [96, 174], fElb: [212, 144], fHand: [238, 174], bElb: [218, 144], bHand: [244, 174] } },
      { t: 0.50, p: { head: [196, 124], sh: [184, 112], hip: [148, 78], fKnee: [120, 124], fAnkle: [96, 174], bKnee: [130, 130], bAnkle: [110, 166], fElb: [212, 144], fHand: [238, 174], bElb: [218, 144], bHand: [244, 174] } },
      { t: 0.75, p: { head: [196, 124], sh: [184, 112], hip: [148, 78], fKnee: [128, 130], fAnkle: [108, 166], bKnee: [120, 124], bAnkle: [96, 174], fElb: [212, 144], fHand: [238, 174], bElb: [218, 144], bHand: [244, 174] } },
      { t: 1.00, p: { head: [196, 124], sh: [184, 112], hip: [148, 78], fKnee: [122, 124], fAnkle: [98, 174], bKnee: [130, 128], bAnkle: [110, 168], fElb: [212, 144], fHand: [238, 174], bElb: [218, 144], bHand: [244, 174] } },
    ],
  },

  // 62. Supine glute / hamstring stretch
  supine_stretch: {
    view: 'side',
    duration: 3400,
    defaultProp: 'mat',
    defaultHighlight: ['frontThigh', 'frontShin'],
    phases: {
      zh: [{ at: 0, label: '仰躺平穩放鬆' }, { at: 0.25, label: '緩慢抬腿溫和伸展' }, { at: 0.55, label: '配合吐氣靜態停留' }, { at: 0.8, label: '慢慢放鬆還原' }],
      en: [{ at: 0, label: 'Relax supine' }, { at: 0.25, label: 'Raise leg gently' }, { at: 0.55, label: 'Hold & breathe' }, { at: 0.8, label: 'Lower softly' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [76, 162], sh: [104, 168], hip: [162, 170], fKnee: [204, 168], fAnkle: [244, 172], bKnee: [206, 170], bAnkle: [246, 174], fElb: [124, 170], fHand: [150, 170], bElb: [128, 172], bHand: [154, 172] } },
      { t: 0.45, p: { head: [76, 162], sh: [104, 168], hip: [162, 170], fKnee: [166, 126], fAnkle: [168, 86], bKnee: [206, 170], bAnkle: [246, 174], fElb: [130, 148], fHand: [162, 132], bElb: [134, 152], bHand: [164, 136] } },
      { t: 0.68, p: { head: [76, 162], sh: [104, 168], hip: [162, 170], fKnee: [166, 126], fAnkle: [168, 86], bKnee: [206, 170], bAnkle: [246, 174], fElb: [130, 148], fHand: [162, 132], bElb: [134, 152], bHand: [164, 136] } },
      { t: 1.00, p: { head: [76, 162], sh: [104, 168], hip: [162, 170], fKnee: [204, 168], fAnkle: [244, 172], bKnee: [206, 170], bAnkle: [246, 174], fElb: [124, 170], fHand: [150, 170], bElb: [128, 172], bHand: [154, 172] } },
    ],
    arc: 'M 244 170 Q 222 108 168 86',
  },

  // 63. Foam roll quadriceps (prone)
  foam_roll_quad: {
    view: 'side',
    duration: 3000,
    defaultProp: 'roller',
    propMeta: { rollerX: 136, rollerY: 170 },
    defaultHighlight: ['frontThigh'],
    phases: {
      zh: [{ at: 0, label: '前臂撐地大腿壓滾筒' }, { at: 0.25, label: '緩慢向前滾動放鬆' }, { at: 0.55, label: '避開膝蓋停頓吐氣' }, { at: 0.78, label: '平穩回滾' }],
      en: [{ at: 0, label: 'Forearms down on roller' }, { at: 0.25, label: 'Roll slowly forward' }, { at: 0.55, label: 'Pause & breathe' }, { at: 0.78, label: 'Roll back smoothly' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [246, 126], sh: [224, 136], hip: [172, 150], fKnee: [126, 158], fAnkle: [82, 168], bKnee: [130, 162], bAnkle: [86, 172], fElb: [224, 172], fHand: [246, 176], bElb: [228, 172], bHand: [250, 176] } },
      { t: 0.48, p: { head: [220, 126], sh: [198, 136], hip: [146, 150], fKnee: [100, 158], fAnkle: [56, 168], bKnee: [104, 162], bAnkle: [60, 172], fElb: [198, 172], fHand: [220, 176], bElb: [202, 172], bHand: [224, 176] } },
      { t: 0.62, p: { head: [220, 126], sh: [198, 136], hip: [146, 150], fKnee: [100, 158], fAnkle: [56, 168], bKnee: [104, 162], bAnkle: [60, 172], fElb: [198, 172], fHand: [220, 176], bElb: [202, 172], bHand: [224, 176] } },
      { t: 1.00, p: { head: [246, 126], sh: [224, 136], hip: [172, 150], fKnee: [126, 158], fAnkle: [82, 168], bKnee: [130, 162], bAnkle: [86, 172], fElb: [224, 172], fHand: [246, 176], bElb: [228, 172], bHand: [250, 176] } },
    ],
    arc: 'M 172 150 L 146 150',
  },

  // 64. Foam roll calf / glute (seated)
  foam_roll_seated: {
    view: 'side',
    duration: 3000,
    defaultProp: 'roller',
    propMeta: { rollerX: 196, rollerY: 170 },
    defaultHighlight: ['frontShin'],
    phases: {
      zh: [{ at: 0, label: '雙手後撐放鬆小腿' }, { at: 0.25, label: '平穩前後來回滾動' }, { at: 0.55, label: '痠緊點微停深呼吸' }, { at: 0.78, label: '慢速回滑' }],
      en: [{ at: 0, label: 'Hands behind hips' }, { at: 0.25, label: 'Roll back & forth' }, { at: 0.55, label: 'Pause on tight spot' }, { at: 0.78, label: 'Glide back slowly' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [112, 108], sh: [114, 128], hip: [134, 160], fKnee: [176, 158], fAnkle: [218, 158], bKnee: [174, 166], bAnkle: [210, 174], fElb: [100, 152], fHand: [90, 176], bElb: [106, 152], bHand: [96, 176] } },
      { t: 0.48, p: { head: [134, 108], sh: [136, 128], hip: [156, 160], fKnee: [198, 158], fAnkle: [240, 158], bKnee: [196, 166], bAnkle: [232, 174], fElb: [114, 152], fHand: [94, 176], bElb: [120, 152], bHand: [100, 176] } },
      { t: 0.62, p: { head: [134, 108], sh: [136, 128], hip: [156, 160], fKnee: [198, 158], fAnkle: [240, 158], bKnee: [196, 166], bAnkle: [232, 174], fElb: [114, 152], fHand: [94, 176], bElb: [120, 152], bHand: [100, 176] } },
      { t: 1.00, p: { head: [112, 108], sh: [114, 128], hip: [134, 160], fKnee: [176, 158], fAnkle: [218, 158], bKnee: [174, 166], bAnkle: [210, 174], fElb: [100, 152], fHand: [90, 176], bElb: [106, 152], bHand: [96, 176] } },
    ],
    arc: 'M 176 158 L 198 158',
  },

  // 65. Foam roll thoracic extension
  foam_roll_thoracic: {
    view: 'side',
    duration: 3400,
    defaultProp: 'roller',
    propMeta: { rollerX: 120, rollerY: 168 },
    defaultHighlight: ['torso'],
    phases: {
      zh: [{ at: 0, label: '滾筒置上背雙手護頸' }, { at: 0.25, label: '吐氣胸椎小幅向後伸展' }, { at: 0.55, label: '溫和開胸不塌下腰' }, { at: 0.78, label: '慢慢捲回起始' }],
      en: [{ at: 0, label: 'Upper back on roller' }, { at: 0.25, label: 'Extend thoracic gently' }, { at: 0.55, label: 'Breathe & open chest' }, { at: 0.78, label: 'Return slowly' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [96, 124], sh: [118, 148], hip: [166, 170], fKnee: [204, 138], fAnkle: [224, 176], bKnee: [210, 140], bAnkle: [230, 176], fElb: [122, 120], fHand: [98, 122], bElb: [128, 122], bHand: [102, 124] } },
      { t: 0.48, p: { head: [84, 158], sh: [116, 152], hip: [166, 170], fKnee: [204, 138], fAnkle: [224, 176], bKnee: [210, 140], bAnkle: [230, 176], fElb: [100, 140], fHand: [86, 154], bElb: [106, 142], bHand: [90, 156] } },
      { t: 0.64, p: { head: [84, 158], sh: [116, 152], hip: [166, 170], fKnee: [204, 138], fAnkle: [224, 176], bKnee: [210, 140], bAnkle: [230, 176], fElb: [100, 140], fHand: [86, 154], bElb: [106, 142], bHand: [90, 156] } },
      { t: 1.00, p: { head: [96, 124], sh: [118, 148], hip: [166, 170], fKnee: [204, 138], fAnkle: [224, 176], bKnee: [210, 140], bAnkle: [230, 176], fElb: [122, 120], fHand: [98, 122], bElb: [128, 122], bHand: [102, 124] } },
    ],
    arc: 'M 96 124 Q 84 140 84 158',
  },

  // 66. Gentle neck & upper trap stretch
  neck_stretch: {
    view: 'front',
    duration: 3400,
    defaultProp: 'none',
    defaultHighlight: ['lArm', 'rArm'],
    phases: {
      zh: [{ at: 0, label: '沉肩收下巴直立' }, { at: 0.25, label: '頭部輕向側傾伸展' }, { at: 0.55, label: '對側肩下沉深呼吸' }, { at: 0.78, label: '緩慢回正換邊' }],
      en: [{ at: 0, label: 'Tall shoulders down' }, { at: 0.25, label: 'Tilt ear gently' }, { at: 0.55, label: 'Breathe & relax trap' }, { at: 0.78, label: 'Return center slowly' }],
    },
    keyframes: [
      { t: 0.00, p: { head: [160, 52], lSh: [138, 76], rSh: [182, 76], lHip: [148, 120], rHip: [172, 120], lKnee: [146, 152], rKnee: [174, 152], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [130, 104], lHand: [128, 130], rElb: [190, 104], rHand: [192, 130] } },
      { t: 0.30, p: { head: [174, 56], lSh: [138, 80], rSh: [182, 76], lHip: [148, 120], rHip: [172, 120], lKnee: [146, 152], rKnee: [174, 152], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [130, 108], lHand: [126, 134], rElb: [204, 62], rHand: [176, 46] } },
      { t: 0.50, p: { head: [160, 52], lSh: [138, 76], rSh: [182, 76], lHip: [148, 120], rHip: [172, 120], lKnee: [146, 152], rKnee: [174, 152], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [130, 104], lHand: [128, 130], rElb: [190, 104], rHand: [192, 130] } },
      { t: 0.80, p: { head: [146, 56], lSh: [138, 76], rSh: [182, 80], lHip: [148, 120], rHip: [172, 120], lKnee: [146, 152], rKnee: [174, 152], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [116, 62], lHand: [144, 46], rElb: [190, 108], rHand: [194, 134] } },
      { t: 1.00, p: { head: [160, 52], lSh: [138, 76], rSh: [182, 76], lHip: [148, 120], rHip: [172, 120], lKnee: [146, 152], rKnee: [174, 152], lAnkle: [144, 180], rAnkle: [176, 180], lElb: [130, 104], lHand: [128, 130], rElb: [190, 104], rHand: [192, 130] } },
    ],
  },
};

export const CATALOG_DEMO_MAP = {
  // Group A: Warmup & Mobility (A01-A19)
  A01: { archetype: 'jog_march', prop: 'none' },
  A02: { archetype: 'ankle_rock', prop: 'wall' },
  A03: { archetype: 'hip_hinge', prop: 'none' },
  A04: { archetype: 'reverse_lunge_reach', prop: 'none' },
  A05: {
    archetype: 'lateral_lunge',
    prop: 'none',
    phases: {
      zh: [{ at: 0, label: '寬站距預備' }, { at: 0.2, label: '重心平滑右移' }, { at: 0.5, label: '回中轉換' }, { at: 0.72, label: '重心平滑左移' }],
      en: [{ at: 0, label: 'Wide base' }, { at: 0.2, label: 'Shift weight right' }, { at: 0.5, label: 'Pass center' }, { at: 0.72, label: 'Shift weight left' }],
    },
  },
  A06: { archetype: 'open_book', prop: 'mat' },
  A07: {
    archetype: 'wall_push',
    prop: 'wall',
    phases: {
      zh: [{ at: 0, label: '雙手撐牆直臂' }, { at: 0.22, label: '肩胛主動前推' }, { at: 0.5, label: '微停穩定前鋸' }, { at: 0.72, label: '平穩回夾肩胛' }],
      en: [{ at: 0, label: 'Straight arms on wall' }, { at: 0.22, label: 'Protract shoulder blades' }, { at: 0.5, label: 'Serratus control' }, { at: 0.72, label: 'Retract smoothly' }],
    },
  },
  A08: {
    archetype: 'band_ext_rot',
    prop: 'band',
    phases: {
      zh: [{ at: 0, label: '輕阻力夾肘預備' }, { at: 0.22, label: '平穩外旋啟動肩袖' }, { at: 0.5, label: '揮拍姿勢控制' }, { at: 0.72, label: '慢放回位' }],
      en: [{ at: 0, label: 'Light band setup' }, { at: 0.22, label: 'Rotate out smoothly' }, { at: 0.5, label: 'Swing prep control' }, { at: 0.72, label: 'Slow return' }],
    },
  },
  A09: { archetype: 'wall_angel', prop: 'wall' },
  A10: { archetype: 'cat_cow', prop: 'mat' },
  A11: {
    archetype: 'open_book',
    prop: 'mat',
    phases: {
      zh: [{ at: 0, label: '四足穩定骨盆' }, { at: 0.22, label: '胸椎帶動向外旋開' }, { at: 0.52, label: '上背打開停頓' }, { at: 0.74, label: '緩慢回正' }],
      en: [{ at: 0, label: 'Stable hips' }, { at: 0.22, label: 'Rotate upper back open' }, { at: 0.52, label: 'Thoracic pause' }, { at: 0.74, label: 'Return controlled' }],
    },
  },
  A12: {
    archetype: 'reverse_lunge_reach',
    prop: 'none',
    phases: {
      zh: [{ at: 0, label: '動態暖身啟動' }, { at: 0.22, label: '下肢關節活動' }, { at: 0.48, label: '胸椎與肩打開' }, { at: 0.74, label: '流暢銜接下一段' }],
      en: [{ at: 0, label: 'Warm-up flow start' }, { at: 0.22, label: 'Mobilize hips & legs' }, { at: 0.48, label: 'Open chest & reach' }, { at: 0.74, label: 'Flow to next segment' }],
    },
  },
  A13: {
    archetype: 'reverse_lunge_reach',
    prop: 'none',
    phases: {
      zh: [{ at: 0, label: '全身動態流程' }, { at: 0.22, label: '髖踝漸進暖開' }, { at: 0.48, label: '上肢肩胛伸展' }, { at: 0.74, label: '準備進入主訓練' }],
      en: [{ at: 0, label: 'Full-body flow' }, { at: 0.22, label: 'Open hips & ankles' }, { at: 0.48, label: 'Overhead reach' }, { at: 0.74, label: 'Ready for training' }],
    },
  },
  A14: { archetype: 'standing_knee_flex', prop: 'wall' },
  A15: { archetype: 'seated_90_90', prop: 'mat' },
  A16: { archetype: 'child_pose_rock', prop: 'mat' },
  A17: { archetype: 'worlds_greatest_stretch', prop: 'mat' },
  A18: { archetype: 'prone_ytwl', prop: 'mat' },
  A19: { archetype: 'downward_dog', prop: 'mat' },

  // Group B: Lower Body (B01-B23)
  B01: { archetype: 'split_squat', prop: 'none' },
  B02: { archetype: 'lateral_lunge', prop: 'none' },
  B03: { archetype: 'hip_hinge', prop: 'band', propMeta: { anchorX: 46, anchorY: 120 } },
  B04: { archetype: 'hip_hinge', prop: 'cable', propMeta: { anchorX: 46, anchorY: 162 } },
  B05: { archetype: 'single_leg_rdl', prop: 'wall' },
  B06: { archetype: 'glute_bridge', prop: 'mat' },
  B07: { archetype: 'calf_raise', prop: 'none' },
  B08: {
    archetype: 'calf_raise',
    prop: 'wall',
    phases: {
      zh: [{ at: 0, label: '膝蓋微彎踩穩' }, { at: 0.22, label: '保持微屈踮起腳跟' }, { at: 0.5, label: '比目魚肌頂點收縮' }, { at: 0.72, label: '慢放回底' }],
      en: [{ at: 0, label: 'Soft bent knees' }, { at: 0.22, label: 'Raise heels up' }, { at: 0.5, label: 'Soleus squeeze' }, { at: 0.72, label: 'Controlled lower' }],
    },
  },
  B09: { archetype: 'band_lateral_walk', prop: 'band' },
  B10: { archetype: 'goblet_squat', prop: 'dumbbell' },
  B11: { archetype: 'hip_hinge', prop: 'dumbbell', propMeta: { hands: 'both' } },
  B12: { archetype: 'bulgarian_split_squat', prop: 'bulgarian' },
  B13: { archetype: 'seated_foot_control', prop: 'bench' },
  B14: {
    archetype: 'seated_foot_control',
    prop: 'bench',
    phases: {
      zh: [{ at: 0, label: '足跟前掌貼穩' }, { at: 0.25, label: '大趾與四趾交替抬放' }, { at: 0.55, label: '保持足弓不塌陷' }, { at: 0.8, label: '平穩放鬆' }],
      en: [{ at: 0, label: 'Foot flat seated' }, { at: 0.25, label: 'Alternate big & small toes' }, { at: 0.55, label: 'Maintain arch' }, { at: 0.8, label: 'Relax smoothly' }],
    },
  },
  B15: { archetype: 'single_leg_balance', prop: 'wall' },
  B16: {
    archetype: 'seated_90_90',
    prop: 'bench',
    propMeta: { benchX: 112, benchW: 96, benchY: 158 },
    phases: {
      zh: [{ at: 0, label: '坐姿挺直穩骨盆' }, { at: 0.22, label: '小腿外擺主動髖內旋' }, { at: 0.52, label: '無痛終點停留' }, { at: 0.74, label: '控制回中' }],
      en: [{ at: 0, label: 'Tall seated posture' }, { at: 0.22, label: 'Swing foot out (hip IR)' }, { at: 0.52, label: 'Pain-free pause' }, { at: 0.74, label: 'Return center' }],
    },
  },
  B17: { archetype: 'prone_hip_ir', prop: 'mat' },
  B18: {
    archetype: 'split_squat',
    prop: 'dumbbell',
    propMeta: { hands: 'front' },
    phases: {
      zh: [{ at: 0, label: '單側持啞鈴直立' }, { at: 0.2, label: '前跨弓步不側傾' }, { at: 0.48, label: '抗側屈底部穩定' }, { at: 0.7, label: '前腳推回' }],
      en: [{ at: 0, label: 'Suitcase hold' }, { at: 0.2, label: 'Lunge without leaning' }, { at: 0.48, label: 'Bottom brace' }, { at: 0.7, label: 'Drive back up' }],
    },
  },
  B19: { archetype: 'hip_thrust', prop: 'bench' },
  B20: {
    archetype: 'side_plank',
    prop: 'bench',
    propMeta: { benchX: 48, benchW: 62, benchY: 162 },
    highlight: ['frontThigh', 'torso'],
    phases: {
      zh: [{ at: 0, label: '上方腿置凳側撐' }, { at: 0.24, label: '內收肌發力撐起骨盆' }, { at: 0.55, label: '身體一直線保持' }, { at: 0.8, label: '控制慢放' }],
      en: [{ at: 0, label: 'Top leg on bench' }, { at: 0.24, label: 'Lift hips via adductor' }, { at: 0.55, label: 'Straight line hold' }, { at: 0.8, label: 'Controlled lower' }],
    },
  },
  B21: {
    archetype: 'glute_bridge',
    prop: 'mat',
    highlight: ['frontThigh', 'frontShin'],
    phases: {
      zh: [{ at: 0, label: '雙腳推起成臀橋' }, { at: 0.25, label: '抬起一腳單腳承重' }, { at: 0.52, label: '腿後離心緩慢下放' }, { at: 0.8, label: '雙腳踩回再推起' }],
      en: [{ at: 0, label: 'Bridge up on two legs' }, { at: 0.25, label: 'Shift to one leg' }, { at: 0.52, label: 'Slow eccentric lower' }, { at: 0.8, label: 'Reset & repeat' }],
    },
  },
  B22: { archetype: 'hamstring_slider_curl', prop: 'mat' },
  B23: {
    archetype: 'calf_raise',
    prop: 'wall',
    duration: 3000,
    phases: {
      zh: [{ at: 0, label: '雙腳踮起至最高點' }, { at: 0.25, label: '移至單腳支撐' }, { at: 0.5, label: '阿基里斯腱 3 秒慢放' }, { at: 0.82, label: '雙腳再踮起循環' }],
      en: [{ at: 0, label: 'Rise on two feet' }, { at: 0.25, label: 'Transfer to single leg' }, { at: 0.5, label: '3s slow eccentric lower' }, { at: 0.82, label: 'Reset & rise' }],
    },
  },

  // Group C: Upper Body (C01-C27)
  C01: { archetype: 'standing_cable_row', prop: 'cable' },
  C02: { archetype: 'standing_cable_press', prop: 'cable' },
  C03: { archetype: 'push_up', prop: 'mat' },
  C04: { archetype: 'cable_pulldown', prop: 'cable' },
  C05: { archetype: 'band_ext_rot', prop: 'band' },
  C06: {
    archetype: 'standing_cable_row',
    prop: 'cable',
    propMeta: { anchorY: 66 },
    phases: {
      zh: [{ at: 0, label: '高位握繩預備' }, { at: 0.22, label: '向臉部拉開高抬肘' }, { at: 0.5, label: '外旋夾背停頓' }, { at: 0.72, label: '控制慢放' }],
      en: [{ at: 0, label: 'High rope setup' }, { at: 0.22, label: 'Pull toward face' }, { at: 0.5, label: 'External rotate & hold' }, { at: 0.72, label: 'Controlled return' }],
    },
  },
  C07: {
    archetype: 'standing_cable_press',
    prop: 'band',
    propMeta: { anchorX: 46, anchorY: 88 },
    phases: {
      zh: [{ at: 0, label: '直臂肩胛中立' }, { at: 0.24, label: '前鋸發力向前送出' }, { at: 0.52, label: '不聳肩停頓' }, { at: 0.74, label: '肩胛平穩收回' }],
      en: [{ at: 0, label: 'Straight arm ready' }, { at: 0.24, label: 'Protract forward' }, { at: 0.52, label: 'Serratus hold' }, { at: 0.74, label: 'Retract smoothly' }],
    },
  },
  C08: { archetype: 'wrist_control', prop: 'band' },
  C09: {
    archetype: 'wrist_control',
    prop: 'badminton',
    phases: {
      zh: [{ at: 0, label: '夾肘 90 度握拍' }, { at: 0.25, label: '前臂平穩旋前轉動' }, { at: 0.55, label: '平穩旋後回轉' }, { at: 0.8, label: '全程慢速控制' }],
      en: [{ at: 0, label: 'Elbow 90° with racket' }, { at: 0.25, label: 'Pronate smoothly' }, { at: 0.55, label: 'Supinate back' }, { at: 0.8, label: 'Controlled tempo' }],
    },
  },
  C10: { archetype: 'bench_row', prop: 'rowBench' },
  C11: { archetype: 'floor_press', prop: 'dumbbell' },
  C12: { archetype: 'wall_push', prop: 'wall' },
  C13: {
    archetype: 'lateral_raise',
    prop: 'none',
    phases: {
      zh: [{ at: 0, label: '拇指朝上垂放' }, { at: 0.22, label: '沿肩胛平面斜前上舉' }, { at: 0.5, label: '不聳肩平穩控制' }, { at: 0.72, label: '慢放回位' }],
      en: [{ at: 0, label: 'Thumbs up ready' }, { at: 0.22, label: 'Raise in scapular plane' }, { at: 0.5, label: 'Control without shrug' }, { at: 0.72, label: 'Slow return' }],
    },
  },
  C14: {
    archetype: 'cable_pulldown',
    prop: 'cable',
    highlight: ['rArm'],
    phases: {
      zh: [{ at: 0, label: '單手高舉伸展' }, { at: 0.22, label: '單側肩胛下沉拉向肋側' }, { at: 0.5, label: '軀幹穩定不側彎' }, { at: 0.72, label: '慢放伸展' }],
      en: [{ at: 0, label: 'Single-arm reach' }, { at: 0.22, label: 'Pull elbow to ribs' }, { at: 0.5, label: 'Keep torso upright' }, { at: 0.72, label: 'Controlled extend' }],
    },
  },
  C15: { archetype: 'overhead_press', prop: 'dumbbell' },
  C16: { archetype: 'plank_row', prop: 'dumbbell' },
  C17: { archetype: 'bench_press', prop: 'bench' },
  C18: { archetype: 'lateral_raise', prop: 'dumbbell' },
  C19: { archetype: 'biceps_curl', prop: 'dumbbell' },
  C20: { archetype: 'triceps_pushdown', prop: 'cable' },
  C21: { archetype: 'overhead_triceps', prop: 'dumbbell' },
  C22: { archetype: 'prone_ytwl', prop: 'mat' },
  C23: {
    archetype: 'standing_cable_row',
    prop: 'wall',
    phases: {
      zh: [{ at: 0, label: '抓穩門框微後傾' }, { at: 0.24, label: '等長向後夾背發力' }, { at: 0.55, label: '維持背部張力呼吸' }, { at: 0.8, label: '緩慢放鬆' }],
      en: [{ at: 0, label: 'Grip frame & lean' }, { at: 0.24, label: 'Isometric back pull' }, { at: 0.55, label: 'Hold tension & breathe' }, { at: 0.8, label: 'Ease off gently' }],
    },
  },
  C24: { archetype: 'inverted_row', prop: 'bar' },
  C25: { archetype: 'pull_up', prop: 'bar' },
  C26: {
    archetype: 'push_up',
    prop: 'bench',
    propMeta: { benchX: 190, benchW: 66, benchY: 162 },
    phases: {
      zh: [{ at: 0, label: '上斜撐凳全身一直線' }, { at: 0.22, label: '手肘微夾慢下放' }, { at: 0.5, label: '胸口近凳控制' }, { at: 0.72, label: '推起回頂' }],
      en: [{ at: 0, label: 'Incline plank' }, { at: 0.22, label: 'Lower chest smoothly' }, { at: 0.5, label: 'Controlled bottom' }, { at: 0.72, label: 'Press back up' }],
    },
  },
  C27: {
    archetype: 'wrist_control',
    prop: 'badminton',
    phases: {
      zh: [{ at: 0, label: '前臂固定握拍' }, { at: 0.25, label: '手腕橈偏上翹控制' }, { at: 0.55, label: '平穩下壓尺偏' }, { at: 0.8, label: '維持手腕中立' }],
      en: [{ at: 0, label: 'Steady forearm grip' }, { at: 0.25, label: 'Radial tilt up' }, { at: 0.55, label: 'Ulnar tilt down' }, { at: 0.8, label: 'Smooth control' }],
    },
  },

  // Group D: Core (D01-D11)
  D01: { archetype: 'dead_bug', prop: 'mat' },
  D02: { archetype: 'pallof_press', prop: 'cable' },
  D03: { archetype: 'side_plank', prop: 'mat' },
  D04: { archetype: 'bird_dog', prop: 'mat' },
  D05: {
    archetype: 'standing_cable_press',
    prop: 'cable',
    phases: {
      zh: [{ at: 0, label: '分腿站穩蓄力' }, { at: 0.22, label: '胸椎旋轉順勢前推' }, { at: 0.5, label: '終點穩定收核' }, { at: 0.72, label: '控制收回' }],
      en: [{ at: 0, label: 'Split stance load' }, { at: 0.22, label: 'Rotate & press out' }, { at: 0.5, label: 'Brace at extension' }, { at: 0.72, label: 'Return with control' }],
    },
  },
  D06: { archetype: 'cable_chop', prop: 'cable' },
  D07: { archetype: 'cable_lift', prop: 'cable' },
  D08: { archetype: 'suitcase_carry', prop: 'dumbbell' },
  D09: { archetype: 'wall_breathing_90_90', prop: 'wall' },
  D10: {
    archetype: 'cable_chop',
    prop: 'band',
    duration: 2100,
    phases: {
      zh: [{ at: 0, label: '高位蓄力引拍姿勢' }, { at: 0.2, label: '核心轉體爆發下拉' }, { at: 0.48, label: '收核穩定煞停' }, { at: 0.72, label: '控制慢回' }],
      en: [{ at: 0, label: 'High wind-up' }, { at: 0.2, label: 'Explosive chop drive' }, { at: 0.48, label: 'Crisp finish brake' }, { at: 0.72, label: 'Controlled reset' }],
    },
  },
  D11: {
    archetype: 'pallof_press',
    prop: 'band',
    phases: {
      zh: [{ at: 0, label: '單腳站穩胸前握帶' }, { at: 0.22, label: '穩定往前推直' }, { at: 0.52, label: '單腳抗旋轉定住' }, { at: 0.74, label: '慢收不晃動' }],
      en: [{ at: 0, label: 'Single-leg brace' }, { at: 0.22, label: 'Press straight out' }, { at: 0.52, label: 'Hold anti-rotation' }, { at: 0.74, label: 'Return steadily' }],
    },
  },

  // Group E: Power & Plyometrics (E01-E12)
  E01: {
    archetype: 'vertical_jump',
    prop: 'none',
    phases: {
      zh: [{ at: 0, label: '踮腳高舉伸展' }, { at: 0.25, label: '快速下沉收臂' }, { at: 0.52, label: '屈髖屈膝定住吸震' }, { at: 0.8, label: '站起回位' }],
      en: [{ at: 0, label: 'Reach tall on toes' }, { at: 0.25, label: 'Snap down quickly' }, { at: 0.52, label: 'Stick athletic stance' }, { at: 0.8, label: 'Reset upright' }],
    },
  },
  E02: { archetype: 'vertical_jump', prop: 'none' },
  E03: { archetype: 'lateral_bound', prop: 'none' },
  E04: {
    archetype: 'vertical_jump',
    prop: 'none',
    duration: 1500,
    highlight: ['frontShin'],
    phases: {
      zh: [{ at: 0, label: '腳踝微繃準備' }, { at: 0.25, label: '短觸地彈性低跳' }, { at: 0.55, label: '前腳掌輕快回彈' }, { at: 0.8, label: '保持節奏不塌膝' }],
      en: [{ at: 0, label: 'Stiff ankle ready' }, { at: 0.25, label: 'Quick low pogo hop' }, { at: 0.55, label: 'Elastic forefoot rebound' }, { at: 0.8, label: 'Crisp rhythm' }],
    },
  },
  E05: {
    archetype: 'lateral_bound',
    prop: 'badminton',
    phases: {
      zh: [{ at: 0, label: '中場啟動預備' }, { at: 0.22, label: '轉身小跳收力' }, { at: 0.48, label: '落地穩定煞停' }, { at: 0.72, label: '快速蹬回中場' }],
      en: [{ at: 0, label: 'Ready stance' }, { at: 0.22, label: 'Turn & low hop' }, { at: 0.48, label: 'Stick landing' }, { at: 0.72, label: 'Recover to base' }],
    },
  },
  E06: {
    archetype: 'lateral_bound',
    prop: 'none',
    phases: {
      zh: [{ at: 0, label: '抬膝單腳站穩' }, { at: 0.24, label: '單腳向右小跳' }, { at: 0.52, label: '穩定落地控制' }, { at: 0.76, label: '單腳向左小跳' }],
      en: [{ at: 0, label: 'Raised-knee balance' }, { at: 0.24, label: 'Hop right on one leg' }, { at: 0.52, label: 'Soft stick' }, { at: 0.76, label: 'Hop left back' }],
    },
  },
  E07: { archetype: 'single_leg_hop', prop: 'none' },
  E08: {
    archetype: 'single_leg_hop',
    prop: 'none',
    phases: {
      zh: [{ at: 0, label: '抬膝單腳預備' }, { at: 0.25, label: '輕快向前小跳' }, { at: 0.52, label: '單腳緩衝穩定' }, { at: 0.76, label: '向後小跳回位' }],
      en: [{ at: 0, label: 'Raised-knee ready' }, { at: 0.25, label: 'Hop forward lightly' }, { at: 0.52, label: 'Control landing' }, { at: 0.76, label: 'Hop back to start' }],
    },
  },
  E09: { archetype: 'single_leg_hop', prop: 'none' },
  E10: {
    archetype: 'single_leg_hop',
    prop: 'none',
    duration: 2000,
    phases: {
      zh: [{ at: 0, label: '單腳前腳掌彈性起跳' }, { at: 0.28, label: '短距離連續推進' }, { at: 0.55, label: '膝對腳尖不內扣' }, { at: 0.8, label: '收腳穩定煞停' }],
      en: [{ at: 0, label: 'Elastic single-leg hop' }, { at: 0.28, label: 'Short rhythmic hops' }, { at: 0.55, label: 'Track knee over toe' }, { at: 0.8, label: 'Clean finish stick' }],
    },
  },
  E11: { archetype: 'dumbbell_thruster', prop: 'dumbbell' },
  E12: {
    archetype: 'lateral_bound',
    prop: 'dumbbell',
    propMeta: { hands: 'both' },
    phases: {
      zh: [{ at: 0, label: '雙手持啞鈴蓄力' }, { at: 0.22, label: '爆發跳轉 90 度' }, { at: 0.48, label: '屈髖屈膝定住吸震' }, { at: 0.74, label: '穩定跳回原位' }],
      en: [{ at: 0, label: 'Load with dumbbells' }, { at: 0.22, label: 'Explosive turn jump' }, { at: 0.48, label: 'Stick & absorb' }, { at: 0.74, label: 'Jump back square' }],
    },
  },

  // Group F: Badminton Footwork (F01-F06)
  F01: { archetype: 'badminton_lunge', prop: 'badminton' },
  F02: {
    archetype: 'badminton_lunge',
    prop: 'badminton',
    phases: {
      zh: [{ at: 0, label: '中場低重心預備' }, { at: 0.22, label: '前腳大跨步伸拍' }, { at: 0.48, label: '腳跟先著地煞停' }, { at: 0.72, label: '前腳爆發推回' }],
      en: [{ at: 0, label: 'Low base ready' }, { at: 0.22, label: 'Deep front lunge' }, { at: 0.48, label: 'Heel-first brake' }, { at: 0.72, label: 'Drive back fast' }],
    },
  },
  F03: { archetype: 'lateral_shuffle', prop: 'badminton' },
  F04: { archetype: 'rear_court_footwork', prop: 'badminton' },
  F05: {
    archetype: 'badminton_lunge',
    prop: 'badminton',
    phases: {
      zh: [{ at: 0, label: '回中分腿墊步' }, { at: 0.2, label: '流暢啟動切向角落' }, { at: 0.48, label: '到位煞停揮拍' }, { at: 0.72, label: '高品質蹬回中場' }],
      en: [{ at: 0, label: 'Center split-step' }, { at: 0.2, label: 'Move cleanly to corner' }, { at: 0.48, label: 'Brake & shadow swing' }, { at: 0.72, label: 'Recover cleanly' }],
    },
  },
  F06: {
    archetype: 'lateral_shuffle',
    prop: 'none',
    phases: {
      zh: [{ at: 0, label: '低重心啟動' }, { at: 0.22, label: '短距加速推進' }, { at: 0.48, label: '低重心急停轉向' }, { at: 0.74, label: '反向加速回位' }],
      en: [{ at: 0, label: 'Low start' }, { at: 0.22, label: 'Short acceleration' }, { at: 0.48, label: 'Brake & plant turn' }, { at: 0.74, label: 'Accelerate back' }],
    },
  },

  // Group G: Reaction & Agility (G01-G08)
  G01: { archetype: 'lateral_shuffle', prop: 'none' },
  G02: {
    archetype: 'lateral_shuffle',
    prop: 'none',
    phases: {
      zh: [{ at: 0, label: '雙腳微開預備訊號' }, { at: 0.22, label: '看訊號第一步起動' }, { at: 0.5, label: '穩煞回中' }, { at: 0.74, label: '反應換邊啟動' }],
      en: [{ at: 0, label: 'Wait for cue' }, { at: 0.22, label: 'Explode on signal' }, { at: 0.5, label: 'Brake & reset' }, { at: 0.74, label: 'React opposite way' }],
    },
  },
  G03: { archetype: 'ball_catch_lunge', prop: 'ball' },
  G04: {
    archetype: 'single_leg_balance',
    prop: 'ball',
    phases: {
      zh: [{ at: 0, label: '單腳三點踩穩' }, { at: 0.24, label: '平穩拋接小球' }, { at: 0.55, label: '保持膝踝不晃動' }, { at: 0.8, label: '穩定接回控制' }],
      en: [{ at: 0, label: 'Single-leg tripod' }, { at: 0.24, label: 'Toss & track ball' }, { at: 0.55, label: 'Keep ankle steady' }, { at: 0.8, label: 'Catch smoothly' }],
    },
  },
  G05: { archetype: 'ball_catch_lunge', prop: 'ball' },
  G06: { archetype: 'badminton_lunge', prop: 'badminton' },
  G07: {
    archetype: 'lateral_shuffle',
    prop: 'badminton',
    phases: {
      zh: [{ at: 0, label: '觀察對手擊球瞬間' }, { at: 0.2, label: '同步分腿墊步' }, { at: 0.48, label: '預判方向快速啟動' }, { at: 0.74, label: '穩定回位準備' }],
      en: [{ at: 0, label: 'Read opponent cue' }, { at: 0.2, label: 'Timed split-step' }, { at: 0.48, label: 'React to target side' }, { at: 0.74, label: 'Recover ready' }],
    },
  },
  G08: { archetype: 'badminton_lunge', prop: 'badminton' },

  // Group H: Recovery, Mobility & Foam Rolling (H01-H13)
  H01: {
    archetype: 'ankle_rock',
    prop: 'wall',
    duration: 3400,
    highlight: ['backThigh', 'frontShin'],
    phases: {
      zh: [{ at: 0, label: '雙手扶牆後腳伸直' }, { at: 0.25, label: '後腳跟貼地身體前傾' }, { at: 0.55, label: '腓腸肌溫和拉伸停留' }, { at: 0.8, label: '緩慢放鬆' }],
      en: [{ at: 0, label: 'Back knee straight' }, { at: 0.25, label: 'Lean gently into wall' }, { at: 0.55, label: 'Hold calf stretch' }, { at: 0.8, label: 'Ease off softly' }],
    },
  },
  H02: {
    archetype: 'ankle_rock',
    prop: 'wall',
    duration: 3400,
    highlight: ['frontShin'],
    phases: {
      zh: [{ at: 0, label: '雙手扶牆雙膝微彎' }, { at: 0.25, label: '腳跟不離地膝蓋前推' }, { at: 0.55, label: '深層比目魚肌伸展' }, { at: 0.8, label: '慢慢回正' }],
      en: [{ at: 0, label: 'Bent-knee wall stance' }, { at: 0.25, label: 'Drive knee gently' }, { at: 0.55, label: 'Deep soleus stretch' }, { at: 0.8, label: 'Release smoothly' }],
    },
  },
  H03: {
    archetype: 'worlds_greatest_stretch',
    prop: 'mat',
    duration: 3400,
    highlight: ['backThigh', 'torso'],
    phases: {
      zh: [{ at: 0, label: '半跪姿骨盆微後傾' }, { at: 0.25, label: '重心輕柔前移' }, { at: 0.55, label: '感受後腿髖前伸展' }, { at: 0.8, label: '配合吐氣放鬆' }],
      en: [{ at: 0, label: 'Half-kneeling tuck' }, { at: 0.25, label: 'Shift hips forward' }, { at: 0.55, label: 'Hold hip flexor stretch' }, { at: 0.8, label: 'Breathe & reset' }],
    },
  },
  H04: {
    archetype: 'supine_stretch',
    prop: 'mat',
    phases: {
      zh: [{ at: 0, label: '仰躺翹腳成 4 字' }, { at: 0.25, label: '雙手輕抱大腿拉近' }, { at: 0.55, label: '感受臀部深層放鬆' }, { at: 0.8, label: '平穩呼吸還原' }],
      en: [{ at: 0, label: 'Figure-4 setup' }, { at: 0.25, label: 'Draw thigh gently in' }, { at: 0.55, label: 'Hold glute stretch' }, { at: 0.8, label: 'Release softly' }],
    },
  },
  H05: {
    archetype: 'supine_stretch',
    prop: 'mat',
    phases: {
      zh: [{ at: 0, label: '仰躺單腳向上延伸' }, { at: 0.25, label: '保持微彎不鎖死拉近' }, { at: 0.55, label: '腿後側溫和拉伸' }, { at: 0.8, label: '慢放換邊' }],
      en: [{ at: 0, label: 'Extend one leg up' }, { at: 0.25, label: 'Gentle hamstring pull' }, { at: 0.55, label: 'Hold & breathe' }, { at: 0.8, label: 'Lower softly' }],
    },
  },
  H06: {
    archetype: 'lateral_lunge',
    prop: 'none',
    duration: 3400,
    phases: {
      zh: [{ at: 0, label: '寬站距直立預備' }, { at: 0.24, label: '緩慢側蹲伸直對側腿' }, { at: 0.52, label: '大腿內側溫和停留' }, { at: 0.78, label: '回中換邊伸展' }],
      en: [{ at: 0, label: 'Wide stance' }, { at: 0.24, label: 'Sink slowly to side' }, { at: 0.52, label: 'Adductor stretch hold' }, { at: 0.78, label: 'Switch sides gently' }],
    },
  },
  H07: {
    archetype: 'wall_angel',
    prop: 'wall',
    duration: 3400,
    phases: {
      zh: [{ at: 0, label: '前臂輕靠門框 90 度' }, { at: 0.25, label: '身體溫和向前微傾' }, { at: 0.55, label: '胸前側打開深呼吸' }, { at: 0.8, label: '緩慢收回放鬆' }],
      en: [{ at: 0, label: 'Forearms on frame' }, { at: 0.25, label: 'Step gently forward' }, { at: 0.55, label: 'Open chest & breathe' }, { at: 0.8, label: 'Step back softly' }],
    },
  },
  H08: {
    archetype: 'wrist_control',
    prop: 'none',
    duration: 3000,
    phases: {
      zh: [{ at: 0, label: '手臂前伸保持放鬆' }, { at: 0.25, label: '對側手溫和壓腕伸展' }, { at: 0.55, label: '切換掌心朝上拉伸' }, { at: 0.8, label: '輕鬆抖動回位' }],
      en: [{ at: 0, label: 'Extend arm forward' }, { at: 0.25, label: 'Gentle wrist flexion' }, { at: 0.55, label: 'Switch to extension' }, { at: 0.8, label: 'Relax forearm' }],
    },
  },
  H09: { archetype: 'foam_roll_quad', prop: 'roller' },
  H10: { archetype: 'foam_roll_seated', prop: 'roller' },
  H11: {
    archetype: 'foam_roll_seated',
    prop: 'roller',
    propMeta: { rollerX: 146, rollerY: 170 },
    highlight: ['torso', 'frontThigh'],
    phases: {
      zh: [{ at: 0, label: '坐上滾筒重心微偏側' }, { at: 0.25, label: '緩慢前後滾動臀部' }, { at: 0.55, label: '痠緊處停留深呼吸' }, { at: 0.8, label: '平穩回滑換邊' }],
      en: [{ at: 0, label: 'Sit onto roller' }, { at: 0.25, label: 'Roll glutes slowly' }, { at: 0.55, label: 'Pause & breathe' }, { at: 0.8, label: 'Glide back gently' }],
    },
  },
  H12: { archetype: 'foam_roll_thoracic', prop: 'roller' },
  H13: { archetype: 'neck_stretch', prop: 'none' },

  // Group I: Conditioning (I01-I04)
  I01: { archetype: 'jog_march', prop: 'none' },
  I02: {
    archetype: 'badminton_lunge',
    prop: 'badminton',
    duration: 2200,
    phases: {
      zh: [{ at: 0, label: '節奏分腿啟動' }, { at: 0.2, label: '連續步伐到位' }, { at: 0.48, label: '輕快煞停揮拍' }, { at: 0.72, label: '迅速回中循環' }],
      en: [{ at: 0, label: 'Rhythmic split-step' }, { at: 0.2, label: 'Brisk corner footwork' }, { at: 0.48, label: 'Quick brake & swing' }, { at: 0.72, label: 'Fast base recovery' }],
    },
  },
  I03: {
    archetype: 'badminton_lunge',
    prop: 'badminton',
    duration: 2100,
    phases: {
      zh: [{ at: 0, label: '間歇回合預備' }, { at: 0.2, label: '高頻分腿起動' }, { at: 0.48, label: '前場快步搶點' }, { at: 0.72, label: '回中銜接下一拍' }],
      en: [{ at: 0, label: 'Interval ready' }, { at: 0.2, label: 'Sharp split-step' }, { at: 0.48, label: 'Attack front shuttle' }, { at: 0.72, label: 'Recover for next shot' }],
    },
  },
  I04: { archetype: 'jump_rope', prop: 'rope' },
};

export function sampleDemoPose(archetype, t) {
  const kfs = archetype?.keyframes;
  if (!Array.isArray(kfs) || kfs.length === 0) return {};
  const clamped = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  let a = kfs[0];
  let b = kfs[kfs.length - 1];
  for (let i = 0; i < kfs.length - 1; i++) {
    if (clamped >= kfs[i].t && clamped <= kfs[i + 1].t) {
      a = kfs[i];
      b = kfs[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, b.t - a.t);
  const u = easeInOutCubic(Math.max(0, Math.min(1, (clamped - a.t) / span)));
  const out = {};
  for (const key of Object.keys(a.p)) {
    const pA = a.p[key];
    const pB = b.p[key] || pA;
    out[key] = [
      pA[0] + (pB[0] - pA[0]) * u,
      pA[1] + (pB[1] - pA[1]) * u,
    ];
  }
  return out;
}

function inferPropFromExercise(exercise, text, fallbackProp) {
  const eq = Array.isArray(exercise?.equipmentOptions) ? exercise.equipmentOptions.join(' ').toLowerCase() : '';
  const combined = `${text} ${eq}`;
  if (/滾筒|foam.?roll/.test(combined)) return 'roller';
  if (/跳繩|jump.?rope/.test(combined)) return 'rope';
  if (/引體|單槓|橫桿|pull.?up|chin.?up|inverted.?row/.test(combined)) return 'bar';
  if (/羽球|球拍|步法|步伐|揮拍|footwork|racket|shuttle|badminton/.test(combined)) return 'badminton';
  if (/接球|丟球|拋球|反應球|ball/.test(combined)) return 'ball';
  if (/滑輪|纜繩|繩索|cable|pulldown|pushdown|face.?pull|chop|lift/.test(combined)) return 'cable';
  if (/彈力帶|彈力繩|阻力帶|band/.test(combined)) return 'band';
  if (/啞鈴|壺鈴|槓鈴|負重|dumbbell|kettlebell|goblet|thruster/.test(combined)) return 'dumbbell';
  if (/靠牆|扶牆|門框|牆|wall|doorway/.test(combined)) return 'wall';
  if (/平凳|長凳|臥推|臀推|凳|bench|platform/.test(combined)) return 'bench';
  if (VALID_PROPS.has(fallbackProp)) return fallbackProp;
  return 'none';
}

function inferArchetypeForCustom(exercise = {}) {
  const text = [
    exercise.name,
    exercise.nameEn,
    exercise.tip,
    ...(Array.isArray(exercise.bodyParts) ? exercise.bodyParts : []),
    exercise.type,
    exercise.category,
  ].filter(Boolean).join(' ').toLowerCase();

  let archetypeKey = null;
  let propOverride = null;

  if (/保加利亞|bulgarian/.test(text)) {
    archetypeKey = 'bulgarian_split_squat';
    propOverride = 'bulgarian';
  } else if (/滾筒|foam.?roll/.test(text)) {
    if (/胸椎|上背|thoracic/.test(text)) archetypeKey = 'foam_roll_thoracic';
    else if (/大腿前|股四|quad/.test(text)) archetypeKey = 'foam_roll_quad';
    else archetypeKey = 'foam_roll_seated';
    propOverride = 'roller';
  } else if (/跳繩|jump.?rope/.test(text)) {
    archetypeKey = 'jump_rope';
    propOverride = 'rope';
  } else if (/死蟲|dead.?bug/.test(text)) {
    archetypeKey = 'dead_bug';
  } else if (/鳥狗|bird.?dog/.test(text)) {
    archetypeKey = 'bird_dog';
  } else if (/側棒|側撐|哥本哈根|side.?plank|copenhagen/.test(text)) {
    archetypeKey = 'side_plank';
  } else if (/pallof|抗旋轉/.test(text)) {
    archetypeKey = 'pallof_press';
  } else if (/斜向下拉|轉體拉|chop/.test(text)) {
    archetypeKey = 'cable_chop';
  } else if (/低向高|斜向上|cable.?lift/.test(text)) {
    archetypeKey = 'cable_lift';
  } else if (/提行|農夫|suitcase|carry/.test(text)) {
    archetypeKey = 'suitcase_carry';
  } else if (/呼吸|90\/90/.test(text)) {
    archetypeKey = /坐|seated/.test(text) ? 'seated_90_90' : 'wall_breathing_90_90';
  } else if (/貓牛|cat.?cow/.test(text)) {
    archetypeKey = 'cat_cow';
  } else if (/嬰兒式|child.?pose|rockback/.test(text)) {
    archetypeKey = 'child_pose_rock';
  } else if (/下犬|downward.?dog/.test(text)) {
    archetypeKey = 'downward_dog';
  } else if (/偉大拉伸|world.?s?.greatest|髖屈肌|hip.?flexor/.test(text)) {
    archetypeKey = 'worlds_greatest_stretch';
  } else if (/開書|open.?book|胸椎旋轉|thoracic.?rot/.test(text)) {
    archetypeKey = 'open_book';
  } else if (/靠牆天使|wall.?angel|門框|doorway/.test(text)) {
    archetypeKey = 'wall_angel';
  } else if (/前臂牆滑|牆推|wall.?slide|wall.?push/.test(text)) {
    archetypeKey = 'wall_push';
  } else if (/火箭推|thruster/.test(text)) {
    archetypeKey = 'dumbbell_thruster';
  } else if (/硬舉|髖鉸鏈|拉穿|rdl|deadlift|hinge|pull.?through/.test(text)) {
    archetypeKey = /單腳|single.?leg/.test(text) ? 'single_leg_rdl' : 'hip_hinge';
  } else if (/臀推|hip.?thrust/.test(text)) {
    archetypeKey = 'hip_thrust';
    propOverride = 'bench';
  } else if (/勾腿|slider|leg.?curl/.test(text)) {
    archetypeKey = 'hamstring_slider_curl';
  } else if (/臀橋|橋式|glute.?bridge/.test(text)) {
    archetypeKey = 'glute_bridge';
  } else if (/提踵|小腿|阿基里斯|calf|soleus/.test(text)) {
    archetypeKey = /拉伸|伸展|stretch/.test(text) ? 'ankle_rock' : 'calf_raise';
  } else if (/踝背屈|ankle/.test(text)) {
    archetypeKey = 'ankle_rock';
  } else if (/側弓步|側向重心|側蹲|lateral.?lunge|adductor/.test(text)) {
    archetypeKey = 'lateral_lunge';
  } else if (/分腿蹲|弓步|lunge|split.?squat/.test(text)) {
    archetypeKey = /後撤|reverse/.test(text) ? 'reverse_lunge_reach' : 'split_squat';
  } else if (/深蹲|squat/.test(text)) {
    archetypeKey = 'goblet_squat';
  } else if (/引體|pull.?up|chin.?up/.test(text)) {
    archetypeKey = 'pull_up';
    propOverride = 'bar';
  } else if (/反向划船|inverted.?row/.test(text)) {
    archetypeKey = 'inverted_row';
    propOverride = 'bar';
  } else if (/下拉|pulldown/.test(text)) {
    archetypeKey = 'cable_pulldown';
    propOverride = 'cable';
  } else if (/平板.*划船|plank.?row/.test(text)) {
    archetypeKey = 'plank_row';
    propOverride = 'dumbbell';
  } else if (/划船|面拉|row|face.?pull/.test(text)) {
    archetypeKey = /啞鈴|扶物|單臂|dumbbell/.test(text) && !/站姿|滑輪|cable/.test(text)
      ? 'bench_row'
      : 'standing_cable_row';
    if (archetypeKey === 'bench_row') propOverride = 'rowBench';
  } else if (/伏地挺身|棒式|平板支撐|push.?up|plank/.test(text)) {
    archetypeKey = 'push_up';
  } else if (/地板.*推|floor.?press/.test(text)) {
    archetypeKey = 'floor_press';
    propOverride = 'dumbbell';
  } else if (/臥推|bench.?press/.test(text)) {
    archetypeKey = 'bench_press';
    propOverride = 'bench';
  } else if (/胸推|推胸|飛鳥|chest.?press|pec|fly|前鋸|serratus/.test(text)) {
    archetypeKey = 'standing_cable_press';
  } else if (/肩推|過頭推|推舉|shoulder.?press|overhead.?press/.test(text)) {
    archetypeKey = 'overhead_press';
  } else if (/側平舉|上舉|lateral.?raise|scaption/.test(text)) {
    archetypeKey = 'lateral_raise';
  } else if (/外旋|external.?rot/.test(text)) {
    archetypeKey = 'band_ext_rot';
  } else if (/二頭|彎舉|biceps|curl/.test(text)) {
    archetypeKey = 'biceps_curl';
  } else if (/三頭.*下壓|pushdown/.test(text)) {
    archetypeKey = 'triceps_pushdown';
  } else if (/三頭|triceps/.test(text)) {
    archetypeKey = 'overhead_triceps';
  } else if (/ytwl|俯臥.*背/.test(text)) {
    archetypeKey = 'prone_ytwl';
  } else if (/手腕|前臂|wrist|forearm/.test(text)) {
    archetypeKey = 'wrist_control';
  } else if (/頸部|斜方|neck|trap/.test(text)) {
    archetypeKey = 'neck_stretch';
  } else if (/步法|步伐|墊步|前場|後場|羽球|footwork|badminton|shuttle/.test(text)) {
    if (/後場|rear/.test(text)) archetypeKey = 'rear_court_footwork';
    else if (/側移|shuffle/.test(text)) archetypeKey = 'lateral_shuffle';
    else archetypeKey = 'badminton_lunge';
    propOverride = 'badminton';
  } else if (/接球|丟接|ball/.test(text)) {
    archetypeKey = /單腳|single.?leg/.test(text) ? 'single_leg_balance' : 'ball_catch_lunge';
    propOverride = 'ball';
  } else if (/跨跳|側向.*跳|跳轉|bound|rotational.?jump/.test(text)) {
    archetypeKey = 'lateral_bound';
  } else if (/單腳.*跳|single.?leg.?hop/.test(text)) {
    archetypeKey = 'single_leg_hop';
  } else if (/跳|下沉|pogo|jump|hop|snap.?down/.test(text)) {
    archetypeKey = 'vertical_jump';
  } else if (/側移|側向走|shuffle|lateral.?walk/.test(text)) {
    archetypeKey = /帶|繩|band/.test(text) ? 'band_lateral_walk' : 'lateral_shuffle';
  } else if (/慢跑|快走|有氧|jog|run|walk|cardio/.test(text)) {
    archetypeKey = 'jog_march';
  } else if (/拉伸|伸展|放鬆|stretch|mobility/.test(text)) {
    archetypeKey = 'supine_stretch';
  } else if (/核心|腹|core|abs/.test(text)) {
    archetypeKey = 'dead_bug';
  } else if (/胸|chest|upper_push/.test(text)) {
    archetypeKey = 'push_up';
  } else if (/背|back|upper_pull/.test(text)) {
    archetypeKey = 'standing_cable_row';
  } else if (/肩|shoulder/.test(text)) {
    archetypeKey = 'overhead_press';
  } else if (/臀|腿|下肢|lower|leg|glute/.test(text)) {
    archetypeKey = 'goblet_squat';
  } else {
    archetypeKey = 'goblet_squat';
    propOverride = 'none';
  }

  const archetype = DEMO_ARCHETYPES[archetypeKey];
  const prop = propOverride || inferPropFromExercise(exercise, text, archetype.defaultProp);
  return {
    archetypeKey,
    archetype,
    prop,
    highlight: archetype.defaultHighlight,
    duration: archetype.duration,
    phases: archetype.phases,
    arc: archetype.arc || null,
    propMeta: archetype.propMeta || null,
    inferred: true,
    catalogCode: null,
  };
}

function extractCatalogCode(id, exercise) {
  if (exercise?.catalogCode && CATALOG_DEMO_MAP[exercise.catalogCode]) {
    return exercise.catalogCode;
  }
  const targetId = id || exercise?.id;
  if (typeof targetId === 'string') {
    if (LEGACY_ID_TO_CODE[targetId]) return LEGACY_ID_TO_CODE[targetId];
    const match = targetId.match(/^bf_([A-I]\d+)$/);
    if (match && CATALOG_DEMO_MAP[match[1]]) return match[1];
  }
  return null;
}

export function resolveExerciseDemo(id, exercise = {}) {
  const code = extractCatalogCode(id, exercise);
  if (code && CATALOG_DEMO_MAP[code]) {
    const entry = CATALOG_DEMO_MAP[code];
    const archetype = DEMO_ARCHETYPES[entry.archetype];
    return {
      archetypeKey: entry.archetype,
      archetype,
      prop: entry.prop ?? archetype.defaultProp,
      highlight: entry.highlight ?? archetype.defaultHighlight,
      duration: entry.duration ?? archetype.duration,
      phases: entry.phases ?? archetype.phases,
      arc: entry.arc !== undefined ? entry.arc : (archetype.arc || null),
      propMeta: entry.propMeta || archetype.propMeta || null,
      inferred: false,
      catalogCode: code,
    };
  }
  return inferArchetypeForCustom(exercise || {});
}

export { SIDE_JOINTS, FRONT_JOINTS, VALID_PROPS };
