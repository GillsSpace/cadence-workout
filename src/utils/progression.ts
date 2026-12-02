import {
  EXERCISES,
  MOVEMENT_FAMILIES,
  resolveActiveExercise,
} from '../data/exercises';
import {
  CompletedSession,
  DayPlan,
  Exercise,
  FamilyProgress,
  MovementFamilyId,
  PrescriptionMode,
  SessionFeel,
  UserState,
} from '../types';

const STORAGE_KEY = 'cadence_pwa_state_v1';

export function getLocalDateISO(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createInitialUserState(): UserState {
  // Tailored out-of-the-box to the user's Intermediate (5-20 push-ups) dorm profile
  const initialFamilies: Record<MovementFamilyId, FamilyProgress> = {
    'horizontal-push': { tier: 2, xp: 20, bonusOffset: 0, sessionsCompleted: 0 },
    'vertical-push': { tier: 2, xp: 15, bonusOffset: 0, sessionsCompleted: 0 },
    'zero-bar-pull': { tier: 2, xp: 20, bonusOffset: 0, sessionsCompleted: 0 },
    'quad-wall-squat': { tier: 2, xp: 20, bonusOffset: 0, sessionsCompleted: 0 },
    'posterior-hinge': { tier: 2, xp: 15, bonusOffset: 0, sessionsCompleted: 0 },
    'core-control': { tier: 2, xp: 20, bonusOffset: 0, sessionsCompleted: 0 },
  };

  return {
    onboarded: true,
    baselineCalibrated: false,
    quietMode: false,
    soundEnabled: true,
    hapticsEnabled: true,
    theme: 'warm-light',
    weeklyGoalDays: 5,
    currentCycleDay: 1,
    familyProgress: initialFamilies,
    history: [],
  };
}

export function loadUserState(): UserState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialUserState();
    const parsed = JSON.parse(raw) as Partial<UserState>;
    const defaults = createInitialUserState();
    return {
      ...defaults,
      ...parsed,
      familyProgress: {
        ...defaults.familyProgress,
        ...(parsed.familyProgress || {}),
      },
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return createInitialUserState();
  }
}

export function saveUserState(state: UserState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export interface PlayableStep {
  stepIndex: number;
  slotId: string;
  phase: 'warmup' | 'strength' | 'finisher' | 'cooldown';
  blockLabel: string;
  setNumber: number;
  totalSets: number;
  exercise: Exercise;
  wasQuietSwapped: boolean;
  originalExerciseName?: string;
  familyId?: MovementFamilyId;
  tier?: 1 | 2 | 3 | 4;
  target: number;
  mode: PrescriptionMode;
  restAfterSeconds: number;
  note?: string;
}

export function resolveFamilyExercise(
  familyId: MovementFamilyId,
  progress: FamilyProgress
): Exercise {
  const family = MOVEMENT_FAMILIES[familyId];
  const exId = family.tierExerciseIds[progress.tier - 1];
  return EXERCISES[exId] || EXERCISES['strict-pushup'];
}

export function computeTargetForExercise(
  exercise: Exercise,
  progress?: FamilyProgress,
  overrideTarget?: number
): number {
  if (overrideTarget !== undefined) return overrideTarget;
  if (!progress) return exercise.defaultTarget;
  const stepUnit = exercise.mode === 'seconds' ? 5 : 2;
  const raw = exercise.defaultTarget + progress.bonusOffset * stepUnit;
  return Math.max(exercise.minTarget, Math.min(exercise.maxTarget, raw));
}

export function buildWorkoutSteps(
  day: DayPlan,
  state: UserState,
  isRescueMode: boolean
): PlayableStep[] {
  const rawSlots = isRescueMode
    ? day.slots.filter((s) => s.includeInRescue)
    : day.slots;

  const steps: PlayableStep[] = [];

  // Interleave consecutive same-phase strength pairs as Antagonist Supersets when sets match!
  let i = 0;
  while (i < rawSlots.length) {
    const slotA = rawSlots[i];
    const slotB = rawSlots[i + 1];

    const setsA = isRescueMode ? 1 : slotA.sets;

    const canSuperset =
      !isRescueMode &&
      slotB &&
      slotA.phase === 'strength' &&
      slotB.phase === 'strength' &&
      slotA.sets === slotB.sets &&
      slotA.sets > 1;

    if (canSuperset) {
      for (let s = 1; s <= setsA; s++) {
        steps.push(createStepFromSlot(slotA, s, setsA, state, `Superset · Round ${s}/${setsA}`));
        steps.push(createStepFromSlot(slotB, s, setsA, state, `Superset · Round ${s}/${setsA}`));
      }
      i += 2;
    } else {
      for (let s = 1; s <= setsA; s++) {
        steps.push(createStepFromSlot(slotA, s, setsA, state));
      }
      i += 1;
    }
  }

  // Zero out rest after the very final step of the workout
  return steps.map((st, idx) => ({
    ...st,
    stepIndex: idx,
    restAfterSeconds: idx === steps.length - 1 ? 0 : isRescueMode ? Math.min(20, st.restAfterSeconds) : st.restAfterSeconds,
  }));
}

function createStepFromSlot(
  slot: DayPlan['slots'][number],
  setNumber: number,
  totalSets: number,
  state: UserState,
  supersetLabel?: string
): PlayableStep {
  let baseExercise: Exercise;
  let progress: FamilyProgress | undefined;

  if (slot.familyId) {
    progress = state.familyProgress[slot.familyId];
    baseExercise = resolveFamilyExercise(slot.familyId, progress);
  } else {
    baseExercise = EXERCISES[slot.exerciseId || 'strict-pushup'] || EXERCISES['strict-pushup'];
  }

  const resolved = resolveActiveExercise(baseExercise.id, state.quietMode);
  const wasQuietSwapped = resolved.id !== baseExercise.id;
  const target = computeTargetForExercise(resolved, progress, slot.overrideTarget);

  return {
    stepIndex: 0,
    slotId: slot.id,
    phase: slot.phase,
    blockLabel: supersetLabel || slot.blockLabel || slot.phase.toUpperCase(),
    setNumber,
    totalSets,
    exercise: resolved,
    wasQuietSwapped,
    originalExerciseName: wasQuietSwapped ? baseExercise.shortName || baseExercise.name : undefined,
    familyId: slot.familyId,
    tier: progress?.tier,
    target,
    mode: slot.overrideMode || resolved.mode,
    restAfterSeconds: slot.restSeconds,
    note: slot.note,
  };
}

// Apply Automatic Progressive Overload on Workout Completion
export function applySessionCompletion(
  prevState: UserState,
  params: {
    day: DayPlan;
    durationSeconds: number;
    isRescueMode: boolean;
    feel: SessionFeel;
    setsCompleted: number;
  }
): { nextState: UserState; sessionRecord: CompletedSession } {
  const { day, durationSeconds, isRescueMode, feel, setsCompleted } = params;

  const familiesSet = new Set<MovementFamilyId>();
  day.slots.forEach((s) => {
    if (s.familyId && (!isRescueMode || s.includeInRescue)) {
      familiesSet.add(s.familyId);
    }
  });
  const familiesTrained = Array.from(familiesSet);
  const unlockedUpgrades: string[] = [];

  const nextFamilyProgress = { ...prevState.familyProgress };

  familiesTrained.forEach((famId) => {
    const curr = { ...nextFamilyProgress[famId] };
    const familyMeta = MOVEMENT_FAMILIES[famId];
    const currEx = resolveFamilyExercise(famId, curr);
    const stepUnit = currEx.mode === 'seconds' ? 5 : 2;

    curr.sessionsCompleted += 1;

    // XP & Overload gain based on RPE/Feel
    const xpGain = isRescueMode
      ? 14
      : feel === 'easy'
        ? 42
        : feel === 'solid'
          ? 28
          : 18;

    if (!isRescueMode) {
      if (feel === 'easy') {
        curr.bonusOffset += 1;
      } else if (feel === 'solid' && curr.sessionsCompleted % 2 === 0) {
        curr.bonusOffset += 1;
      }
    }

    curr.xp += xpGain;

    const currentTarget = currEx.defaultTarget + curr.bonusOffset * stepUnit;
    const reachedTopOfTier = currentTarget >= currEx.maxTarget || curr.xp >= 100;

    if (curr.tier < 4 && reachedTopOfTier && feel !== 'tough') {
      curr.tier = (curr.tier + 1) as 1 | 2 | 3 | 4;
      curr.xp = 15;
      curr.bonusOffset = 0;
      const newEx = resolveFamilyExercise(famId, curr);
      unlockedUpgrades.push(`${familyMeta.name} → Tier ${curr.tier}: ${newEx.shortName || newEx.name}`);
    } else {
      curr.xp = Math.min(99, curr.xp);
      if (currentTarget > currEx.maxTarget) {
        curr.bonusOffset = Math.max(
          0,
          Math.floor((currEx.maxTarget - currEx.defaultTarget) / stepUnit)
        );
      }
    }

    nextFamilyProgress[famId] = curr;
  });

  const nextDay = ((day.dayNumber % 7) + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7;

  const sessionRecord: CompletedSession = {
    id: `sess_${Date.now()}`,
    dateISO: getLocalDateISO(),
    timestamp: Date.now(),
    dayNumber: day.dayNumber,
    dayTitle: day.title,
    durationSeconds,
    isRescueMode,
    wasQuietMode: prevState.quietMode,
    feel,
    setsCompleted,
    familiesTrained,
    unlockedUpgrades,
  };

  const nextState: UserState = {
    ...prevState,
    currentCycleDay: nextDay,
    familyProgress: nextFamilyProgress,
    history: [sessionRecord, ...prevState.history],
  };

  return { nextState, sessionRecord };
}

// Forgiving Habit Rhythm & Grace Streak Calculator
// Allows up to 2 Grace/Rest days per rolling 7 days without breaking momentum!
export interface RhythmMetrics {
  completedThisWeek: number;
  weeklyGoal: number;
  forgivingStreakDays: number;
  graceShieldsActive: number;
  trainedToday: boolean;
  totalSessions: number;
  totalMinutes: number;
  last14Days: Array<{
    dateISO: string;
    dayLetter: string;
    completed: boolean;
    isRescue: boolean;
    isToday: boolean;
  }>;
}

export function computeRhythmMetrics(state: UserState): RhythmMetrics {
  const byDate = new Map<string, CompletedSession[]>();
  state.history.forEach((s) => {
    const arr = byDate.get(s.dateISO) || [];
    arr.push(s);
    byDate.set(s.dateISO, arr);
  });

  const today = new Date();
  const todayISO = getLocalDateISO(today);
  const trainedToday = byDate.has(todayISO);

  // Rolling 7-day count (or current Monday-Sunday week; let's check Monday-Sunday + rolling!)
  const dayOfWeek = (today.getDay() + 6) % 7; // Mon=0..Sun=6
  let completedThisWeek = 0;
  for (let offset = 0; offset <= dayOfWeek; offset++) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    if (byDate.has(getLocalDateISO(d))) {
      completedThisWeek += 1;
    }
  }

  // Forgiving streak: walks backward day-by-day; allows single rest days (up to 2 rest days per 7 days) as long as never missing 2 days in a row!
  let streak = 0;
  let consecutiveMisses = 0;
  let graceUsed = 0;

  for (let back = 0; back < 365; back++) {
    const d = new Date(today);
    d.setDate(today.getDate() - back);
    const iso = getLocalDateISO(d);
    if (byDate.has(iso)) {
      streak += 1;
      consecutiveMisses = 0;
    } else {
      if (back === 0) {
        // Haven't trained yet today — doesn't count against streak!
        continue;
      }
      consecutiveMisses += 1;
      if (consecutiveMisses <= 1 && streak > 0) {
        // Grace rest day! Check if there is an earlier workout right before this rest day
        const prevD = new Date(today);
        prevD.setDate(today.getDate() - (back + 1));
        if (byDate.has(getLocalDateISO(prevD))) {
          graceUsed += 1;
          continue;
        }
      }
      break;
    }
  }

  const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const last14Days = [];
  for (let back = 13; back >= 0; back--) {
    const d = new Date(today);
    d.setDate(today.getDate() - back);
    const iso = getLocalDateISO(d);
    const sessions = byDate.get(iso) || [];
    last14Days.push({
      dateISO: iso,
      dayLetter: dayLetters[d.getDay()],
      completed: sessions.length > 0,
      isRescue: sessions.length > 0 && sessions.every((x) => x.isRescueMode),
      isToday: back === 0,
    });
  }

  const totalSeconds = state.history.reduce((acc, s) => acc + s.durationSeconds, 0);

  return {
    completedThisWeek,
    weeklyGoal: state.weeklyGoalDays,
    forgivingStreakDays: streak,
    graceShieldsActive: Math.max(0, 2 - Math.min(2, graceUsed)),
    trainedToday,
    totalSessions: state.history.length,
    totalMinutes: Math.max(state.history.length > 0 ? 1 : 0, Math.round(totalSeconds / 60)),
    last14Days,
  };
}
