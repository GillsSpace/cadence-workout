import React from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  Gauge,
  Info,
  Moon,
  Play,
  ShieldCheck,
  Sun,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { ExerciseFigure } from '../components/ExerciseFigure';
import { WEEKLY_REGIME } from '../data/regime';
import { DayPlan, Exercise, UserState } from '../types';
import { buildWorkoutSteps, computeRhythmMetrics } from '../utils/progression';

interface TodayViewProps {
  userState: UserState;
  selectedDayNumber: number;
  onSelectDay: (dayNum: 1 | 2 | 3 | 4 | 5 | 6 | 7) => void;
  onStartWorkout: (day: DayPlan, rescue: boolean) => void;
  onInspectExercise: (ex: Exercise) => void;
  onToggleQuietMode: () => void;
  onToggleTheme: () => void;
  onOpenBaseline: () => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  userState,
  selectedDayNumber,
  onSelectDay,
  onStartWorkout,
  onInspectExercise,
  onToggleQuietMode,
  onToggleTheme,
  onOpenBaseline,
}) => {
  const rhythm = computeRhythmMetrics(userState);
  const activeDay =
    WEEKLY_REGIME.find((d) => d.dayNumber === selectedDayNumber) || WEEKLY_REGIME[0];

  const previewSteps = buildWorkoutSteps(activeDay, userState, false);

  // Deduplicate slots for clean preview list while showing total sets
  const uniquePreviewItems = React.useMemo(() => {
    const map = new Map<
      string,
      {
        slotId: string;
        phase: string;
        exercise: Exercise;
        sets: number;
        target: number;
        mode: string;
        tier?: number;
        wasQuietSwapped: boolean;
      }
    >();
    previewSteps.forEach((st) => {
      if (!map.has(st.slotId)) {
        map.set(st.slotId, {
          slotId: st.slotId,
          phase: st.phase,
          exercise: st.exercise,
          sets: st.totalSets,
          target: st.target,
          mode: st.mode,
          tier: st.tier,
          wasQuietSwapped: st.wasQuietSwapped,
        });
      }
    });
    return Array.from(map.values());
  }, [previewSteps]);

  const weeklyProgressPct = Math.min(
    100,
    Math.round((rhythm.completedThisWeek / rhythm.weeklyGoal) * 100)
  );

  return (
    <div className="animate-in" style={{ padding: '8px 18px 24px', position: 'relative', zIndex: 1 }}>
      {/* Top Brand + Quick Toggles */}
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '16px',
        }}
      >
        <div>
          <div
            style={{
              fontSize: '0.73rem',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: 'var(--terracotta)',
            }}
          >
            6×4 FT · FLOOR + WALL
          </div>
          <h1 className="font-display" style={{ fontSize: '1.65rem', lineHeight: 1.12 }}>
            Cadence
          </h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={onToggleQuietMode}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 12px',
              borderRadius: '999px',
              fontSize: '0.76rem',
              fontWeight: 700,
              background: userState.quietMode ? 'var(--eucalyptus-soft)' : 'var(--bg-surface)',
              color: userState.quietMode ? 'var(--eucalyptus-deep)' : 'var(--ink-secondary)',
              border: `1px solid ${
                userState.quietMode ? 'var(--eucalyptus-border)' : 'var(--border-subtle)'
              }`,
              boxShadow: 'var(--shadow-card)',
            }}
          >
            {userState.quietMode ? <VolumeX size={14} /> : <Volume2 size={14} />}
            {userState.quietMode ? 'Quiet On' : 'Quiet Off'}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle Warm Light or Warm Dusk theme"
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--ink-secondary)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            {userState.theme === 'warm-dusk' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      {/* Forgiving Habit & Weekly Rhythm Card */}
      <section className="card" style={{ padding: '15px 16px', marginBottom: '16px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* Circular SVG Ring */}
            <div style={{ position: 'relative', width: 48, height: 48, flexShrink: 0 }}>
              <svg viewBox="0 0 48 48" style={{ width: 48, height: 48, transform: 'rotate(-90deg)' }}>
                <circle
                  cx="24"
                  cy="24"
                  r="19"
                  fill="none"
                  stroke="var(--bg-sand)"
                  strokeWidth="5"
                />
                <circle
                  cx="24"
                  cy="24"
                  r="19"
                  fill="none"
                  stroke="var(--sage)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 19}`}
                  strokeDashoffset={`${2 * Math.PI * 19 * (1 - weeklyProgressPct / 100)}`}
                />
              </svg>
              <div
                className="font-mono"
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                }}
              >
                {rhythm.completedThisWeek}/{rhythm.weeklyGoal}
              </div>
            </div>

            <div>
              <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                {rhythm.trainedToday
                  ? 'Today’s habit locked in ✓'
                  : 'Weekly Dorm Rhythm'}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                {rhythm.forgivingStreakDays > 0
                  ? `${rhythm.forgivingStreakDays}-day active streak`
                  : 'Start Day 1 to spark your rhythm'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
            <span className="pill pill-ochre">
              <Flame size={13} /> {rhythm.forgivingStreakDays}d
            </span>
            <span
              style={{
                fontSize: '0.68rem',
                color: 'var(--sage-deep)',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
              }}
            >
              <ShieldCheck size={12} /> Grace Protected
            </span>
          </div>
        </div>

        {/* Last 7 Days Dots */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
            gap: '6px',
            paddingTop: '10px',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          {rhythm.last14Days.slice(7).map((d) => (
            <div
              key={d.dateISO}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: d.isToday ? 700 : 500,
                  color: d.isToday ? 'var(--terracotta-deep)' : 'var(--ink-muted)',
                }}
              >
                {d.dayLetter}
              </span>
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: '9px',
                  background: d.completed
                    ? d.isRescue
                      ? 'var(--ochre-soft)'
                      : 'var(--sage-soft)'
                    : d.isToday
                      ? 'var(--terracotta-soft)'
                      : 'var(--bg-linen)',
                  border: `1.5px solid ${
                    d.completed
                      ? d.isRescue
                        ? 'var(--ochre)'
                        : 'var(--sage)'
                      : d.isToday
                        ? 'var(--terracotta)'
                        : 'var(--border-subtle)'
                  }`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: d.isRescue ? 'var(--ochre-deep)' : 'var(--sage-deep)',
                }}
              >
                {d.completed ? (
                  d.isRescue ? (
                    <Zap size={13} />
                  ) : (
                    <CheckCircle2 size={14} />
                  )
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Cycle Day Selector Strip */}
      <div
        className="no-scrollbar"
        style={{
          display: 'flex',
          gap: '7px',
          overflowX: 'auto',
          paddingBottom: '4px',
          marginBottom: '12px',
        }}
      >
        {WEEKLY_REGIME.map((d) => {
          const isSelected = d.dayNumber === activeDay.dayNumber;
          const isNextUp = d.dayNumber === userState.currentCycleDay;
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => onSelectDay(d.dayNumber)}
              style={{
                padding: '7px 13px',
                borderRadius: '999px',
                fontSize: '0.78rem',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                background: isSelected ? 'var(--ink-primary)' : 'var(--bg-surface)',
                color: isSelected ? 'var(--bg-canvas)' : 'var(--ink-secondary)',
                border: `1px solid ${
                  isSelected
                    ? 'var(--ink-primary)'
                    : isNextUp
                      ? 'var(--terracotta)'
                      : 'var(--border-subtle)'
                }`,
              }}
            >
              {d.dayNumber === 7 ? 'D7 · Reset' : `Day ${d.dayNumber}`}
              {isNextUp && !isSelected ? ' •' : ''}
            </button>
          );
        })}
      </div>

      {/* Hero Workout Card */}
      <section
        className="card"
        style={{
          padding: '20px',
          marginBottom: '16px',
          position: 'relative',
          overflow: 'hidden',
          background:
            'linear-gradient(155deg, var(--bg-surface) 55%, var(--terracotta-soft) 155%)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '8px',
          }}
        >
          <span
            className={`pill pill-${activeDay.accentTone}`}
            style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}
          >
            {activeDay.dayNumber === userState.currentCycleDay
              ? `Up Next · Day ${activeDay.dayNumber}`
              : `Day ${activeDay.dayNumber} Preview`}
          </span>
          <span
            className="font-mono"
            style={{
              fontSize: '0.8rem',
              fontWeight: 600,
              color: 'var(--ink-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <Clock size={14} /> ~{activeDay.estimatedMinutes} min
          </span>
        </div>

        <h2 className="font-display" style={{ fontSize: '1.55rem', lineHeight: 1.18 }}>
          {activeDay.title}
        </h2>
        <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', margin: '4px 0 12px' }}>
          {activeDay.subtitle}
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '18px' }}>
          {activeDay.focusTags.map((t) => (
            <span key={t} className="pill pill-neutral">
              {t}
            </span>
          ))}
        </div>

        {/* Dual Action Buttons: Full Workout + 5-Min Low-Energy Rescue */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onStartWorkout(activeDay, false)}
            style={{ width: '100%' }}
          >
            <Play size={18} fill="currentColor" /> Start {activeDay.estimatedMinutes}-Min Session
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => onStartWorkout(activeDay, true)}
            style={{
              width: '100%',
              background: 'var(--ochre-soft)',
              borderColor: 'var(--ochre-border)',
              color: 'var(--ochre-deep)',
            }}
          >
            <Zap size={16} /> Low Energy / Exam Day? Do {activeDay.rescueMinutes}-Min Rescue
          </button>
        </div>
      </section>

      {/* Guided Baseline Test Card */}
      {!userState.baselineCalibrated ? (
        <div
          className="card"
          style={{
            padding: '15px 16px',
            marginBottom: '18px',
            background: 'linear-gradient(145deg, var(--bg-surface) 60%, var(--sage-soft) 170%)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '11px' }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: '12px',
                background: 'var(--sage-soft)',
                border: '1px solid var(--sage-border)',
                color: 'var(--sage-deep)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Gauge size={19} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: '3px' }}>
                4-Minute Guided Dorm Baseline Test
              </div>
              <div
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--ink-secondary)',
                  lineHeight: 1.4,
                  marginBottom: '10px',
                }}
              >
                Walks you step-by-step through <strong>Push-ups</strong>,{' '}
                <strong>90° Wall Sit</strong>, and <strong>Forearm Plank</strong> with form rules,
                45s rests, and built-in stopwatches.
              </div>
              <button
                type="button"
                onClick={onOpenBaseline}
                className="btn-sage"
                style={{ padding: '9px 15px', fontSize: '0.82rem' }}
              >
                Start Guided Baseline Test →
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={onOpenBaseline}
          className="card-linen"
          style={{
            width: '100%',
            padding: '10px 14px',
            marginBottom: '18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.8rem',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontWeight: 600 }}>
            <Gauge size={15} style={{ color: 'var(--sage)' }} /> Baseline Calibrated ✓
          </span>
          <span style={{ fontWeight: 700, color: 'var(--sage-deep)' }}>Retest Anytime →</span>
        </button>
      )}

      {/* Today's Movement Lineup */}
      <section>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            marginBottom: '10px',
          }}
        >
          <h3 className="font-display" style={{ fontSize: '1.15rem' }}>
            Movement Lineup
          </h3>
          <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
            Tap any move for animated form cues
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {uniquePreviewItems.map((item) => (
            <button
              key={item.slotId}
              type="button"
              onClick={() => onInspectExercise(item.exercise)}
              className="card"
              style={{
                padding: '11px 13px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                textAlign: 'left',
                width: '100%',
              }}
            >
              <div style={{ width: 92, flexShrink: 0 }}>
                <ExerciseFigure poseId={item.exercise.poseId} compact />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    flexWrap: 'wrap',
                    marginBottom: '3px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      color:
                        item.phase === 'strength'
                          ? 'var(--terracotta)'
                          : item.phase === 'finisher'
                            ? 'var(--ochre-deep)'
                            : 'var(--sage)',
                    }}
                  >
                    {item.phase}
                  </span>
                  {item.tier && (
                    <span
                      className="pill pill-ochre"
                      style={{ padding: '1px 7px', fontSize: '0.66rem' }}
                    >
                      T{item.tier}
                    </span>
                  )}
                  {item.wasQuietSwapped && (
                    <span
                      className="pill pill-eucalyptus"
                      style={{ padding: '1px 7px', fontSize: '0.66rem' }}
                    >
                      Quiet
                    </span>
                  )}
                </div>

                <div
                  style={{
                    fontWeight: 700,
                    fontSize: '0.93rem',
                    lineHeight: 1.25,
                    marginBottom: '3px',
                  }}
                >
                  {item.exercise.name}
                </div>

                <div
                  className="font-mono"
                  style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', fontWeight: 600 }}
                >
                  {item.sets} {item.sets === 1 ? 'set' : 'sets'} ×{' '}
                  {item.mode === 'seconds' ? `${item.target}s` : `${item.target} reps`}
                </div>
              </div>

              <Info size={17} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
