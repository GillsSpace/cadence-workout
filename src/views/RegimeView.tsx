import React from 'react';
import { BookOpen, CheckCircle2, Clock, Compass, Play, Shield, Zap } from 'lucide-react';
import { WEEKLY_REGIME } from '../data/regime';
import { DayPlan, UserState } from '../types';

interface RegimeViewProps {
  userState: UserState;
  onStartWorkout: (day: DayPlan, rescue: boolean) => void;
  onPinCycleDay: (dayNum: 1 | 2 | 3 | 4 | 5 | 6 | 7) => void;
}

export const RegimeView: React.FC<RegimeViewProps> = ({
  userState,
  onStartWorkout,
  onPinCycleDay,
}) => {
  return (
    <div className="animate-in" style={{ padding: '10px 18px 28px', position: 'relative', zIndex: 1 }}>
      <header style={{ marginBottom: '16px' }}>
        <div
          style={{
            fontSize: '0.73rem',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'var(--ochre-deep)',
          }}
        >
          THE DORM DAILY 18 SYSTEM
        </div>
        <h1 className="font-display" style={{ fontSize: '1.6rem', lineHeight: 1.15 }}>
          Weekly Regime
        </h1>
        <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', margin: '4px 0 0' }}>
          5–6 crisp 16–19 minute sessions designed for a 6×4 ft carpeted floor + wall.
        </p>
      </header>

      {/* Core Dorm Science Pillars */}
      <section
        className="card-linen"
        style={{
          padding: '15px 16px',
          marginBottom: '18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            fontSize: '0.78rem',
            fontWeight: 700,
            color: 'var(--ink-primary)',
          }}
        >
          <BookOpen size={15} style={{ color: 'var(--terracotta)' }} /> Why This Split Works Without Equipment
        </div>
        <div style={{ fontSize: '0.81rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
          <strong style={{ color: 'var(--ink-primary)' }}>1. Zero-Bar Back Balance:</strong> Supine
          Elbow-Drive Floor Rows (&ldquo;Back Widows&rdquo;), Prone Swimmers, Wall Angels, and
          Self-Resisted Curls offset pressing volume so your shoulders stay healthy and upright.
        </div>
        <div style={{ fontSize: '0.81rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
          <strong style={{ color: 'var(--ink-primary)' }}>2. Antagonist Density:</strong> Pairing
          non-competing muscle groups cuts passive rest to 30–35 seconds, fitting true hypertrophy +
          cardio conditioning inside 18 minutes.
        </div>
        <div style={{ fontSize: '0.81rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
          <strong style={{ color: 'var(--ink-primary)' }}>3. Never Miss Twice:</strong> Day 7 is an
          optional 8-minute desk mobility flow (or built-in Grace Rest Day), and every day has a
          5-Minute Rescue button for exam weeks.
        </div>
      </section>

      {/* All 7 Days */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {WEEKLY_REGIME.map((day) => {
          const isCurrent = userState.currentCycleDay === day.dayNumber;
          return (
            <div
              key={day.id}
              className="card"
              style={{
                padding: '16px',
                border: isCurrent
                  ? '2px solid var(--terracotta)'
                  : '1px solid var(--border-subtle)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '6px',
                }}
              >
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <span className={`pill pill-${day.accentTone}`}>
                    Day {day.dayNumber}
                  </span>
                  {isCurrent && (
                    <span className="pill pill-terracotta">
                      <Compass size={11} /> Active Day
                    </span>
                  )}
                  {day.isOptionalReset && (
                    <span className="pill pill-sage">
                      <Shield size={11} /> Optional / Rest
                    </span>
                  )}
                </div>

                <span
                  className="font-mono"
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: 'var(--ink-muted)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <Clock size={13} /> {day.estimatedMinutes}m
                </span>
              </div>

              <h2 className="font-display" style={{ fontSize: '1.22rem', marginBottom: '3px' }}>
                {day.title}
              </h2>
              <p
                style={{
                  fontSize: '0.82rem',
                  color: 'var(--ink-secondary)',
                  margin: '0 0 10px',
                }}
              >
                {day.whyItWorks}
              </p>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '5px',
                  marginBottom: '12px',
                }}
              >
                {day.focusTags.map((tag) => (
                  <span
                    key={tag}
                    className="pill pill-neutral"
                    style={{ fontSize: '0.68rem', padding: '3px 8px' }}
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => onStartWorkout(day, false)}
                  style={{ flex: 1, padding: '10px 14px', fontSize: '0.84rem' }}
                >
                  <Play size={15} fill="currentColor" /> Start ({day.estimatedMinutes}m)
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => onStartWorkout(day, true)}
                  style={{ padding: '10px 12px', fontSize: '0.8rem' }}
                  title="5-Min Rescue Workout"
                >
                  <Zap size={14} style={{ color: 'var(--ochre-deep)' }} /> {day.rescueMinutes}m
                </button>
                {!isCurrent && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => onPinCycleDay(day.dayNumber)}
                    style={{ padding: '10px 12px', fontSize: '0.78rem' }}
                    title="Set as current cycle day"
                  >
                    <CheckCircle2 size={14} /> Queue
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
