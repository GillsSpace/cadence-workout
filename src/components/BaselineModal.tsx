import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Gauge,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { MOVEMENT_FAMILIES } from '../data/exercises';
import { FamilyProgress, MovementFamilyId, UserState } from '../types';
import { releaseScreenWakeLock, requestScreenWakeLock, triggerCue } from '../utils/device';
import { computeTargetForExercise, resolveFamilyExercise } from '../utils/progression';
import { ExerciseFigure } from './ExerciseFigure';

interface BaselineModalProps {
  open: boolean;
  state: UserState;
  onSave: (nextFamilies: Record<MovementFamilyId, FamilyProgress>) => void;
  onClose: () => void;
}

type WizardStep = 'intro' | 'push' | 'rest-1' | 'wallsit' | 'rest-2' | 'plank' | 'results';

export function calculateCalibratedFamilies(
  prevFamilies: Record<MovementFamilyId, FamilyProgress>,
  pushReps: number,
  wallSitSec: number,
  plankSec: number
): Record<MovementFamilyId, FamilyProgress> {
  const pushTier: 1 | 2 | 3 | 4 =
    pushReps < 6 ? 1 : pushReps <= 17 ? 2 : pushReps <= 27 ? 3 : 4;
  const legTier: 1 | 2 | 3 | 4 =
    wallSitSec < 30 ? 1 : wallSitSec <= 55 ? 2 : wallSitSec <= 80 ? 3 : 4;
  const coreTier: 1 | 2 | 3 | 4 =
    plankSec < 25 ? 1 : plankSec <= 50 ? 2 : plankSec <= 75 ? 3 : 4;

  const pushBonus =
    pushTier === 2 ? Math.max(-1, Math.min(2, Math.round((pushReps - 12) / 3))) : 0;
  const legBonus =
    legTier === 2 ? Math.max(-1, Math.min(2, Math.round((wallSitSec - 45) / 10))) : 0;
  const coreBonus =
    coreTier === 2 ? Math.max(-1, Math.min(2, Math.round((plankSec - 40) / 10))) : 0;

  return {
    'horizontal-push': {
      ...prevFamilies['horizontal-push'],
      tier: pushTier,
      bonusOffset: pushBonus,
      xp: 20,
    },
    'vertical-push': {
      ...prevFamilies['vertical-push'],
      tier: Math.max(1, Math.min(4, pushTier)) as 1 | 2 | 3 | 4,
      bonusOffset: 0,
      xp: 15,
    },
    'zero-bar-pull': {
      ...prevFamilies['zero-bar-pull'],
      tier: pushTier >= 3 ? 3 : pushTier === 1 ? 1 : 2,
      bonusOffset: 0,
      xp: 20,
    },
    'quad-wall-squat': {
      ...prevFamilies['quad-wall-squat'],
      tier: legTier,
      bonusOffset: legBonus,
      xp: 20,
    },
    'posterior-hinge': {
      ...prevFamilies['posterior-hinge'],
      tier: legTier,
      bonusOffset: 0,
      xp: 15,
    },
    'core-control': {
      ...prevFamilies['core-control'],
      tier: coreTier,
      bonusOffset: coreBonus,
      xp: 20,
    },
  };
}

// Built-in 5s Prep Countdown + Live Up-Counter Stopwatch for Wall Sit & Plank tests!
interface TestStopwatchProps {
  valueSec: number;
  onChangeSec: (sec: number) => void;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  setupHint: string;
}

const TestStopwatch: React.FC<TestStopwatchProps> = ({
  valueSec,
  onChangeSec,
  soundEnabled,
  hapticsEnabled,
  setupHint,
}) => {
  const [phase, setPhase] = useState<'idle' | 'prep' | 'running' | 'done'>('idle');
  const [prepLeft, setPrepLeft] = useState(5);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (phase !== 'prep') return;
    const id = window.setInterval(() => {
      setPrepLeft((p) => {
        if (p <= 1) {
          triggerCue('go', soundEnabled, hapticsEnabled);
          setPhase('running');
          setElapsed(0);
          return 0;
        }
        triggerCue('tick', soundEnabled, hapticsEnabled);
        return p - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase, soundEnabled, hapticsEnabled]);

  useEffect(() => {
    if (phase !== 'running') return;
    const id = window.setInterval(() => {
      setElapsed((e) => e + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  const startWithPrep = () => {
    triggerCue('tap', soundEnabled, hapticsEnabled);
    setPrepLeft(5);
    setPhase('prep');
  };

  const stopAndRecord = () => {
    triggerCue('complete', soundEnabled, hapticsEnabled);
    const recorded = Math.max(5, elapsed);
    onChangeSec(recorded);
    setPhase('done');
  };

  const fmt = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div
      className="card-linen"
      style={{
        padding: '14px 16px',
        marginTop: '12px',
        textAlign: 'center',
      }}
    >
      {phase === 'idle' && (
        <>
          <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginBottom: '10px' }}>
            <strong>Built-in Timer:</strong> Tap start for a <strong>5-second countdown</strong> so
            you can set your position before timing begins.
          </div>
          <button
            type="button"
            className="btn-sage"
            onClick={startWithPrep}
            style={{ width: '100%', padding: '13px 16px' }}
          >
            <Play size={17} fill="currentColor" /> Start w/ 5s Setup Countdown
          </button>
        </>
      )}

      {phase === 'prep' && (
        <div>
          <span className="pill pill-ochre" style={{ marginBottom: '6px' }}>
            Get Into Position Now!
          </span>
          <div
            className="font-mono"
            style={{ fontSize: '2.8rem', fontWeight: 700, color: 'var(--ochre-deep)' }}
          >
            {prepLeft}s
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginBottom: '10px' }}>
            {setupHint}
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setPhase('idle')}
            style={{ padding: '8px 14px', fontSize: '0.8rem' }}
          >
            Cancel
          </button>
        </div>
      )}

      {phase === 'running' && (
        <div>
          <span className="pill pill-sage" style={{ marginBottom: '6px' }}>
            Hold Clean Form · Timing Live
          </span>
          <div
            className="font-mono"
            style={{ fontSize: '3rem', fontWeight: 700, color: 'var(--ink-primary)' }}
          >
            {fmt(elapsed)}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', margin: '4px 0 12px' }}>
            Tap Stop the moment your form slips
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={stopAndRecord}
            style={{ width: '100%', padding: '14px' }}
          >
            <Square size={16} fill="currentColor" /> Stop & Record {elapsed}s
          </button>
        </div>
      )}

      {phase === 'done' && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--sage-deep)' }}>
            ✓ Recorded {valueSec}s hold
          </span>
          <button
            type="button"
            onClick={startWithPrep}
            className="pill pill-neutral"
            style={{ padding: '6px 11px' }}
          >
            <RotateCcw size={12} /> Retime
          </button>
        </div>
      )}

      {/* Manual +/- Fine-Tune Always Available */}
      <div
        style={{
          marginTop: '12px',
          paddingTop: '10px',
          borderTop: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', fontWeight: 600 }}>
          Your Score:
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onChangeSec(Math.max(5, valueSec - 5))}
            style={{ padding: '6px 10px' }}
            aria-label="Subtract 5 seconds"
          >
            -5s
          </button>
          <span
            className="font-mono"
            style={{ fontSize: '1.1rem', fontWeight: 700, minWidth: '56px', textAlign: 'center' }}
          >
            {valueSec}s
          </span>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onChangeSec(Math.min(180, valueSec + 5))}
            style={{ padding: '6px 10px' }}
            aria-label="Add 5 seconds"
          >
            +5s
          </button>
        </div>
      </div>
    </div>
  );
};

export const BaselineModal: React.FC<BaselineModalProps> = ({
  open,
  state,
  onSave,
  onClose,
}) => {
  const [mode, setMode] = useState<'guided' | 'quick'>('guided');
  const [step, setStep] = useState<WizardStep>('intro');
  const [pushReps, setPushReps] = useState(12);
  const [wallSitSec, setWallSitSec] = useState(45);
  const [plankSec, setPlankSec] = useState(40);
  const [restLeft, setRestLeft] = useState(45);

  // Keep Pixel screen awake while running baseline tests
  useEffect(() => {
    if (!open) return;
    requestScreenWakeLock();
    return () => {
      releaseScreenWakeLock();
    };
  }, [open]);

  // 45s recovery breather between physical tests
  useEffect(() => {
    if (!open || mode !== 'guided' || (step !== 'rest-1' && step !== 'rest-2')) return;
    const id = window.setInterval(() => {
      setRestLeft((r) => {
        if (r <= 1) {
          triggerCue('go', state.soundEnabled, state.hapticsEnabled);
          setStep(step === 'rest-1' ? 'wallsit' : 'plank');
          return 45;
        }
        if (r <= 4) {
          triggerCue('tick', state.soundEnabled, state.hapticsEnabled);
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [open, mode, step, state.soundEnabled, state.hapticsEnabled]);

  if (!open) return null;

  const previewFamilies = calculateCalibratedFamilies(
    state.familyProgress,
    pushReps,
    wallSitSec,
    plankSec
  );

  const handleApply = () => {
    triggerCue('complete', state.soundEnabled, state.hapticsEnabled);
    onSave(previewFamilies);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(26, 21, 17, 0.56)',
        backdropFilter: 'blur(6px)',
        zIndex: 92,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
      }}
    >
      <div
        className="animate-in"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '460px',
          maxHeight: '92dvh',
          overflowY: 'auto',
          background: 'var(--bg-surface)',
          borderTopLeftRadius: '28px',
          borderTopRightRadius: '28px',
          padding: '18px 20px calc(26px + var(--safe-bottom))',
          border: '1px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-float)',
        }}
      >
        {/* Top Handle & Header */}
        <div
          style={{
            width: 42,
            height: 4,
            borderRadius: 99,
            background: 'var(--border-strong)',
            margin: '0 auto 14px',
          }}
        />

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '12px',
          }}
        >
          <span className="pill pill-ochre">
            <Gauge size={14} /> Dorm Baseline Calibration
          </span>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close baseline test"
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              background: 'var(--bg-linen)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Mode Switcher: Guided Step-by-Step Test vs Quick Enter */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '6px',
            background: 'var(--bg-linen)',
            padding: '4px',
            borderRadius: '14px',
            border: '1px solid var(--border-subtle)',
            marginBottom: '16px',
          }}
        >
          <button
            type="button"
            onClick={() => setMode('guided')}
            style={{
              padding: '8px 10px',
              borderRadius: '10px',
              fontSize: '0.79rem',
              fontWeight: 700,
              background: mode === 'guided' ? 'var(--bg-surface)' : 'transparent',
              color: mode === 'guided' ? 'var(--ink-primary)' : 'var(--ink-muted)',
              boxShadow: mode === 'guided' ? 'var(--shadow-card)' : 'none',
            }}
          >
            Guided Test (~4 min)
          </button>
          <button
            type="button"
            onClick={() => setMode('quick')}
            style={{
              padding: '8px 10px',
              borderRadius: '10px',
              fontSize: '0.79rem',
              fontWeight: 700,
              background: mode === 'quick' ? 'var(--bg-surface)' : 'transparent',
              color: mode === 'quick' ? 'var(--ink-primary)' : 'var(--ink-muted)',
              boxShadow: mode === 'quick' ? 'var(--shadow-card)' : 'none',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
            }}
          >
            <Sliders size={13} /> Enter Known Numbers
          </button>
        </div>

        {mode === 'guided' ? (
          <>
            {/* ======================== */}
            {/* STEP 0: HOW IT WORKS     */}
            {/* ======================== */}
            {step === 'intro' && (
              <div className="animate-in">
                <h2 className="font-display" style={{ fontSize: '1.42rem', marginBottom: '6px' }}>
                  How the 4-Minute Baseline Test Works
                </h2>
                <p
                  style={{
                    fontSize: '0.86rem',
                    color: 'var(--ink-secondary)',
                    margin: '0 0 14px',
                    lineHeight: 1.48,
                  }}
                >
                  Clear your <strong>6×4 ft floor space</strong> next to a{' '}
                  <strong>flat dorm wall</strong>. You will perform <strong>1 clean max set</strong>{' '}
                  of 3 benchmark moves with a 45-second breather between them:
                </p>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '9px',
                    marginBottom: '14px',
                  }}
                >
                  {[
                    {
                      num: '1',
                      title: 'Max Strict Floor Push-ups',
                      sub: 'Count clean chest-to-fist-height reps (sets Upper Push & Pull tiers)',
                      tone: 'var(--terracotta)',
                    },
                    {
                      num: '2',
                      title: '90° Dorm Wall Sit Hold',
                      sub: 'Built-in stopwatch with 5s setup countdown (sets Squat & Hinge tiers)',
                      tone: 'var(--sage)',
                    },
                    {
                      num: '3',
                      title: 'Strict Forearm Plank Hold',
                      sub: 'Built-in stopwatch on carpet (sets Core Control tier)',
                      tone: 'var(--eucalyptus)',
                    },
                  ].map((item) => (
                    <div
                      key={item.num}
                      className="card-linen"
                      style={{
                        padding: '11px 13px',
                        display: 'flex',
                        gap: '11px',
                        alignItems: 'center',
                      }}
                    >
                      <div
                        className="font-mono"
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: '9px',
                          background: item.tone,
                          color: '#fffaf5',
                          fontWeight: 700,
                          fontSize: '0.84rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {item.num}
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{item.title}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                          {item.sub}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    padding: '11px 13px',
                    borderRadius: '14px',
                    background: 'var(--ochre-soft)',
                    border: '1px solid var(--ochre-border)',
                    fontSize: '0.8rem',
                    color: 'var(--ink-primary)',
                    marginBottom: '16px',
                  }}
                >
                  <strong style={{ color: 'var(--ochre-deep)' }}>Golden Rule:</strong> Test{' '}
                  <em>technical</em> max, not ugly survival max. Stop each set the moment your hips
                  sag, knees cave, or form breaks—that gives the most accurate training targets!
                </div>

                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setStep('push')}
                  style={{ width: '100%' }}
                >
                  Start Test 1: Push-ups <ArrowRight size={18} />
                </button>
              </div>
            )}

            {/* ======================== */}
            {/* STEP 1: PUSH-UP TEST     */}
            {/* ======================== */}
            {step === 'push' && (
              <div className="animate-in">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '6px',
                  }}
                >
                  <span className="pill pill-terracotta">Test 1 of 3 · Upper Strength</span>
                  <button
                    type="button"
                    onClick={() => setStep('intro')}
                    style={{
                      fontSize: '0.76rem',
                      color: 'var(--ink-muted)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <ArrowLeft size={13} /> Overview
                  </button>
                </div>

                <h2 className="font-display" style={{ fontSize: '1.35rem', marginBottom: '8px' }}>
                  Max Strict Floor Push-ups
                </h2>

                <ExerciseFigure
                  poseId="pushup"
                  breathCue={{ eccentric: 'Inhale lower to fist height', concentric: 'Exhale full lockout' }}
                />

                {/* Clear Step-by-Step Rules */}
                <div
                  style={{
                    marginTop: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    fontSize: '0.82rem',
                  }}
                >
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <CheckCircle2 size={16} style={{ color: 'var(--sage)', flexShrink: 0, marginTop: 2 }} />
                    <span>
                      <strong>Setup:</strong> Hands just outside shoulders, body in one rigid line
                      from head to heels, elbows tucked ~45°.
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <CheckCircle2 size={16} style={{ color: 'var(--sage)', flexShrink: 0, marginTop: 2 }} />
                    <span>
                      <strong>Count a rep when:</strong> Chest lowers within ~2 inches (fist height)
                      of the carpet and presses all the way to straight arms.
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <CheckCircle2 size={16} style={{ color: 'var(--terracotta)', flexShrink: 0, marginTop: 2 }} />
                    <span>
                      <strong>Stop when:</strong> Your hips sag, knees touch down, or you rest more
                      than 2 seconds at the top. <em>(0–5 reps starts you cleanly at Tier 1!)</em>
                    </span>
                  </div>
                </div>

                {/* Tactile Rep Counter */}
                <div
                  className="card-linen"
                  style={{
                    marginTop: '14px',
                    padding: '14px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                      Clean Reps Completed:
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => setPushReps((r) => Math.max(0, r - 1))}
                        style={{ width: 38, height: 38, padding: 0 }}
                        aria-label="Decrease push-up reps"
                      >
                        <Minus size={16} />
                      </button>
                      <span
                        className="font-mono"
                        style={{
                          fontSize: '1.5rem',
                          fontWeight: 700,
                          color: 'var(--terracotta-deep)',
                          minWidth: '42px',
                          textAlign: 'center',
                        }}
                      >
                        {pushReps}
                      </span>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => setPushReps((r) => Math.min(50, r + 1))}
                        style={{ width: 38, height: 38, padding: 0 }}
                        aria-label="Increase push-up reps"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    value={pushReps}
                    onChange={(e) => setPushReps(Number(e.target.value))}
                    style={{ width: '100%', accentColor: 'var(--terracotta)' }}
                  />
                </div>

                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setRestLeft(45);
                    setStep('rest-1');
                  }}
                  style={{ width: '100%', marginTop: '16px' }}
                >
                  Save {pushReps} Reps → 45s Breather <ArrowRight size={18} />
                </button>
              </div>
            )}

            {/* ======================== */}
            {/* REST BREATHER 1 & 2      */}
            {/* ======================== */}
            {(step === 'rest-1' || step === 'rest-2') && (
              <div className="animate-in" style={{ textAlign: 'center', padding: '14px 0 6px' }}>
                <span className="pill pill-sage" style={{ marginBottom: '8px' }}>
                  <Clock size={13} /> Recovery Breather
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
                  00:{String(restLeft).padStart(2, '0')}
                </div>
                <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', margin: '8px 0 18px' }}>
                  {step === 'rest-1'
                    ? 'Shake out your arms and step over to your clear dorm wall for Test 2 (90° Wall Sit).'
                    : 'Shake out your legs and clear space on your carpet for Test 3 (Strict Forearm Plank).'}
                </p>

                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setStep(step === 'rest-1' ? 'wallsit' : 'plank')}
                  style={{ width: '100%' }}
                >
                  I’m Ready — Start {step === 'rest-1' ? 'Test 2 (Wall Sit)' : 'Test 3 (Plank)'}{' '}
                  <ArrowRight size={18} />
                </button>
              </div>
            )}

            {/* ======================== */}
            {/* STEP 2: WALL SIT TEST    */}
            {/* ======================== */}
            {step === 'wallsit' && (
              <div className="animate-in">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '6px',
                  }}
                >
                  <span className="pill pill-sage">Test 2 of 3 · Lower Endurance</span>
                  <button
                    type="button"
                    onClick={() => setStep('push')}
                    style={{
                      fontSize: '0.76rem',
                      color: 'var(--ink-muted)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <ArrowLeft size={13} /> Back
                  </button>
                </div>

                <h2 className="font-display" style={{ fontSize: '1.35rem', marginBottom: '8px' }}>
                  90° Dorm Wall Sit Hold
                </h2>

                <ExerciseFigure
                  poseId="wall-sit"
                  breathCue={{ eccentric: 'Calm 4s nasal inhale', concentric: 'Steady 4s exhale' }}
                />

                <div
                  style={{
                    marginTop: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    fontSize: '0.82rem',
                  }}
                >
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <CheckCircle2 size={16} style={{ color: 'var(--sage)', flexShrink: 0, marginTop: 2 }} />
                    <span>
                      <strong>Setup:</strong> Slide your back flat down your dorm wall until thighs
                      are parallel to the carpet (<strong>90° bend at knees</strong>) and shins are
                      vertical.
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <CheckCircle2 size={16} style={{ color: 'var(--terracotta)', flexShrink: 0, marginTop: 2 }} />
                    <span>
                      <strong>Hands Rule:</strong> Hold your Pixel in front of you or cross arms—
                      <strong>do not brace hands on your thighs!</strong> Stop timer if hips slide
                      above knee height.
                    </span>
                  </div>
                </div>

                <TestStopwatch
                  valueSec={wallSitSec}
                  onChangeSec={setWallSitSec}
                  soundEnabled={state.soundEnabled}
                  hapticsEnabled={state.hapticsEnabled}
                  setupHint="Slide down the wall to 90° knees now!"
                />

                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setRestLeft(45);
                    setStep('rest-2');
                  }}
                  style={{ width: '100%', marginTop: '16px' }}
                >
                  Save {wallSitSec}s → 45s Breather <ArrowRight size={18} />
                </button>
              </div>
            )}

            {/* ======================== */}
            {/* STEP 3: FOREARM PLANK    */}
            {/* ======================== */}
            {step === 'plank' && (
              <div className="animate-in">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '6px',
                  }}
                >
                  <span className="pill pill-eucalyptus">Test 3 of 3 · Core Bracing</span>
                  <button
                    type="button"
                    onClick={() => setStep('wallsit')}
                    style={{
                      fontSize: '0.76rem',
                      color: 'var(--ink-muted)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <ArrowLeft size={13} /> Back
                  </button>
                </div>

                <h2 className="font-display" style={{ fontSize: '1.35rem', marginBottom: '8px' }}>
                  Strict Forearm Plank Hold
                </h2>

                <ExerciseFigure
                  poseId="plank"
                  breathCue={{ eccentric: 'Steady rib breaths', concentric: 'Keep glutes & abs braced' }}
                />

                <div
                  style={{
                    marginTop: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    fontSize: '0.82rem',
                  }}
                >
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <CheckCircle2 size={16} style={{ color: 'var(--sage)', flexShrink: 0, marginTop: 2 }} />
                    <span>
                      <strong>Setup:</strong> Place Pixel on the floor between your forearms (fold a
                      hoodie under elbows if thin carpet feels rough). Elbows stacked directly under
                      shoulders.
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <CheckCircle2 size={16} style={{ color: 'var(--terracotta)', flexShrink: 0, marginTop: 2 }} />
                    <span>
                      <strong>Stop timer when:</strong> Your lower back dips/arches, your hips hike
                      into an inverted V, or knees touch the floor.
                    </span>
                  </div>
                </div>

                <TestStopwatch
                  valueSec={plankSec}
                  onChangeSec={setPlankSec}
                  soundEnabled={state.soundEnabled}
                  hapticsEnabled={state.hapticsEnabled}
                  setupHint="Set elbows under shoulders & lift into plank!"
                />

                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setStep('results')}
                  style={{ width: '100%', marginTop: '16px' }}
                >
                  See My Baseline Profile <Sparkles size={18} />
                </button>
              </div>
            )}

            {/* ======================== */}
            {/* STEP 4: RESULTS SUMMARY  */}
            {/* ======================== */}
            {step === 'results' && (
              <div className="animate-in">
                <span className="pill pill-sage" style={{ marginBottom: '8px' }}>
                  ✓ Assessment Complete
                </span>
                <h2 className="font-display" style={{ fontSize: '1.42rem', marginBottom: '4px' }}>
                  Your Personalized Starting Tiers
                </h2>
                <p style={{ fontSize: '0.83rem', color: 'var(--ink-secondary)', margin: '0 0 14px' }}>
                  Based on <strong>{pushReps} push-ups</strong>,{' '}
                  <strong>{wallSitSec}s wall sit</strong>, and <strong>{plankSec}s plank</strong>:
                </p>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    marginBottom: '18px',
                  }}
                >
                  {(Object.keys(MOVEMENT_FAMILIES) as MovementFamilyId[]).map((famId) => {
                    const meta = MOVEMENT_FAMILIES[famId];
                    const p = previewFamilies[famId];
                    const ex = resolveFamilyExercise(famId, p);
                    const tgt = computeTargetForExercise(ex, p);
                    return (
                      <div
                        key={famId}
                        className="card-linen"
                        style={{
                          padding: '10px 13px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '8px',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                            {meta.name.toUpperCase()}
                          </div>
                          <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{ex.name}</div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <span className={`pill pill-${meta.tone}`} style={{ fontSize: '0.7rem' }}>
                            Tier {p.tier}
                          </span>
                          <div
                            className="font-mono"
                            style={{ fontSize: '0.76rem', fontWeight: 700, marginTop: '3px' }}
                          >
                            {ex.mode === 'seconds' ? `${tgt}s` : `${tgt} reps`}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setStep('push')}
                    style={{ padding: '14px' }}
                  >
                    <ArrowLeft size={16} /> Edit
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={handleApply}
                    style={{ flex: 1 }}
                  >
                    <Sparkles size={18} /> Save & Apply Baseline
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          /* ======================== */
          /* QUICK SLIDERS MODE       */
          /* ======================== */
          <div className="animate-in">
            <h2 className="font-display" style={{ fontSize: '1.35rem', marginBottom: '4px' }}>
              Enter Known Numbers
            </h2>
            <p style={{ fontSize: '0.83rem', color: 'var(--ink-secondary)', margin: '0 0 14px' }}>
              Already know your clean single-set maxes? Adjust the sliders below—your starting tiers
              update live underneath.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="card-linen" style={{ padding: '12px 14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                    1. Strict Floor Push-ups
                  </span>
                  <span
                    className="font-mono"
                    style={{ fontWeight: 700, color: 'var(--terracotta-deep)' }}
                  >
                    {pushReps} reps → Tier {previewFamilies['horizontal-push'].tier}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={pushReps}
                  onChange={(e) => setPushReps(Number(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--terracotta)' }}
                />
              </div>

              <div className="card-linen" style={{ padding: '12px 14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                    2. 90° Dorm Wall Sit (hands off thighs)
                  </span>
                  <span
                    className="font-mono"
                    style={{ fontWeight: 700, color: 'var(--sage-deep)' }}
                  >
                    {wallSitSec}s → Tier {previewFamilies['quad-wall-squat'].tier}
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={120}
                  step={5}
                  value={wallSitSec}
                  onChange={(e) => setWallSitSec(Number(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--sage)' }}
                />
              </div>

              <div className="card-linen" style={{ padding: '12px 14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                    3. Strict Forearm Plank
                  </span>
                  <span
                    className="font-mono"
                    style={{ fontWeight: 700, color: 'var(--eucalyptus-deep)' }}
                  >
                    {plankSec}s → Tier {previewFamilies['core-control'].tier}
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={110}
                  step={5}
                  value={plankSec}
                  onChange={(e) => setPlankSec(Number(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--eucalyptus)' }}
                />
              </div>
            </div>

            <button
              type="button"
              className="btn-primary"
              onClick={handleApply}
              style={{ width: '100%', marginTop: '16px' }}
            >
              <Sparkles size={18} /> Apply Personalized Baseline
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
