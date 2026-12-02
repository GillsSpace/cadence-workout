export type MovementFamilyId =
  | 'horizontal-push'
  | 'vertical-push'
  | 'zero-bar-pull'
  | 'quad-wall-squat'
  | 'posterior-hinge'
  | 'core-control';

export type ExerciseCategory =
  | 'warmup'
  | 'strength'
  | 'conditioning'
  | 'mobility';

export type AnimationPoseId =
  | 'pushup'
  | 'incline-pushup'
  | 'diamond-pushup'
  | 'archer-pushup'
  | 'pike-pushup'
  | 'wall-handstand'
  | 'wall-angel'
  | 'prone-ytw'
  | 'back-widow'
  | 'self-curl'
  | 'squat'
  | 'split-squat'
  | 'shrimp-squat'
  | 'wall-sit'
  | 'wall-calf'
  | 'glute-bridge'
  | 'hamstring-walkout'
  | 'single-leg-bridge'
  | 'dead-bug'
  | 'plank'
  | 'bear-hover'
  | 'hollow-hold'
  | 'jumping-jack'
  | 'step-jack'
  | 'burpee-sprawl'
  | 'walkout-sprawl'
  | 'mountain-climber'
  | 'skater-hop'
  | 'curtsy-pulse'
  | 'lunge-twist'
  | 'cat-cow'
  | 'deep-squat-pry';

export type PrescriptionMode = 'reps' | 'seconds';

export interface Exercise {
  id: string;
  name: string;
  shortName?: string;
  category: ExerciseCategory;
  familyId?: MovementFamilyId;
  tier?: 1 | 2 | 3 | 4;
  poseId: AnimationPoseId;
  mode: PrescriptionMode;
  defaultTarget: number; // reps or seconds
  minTarget: number;
  maxTarget: number;
  unilateral?: boolean; // e.g., per side cue
  usesWall?: boolean;
  isHighImpact?: boolean;
  quietSwapId?: string; // ID of silent exercise when Quiet Mode is ON
  primaryMuscles: string[];
  secondaryMuscles?: string[];
  tempoCue: string; // e.g. "2s down · 1s pause · crisp drive"
  breathCue: {
    eccentric: string;
    concentric: string;
  };
  setupSteps: string[];
  formCues: string[];
  commonMistake: string;
  carpetTip?: string;
}

export interface WorkoutSlot {
  id: string;
  phase: 'warmup' | 'strength' | 'finisher' | 'cooldown';
  blockLabel?: string; // e.g., "Superset A · Round 1/3"
  /** Either a specific exerciseId OR a dynamic MovementFamilyId resolved from user's current tier */
  exerciseId?: string;
  familyId?: MovementFamilyId;
  sets: number;
  restSeconds: number;
  overrideTarget?: number;
  overrideMode?: PrescriptionMode;
  note?: string;
  includeInRescue?: boolean; // Included when 5-Min Rescue Mode is selected
}

export interface DayPlan {
  dayNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  id: string;
  title: string;
  subtitle: string;
  accentTone: 'terracotta' | 'sage' | 'ochre' | 'eucalyptus';
  estimatedMinutes: number;
  rescueMinutes: number;
  focusTags: string[];
  whyItWorks: string;
  isOptionalReset?: boolean;
  slots: WorkoutSlot[];
}

export type SessionFeel = 'easy' | 'solid' | 'tough';

export interface FamilyProgress {
  tier: 1 | 2 | 3 | 4;
  xp: number; // 0..100 toward next tier unlock (or mastery stars at tier 4)
  bonusOffset: number; // +reps or +seconds added via micro progressive overload before tier-up
  sessionsCompleted: number;
}

export interface CompletedSession {
  id: string;
  dateISO: string; // YYYY-MM-DD local
  timestamp: number;
  dayNumber: number;
  dayTitle: string;
  durationSeconds: number;
  isRescueMode: boolean;
  wasQuietMode: boolean;
  feel: SessionFeel;
  setsCompleted: number;
  familiesTrained: MovementFamilyId[];
  unlockedUpgrades: string[];
}

export interface UserState {
  onboarded: boolean;
  baselineCalibrated: boolean;
  quietMode: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  theme: 'warm-light' | 'warm-dusk';
  weeklyGoalDays: number; // default 5
  currentCycleDay: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  familyProgress: Record<MovementFamilyId, FamilyProgress>;
  history: CompletedSession[];
}
