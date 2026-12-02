import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  ChevronRight,
  Flame,
  Info,
  Mountain,
  Pause,
  Play,
  Plus,
  SkipForward,
  Sparkles,
   Sprout,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { DayPlan, Exercise, SessionFeel, UserState } from '../types';
import { releaseScreenWakeLock, requestScreenWakeLock, triggerCue } from '../utils/device';
import { buildWorkoutSteps } from '../utils/progression';
import { ExerciseFigure } from './ExerciseFigure';

interface WorkoutPlayerProps {
  day: DayPlan;
  isRescueMode: boolean;
  userState: UserState;
  onToggleQuietMode: () => void;
  onToggleSound: () => void;
  onInspectExercise: (ex: Exercise) => void;
  onFinishSession: (params: {
    durationSeconds: number;
    feel: SessionFeel;
    setsCompleted: number;
  }) => string[]; // returns unlocked upgrades
  onCancel: () => void;
}

export const WorkoutPlayer: React.FC<WorkoutPlayerProps> = ({
  day,
  isRescueMode,
  userState,
  onToggleQuietMode,
  onToggleSound,
  onInspectExercise,
  onFinishSession,
  onCancel,
}) => {
  const steps = useMemo(
    () => buildWorkoutSteps(day, userState, isRescueMode),
    [day, userState, isRescueMode]
  );

  const [stepIdx, setStepIdx] = useState(0);
  const [stage, setStage] = useState<'work' | 'rest' | 'summary' | 'celebrate'>('work');
  const [paused, setPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [setsCompleted, setSetsCompleted] = useState(0);
  const [confirmExit, setConfirmExit] = useState(false);

  const currentStep = steps[Math.min(stepIdx, steps.length - 1)];
  const nextStep = stepIdx + 1 < steps.length ? steps[stepIdx + 1] : null;

  const [timerSec, setTimerSec] = useState<number>(() =>
    currentStep?.mode === 'seconds' ? currentStep.target : 0
  );
  const [timerTotal, setTimerTotal] = useState<number>(() =>
    currentStep?.mode === 'seconds' ? currentStep.target : 1
  );

  const [selectedFeel, setSelectedFeel] = useState<SessionFeel>('solid');
  const [unlockedUpgrades, setUnlockedUpgrades] = useState<string[]>([]);

  // Wake Lock on mount
  useEffect(() => {
    requestScreenWakeLock();
    return () => {
      releaseScreenWakeLock();
    };
  }, []);

  // Total workout elapsed clock
  useEffect(() => {
    if (stage === 'summary' || stage === 'celebrate' || paused) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [stage, paused]);

  // Reset work timer whenever stepIdx changes into work mode
  useEffect(() => {
    if (stage === 'work' && currentStep) {
      if (currentStep.mode === 'seconds') {
        setTimerSec(currentStep.target);
        setTimerTotal(currentStep.target);
      } else {
        setTimerSec(0);
        setTimerTotal(1);
      }
    }
  }, [stepIdx, stage, currentStep?.mode, currentStep?.target]);

  const advanceFromWork = () => {
    setSetsCompleted((c) => c + 1);
    if (stepIdx >= steps.length - 1) {
      triggerCue('complete', userState.soundEnabled, userState.hapticsEnabled);
      setStage('summary');
      return;
    }

    if (currentStep.restAfterSeconds > 0) {
      triggerCue('rest', userState.soundEnabled, userState.hapticsEnabled);
      setStage('rest');
      setTimerSec(currentStep.restAfterSeconds);
      setTimerTotal(currentStep.restAfterSeconds);
      setPaused(false);
    } else {
      triggerCue('go', userState.soundEnabled, userState.hapticsEnabled);
      setStepIdx((i) => i + 1);
      setStage('work');
    }
  };

  const advanceFromRest = () => {
    triggerCue('go', userState.soundEnabled, userState.hapticsEnabled);
    setStepIdx((i) => i + 1);
    setStage('work');
    setPaused(false);
  };

  // Active countdown ticker for timed exercises and rest periods
  useEffect(() => {
    if (paused) return;
    const shouldTick =
      stage === 'rest' || (stage === 'work' && currentStep?.mode === 'seconds');
    if (!shouldTick) return;

    const id = window.setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          return 0;
        }
        const nextVal = prev - 1;
        // 3-2-1 audio/haptic countdown
        if (nextVal <= 3 && nextVal >= 1) {
          triggerCue('tick', userState.soundEnabled, userState.hapticsEnabled);
        }
        // Halfway chime for unilateral timed sets
        if (
          stage === 'work' &&
          currentStep?.exercise.unilateral &&
          nextVal === Math.floor(timerTotal / 2)
        ) {
          triggerCue('go', userState.soundEnabled, userState.hapticsEnabled);
        }
        return nextVal;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [
    paused,
    stage,
    currentStep?.mode,
    currentStep?.exercise.unilateral,
    timerTotal,
    userState.soundEnabled,
    userState.hapticsEnabled,
  ]);

  // Trigger transition when timer hits 0
  useEffect(() => {
    if (timerSec !== 0) return;
    if (stage === 'rest') {
      advanceFromRest();
    } else if (stage === 'work' && currentStep?.mode === 'seconds') {
      advanceFromWork();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerSec]);

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleSaveFinish = () => {
    triggerCue('complete', userState.soundEnabled, userState.hapticsEnabled);
    const upgrades = onFinishSession({
      durationSeconds: Math.max(60, elapsedSec),
      feel: selectedFeel,
      setsCompleted: Math.max(1, setsCompleted),
    });
    if (upgrades.length > 0) {
      setUnlockedUpgrades(upgrades);
      setStage('celebrate');
    } else {
      onCancel();
    }
  };

  const progressPct =
    stage === 'summary' || stage === 'celebrate'
      ? 100
      : Math.round(((stepIdx + (stage === 'rest' ? 0.5 : 0)) / steps.length) * 100);

  // ========================
  // SUMMARY & LEVEL-UP VIEW
  // ========================
  if (stage === 'summary' || stage === 'celebrate') {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'var(--bg-canvas)',
          zIndex: 80,
          overflowY: 'auto',
        }}
      >
        <div
          className="app-shell animate-in"
          style={{ padding: '24px 20px calc(32px + var(--safe-bottom))' }}
        >
          {stage === 'summary' ? (
            <>
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: '22px',
                  background: 'var(--sage-soft)',
                  border: '1px solid var(--sage-border)',
                  color: 'var(--sage-deep)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '16px',
                }}
              >
                <Check size={32} strokeWidth={2.5} />
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                <span className="pill pill-sage">Session Complete</span>
                {isRescueMode && (
                  <span className="pill pill-ochre">
                    <Zap size={12} /> 5-Min Rescue Kept Rhythm Alive!
                  </span>
                )}
              </div>

              <h1 className="font-display" style={{ fontSize: '1.75rem', marginBottom: '6px' }}>
                {day.title}
              </h1>
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.92rem', margin: '0 0 20px' }}>
                Consistency compounds. Every dorm session deposits strength and protects your daily
                identity.
              </p>

              {/* Quick Stats */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px',
                  marginBottom: '22px',
                }}
              >
                <div className="card" style={{ padding: '14px 16px' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                    ACTIVE TIME
                  </div>
                  <div
                    className="font-mono"
                    style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: '2px' }}
                  >
                    {formatClock(elapsedSec)}
                  </div>
                </div>
                <div className="card" style={{ padding: '14px 16px' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                    SETS LOGGED
                  </div>
                  <div
                    className="font-mono"
                    style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: '2px' }}
                  >
                    {setsCompleted} sets
                  </div>
                </div>
              </div>

              {/* Automatic Progressive Overload Check-In */}
              <div style={{ marginBottom: '24px' }}>
                <h2 style={{ fontSize: '0.96rem', marginBottom: '4px' }}>
                  How did today’s targets feel?
                </h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', margin: '0 0 12px' }}>
                  Cadence automatically tunes your next session’s reps, hold times, and calisthenics
                  tier.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {[
                    {
                      id: 'easy' as SessionFeel,
                      label: 'Cruised — Had 3+ Reps Left',
                      desc: 'Fast-tracks +reps/+sec & next calisthenics tier (+42 XP)',
                      icon: <Sprout size={20} />,
                      tone: 'var(--sage)',
                      bg: 'var(--sage-soft)',
                    },
                    {
                      id: 'solid' as SessionFeel,
                      label: 'Sweet Spot — Clean Challenge',
                      desc: 'Steady progressive overload & mastery (+28 XP)',
                      icon: <Flame size={20} />,
                      tone: 'var(--terracotta)',
                      bg: 'var(--terracotta-soft)',
                    },
                    {
                      id: 'tough' as SessionFeel,
                      label: 'Max Effort — Spicy Finish',
                      desc: 'Consolidates current targets so form stays sharp (+18 XP)',
                      icon: <Mountain size={20} />,
                      tone: 'var(--ochre)',
                      bg: 'var(--ochre-soft)',
                    },
                  ].map((opt) => {
                    const active = selectedFeel === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedFeel(opt.id)}
                        style={{
                          textAlign: 'left',
                          padding: '14px 16px',
                          borderRadius: '18px',
                          background: active ? opt.bg : 'var(--bg-surface)',
                          border: `2px solid ${active ? opt.tone : 'var(--border-subtle)'}`,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '12px',
                        }}
                      >
                        <div
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: '12px',
                            background: opt.bg,
                            color: opt.tone,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {opt.icon}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{opt.label}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                            {opt.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                className="btn-primary"
                onClick={handleSaveFinish}
                style={{ width: '100%' }}
              >
                <Sparkles size={18} /> Log Workout & Update Mastery
              </button>
            </>
          ) : (
            /* Tier Promotion Celebration Screen */
            <div style={{ textAlign: 'center', paddingTop: '28px' }}>
              <div
                style={{
                  width: 78,
                  height: 78,
                  borderRadius: '26px',
                  background: 'var(--ochre-soft)',
                  border: '2px solid var(--ochre)',
                  color: 'var(--ochre-deep)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 18px',
                }}
              >
                <Award size={40} />
              </div>
              <span className="pill pill-ochre" style={{ marginBottom: '10px' }}>
                New Calisthenics Tier Unlocked!
              </span>
              <h1 className="font-display" style={{ fontSize: '1.8rem', marginBottom: '10px' }}>
                Strength Upgraded
              </h1>
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.92rem', marginBottom: '22px' }}>
                Your consistency unlocked harder mechanical leverage for your next dorm workout:
              </p>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  marginBottom: '28px',
                }}
              >
                {unlockedUpgrades.map((up) => (
                  <div
                    key={up}
                    className="card"
                    style={{
                      padding: '15px 18px',
                      borderLeft: '4px solid var(--terracotta)',
                      fontWeight: 700,
                      fontSize: '0.95rem',
                    }}
                  >
                    {up}
                  </div>
                ))}
              </div>

              <button
                type="button"
                className="btn-primary"
                onClick={onCancel}
                style={{ width: '100%' }}
              >
                Back to Dashboard <ChevronRight size={18} />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ========================
  // ACTIVE WORK / REST VIEW
  // ========================
  const isHalfwaySwitch =
    stage === 'work' &&
    currentStep.mode === 'seconds' &&
    currentStep.exercise.unilateral &&
    timerSec <= Math.floor(timerTotal / 2);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--bg-canvas)',
        zIndex: 80,
        overflowY: 'auto',
      }}
    >
      <div
        className="app-shell"
        style={{
          padding: 'max(12px, var(--safe-top)) 16px calc(24px + var(--safe-bottom))',
          minHeight: '100dvh',
          justifyContent: 'space-between',
        }}
      >
        {/* Top Controls Bar */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              marginBottom: '10px',
            }}
          >
            <button
              type="button"
              onClick={() => setConfirmExit(true)}
              aria-label="Exit workout"
              style={{
                width: 38,
                height: 38,
                borderRadius: '12px',
                background: 'var(--bg-linen)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={18} />
            </button>

            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                STEP {stepIdx + 1} OF {steps.length} · {formatClock(elapsedSec)}
              </div>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
                {isRescueMode ? `⚡ Rescue · ${day.title}` : day.title}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                onClick={onToggleQuietMode}
                title="Toggle Quiet Neighbor Mode"
                style={{
                  padding: '0 10px',
                  height: 38,
                  borderRadius: '12px',
                  background: userState.quietMode ? 'var(--eucalyptus-soft)' : 'var(--bg-linen)',
                  color: userState.quietMode ? 'var(--eucalyptus-deep)' : 'var(--ink-secondary)',
                  border: `1px solid ${
                    userState.quietMode ? 'var(--eucalyptus-border)' : 'var(--border-subtle)'
                  }`,
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <VolumeX size={14} />
                {userState.quietMode ? 'Quiet' : 'Std'}
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                aria-label="Toggle audio cues"
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: '12px',
                  background: 'var(--bg-linen)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: userState.soundEnabled ? 'var(--ink-primary)' : 'var(--ink-muted)',
                }}
              >
                {userState.soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>
            </div>
          </div>

          {/* Progress Rail */}
          <div
            style={{
              height: 6,
              borderRadius: 99,
              background: 'var(--bg-sand)',
              overflow: 'hidden',
              marginBottom: '14px',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${progressPct}%`,
                background: stage === 'rest' ? 'var(--sage)' : 'var(--terracotta)',
                borderRadius: 99,
                transition: 'width 0.3s ease',
              }}
            />
          </div>

          {stage === 'work' ? (
            <div className="animate-in" key={`work-${stepIdx}`}>
              {/* Phase & Set Chips */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '6px',
                  marginBottom: '8px',
                }}
              >
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <span className="pill pill-terracotta">{currentStep.blockLabel}</span>
                  {currentStep.totalSets > 1 && (
                    <span className="pill pill-neutral">
                      Set {currentStep.setNumber}/{currentStep.totalSets}
                    </span>
                  )}
                  {currentStep.tier && (
                    <span className="pill pill-ochre">Tier {currentStep.tier}</span>
                  )}
                  {currentStep.wasQuietSwapped && (
                    <span className="pill pill-eucalyptus">Quiet Swap</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onInspectExercise(currentStep.exercise)}
                  className="pill pill-sage"
                >
                  <Info size={13} /> Form Guide
                </button>
              </div>

              {/* Exercise Title */}
              <h1
                className="font-display"
                style={{ fontSize: '1.5rem', lineHeight: 1.18, marginBottom: '10px' }}
              >
                {currentStep.exercise.name}
              </h1>

              {/* Animated SVG Demonstration */}
              <ExerciseFigure
                poseId={currentStep.exercise.poseId}
                breathCue={currentStep.exercise.breathCue}
                paused={paused}
                showControls={true}
              />

              {/* Prescription Box (Timer OR Rep Counter) */}
              <div
                className="card"
                style={{
                  marginTop: '12px',
                  padding: '14px 16px',
                  textAlign: 'center',
                }}
              >
                {currentStep.mode === 'seconds' ? (
                  <>
                    {currentStep.exercise.unilateral && (
                      <div
                        style={{
                          marginBottom: '4px',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          color: isHalfwaySwitch ? 'var(--terracotta-deep)' : 'var(--sage-deep)',
                        }}
                      >
                        {isHalfwaySwitch
                          ? '⇄ SECOND SIDE NOW!'
                          : `FIRST SIDE · Switch @ ${Math.floor(timerTotal / 2)}s`}
                      </div>
                    )}
                    <div
                      className="font-mono"
                      style={{
                        fontSize: '2.7rem',
                        fontWeight: 700,
                        lineHeight: 1.05,
                        color: timerSec <= 5 ? 'var(--terracotta)' : 'var(--ink-primary)',
                      }}
                    >
                      {formatClock(timerSec)}
                    </div>
                    <div
                      style={{
                        fontSize: '0.8rem',
                        color: 'var(--ink-secondary)',
                        marginTop: '4px',
                      }}
                    >
                      {currentStep.exercise.tempoCue}
                    </div>
                  </>
                ) : (
                  <>
                    <div
                      className="font-mono"
                      style={{
                        fontSize: '2.45rem',
                        fontWeight: 700,
                        lineHeight: 1.08,
                        color: 'var(--ink-primary)',
                      }}
                    >
                      {currentStep.exercise.unilateral
                        ? `${Math.ceil(currentStep.target / 2)} L + ${Math.ceil(
                            currentStep.target / 2
                          )} R`
                        : `${currentStep.target} reps`}
                    </div>
                    <div
                      style={{
                        fontSize: '0.8rem',
                        color: 'var(--ink-secondary)',
                        marginTop: '4px',
                      }}
                    >
                      {currentStep.exercise.tempoCue}
                    </div>
                  </>
                )}
              </div>

              {/* Essential Form Cue Reminders right on screen */}
              <div
                style={{
                  marginTop: '10px',
                  padding: '10px 14px',
                  borderRadius: '16px',
                  background: 'var(--bg-linen)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '0.82rem',
                  color: 'var(--ink-secondary)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '5px',
                }}
              >
                {currentStep.exercise.formCues.slice(0, 2).map((cue, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <span style={{ color: 'var(--sage)', fontWeight: 800 }}>•</span>
                    <span>{cue}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* ======================== */
            /* REST STATE               */
            /* ======================== */
            <div className="animate-in" key={`rest-${stepIdx}`}>
              <div
                style={{
                  padding: '22px 18px',
                  borderRadius: '26px',
                  background: 'var(--sage-soft)',
                  border: '1px solid var(--sage-border)',
                  textAlign: 'center',
                  marginBottom: '14px',
                }}
              >
                <span className="pill pill-sage" style={{ marginBottom: '8px' }}>
                  Recover & Breathe Nasally
                </span>
                <div
                  className="font-mono"
                  style={{
                    fontSize: '3.2rem',
                    fontWeight: 700,
                    color: 'var(--sage-deep)',
                    lineHeight: 1.05,
                  }}
                >
                  {formatClock(timerSec)}
                </div>
                <p
                  style={{
                    fontSize: '0.84rem',
                    color: 'var(--ink-secondary)',
                    margin: '8px 0 14px',
                  }}
                >
                  Shake out tension. Long 4-second exhales lower heart rate fast.
                </p>

                <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setTimerSec((s) => Math.max(1, s - 10))}
                    style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                  >
                    -10s
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setTimerSec((s) => s + 15);
                      setTimerTotal((t) => t + 15);
                    }}
                    style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                  >
                    <Plus size={14} /> 15s
                  </button>
                </div>
              </div>

              {/* Up Next Preview */}
              {nextStep && (
                <div className="card" style={{ padding: '14px' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '8px',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '0.73rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        color: 'var(--ink-muted)',
                      }}
                    >
                      Up Next · {nextStep.blockLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspectExercise(nextStep.exercise)}
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        color: 'var(--terracotta-deep)',
                      }}
                    >
                      Form Details →
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <div style={{ width: 112, flexShrink: 0 }}>
                      <ExerciseFigure poseId={nextStep.exercise.poseId} compact />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.98rem', lineHeight: 1.25 }}>
                        {nextStep.exercise.name}
                      </div>
                      <div
                        className="font-mono"
                        style={{
                          fontSize: '0.85rem',
                          color: 'var(--terracotta-deep)',
                          fontWeight: 700,
                          marginTop: '4px',
                        }}
                      >
                        {nextStep.mode === 'seconds'
                          ? `${nextStep.target} sec`
                          : `${nextStep.target} reps`}
                      </div>
                      {nextStep.exercise.usesWall && (
                        <span className="pill pill-sage" style={{ marginTop: '6px' }}>
                          Step near Dorm Wall
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Thumb Action Bar */}
        <div style={{ marginTop: '14px', display: 'flex', gap: '10px' }}>
          {stage === 'work' ? (
            currentStep.mode === 'seconds' ? (
              <>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setPaused((p) => !p)}
                  style={{ flex: 1, padding: '15px' }}
                >
                  {paused ? <Play size={18} /> : <Pause size={18} />}
                  {paused ? 'Resume' : 'Pause'}
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={advanceFromWork}
                  style={{ flex: 1.4, padding: '15px' }}
                >
                  <Check size={19} /> Done Early
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn-primary"
                onClick={advanceFromWork}
                style={{ width: '100%', padding: '17px', fontSize: '1.03rem' }}
              >
                <Check size={20} strokeWidth={2.5} /> Complete Set
              </button>
            )
          ) : (
            <button
              type="button"
              className="btn-sage"
              onClick={advanceFromRest}
              style={{ width: '100%', padding: '16px', fontSize: '1rem' }}
            >
              <SkipForward size={18} /> Start Next Set Now
            </button>
          )}
        </div>
      </div>

      {/* Exit Confirmation Overlay */}
      {confirmExit && (
        <div
          onClick={() => setConfirmExit(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(26, 21, 17, 0.5)',
            zIndex: 95,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            className="card animate-in"
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: '340px', padding: '20px' }}
          >
            <h3 className="font-display" style={{ fontSize: '1.2rem', marginBottom: '6px' }}>
              End workout early?
            </h3>
            <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', margin: '0 0 16px' }}>
              {setsCompleted >= 2
                ? `You've already knocked out ${setsCompleted} sets—you can still log partial credit toward your habit rhythm!`
                : 'Tip: On low-energy days, try the 5-Minute Rescue Mode on the home card.'}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {setsCompleted >= 2 && (
                <button
                  type="button"
                  className="btn-sage"
                  onClick={() => {
                    setConfirmExit(false);
                    setStage('summary');
                  }}
                >
                  Log {setsCompleted} Completed Sets
                </button>
              )}
              <button type="button" className="btn-secondary" onClick={onCancel}>
                Discard & Exit
              </button>
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                style={{ padding: '8px', fontSize: '0.85rem', fontWeight: 600 }}
              >
                Keep Going
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
